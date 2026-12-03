"""Generate narrator takes through local VoiceStudio, targeting 15–30 seconds per take."""

import argparse
import io
import json
import os
import re
import sys
import tempfile
import wave
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
PROFILE = 'cd504f1c'
PROFILE_NAME = 'Nathan'
MODEL = 'voxcpm2'
DEFAULT_WPM = 190
MIN_SECONDS, MAX_SECONDS = 15, 30
MAX_TAKE_SECONDS = 33
SENTENCE_END = re.compile(r'''[.!?]+[”’"')]*(?=\s|$)''')
SPEAKER = re.compile(r'^\*\*([^*]+)\*\*\s*·\s*(.*)$')
WORD = re.compile(r"\b[\w]+(?:[’'-][\w]+)*\b")


def narrator_sentences(markdown):
    paragraphs = []
    is_narrator = False
    for line in markdown.splitlines():
        line = line.strip()
        if line.startswith('#') or line == '**Script**':
            is_narrator = False
        elif speaker := SPEAKER.fullmatch(line):
            is_narrator = speaker[1] == 'Narrator'
            if is_narrator:
                paragraphs.append(speaker[2])
        elif line and is_narrator and not line.startswith('['):
            paragraphs.append(line)

    for paragraph in paragraphs:
        start = 0
        for match in SENTENCE_END.finditer(paragraph):
            yield paragraph[start:match.end()].strip()
            start = match.end()
        if tail := paragraph[start:].strip():
            yield tail


def group_sentences(sentences, wpm):
    counts = [len(WORD.findall(sentence)) for sentence in sentences]
    # Score the full partition so a greedy split can't leave a short final take.
    best = {len(sentences): (0, len(sentences))}
    for start in range(len(sentences) - 1, -1, -1):
        words = 0
        for end in range(start + 1, len(sentences) + 1):
            words += counts[end - 1]
            seconds = words * 60 / wpm
            if seconds > MAX_SECONDS:
                break
            if seconds >= MIN_SECONDS and end in best:
                cost = (seconds - 22.5) ** 2 + best[end][0]
                if start not in best or cost < best[start][0]:
                    best[start] = (cost, end)

    if not sentences or 0 not in best:
        raise ValueError('Cannot group all narrator sentences into 15–30 seconds at this WPM.')

    start = 0
    while start < len(sentences):
        end = best[start][1]
        seconds = sum(counts[start:end]) * 60 / wpm
        yield ' '.join(sentences[start:end]), seconds
        start = end


def wav_duration(audio):
    with wave.open(io.BytesIO(audio)) as clip:
        frames = clip.getnframes()
        frame_size = clip.getnchannels() * clip.getsampwidth()
        if len(clip.readframes(frames)) != frames * frame_size:
            raise ValueError('VoiceStudio returned an incomplete WAV.')
        return frames / clip.getframerate()


def synthesize(text):
    body = json.dumps({'input': text, 'model': MODEL, 'voice': PROFILE, 'response_format': 'wav'})
    request = Request('http://127.0.0.1:3900/v1/audio/speech', body.encode('utf-8'),
                      {'Content-Type': 'application/json'})
    try:
        with urlopen(request, timeout=1800) as response:
            if (response.headers.get('X-OmniVoice-Dropped-Text')
                    or response.headers.get('X-OmniVoice-Dropped-Chunks', '0') != '0'):
                raise ValueError('VoiceStudio reported dropped narration.')
            return response.read()
    except HTTPError as error:
        detail = error.read().decode('utf-8', errors='replace')
        raise ValueError(f'VoiceStudio HTTP {error.code}: {detail}') from error


def save_new(path, data):
    # Publish only complete files and never overwrite a prior run's output.
    with tempfile.TemporaryDirectory(dir=path.parent) as staging:
        temporary = Path(staging) / path.name
        temporary.write_bytes(data)
        os.link(temporary, path)


def show_progress(completed, total, status):
    width = 24
    filled = completed * width // total
    bar = '#' * filled + '-' * (width - filled)
    print(f'[{bar}] {completed}/{total} {status}', flush=True)


def narration_folder(script):
    match = re.fullmatch(r'episode-([0-9]+)-script\.md', script.name)
    if not match:
        raise ValueError('Use an episode-NN-script.md filename or specify --out.')
    story = script.parent.name
    episode = int(match[1])
    # Keep the original folder address so existing Episode 1 runs can resume.
    episode_folder = 'epidode-1' if (story, episode) == ('story-1', 1) else f'episode-{episode}'
    return Path('out') / story / episode_folder / 'narration'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--script', type=Path, required=True, help='Episode script Markdown file.')
    parser.add_argument('--out', type=Path, help='Override the narration folder derived from --script.')
    parser.add_argument('--wpm', type=int, default=DEFAULT_WPM, help='Estimated speaking rate (default %(default)s).')
    parser.add_argument('--plan', action='store_true', help='Print groups without generating audio.')
    args = parser.parse_args()
    if args.wpm <= 0:
        parser.error('--wpm must be positive')
    script_path = ROOT / args.script

    sentences = list(narrator_sentences(script_path.read_text(encoding='utf-8')))
    takes = list(group_sentences(sentences, args.wpm))
    plan = f'{PROFILE_NAME} ({PROFILE}) | {MODEL} | {args.wpm} WPM\n' + ''.join(
        f'\n{number:03d} ({seconds:.1f}s estimated)\n{text}\n'
        for number, (text, seconds) in enumerate(takes, 1)
    )
    if args.plan:
        print(plan, end='')
        return

    output_dir = (ROOT / (args.out or narration_folder(script_path))).resolve()
    if (ROOT / 'out').resolve() not in output_dir.parents:
        parser.error('--out must point to a folder inside out/')
    output_dir.mkdir(parents=True, exist_ok=True)
    plan_path = output_dir / 'narration-grouped.txt'
    if not plan_path.exists():
        if any(output_dir.glob('*.wav')):
            raise ValueError(f'Existing WAVs have no matching plan. Move them before generating: {output_dir}')
        save_new(plan_path, plan.encode('utf-8'))
    if plan_path.read_text(encoding='utf-8') != plan:
        raise ValueError(f'Plan changed. Choose a separate --out folder or move the prior output: {output_dir}')

    total = len(takes)
    for number, (text, estimate) in enumerate(takes, 1):
        output = output_dir / f'{number:03d}.wav'
        existing = output.exists()
        if not existing:
            show_progress(number - 1, total, f'Generating {output.name} ({estimate:.1f}s estimated)')
        audio = output.read_bytes() if existing else synthesize(text)
        seconds = wav_duration(audio)
        if not 0 < seconds <= MAX_TAKE_SECONDS:
            reason = ('Move the invalid WAV before rerunning.' if existing else
                      'Rerun to resume, or use a separate --out folder to try a different --wpm.')
            raise ValueError(f'{output.name} measured {seconds:.2f}s. '
                             f'Expected a non-empty take up to {MAX_TAKE_SECONDS}s. {reason}')
        if not existing:
            save_new(output, audio)
        status = 'Reused' if existing else 'Saved'
        show_progress(number, total, f'{status} {output.name} ({seconds:.2f}s)')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, wave.Error, EOFError) as error:
        sys.exit(str(error))
