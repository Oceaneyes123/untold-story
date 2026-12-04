#!/usr/bin/env python3
"""Render narration on a Google Colab GPU via google-colab-cli.

Connects to Google Colab through ``colab`` (directly on Linux/WSL, or via
``wsl -d Ubuntu-22.04`` on Windows), resolves reference audio (defaulting to
``reference/voice/jayjay.mp3``, or a saved VoiceStudio profile via ``--voice``),
splits the script into 6-16 second batches (default 165 WPM), executes
``openbmb/VoxCPM2`` on the Colab GPU via ``tools/colab_narrate_worker.py``,
downloads the rendered batch WAVs, stitches the final ``narration.wav``, and
stops the Colab VM when finished.

Examples:
    python tools/render_narration_colab.py --status
    python tools/render_narration_colab.py --list-voices
    python tools/render_narration_colab.py video/1-introduction/script.md --dry-run
    python tools/render_narration_colab.py video/1-introduction/script.md --wpm 165
    python tools/render_narration_colab.py video/1-introduction/script.md --preview --keep
    python tools/render_narration_colab.py --stop-session narrate-1-introduction-xxxxxx
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import random
import re
import shlex
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time
import wave
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any
from zipfile import ZipFile

import numpy as np
from scipy import signal
from scipy.io import wavfile

TOOLS_DIR = Path(__file__).resolve().parent
ROOT = TOOLS_DIR.parent
DEFAULT_REF_AUDIO = ROOT / "reference" / "voice" / "jayjay.mp3"

DEFAULT_WSL_DISTRO = "Ubuntu-22.04"
DEFAULT_GPU = "L4"
DEFAULT_SESSION_PREFIX = "narrate"
DEFAULT_MODEL = "openbmb/VoxCPM2"
DEFAULT_WPM = 165.0
VOXCPM_PIP_SPEC = "voxcpm==2.0.3"
REMOTE_DIR = "narrate_job"

_WINDOWS_DRIVE_RE = re.compile(r"^([A-Za-z]):[\\/](.*)$")
_BALANCE_RE = re.compile(r"Current\s+balance:\s*([0-9]+(?:\.[0-9]+)?)\s*compute\s+units", re.IGNORECASE)
_USAGE_RATE_RE = re.compile(r"Usage\s+rate:\s*([0-9]+(?:\.[0-9]+)?)\s*/hr", re.IGNORECASE)
_ACTIVE_ASSIGNMENTS_RE = re.compile(r"Active\s+assignments:\s*([0-9]+)", re.IGNORECASE)

_ABBREVIATIONS = frozenset({
    "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "ave", "blvd",
    "inc", "ltd", "corp", "dept", "est", "approx", "vs", "etc",
    "e.g", "i.e", "a.m", "p.m", "u.s", "u.s.a", "u.k",
})

_TIMESTAMP_PREFIX_RE = re.compile(
    r"^\s*\[\s*\d+(?::\d+)*(?:\.\d+)?\s*-\s*\d+(?::\d+)*(?:\.\d+)?\s*\]\s*"
)
_VOICEOVER_HEADER_RE = re.compile(r"^\s*(?:#+\s*)?voiceover\b.*:\s*$", re.IGNORECASE)
_ALT_NARRATION_HEADER_RE = re.compile(
    r"^\s*#{1,6}\s*(?:narration\b.*|script\b.*)$",
    re.IGNORECASE,
)
_HEADING_RE = re.compile(r"^\s*#{1,6}\s+")
_BRACKET_TAG_RE = re.compile(r"\[[^\]]*\]")


@dataclass
class BatchItem:
    index: int
    text: str
    word_count: int
    char_count: int
    est_seconds: float


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


# ------------------------------------------------------------------ Text & Batching


def parse_script_text(raw: str, *, raw_text: bool = False) -> str:
    """Extract clean narration text from plain text or Markdown script files."""
    if raw_text:
        return raw.strip()

    lines = raw.splitlines()

    vo_start = None
    for header_re in (_VOICEOVER_HEADER_RE, _ALT_NARRATION_HEADER_RE):
        for idx, line in enumerate(lines):
            if header_re.match(line):
                vo_start = idx + 1
                break
        if vo_start is not None:
            break

    if vo_start is not None:
        collected: list[str] = []
        for line in lines[vo_start:]:
            if _HEADING_RE.match(line):
                break
            stripped = _TIMESTAMP_PREFIX_RE.sub("", line).strip()
            if stripped:
                collected.append(stripped)
        if collected:
            return "\n\n".join(collected)

    paragraphs: list[str] = []
    cur: list[str] = []
    for line in lines:
        cleaned = _TIMESTAMP_PREFIX_RE.sub("", line).strip()
        if not cleaned:
            if cur:
                paragraphs.append(" ".join(cur))
                cur = []
        else:
            cur.append(cleaned)
    if cur:
        paragraphs.append(" ".join(cur))
    return "\n\n".join(paragraphs).strip()


def _is_sentence_boundary(text: str, dot_pos: int) -> bool:
    ch = text[dot_pos]
    if ch != ".":
        return True
    if (dot_pos + 1 < len(text) and text[dot_pos + 1] == ".") or (
        dot_pos > 0 and text[dot_pos - 1] == "."
    ):
        return False
    if (
        dot_pos > 0
        and text[dot_pos - 1].isdigit()
        and dot_pos + 1 < len(text)
        and text[dot_pos + 1].isdigit()
    ):
        return False
    start = dot_pos - 1
    while start >= 0 and (text[start].isalpha() or text[start] == "."):
        start -= 1
    token = text[start + 1 : dot_pos].lower()
    if token in _ABBREVIATIONS:
        return False
    if len(token) == 1 and token.isalpha():
        return False
    return True


def _inside_brackets(text: str, pos: int) -> bool:
    for m in _BRACKET_TAG_RE.finditer(text):
        if m.start() < pos < m.end():
            return True
    return False


def split_sentences(text: str) -> list[str]:
    """Split narration into sentence units while keeping abbreviations & tags intact."""
    paragraphs = [p.strip() for p in re.split(r"\r?\n\s*\r?\n", text.strip()) if p.strip()]
    sentences: list[str] = []

    for para in paragraphs:
        para = re.sub(r"\s+", " ", para).strip()
        if not para:
            continue
        start = 0
        i = 0
        n = len(para)
        while i < n:
            ch = para[i]
            if ch in ".!?" and not _inside_brackets(para, i) and _is_sentence_boundary(para, i):
                end = i + 1
                while end < n and para[end] in "\"')]\u201d\u2019":
                    end += 1
                if end == n or para[end].isspace():
                    piece = para[start:end].strip()
                    if piece:
                        sentences.append(piece)
                    while end < n and para[end].isspace():
                        end += 1
                    start = end
                    i = end
                    continue
            i += 1
        tail = para[start:].strip()
        if tail:
            sentences.append(tail)

    return sentences


def _split_long_sentence(sentence: str, max_words: int, max_chars: int) -> list[str]:
    """Split a single oversized sentence on clause punctuation or whitespace."""
    if len(sentence.split()) <= max_words and len(sentence) <= max_chars:
        return [sentence]

    parts: list[str] = []
    remaining = sentence.strip()
    while remaining:
        words = remaining.split()
        if len(words) <= max_words and len(remaining) <= max_chars:
            parts.append(remaining)
            break

        char_cap = min(len(remaining), max_chars)
        if len(words) > max_words:
            word_matches = list(re.finditer(r"\S+", remaining))
            if len(word_matches) > max_words:
                char_cap = min(char_cap, word_matches[max_words].start())

        window = remaining[: max(1, char_cap)]
        split_at = -1
        for m in re.finditer(r"[;:,—–](?:\s|$)", window):
            if not _inside_brackets(window, m.start()):
                split_at = m.start() + 1
        if split_at <= 0:
            for m in re.finditer(r"\s+", window):
                if not _inside_brackets(window, m.start()):
                    split_at = m.start()
        if split_at <= 0:
            split_at = char_cap

        head = remaining[:split_at].strip()
        if head:
            parts.append(head)
        remaining = remaining[split_at:].strip()

    return parts


def build_batches(
    text: str,
    *,
    min_seconds: float = 6.0,
    target_seconds: float = 11.0,
    max_seconds: float = 16.0,
    wps: float = DEFAULT_WPM / 60.0,
    max_chars: int = 260,
) -> list[BatchItem]:
    """Group sentences into batches targeting ~6-16 seconds of audio each."""
    if wps <= 0:
        raise ValueError("--wps / --wpm must be > 0")
    if not (0 < min_seconds <= target_seconds <= max_seconds):
        raise ValueError("Expected 0 < min_seconds <= target_seconds <= max_seconds")

    raw_sentences = split_sentences(text)
    max_words = max(1, int(math.floor(max_seconds * wps)))

    units: list[str] = []
    for s in raw_sentences:
        units.extend(_split_long_sentence(s, max_words=max_words, max_chars=max_chars))

    if not units:
        return []

    batches_raw: list[list[str]] = []
    current: list[str] = []

    def batch_stats(pieces: list[str]) -> tuple[int, int, float]:
        joined = " ".join(pieces)
        wc = len(joined.split())
        return wc, len(joined), wc / wps

    for unit in units:
        if not current:
            current.append(unit)
            continue

        _, _, cur_sec = batch_stats(current)
        cand = current + [unit]
        _, cand_chars, cand_sec = batch_stats(cand)

        if cand_chars > max_chars or cand_sec > max_seconds:
            batches_raw.append(current)
            current = [unit]
            continue

        if cur_sec < min_seconds or cand_sec <= target_seconds:
            current.append(unit)
        elif abs(cand_sec - target_seconds) < abs(cur_sec - target_seconds):
            current.append(unit)
        else:
            batches_raw.append(current)
            current = [unit]

    if current:
        batches_raw.append(current)

    if len(batches_raw) >= 2:
        _, _, last_sec = batch_stats(batches_raw[-1])
        if last_sec < min_seconds:
            merged = batches_raw[-2] + batches_raw[-1]
            _, m_chars, m_sec = batch_stats(merged)
            if m_chars <= max_chars and m_sec <= max_seconds:
                batches_raw[-2] = merged
                batches_raw.pop()
            else:
                while len(batches_raw[-2]) > 1:
                    prev_cand = batches_raw[-2][:-1]
                    last_cand = [batches_raw[-2][-1]] + batches_raw[-1]
                    _, _, p_sec = batch_stats(prev_cand)
                    _, l_chars, l_sec = batch_stats(last_cand)
                    if l_chars <= max_chars and l_sec <= max_seconds and l_sec <= p_sec:
                        batches_raw[-2] = prev_cand
                        batches_raw[-1] = last_cand
                    else:
                        break

    items: list[BatchItem] = []
    for idx, pieces in enumerate(batches_raw, start=1):
        joined = " ".join(pieces).strip()
        wc = len(joined.split())
        items.append(
            BatchItem(
                index=idx,
                text=joined,
                word_count=wc,
                char_count=len(joined),
                est_seconds=round(wc / wps, 2),
            )
        )
    return items


# ------------------------------------------------------------------ Audio Stitching


def read_wav_float32(path: Path) -> tuple[np.ndarray, int]:
    """Read a WAV file into float32 (samples, channels) in [-1.0, 1.0]."""
    try:
        sr, arr = wavfile.read(str(path))
        if arr.dtype == np.int16:
            f = arr.astype(np.float32) / 32768.0
        elif arr.dtype == np.int32:
            f = arr.astype(np.float32) / 2147483648.0
        elif arr.dtype == np.uint8:
            f = (arr.astype(np.float32) - 128.0) / 128.0
        else:
            f = arr.astype(np.float32)
        if f.ndim == 1:
            f = f[:, None]
        return f, int(sr)
    except ValueError:
        with wave.open(str(path), "rb") as w:
            sr = w.getframerate()
            ch = w.getnchannels()
            sw = w.getsampwidth()
            frames = w.readframes(w.getnframes())
        if sw != 3:
            raise
        raw = np.frombuffer(frames, dtype=np.uint8).reshape(-1, 3)
        b0 = raw[:, 0].astype(np.int32)
        b1 = raw[:, 1].astype(np.int32) << 8
        b2 = raw[:, 2].astype(np.int8).astype(np.int32) << 16
        vals = (b0 | b1 | b2).astype(np.float32) / 8388608.0
        return vals.reshape(-1, ch), int(sr)


def write_wav_atomic(path: Path, audio: np.ndarray, sample_rate: int, bits: int = 16) -> None:
    """Write float32 (samples, channels) audio atomically as 16/24/32-bit WAV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    clipped = np.clip(audio, -1.0, 1.0)
    if clipped.ndim == 1:
        clipped = clipped[:, None]

    if bits == 32:
        wavfile.write(str(tmp_path), sample_rate, clipped.astype(np.float32))
    elif bits == 24:
        pcm = np.round(clipped * 8388607.0).astype(np.int32)
        b0 = (pcm & 0xFF).astype(np.uint8)
        b1 = ((pcm >> 8) & 0xFF).astype(np.uint8)
        b2 = ((pcm >> 16) & 0xFF).astype(np.uint8)
        packed = np.stack([b0, b1, b2], axis=-1).tobytes()
        with wave.open(str(tmp_path), "wb") as w:
            w.setnchannels(clipped.shape[1])
            w.setsampwidth(3)
            w.setframerate(sample_rate)
            w.writeframes(packed)
    else:
        pcm16 = np.round(clipped * 32767.0).astype(np.int16)
        wavfile.write(str(tmp_path), sample_rate, pcm16)

    os.replace(tmp_path, path)


