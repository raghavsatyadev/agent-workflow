"""Read-only check: every SKILL.md has YAML frontmatter with non-empty name and description."""

import glob
import sys

import yaml


def check(path):
    with open(path, encoding="utf-8") as handle:
        text = handle.read()
    if not text.startswith("---"):
        return "missing opening '---'"
    parts = text.split("---", 2)
    if len(parts) < 3:
        return "missing closing '---'"
    try:
        meta = yaml.safe_load(parts[1])
    except yaml.YAMLError as exc:
        return f"invalid YAML frontmatter: {exc}"
    if not isinstance(meta, dict):
        return "frontmatter is not a mapping"
    for key in ("name", "description"):
        if not str(meta.get(key, "") or "").strip():
            return f"missing '{key}'"
    return None


def main():
    files = sorted(glob.glob("**/SKILL.md", recursive=True))
    failures = []
    for path in files:
        error = check(path)
        if error:
            failures.append((path, error))
    for path, error in failures:
        print(f"FAIL {path}: {error}")
    print(f"checked {len(files)} SKILL.md files, {len(failures)} failing")
    return 1 if failures or not files else 0


if __name__ == "__main__":
    sys.exit(main())
