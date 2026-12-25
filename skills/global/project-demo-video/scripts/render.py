#!/usr/bin/env python
"""Render a project demo film: render.py demo.json --out DIR [--theme light|dark|both] [--check]

--check writes a contact sheet per theme instead of the video (a few seconds). Needs ffmpeg and Python Playwright.
"""
import argparse, json, mimetypes, os, shutil, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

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
    c["logo"] = url(base / c["logo"])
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


def open_film(pw, cfg, scale):
    b = pw.chromium.launch(channel="chrome", headless=True)
    page = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=scale)

    def serve(route):
        u = route.request.url.split("?")[0][len(HOST):]
        from urllib.parse import unquote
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
    with sync_playwright() as pw:
        b, page, _ = open_film(pw, cfg, scale)
        for i, t in times:
            page.evaluate("t => seek(t)", t)
            page.screenshot(path=f"{out}/{i:05d}.jpg", type="jpeg", quality=95)
        b.close()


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
        if a.check:
            times = [float(x) for x in a.at.split(",")] if a.at else [0, 1.5, *info["marks"], info["total"] - 1.9, info["total"]]
            shoot((cfg, list(enumerate(times)), str(frames), 0.5))
            cols = 4
            ff("-framerate", 1, "-i", frames / "%05d.jpg", "-vf", f"tile={cols}x{-(-len(times) // cols)}:padding=6", "-frames:v", 1, a.out / f"{name}-{theme}-sheet.jpg")
            return print(f"{theme}: {info['total']:.1f}s, sheet {a.out / f'{name}-{theme}-sheet.jpg'}")
        n = round(info["total"] * a.fps) * a.blur
        times = [(i, max(0, (i // a.blur + ((i % a.blur) - (a.blur - 1) / 2) / a.blur * 0.7) / a.fps)) for i in range(n)]
        size = -(-n // a.workers)
        with ProcessPoolExecutor(a.workers) as ex:
            list(ex.map(shoot, [(cfg, times[k:k + size], str(frames), 1) for k in range(0, n, size)]))
        mixf = f"tmix=frames={a.blur},select='eq(mod(n\\,{a.blur})\\,{a.blur - 1})',setpts=N/({a.fps}*TB)," if a.blur > 1 else ""
        out = a.out / f"{name}-{theme}.mp4"
        ff("-framerate", a.fps * a.blur, "-i", frames / "%05d.jpg", "-vf", mixf + "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-r", a.fps,
           "-c:v", "libx264", "-preset", "slow", "-crf", a.crf, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", out)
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
    p.add_argument("--workers", type=int, default=min(6, os.cpu_count() or 2))
    a = p.parse_args()
    a.out = a.out.resolve()
    a.out.mkdir(parents=True, exist_ok=True)
    for th in ["light", "dark"] if a.theme == "both" else [a.theme]:
        run(a, th)
