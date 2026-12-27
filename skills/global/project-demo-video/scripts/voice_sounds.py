"""Sounds of a "cabin" or "lounge" film: what is really heard in the front of a car or in front of a TV. Called by voice_audio.mix() when the film has CUES.scene.

A beat's "sounds": [{"kind", "at", "gain", "pan"}]. Kinds: needle, drawer, clack, creak, brake, rattle, card, slide, meow, zap (a TV channel change), crunch (one piece of popcorn).
The hum of the road needs no entry: it follows CUES.road, the speed of the car ten times a second (0 to about 1).
"""
import numpy as np

import voice_sounds_magic

R = 48000
tt = lambda d: np.arange(int(d * R)) / R


def sweep(f):
    """Phase of a tone whose frequency (Hz) changes over time."""
    return 2 * np.pi * np.cumsum(f) / R


def drawer(rng, band):
    s = tt(1.15)
    rub = band(rng.normal(size=len(s)), 180, 1500) * np.clip(s / 0.15, 0, 1) * np.clip((0.86 - s) / 0.10, 0, 1) * (0.55 + 0.45 * s / 0.86) * (1 + 0.35 * np.sin(sweep(17 + 14 * s)))
    k = np.maximum(0, s - 0.86)
    thud = (s >= 0.86) * (np.sin(2 * np.pi * (78 * k + 0.9 * (1 - np.exp(-k * 60)))) * np.exp(-k * 19) + 0.5 * band(rng.normal(size=len(s)), 300, 2200) * np.exp(-k * 55))
    return 0.30 * rub + 0.95 * thud


def clack(rng, band):
    s = tt(0.4)
    out = np.zeros(len(s))
    for a, f, g in ((0, 420, 0.7), (0.085, 610, 1)):
        k = np.maximum(0, s - a)
        out += g * (s >= a) * (np.sin(2 * np.pi * f * k) * np.exp(-k * 70) + 0.4 * np.sin(2 * np.pi * 2.6 * f * k) * np.exp(-k * 130) + 0.7 * band(rng.normal(size=len(s)), 900, 5000) * np.exp(-k * 210))
    return out


def creak(rng, band):
    s = tt(0.95)
    f = 26 + 34 * np.sin(np.pi * s / 0.95) + 5 * np.sin(s * 23)
    stick = np.maximum(0, np.sin(sweep(f))) ** 14
    x = band(stick * (1 + 0.4 * rng.normal(size=len(s))), 480, 2600)
    return 2.4 * x * np.sin(np.pi * s / 0.95) ** 0.7


def brake(rng, band):
    s = tt(1.9)
    f = 1080 - 330 * np.clip(s / 0.7, 0, 1) + 16 * np.sin(s * 90) + band(rng.normal(size=len(s)), 8, 40) * 60
    on = np.clip(s / 0.03, 0, 1) * np.clip((0.66 - s) / 0.14, 0, 1)
    tyre = (np.sin(sweep(f)) + 0.6 * np.sin(sweep(f * 1.52)) + 0.35 * np.sin(sweep(f * 2.03))) * (0.6 + 0.4 * band(rng.normal(size=len(s)), 20, 90)) + 1.1 * band(rng.normal(size=len(s)), 700, 3400)
    k = np.maximum(0, s - 0.50)
    jolt = (s >= 0.50) * (1.5 * np.sin(2 * np.pi * (46 * k + 1.7 * (1 - np.exp(-k * 28)))) * np.exp(-k * 7) + 0.4 * band(rng.normal(size=len(s)), 120, 900) * np.exp(-k * 22))
    return 0.8 * np.tanh(0.42 * tyre * on + 1.1 * jolt)


def rattle(rng, band):
    s = tt(0.9)
    out = np.zeros(len(s))
    for a in np.cumsum(0.05 + 0.055 * np.arange(6)) - 0.05:
        k = np.maximum(0, s - a)
        out += (s >= a) * np.exp(-a * 3) * (np.sin(2 * np.pi * (520 + 160 * rng.random()) * k) * np.exp(-k * 90) + band(rng.normal(size=len(s)), 1500, 6000) * np.exp(-k * 160))
    return out


def card(rng, band):
    s = tt(0.14)
    return band(rng.normal(size=len(s)), 700, 4200) * np.exp(-s * 60) + 0.5 * np.sin(2 * np.pi * 300 * s) * np.exp(-s * 70)


