"""Mix voices + show music/SFX onto the rendered video.
python3 mix.py ep01 yt  ->  ep01/final-<variant>.mp4
Sound law (Mohammad, 7 Dec): music/SFX only when needed, always under the voice.
"""
import json, subprocess, sys, pathlib
HERE = pathlib.Path(__file__).parent
LIB = HERE.parent.parent / '90s' / 'audio'
ep, variant = sys.argv[1], sys.argv[2]
d = HERE / ep
TL = json.loads((d / f'timeline-{variant}.json').read_text())
E = json.loads((d / 'episode.json').read_text())
inputs, filters, labels = [], [], []


def add(path, at, vol, trim=None, fade_out=None):
    i = len(inputs) // 2 + 1  # input 0 is the video
    inputs.extend(['-i', str(path)])
    chain = f'[{i}:a]aresample=44100,aformat=channel_layouts=stereo'
    if trim:
        chain += f',atrim=0:{trim},asetpts=PTS-STARTPTS'
    if fade_out:
        chain += f',afade=t=out:st={max(0, fade_out[0])}:d={fade_out[1]}'
    chain += f',volume={vol},adelay={int(at * 1000)}|{int(at * 1000)}[s{i}]'
    filters.append(chain)
    labels.append(f'[s{i}]')


for s in TL['speech']:
    add(d / 'audio' / f"{s['line']}.wav", s['start'], 1.0)
SFX = HERE / 'sfx'
add(LIB / 'sfx' / 'Impact.mp3', 0.0, 0.55)
add(SFX / 'subboom.wav', 0.0, 0.7)
for seg in TL['segments']:
    if seg['type'] == 'question':
        q = E['questions'][seg['qi']]
        TM = TL.get('timer', 10)
        if seg['qi'] > 0 and not TL.get('short'):
            add(LIB / 'sfx' / 'Whoosh.mp3', seg['start'], 0.45)
        if q.get('hard'):
            add(SFX / 'whistle.wav', seg['start'] - 0.35, 0.4)
            add(LIB / 'music' / '90S_09_Mystery_Reveal.mp3', seg['start'], 0.16, trim=seg['read_end'] - seg['start'] + 0.2,
                fade_out=(seg['read_end'] - seg['start'] - 0.3, 0.5))
        add(LIB / 'music' / '90S_04_Countdown.mp3', seg['timer_start'], 0.14, trim=TM, fade_out=(TM - 2.2, 2.0))
        # clock hand: a tick every second, a heavier tock for the last 4 (Mohammad's note)
        for k in range(TM):
            at = seg['timer_start'] + k
            if k >= TM - 4:
                add(SFX / 'tock.wav', at, 0.75 + 0.05 * (k - TM + 4))
            else:
                add(SFX / 'tick.wav', at, 0.32)
        add(SFX / 'riser.wav', seg['timer_end'] - 1.12, 0.2, trim=1.0)
        add(LIB / 'sfx' / 'Impact.mp3', seg['reveal_start'], 0.35)
        add(LIB / 'sfx' / 'Success_Chime.mp3', seg['reveal_start'], 0.55)
    elif seg['type'] == 'bridge':
        add(LIB / 'sfx' / 'Whoosh.mp3', seg['start'], 0.45)
        dur = seg['end'] - seg['start']
        add(LIB / 'music' / '90S_01_Main_Signature_Theme_from10s.mp3', seg['start'], 0.22, trim=dur, fade_out=(dur - 1.2, 1.1))
    else:
        voice_end = seg['audio_start'] + 4.2
        dur = seg['end'] - voice_end
        add(LIB / 'music' / '90S_01_Main_Signature_Theme_from10s.mp3', voice_end - 0.3, 0.22, trim=dur + 0.3,
            fade_out=(dur - 2.6, 2.5))
n = len(labels)
fc = ';'.join(filters) + f';{"".join(labels)}amix=inputs={n}:normalize=0:dropout_transition=0,loudnorm=I=-14:TP=-1.0:LRA=11[aout]'
out = d / f'final-{variant}.mp4'
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(d / f'video-{variant}.mp4'), *inputs, '-filter_complex', fc,
       '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', str(out)]
subprocess.run(cmd, check=True)
print('wrote', out)