def convert_channels(audio: np.ndarray, target_channels: int) -> np.ndarray:
    ch = audio.shape[1]
    if ch == target_channels:
        return audio
    if target_channels == 1:
        return audio.mean(axis=1, keepdims=True)
    if ch == 1 and target_channels == 2:
        return np.repeat(audio, 2, axis=1)
    raise ValueError(f"Unsupported channel conversion: {ch} -> {target_channels}")


def resample_audio(audio: np.ndarray, src_sr: int, dst_sr: int) -> np.ndarray:
    if dst_sr <= 0 or src_sr == dst_sr:
        return audio
    g = math.gcd(src_sr, dst_sr)
    up = dst_sr // g
    down = src_sr // g
    return signal.resample_poly(audio, up, down, axis=0).astype(np.float32)


def _apply_edge_fades(audio: np.ndarray, sr: int, fade_ms: float = 4.0) -> np.ndarray:
    n = min(int(sr * fade_ms / 1000.0), len(audio) // 4)
    if n <= 1:
        return audio
    out = audio.copy()
    ramp = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, n, dtype=np.float32)))[:, None]
    out[:n] *= ramp
    out[-n:] *= ramp[::-1]
    return out


def stitch_batches(
    batch_paths: list[Path],
    output_path: Path,
    *,
    target_sr: int,
    target_channels: int,
    gap_ms: float,
    crossfade_ms: float,
    wav_bits: int,
) -> tuple[float, int]:
    """Load all batch WAVs, align format, concatenate, and write output_path."""
    clips: list[np.ndarray] = []
    chosen_sr = target_sr

    for p in batch_paths:
        audio, sr = read_wav_float32(p)
        if chosen_sr <= 0:
            chosen_sr = sr
        audio = convert_channels(audio, target_channels)
        audio = resample_audio(audio, sr, chosen_sr)
        clips.append(audio)

    if not clips:
        raise RuntimeError("No audio clips to stitch.")

    if len(clips) == 1:
        joined = clips[0]
    elif gap_ms > 0:
        gap = np.zeros((int(round(chosen_sr * gap_ms / 1000.0)), target_channels), dtype=np.float32)
        pieces: list[np.ndarray] = []
        for idx, clip in enumerate(clips):
            pieces.append(_apply_edge_fades(clip, chosen_sr))
            if idx < len(clips) - 1:
                pieces.append(gap)
        joined = np.concatenate(pieces, axis=0)
    else:
        xfade_n = int(round(chosen_sr * crossfade_ms / 1000.0))
        joined = clips[0]
        for nxt in clips[1:]:
            ov = min(xfade_n, len(joined), len(nxt))
            if ov > 0:
                fade_out = np.linspace(1.0, 0.0, ov, dtype=np.float32)[:, None]
                fade_in = np.linspace(0.0, 1.0, ov, dtype=np.float32)[:, None]
                overlap = joined[-ov:] * fade_out + nxt[:ov] * fade_in
                joined = np.concatenate([joined[:-ov], overlap, nxt[ov:]], axis=0)
            else:
                joined = np.concatenate([joined, nxt], axis=0)

    write_wav_atomic(output_path, joined, chosen_sr, bits=wav_bits)
    duration_s = len(joined) / chosen_sr
    return duration_s, chosen_sr