def slide(rng, band):
    s = tt(0.7)
    return 0.6 * band(rng.normal(size=len(s)), 500, 2600) * np.exp(-(((s - 0.32) / 0.15) ** 2))


def meow(rng, band):
    s = tt(0.62)
    u = s / 0.62
    f = 560 + 330 * np.sin(np.pi * np.clip(u * 1.15, 0, 1)) - 130 * u
    p = sweep(f * (1 + 0.012 * np.sin(s * 38)))
    v = np.sin(p) + 0.55 * np.sin(2 * p) + (0.15 + 0.4 * np.sin(np.pi * u)) * np.sin(3 * p) + 0.15 * np.sin(4 * p)
    return 0.45 * (v + 0.10 * band(rng.normal(size=len(s)), 1500, 5000)) * np.sin(np.pi * u) ** 0.8


def zap(rng, band):
    """A television changes channel: a relay click, a breath of static, the tube settling."""
    t = np.arange(int(0.26 * R)) / R
    return (np.sin(2 * np.pi * 1500 * t) * np.exp(-t * 420) + 0.55 * band(rng.normal(size=len(t)), 900, 5200) * np.exp(-((t - 0.05) / 0.035) ** 2)
            + 0.22 * np.sin(2 * np.pi * (190 - 160 * t) * t) * np.exp(-t * 16) * np.minimum(1, t / 0.01))


def crunch(rng, band):
    """One piece of popcorn, eaten in a quiet room: a handful of tiny cracks, first dense, then few."""
    n = int(0.42 * R)
    out = np.zeros(n)
    for i, a in enumerate(np.sort(rng.beta(1.1, 2.6, 26) * 0.34)):
        k = int(0.018 * R)
        t = np.arange(k) / R
        c = rng.normal(size=k) * np.exp(-t * rng.uniform(260, 620))
        j = int(a * R)
        out[j:j + k] += c[:n - j] * rng.uniform(0.35, 1.0) * (1 - a)
    return 0.9 * band(out, 700, 6500) + 0.5 * band(out, 180, 700)


def needle(rng, band):
    """A needle comes down on a record: a soft bump, a breath of the groove, a few crackles."""
    s = tt(1.1)
    out = 0.9 * np.sin(2 * np.pi * (74 - 14 * s) * s) * np.exp(-s * 26) + 0.10 * band(rng.normal(size=len(s)), 900, 5200) * np.minimum(1, s / 0.05) * np.exp(-s * 2.4)
    for a in np.sort(rng.uniform(0.05, 0.9, 13)):
        j, k = int(a * R), int(0.004 * R)
        out[j:j + k] += (rng.normal(size=k) * np.exp(-np.arange(k) / (0.0009 * R)) * rng.uniform(0.15, 0.5) * (1.1 - a))[:len(out) - j]
    return out


KINDS = {"needle": needle, "zap": zap, "crunch": crunch, "drawer": drawer, "clack": clack, "creak": creak, "brake": brake, "rattle": rattle, "card": card, "slide": slide, "meow": meow}
KINDS.update(voice_sounds_magic.KINDS)


def add_scene(c, n, add, band):
    """Play the sounds of the scene and return the hum of the road (n samples, stereo)."""
    rng = np.random.default_rng(23)
    for s in c.get("scene", []):
        if s["kind"] not in KINDS:
            raise SystemExit(f'sounds: unknown kind "{s["kind"]}", use one of {", ".join(KINDS)}')
        add(s["t"], KINDS[s["kind"]](rng, band), 0.5 * s.get("gain", 1), s.get("pan", 0), 0.12)
    if "road" not in c:
        return np.zeros((n, 2))
    v = np.interp(np.arange(n) / R, np.arange(len(c["road"])) / 10, np.convolve(np.pad(c["road"], 2, "edge"), np.ones(5) / 5, "valid"))
    hum = np.stack([1.0 * band(rng.normal(size=n), 45, 190) + 0.30 * band(rng.normal(size=n), 300, 1500) for _ in (0, 1)], 1)
    hum *= 1 + 0.18 * np.interp(np.arange(n) / R, np.arange(int(n / R / 0.7) + 2) * 0.7, rng.normal(size=int(n / R / 0.7) + 2)).clip(-1.5, 1.5)[:, None]
    return hum * (v ** 1.4)[:, None] * 0.05
