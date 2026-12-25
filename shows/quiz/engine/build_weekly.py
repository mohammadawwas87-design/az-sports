"""Timeline for the horizontal weekly quiz (1920x1080).

python3 build_weekly.py w01 [--variant yt|fb]
Reads w01/episode.json and w01/audio/<line>.wav. Writes w01/timeline-<variant>.json.
Segments: opening -> q1..q5 -> trap_in -> trap -> q6..q8 -> challenge -> outro (exactly 20 s, end screen).
"""
import json, sys, pathlib
from build_timeline import cues_for

HERE = pathlib.Path(__file__).parent
GAP = 0.6  # transition between questions (spec: 0.5-0.7 s)


def main():
    ep = sys.argv[1]
    variant = sys.argv[sys.argv.index('--variant') + 1] if '--variant' in sys.argv else 'yt'
    d = HERE / ep
    E = json.loads((d / 'episode.json').read_text())
    segs, speech = [], []

    def say(spk, line, at):
        du, cues, ok = cues_for(d, line)
        if not ok:
            raise SystemExit(f'missing audio {line}')
        speech.append({'speaker': spk, 'line': line, 'start': round(at, 3), 'end': round(at + du, 3),
                       'cues': [{'t': round(at + c['t'], 3), 'v': c['v']} for c in cues]})
        return du

    T = 0.0
    o = E['opening']
    du = say(o['speaker'], o['audio'], 0.25)
    T = 0.25 + du + 0.15
    segs.append({'type': 'opening', 'start': 0.0, 'end': T})
    for idx, it in enumerate(E['items']):
        if it['type'] == 'trap':
            ti = E['trap_in']
            s0 = T
            du = say(ti['speaker'], ti['audio'], s0 + 0.55)  # 0.5 s music stop first
            T = s0 + 0.55 + du + 0.2
            segs.append({'type': 'trap_in', 'start': s0, 'end': T})
        timer = E['challenge_timer'] if it['type'] == 'challenge' else E['timer']
        read0 = T + 0.35
        qd = say(it['speaker'], it['qa'], read0)
        read1 = read0 + qd
        tim0 = read1 + 0.1
        tim1 = tim0 + timer
        rva = tim1 + 0.45
        rd = say(it['speaker'], it['ra'], rva)
        hold = 1.2 if (it.get('score') or it['type'] == 'challenge') else 0.5
        end = rva + rd + hold
        segs.append({'type': it['type'], 'ii': idx, 'start': T, 'read_start': read0, 'read_end': read1,
                     'timer_start': tim0, 'timer_end': tim1, 'reveal_start': tim1, 'end': end + (0 if it['type'] == 'challenge' else GAP)})
        T = segs[-1]['end']
    ou = E['outro']
    s0 = T
    say(ou['speaker'], ou['audio'][variant], s0 + 0.6)
    segs.append({'type': 'outro', 'start': s0, 'end': s0 + ou['secs']})
    total = segs[-1]['end']
    out = {'episode': ep, 'variant': variant, 'fps': E['fps'], 'w': 1920, 'h': 1080, 'duration': round(total, 3),
           'timer': E['timer'], 'challenge_timer': E['challenge_timer'], 'segments': segs, 'speech': speech}
    (d / f'timeline-{variant}.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f'{ep} {variant}: {total:.2f}s ({int(total // 60)}:{total % 60:04.1f})')
    for s in segs:
        nm = s['type'] + (f" {E['items'][s['ii']].get('n', '')}" if 'ii' in s else '')
        print(f"  {int(s['start'] // 60)}:{s['start'] % 60:05.2f} {nm}")


if __name__ == '__main__':
    main()
