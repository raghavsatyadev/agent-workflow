"""Sounds of a "magic" film: a small stage heard from the front row. Added to KINDS of voice_sounds.py.

Kinds: roll (a drum roll that is cut short), snap (fingers), knock (knuckles on a wooden table), silk (a cloth that is swung), poof (something is gone), tap (a finger on glass),
boing (a card that springs back), curtain (heavy velvet on its rings).
"""
import numpy as np

R = 48000
tt = lambda d: np.arange(int(d * R)) / R


def roll(rng, band):
    s = tt(0.86)
    out = np.zeros(len(s))
    for i, a in enumerate(np.arange(0, 0.55, 0.031)):
        k = np.maximum(0, s - a - 0.003 * rng.random())
        out += (k > 0) * (0.35 + 0.65 * a / 0.55) * (0.8 + 0.2 * (i % 2)) * (band(rng.normal(size=len(s)), 900, 6500) * np.exp(-k * 75) + 0.5 * np.sin(2 * np.pi * 196 * k) * np.exp(-k * 60))
    k = np.maximum(0, s - 0.58)
    return 0.42 * out + (k > 0) * (0.8 * np.sin(2 * np.pi * (92 * k + 0.8 * (1 - np.exp(-k * 50)))) * np.exp(-k * 20) + 0.5 * band(rng.normal(size=len(s)), 1200, 7000) * np.exp(-k * 42))


def snap(rng, band):
    s = tt(0.16)
    return 1.1 * band(rng.normal(size=len(s)), 1400, 5200) * np.exp(-s * 105) + 0.55 * np.sin(2 * np.pi * 1850 * s) * np.exp(-s * 120)


def knock(rng, band):
    s = tt(0.3)
    return np.sin(2 * np.pi * (138 * s + 0.35 * (1 - np.exp(-s * 90)))) * np.exp(-s * 26) + 0.5 * np.sin(2 * np.pi * 372 * s) * np.exp(-s * 48) + 0.5 * band(rng.normal(size=len(s)), 500, 2600) * np.exp(-s * 130)


def silk(rng, band):
    s = tt(0.75)
    u = s / 0.75
    return (0.55 * band(rng.normal(size=len(s)), 700, 3200) + 0.3 * band(rng.normal(size=len(s)), 3000, 8500) * u) * np.sin(np.pi * u ** 0.7) ** 2 * (1 + 0.35 * np.sin(2 * np.pi * (9 * s + 7 * s * s)))


def poof(rng, band):
    s = tt(0.55)
    up = 2 * np.pi * np.cumsum(700 + 1500 * s / 0.55) / R
    return 0.8 * band(rng.normal(size=len(s)), 260, 2200) * np.exp(-s * 13) * np.minimum(1, s / 0.006) + 0.10 * (np.sin(up) + 0.5 * np.sin(1.5 * up)) * np.exp(-s * 8)


def tap(rng, band):
    s = tt(0.09)
    return 0.8 * np.sin(2 * np.pi * 640 * s) * np.exp(-s * 95) + 0.6 * band(rng.normal(size=len(s)), 1200, 5000) * np.exp(-s * 190)


def boing(rng, band):
    s = tt(0.5)
    p = 2 * np.pi * np.cumsum(150 + 60 * np.exp(-s * 9) + 26 * np.sin(2 * np.pi * 19 * s) * np.exp(-s * 6)) / R
    return 0.55 * (np.sin(p) + 0.45 * np.sin(2 * p) + 0.25 * np.sin(3 * p)) * np.exp(-s * 9) + 0.6 * band(rng.normal(size=len(s)), 900, 5000) * np.exp(-s * 90)


def curtain(rng, band):
    s = tt(0.85)
    u = s / 0.85
    out = 0.8 * band(rng.normal(size=len(s)), 160, 1500) * np.sin(np.pi * u) ** 1.3
    for a in np.sort(0.06 + 0.62 * rng.random(9)):
        k = np.maximum(0, s - a)
        out += 0.12 * (k > 0) * np.sin(2 * np.pi * (2300 + 900 * rng.random()) * k) * np.exp(-k * 120)
    return out


KINDS = {"roll": roll, "snap": snap, "knock": knock, "silk": silk, "poof": poof, "tap": tap, "boing": boing, "curtain": curtain}
