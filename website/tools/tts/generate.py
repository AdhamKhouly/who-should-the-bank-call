"""Generate the presentation narration locally with Kokoro (Apache-2.0, runs offline, no API).

Narration for the ORIGINAL PowerPoint slides (one mp3 per slide).
Reads  tools/deck/narration.source.json and tools/deck/states.json (slide images per build state)
Writes public/deck/audio/sNN.mp3, tools/deck/narration.manifest.json and public/deck/manifest.js
       (script, audio file, MEASURED duration, per-sentence cue times, transition).

Each sentence is synthesised separately and joined with fixed pauses, so caption cue times
are exact rather than estimated. Durations are measured from the encoded mp3 with ffprobe.

Run from the repo root:  tools/tts/.venv/bin/python tools/tts/generate.py [slide-id ...]
"""
import json, subprocess, sys, pathlib
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'tools/deck/narration.source.json'
MANIFEST = ROOT / 'tools/deck/narration.manifest.json'
AUDIO = ROOT / 'public/deck/audio'
WORK = HERE / 'work'
LEAD, GAP, TAIL = 0.30, 0.45, 0.70
MAIN = 17   # slides 1-17 are the talk; slide 18 is the deck's own backup slide
STATES = json.loads((ROOT / 'tools/deck/states.json').read_text())   # seconds of silence: before, between sentences, after

def trim(x, sr, thresh=0.004, pad=0.03):
    idx = np.where(np.abs(x) > thresh)[0]
    if len(idx) == 0: return x
    a = max(0, idx[0] - int(pad * sr)); b = min(len(x), idx[-1] + int(pad * sr))
    return x[a:b]

def main():
    src = json.loads(SRC.read_text())
    only = set(sys.argv[1:])
    AUDIO.mkdir(parents=True, exist_ok=True); WORK.mkdir(exist_ok=True)
    old = {s['id']: s for s in json.loads(MANIFEST.read_text())['slides']} if MANIFEST.exists() else {}
    tts = Kokoro(str(HERE / 'models/kokoro-v1.0.onnx'), str(HERE / 'models/voices-v1.0.bin'))
    out = []
    for slide in src['slides']:
        sid = f"s{slide['n']:02d}"
        if only and sid not in only and sid in old:
            out.append(old[sid]); continue
        sr, parts, cues, t = 24000, [np.zeros(int(LEAD * 24000), dtype=np.float32)], [], LEAD
        for i, s in enumerate(slide['sentences']):
            samples, sr = tts.create(s.get('say', s['text']), voice=src['voice'], speed=src['speed'], lang='en-us')
            samples = trim(np.asarray(samples, dtype=np.float32), sr)
            dur = len(samples) / sr
            cues.append({'start': round(t, 3), 'end': round(t + dur, 3), 'step': s.get('step', 0), 'text': s['text']})
            parts.append(samples); t += dur
            last = i == len(slide['sentences']) - 1
            pause = TAIL if last else GAP
            parts.append(np.zeros(int(pause * sr), dtype=np.float32)); t += pause
        wav = WORK / f'{sid}.wav'; mp3 = AUDIO / f'{sid}.mp3'
        audio = np.concatenate(parts)
        audio = audio / max(1e-6, np.abs(audio).max()) * 0.92
        sf.write(wav, audio, sr)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-ac', '1', '-ar', '44100',
                        '-codec:a', 'libmp3lame', '-b:a', '96k', str(mp3)], check=True)
        measured = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(mp3)],
                                        capture_output=True, text=True, check=True).stdout.strip())
        out.append({'id': sid, 'n': slide['n'], 'title': slide['title'], 'appendix': slide['n'] > MAIN, 'audio': f'audio/{sid}.mp3', 'images': STATES[str(slide['n'])],
                    'duration': round(measured, 3), 'transition': src['transitionSeconds'],
                    'script': ' '.join(s['text'] for s in slide['sentences']),
                    'words': sum(len(s['text'].split()) for s in slide['sentences']), 'cues': cues})
        print(f'{sid:14} {measured:6.2f}s  {mp3.stat().st_size / 1024:6.0f} KB')
    main_slides = [s for s in out if not s['appendix']]
    narration = sum(s['duration'] for s in main_slides)
    transitions = sum(s['transition'] for s in main_slides[:-1])
    manifest = {'voice': f"Kokoro v1.0 ({src['voice']}), generated locally", 'speed': src['speed'],
                'totals': {'slides': len(out), 'mainSlides': len(main_slides), 'narrationSeconds': round(narration, 2), 'allSlidesSeconds': round(sum(s['duration'] for s in out) + src['transitionSeconds'] * (len(out) - 1), 2),
                           'transitionSeconds': round(transitions, 2), 'totalSeconds': round(narration + transitions, 2)},
                'slides': out}
    MANIFEST.write_text(json.dumps(manifest, indent=1))
    (ROOT / 'public/deck/manifest.js').write_text('window.DECK = ' + json.dumps(manifest, separators=(',', ':')) + ';\n')
    tot = narration + transitions
    print(f'\nMain slides: {len(main_slides)}  narration {narration:.1f}s + transitions {transitions:.1f}s = {tot:.1f}s ({int(tot // 60)}:{tot % 60:04.1f})')
    if tot > 570: print('WARNING: over the 9:30 target')

if __name__ == '__main__':
    main()
