#!/usr/bin/env python3
"""Fast Android UI tree dump and Unicode text input via AndroidWorld's UiAgentMain DEX jar.

Used by dev.sh to avoid slow `uiautomator dump` (which also unbinds TalkBack) and ASCII-only
`adb shell input text`. Falls back cleanly (non-zero exit) when the helper jar is unavailable.

Usage:
  ui_agent.py dump <serial> <dest.xml>
  ui_agent.py type <serial> <text>
"""

import base64
import hashlib
import json
import os
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

MAIN_CLASS = "io.github.raghavsatyadev.androidworld.core.devicehelper.UiAgentMain"
JAR_REL = Path(
    "adapters-adb", "build", "generated", "deviceHelper", "resources",
    "io", "github", "raghavsatyadev", "androidworld", "core",
    "adapters", "adb", "apps", "app-info-helper.jar",
)


def find_helper_jar() -> Path | None:
    candidates: list[Path] = []
    if env_jar := os.environ.get("ANDROIDWORLD_HELPER_JAR"):
        candidates.append(Path(env_jar))
    if env_home := os.environ.get("ANDROIDWORLD_HOME"):
        candidates.append(Path(env_home) / JAR_REL)
    candidates.append(Path.home() / ".androidworld" / "ui-agent.jar")

    # Sibling checkout relative to repo / agent-workflow.
    script_dir = Path(__file__).resolve().parent
    for base in [Path.cwd(), script_dir.parents[3], script_dir.parents[4]]:
        candidates.append(base / "AndroidWorld" / JAR_REL)
        candidates.append(base.parent / "AndroidWorld" / JAR_REL)

    for path in candidates:
        if path.is_file() and path.stat().st_size > 1000:
            return path
    return None


def adb_bin() -> str:
    # dev.sh exports DT_ADB_BIN; under Git Bash it can be an MSYS path (/c/...) that Windows Python cannot run.
    b = os.environ.get("DT_ADB_BIN") or "adb"
    if os.name == "nt" and len(b) > 2 and b[0] == "/" and b[2] == "/" and b[1].isalpha():
        b = f"{b[1].upper()}:{b[2:]}"
    return b


def adb(serial: str, *args: str, timeout: float = 15.0) -> subprocess.CompletedProcess[str]:
    cmd = [adb_bin()]
    if serial:
        cmd += ["-s", serial]
    cmd += list(args)
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)


def ensure_pushed(serial: str, jar: Path) -> str | None:
    digest = hashlib.sha256(jar.read_bytes()).hexdigest()[:12]
    remote = f"/data/local/tmp/aw-ui-agent-{digest}.jar"
    size = jar.stat().st_size
    # Trust a remote copy only when its byte count matches; a push cut short by a timeout leaves a partial file.
    tmp = remote + ".part"
    try:
        check = adb(serial, "shell", f"[ \"$(wc -c < '{remote}' 2>/dev/null | tr -d ' ')\" = '{size}' ] && echo ok", timeout=5)
        if "ok" in check.stdout:
            return remote
        push = adb(serial, "push", str(jar), tmp, timeout=15)
        if push.returncode != 0:
            return None
        # Rename only after a complete push, so the final name never holds a partial jar.
        mv = adb(serial, "shell", f"mv '{tmp}' '{remote}' && chmod 444 '{remote}'", timeout=5)
    except subprocess.TimeoutExpired:
        return None
    return remote if mv.returncode == 0 else None


def json_to_uiautomator_xml(data: dict) -> str:
    nodes = data.get("nodes") or []
    if not nodes:
        raise ValueError("empty nodes")
    hierarchy = ET.Element("hierarchy", {"rotation": "0"})
    elements: list[ET.Element] = []
    for idx, n in enumerate(nodes):
        b = n.get("b") or [0, 0, 0, 0]
        flags = n.get("f") or ""
        attrs = {
            "index": str(idx),
            "text": str(n.get("text") or ""),
            "resource-id": str(n.get("id") or ""),
            "class": str(n.get("cls") or ""),
            "package": str(n.get("pkg") or ""),
            "content-desc": str(n.get("desc") or ""),
            "checkable": "true" if "k" in flags else "false",
            "checked": "true" if "K" in flags else "false",
            "clickable": "true" if "c" in flags else "false",
            "enabled": "true" if "e" in flags else "false",
            "focusable": "true" if "f" in flags else "false",
            "focused": "false",
            "scrollable": "true" if "S" in flags else "false",
            "long-clickable": "true" if "l" in flags else "false",
            "password": "true" if "p" in flags else "false",
            "selected": "true" if "s" in flags else "false",
            "bounds": f"[{b[0]},{b[1]}][{b[2]},{b[3]}]",
        }
        parent = n.get("p", -1)
        parent_el = elements[parent] if 0 <= parent < len(elements) else hierarchy
        el = ET.SubElement(parent_el, "node", attrs)
        elements.append(el)
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(hierarchy, encoding="unicode")


def cmd_dump(serial: str, dest: Path) -> int:
    jar = find_helper_jar()
    if jar is None:
        return 2
    remote = ensure_pushed(serial, jar)
    if remote is None:
        return 3
    res = adb(serial, "shell", f"CLASSPATH={remote} app_process / {MAIN_CLASS} tree", timeout=15)
    for line in res.stdout.splitlines():
        line = line.strip()
        if line.startswith("{"):
            try:
                data = json.loads(line)
            except json.JSONDecodeError:
                continue
            if data.get("ok") and data.get("nodes"):
                dest.write_text(json_to_uiautomator_xml(data), encoding="utf-8")
                return 0
    return 4


def cmd_type(serial: str, text: str) -> int:
    jar = find_helper_jar()
    if jar is None:
        return 2
    remote = ensure_pushed(serial, jar)
    if remote is None:
        return 3
    b64 = base64.b64encode(text.encode("utf-8")).decode("ascii")
    res = adb(serial, "shell", f"CLASSPATH={remote} app_process / {MAIN_CLASS} type {b64}", timeout=15)
    for line in res.stdout.splitlines():
        line = line.strip()
        if line.startswith("{"):
            try:
                if json.loads(line).get("ok"):
                    return 0
            except json.JSONDecodeError:
                continue
    return 4


def main() -> int:
    if len(sys.argv) < 4:
        return 1
    mode, serial, arg = sys.argv[1], sys.argv[2], sys.argv[3]
    try:
        if mode == "dump":
            return cmd_dump(serial, Path(arg))
        if mode == "type":
            return cmd_type(serial, arg)
    except FileNotFoundError as e:
        print(f"ui_agent: adb not found ({e}); set DT_ADB_BIN", file=sys.stderr)
        return 5
    except subprocess.TimeoutExpired:
        print("ui_agent: adb timed out", file=sys.stderr)
        return 6
    return 1


if __name__ == "__main__":
    sys.exit(main())
