#!/usr/bin/env python
"""Render a project demo film: render.py demo.json --out DIR [--theme light|dark|both] [--check]

--check writes a contact sheet per theme instead of the video (a few seconds). Needs ffmpeg and Python Playwright.
"""
import argparse, contextlib, ctypes, json, mimetypes, os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from urllib.parse import quote, unquote
from xml.sax.saxutils import escape

KIT = Path(__file__).resolve().parent.parent / "template"
HOST = "http://demo.local/"


def ff(*a):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, a)], check=True)


def load(cfg_path, theme, work):
    """Resolve {theme} in paths and split clips into frames."""
    raw = Path(cfg_path).read_text(encoding="utf-8").replace("{theme}", theme)
    c, base = json.loads(raw), Path(cfg_path).resolve().parent
    c["theme"] = theme
    url = lambda p: HOST + "file/" + str(Path(p).resolve()).replace("\\", "/")
    if c.get("logo"):
        c["logo"] = url(base / c["logo"])
    else:
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="{c["accent"]}"/>'
               f'<text x="50" y="69" font-family="sans-serif" font-weight="700" font-size="54" text-anchor="middle" fill="#fff">{escape(c["name"][:1])}</text></svg>')
        c["logo"] = "data:image/svg+xml," + quote(svg)
    if "audio" in c:
        for k in ("music", "tap", "change"):
            if c["audio"].get(k):
                c["audio"][k] = str(base / c["audio"][k])
                if not Path(c["audio"][k]).is_file():
                    sys.exit(f"missing audio {c['audio'][k]}")
    for n, s in enumerate(c["scenes"]):
        if "clip" in s:
            d = Path(work) / f"clip{n}"
            d.mkdir()
            s.setdefault("dur", 2.8)
            speed = s.get("speed", 1)
            ff("-ss", s.get("from", 0), "-i", base / s["clip"], "-t", (s["dur"] + 0.8), "-vf",
               f"setpts=PTS/{speed},fps=30,scale='min(iw,1600)':-2", "-q:v", 2, d / "%04d.jpg")
            s["frames"] = [url(p) for p in sorted(d.glob("*.jpg"))]
            if not s["frames"]:
                sys.exit(f"no frames in {s['clip']} from {s.get('from', 0)}")
        else:
            s["shot"] = url(base / s["shot"])
    return c


def add_audio(video, au, info):
    """Mix music (looped, faded) with a sound on every tap and scene change, at web loudness."""
    total, cues = info["total"], []
    if au.get("music"):
        cues.append((au["music"], 0, au.get("musicGain", 0.7), True))
    for key, times, gain in (("change", info["changes"], 0.35), ("tap", info["taps"], 0.5)):
        if au.get(key):
            # A transition sound starts slightly early, so its peak lands on the change.
            cues += [(au[key], max(0, t - (0.12 if key == "change" else 0)), au.get(key + "Gain", gain), False) for t in times]
    if not cues:
        return
    args, chains = [], []
    for n, (path, at, gain, loop) in enumerate(cues, 1):
        args += (["-stream_loop", -1] if loop else []) + ["-i", path]
        fx = f"atrim=0:{total:.3f},afade=t=in:d=0.4,afade=t=out:st={total - 1.6:.3f}:d=1.6" if loop else f"adelay={round(at * 1000)}:all=1"
        chains.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,{fx},volume={gain}[a{n}]")
    mix = "".join(f"[a{n}]" for n in range(1, len(cues) + 1)) + f"amix=inputs={len(cues)}:normalize=0,apad,atrim=0:{total:.3f},loudnorm=I=-16:TP=-1.5[out]"
    tmp = video.with_name(video.stem + ".tmp.mp4")
    ff("-i", video, *args, "-filter_complex", ";".join([*chains, mix]), "-map", "0:v", "-map", "[out]", "-c:v", "copy",
       "-c:a", "aac", "-b:a", "128k", "-ar", 48000, "-movflags", "+faststart", tmp)
    os.replace(tmp, video)


def _find_headless_shell():
    roots = [Path(os.environ.get("LOCALAPPDATA", "")) / "ms-playwright", Path.home() / ".cache" / "ms-playwright"]
    pats = ("chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe",
            "chromium_headless_shell-*/chrome-linux/headless_shell",
            "chromium_headless_shell-*/chrome-linux64/chrome-headless-shell",
            "chromium_headless_shell-*/chrome-headless-shell-mac-*/chrome-headless-shell")
    cands = [p for r in roots if r.is_dir() for pat in pats for p in r.glob(pat) if p.is_file()]
    if not cands:
        return None
    rev = lambda p: int(m.group(1)) if (m := re.search(r"chromium_headless_shell-(\d+)", str(p))) else 0
    return str(max(cands, key=rev))


