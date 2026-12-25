#!/usr/bin/env python
"""Render a voice-led film: voice_film.py film.json --out DIR [--theme light|dark|both] [--check [--at 1,2.5]]

film.json sits next to voice.mp3 and words.json ([[word, start, end], ...]). --check writes a contact sheet (seconds).
Needs ffmpeg, Google Chrome, Python Playwright and numpy.
"""
import argparse, json, mimetypes, os, shutil, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import HOST, KIT, ff
from voice_audio import mix


def load(path, theme, work):
    """Read the film and its words, and cut recordings into frames."""
    base = Path(path).resolve().parent
    film = json.loads(Path(path).read_text(encoding="utf-8"))
    words = json.loads((base / film.get("words", "words.json")).read_text(encoding="utf-8"))
    words = [[w["text"], w["start"], w["end"]] if isinstance(w, dict) else w for w in words]
    clips = {}
    for beat in film["beats"]:
        for s in [beat, *beat.get("steps", [])]:
            if "clip" not in s or s["clip"].replace("{theme}", theme) in clips:
                continue
            name = s["clip"].replace("{theme}", theme)
            d = Path(work) / f"clip{len(clips)}"
            d.mkdir()
            ff("-ss", s.get("from_s", 0), "-i", base / name, "-t", s.get("dur", 6), "-vf", f"setpts=PTS/{s.get('speed', 1)},fps=30,scale='min(iw,1400)':-2", "-q:v", 2, d / "%04d.jpg")
            n = len(list(d.glob("*.jpg")))
            if not n:
                sys.exit(f"no frames in {name}")
            clips[name] = {"dir": "abs/" + str(d).replace("\\", "/"), "n": n, "fps": 30}
    return base, film, words, clips


def open_film(pw, job, scale):
    base, film, words, clips, theme = job
    b = pw.chromium.launch(channel="chrome", headless=True)
    page = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=scale)

    def serve(route):
        u = unquote(route.request.url.split("?")[0][len(HOST):])
        p = Path(u[4:]) if u.startswith("abs/") else Path(base) / u[6:].replace("__up/", "../") if u.startswith("media/") else KIT / u
        if not p.is_file():
            return route.fulfill(status=404)
        route.fulfill(body=p.read_bytes(), content_type=mimetypes.guess_type(p.name)[0] or "application/octet-stream")

    page.route(HOST + "**", serve)
    page.goto(HOST + "voice.html")
    try:
        info = page.evaluate("([f, w, t, c]) => build(f, w, t, c)", [film, words, theme, clips])
    except Exception as e:
        b.close()
        sys.exit("film.json: " + str(e).split("\n")[0].replace("Page.evaluate: Error: ", ""))
    return b, page, info


def shoot(a):
    from playwright.sync_api import sync_playwright
    job, times, out, scale = a
    with sync_playwright() as pw:
        b, page, _ = open_film(pw, job, scale)
        for i, t in times:
            page.evaluate("t => seek(t)", t)
            page.screenshot(path=f"{out}/{i:05d}.jpg", type="jpeg", quality=95)
        b.close()


def run(a, theme):
    from playwright.sync_api import sync_playwright
    work = tempfile.mkdtemp(prefix="film-", dir=a.out)
    try:
        base, film, words, clips = load(a.config, theme, work)
        job = (str(base), film, words, clips, theme)
        with sync_playwright() as pw:
            b, _, info = open_film(pw, job, 1)
            b.close()
        name, frames, total = film.get("file", "film"), Path(work) / "f", info["TOTAL"]
        frames.mkdir()
        if a.check:
            n = 24
            times = [float(x) for x in a.at.split(",")] if a.at else [0.8 + k * (total - 1.2) / (n - 1) for k in range(n)]
            shoot((job, list(enumerate(times)), str(frames), 0.5))
            out = a.out / f"{name}-{theme}-sheet.jpg"
            ff("-framerate", 1, "-i", frames / "%05d.jpg", "-vf", f"tile=4x{-(-len(times) // 4)}:padding=6", "-frames:v", 1, out)
            return print(f"{theme}: {total:.1f}s, {out}, frames at " + " ".join(f"{t:.1f}" for t in times))
        n = round(total * 60) * a.blur
        times = [(i, max(0, (i // a.blur + ((i % a.blur) - (a.blur - 1) / 2) / a.blur * 0.5) / 60)) for i in range(n)]
        size = -(-n // a.workers)
        with ProcessPoolExecutor(a.workers) as ex:
            list(ex.map(shoot, [(job, times[k:k + size], str(frames), a.scale) for k in range(0, n, size)]))
        tm = f"tmix=frames={a.blur},select='eq(mod(n\\,{a.blur})\\,{a.blur - 1})',setpts=N/(60*TB)," if a.blur > 1 else ""
        silent, wav, out = Path(work) / "v.mp4", Path(work) / "a.wav", a.out / f"{name}-{theme}.mp4"
        full, bt709 = a.out / f"{name}-{theme}-full.mp4", ("-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709")
        ff("-framerate", 60 * a.blur, "-i", frames / "%05d.jpg", "-vf", tm + "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-r", 60, "-c:v", "libx264", "-preset", "slow", "-crf", 17, *bt709, silent)
        note = mix(base, film, words, info, wav)
        credit = film.get("credit", "Voice: ElevenLabs (elevenlabs.io). Music: Google Flow Music.")
        sound = ("-c:a", "aac", "-b:a", "256k", "-metadata", f"comment={credit}", "-movflags", "+faststart")
        ff("-i", silent, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", *sound, full)
        ff("-i", silent, "-i", wav, "-map", "0:v", "-map", "1:a", "-vf", f"scale={a.width}:-2:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", a.crf, *bt709, *sound, out)
        ff("-ss", film.get("poster", info["CUES"]["main"] + 1), "-i", out, "-frames:v", 1, "-q:v", 3, a.out / f"{name}-{theme}-poster.jpg")
        print(f"{theme}: {out} {total:.1f}s {out.stat().st_size // 1024} KB, {note}")
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("config")
    p.add_argument("--out", type=Path, default=Path("."))
    p.add_argument("--theme", default="both", choices=["light", "dark", "both"])
    p.add_argument("--check", action="store_true")
    p.add_argument("--at", help="with --check: comma separated film seconds")
    p.add_argument("--blur", type=int, default=3)
    p.add_argument("--scale", type=float, default=2, help="2 renders the full film at 2560x1600")
    p.add_argument("--crf", type=int, default=20, help="quality of the web copy, lower is sharper")
    p.add_argument("--width", type=int, default=1920, help="width of the web copy")
    p.add_argument("--workers", type=int, default=min(10, os.cpu_count() or 2))
    a = p.parse_args()
    a.out = a.out.resolve()
    a.out.mkdir(parents=True, exist_ok=True)
    for th in ["light", "dark"] if a.theme == "both" else [a.theme]:
        run(a, th)
