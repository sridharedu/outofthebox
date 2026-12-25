"""Deterministic 48 kHz mono micro-foley synthesis for TabletopX."""

from __future__ import annotations

import argparse
import math
import wave
from pathlib import Path

import numpy as np


SAMPLE_RATE = 48_000
SPECS = {
    "paper_slap": 0.120,
    "card_thud": 0.140,
    "marker_swipe": 0.320,
    "mouse_click": 0.045,
    "soft_whoosh": 0.550,
}


def envelope(length: int, attack_s: float, release_tau_s: float) -> np.ndarray:
    time = np.arange(length, dtype=np.float64) / SAMPLE_RATE
    attack = np.clip(time / max(attack_s, 1 / SAMPLE_RATE), 0.0, 1.0)
    return attack * np.exp(-np.maximum(0.0, time - attack_s) / max(release_tau_s, 1 / SAMPLE_RATE))


def smooth_bandpass(samples: np.ndarray, low_hz: float, high_hz: float, seed: int, pink: bool = False) -> np.ndarray:
    """Shape deterministic white noise with smooth FFT-domain passband edges."""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal(samples)
    spectrum = np.fft.rfft(white)
    frequencies = np.fft.rfftfreq(samples, 1 / SAMPLE_RATE)
    edge = max(90.0, (high_hz - low_hz) * 0.12)
    low = np.clip((frequencies - (low_hz - edge)) / edge, 0.0, 1.0)
    high = np.clip(((high_hz + edge) - frequencies) / edge, 0.0, 1.0)
    mask = low * high
    if pink:
        mask *= 1 / np.sqrt(np.maximum(frequencies, 45.0))
    shaped = np.fft.irfft(spectrum * mask, n=samples)
    peak = float(np.max(np.abs(shaped))) if shaped.size else 0.0
    return shaped / peak if peak > 1e-12 else shaped


def synthesize(name: str) -> np.ndarray:
    duration = SPECS[name]
    count = int(round(duration * SAMPLE_RATE))
    time = np.arange(count, dtype=np.float64) / SAMPLE_RATE
    if name == "paper_slap":
        noise = smooth_bandpass(count, 800, 4500, 101) * envelope(count, 0.004, 0.025)
        desk_tap = 0.22 * np.sin(2 * np.pi * 140 * time) * np.exp(-time / 0.022)
        signal = 0.66 * noise + desk_tap
    elif name == "card_thud":
        noise = smooth_bandpass(count, 200, 1200, 202) * envelope(count, 0.003, 0.050)
        pitch = 110 - 45 * np.clip(time / duration, 0, 1)
        phase = 2 * np.pi * np.cumsum(pitch) / SAMPLE_RATE
        thump = 0.45 * np.sin(phase) * np.exp(-time / 0.060)
        signal = 0.52 * noise + thump
    elif name == "marker_swipe":
        noise = smooth_bandpass(count, 1200, 3200, 303)
        fade = np.minimum(1.0, time / 0.040) * np.minimum(1.0, (duration - time) / 0.040)
        signal = 0.64 * noise * np.clip(fade, 0, 1) * (0.8 + 0.2 * np.sin(np.pi * time / duration))
    elif name == "mouse_click":
        noise = smooth_bandpass(count, 3500, 7000, 404)
        transient = np.exp(-time / 0.0032)
        release = np.exp(-np.maximum(0, time - 0.012) / 0.008)
        signal = 0.70 * noise * transient + 0.10 * noise * release
    elif name == "soft_whoosh":
        noise = smooth_bandpass(count, 130, 900, 505, pink=True)
        half = duration / 2
        center = np.where(time <= half, 180 + (650 - 180) * time / half, 650 - (650 - 220) * (time - half) / half)
        swell = np.sin(np.pi * np.clip(time / duration, 0, 1)) ** 1.15
        spectral_color = np.interp(center, [180, 650], [0.68, 1.0])
        signal = 0.42 * noise * swell * spectral_color
    else:
        raise KeyError(f"Unknown foley sound: {name}")

    signal = np.asarray(signal, dtype=np.float64)
    peak = float(np.max(np.abs(signal))) if signal.size else 0.0
    if peak > 0.92:
        signal *= 0.92 / peak
    return signal


def write_wav(path: Path, signal: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.rint(np.clip(signal, -0.999, 0.999) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as stream:
        stream.setnchannels(1)
        stream.setsampwidth(2)
        stream.setframerate(SAMPLE_RATE)
        stream.writeframes(pcm.tobytes())


def inspect_wav(path: Path) -> tuple[float, int]:
    with wave.open(str(path), "rb") as stream:
        channels = stream.getnchannels()
        width = stream.getsampwidth()
        rate = stream.getframerate()
        frames = stream.getnframes()
        raw = stream.readframes(frames)
    if channels != 1 or width != 2 or rate != SAMPLE_RATE:
        raise ValueError(f"{path.name} must be mono 16-bit PCM at {SAMPLE_RATE} Hz")
    pcm = np.frombuffer(raw, dtype="<i2")
    peak = int(np.max(np.abs(pcm.astype(np.int32)))) if pcm.size else 0
    if peak >= 32767:
        raise ValueError(f"{path.name} clips at full-scale")
    return frames / rate, peak


def ensure_library(directory: Path) -> list[Path]:
    paths = []
    for name in SPECS:
        path = directory / f"{name}.wav"
        if not path.exists():
            write_wav(path, synthesize(name))
        inspect_wav(path)
        paths.append(path)
    return paths


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate or inspect TabletopX procedural foley.")
    parser.add_argument("--out-dir", type=Path, default=Path(__file__).resolve().parent / "sfx")
    parser.add_argument("--check", action="store_true", help="check the five local WAVs without modifying them")
    args = parser.parse_args()
    if args.check:
        paths = [args.out_dir / f"{name}.wav" for name in SPECS]
        if any(not path.is_file() for path in paths):
            missing = [path.name for path in paths if not path.is_file()]
            raise FileNotFoundError(f"Missing foley WAVs: {', '.join(missing)}")
    else:
        paths = ensure_library(args.out_dir)
    for path in paths:
        duration, peak = inspect_wav(path)
        print(f"{path.name}: {duration * 1000:.0f} ms, peak={peak}/32767, mono/48kHz/16-bit")


if __name__ == "__main__":
    main()
