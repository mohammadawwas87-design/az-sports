import asyncio, json, subprocess, sys, tempfile, shutil, os
from playwright.async_api import async_playwright
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
SFX = str(HERE / 'sfx') + '/'
MUSIC = str(HERE / 'bed.mp3')

async def shoot(seg, out, stills=None):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
        pg = await b.new_page(viewport={'width': 1080, 'height': 1920})
        await pg.goto((HERE / os.environ.get('SEG_HTML','seg.html')).as_uri()); await pg.wait_for_timeout(500)
        T = await pg.evaluate('s=>build(s)', seg)
        await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(600)
        if stills:
            for t in stills:
                await pg.evaluate(f'seek({t})'); await pg.screenshot(path=f'/tmp/tk_{t}.jpg', type='jpeg', quality=85)
            await b.close(); return T
        tmp = tempfile.mkdtemp(); n = int(T['dur'] * 30)
        for i in range(n):
            await pg.evaluate(f'seek({i/30})'); await pg.screenshot(path=f'{tmp}/{i:05d}.jpg', type='jpeg', quality=92)
        await b.close()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', f'{tmp}/%05d.jpg', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', out + '.v.mp4'], check=True)
        shutil.rmtree(tmp); return T

def audio(T, voice, out, hero=False):
    ev = [(0.0, 'riser_2.mp3', 0.35), (0.22 if hero else 0.45, 'fx_trailer_boom_2.mp3', 0.55), (T['hdr'], 'ui_glass_swoosh_1.mp3', 1.6), (T['hdr'] + 0.35, 'ui_text_hit_2.mp3', 0.35)]
    for P, pages in zip(T['p'], T['pages']):
        for i in range(len(pages)): ev.append((P['t0'] + i * 0.14, f'whoosh_{1 + i % 4}.mp3', 0.16))
        for i in range(len(pages)): ev.append((P['hold'] + i * 0.07, 'whoosh_2.mp3', 0.07))
    ev += [(T['out'], 'audio_logo_2.mp3', 0.6), (T['out'] + 0.4, 'ui_gold_shimmer_2.mp3', 1.4)]
    ins = ['-i', MUSIC, '-i', voice]; fl = []
    for k, (t, f, g) in enumerate(ev):
        ins += ['-i', SFX + f]; fl.append(f'[{k+2}]adelay={int(t*1000)}:all=1,volume={g}[e{k}]')
    d = T['dur']
    fl.append(f'[0]atrim=0:{d},afade=t=in:d=1.2,afade=t=out:st={d-1.8}:d=1.8,volume=0.32[m]')
    vt = T['hdr'] + 0.3
    fl.append(f'[1]adelay={int(vt*1000)}:all=1,volume=1.35[v]')
    # duck music under the voice
    fl.append(f"[m]volume='if(between(t,{vt-0.1},{vt+2.6}),0.45,1)':eval=frame[md]")
    fl.append('[md][v]' + ''.join(f'[e{k}]' for k in range(len(ev))) + f'amix=inputs={len(ev)+2}:normalize=0,atrim=0:{d},loudnorm=I=-14:TP=-1.5,aformat=sample_rates=48000:channel_layouts=stereo[a]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fl), '-map', '[a]', out + '.a.wav'], check=True)

async def main():
    seg = json.load(open(sys.argv[1])); out = sys.argv[2]
    if len(sys.argv) > 3: await shoot(seg, out, [float(x) for x in sys.argv[3].split(',')]); return
    T = await shoot(seg, out)
    audio(T, seg['voice'], out, bool(seg.get('hero')))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out + '.v.mp4', '-i', out + '.a.wav', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)
    os.remove(out + '.v.mp4'); os.remove(out + '.a.wav')
asyncio.run(main())
