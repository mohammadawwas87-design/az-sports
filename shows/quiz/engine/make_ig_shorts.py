"""Vertical Instagram cuts of the approved weekly episode, one per question.
python3 make_ig_shorts.py w02  ->  w02/ig/ig-01.mp4 ...
Each cut keeps the full question, timer and reveal (no trim of question or answer):
the approved 16:9 frame sits whole in a 1080x1920 canvas over a blurred copy of itself.
Overlay text has no question to the audience (Instagram < 100 followers: team-rules).
"""
import json, subprocess, sys, pathlib, asyncio
from playwright.async_api import async_playwright
HERE = pathlib.Path(__file__).parent
ep = sys.argv[1]; d = HERE / ep; out = d / 'ig'; out.mkdir(exist_ok=True)
E = json.loads((d / 'episode.json').read_text()); TL = json.loads((d / 'timeline-yt.json').read_text())
segs = TL['segments']; items = E['items']
cuts, qi = [], 0
for k, s in enumerate(segs):
    if s['type'] in ('q', 'trap', 'challenge'):
        it = items[qi]; qi += 1
        start = segs[k-1]['start'] if s['type'] == 'trap' and segs[k-1]['type'] == 'trap_in' else s['start']
        label = {'q': f"السؤال {it.get('n', qi)} من 8 · {it.get('level','')}", 'trap': 'سؤال الفخ', 'challenge': 'التحدي النهائي · بلا خيارات'}[s['type']]
        cuts.append((len(cuts)+1, start, s['end'], label))
HTML = """<html><head><style>
@font-face{font-family:T;font-weight:800;src:url(data:font/woff2;base64,%s)}
@font-face{font-family:T;font-weight:500;src:url(data:font/woff2;base64,%s)}
body{margin:0;width:1080px;height:1920px;background:transparent;font-family:T,"DejaVu Sans",sans-serif;direction:rtl;color:#fff}
.top{position:absolute;top:300px;left:0;right:0;text-align:center}
.brand{font-weight:800;font-size:62px;text-shadow:0 4px 24px rgba(0,0,0,.8)}
.lab{display:inline-block;margin-top:22px;font-weight:800;font-size:44px;padding:10px 34px;border-radius:40px;background:#6E3BFF;box-shadow:0 0 30px rgba(110,59,255,.7)}
.bot{position:absolute;top:1340px;left:60px;right:60px;text-align:center;font-weight:500;font-size:44px;line-height:1.5;text-shadow:0 4px 20px rgba(0,0,0,.9)}
.bot b{font-weight:800;color:#FFD23F}
</style></head><body><div class=top><div class=brand>اختبار الكرة الأسبوعي · الحلقة 2</div><div class=lab>%s</div></div>
<div class=bot>الحلقة كاملة على يوتيوب: <b>8 أسئلة + فخ + تحدٍّ</b><br>تابع AZ SPORT · كل أسبوع اختبار جديد</div></body></html>"""
import base64
F800=base64.b64encode((HERE/'fonts/tajawal-arabic-800-normal.woff2').read_bytes()).decode()
F500=base64.b64encode((HERE/'fonts/tajawal-arabic-500-normal.woff2').read_bytes()).decode()
async def overlays():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1080,'height':1920})
        for n, a, z, label in cuts:
            await pg.set_content(HTML % (F800, F500, label)); await pg.evaluate("document.fonts.ready"); await pg.wait_for_timeout(200)
            await pg.screenshot(path=str(out / f'ov-{n:02d}.png'), omit_background=True)
        await b.close()
asyncio.run(overlays())
src = d / 'final-yt.mp4'
for n, a, z, label in cuts:
    dur = z - a
    fc = ("[0:v]split[a][b];[a]scale=-2:1920,crop=1080:1920,boxblur=30:2,eq=brightness=-0.25[bg];"
          "[b]scale=1080:-2[fg];[bg][fg]overlay=0:(H-h)/2[v1];[v1][1:v]overlay=0:0,format=yuv420p[v]")
    af = f"afade=t=in:d=0.25,afade=t=out:st={dur-0.4:.2f}:d=0.4"
    subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',f'{a:.3f}','-t',f'{dur:.3f}','-i',str(src),'-i',str(out/f'ov-{n:02d}.png'),
                    '-filter_complex',fc,'-map','[v]','-map','0:a','-af',af,'-c:v','libx264','-preset','veryfast','-crf','20',
                    '-r','30','-c:a','aac','-b:a','160k','-movflags','+faststart',str(out/f'ig-{n:02d}.mp4')], check=True)
    print(n, f'{a:.2f}-{z:.2f}', f'{dur:.1f}s', label)
