"""Sounds of a "tide" film: water, a hand, a phone, a clock. Called by voice_audio.mix() when the film has CUES.tide.

The scene file pushes them itself: CUES.tide.push({ kind, t, v, d }), t in film seconds, v loudness 0 to 1, d length in seconds where it matters.
Kinds: sink, wash, unsplash, stop, tap, deny, clap, shutter, tick, paper, drop, click, ok, bump, put, tada.
"""
import numpy as np

R = 48000
tt = lambda d: np.arange(int(d * R)) / R
sweep = lambda f: 2 * np.pi * np.cumsum(f) / R


def ping(f, s, decay, at=0.0):
    k = np.maximum(0, s - at)
    return (s >= at) * np.sin(2 * np.pi * f * k) * np.exp(-k * decay) * np.minimum(1, k / 0.003)


def bubbles(rng, s, a, b, many, up=1):
    """Round little blips whose pitch rises, as air does when it leaves the water."""
    out = np.zeros(len(s))
    for at in rng.uniform(a, b, many):
        f, k = rng.uniform(330, 980), np.maximum(0, s - at)
        out += (s >= at) * np.sin(2 * np.pi * (f * k + up * f * 2.2 * k * k)) * np.exp(-k * rng.uniform(24, 46)) * np.minimum(1, k / 0.004) * rng.uniform(0.3, 1)
    return out


def sink(rng, band, d):
    s = tt(d + 0.8)
    x = rng.normal(size=len(s))
    k = np.clip(s / d, 0, 1)
    rush = (band(x, 500, 3000) * (1 - k) ** 1.5 + 1.3 * band(x, 90, 420) * k) * np.sin(np.pi * np.clip(s / (d + 0.8), 0, 1)) ** 0.8
    return 0.9 * rush + 0.5 * bubbles(rng, s, 0.3 * d, d + 0.4, 12)


def wash(rng, band, d):
    s = tt(d + 0.5)
    x, u = rng.normal(size=len(s)), s / (d + 0.5)
    swell = np.sin(np.pi * u ** 0.8) ** 1.6
    return 1.1 * (band(x, 160, 900) + 0.55 * band(x, 900, 5200) * u) * swell + 0.25 * bubbles(rng, s, 0.25, d, 9)


def splash(rng, band, d):
    s = tt(1.0)
    x = rng.normal(size=len(s))
    hit = np.sin(2 * np.pi * (70 * s + 2.0 * (1 - np.exp(-s * 24)))) * np.exp(-s * 13)
    return 1.3 * hit + 1.1 * band(x, 500, 6000) * np.exp(-s * 6.5) * np.minimum(1, s / 0.01) + 0.6 * bubbles(rng, s, 0.08, 0.6, 14)


def unsplash(rng, band, d):
    """A splash played backwards: the water closes over the hole."""
    return splash(rng, band, d)[::-1]


def stop(rng, band, d):
    """A tape that is held and turns round."""
    s = tt(0.55)
    f = 60 + 520 * np.abs(1 - s / 0.27) ** 1.5
    return 0.55 * np.sin(sweep(f)) * np.sin(np.pi * s / 0.55) + 0.5 * band(rng.normal(size=len(s)), 700, 3000) * np.abs(1 - s / 0.27).clip(0, 1) * np.sin(np.pi * s / 0.55)


def tap(rng, band, d):
    s = tt(0.12)
    return 0.8 * np.sin(2 * np.pi * 760 * s) * np.exp(-s * 75) + 0.5 * band(rng.normal(size=len(s)), 900, 4200) * np.exp(-s * 190)


def deny(rng, band, d):
    s = tt(0.42)
    return sum(np.tanh(2 * np.sin(2 * np.pi * f * s)) * 0.42 * np.clip((s - a) / 0.008, 0, 1) * np.clip((a + 0.12 - s) / 0.03, 0, 1) for a, f in ((0, 190), (0.18, 150)))


def clap(rng, band, d):
    """The phone lands in the palm."""
    s = tt(0.2)
    return 1.1 * band(rng.normal(size=len(s)), 350, 2200) * np.exp(-s * 48) + 0.8 * np.sin(2 * np.pi * 140 * s) * np.exp(-s * 34)


