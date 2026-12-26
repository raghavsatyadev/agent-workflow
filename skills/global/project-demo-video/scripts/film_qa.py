#!/usr/bin/env python
"""Check finished films by numbers: film_qa.py FILM.mp4 [...]   Exit 1 if any film fails. Needs ffmpeg and numpy.

blank    0.4 s or more with nothing on screen while the film has sound (a beat that did not draw)
frozen   more than 5 s without any movement
loop     first against last frame (SSIM); a warning, because not every film loops
sound    -15 LUFS +-1.5, true peak at most -1 dB, as long as the picture
stream   h264, yuv420p, 60 fps, bt709
Flickers of one frame: find_jumps.py. Look at the sheet too: numbers do not see a wrong word or a covered label.
"""
import json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

W, H = 480, 300


def run(*a):
    return subprocess.run(a, capture_output=True)


def spans(mask, fps, least):
    """(start, end) in seconds of every run of True that lasts at least `least` seconds."""
    edge = np.flatnonzero(np.diff(np.concatenate([[0], mask.astype(np.int8), [0]])))
    return [(a / fps, b / fps) for a, b in zip(edge[::2], edge[1::2]) if (b - a) / fps >= least]


def check(path):
    fails, warns = [], []
    info = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path).stdout or b"{}")
    video = next((s for s in info.get("streams", []) if s["codec_type"] == "video"), None)
    if not video:
        return ["no picture stream"], [], "unreadable"
    audio = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    num, den = map(int, video["r_frame_rate"].split("/"))
    fps, dur = num / den, float(video.get("duration") or info["format"]["duration"])
    for key, want in (("codec_name", "h264"), ("pix_fmt", "yuv420p"), ("color_space", "bt709")):
        if video.get(key) != want:
            fails.append(f"stream {key} is {video.get(key)}, want {want}")
    if abs(fps - 60) > 0.1:
        fails.append(f"stream is {fps:.2f} fps, want 60")

    step = 10                                                  # frames per second looked at
    raw = run("ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={step},scale={W}:{H},format=gray", "-f", "rawvideo", "-").stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.int16)
    # Text and pictures have hard edges; a plain fill or a soft glow has none.
    edges = np.array([(np.abs(np.diff(f, axis=1)) > 18).sum() + (np.abs(np.diff(f, axis=0)) > 18).sum() for f in a])
    fails += [f"blank {s:.1f} to {e:.1f} s" for s, e in spans(edges < 30, step, 0.4)]
    still = np.array([np.abs(y - x).max() < 6 for x, y in zip(a, a[1:])])
    fails += [f"frozen {s:.1f} to {e:.1f} s" for s, e in spans(still, step, 5)]

    end = max(0, dur - 1.5 / fps)
    log = run("ffmpeg", "-hide_banner", "-i", path, "-ss", f"{end:.3f}", "-i", path, "-filter_complex",
              "[0:v]trim=end_frame=1,setpts=0[x];[1:v]trim=end_frame=1,setpts=0[y];[x][y]ssim", "-f", "null", "-").stderr.decode("utf-8", "replace")
    m = re.search(r"All:([\d.]+)", log)
    loop = float(m.group(1)) if m else 0
    if loop < 0.98:
        warns.append(f"loop SSIM {loop:.3f}")

    level = "silent"
    if audio:
        log = run("ffmpeg", "-hide_banner", "-i", path, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-").stderr.decode("utf-8", "replace")
        tail = log[log.rfind("Summary:"):]
        lufs, peak = float(re.search(r"I:\s+(-?[\d.]+|-inf)", tail)[1]), float(re.search(r"Peak:\s+(-?[\d.]+|-inf)", tail)[1])
        level = f"{lufs:.1f} LUFS, peak {peak:.1f} dB"
        if abs(lufs + 15) > 1.5:
            fails.append(f"sound {lufs:.1f} LUFS, want -15")
        if peak > -1:
            fails.append(f"sound peaks at {peak:.1f} dB")
        gap = abs(float(audio.get("duration", dur)) - dur)
        if gap > 0.1:
            fails.append(f"sound and picture differ by {gap:.2f} s")
    return fails, warns, f"{video['width']}x{video['height']} {dur:.1f}s, {level}"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    bad, films = 0, sys.argv[1:]
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(check, films))
    for f, (fails, warns, note) in zip(films, results):
        bad += bool(fails)
        print(f"{'FAIL' if fails else 'ok  '} {f}  ({note})")
        for x in fails + ["note: " + w for w in warns]:
            print("     " + x)
    sys.exit(bool(bad))
