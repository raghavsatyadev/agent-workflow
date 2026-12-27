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
from render import HOST, KIT, GpuLimiter, auto_workers, ff, gpu_render_lock, launch_browser
from voice_audio import film_levels, mix
from voice_check import beat_times, check_layout, lift_sheet


def clip_uses(node):
    """Every dict with a "clip" key, at any depth: beats, steps, layers, split sides, cards, compare and so on."""
    if isinstance(node, dict):
        if "clip" in node:
            yield node
        for v in node.values():
            yield from clip_uses(v)
    elif isinstance(node, list):
        for v in node:
            yield from clip_uses(v)


def footage(node, base, theme):
    """Give every "footage" its clip keys, or "missing" when its file is not there: the engine then shows "art" instead."""
    if isinstance(node, list):
        for v in node:
            footage(v, base, theme)
    elif isinstance(node, dict):
        if node.get("type") == "footage" and "src" in node:
            name = node["src"].replace("{theme}", theme)
            if (base / name).is_file():
                node.update(clip=node["src"], from_s=node.get("start", 0), speed=node.get("rate", 1))
            else:
                node.update(missing=True, artImg=node.get("art"))
                print(f"note: {name} is not there, using {node.get('art') or 'a plain drawn scene'}", file=sys.stderr)
        for v in list(node.values()):
            footage(v, base, theme)


def load(path, theme, work):
    """Read the film and its words, and cut recordings into frames.

    Each use gets its own cut: s["clipKey"] is the name, start, length, speed and crop (and ramp), so two uses of one file
    with different starts never share frames. "crop" [x, y, w, h] (0 to 1) cuts black bars; "ramp" [[film s, rate], ...]
    sets the speed by film time and is cut at 60 fps in source time.
    """
    base = Path(path).resolve().parent
    film = json.loads(Path(path).read_text(encoding="utf-8"))
    words = json.loads((base / film.get("words", "words.json")).read_text(encoding="utf-8"))
    words = [[w["text"], w["start"], w["end"]] if isinstance(w, dict) else w for w in words]
    clips = {}
    footage(film, base, theme)
    for s in clip_uses(film):
        name = s["clip"].replace("{theme}", theme)
        dur, speed, crop, ramp = s.get("dur", 6), s.get("speed", 1), s.get("crop"), s.get("ramp")
        key = "|".join(map(str, [name, s.get("from_s", 0), dur, speed, crop, s.get("px")]))
        if ramp:
            key += "|ramp|" + json.dumps(ramp)
        s["clipKey"] = key
        if key in clips:
            continue
        if dur > 6:
            print(f"warning: {name} clip is {dur} s of source; keep clips under 6 s", file=sys.stderr)
        d = Path(work) / f"clip{len(clips)}"
        d.mkdir()
        vf = []
        if crop:
            x, y, w, h = crop
            vf.append(f"crop=iw*{w}:ih*{h}:iw*{x}:ih*{y}")
        fps = 60 if ramp else 30
        if not ramp:
            vf.append(f"setpts=PTS/{speed}")
        vf += [f"fps={fps}", f"scale='min(iw,{s.get('px', 1400)})':-2"]
        ff("-ss", s.get("from_s", 0), "-i", base / name, "-t", dur, "-vf", ",".join(vf), "-q:v", 2, d / "%04d.jpg")
        n = len(list(d.glob("*.jpg")))
        if not n:
            sys.exit(f"no frames in {name}")
        clips[key] = {"dir": "abs/" + str(d).replace("\\", "/"), "n": n, "fps": fps, "ramp": ramp}
    return base, film, words, clips


ERRORS = []  # JS errors seen while rendering in this process; --check fails if any.


STAGE_BEATS = ("stage", "aurora", "cabin", "room", "crew", "clay", "lounge", "flatpack", "tide", "flatlay", "overprint", "magic", "noir", "glow")


def is_stage(film):
    return any(x.get("type") in STAGE_BEATS for x in film["beats"])