def launch_browser(pw, vulkan=False):
    """Prefer Playwright's chromium_headless_shell (smaller, 4 procs vs 8, identical pixels) with GPU enabled."""
    if os.environ.get("VOICE_FILM_BROWSER") != "chrome":
        shell = _find_headless_shell()
        if shell:
            args = ["--use-angle=vulkan", "--ignore-gpu-blocklist"] if vulkan else (
                ["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist"] if sys.platform == "win32" else [])
            return pw.chromium.launch(executable_path=shell, headless=True, args=args)
    args = ["--use-angle=vulkan", "--ignore-gpu-blocklist"] if vulkan else []
    return pw.chromium.launch(channel="chrome", headless=True, args=args)


def avail_ram_gb():
    if sys.platform == "win32":
        class _MemStat(ctypes.Structure):
            _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong),
                        ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                        ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                        ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                        ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]
        st = _MemStat(dwLength=ctypes.sizeof(_MemStat))
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(st)):
            return st.ullAvailPhys / (1024 ** 3)
    elif Path("/proc/meminfo").is_file():
        for line in Path("/proc/meminfo").read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) / (1024 ** 2)
    return None


class GpuLimiter:
    """Keeps GPU utilization under max_pct (default 70%, leaving >=30% free) via in-process NVML."""
    class _Util(ctypes.Structure):
        _fields_ = [("gpu", ctypes.c_uint), ("memory", ctypes.c_uint)]

    def __init__(self, max_pct=None):
        self.max_pct = int(os.environ.get("VOICE_FILM_MAX_GPU", 70)) if max_pct is None else max_pct
        self._nvml = self._handle = None
        self._last = 0.0
        self._jitter = (os.getpid() % 7) * 0.006
        if self.max_pct >= 100:
            return
        try:
            lib = ctypes.WinDLL("nvml.dll") if sys.platform == "win32" else ctypes.CDLL("libnvidia-ml.so.1")
            if lib.nvmlInit_v2() == 0:
                h = ctypes.c_void_p()
                if lib.nvmlDeviceGetHandleByIndex_v2(0, ctypes.byref(h)) == 0:
                    self._nvml, self._handle = lib, h
        except Exception:
            pass

    def gpu_pct(self):
        if not self._nvml:
            return 0
        u = self._Util()
        return u.gpu if self._nvml.nvmlDeviceGetUtilizationRates(self._handle, ctypes.byref(u)) == 0 else 0

    def pace(self):
        if not self._nvml:
            return
        now = time.monotonic()
        if now - self._last < 0.08:
            return
        self._last = now
        deadline = now + 0.6
        while self.gpu_pct() > self.max_pct - 5 and time.monotonic() < deadline:
            time.sleep(0.03 + self._jitter)

    def close(self):
        if self._nvml:
            try:
                self._nvml.nvmlShutdown()
            except Exception:
                pass
            self._nvml = self._handle = None


def _pid_alive(pid):
    if pid <= 0:
        return False
    if sys.platform == "win32":
        h = ctypes.windll.kernel32.OpenProcess(0x00100000, False, pid)
        if not h:
            return False
        code = ctypes.c_ulong()
        alive = bool(ctypes.windll.kernel32.GetExitCodeProcess(h, ctypes.byref(code))) and code.value == 259
        ctypes.windll.kernel32.CloseHandle(h)
        return alive
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


