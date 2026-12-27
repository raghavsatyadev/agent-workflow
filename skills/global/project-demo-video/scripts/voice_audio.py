"""Sound for a voice-led film: the voice on top, music whose sections change on spoken words, small effects on every move.

Music is optional: a folder with music.json {"file", "bpm", "intro": [a, b], "full": [a, b], "calm": [a, b]} (seconds, on the beat).
Default folder ~/.agents/film-music; film.json "music" names another folder, false turns it off.
"""
import json, subprocess
from pathlib import Path

import numpy as np

from voice_levels import levels, tone

R, LEAD = 48000, 0.6
tt = lambda d: np.arange(int(d * R)) / R


def read(path, ch):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(R), "-ac", str(ch), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float).reshape(-1, ch)


def band(x, a, b):
    X, f = np.fft.rfft(x, axis=0), np.fft.rfftfreq(len(x), 1 / R)
    g = np.exp(-((np.log(np.maximum(f, 1) / np.sqrt(a * b)) / np.log(b / a) * 1.6) ** 2))
    return np.fft.irfft(X * (g if x.ndim == 1 else g[:, None]), len(x), axis=0)


def music(folder, n, c):
    """Lay out intro, build, full, calm and end so that each starts on its word and the drop lands on the main one."""
    m = json.loads((folder / "music.json").read_text(encoding="utf-8"))
    src, out = read(folder / m["file"], 2), np.zeros((n, 2))
    bar = 240 / m["bpm"]
    low = src - 0
    X, f = np.fft.rfft(low, axis=0), np.fft.rfftfreq(len(low), 1 / R)
    thin = np.fft.irfft(X / np.sqrt(1 + (260 / np.maximum(f, 1)) ** 6)[:, None], len(low), axis=0)

    def lay(a, b, sec, end_on=None, s=src, gain=1.0, fin=0.03, fout=0.12):
        """Fill film time a..b with a looped section; end_on aligns the section's end with that time."""
        s0, s1 = m[sec]
        ln = s1 - s0
        i, j = max(0, int(a * R)), min(n, int((b + fout) * R))
        if j <= i:
            return
        t = np.arange(i, j) / R
        pos = (t - end_on) % ln if end_on is not None else (t - a) % ln
        g = gain * np.clip((t - a) / fin, 0, 1) * np.clip((b + fout - t) / fout, 0, 1)
        out[i:j] += s[np.minimum(((s0 + pos) * R).astype(int), len(s) - 1)] * g[:, None]

    main, calm, end = c["main"], c["calm"], c.get("musicEnd", c["end"])   # musicEnd: one beat is the whole film, there is no end beat.
    early = main > calm - 4                             # No room for a drop: stay calm all the way.
    if early:
        lay(0, end, "intro", gain=1.5, fin=0.3)
    else:
        lay(0, main, "intro", end_on=main, gain=1.6, fin=0.3, fout=0.05)
        lay(max(0.5, main - 2 * bar), main - bar / 8, "full", end_on=main, s=thin, gain=0.45, fin=bar, fout=0.03)
        lay(main, calm - 0.12, "full", fin=0.003)
        lay(calm - 0.05, end, "calm", gain=1.7, fin=0.05)
    lay(end, n / R, "calm", gain=1.7, fin=0.01)
    return out


def glide(x, sec, rate):
    """Moving average of x over sec seconds, x has rate values a second."""
    k = int(sec * rate)
    w = np.hanning(k + 2)[1:-1]
    return np.convolve(np.pad(x, (k, k), "edge"), w / w.sum(), "same")[k:-k]


def level(bed, keep=0.12):
    """Bring the loud and quiet parts of a track together, so the music never falls away or jumps. keep: share of the difference that stays."""
    h = R // 50
    m = len(bed) // h
    lv = 10 * np.log10(glide((bed[:m * h] ** 2).mean(1).reshape(m, h).mean(1), 1.1, 50) + 1e-9)
    g = glide(np.clip((np.median(lv) - lv) * (1 - keep), -10, 14), 0.5, 50)
    return bed * (10 ** (np.interp(np.arange(len(bed)), np.arange(m) * h + h / 2, g) / 20))[:, None]


