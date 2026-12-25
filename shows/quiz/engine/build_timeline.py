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


def refine(wav, base, step=0.04):
    """Sharpen Rhubarb shapes with the loudness envelope: silence closes the mouth at once,
    loud syllables open wider, quiet ones stay half-open."""
    import wave, struct, math
    w = wave.open(str(wav)); sr = w.getframerate(); n = w.getnframes(); ch = w.getnchannels()
    raw = w.readframes(n); w.close()
    a = struct.unpack('<%dh' % (n * ch), raw)[::ch]
    hop = int(sr * step); env = []
    for i in range(0, len(a), hop):
        seg = a[i:i + hop]
        env.append(math.sqrt(sum(x * x for x in seg) / max(1, len(seg))) / 32768)
    peak = max(env) or 1
    out, last = [], None
    for k, e in enumerate(env):
        t = k * step; r = e / peak
        shape = 'X'
        for s0, s1, v in base:
            if s0 <= t < s1: shape = v; break
        if r < 0.06: shape = 'X' if r < 0.03 else 'A'
        elif shape in ('X', 'A') and r > 0.25: shape = 'B'
        elif shape == 'B' and r > 0.7: shape = 'C'
        elif shape == 'C' and r > 0.85: shape = 'D'
        if shape != last:
            out.append({'t': round(t, 3), 'v': shape}); last = shape
    out.append({'t': round(len(env) * step, 3), 'v': 'X'})
    return out


def cues_for(ep_dir, line):
    wav = ep_dir / 'audio' / f'{line}.wav'
    rj = ep_dir / 'audio' / f'{line}.rhubarb.json'
    if wav.exists():
        if not rj.exists():
            import os
            rb = os.environ.get('RHUBARB', 'rhubarb')
            try:
                subprocess.run([rb, '-q', '-f', 'json', '--recognizer', 'phonetic', '-o', str(rj), str(wav)], check=True)
            except (FileNotFoundError, subprocess.CalledProcessError):
                pass
        base = []
        if rj.exists():
            data = json.loads(rj.read_text())
            base = [(c['start'], c['end'], MAP.get(c['value'], 'B')) for c in data['mouthCues']]
        cues = refine(wav, base)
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
    short = variant.startswith('short')
    timer = E['short']['timer'] if short else E['timer']
    items = [(E['short']['question'], E['questions'][E['short']['question']])] if short else list(enumerate(E['questions']))
    if short:
        T = 1.25  # hook card holds the first second (law: hook in the first second)
    for i, q in items:
        if short and E['short'].get('qa'):
            q = dict(q, qa=E['short']['qa'])
        qd, qc, ok1 = cues_for(ep_dir, q['qa'])
        rd, rc, ok2 = cues_for(ep_dir, q['ra'])
        real = real and ok1 and ok2
        read0, read1 = T, T + qd
        tim0 = read1 + 0.05
        tim1 = tim0 + timer
        rev0 = tim1
        rva = rev0 + 0.35
        rev1 = rva + rd + 0.3
        segs.append({'type': 'question', 'qi': i, 'start': read0, 'read_end': read1, 'timer_start': tim0,
                     'timer_end': tim1, 'reveal_start': rev0, 'end': rev1})
        speech.append({'speaker': q['speaker'], 'line': q['qa'], 'start': read0, 'end': read1,
                       'cues': [{'t': read0 + c['t'], 'v': c['v']} for c in qc]})
        speech.append({'speaker': q['speaker'], 'line': q['ra'], 'start': rva, 'end': rva + rd,
                       'cues': [{'t': rva + c['t'], 'v': c['v']} for c in rc]})
        T = rev1
    if short:
        b = E['short']['bridge_secs']
        segs.append({'type': 'bridge', 'start': T, 'end': T + b})
        o = None
    else:
        o = E['outro']
    if o:
        _outro(E, ep_dir, variant, T, segs, speech)
        real = real and segs[-1].pop('_real')
    total = segs[-1]['end']
    out = {'episode': ep, 'variant': variant, 'fps': E['fps'], 'duration': round(total, 3), 'real_audio': real,
           'timer': timer, 'short': short, 'segments': segs, 'speech': speech}
    (ep_dir / f'timeline-{variant}.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f'{ep} {variant}: {total:.2f}s, real_audio={real}')


def _outro(E, ep_dir, variant, T, segs, speech):
    o = E['outro']
    line = o['audio'][variant]
    od, oc, ok3 = cues_for(ep_dir, line)
    segs.append({'type': 'outro', 'start': T, 'audio_start': T + 0.3, 'end': T + 0.3 + od + 2.4, '_real': ok3})
    speech.append({'speaker': o['speaker'], 'line': line, 'start': T + 0.3, 'end': T + 0.3 + od,
                   'cues': [{'t': T + 0.3 + c['t'], 'v': c['v']} for c in oc]})

if __name__ == '__main__':
    main()