def open_film(pw, job, scale):
    base, film, words, clips, theme = job
    # The ray traced "stage" needs the GPU through Vulkan: D3D11 loses the context on its long draws.
    b = launch_browser(pw, vulkan=is_stage(film))
    page = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=scale)
    page.on("pageerror", lambda e: ERRORS.append(f"page error: {e}"))
    page.on("console", lambda m: ERRORS.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") and "favicon" not in m.text else None)

    def serve(route):
        u = unquote(route.request.url.split("?")[0][len(HOST):])
        p = Path(u[4:]) if u.startswith("abs/") else Path(base) / u[6:].replace("__up/", "../") if u.startswith("media/") else KIT / u
        if not p.is_file():
            return route.fulfill(status=404)
        route.fulfill(body=p.read_bytes(), content_type=mimetypes.guess_type(p.name)[0] or "application/octet-stream")

    page.route(HOST + "**", serve)
    page.goto(HOST + "voice.html")
    for s in film.get("scripts", []):                          # A film's own drawing code ("hud" scenes).
        page.add_script_tag(content=(Path(base) / s).read_text(encoding="utf-8"))
    try:
        info = page.evaluate("([f, w, t, c]) => build(f, w, t, c)", [film, words, theme, clips])
    except Exception as e:
        b.close()
        sys.exit("film.json: " + str(e).split("\n")[0].replace("Page.evaluate: Error: ", ""))
    return b, page, info


def shoot(a):
    from playwright.sync_api import sync_playwright
    job, times, out, scale = a
    gpu = GpuLimiter()
    try:
        with sync_playwright() as pw:
            b, page, _ = open_film(pw, job, scale)
            for i, t in times:
                page.evaluate("t => seek(t)", t)
                page.screenshot(path=f"{out}/{i:05d}.jpg", type="jpeg", quality=95)
                gpu.pace()
            b.close()
    finally:
        gpu.close()


def sub_time(i, blur, cuts):
    """Film time of picture i. The pictures of one frame never lie on both sides of a cut, so no frame shows two scenes."""
    mid = i // blur / 60
    t = mid + ((i % blur) - (blur - 1) / 2) / blur * 0.5 / 60
    for c in cuts:
        if (t >= c) != (mid >= c):
            t = c if mid >= c else c - 1e-4
    return max(0, t)


def run(a, theme):
    from playwright.sync_api import sync_playwright
    work = tempfile.mkdtemp(prefix="film-", dir=a.out)
    try:
        base, film, words, clips = load(a.config, theme, work)
        job = (str(base), film, words, clips, theme)
        with sync_playwright() as pw:
            b, page, info = open_film(pw, job, 1)
            if any(x.get("type") == "aurora" for x in film["beats"]):  # Its line moves with the sound, and the sound is known only now.
                film["levels"] = film_levels(base, film, info)
                b.close()
                b, page, info = open_film(pw, job, 1)
            name, frames, total, faults = film.get("file", "film"), Path(work) / "f", info["TOTAL"], []
            frames.mkdir()
            if a.check:
                faults, lifts = check_layout(page)
                beats = beat_times(page) if a.beats else []
                if lifts and not a.at:
                    lift_sheet(page, lifts, work, a.out / f"{name}-{theme}-lifts.jpg")
            b.close()
        with gpu_render_lock():
            if a.check:
                n = 24
                times = [float(x) for x in a.at.split(",")] if a.at else beats or [0.8 + k * (total - 1.2) / (n - 1) for k in range(n)]
                shoot((job, list(enumerate(times)), str(frames), a.shot_scale))
                if ERRORS:
                    sys.exit(f"{theme}: {len(ERRORS)} browser error(s):\n" + "\n".join(ERRORS[:20]))
                out = a.out / f"{name}-{theme}-sheet.jpg"
                ff("-framerate", 1, "-i", frames / "%05d.jpg", "-vf", f"tile=4x{-(-len(times) // 4)}:padding=6", "-frames:v", 1, out)
                if a.keep:
                    for i, t in enumerate(times):
                        shutil.copy(frames / f"{i:05d}.jpg", a.out / f"{name}-{theme}-{t:06.2f}.jpg")
                for _, m in faults:
                    print(f"{theme}: LAYOUT {m}")
                return print(f"{theme}: {total:.1f}s, {len(faults)} layout warning(s), 0 console errors, {out}, frames at " + " ".join(f"{t:.1f}" for t in times))
            n = round(total * 60) * a.blur
            times = [(i, sub_time(i, a.blur, info["CUTS"])) for i in range(n)]
            workers = a.workers or auto_workers(heavy=is_stage(film), cap=10)
            size = -(-n // workers)
            with ProcessPoolExecutor(workers) as ex:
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
    p.add_argument("--beats", action="store_true", help="with --check: start, middle and end of every beat and step")
    p.add_argument("--keep", action="store_true", help="with --check: also keep every frame as its own picture")
    p.add_argument("--shot-scale", type=float, default=0.5, help="with --check: 2 shows edges and corners as the full film has them")
    p.add_argument("--blur", type=int, default=1, help="pictures per frame: 1 is sharp, 8 or more is real motion blur, 2 to 4 show ghosts; keep 1 for the look studio, which blurs itself")
    p.add_argument("--scale", type=float, default=2, help="2 renders the full film at 2560x1600")
    p.add_argument("--crf", type=int, default=20, help="quality of the web copy, lower is sharper")
    p.add_argument("--width", type=int, default=1920, help="width of the web copy")
    p.add_argument("--workers", type=int, default=0, help="parallel browsers (0 = auto from CPU and free RAM)")
    a = p.parse_args()
    a.out = a.out.resolve()
    a.out.mkdir(parents=True, exist_ok=True)
    for th in ["light", "dark"] if a.theme == "both" else [a.theme]:
        run(a, th)
