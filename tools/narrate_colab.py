"""Render episode narration on a Colab GPU using a reference recording."""

import argparse
import csv
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from narrate import DEFAULT_WPM, group_sentences, narrator_sentences, save_new, show_progress


MODEL = "openbmb/VoxCPM2"


def render(script, reference, output, preview=False, wpm=DEFAULT_WPM):
    import numpy as np
    import soundfile as sf

    sentences = narrator_sentences(script.read_text(encoding="utf-8-sig"))
    takes = list(group_sentences(list(sentences), wpm))
    reference_bytes = reference.read_bytes()
    reference_info = sf.info(reference)
    if not reference_info.frames:
        raise ValueError(f"The reference recording is empty: {reference}")

    output.mkdir(parents=True, exist_ok=True)
    plan_path = output / "plan.json"
    plan = json.dumps({
        "model": MODEL,
        "reference_sha256": hashlib.sha256(reference_bytes).hexdigest(),
        "takes": takes,
    }, ensure_ascii=False).encode("utf-8")
    if not plan_path.exists():
        if any(output.glob("*.wav")):
            raise ValueError("Existing WAVs have no plan. Choose a new output directory.")
        save_new(plan_path, plan)
    if plan_path.read_bytes() != plan:
        raise ValueError("Script, reference, or take grouping changed. Choose a new output directory.")

    selected = takes[:1] if preview else takes
    paths = [output / f"{number:03d}.wav" for number in range(1, len(selected) + 1)]
    model = None
    print(f"{reference.stem} · {MODEL} · {len(takes)} planned takes", flush=True)
    for number, (path, (text, estimate)) in enumerate(zip(paths, selected), 1):
        existing = path.exists()
        if not existing:
            if model is None:
                import torch
                from voxcpm import VoxCPM

                if not torch.cuda.is_available():
                    raise RuntimeError("This runtime has no CUDA GPU. Create a Colab GPU session.")
                print(f"Loading VoxCPM2 on {torch.cuda.get_device_name(0)}", flush=True)
                model = VoxCPM.from_pretrained(
                    MODEL, device="cuda", load_denoiser=False, optimize=False
                )
            show_progress(number - 1, len(paths), f"Rendering {path.name} ({estimate:.1f}s estimated)")
            audio = model.generate(text=text, reference_wav_path=str(reference))
            if not audio.size or not np.isfinite(audio).all() or not np.any(audio):
                raise RuntimeError(f"{path.name} returned invalid audio. Retry the render.")
            temporary = path.with_suffix(".tmp.wav")
            sf.write(temporary, audio, model.tts_model.sample_rate, subtype="PCM_16")
            temporary.replace(path)
        duration = sf.info(path).duration
        if duration <= 0:
            raise RuntimeError(f"{path.name} is empty. Move it aside and retry.")
        show_progress(number, len(paths), f"{'Reused' if existing else 'Saved'} {path.name} ({duration:.2f}s)")

    if preview:
        print(selected[0][0])
        return

    sample_rate = sf.info(paths[0]).samplerate
    mix_path = output / "narration.wav"
    report_path = output / "narration-takes.csv"
    with (
        sf.SoundFile(mix_path, "w", sample_rate, 1, "PCM_16") as mix,
        report_path.open("w", newline="", encoding="utf-8-sig") as report,
    ):
        writer = csv.writer(report)
        writer.writerow(["file", "start_seconds", "duration_seconds", "text"])
        for path, (text, _) in zip(paths, takes):
            audio, rate = sf.read(path, dtype="int16")
            if rate != sample_rate or audio.ndim != 1 or not np.any(audio):
                raise RuntimeError(f"{path.name} is invalid. Move it aside and retry.")
            writer.writerow([path.name, f"{mix.tell() / rate:.3f}", f"{len(audio) / rate:.3f}", text])
            mix.write(audio)

    with ZipFile(output / "narration-takes.zip", "w", compression=ZIP_DEFLATED) as archive:
        for path in [report_path, *paths]:
            archive.write(path, path.name)
    print(f"Saved {mix_path} ({sf.info(mix_path).duration:.2f}s) and narration-takes.zip.")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--script", type=Path, required=True)
    cli.add_argument("--reference", type=Path, required=True)
    cli.add_argument("--out", type=Path, required=True)
    cli.add_argument("--preview", action="store_true", help="Render only the first take.")
    cli.add_argument("--wpm", type=int, default=DEFAULT_WPM, help="Estimated speaking rate (default %(default)s).")
    args = cli.parse_args()
    if args.wpm <= 0:
        cli.error("--wpm must be positive")
    render(args.script, args.reference, args.out, args.preview, wpm=args.wpm)


if __name__ == "__main__":
    main()
