#!/usr/bin/env python3
"""Extract word-for-word timestamps from rendered narration batches using faster-whisper."""

from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

from faster_whisper import WhisperModel


def _fmt_srt_time(seconds: float) -> str:
    ms = max(0, int(round(seconds * 1000)))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def extract_for_video(
    video_dir: Path,
    model: WhisperModel,
    *,
    gap_s: float = 0.180,
    initial_prompt: str | None = None,
) -> dict:
    batches_dir = video_dir / "narration_batches"
    manifest = json.loads((batches_dir / "manifest.json").read_text(encoding="utf-8"))

    all_words: list[dict] = []
    all_segments: list[dict] = []
    cursor = 0.0

    for batch in manifest["batches"]:
        wav_path = batches_dir / batch["filename"]
        batch_dur = float(batch["actual_seconds"])
        prompt_text = initial_prompt if initial_prompt is not None else (batch.get("text") or None)
        segments, _info = model.transcribe(
            str(wav_path),
            language="en",
            initial_prompt=prompt_text,
            condition_on_previous_text=False,
            word_timestamps=True,
            vad_filter=False,
        )
        for seg in segments:
            seg_words = []
            for w in seg.words or []:
                w_start = round(cursor + float(w.start), 3)
                w_end = round(cursor + float(w.end), 3)
                word_entry = {
                    "index": len(all_words) + 1,
                    "batch": int(batch["index"]),
                    "word": w.word.strip(),
                    "start": w_start,
                    "end": w_end,
                    "probability": round(float(w.probability), 4),
                }
                all_words.append(word_entry)
                seg_words.append(word_entry)
            all_segments.append(
                {
                    "batch": int(batch["index"]),
                    "start": round(cursor + float(seg.start), 3),
                    "end": round(cursor + float(seg.end), 3),
                    "text": seg.text.strip(),
                    "words": seg_words,
                }
            )
        cursor += batch_dur + gap_s

    total_duration = round(max(0.0, cursor - gap_s), 3)
    payload = {
        "video": video_dir.name,
        "total_duration_seconds": total_duration,
        "word_count": len(all_words),
        "segments": all_segments,
        "words": all_words,
    }

    (video_dir / "timing.json").write_text(
        json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    with (video_dir / "timing_words.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.writer(f)
        writer.writerow(["index", "batch", "word", "start_seconds", "end_seconds", "duration_seconds", "probability"])
        for w in all_words:
            dur = round(w["end"] - w["start"], 3)
            writer.writerow([w["index"], w["batch"], w["word"], f"{w['start']:.3f}", f"{w['end']:.3f}", f"{dur:.3f}", w["probability"]])

    srt_lines: list[str] = []
    for i, seg in enumerate(all_segments, start=1):
        srt_lines.append(f"{i}")
        srt_lines.append(f"{_fmt_srt_time(seg['start'])} --> {_fmt_srt_time(seg['end'])}")
        srt_lines.append(seg["text"])
        srt_lines.append("")
    (video_dir / "timing.srt").write_text("\n".join(srt_lines), encoding="utf-8")

    return payload


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("videos", nargs="+", type=Path, help="Video directories (e.g. video/1-introduction)")
    p.add_argument("--model", default="small.en", help="faster-whisper model (default: small.en)")
    p.add_argument("--device", default="cuda", help="Device: cuda or cpu (default: cuda)")
    p.add_argument("--compute-type", default="float16", help="Compute type (default: float16)")
    p.add_argument("--gap-ms", type=float, default=180.0, help="Inter-batch gap in ms (default: 180)")
    p.add_argument(
        "--initial-prompt",
        default=None,
        help="Optional fixed Whisper prompt (default: each batch's script text)",
    )
    args = p.parse_args()

    try:
        model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)
    except Exception as exc:  # noqa: BLE001
        print(f"Warning: failed to load {args.model} on {args.device} ({exc}); falling back to CPU int8", flush=True)
        model = WhisperModel(args.model, device="cpu", compute_type="int8")

    for v in args.videos:
        res = extract_for_video(v, model, gap_s=args.gap_ms / 1000.0, initial_prompt=args.initial_prompt)
        print(
            f"{v}: {res['word_count']} words, {len(res['segments'])} segments, "
            f"{res['total_duration_seconds']:.3f}s -> timing.json, timing_words.csv, timing.srt",
            flush=True,
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
