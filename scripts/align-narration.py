"""Dev-only: derive per-word timings for the narrated invitation.

    python scripts/align-narration.py [--voice "<voice.mp3>"] [--check-against "<old mixed.mp3>"]

The site plays the clean voice recording over the shared background music, so timings are in the
clock of the voice file itself (offset 0). --check-against only reports where the voice sits inside
an older voice+music mix (a sanity check that both files carry the same reading).

Speech recognition is unreliable for Mongolian (Whisper medium recognised 9 of 89 words), so the
timing is built from what the audio itself shows reliably:

1. SEGMENTS below: phrase boundaries (first word, last word, start, end in seconds of the
   voice-only recording) read from the pauses in the voice track.
2. Inside a phrase, word boundaries are placed by syllable count and snapped to the short
   silences that ffmpeg detects between words.
3. Optionally the voice-only recording is located inside an older mixed track by cross-correlation.

Result: src/lib/narration-timings.json. Fine-tune by ear at /dev/narration-sync.
Needs: numpy, scipy and ffmpeg on PATH. Nothing here ships to the browser.
"""
import argparse, json, re, subprocess, sys
from pathlib import Path

import numpy as np
from scipy.signal import correlate

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "project-docs" / "Red Socks" / "audio"
SCRIPT = ROOT / "src" / "lib" / "narration-script.json"
OUT = ROOT / "src" / "lib" / "narration-timings.json"

# (first word, last word, start s, end s) in the voice-only recording.
SEGMENTS = [
    (0, 5, 0.09, 3.92),      # Энержи Ресурс компанийн эрхэм хүндэт гишүүн
    (6, 8, 4.44, 6.13),      # Таныг урьж байна!
    (9, 34, 6.20, 17.18),    # Хамтын зүтгэлээр … урьж байна.
    (35, 37, 17.79, 18.91),  # Баярын арга хэмжээ
    (38, 60, 19.21, 31.33),  # 2026 оны … Цагаан хадны Галерей кемпэд болно.
    (61, 66, 31.95, 34.28),  # Баярын үдшийн хамгийн сайхан чимэг нь
    (67, 68, 34.56, 35.81),  # Таны инээмсэглэл,
    (69, 75, 35.98, 39.115), # хамтдаа бүтээх хамгийн нандин дурсамжийн эзэд нь
    (76, 77, 39.45, 39.93),  # бид бүгд
    (78, 79, 40.27, 40.79),  # байх болно.
    (80, 80, 41.24, 42.10),  # Хүндэтгэсэн,
    (81, 88, 42.41, 45.70),  # Red Socks шинэ жилийн баярыг зохион байгуулах комисс
]
SPOKEN_NUMBERS = {"2026": 7, "12": 3, "24–25-ны": 8, "25-ны": 4}  # syllables as read aloud
SNAP = 0.22  # seconds


def script_words():
    data = json.loads(SCRIPT.read_text(encoding="utf-8"))
    words = []
    for paragraph in data["paragraphs"]:
        for line in paragraph["lines"]:
            words += line["text"].split() + line.get("strongTail", "").split()
    return words


def syllables(word):
    if word in SPOKEN_NUMBERS:
        return SPOKEN_NUMBERS[word]
    return max(1, len(re.findall(r"[аэиоуүөяюеёыaeiouy]", word.lower())))


def decode(path, rate=8000):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32), rate


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)], capture_output=True, check=True, text=True).stdout
    return float(out.strip())


def silences(path):
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "silencedetect=noise=-30dB:d=0.07", "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    return list(zip(starts, ends))


def find_offset(voice, mixed):
    a, rate = decode(voice)
    b, _ = decode(mixed)
    a = (a - a.mean()) / (a.std() + 1e-9)
    b = (b - b.mean()) / (b.std() + 1e-9)
    corr = correlate(b, a, mode="full", method="fft")
    lag = int(np.argmax(corr)) - (len(a) - 1)
    return lag / rate, float(corr.max() / len(a))


def place(words, quiet):
    """Return [start, end] per word in voice time."""
    times = [None] * len(words)
    for first, last, t0, t1 in SEGMENTS:
        idx = list(range(first, last + 1))
        weights = [syllables(words[i]) for i in idx]
        total = sum(weights)
        edges, run = [], 0
        for w in weights[:-1]:
            run += w
            edges.append(t0 + (t1 - t0) * run / total)
        cuts = []  # (word end, next word start)
        previous = t0
        for edge in edges:
            best = min(((abs((s + e) / 2 - edge), s, e) for s, e in quiet if s >= previous and e <= t1), default=None)
            if best and best[0] <= SNAP:
                cuts.append((best[1], best[2]))
            else:
                cuts.append((edge, edge))
            previous = cuts[-1][1]
        starts = [t0] + [c[1] for c in cuts]
        ends = [c[0] for c in cuts] + [t1]
        for i, s, e in zip(idx, starts, ends):
            times[i] = [s, e]
    return times


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice", default=str(AUDIO / "urilga text.mp3"))
    parser.add_argument("--check-against", default=None)
    args = parser.parse_args()

    words = script_words()
    covered = sorted(i for first, last, *_ in SEGMENTS for i in range(first, last + 1))
    if covered != list(range(len(words))):
        sys.exit(f"SEGMENTS must cover words 0..{len(words) - 1} exactly once (script has {len(words)} words)")
    if args.check_against:
        old, quality = find_offset(args.voice, args.check_against)
        print(f"voice sits {old:.3f}s into {Path(args.check_against).name} (corr {quality:.2f})")
    offset = 0.0
    times = place(words, silences(args.voice))
    print(f"words: {len(words)}, offset: {offset:.3f}s (corr {quality:.2f})")
    result = [{"w": w, "start": round(s + offset, 3), "end": round(e + offset, 3)} for w, (s, e) in zip(words, times)]
    OUT.write_text(json.dumps({"duration": round(duration(args.voice), 3), "offset": round(offset, 3), "words": result}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("wrote", OUT.relative_to(ROOT))


if __name__ == "__main__":
    sys.exit(main())
