"""Mix voices + music/SFX for the horizontal weekly quiz.
python3 mix_weekly.py w01 yt   ->  w01/final-<variant>.mp4
Sound law (Mohammad, 7 Dec): music/SFX only when needed, always under the voice.
Trap entry: the music bed stops for 0.5 s (spec §8).
"""
import json, subprocess, sys, pathlib
HERE = pathlib.Path(__file__).parent
LIB = HERE.parent.parent / '90s' / 'audio'
SFX = HERE / 'sfx'
ep, variant = sys.argv[1], sys.argv[2]
d = HERE / ep
TL = json.loads((d / f'timeline-{variant}.json').read_text())
E = json.loads((d / 'episode.json').read_text())
inputs, filters, labels = [], [], []


def add(path, at, vol, trim=None, fade_in=None, fade_out=None, loop=False):
    i = len(inputs) // 2 + 1 if not loop else None
    if loop:
        inputs.extend(['-stream_loop', '-1', '-i', str(path)])
    else:
        inputs.extend(['-i', str(path)])
    i = sum(1 for x in inputs if x == '-i')
    chain = f'[{i}:a]aresample=44100,aformat=channel_layouts=stereo'
    if trim:
        chain += f',atrim=0:{trim:.3f},asetpts=PTS-STARTPTS'
    if fade_in:
        chain += f',afade=t=in:st=0:d={fade_in}'
    if fade_out:
        chain += f',afade=t=out:st={max(0, fade_out[0]):.3f}:d={fade_out[1]}'
    chain += f',volume={vol},adelay={int(at * 1000)}|{int(at * 1000)}[s{i}]'
    filters.append(chain)
    labels.append(f'[s{i}]')


for s in TL['speech']:
    add(d / 'audio' / f"{s['line']}.wav", s['start'], 1.0)

segs = TL['segments']
trap_in = next(s for s in segs if s['type'] == 'trap_in')
chal = next(s for s in segs if s['type'] == 'challenge')
outro = segs[-1]
BED = LIB / 'music' / '90S_08_Quiz_Battle_Bed.mp3'
# low bed under the whole first half, cut 0.5 s at the trap, suspense under the trap, bed again until the challenge
add(BED, 0.0, 0.07, trim=trap_in['start'], fade_in=1.0, fade_out=(trap_in['start'] - 0.15, 0.12), loop=True)
add(LIB / 'sfx' / 'Buzzer.mp3', trap_in['start'] + 0.5, 0.35)
add(LIB / 'sfx' / 'Impact.mp3', trap_in['start'] + 0.5, 0.5)
trap = next(s for s in segs if s['type'] == 'trap')
add(LIB / 'music' / '90S_03_Suspense.mp3', trap_in['start'] + 0.5, 0.09, trim=trap['end'] - trap_in['start'] - 0.5,
    fade_out=(trap['end'] - trap_in['start'] - 1.7, 1.2), loop=True)
b2 = trap['end']
add(BED, b2, 0.07, trim=chal['start'] - b2, fade_in=1.0, fade_out=(chal['start'] - b2 - 1.0, 0.9), loop=True)
add(LIB / 'music' / '90S_11_Final_Showdown.mp3', chal['start'], 0.08, trim=chal['timer_start'] - chal['start'] + 0.2,
    fade_out=(chal['timer_start'] - chal['start'] - 0.6, 0.7))
# opening hit
add(LIB / 'sfx' / 'Impact.mp3', 0.0, 0.55)
add(SFX / 'subboom.wav', 0.0, 0.6)
for seg in segs:
    if seg['type'] not in ('q', 'trap', 'challenge'):
        continue
    TM = TL['challenge_timer'] if seg['type'] == 'challenge' else TL['timer']
    add(LIB / 'sfx' / 'Whoosh.mp3', seg['start'], 0.4)
    add(LIB / 'music' / '90S_04_Countdown.mp3', seg['timer_start'], 0.13, trim=TM, fade_out=(TM - 2.2, 2.0), loop=TM > 10)
    for k in range(TM):
        at = seg['timer_start'] + k
        if k >= TM - 3:
            add(SFX / 'tock.wav', at, 0.75 + 0.05 * (k - TM + 3))
        else:
            add(SFX / 'tick.wav', at, 0.3)
    add(SFX / 'riser.wav', seg['timer_end'] - 1.12, 0.2, trim=1.0)
    add(LIB / 'sfx' / 'Impact.mp3', seg['reveal_start'], 0.35)
    add(LIB / 'sfx' / 'Success_Chime.mp3', seg['reveal_start'], 0.5)
# outro theme under the end screen
dur = outro['end'] - outro['start']
add(LIB / 'music' / '90S_01_Main_Signature_Theme_from10s.mp3', outro['start'], 0.16, trim=dur, fade_out=(dur - 3.0, 2.8))
n = len(labels)
fc = ';'.join(filters) + f';{"".join(labels)}amix=inputs={n}:normalize=0:dropout_transition=0,loudnorm=I=-14:TP=-1.0:LRA=11[aout]'
out = d / f'final-{variant}.mp4'
(d / 'mix.fc').write_text(fc)
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(d / f'video-{variant}.mp4'), *inputs, '-filter_complex_script', str(d / 'mix.fc'),
       '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-t', f"{TL['duration']:.3f}", str(out)]
subprocess.run(cmd, check=True)
print('wrote', out)
