"""Deterministic 48 kHz mono micro-foley & stinger synthesis for TabletopX.

Zero external dependencies required (uses pure Python stdlib so it works
out-of-the-box on Windows 11 and any offline machine).
"""

from __future__ import annotations

import argparse
import math
import random
import struct
import wave
from pathlib import Path


SAMPLE_RATE = 48_000
SPECS = {
    "paper_slap": 0.120,
    "card_thud": 0.140,
    "marker_swipe": 0.320,
    "mouse_click": 0.045,
    "soft_whoosh": 0.550,
    "page_flip": 0.180,
    "tape_rip": 0.240,
    "stamp_hit": 0.190,
    "coin_clink": 0.260,
    "switch_click": 0.095,
    "chapter_stinger": 0.850,
}


def clamp(v: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return lo if v < lo else hi if v > hi else v


def env_attack_release(t: float, attack_s: float, release_tau_s: float) -> float:
    att = clamp(t / max(attack_s, 1.0 / SAMPLE_RATE), 0.0, 1.0)
    return att * math.exp(-max(0.0, t - attack_s) / max(release_tau_s, 1.0 / SAMPLE_RATE))


def biquad_bandpass(samples: list[float], center_hz: float, q: float = 1.0) -> list[float]:
    """Deterministic RBJ constant-skirt bandpass filter."""
    w0 = 2.0 * math.pi * center_hz / SAMPLE_RATE
    alpha = math.sin(w0) / (2.0 * max(0.05, q))
    b0 = alpha
    b1 = 0.0
    b2 = -alpha
    a0 = 1.0 + alpha
    a1 = -2.0 * math.cos(w0)
    a2 = 1.0 - alpha
    b0 /= a0
    b1 /= a0
    b2 /= a0
    a1 /= a0
    a2 /= a0
    x1 = x2 = y1 = y2 = 0.0
    out = [0.0] * len(samples)
    for i, x0 in enumerate(samples):
        y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        out[i] = y0
        x2, x1 = x1, x0
        y2, y1 = y1, y0
    return out


def shaped_noise(count: int, low_hz: float, high_hz: float, seed: int, pink: bool = False) -> list[float]:
    rng = random.Random(seed)
    white = [rng.gauss(0.0, 1.0) for _ in range(count)]
    if pink:
        b0 = b1 = b2 = b3 = b4 = b5 = b6 = 0.0
        for i, w in enumerate(white):
            b0 = 0.99886 * b0 + w * 0.0555179
            b1 = 0.99332 * b1 + w * 0.0750759
            b2 = 0.96900 * b2 + w * 0.1538520
            b3 = 0.86650 * b3 + w * 0.3104856
            b4 = 0.55000 * b4 + w * 0.5329522
            b5 = -0.7616 * b5 - w * 0.0168980
            white[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
            b6 = w * 0.115926
    center = math.sqrt(max(20.0, low_hz) * max(40.0, high_hz))
    bw = max(80.0, high_hz - low_hz)
    q = clamp(center / bw, 0.35, 4.5)
    filtered = biquad_bandpass(white, center, q)
    # Double-pass for cleaner out-of-band rolloff
    filtered = biquad_bandpass(filtered, center, q * 0.9)
    peak = max((abs(s) for s in filtered), default=0.0)
    if peak > 1e-12:
        inv = 1.0 / peak
        return [s * inv for s in filtered]
    return filtered


def synthesize(name: str) -> list[float]:
    duration = SPECS[name]
    count = int(round(duration * SAMPLE_RATE))
    sr = float(SAMPLE_RATE)
    signal = [0.0] * count

    if name == "paper_slap":
        noise = shaped_noise(count, 800, 4500, 101)
        for i in range(count):
            t = i / sr
            desk_tap = 0.24 * math.sin(2.0 * math.pi * 140.0 * t) * math.exp(-t / 0.022)
            signal[i] = 0.68 * noise[i] * env_attack_release(t, 0.004, 0.025) + desk_tap
    elif name == "card_thud":
        noise = shaped_noise(count, 200, 1200, 202)
        phase = 0.0
        for i in range(count):
            t = i / sr
            pitch = 110.0 - 45.0 * clamp(t / duration, 0.0, 1.0)
            phase += 2.0 * math.pi * pitch / sr
            thump = 0.48 * math.sin(phase) * math.exp(-t / 0.060)
            signal[i] = 0.54 * noise[i] * env_attack_release(t, 0.003, 0.050) + thump
    elif name == "marker_swipe":
        noise = shaped_noise(count, 1200, 3200, 303)
        for i in range(count):
            t = i / sr
            fade = min(1.0, t / 0.040) * min(1.0, (duration - t) / 0.040)
            signal[i] = 0.64 * noise[i] * clamp(fade, 0.0, 1.0) * (0.8 + 0.2 * math.sin(math.pi * t / duration))
    elif name == "mouse_click":
        noise = shaped_noise(count, 3500, 7000, 404)
        for i in range(count):
            t = i / sr
            transient = math.exp(-t / 0.0032)
            release = math.exp(-max(0.0, t - 0.012) / 0.008) if t >= 0.012 else 0.0
            signal[i] = 0.72 * noise[i] * transient + 0.12 * noise[i] * release
    elif name == "soft_whoosh":
        noise = shaped_noise(count, 130, 900, 505, pink=True)
        half = duration * 0.5
        for i in range(count):
            t = i / sr
            center = 180.0 + (650.0 - 180.0) * (t / half) if t <= half else 650.0 - (650.0 - 220.0) * ((t - half) / half)
            swell = math.sin(math.pi * clamp(t / duration, 0.0, 1.0)) ** 1.15
            spectral = 0.68 + 0.32 * clamp((center - 180.0) / 470.0, 0.0, 1.0)
            signal[i] = 0.52 * noise[i] * swell * spectral
    elif name == "page_flip":
        flutter = shaped_noise(count, 900, 4800, 606)
        snap = shaped_noise(count, 2100, 6800, 607)
        for i in range(count):
            t = i / sr
            env1 = math.sin(math.pi * clamp(t / 0.115, 0.0, 1.0)) ** 1.35 if t <= 0.115 else 0.0
            env2 = env_attack_release(t - 0.055, 0.006, 0.030) if t >= 0.055 else 0.0
            signal[i] = 0.50 * flutter[i] * env1 + 0.44 * snap[i] * env2
    elif name == "tape_rip":
        grit = shaped_noise(count, 1600, 6400, 707)
        rng = random.Random(708)
        crackle = 0.0
        for i in range(count):
            t = i / sr
            if rng.random() > 0.991:
                crackle = 1.0
            else:
                crackle *= 0.93
            ramp = min(1.0, t / 0.025) * min(1.0, (duration - t) / 0.035)
            mod = 0.62 + 0.38 * math.sin(2.0 * math.pi * 17.5 * t)
            signal[i] = (0.56 * grit[i] * mod + 0.34 * grit[i] * crackle) * clamp(ramp, 0.0, 1.0)
    elif name == "stamp_hit":
        body = shaped_noise(count, 140, 1100, 808)
        spring = shaped_noise(count, 1800, 4200, 809)
        phase = 0.0
        for i in range(count):
            t = i / sr
            pitch = 165.0 - 105.0 * clamp(t / 0.09, 0.0, 1.0)
            phase += 2.0 * math.pi * pitch / sr
            punch = 0.68 * math.sin(phase) * math.exp(-t / 0.045)
            signal[i] = 0.52 * body[i] * env_attack_release(t, 0.002, 0.036) + punch + 0.24 * spring[i] * env_attack_release(t, 0.001, 0.012)
    elif name == "coin_clink":
        hit = shaped_noise(count, 3200, 8500, 909)
        partials = [(2420.0, 0.34, 0.075), (3680.0, 0.26, 0.060), (5140.0, 0.18, 0.048), (6820.0, 0.12, 0.035)]
        for i in range(count):
            t = i / sr
            ring = sum(amp * math.sin(2.0 * math.pi * freq * t) * math.exp(-t / tau) for freq, amp, tau in partials)
            signal[i] = 0.72 * ring + 0.36 * hit[i] * math.exp(-t / 0.004)
    elif name == "switch_click":
        snap = shaped_noise(count, 2600, 6800, 1010)
        for i in range(count):
            t = i / sr
            p = clamp(t / 0.016, 0.0, 1.0)
            down = math.sin(2.0 * math.pi * (920.0 - 440.0 * p) * t) * math.exp(-t / 0.0045) * 0.75
            latch = 0.0
            if t >= 0.018:
                d = t - 0.018
                latch = math.sin(2.0 * math.pi * 1680.0 * d) * math.exp(-d / 0.006) * 0.55 + snap[i] * math.exp(-d / 0.0035) * 0.42
            signal[i] = down + latch
    elif name == "chapter_stinger":
        air = shaped_noise(count, 240, 1400, 1111, pink=True)
        phase = 0.0
        for i in range(count):
            t = i / sr
            pitch = 96.0 - 42.0 * clamp(t / 0.38, 0.0, 1.0)
            phase += 2.0 * math.pi * pitch / sr
            sub = 0.58 * math.sin(phase) * math.exp(-t / 0.32) * clamp(t / 0.008, 0.0, 1.0)
            swell = math.sin(math.pi * clamp(t / duration, 0.0, 1.0)) ** 1.3
            shimmer = 0.14 * math.sin(2.0 * math.pi * 587.33 * t) * math.exp(-t / 0.45) * clamp(t / 0.03, 0.0, 1.0)
            signal[i] = sub + 0.32 * air[i] * swell + shimmer
    else:
        raise KeyError(f"Unknown foley sound: {name}")

    peak = max((abs(s) for s in signal), default=0.0)
    if peak > 0.90:
        scale = 0.90 / peak
        signal = [s * scale for s in signal]
    return signal


def write_wav(path: Path, signal: list[float]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = struct.pack(f"<{len(signal)}h", *(int(round(clamp(s, -0.999, 0.999) * 32767.0)) for s in signal))
    with wave.open(str(path), "wb") as stream:
        stream.setnchannels(1)
        stream.setsampwidth(2)
        stream.setframerate(SAMPLE_RATE)
        stream.writeframes(pcm)


def inspect_wav(path: Path) -> tuple[float, int]:
    with wave.open(str(path), "rb") as stream:
        channels = stream.getnchannels()
        width = stream.getsampwidth()
        rate = stream.getframerate()
        frames = stream.getnframes()
        raw = stream.readframes(frames)
    if channels != 1 or width != 2 or rate != SAMPLE_RATE:
        raise ValueError(f"{path.name} must be mono 16-bit PCM at {SAMPLE_RATE} Hz")
    samples = struct.unpack(f"<{frames}h", raw) if frames else ()
    peak = max((abs(s) for s in samples), default=0)
    if peak >= 32767:
        raise ValueError(f"{path.name} clips at full-scale")
    return frames / rate, peak


def ensure_library(directory: Path, overwrite: bool = False) -> list[Path]:
    paths = []
    for name in SPECS:
        path = directory / f"{name}.wav"
        if overwrite or not path.exists():
            write_wav(path, synthesize(name))
        inspect_wav(path)
        paths.append(path)
    return paths


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate or inspect TabletopX procedural foley library (11 cues).")
    parser.add_argument("--out-dir", type=Path, default=Path(__file__).resolve().parent / "sfx")
    parser.add_argument("--check", action="store_true", help="Check all local WAVs without modifying them.")
    parser.add_argument("--overwrite", action="store_true", help="Re-synthesize all cues deterministically.")
    args = parser.parse_args()
    if args.check:
        paths = [args.out_dir / f"{name}.wav" for name in SPECS]
        missing = [path.name for path in paths if not path.is_file()]
        if missing:
            raise FileNotFoundError(f"Missing foley WAVs: {', '.join(missing)}")
    else:
        paths = ensure_library(args.out_dir, overwrite=args.overwrite)
    for path in paths:
        duration, peak = inspect_wav(path)
        print(f"{path.name}: {duration * 1000:.0f} ms, peak={peak}/32767, mono/48kHz/16-bit")


if __name__ == "__main__":
    main()