def voice_and_bed(base, film, info, n, T):
    """The voice in its place, its dip for the effects, and the music bed under it: what mix() writes and what voice_levels.py measures."""
    v = read(Path(base) / film.get("voice", "voice.mp3"), 1)[:, 0]
    v = v / np.abs(v).max()
    vo = np.zeros(n)
    i = int(LEAD * R)
    vo[i:i + len(v)] = v[:n - i]
    w = np.hanning(int(0.18 * R))
    size = 2 ** int(np.ceil(np.log2(n + len(w))))
    env = np.fft.irfft(np.fft.rfft(np.abs(vo), size) * np.fft.rfft(w / w.sum(), size), size)[len(w) // 2:len(w) // 2 + n]
    on, duck = env > 0.05, 1 - 0.5 * np.clip(env / 0.09, 0, 1)
    db = lambda x: 20 * np.log10(np.sqrt((x[on] ** 2).mean()) + 1e-9)
    folder = film.get("music", "~/.agents/film-music")
    folder = Path(base, Path(folder).expanduser()) if folder else None
    bed = np.zeros((n, 2))
    if folder and (folder / "music.json").is_file():
        track = tone(music(folder, n, info["CUES"]), info["CUES"].get("tone"), R)
        h = R // 50                                                # The dip under the voice is slow: it holds between words instead of pumping.
        slow = np.interp(np.arange(n), np.arange(0, n, h), glide(duck[::h], 1.6, 50))
        for a, b in zip(info["CUES"].get("hush", [])[::2], info["CUES"].get("hush", [])[1::2]):  # Real silence, for a word that needs it: out in 0.35 s, back in 0.5 s.
            t = np.arange(n) / R
            slow = slow * np.clip(np.maximum((a - t) / 0.35, (t - b) / 0.5), 0, 1)
        bed = (track if film.get("dynamics") else level(track)) * slow[:, None] * (np.clip((T - np.arange(n) / R) / 1.3, 0, 1) ** 1.3)[:, None]
        bed *= 10 ** ((db(vo * 0.85) - 12.5 - db(bed)) / 20)       # Music sits 12.5 dB under the voice.
    return vo, duck, bed, db


def mix(base, film, words, info, wav):
    c, T = info["CUES"], info["TOTAL"]
    n, rng = int(T * R), np.random.default_rng(7)
    fx, wet = np.zeros((n, 2)), np.zeros((n, 2))

    def add(t, s, g=1, p=0, send=0):
        i = int(t * R)
        s = s[max(0, -i):]
        i = max(0, i)
        s = s[:max(0, n - i)]
        st = np.stack([s * g * np.cos((p + 1) * np.pi / 4), s * g * np.sin((p + 1) * np.pi / 4)], 1) * 1.41
        fx[i:i + len(s)] += st
        wet[i:i + len(s)] += st * send

    def pluck(note, d=0.8):
        t, f = tt(d), 440 * 2 ** ((note - 69) / 12)
        return np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t * 9) * np.sin(4 * np.pi * f * t)) * np.exp(-t * 4.2) * np.minimum(1, t / 0.004)

    sfx = film.get("style", {}).get("sfx", {})                 # Optional overrides; a missing key keeps the old sound.
    for t in c["whoosh"]:
        if "move" in sfx:                                      # [low Hz, high Hz, seconds] of noise
            lo, hi, sec = sfx["move"]
            s = tt(sec)
            add(t - 0.18, band(rng.normal(size=len(s)), lo, hi) * np.exp(-(((s - sec * 0.55) / (sec * 0.2)) ** 2)), 0.5, rng.uniform(-0.3, 0.3), 0.25)
            continue
        s = tt(0.62)
        x, k = rng.normal(size=len(s)), s / 0.62
        add(t - 0.18, (band(x, 250, 900) * (1 - k) + band(x, 900, 3600) * k * 1.1) * np.exp(-(((s - 0.34) / 0.124) ** 2)), 0.5, rng.uniform(-0.3, 0.3), 0.25)
    for t in c["click"]:
        if "tap" in sfx:                                       # [Hz, decay]
            hz, dec = sfx["tap"]
            s = tt(0.05)
            add(t, np.sin(2 * np.pi * hz * s) * np.exp(-s * dec), 0.33, 0.2, 0.1)
            continue
        for dt, f in ((0, 2300), (0.075, 3000)):
            s = tt(0.025)
            add(t + dt, np.sin(2 * np.pi * f * s) * np.exp(-s * 330) + 0.5 * rng.normal(size=len(s)) * np.exp(-s * 500), 0.33, 0.2, 0.1)
    for i, t in enumerate(c["pop"]):
        s = tt(0.13)
        add(t, np.sin(2 * np.pi * ((520 + 38 * (i % 13)) * s + 1040 * s * s)) * np.exp(-s * 34) * np.minimum(1, s / 0.003), 0.17, np.sin(i * 1.9) * 0.6, 0.35)
    for a, d in zip(c["tick"][::2], c["tick"][1::2]):
        for k in np.linspace(0, 1, 26):
            s = tt(0.02)
            add(a + d * k, np.sin(2 * np.pi * (1500 + 900 * k) * s) * np.exp(-s * 260), 0.1, 0.3 - 0.6 * k, 0.15)
    for t in c["land"]:
        s = tt(0.16)
        if "land" in sfx:                                      # [Hz, decay]
            hz, dec = sfx["land"]
            add(t, np.sin(2 * np.pi * hz * s) * np.exp(-s * dec), 0.34, 0.1, 0.12)
            continue
        add(t, np.sin(2 * np.pi * (95 * s + 1.1 * (1 - np.exp(-s * 50)))) * np.exp(-s * 30) + 0.15 * rng.normal(size=len(s)) * np.exp(-s * 160), 0.34, 0.1, 0.12)
    for i, (t, g) in enumerate(zip(c.get("tock", [])[::2], c.get("tock", [])[1::2])):  # A stiff card's edge on the table: (time, loudness).
        s = tt(0.09)
        f = 640 * (1 + 0.09 * np.sin(i * 2.4))
        add(t, (np.sin(2 * np.pi * f * s) * np.exp(-s * 95) + 0.5 * np.sin(2 * np.pi * 2.76 * f * s) * np.exp(-s * 170) + 0.35 * rng.normal(size=len(s)) * np.exp(-s * 420)) * np.minimum(1, s / 0.0008), 0.42 * g, 0.35 * np.sin(i * 1.3), 0.2)
    for t in c.get("bell", []):                                # The ring bell: a hard strike, partials of a cast bell.
        s = tt(1.6)
        add(t, sum(g * np.sin(2 * np.pi * f * s) * np.exp(-s * d) for f, g, d in ((784, 1, 3), (1571, 0.6, 4.2), (2093, 0.45, 5.5), (3280, 0.3, 8), (4870, 0.16, 13))) * np.minimum(1, s / 0.001), 0.2, 0, 0.35)
    for t in c.get("shutter", []):                             # A camera shutter: two curtains and a little body.
        for dt, f, g in ((0, 1900, 0.55), (0.018, 900, 0.35), (0.085, 1500, 0.5), (0.105, 700, 0.3)):
            s = tt(0.05)
            add(t + dt, (band(rng.normal(size=len(s)), f * 0.6, f * 2.4) * 2.2 + 0.3 * np.sin(2 * np.pi * f * s)) * np.exp(-s * 130) * np.minimum(1, s / 0.0006), g, 0, 0.12)
    for t in c.get("buzz", []):                                # A watch that taps the wrist.
        s = tt(0.11)
        add(t, (np.sin(2 * np.pi * 172 * s) + 0.35 * np.sin(2 * np.pi * 344 * s)) * np.sin(np.pi * s / 0.11) ** 0.6, 0.3, 0.1, 0.05)
    for t in c["lock"]:
        s = tt(0.22)
        add(t, (np.sin(2 * np.pi * 1720 * s) * 0.4 + np.sin(2 * np.pi * 2610 * s) * 0.25) * np.exp(-s * 42) + np.sin(2 * np.pi * 150 * s) * np.exp(-s * 36), 0.42, 0, 0.3)
    for t in c["hit"]:
        s = tt(0.8)
        add(t, np.sin(2 * np.pi * (44 * s + 2.2 * (1 - np.exp(-s * 26)))) * np.exp(-s * 5.5) * np.minimum(1, s / 0.004), 0.5 if t == c["main"] else 0.3, 0, 0.25)
    for a, b in zip(c["sync"][::2], c["sync"][1::2]):
        add(a, pluck(81), 0.2, 0.5, 0.5)
        add(b, pluck(86), 0.2, -0.5, 0.5)
        add(b + 0.05, pluck(93), 0.2, -0.5, 0.5)
    s = tt(1.0)
    if film.get("riser", True) and c["main"] - 1 > LEAD + words[0][1] + 1:                 # A riser needs a drop to lead to; never over the first words.
        add(c["main"] - 1, band(rng.normal(size=len(s)), 1200, 6000) * s**2.4, 0.35, 0, 0.3)
    hum = 0
    if c.get("scene"):                                         # A "cabin" beat brings its own sounds and the hum of the road.
        from voice_sounds import add_scene
        hum = add_scene(c, n, add, band)
    if c.get("tide"):                                          # A "tide" beat: water, a hand, a clock.
        from voice_tide_sounds import add_tide
        add_tide(c, add, band)
    ir = tt(1.7)
    m = 2 ** int(np.ceil(np.log2(n + len(ir))))
    imp = [band(rng.normal(size=len(ir)), 200, 6000) * np.exp(-ir * 3.6) for _ in (0, 1)]
    fx += np.stack([np.fft.irfft(np.fft.rfft(wet[:, k], m) * np.fft.rfft(imp[k], m), m)[:n] for k in (0, 1)], 1) * 0.014

    vo, duck, bed, db = voice_and_bed(base, film, info, n, T)
    out = bed + hum + fx * 0.55 * (1 - 0.3 * (1 - duck) / 0.5)[:, None] + vo[:, None] * 0.85
    raw = (out * 0.5).astype(np.float32).tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-af", f"loudnorm=I=-15:TP={-3 if c.get('scene') else -1.5}:LRA=9", "-ar", str(R), str(wav)], input=raw, check=True)
    return f"voice {db(vo * 0.85):.1f} dB, music {db(bed):.1f} dB under it" if bed.any() else "no music file, voice and effects only"


def film_levels(base, film, info):
    """Loudness per frame for films that listen to their own sound ("aurora")."""
    T = info["TOTAL"]
    vo, _, bed, _ = voice_and_bed(base, film, info, int(T * R), T)
    return levels(vo, bed, T, R)
