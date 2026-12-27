"""Bit-exact PCM slicing of the EP03 Apache Kafka 4.0.0 master WAV into 16 chunk WAVs.

Slices KAFKA/Generated Audio December 28, 2026 - 1_55AM.wav via Python `wave`
without re-encoding or resampling. Leaves existing kafka_ch01.wav untouched after
verifying bit-exactness against [0..1416000). Asserts sum(nframes) == 44,894,160.
"""

from __future__ import annotations

import argparse
import wave
from pathlib import Path

MASTER_WAV = Path(
    r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\KAFKA\Generated Audio December 28, 2026 - 1_55AM.wav"
)
AUDIO_DIR = Path(
    r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\tabletopx-engine\episodes\ep03_kafka\media\audio"
)

EXPECTED_SAMPLE_RATE = 24000
EXPECTED_CHANNELS = 1
EXPECTED_SAMPWIDTH = 2
EXPECTED_TOTAL_SAMPLES = 44_894_160

# Exact sample ranges from SPEC.md Section 3
CHUNK_RANGES: list[tuple[str, int, int]] = [
    ("kafka_ch01.wav", 0, 1_416_000),
    ("kafka_ch02.wav", 1_416_000, 4_281_600),
    ("kafka_ch03.wav", 4_281_600, 7_440_000),
    ("kafka_ch04.wav", 7_440_000, 10_886_400),
    ("kafka_ch05.wav", 10_886_400, 13_771_200),
    ("kafka_ch06.wav", 13_771_200, 16_567_200),
    ("kafka_ch07.wav", 16_567_200, 19_358_400),
    ("kafka_ch08.wav", 19_358_400, 21_902_400),
    ("kafka_ch09.wav", 21_902_400, 24_720_000),
    ("kafka_ch10.wav", 24_720_000, 27_748_800),
    ("kafka_ch11.wav", 27_748_800, 30_535_200),
    ("kafka_ch12.wav", 30_535_200, 33_235_200),
    ("kafka_ch13.wav", 33_235_200, 35_985_600),
    ("kafka_ch14.wav", 35_985_600, 39_484_800),
    ("kafka_ch15.wav", 39_484_800, 42_340_800),
    ("kafka_ch16.wav", 42_340_800, 44_894_160),
]


def split_audio(force: bool = False) -> int:
    if not MASTER_WAV.is_file():
        raise FileNotFoundError(f"Master WAV not found: {MASTER_WAV}")
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    with wave.open(str(MASTER_WAV), "rb") as src:
        params = src.getparams()
        if params.framerate != EXPECTED_SAMPLE_RATE:
            raise RuntimeError(f"Expected {EXPECTED_SAMPLE_RATE} Hz, got {params.framerate}")
        if params.nchannels != EXPECTED_CHANNELS:
            raise RuntimeError(f"Expected {EXPECTED_CHANNELS} ch, got {params.nchannels}")
        if params.sampwidth != EXPECTED_SAMPWIDTH:
            raise RuntimeError(f"Expected sampwidth {EXPECTED_SAMPWIDTH}, got {params.sampwidth}")
        if params.nframes != EXPECTED_TOTAL_SAMPLES:
            raise RuntimeError(f"Expected {EXPECTED_TOTAL_SAMPLES} samples, got {params.nframes}")

        # Verify contiguity
        cursor = 0
        for name, s0, s1 in CHUNK_RANGES:
            if s0 != cursor:
                raise RuntimeError(f"Non-contiguous range for {name}: expected {cursor}, got {s0}")
            cursor = s1
        if cursor != EXPECTED_TOTAL_SAMPLES:
            raise RuntimeError(f"Final range ends at {cursor}, expected {EXPECTED_TOTAL_SAMPLES}")

        total_written_samples = 0
        for idx, (name, s0, s1) in enumerate(CHUNK_RANGES, start=1):
            count = s1 - s0
            src.setpos(s0)
            pcm_bytes = src.readframes(count)
            expected_bytes = count * params.nchannels * params.sampwidth
            if len(pcm_bytes) != expected_bytes:
                raise RuntimeError(f"{name}: read {len(pcm_bytes)} bytes, expected {expected_bytes}")

            out_path = AUDIO_DIR / name
            if idx == 1:
                # Never overwrite kafka_ch01.wav; verify bit-exact match
                if not out_path.is_file():
                    raise FileNotFoundError(f"Expected existing {out_path} was missing")
                with wave.open(str(out_path), "rb") as ch1:
                    ch1_params = ch1.getparams()
                    ch1_bytes = ch1.readframes(ch1_params.nframes)
                if (
                    ch1_params.framerate != params.framerate
                    or ch1_params.nchannels != params.nchannels
                    or ch1_params.sampwidth != params.sampwidth
                    or ch1_params.nframes != count
                    or ch1_bytes != pcm_bytes
                ):
                    raise RuntimeError("Existing kafka_ch01.wav does not match master [0..1416000) bit-for-bit!")
                print(f"VERIFIED bit-exact: {name} [{s0}..{s1}) = {count:,} samples ({count / params.framerate:.3f}s)")
            else:
                if not out_path.is_file() or force:
                    tmp_path = out_path.with_suffix(".wav.tmp")
                    with wave.open(str(tmp_path), "wb") as dst:
                        dst.setnchannels(params.nchannels)
                        dst.setsampwidth(params.sampwidth)
                        dst.setframerate(params.framerate)
                        dst.writeframes(pcm_bytes)
                    tmp_path.replace(out_path)
                    print(f"WROTE bit-exact:    {name} [{s0}..{s1}) = {count:,} samples ({count / params.framerate:.3f}s)")
                else:
                    with wave.open(str(out_path), "rb") as existing:
                        ex_bytes = existing.readframes(existing.getnframes())
                    if ex_bytes != pcm_bytes:
                        tmp_path = out_path.with_suffix(".wav.tmp")
                        with wave.open(str(tmp_path), "wb") as dst:
                            dst.setnchannels(params.nchannels)
                            dst.setsampwidth(params.sampwidth)
                            dst.setframerate(params.framerate)
                            dst.writeframes(pcm_bytes)
                        tmp_path.replace(out_path)
                        print(f"UPDATED bit-exact:  {name} [{s0}..{s1}) = {count:,} samples ({count / params.framerate:.3f}s)")
                    else:
                        print(f"VERIFIED existing:  {name} [{s0}..{s1}) = {count:,} samples ({count / params.framerate:.3f}s)")

            with wave.open(str(out_path), "rb") as check:
                total_written_samples += check.getnframes()

    assert total_written_samples == EXPECTED_TOTAL_SAMPLES, (
        f"Sample sum mismatch: {total_written_samples} != {EXPECTED_TOTAL_SAMPLES}"
    )
    print(f"ASSERT PASSED: sum(nframes) == {total_written_samples:,} ({total_written_samples / EXPECTED_SAMPLE_RATE:.3f}s)")
    return total_written_samples


def main() -> None:
    parser = argparse.ArgumentParser(description="Split EP03 Kafka master WAV bit-exactly into 16 chunk WAVs.")
    parser.add_argument("--force", action="store_true", help="Rewrite ch02..ch16 even if already present.")
    args = parser.parse_args()
    split_audio(force=args.force)


if __name__ == "__main__":
    main()
