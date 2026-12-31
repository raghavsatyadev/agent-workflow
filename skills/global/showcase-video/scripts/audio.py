"""Original synthesized 120 BPM score + UI sounds, locked to timeline.json."""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage: audio.py <project_dir>")
    proj = Path(sys.argv[1]).resolve()
    T = json.loads((proj / "timeline.json").read_text(encoding="utf-8"))
    (proj / "work").mkdir(exist_ok=True)
    dur = float(T["duration"])
    SR = 48000
    N = int(round(SR * dur))
    rng = np.random.default_rng(int(T.get("audioSeed", 3)))
    mus = np.zeros((N, 2))
    drm = np.zeros((N, 2))
    fx = np.zeros((N, 2))
    wet = np.zeros((N, 2))
    tt = lambda d: np.arange(int(d * SR)) / SR

    def gain(fr, f, k, o):
        fr = np.maximum(fr, 1e-3)
        if k == "band":
            return gain(fr, f[0], "high", o) * gain(fr, f[1], "low", o)
        return 1 / np.sqrt(1 + ((fr / f) if k == "low" else (f / fr)) ** (2 * o))

    def filt(x, f, k="low", o=2):
        n = len(x) + 4096
        g = gain(np.fft.rfftfreq(n, 1 / SR), f, k, o)
        g = g[:, None] if x.ndim == 2 else g
        return np.fft.irfft(np.fft.rfft(x, n, axis=0) * g, n, axis=0)[: len(x)]

    def fftconvolve(a, b):
        n = len(a) + len(b)
        return np.fft.irfft(np.fft.rfft(a, n) * np.fft.rfft(b, n), n)

    def put(bus, t, x, g=1, pan=0):
        i = int(round(t * SR))
        if i >= N:
            return
        if i < 0:
            x = x[-i:]
            i = 0
        x = x[: N - i]
        L = np.cos((pan + 1) * np.pi / 4) * 1.414
        R = np.sin((pan + 1) * np.pi / 4) * 1.414
        bus[i : i + len(x)] += (x[:, None] * [L, R] if x.ndim == 1 else x) * g

    hz = lambda m: 440 * 2 ** ((m - 69) / 12)

    def kick():
        t = tt(0.34)
        return np.tanh(1.6 * np.sin(2 * np.pi * (47 * t + 118 * 0.028 * (1 - np.exp(-t / 0.028)))) * np.exp(-t / 0.12)) + 0.25 * rng.standard_normal(len(t)) * np.exp(-t / 0.0025)

    def clap():
        t = tt(0.24)
        n = filt(rng.standard_normal(len(t)), [900, 6500], "band")
        e = sum(np.exp(-np.maximum(t - d, 0) / 0.007) * (t >= d) for d in (0, 0.011, 0.021)) * 0.4 + np.exp(-t / 0.06) * (t > 0.021)
        return n * e

    def hat(d=0.03):
        t = tt(d * 5)
        return filt(rng.standard_normal(len(t)), 7500, "high") * np.exp(-t / d)

    def pluck(m, d=0.42, b=1.0):
        t = tt(d * 2.2)
        f = hz(m)
        s = sum(np.sin(2 * np.pi * f * k * t + k) * np.exp(-t * (2.2 + k * 1.9 * b) / d) / k**1.15 for k in range(1, 8))
        return s * np.minimum(t / 0.003, 1)

    def bass(m, d):
        t = tt(d)
        f = hz(m)
        s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
        return np.tanh(1.3 * s) * np.minimum(t / 0.006, 1) * np.minimum((d - t) / 0.03, 1)

    def pad(ms, d):
        t = tt(d)
        o = np.zeros((len(t), 2))
        for m in ms:
            for c, dt in ((0, -0.06), (1, 0.06), (0, 0.02), (1, -0.03)):
                ph = 2 * np.pi * hz(m + dt) * t + rng.uniform(0, 6)
                o[:, c] += sum(np.sin(k * ph) / k**1.5 for k in range(1, 6))
        e = np.minimum(t / 0.5, 1) * np.minimum((d - t) / 0.4, 1)
        return filt(o, 1500) * e[:, None]

    K, C, HH = kick(), clap(), hat()
    CH = [(41, [60, 63, 67, 68, 72]), (37, [60, 65, 68, 72, 75]), (44, [60, 63, 67, 70, 75]), (39, [58, 62, 67, 70, 74])]
    duck = np.ones(N)

    def dk(t):
        i = int(t * SR)
        n = int(0.26 * SR)
        duck[i : i + n] = np.minimum(duck[i : i + n], (0.28 + 0.72 * np.linspace(0, 1, n) ** 1.4)[: max(0, N - i)])

    drop_break = max(dur - 5.0, 6.0)
    outro_t = max(dur - 1.0, 4.0)
    bars = int(np.ceil(dur / 2.0))
    for bar in range(bars):
        t0 = bar * 2.0
        r, ch = CH[bar % 4]
        full = 3 <= t0 + 1.99 and t0 < drop_break
        put(mus, t0, pad([x - 12 for x in ch[:4]], 2.35), 0.030 if full else 0.042)
        for i, (s, n) in enumerate(zip((0, 0.75, 1.25, 1.5, 1.75), (0, 2, 4, 1, 3))):
            t = t0 + s
            if t < outro_t:
                p = pluck(ch[n] + 12 * (i == 2), 0.36, 0.8)
                put(mus, t, p, 0.085, (-0.45, 0.4, 0, 0.5, -0.3)[i])
                put(wet, t, p, 0.055)
        for s in np.arange(0, 2, 0.25):
            t = t0 + s
            if (3 <= t < drop_break) or (drop_break + 2.0 <= t < outro_t):
                if s in (0, 0.75, 1.0, 1.75):
                    put(mus, t, bass(r - (12 if r > 41 else 0), 0.23), 0.24)

    for t in np.arange(3, outro_t, 0.5):
        if drop_break <= t < drop_break + 1.0 or drop_break + 1.0 < t < drop_break + 2.0:
            continue
        put(drm, t, K, 0.62)
        dk(t)
        if (t * 2) % 2 == 1 and t != 3:
            put(drm, t, C, 0.20)
            put(wet, t, C, 0.05)
    for i, t in enumerate(np.arange(3, outro_t, 0.125)):
        if drop_break <= t < drop_break + 2.0:
            continue
        put(drm, t + (0.012 if i % 2 else 0), hat(0.055) if i % 4 == 2 else HH, (0.05, 0.03, 0.10, 0.03)[i % 4], 0.25 if i % 2 else -0.15)
    for t in (1.0, 2.0):
        put(drm, t, filt(K, 300), 0.32)
    for k in range(8):
        put(drm, 2.0 + k * 0.125, HH, 0.02 + 0.010 * k)

    def noise_sweep(d, pk, lo, hi):
        t = tt(d)
        n = rng.standard_normal((len(t), 2))
        u = t / d
        env = np.where(u < pk, (u / pk) ** 2.4, ((1 - u) / (1 - pk)) ** 1.8)
        f = lo * (hi / lo) ** np.where(u < pk, u / pk, (1 - u) / (1 - pk))
        bl = 2048
        w = np.hanning(bl + 1)[:bl, None]
        fr = np.fft.rfftfreq(bl, 1 / SR)
        n = np.pad(n, ((bl, bl), (0, 0)))
        o = np.zeros_like(n)
        for i in range(0, len(n) - bl, bl // 2):
            c = f[min(max(i - bl // 2, 0), len(f) - 1)]
            o[i : i + bl] += np.fft.irfft(np.fft.rfft(n[i : i + bl] * w, axis=0) * gain(fr, (c * 0.6, min(c * 1.7, 20000)), "band", 1)[:, None], bl, axis=0)
        return o[bl : bl + len(t)] * env[:, None]

    for i, t in enumerate(T.get("whooshes", [])):
        w = noise_sweep(1.0, 0.5, 220, 3200)
        p = np.linspace(-0.6, 0.6, len(w)) * (-1) ** i
        w *= np.stack([1 - p, 1 + p], 1)
        put(fx, t - 0.5, w, 0.24)
        s = tt(0.5)
        put(fx, t, np.sin(2 * np.pi * (52 * s + 3 * np.exp(-s * 14))) * np.exp(-s / 0.13), 0.20)

    def click(f=2100):
        t = tt(0.05)
        return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.004) + 0.7 * np.sin(2 * np.pi * f * 0.42 * t) * np.exp(-t / 0.010) + 0.5 * filt(rng.standard_normal(len(t)), 3000, "high") * np.exp(-t / 0.0018)

    for t in T.get("clicks", []):
        put(fx, t - 0.05, click(1500), 0.10)
        put(fx, t, click(), 0.34)
        put(wet, t, click(), 0.08)
    for l in T.get("lifts", []):
        put(fx, l["t0"], pluck(84, 0.12, 1.6), 0.045, 0.2)
        put(wet, l["t0"], pluck(84, 0.12, 1.6), 0.03)
    if T.get("bar"):
        t0, t1 = T["bar"]
        for k in range(12):
            put(fx, t0 + (t1 - t0) * (k / 12) ** 1.9, click(2600 + k * 110), 0.05)

    def shimmer(d):
        t = tt(d)
        o = np.zeros((len(t), 2))
        for i, m in enumerate((84, 87, 91, 92, 96, 99, 103)):
            o[:, i % 2] += np.sin(2 * np.pi * hz(m) * t + i) * np.exp(-((t - d * (0.12 + 0.11 * i)) / (0.16 * d)) ** 2)
        return o

    put(fx, drop_break, noise_sweep(1.05, 0.97, 300, 7000), 0.26)
    for sw in T.get("sweeps", []):
        put(fx, sw["t"], shimmer(sw["d"]), 0.05 if sw["a"] >= 1.0 else 0.035)
        put(wet, sw["t"], shimmer(sw["d"]), 0.045)
    s = tt(1.6)
    put(fx, drop_break + 1.0, np.tanh(2 * np.sin(2 * np.pi * (38 * s + 4 * (1 - np.exp(-s * 12)))) * np.exp(-s / 0.42)), 0.42)
    dk(drop_break + 1.0)
    for i, m in enumerate(CH[0][1]):
        put(mus, outro_t + i * 0.03, pluck(m, 0.9, 0.5), 0.08)
        put(wet, outro_t, pluck(m, 0.9, 0.5), 0.05)
    put(mus, outro_t, bass(29, 0.9) * np.exp(-tt(0.9) / 0.4), 0.3)

    ir = rng.standard_normal((int(1.7 * SR), 2)) * np.exp(-np.arange(int(1.7 * SR)) / SR / 0.42)[:, None]
    ir = filt(filt(ir, 5200), 260, "high")
    ir /= np.sqrt((ir**2).sum(0))
    rev = np.stack([fftconvolve(wet[:, c] + 0.4 * fx[:, c] * 0.3, ir[:, c])[:N] for c in (0, 1)], 1)
    mix = filt(mus * duck[:, None], 32, "high") + drm + fx + rev * 1.1 * (0.5 + 0.5 * duck[:, None])
    f = np.ones(N)
    k = int(0.6 * SR)
    f[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 1.5
    mix[: min(3 * SR, N)] *= np.linspace(0.55, 0.85, min(3 * SR, N))[:, None]
    mix = np.tanh(mix * 1.25 / np.percentile(np.abs(mix), 99.8) * 0.66) * f[:, None]

    raw = proj / "work/a.f32"
    out_wav = proj / "work/audio.wav"
    mix.astype("<f4").tofile(raw)
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-v", "error", "-y",
            "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", str(raw),
            "-af", "loudnorm=I=-14.5:TP=-1.5:LRA=11:linear=true,aresample=48000,alimiter=limit=0.80:level=false",
            "-c:a", "pcm_s24le", str(out_wav),
        ],
        check=True,
    )
    raw.unlink(missing_ok=True)
    print(f"Synthesized {out_wav} ({dur:.1f}s)")


if __name__ == "__main__":
    main()