def shutter(rng, band, d):
    s = tt(0.24)
    x = rng.normal(size=len(s))
    return sum(g * (s >= a) * band(x, f * 0.6, f * 2.4) * 2.2 * np.exp(-np.maximum(0, s - a) * 130) for a, f, g in ((0, 1900, 0.8), (0.018, 900, 0.5), (0.085, 1500, 0.7), (0.105, 700, 0.4)))


def tick(rng, band, d):
    """Clock hands that run: fast in the middle, slow at both ends."""
    s = tt(d + 0.1)
    out = np.zeros(len(s))
    for i in range(int(d * 13)):
        u = (i + 0.5) / int(d * 13)
        k = np.maximum(0, s - d * (0.5 + np.arcsin(2 * u - 1) / np.pi))
        out += (k > 0) * (np.sin(2 * np.pi * (1650 if i % 2 else 2150) * k) * np.exp(-k * 210) + 0.4 * np.sin(2 * np.pi * 480 * k) * np.exp(-k * 120)) * 0.7
    return out


def paper(rng, band, d):
    s = tt(0.42)
    return 0.9 * band(rng.normal(size=len(s)), 1300, 6500) * np.sin(np.pi * s / 0.42) ** 2 * (0.6 + 0.4 * np.sin(sweep(30 + 40 * s)))


def drop(rng, band, d):
    """The line goes: two soft notes down."""
    s = tt(0.7)
    return 0.6 * ping(587, s, 9) + 0.6 * ping(392, s, 7, 0.16)


def click(rng, band, d):
    s = tt(0.13)
    x = rng.normal(size=len(s))
    return sum(g * (s >= a) * (np.sin(2 * np.pi * f * (s - a)) * np.exp(-np.maximum(0, s - a) * 300) + 0.5 * x * np.exp(-np.maximum(0, s - a) * 480)) for a, f, g in ((0, 2300, 0.8), (0.075, 3000, 0.7)))


def ok(rng, band, d):
    s = tt(0.9)
    return 0.5 * ping(659, s, 6) + 0.5 * ping(988, s, 5, 0.11)


def bump(rng, band, d):
    """Two friendly machines knock together."""
    s = tt(0.24)
    return np.sin(2 * np.pi * (170 * s + 0.6 * (1 - np.exp(-s * 60)))) * np.exp(-s * 30) + 0.5 * np.sin(2 * np.pi * 920 * s) * np.exp(-s * 90)


def put(rng, band, d):
    s = tt(0.3)
    return 1.2 * np.sin(2 * np.pi * (105 * s + 1.0 * (1 - np.exp(-s * 50)))) * np.exp(-s * 26) + 0.4 * band(rng.normal(size=len(s)), 500, 3000) * np.exp(-s * 90)


def tada(rng, band, d):
    """A very small fanfare for a very small masterpiece."""
    s = tt(1.7)
    out = np.zeros(len(s))
    for a, notes in ((0, (523, 659, 784)), (0.17, (523, 698, 880)), (0.34, (587, 784, 988, 1175))):
        k = np.maximum(0, s - a)
        e = (s >= a) * np.minimum(1, k / 0.02) * np.exp(-k * (3.0 if a > 0.3 else 11))
        out += sum(np.sin(2 * np.pi * f * k) + 0.3 * np.sin(4 * np.pi * f * k) for f in notes) * e / len(notes)
    return 0.8 * out


KINDS = {f.__name__: f for f in (sink, wash, unsplash, stop, tap, deny, clap, shutter, tick, paper, drop, click, ok, bump, put, tada)}
LOUD = {"sink": 0.75, "wash": 0.6, "unsplash": 0.38, "tada": 0.85, "tick": 0.45, "stop": 0.4}


def add_tide(c, add, band):
    rng = np.random.default_rng(41)
    for s in c["tide"]:
        if s["kind"] not in KINDS:
            raise SystemExit(f'tide: unknown sound "{s["kind"]}", use one of {", ".join(KINDS)}')
        add(s["t"], KINDS[s["kind"]](rng, band, s.get("d") or 1.0), LOUD.get(s["kind"], 0.5) * s.get("v", 1), 0, 0.22)