def clean_wav_ffmpeg(wav_path: Path, wav_bits: int = 16) -> None:
    """Apply gentle studio high-pass and spectral denoise to a rendered WAV via ffmpeg."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        log("Warning: ffmpeg not found on PATH; skipping --clean-output denoise.")
        return

    codec_map = {16: "pcm_s16le", 24: "pcm_s24le", 32: "pcm_f32le"}
    codec = codec_map.get(wav_bits, "pcm_s16le")
    tmp_path = wav_path.with_name(f"{wav_path.stem}.clean_tmp{wav_path.suffix}")
    cmd = [
        ffmpeg,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(wav_path),
        "-af",
        "highpass=f=70,afftdn=nr=12:nf=-42:tn=1",
        "-c:a",
        codec,
        str(tmp_path),
    ]
    try:
        subprocess.run(cmd, check=True)
        os.replace(tmp_path, wav_path)
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


# ------------------------------------------------------------------ Colab & Voices


def parse_usage_info(usage_output: str) -> dict[str, float | int | None]:
    """Parse compute unit balance, burn rate, and active assignments from `colab usage`."""
    balance_m = _BALANCE_RE.search(usage_output)
    rate_m = _USAGE_RATE_RE.search(usage_output)
    active_m = _ACTIVE_ASSIGNMENTS_RE.search(usage_output)
    return {
        "balance": float(balance_m.group(1)) if balance_m else None,
        "usage_rate": float(rate_m.group(1)) if rate_m else None,
        "active_assignments": int(active_m.group(1)) if active_m else None,
    }


def _safe_usage_info(cli: ColabCLI) -> dict[str, float | int | None] | None:
    try:
        return parse_usage_info(cli.usage())
    except Exception as exc:  # noqa: BLE001
        log(f"Warning: could not read Colab compute unit balance ({exc})")
        return None


def _read_omnivoice_env_dir() -> str | None:
    env_file = Path.home() / ".config" / "omnivoice" / "env"
    if not env_file.is_file():
        return None
    for raw_line in env_file.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        if key.strip() == "OMNIVOICE_DATA_DIR":
            return val.strip().strip("'\"").replace("\\\\", "\\")
    return None


def find_voicestudio_data_dir() -> Path | None:
    """Locate VoiceStudio/OmniVoice data directory containing omnivoice.db."""
    candidates: list[Path] = []
    if env_val := os.environ.get("OMNIVOICE_DATA_DIR", "").strip():
        candidates.append(Path(env_val))
    if cfg_val := _read_omnivoice_env_dir():
        candidates.append(Path(cfg_val))
    if sys.platform == "win32":
        if appdata := os.environ.get("APPDATA"):
            candidates.append(Path(appdata) / "OmniVoice")
        candidates.append(Path(r"D:\VoiceStudio\OmniVoice"))
    else:
        candidates.append(Path.home() / ".omnivoice")
        candidates.append(Path("/mnt/d/VoiceStudio/OmniVoice"))

    for cand in candidates:
        if (cand / "omnivoice.db").is_file():
            return cand
    return None


def load_voicestudio_profiles(data_dir: Path | None = None) -> tuple[Path | None, list[dict[str, Any]]]:
    """Load saved VoiceStudio voice profiles from omnivoice.db."""
    root = data_dir or find_voicestudio_data_dir()
    if root is None:
        return None, []
    db_path = root / "omnivoice.db"
    if not db_path.is_file():
        return root, []

    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        rows = conn.execute(
            "SELECT id, name, ref_audio_path, ref_text, instruct, language, "
            "locked_audio_path, seed, is_locked, kind "
            "FROM voice_profiles ORDER BY created_at ASC"
        ).fetchall()
        return root, [dict(r) for r in rows]
    finally:
        conn.close()


def resolve_voicestudio_voice(voice: str, data_dir: Path | None = None) -> dict[str, Any]:
    """Resolve a VoiceStudio voice name or ID and its reference audio path."""
    root, profiles = load_voicestudio_profiles(data_dir)
    if not profiles:
        raise SystemExit(
            "Could not find VoiceStudio profiles (omnivoice.db). "
            "Pass --ref-audio explicitly or set OMNIVOICE_DATA_DIR."
        )

    match: dict[str, Any] | None = None
    for p in profiles:
        if p.get("id") == voice:
            match = p
            break
    if match is None:
        key = voice.strip().casefold()
        matches = [p for p in profiles if (p.get("name") or "").strip().casefold() == key]
        if len(matches) == 1:
            match = matches[0]
        elif len(matches) > 1:
            ids = ", ".join(f"{m['id']} ({m['name']})" for m in matches)
            raise SystemExit(f"Ambiguous voice name {voice!r}. Pass an exact ID: {ids}")

    if match is None:
        available = ", ".join(f"{p['name']} [{p['id']}]" for p in profiles)
        raise SystemExit(f"Voice profile {voice!r} not found. Available: {available}")

    voices_dir = root / "voices"
    rel_audio = (
        match.get("locked_audio_path")
        if match.get("is_locked") and match.get("locked_audio_path")
        else match.get("ref_audio_path")
    )
    ref_audio_path: Path | None = None
    if rel_audio:
        candidate = Path(rel_audio)
        ref_audio_path = candidate if candidate.is_absolute() else (voices_dir / candidate)
        if not ref_audio_path.is_file():
            raise SystemExit(f"Reference audio for voice {match['name']!r} not found: {ref_audio_path}")
    elif match.get("kind") != "design":
        raise SystemExit(f"Voice profile {match['name']!r} has no reference audio file.")

    return {
        "data_dir": root,
        "id": match["id"],
        "name": match["name"],
        "kind": match.get("kind"),
        "ref_audio_path": ref_audio_path,
        "ref_text": (match.get("ref_text") or "").strip(),
        "instruct": (match.get("instruct") or "").strip(),
        "language": match.get("language") or "Auto",
        "seed": match.get("seed"),
    }


def cmd_list_voices(data_dir: Path | None = None) -> None:
    ref_dir = ROOT / "reference" / "voice"
    if ref_dir.is_dir():
        refs = sorted(ref_dir.glob("*.*"))
        if refs:
            print(f"Local reference voices ({ref_dir}):")
            for r in refs:
                print(f"  - {r.stem} ({r.name})")
    root, profiles = load_voicestudio_profiles(data_dir)
    if not profiles:
        print("No VoiceStudio profiles found (omnivoice.db not located).")
        return
    print(f"VoiceStudio profiles ({root / 'omnivoice.db'}):")
    for p in profiles:
        audio = p.get("ref_audio_path") or "-"
        has_text = "yes" if (p.get("ref_text") or "").strip() else "no"
        print(
            f"  - {p.get('id')} | {p.get('name')!r:14s} "
            f"| kind={p.get('kind')} | lang={p.get('language')} "
            f"| seed={p.get('seed')} | ref_text={has_text} | audio={audio}"
        )


def to_wsl_path(path: Path) -> str:
    """Convert a Windows path to a WSL /mnt/<drive>/... path."""
    resolved = str(path.resolve())
    match = _WINDOWS_DRIVE_RE.match(resolved)
    if match:
        drive = match.group(1).lower()
        rest = match.group(2).replace("\\", "/")
        return f"/mnt/{drive}/{rest}"
    return resolved.replace("\\", "/")


class ColabCLI:
    """Thin wrapper around google-colab-cli running natively or inside WSL."""

    def __init__(self, *, wsl_distro: str = DEFAULT_WSL_DISTRO, verbose: bool = False) -> None:
        self.wsl_distro = wsl_distro
        self.verbose = verbose
        self.use_wsl = sys.platform == "win32" and shutil.which("colab") is None

    def to_cli_path(self, path: Path) -> str:
        return to_wsl_path(path) if self.use_wsl else str(path.resolve())

    def _build_cmd(self, args: list[str], *, env: dict[str, str] | None = None) -> list[str]:
        if not self.use_wsl:
            return ["colab", *args]
        exports = ['export PATH="$HOME/.local/bin:$PATH"']
        if env:
            for k, v in env.items():
                exports.append(f"export {k}={shlex.quote(str(v))}")
        quoted = " ".join(shlex.quote(a) for a in args)
        bash_cmd = "; ".join(exports) + f"; colab {quoted}"
        return ["wsl", "-d", self.wsl_distro, "--", "bash", "-lc", bash_cmd]

    def run(
        self,
        args: list[str],
        *,
        stdin_text: str | None = None,
        stream: bool = True,
        check: bool = True,
        env: dict[str, str] | None = None,
    ) -> subprocess.CompletedProcess[str]:
        cmd = self._build_cmd(args, env=env)
        sub_env = ({**os.environ, **env} if (env and not self.use_wsl) else None)
        if self.verbose:
            log(f"CMD: {' '.join(cmd)}")

        if not stream:
            proc = subprocess.run(
                cmd,
                input=stdin_text,
                text=True,
                capture_output=True,
                encoding="utf-8",
                errors="replace",
                env=sub_env,
            )
            if check and proc.returncode != 0:
                detail = (proc.stderr or proc.stdout or "").strip()
                raise RuntimeError(f"colab {' '.join(args[:2])} failed (exit {proc.returncode}): {detail}")
            return proc

        proc = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE if stdin_text is not None else None,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
            env=sub_env,
        )
        assert proc.stdout is not None
        if stdin_text is not None and proc.stdin is not None:
            proc.stdin.write(stdin_text)
            proc.stdin.close()

        lines: list[str] = []
        for line in proc.stdout:
            lines.append(line)
            print(line, end="", flush=True)
        returncode = proc.wait()
        output = "".join(lines)
        if check and returncode != 0:
            raise RuntimeError(f"colab {' '.join(args[:2])} failed (exit {returncode}): {output.strip()}")
        return subprocess.CompletedProcess(cmd, returncode, stdout=output, stderr="")

    def sessions(self) -> str:
        return self.run(["sessions"], stream=False).stdout

    def usage(self) -> str:
        return self.run(["usage"], stream=False).stdout

    def new(
        self,
        session: str,
        *,
        gpu: str | None = DEFAULT_GPU,
        high_mem: bool = False,
        assign_retries: int | None = None,
    ) -> None:
        args = ["new", "-s", session]
        if gpu and gpu.upper() != "CPU":
            args.extend(["--gpu", gpu.upper()])
        if high_mem:
            args.append("--high-mem")
        env = {"COLAB_CLI_ASSIGN_RETRIES": str(assign_retries)} if assign_retries is not None else None
        self.run(args, stream=True, env=env)

    def stop(self, session: str) -> None:
        self.run(["stop", "-s", session], stream=True, check=False)

    def upload(self, session: str, local_path: Path, remote_path: str) -> None:
        self.run(["upload", "-s", session, self.to_cli_path(local_path), remote_path], stream=True)

    def download(self, session: str, remote_path: str, local_path: Path) -> None:
        local_path.parent.mkdir(parents=True, exist_ok=True)
        self.run(["download", "-s", session, remote_path, self.to_cli_path(local_path)], stream=True)

    def install(self, session: str, packages: list[str]) -> None:
        self.run(["install", "-s", session, *packages], stream=True)

    def exec_code(self, session: str, code: str, *, timeout: float = 3600.0) -> str:
        res = self.run(
            ["exec", "-s", session, "--timeout", str(timeout)],
            stdin_text=code if code.endswith("\n") else code + "\n",
            stream=True,
        )
        return res.stdout


def _session_exists(sessions_output: str, session: str) -> bool:
    pattern = re.compile(rf"(?:^|[\s\[]){re.escape(session)}(?:[\s\]]|$)")
    return any(pattern.search(line) for line in sessions_output.splitlines())


def _default_session_name(output_path: Path) -> str:
    slug = re.sub(r"[^a-z0-9-]+", "-", output_path.parent.name.lower()).strip("-")
    slug = (slug or "video")[:16]
    digest = hashlib.sha1(str(output_path.resolve()).encode("utf-8")).hexdigest()[:6]
    return f"{DEFAULT_SESSION_PREFIX}-{slug}-{digest}"


def _config_fingerprint(
    *,
    voice_id: str | None,
    ref_audio_path: Path | None,
    ref_text: str | None,
    instruct: str | None,
    seed: int | None,
    num_step: int,
    guidance_scale: float,
    use_prompt_continuation: bool,
    trim_silence: bool,
) -> str:
    ref_sha = hashlib.sha256(ref_audio_path.read_bytes()).hexdigest()[:16] if ref_audio_path else None
    payload = {
        "model": DEFAULT_MODEL,
        "voice_id": voice_id,
        "ref_sha256": ref_sha,
        "ref_text": ref_text or "",
        "instruct": instruct or "",
        "seed": seed,
        "num_step": num_step,
        "guidance_scale": guidance_scale,
        "use_prompt_continuation": use_prompt_continuation,
        "trim_silence": trim_silence,
    }
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()[:16]


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Spin up Google Colab via google-colab-cli and render narration with VoxCPM2."
    )
    p.add_argument("inputs", nargs="*", help="Path(s) to script.md / .txt, or '-' for stdin")
    p.add_argument("--text", help="Direct narration text instead of an input file")
    p.add_argument("--raw-text", action="store_true", help="Do not strip Markdown headers or [t0-t1] prefixes")

    p.add_argument("--status", action="store_true", help="Print active Colab sessions and compute balance, then exit")
    p.add_argument("--stop-session", metavar="NAME", help="Stop an existing Colab session and exit")
    p.add_argument("--list-voices", action="store_true", help="List local reference voices and VoiceStudio profiles")
    p.add_argument("--voicestudio-dir", type=Path, help="Override VoiceStudio OmniVoice data directory")

    p.add_argument("--voice", help="Saved VoiceStudio voice name or ID (overrides default reference audio)")
    p.add_argument("--ref-audio", type=Path, help=f"Reference WAV/MP3 path (default: {DEFAULT_REF_AUDIO})")
    p.add_argument("--ref-text", help="Transcript of --ref-audio (overrides VoiceStudio profile ref_text)")
    p.add_argument(
        "--no-ref-text",
        action="store_true",
        help="Clone from reference audio only without prompt_text continuation",
    )
    p.add_argument("--instruct", help="Optional VoxCPM2 style instruction")
    p.add_argument("--seed", type=int, default=None, help="Shared RNG seed across batches")
    p.add_argument("--vary-seed", action="store_true", help="Allow unseeded per-batch variation")
    p.add_argument("--num-step", type=int, default=24, help="VoxCPM2 inference_timesteps (1-64, default: 24)")
    p.add_argument("--guidance-scale", type=float, default=1.5, help="VoxCPM2 cfg_value (default: 1.5)")
    p.add_argument("--no-trim", action="store_true", help="Disable -50 dBFS leading/trailing silence trimming")

    p.add_argument("--min-seconds", type=float, default=6.0, help="Target minimum seconds per batch (default: 6)")
    p.add_argument("--target-seconds", type=float, default=11.0, help="Target seconds per batch (default: 11)")
    p.add_argument("--max-seconds", type=float, default=16.0, help="Maximum estimated seconds per batch (default: 16)")
    p.add_argument("--wps", type=float, default=None, help="Estimated words/second for batching")
    p.add_argument("--wpm", type=float, default=None, help=f"Estimated words/minute (default: {DEFAULT_WPM})")
    p.add_argument("--max-chars", type=int, default=260, help="Hard character cap per batch (default: 260)")

    p.add_argument("-o", "--output", type=Path, help="Final stitched WAV path (single input; default: narration.wav next to input)")
    p.add_argument("--batches-dir", type=Path, help="Directory for batch WAVs and manifest.json (single input)")
    p.add_argument("--no-concat", action="store_true", help="Keep batch WAVs without stitching final WAV")
    p.add_argument("--gap-ms", type=float, default=180.0, help="Silence gap (ms) between stitched batches (default: 180)")
    p.add_argument("--crossfade-ms", type=float, default=25.0, help="Crossfade (ms) when --gap-ms is 0 (default: 25)")
    p.add_argument("--sample-rate", type=int, default=48000, help="Final WAV sample rate Hz, 0=native (default: 48000)")
    p.add_argument("--channels", type=int, default=1, choices=(1, 2), help="Final WAV channels (default: 1)")
    p.add_argument("--wav-bits", default="16", choices=("16", "24", "32"), help="WAV bit depth (default: 16)")
    p.add_argument(
        "--clean-output",
        action="store_true",
        help="Apply gentle studio high-pass + spectral denoise to the stitched WAV via ffmpeg",
    )

    p.add_argument("--wsl-distro", default=DEFAULT_WSL_DISTRO, help=f"WSL distro hosting colab CLI (default: {DEFAULT_WSL_DISTRO})")
    p.add_argument("--session", help="Colab session name (default: auto-derived from first output path)")
    p.add_argument("--gpu", default=DEFAULT_GPU, choices=("L4", "T4", "A100", "G4", "H100", "CPU"), help="Colab GPU type (default: L4)")
    p.add_argument("--fallback-gpu", choices=("T4", "L4", "CPU", "none"), default="T4", help="Fallback GPU if primary quota/capacity fails (default: T4)")
    p.add_argument("--high-mem", action="store_true", help="Request high-RAM runtime shape when supported")
    p.add_argument("--reuse", action="store_true", help="Reuse an already-running Colab session with --session")
    p.add_argument("--keep", action="store_true", help="Keep the Colab VM running after completion")
    p.add_argument("--timeout", type=float, default=3600.0, help="colab exec idle timeout seconds (default: 3600)")
    p.add_argument("--preview", action="store_true", help="Render only batch 1 to verify voice & pacing")
    p.add_argument("--force", action="store_true", help="Re-render batches even if matching files already exist")
    p.add_argument("--dry-run", action="store_true", help="Resolve voice & batches and exit without starting Colab")
    p.add_argument("--verbose", action="store_true", help="Print wrapped colab CLI commands")
    return p.parse_args(argv)


def _provision_session(cli: ColabCLI, session: str, *, gpu: str, fallback_gpu: str | None, high_mem: bool, reuse: bool) -> bool:
    """Ensure Colab session exists. Returns True if we created a fresh session."""
    existing = cli.sessions()
    if _session_exists(existing, session):
        if reuse:
            log(f"Reusing existing Colab session '{session}'.")
            return False
        raise SystemExit(
            f"Colab session '{session}' is already active. "
            f"Pass --reuse to attach to it, or --stop-session {session} to release it first."
        )

    fb = None if not fallback_gpu or fallback_gpu.lower() == "none" else fallback_gpu
    has_fallback = bool(fb and fb.upper() != gpu.upper())
    try:
        log(f"Creating Colab session '{session}' (--gpu {gpu})...")
        cli.new(session, gpu=gpu, high_mem=high_mem, assign_retries=0 if has_fallback else None)
        return True
    except RuntimeError as exc:
        msg = str(exc).lower()
        if has_fallback and ("400" in msg or "503" in msg or "quota" in msg or "unavailable" in msg):
            assert fb is not None
            log(f"{gpu} allocation failed ({exc}); retrying with --gpu {fb}...")
            cli.new(session, gpu=fb, high_mem=high_mem)
            return True
        raise


def _ensure_remote_deps(cli: ColabCLI, session: str) -> None:
    check_code = (
        "import importlib.metadata as m\n"
        "try:\n"
        "    v = m.version('voxcpm')\n"
        "    import soundfile, scipy\n"
        "    print('COLAB_DEPS_OK', v)\n"
        "except Exception as exc:\n"
        "    print('COLAB_DEPS_MISSING', exc)\n"
    )
    out = cli.exec_code(session, check_code, timeout=120.0)
    if "COLAB_DEPS_OK 2.0.3" in out:
        log("Remote VM already has voxcpm==2.0.3, soundfile, and scipy.")
        return
    log(f"Installing {VOXCPM_PIP_SPEC} + soundfile + scipy on Colab VM...")
    cli.install(session, [VOXCPM_PIP_SPEC, "soundfile", "scipy"])


@dataclass
class _NarrationJob:
    label: str
    batches: list[BatchItem]
    output_path: Path
    batches_dir: Path
    manifest_path: Path
    existing_by_idx: dict[int, dict[str, Any]]
    shared_seed: int | None
    cfg_hash: str
    all_cached: bool


def _resolve_voice_settings(args: argparse.Namespace) -> dict[str, Any]:
    voice_id: str | None = None
    voice_name: str | None = None
    profile_seed: int | None = None
    ref_text = args.ref_text
    instruct = args.instruct
    ref_audio_path = args.ref_audio

    if ref_audio_path is not None:
        if not ref_audio_path.is_file():
            raise SystemExit(f"Reference audio not found: {ref_audio_path}")
        voice_name = ref_audio_path.stem
    elif args.voice:
        prof = resolve_voicestudio_voice(args.voice, data_dir=args.voicestudio_dir)
        voice_id = prof["id"]
        voice_name = prof["name"]
        ref_audio_path = prof["ref_audio_path"]
        profile_seed = prof["seed"]
        if ref_text is None:
            ref_text = prof["ref_text"] or None
        if instruct is None:
            instruct = prof["instruct"] or None
    else:
        ref_audio_path = DEFAULT_REF_AUDIO
        if not ref_audio_path.is_file():
            raise SystemExit(f"Default reference audio not found: {ref_audio_path}. Pass --ref-audio or --voice.")
        voice_name = ref_audio_path.stem

    if args.no_ref_text:
        ref_text = None
    if ref_audio_path is None:
        raise SystemExit("Colab VoxCPM2 worker requires a reference audio file (clone profile or --ref-audio).")

    use_prompt_continuation = bool(ref_text and not (instruct and instruct.strip()))
    return {
        "voice_id": voice_id,
        "voice_name": voice_name,
        "profile_seed": profile_seed,
        "ref_audio_path": ref_audio_path,
        "ref_text": ref_text,
        "instruct": instruct,
        "use_prompt_continuation": use_prompt_continuation,
    }


def _prepare_job(
    source: str,
    *,
    is_text: bool,
    args: argparse.Namespace,
    wps: float,
    voice_cfg: dict[str, Any],
) -> _NarrationJob:
    if is_text:
        raw_input = source
        default_dir = Path.cwd()
        label = "<text>"
    elif source == "-":
        raw_input = sys.stdin.read()
        default_dir = Path.cwd()
        label = "<stdin>"
    else:
        in_path = Path(source)
        if not in_path.is_file():
            raise SystemExit(f"Input file not found: {in_path}")
        raw_input = in_path.read_text(encoding="utf-8-sig")
        default_dir = in_path.parent
        label = source

    narration_text = parse_script_text(raw_input, raw_text=args.raw_text)
    if not narration_text:
        raise SystemExit(f"No narration text found after parsing {label}.")

    batches = build_batches(
        narration_text,
        min_seconds=args.min_seconds,
        target_seconds=args.target_seconds,
        max_seconds=args.max_seconds,
        wps=wps,
        max_chars=args.max_chars,
    )
    if not batches:
        raise SystemExit(f"Script {label} produced 0 batches.")

    output_path = Path(args.output) if args.output else (default_dir / "narration.wav")
    batches_dir = (
        Path(args.batches_dir)
        if args.batches_dir
        else (output_path.parent / f"{output_path.stem}_batches")
    )
    manifest_path = batches_dir / "manifest.json"
    old_manifest: dict[str, Any] = {}
    existing_by_idx: dict[int, dict[str, Any]] = {}
    if manifest_path.is_file() and not args.force:
        try:
            old_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            for row in old_manifest.get("batches", []):
                if isinstance(row, dict) and "index" in row:
                    existing_by_idx[int(row["index"])] = row
        except (ValueError, OSError):
            old_manifest = {}
            existing_by_idx = {}

    if args.vary_seed:
        shared_seed = None
    elif args.seed is not None:
        shared_seed = args.seed
    elif voice_cfg["profile_seed"] is not None:
        shared_seed = int(voice_cfg["profile_seed"])
    elif isinstance(old_manifest.get("shared_seed"), int):
        shared_seed = old_manifest["shared_seed"]
    else:
        shared_seed = random.randint(1, 2**31 - 1)

    cfg_hash = _config_fingerprint(
        voice_id=voice_cfg["voice_id"],
        ref_audio_path=voice_cfg["ref_audio_path"],
        ref_text=voice_cfg["ref_text"],
        instruct=voice_cfg["instruct"],
        seed=shared_seed,
        num_step=args.num_step,
        guidance_scale=args.guidance_scale,
        use_prompt_continuation=voice_cfg["use_prompt_continuation"],
        trim_silence=not args.no_trim,
    )

    all_cached = not args.force and all(
        (existing_by_idx.get(b.index) or {}).get("text") == b.text
        and (existing_by_idx.get(b.index) or {}).get("config_hash") == cfg_hash
        and (batches_dir / f"batch_{b.index:03d}.wav").is_file()
        and (batches_dir / f"batch_{b.index:03d}.wav").stat().st_size > 44
        for b in (batches[:1] if args.preview else batches)
    )

    total_est = sum(b.est_seconds for b in batches)
    total_words = sum(b.word_count for b in batches)
    log(
        f"[{label}] Planned {len(batches)} batch(es) ({total_words} words, ~{total_est:.1f}s total, "
        f"wps={wps:.2f} / wpm={wps * 60:.0f}, seed={shared_seed}) -> {batches_dir}"
    )
    for b in batches:
        preview = b.text if len(b.text) <= 88 else b.text[:85] + "..."
        print(
            f"  [{b.index:03d}/{len(batches):03d}] ~{b.est_seconds:4.1f}s "
            f"({b.word_count:2d}w, {b.char_count:3d}c): {preview}"
        )

    return _NarrationJob(
        label=label,
        batches=batches,
        output_path=output_path,
        batches_dir=batches_dir,
        manifest_path=manifest_path,
        existing_by_idx=existing_by_idx,
        shared_seed=shared_seed,
        cfg_hash=cfg_hash,
        all_cached=all_cached,
    )


def _write_manifest(
    job: _NarrationJob,
    *,
    args: argparse.Namespace,
    voice_cfg: dict[str, Any],
    worker_results_by_idx: dict[int, dict[str, Any]],
    compute_usage_summary: dict[str, Any] | None,
) -> None:
    rendered_batches = job.batches[:1] if args.preview else job.batches
    manifest_batches: list[dict[str, Any]] = []
    for b in rendered_batches:
        wav_name = f"batch_{b.index:03d}.wav"
        wav_path = job.batches_dir / wav_name
        w_row = worker_results_by_idx.get(b.index)
        if w_row is not None:
            actual_sec = w_row["actual_seconds"]
            sr = w_row["sample_rate"]
            channels = w_row.get("channels", 1)
            gen_time_s = w_row.get("gen_time_s")
        elif wav_path.is_file():
            arr, sr = read_wav_float32(wav_path)
            actual_sec = round(len(arr) / sr, 3)
            channels = arr.shape[1]
            gen_time_s = (job.existing_by_idx.get(b.index) or {}).get("gen_time_s")
        else:
            continue

        manifest_batches.append(
            {
                **asdict(b),
                "filename": wav_name,
                "actual_seconds": actual_sec,
                "sample_rate": sr,
                "channels": channels,
                "seed": str(job.shared_seed) if job.shared_seed is not None else None,
                "gen_time_s": gen_time_s,
                "config_hash": job.cfg_hash,
            }
        )

    manifest_payload = {
        "backend": "google-colab-cli",
        "model": DEFAULT_MODEL,
        "engine": "voxcpm2",
        "voice_id": voice_cfg["voice_id"],
        "voice_name": voice_cfg["voice_name"],
        "profile_id": voice_cfg["voice_id"],
        "shared_seed": job.shared_seed,
        "num_step": args.num_step,
        "guidance_scale": args.guidance_scale,
        "config_hash": job.cfg_hash,
        "compute_units": compute_usage_summary,
        "batches": manifest_batches,
    }
    tmp_manifest = job.manifest_path.with_suffix(".json.tmp")
    tmp_manifest.write_text(json.dumps(manifest_payload, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp_manifest, job.manifest_path)


def _stitch_job_if_ready(job: _NarrationJob, args: argparse.Namespace) -> None:
    if args.preview or args.no_concat:
        return
    batch_wav_paths = [job.batches_dir / f"batch_{b.index:03d}.wav" for b in job.batches]
    total_dur, final_sr = stitch_batches(
        batch_wav_paths,
        job.output_path,
        target_sr=args.sample_rate,
        target_channels=args.channels,
        gap_ms=args.gap_ms,
        crossfade_ms=args.crossfade_ms,
        wav_bits=int(args.wav_bits),
    )
    if args.clean_output:
        clean_wav_ffmpeg(job.output_path, wav_bits=int(args.wav_bits))
        log(f"Applied studio denoise (--clean-output) -> {job.output_path}")
    log(
        f"Stitched {len(batch_wav_paths)} batch(es) -> {job.output_path} "
        f"({total_dur:.3f}s, {final_sr} Hz, {args.channels}ch, {args.wav_bits}-bit)"
    )


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    if args.list_voices:
        cmd_list_voices(args.voicestudio_dir)
        return 0

    cli = ColabCLI(wsl_distro=args.wsl_distro, verbose=args.verbose)
    if args.status:
        print(cli.sessions(), end="")
        print(cli.usage(), end="")
        return 0
    if args.stop_session:
        log(f"Stopping Colab session '{args.stop_session}'...")
        cli.stop(args.stop_session)
        return 0

    if args.wps is not None and args.wpm is not None:
        raise SystemExit("Pass either --wps or --wpm, not both.")
    wps = args.wps if args.wps is not None else ((args.wpm if args.wpm is not None else DEFAULT_WPM) / 60.0)

    if args.text is not None:
        if args.inputs:
            raise SystemExit("Do not pass positional input files together with --text.")
        sources = [(args.text, True)]
    elif args.inputs:
        if len(args.inputs) > 1 and (args.output or args.batches_dir):
            raise SystemExit("-o/--output and --batches-dir can only be used with a single input script.")
        sources = [(src, False) for src in args.inputs]
    else:
        raise SystemExit("Provide one or more script paths, '-', or --text (or --status / --list-voices / --stop-session).")

    voice_cfg = _resolve_voice_settings(args)
    ref_audio_path: Path = voice_cfg["ref_audio_path"]
    log(
        f"Voice={voice_cfg['voice_name']}"
        + (f" ({voice_cfg['voice_id']})" if voice_cfg["voice_id"] else "")
        + f" | ref={ref_audio_path.name}"
        + f" | continuation={'on' if voice_cfg['use_prompt_continuation'] else 'off'}"
        + f" | steps={args.num_step} | cfg={args.guidance_scale}"
    )

    jobs = [_prepare_job(src, is_text=is_text, args=args, wps=wps, voice_cfg=voice_cfg) for src, is_text in sources]
    if args.dry_run:
        return 0

    pending_jobs = [j for j in jobs if not j.all_cached]
    cached_jobs = [j for j in jobs if j.all_cached]
    results_by_job: dict[Path, dict[int, dict[str, Any]]] = {j.output_path: {} for j in jobs}
    completed_remote_jobs: list[_NarrationJob] = []

    for job in cached_jobs:
        job.batches_dir.mkdir(parents=True, exist_ok=True)
        log(f"[{job.label}] All requested batch WAVs match manifest locally; skipping Colab GPU run.")
        _write_manifest(job, args=args, voice_cfg=voice_cfg, worker_results_by_idx={}, compute_usage_summary=None)
        _stitch_job_if_ready(job, args)

    if pending_jobs:
        worker_script = TOOLS_DIR / "colab_narrate_worker.py"
        if not worker_script.is_file():
            raise SystemExit(f"Missing worker script: {worker_script}")

        session = args.session or _default_session_name(pending_jobs[0].output_path)
        start_usage = _safe_usage_info(cli)
        if start_usage and start_usage["balance"] is not None:
            log(f"Colab balance before run: {start_usage['balance']:.2f} compute units")

        compute_usage_summary: dict[str, Any] | None = None
        try:
            _provision_session(
                cli,
                session,
                gpu=args.gpu,
                fallback_gpu=args.fallback_gpu,
                high_mem=args.high_mem,
                reuse=args.reuse,
            )

            shared_dir = f"/content/{REMOTE_DIR}_shared"
            remote_worker = f"{shared_dir}/colab_narrate_worker.py"
            remote_ref = f"{shared_dir}/{ref_audio_path.name}"
            cli.exec_code(
                session,
                f"from pathlib import Path; Path('{shared_dir}').mkdir(parents=True, exist_ok=True)",
                timeout=60.0,
            )
            log(f"Uploading worker and reference audio ({ref_audio_path.name}) to Colab...")
            cli.upload(session, worker_script, remote_worker)
            cli.upload(session, ref_audio_path, remote_ref)
            _ensure_remote_deps(cli, session)

            for job_idx, job in enumerate(pending_jobs, start=1):
                job.batches_dir.mkdir(parents=True, exist_ok=True)
                job_hash = hashlib.sha1(str(job.output_path.resolve()).encode("utf-8")).hexdigest()[:8]
                remote_job_dir = f"/content/{REMOTE_DIR}_{job_hash}"
                remote_plan = f"{remote_job_dir}/plan.json"
                remote_out = f"{remote_job_dir}/out"

                plan_payload = {
                    "model": DEFAULT_MODEL,
                    "voice_id": voice_cfg["voice_id"],
                    "voice_name": voice_cfg["voice_name"],
                    "ref_text": voice_cfg["ref_text"],
                    "instruct": voice_cfg["instruct"],
                    "seed": job.shared_seed,
                    "num_step": args.num_step,
                    "guidance_scale": args.guidance_scale,
                    "use_prompt_continuation": voice_cfg["use_prompt_continuation"],
                    "trim_silence": not args.no_trim,
                    "batches": [asdict(b) for b in job.batches],
                }
                t_job = time.time()
                with tempfile.TemporaryDirectory() as tmp_dir:
                    local_plan = Path(tmp_dir) / "plan.json"
                    local_plan.write_text(json.dumps(plan_payload, indent=2, ensure_ascii=False), encoding="utf-8")
                    cli.exec_code(
                        session,
                        f"from pathlib import Path; Path('{remote_job_dir}').mkdir(parents=True, exist_ok=True)",
                        timeout=60.0,
                    )
                    cli.upload(session, local_plan, remote_plan)

                run_cmd = (
                    f"%run {remote_worker} "
                    f"--plan {remote_plan} "
                    f"--reference {remote_ref} "
                    f"--out {remote_out}"
                )
                if args.preview:
                    run_cmd += " --preview"
                if args.force:
                    run_cmd += " --force"

                log(f"[{job_idx}/{len(pending_jobs)}] Running VoxCPM2 for {job.label} on '{session}'...")
                cli.exec_code(session, run_cmd, timeout=args.timeout)

                job_results = results_by_job[job.output_path]
                if args.preview:
                    preview_wav = job.batches_dir / "batch_001.wav"
                    preview_results = job.batches_dir / "worker_results.json"
                    cli.download(session, f"{remote_out}/batch_001.wav", preview_wav)
                    cli.download(session, f"{remote_out}/worker_results.json", preview_results)
                    for row in json.loads(preview_results.read_text(encoding="utf-8")).get("results", []):
                        job_results[int(row["index"])] = row
                    log(f"[{job.label}] Preview saved -> {preview_wav} ({time.time() - t_job:.1f}s)")
                else:
                    local_zip = job.batches_dir / "batches.zip"
                    cli.download(session, f"{remote_out}/batches.zip", local_zip)
                    with ZipFile(local_zip) as archive:
                        archive.extractall(job.batches_dir)
                    results_file = job.batches_dir / "worker_results.json"
                    if results_file.is_file():
                        for row in json.loads(results_file.read_text(encoding="utf-8")).get("results", []):
                            job_results[int(row["index"])] = row
                    log(f"[{job.label}] Downloaded {len(job.batches)} batch(es) in {time.time() - t_job:.1f}s")

                _write_manifest(
                    job,
                    args=args,
                    voice_cfg=voice_cfg,
                    worker_results_by_idx=job_results,
                    compute_usage_summary=None,
                )
                _stitch_job_if_ready(job, args)
                completed_remote_jobs.append(job)
        finally:
            if not args.keep:
                log(f"Stopping Colab session '{session}'...")
                cli.stop(session)
            else:
                log(
                    f"Keeping Colab session '{session}' alive (--keep). "
                    f"Resume with --session {session} --reuse, or stop with --stop-session {session}"
                )

            end_usage = _safe_usage_info(cli)
            start_bal = start_usage.get("balance") if start_usage else None
            end_bal = end_usage.get("balance") if end_usage else None
            end_rate = end_usage.get("usage_rate") if end_usage else None
            if start_bal is not None and end_bal is not None:
                used = round(max(0.0, float(start_bal) - float(end_bal)), 4)
                compute_usage_summary = {
                    "balance_before": float(start_bal),
                    "balance_after": float(end_bal),
                    "used": used,
                }
                if len(pending_jobs) > 1:
                    compute_usage_summary["scope"] = f"batch_run ({len(pending_jobs)} videos)"
                rate_note = f" | current rate: {end_rate:.2f}/hr" if end_rate is not None else ""
                log(
                    f"Compute units used by this run: {used:.2f} "
                    f"(balance: {start_bal:.2f} -> {end_bal:.2f}{rate_note})"
                )
            elif end_bal is not None:
                compute_usage_summary = {
                    "balance_before": None,
                    "balance_after": float(end_bal),
                    "used": None,
                }
                log(f"Colab balance after run: {end_bal:.2f} compute units")

            if compute_usage_summary is not None:
                for job in completed_remote_jobs:
                    _write_manifest(
                        job,
                        args=args,
                        voice_cfg=voice_cfg,
                        worker_results_by_idx=results_by_job[job.output_path],
                        compute_usage_summary=compute_usage_summary,
                    )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
