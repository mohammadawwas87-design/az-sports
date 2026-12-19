"""Build the frame timeline for a quiz episode.

python3 build_timeline.py ep01 [--variant yt|ig]
Reads ep01/episode.json and ep01/audio/<line>.wav (+ .rhubarb.json if present).
Missing audio -> placeholder durations and synthetic mouth cues (for layout tests).
Writes ep01/timeline-<variant>.json
"""
import json, subprocess, sys, pathlib, math

HERE = pathlib.Path(__file__).parent
RHUBARB = None  # set via env RHUBARB or found on PATH
MAP = {'A': 'A', 'B': 'B', 'C': 'C', 'D': 'D', 'E': 'E', 'F': 'F', 'G': 'B', 'H': 'C', 'X': 'X'}
PLACEHOLDER = {'q': 3.8, 'r': 2.6, 'o': 3.4}


def dur(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)],
                         capture_output=True, text=True).stdout.strip()
    return float(out)


def cues_for(ep_dir, line):
    wav = ep_dir / 'audio' / f'{line}.wav'
    rj = ep_dir / 'audio' / f'{line}.rhubarb.json'
    if wav.exists():
        if not rj.exists():
            import os
            rb = os.environ.get('RHUBARB', 'rhubarb')
            subprocess.run([rb, '-q', '-f', 'json', '--recognizer', 'phonetic', '-o', str(rj), str(wav)], check=True)
        data = json.loads(rj.read_text())
        cues = [{'t': c['start'], 'v': MAP.get(c['value'], 'B')} for c in data['mouthCues']]
        return dur(wav), cues, True
    d = PLACEHOLDER[line[0]]
    seq = 'BCDBEACBDFBC'
    cues = [{'t': round(i * 0.11, 3), 'v': seq[i % len(seq)]} for i in range(int(d / 0.11))] + [{'t': d, 'v': 'X'}]
    return d, cues, False


def main():
    ep = sys.argv[1]
    variant = sys.argv[sys.argv.index('--variant') + 1] if '--variant' in sys.argv else 'yt'
    ep_dir = HERE / ep
    E = json.loads((ep_dir / 'episode.json').read_text())
    T, segs, speech, real = 0.0, [], [], True
    for i, q in enumerate(E['questions']):
        qd, qc, ok1 = cues_for(ep_dir, q['qa'])
        rd, rc, ok2 = cues_for(ep_dir, q['ra'])
        real = real and ok1 and ok2
        read0, read1 = T, T + qd
        tim0 = read1 + 0.15
        tim1 = tim0 + E['timer']
        rev0 = tim1
        rva = rev0 + 0.35
        rev1 = rva + rd + 0.7
        segs.append({'type': 'question', 'qi': i, 'start': read0, 'read_end': read1, 'timer_start': tim0,
                     'timer_end': tim1, 'reveal_start': rev0, 'end': rev1})
        speech.append({'speaker': q['speaker'], 'line': q['qa'], 'start': read0, 'end': read1,
                       'cues': [{'t': read0 + c['t'], 'v': c['v']} for c in qc]})
        speech.append({'speaker': q['speaker'], 'line': q['ra'], 'start': rva, 'end': rva + rd,
                       'cues': [{'t': rva + c['t'], 'v': c['v']} for c in rc]})
        T = rev1
    o = E['outro']
    line = o['audio'][variant]
    od, oc, ok3 = cues_for(ep_dir, line)
    real = real and ok3
    segs.append({'type': 'outro', 'start': T, 'audio_start': T + 0.3, 'end': T + 0.3 + od + 1.2})
    speech.append({'speaker': o['speaker'], 'line': line, 'start': T + 0.3, 'end': T + 0.3 + od,
                   'cues': [{'t': T + 0.3 + c['t'], 'v': c['v']} for c in oc]})
    total = segs[-1]['end']
    out = {'episode': ep, 'variant': variant, 'fps': E['fps'], 'duration': round(total, 3), 'real_audio': real,
           'segments': segs, 'speech': speech}
    (ep_dir / f'timeline-{variant}.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f'{ep} {variant}: {total:.2f}s, real_audio={real}')


if __name__ == '__main__':
    main()
