"""What a picture can hear: loudness of the voice and of eight bands of the music for every film frame, and a tone change of the music.

A film with an "aurora" beat gets film["levels"] = {"fps": 60, "voice": [...], "bands": [[8 values], ...]}, all 0 to 1.
They are measured on the same sound mix() writes, so the picture follows what is heard. No state is left for the page: any frame can be drawn alone.
"""
import numpy as np

FPS = 60
EDGES = [40, 90, 180, 360, 720, 1500, 3000, 6000, 12000]


def follow(x, up, down):
    """Fast up, slow down (seconds), x has FPS values a second."""
    a, b, y, out = np.exp(-1 / (up * FPS)), np.exp(-1 / (down * FPS)), 0.0, np.empty(len(x))
    for i, v in enumerate(x):
        k = a if v > y else b
        y = v + (y - v) * k
        out[i] = y
    return out


def frames(x, n, rate):
    """Loudness per film frame, from a window of 2 frames around it."""
    p = np.concatenate([[0], np.cumsum(x**2)])
    at = np.arange(n) / FPS * rate
    a, b = np.clip(at - rate / FPS, 0, len(x)).astype(int), np.clip(at + rate / FPS, 0, len(x)).astype(int)
    return np.sqrt((p[b] - p[a]) / np.maximum(1, b - a))


def levels(vo, bed, total, rate):
    n = int(total * FPS) + 2
    v = follow(frames(vo, n, rate), 0.02, 0.11)
    mono = bed.mean(1)
    size = 2 ** int(np.ceil(np.log2(len(mono) + 1)))
    spec, f = np.fft.rfft(mono, size), np.fft.rfftfreq(size, 1 / rate)
    bands = []
    for lo, hi in zip(EDGES, EDGES[1:]):
        e = follow(frames(np.fft.irfft(np.where((f >= lo) & (f < hi), spec, 0), size)[:len(mono)], n, rate), 0.045, 0.16)
        bands.append(np.clip(e / (np.percentile(e, 96) + 1e-9), 0, 1.2) if e.max() > 1e-6 else e * 0)
    return {"fps": FPS, "voice": np.round(np.clip(v / (np.percentile(v, 97) + 1e-9), 0, 1.2), 3).tolist(), "bands": np.round(np.array(bands).T, 3).tolist()}


def tone(track, keys, rate):
    """Turn bass, middle and treble of the music up or down over time: keys [[film s, low dB, mid dB, high dB], ...], each reached in 0.3 s."""
    if not keys:
        return track
    size = 2 ** int(np.ceil(np.log2(len(track) + 1)))
    spec, f = np.fft.rfft(track, size, axis=0), np.fft.rfftfreq(size, 1 / rate)
    low = 1 / (1 + (f / 260) ** 4)
    high = 1 - 1 / (1 + (f / 2200) ** 4)
    t, out = np.arange(len(track)) / rate, 0
    for i, w in enumerate((low, 1 - low - high, high)):
        db, last = np.zeros(len(t)), 0
        for k in keys:
            u = np.clip((t - k[0]) / 0.3, 0, 1)
            db += (k[1 + i] - last) * u * u * (3 - 2 * u)
            last = k[1 + i]
        out = out + np.fft.irfft(spec * w[:, None], size, axis=0)[:len(track)] * (10 ** (db / 20))[:, None]
    return out