@contextlib.contextmanager
def gpu_render_lock():
    """Serialize GPU film renders across processes so parallel delegates never contend on the GPU."""
    if os.environ.get("VOICE_FILM_NO_LOCK") == "1":
        yield
        return
    lock = Path.home() / ".agents" / "voice-film-gpu.lock"
    lock.parent.mkdir(parents=True, exist_ok=True)
    pid = os.getpid()
    noted = False
    while True:
        try:
            fd = os.open(str(lock), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            try:
                os.write(fd, f"{pid}\n{time.time():.0f}\n".encode())
            finally:
                os.close(fd)
            break
        except FileExistsError:
            holder = 0
            try:
                holder = int(lock.read_text(encoding="utf-8").splitlines()[0])
            except Exception:
                pass
            stale = (holder > 0 and not _pid_alive(holder)) or (
                holder == 0 and lock.exists() and time.time() - lock.stat().st_mtime > 30
            )
            if stale:
                try:
                    lock.unlink()
                except OSError:
                    pass
                continue
            if not noted:
                print(f"[gpu-lock] waiting for another film render (pid {holder or '?'})", file=sys.stderr, flush=True)
                noted = True
            time.sleep(1.0)
    try:
        yield
    finally:
        try:
            if lock.exists() and int(lock.read_text(encoding="utf-8").splitlines()[0]) == pid:
                lock.unlink()
        except Exception:
            pass


def auto_workers(heavy=False, cap=6):
    """Pick parallel browser count from CPU cores, GPU headroom (>=30% free), and free RAM (>=6 GB headroom)."""
    gpu_cap = 4 if heavy else 6
    base = min(cap, gpu_cap, os.cpu_count() or 2)
    avail = avail_ram_gb()
    if avail is None:
        return base
    per_worker = 1.2 if heavy else 0.8
    return min(base, max(2, int((avail - 6.0) // per_worker)))


def open_film(pw, cfg, scale):
    b = launch_browser(pw, vulkan=False)
    page = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=scale)

    def serve(route):
        u = route.request.url.split("?")[0][len(HOST):]
        p = Path(unquote(u[5:])) if u.startswith("file/") else KIT / u
        if not p.is_file():
            return route.fulfill(status=404)
        route.fulfill(body=p.read_bytes(), content_type=mimetypes.guess_type(p.name)[0] or "application/octet-stream")

    page.route(HOST + "**", serve)
    page.goto(HOST + "film.html")
    return b, page, page.evaluate("c => build(c)", cfg)


def shoot(job):
    from playwright.sync_api import sync_playwright
    cfg, times, out, scale = job
    gpu = GpuLimiter()
    try:
        with sync_playwright() as pw:
            b, page, _ = open_film(pw, cfg, scale)
            for i, t in times:
                page.evaluate("t => seek(t)", t)
                page.screenshot(path=f"{out}/{i:05d}.jpg", type="jpeg", quality=95)
                gpu.pace()
            b.close()
    finally:
        gpu.close()


def run(a, theme):
    from playwright.sync_api import sync_playwright
    work = tempfile.mkdtemp(prefix="film-", dir=a.out)
    try:
        cfg = load(a.config, theme, work)
        with sync_playwright() as pw:
            b, _, info = open_film(pw, cfg, 1)
            b.close()
        if info["overflow"]:
            sys.exit(f"caption too long, shorten: {info['overflow']}")
        name, frames = cfg.get("file", "film"), Path(work) / "f"
        frames.mkdir()
        with gpu_render_lock():
            if a.check:
                times = [float(x) for x in a.at.split(",")] if a.at else [0, 1.5, *info["marks"], info["total"] - 1.9, info["total"]]
                shoot((cfg, list(enumerate(times)), str(frames), 0.5))
                cols = 4
                ff("-framerate", 1, "-i", frames / "%05d.jpg", "-vf", f"tile={cols}x{-(-len(times) // cols)}:padding=6", "-frames:v", 1, a.out / f"{name}-{theme}-sheet.jpg")
                return print(f"{theme}: {info['total']:.1f}s, sheet {a.out / f'{name}-{theme}-sheet.jpg'}")
            n = round(info["total"] * a.fps) * a.blur
            times = [(i, max(0, (i // a.blur + ((i % a.blur) - (a.blur - 1) / 2) / a.blur * 0.7) / a.fps)) for i in range(n)]
            workers = a.workers or auto_workers(heavy=False, cap=6)
            size = -(-n // workers)
            with ProcessPoolExecutor(workers) as ex:
                list(ex.map(shoot, [(cfg, times[k:k + size], str(frames), 1) for k in range(0, n, size)]))
        mixf = f"tmix=frames={a.blur},select='eq(mod(n\\,{a.blur})\\,{a.blur - 1})',setpts=N/({a.fps}*TB)," if a.blur > 1 else ""
        out = a.out / f"{name}-{theme}.mp4"
        ff("-framerate", a.fps * a.blur, "-i", frames / "%05d.jpg", "-vf", mixf + "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-r", a.fps,
           "-c:v", "libx264", "-preset", "slow", "-crf", a.crf, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", out)
        if "audio" in cfg:
            add_audio(out, cfg["audio"], info)
        ff("-ss", cfg.get("poster", info["marks"][1]), "-i", out, "-frames:v", 1, "-q:v", 3, a.out / f"{name}-{theme}-poster.jpg")
        print(f"{theme}: {out} {info['total']:.1f}s {out.stat().st_size // 1024} KB")
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("config")
    p.add_argument("--out", type=Path, default=Path("."))
    p.add_argument("--theme", default="both", choices=["light", "dark", "both"])
    p.add_argument("--check", action="store_true")
    p.add_argument("--at", help="with --check: comma separated seconds to show instead")
    p.add_argument("--fps", type=int, default=60)
    p.add_argument("--blur", type=int, default=2, help="subframes per frame, 1 turns motion blur off")
    p.add_argument("--crf", type=int, default=24)
    p.add_argument("--workers", type=int, default=0, help="parallel browsers (0 = auto from CPU and free RAM)")
    a = p.parse_args()
    a.out = a.out.resolve()
    a.out.mkdir(parents=True, exist_ok=True)
    for th in ["light", "dark"] if a.theme == "both" else [a.theme]:
        run(a, th)
