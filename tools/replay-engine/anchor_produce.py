#!/usr/bin/env python3
"""AZ SPORT — 3D anchor production tool.

Usage:
  python3 anchor_produce.py <plan.json> <out_dir>

plan.json:
{
  "segments": [
    {"id": "01", "voice": "path/01.mp3", "text": "نص المقطع ...", "shot": "close|medium|auto",
     "cues": [[0.3, "serious", 2.0], ...]          # optional; otherwise derived from text + voice
    }, ...
  ],
  "fps": 30
}
Produces <out_dir>/seg_<id>.mp4 for each segment plus <out_dir>/anchor_all.mp4.
Expression library (PRE) and anchor behaviour match the approved trial v9.
"""
import asyncio, json, os, sys, random, math, subprocess, re
import numpy as np
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
PLATE = os.path.join(ROOT, '..', 'studio1920.png')
DESK = os.path.join(ROOT, 'library/anchor/studio/desk_fg.png')
W, H = 1920, 1080

# ---------------- expression library ----------------
PRE = {'emph': {'uBrow': 0.75, 'nod': 5}, 'smile': {'uSmile': 0.55, 'uSquint': 0.45}, 'serious': {'uFurrow': 0.7, 'nod': 2},
       'curious': {'uBrowL': 0.85, 'tilt': 5}, 'surprise': {'uBrow': 0.95, 'uBlink': -0.12}, 'nod': {'nod': 7, 'uSmile': 0.25},
       'warm': {'uSmile': 0.35, 'uSquint': 0.25, 'tilt': -3}}
SHOTS = {'close': (2.05, 2.35, 957, 495), 'medium': (1.22, 1.32, 960, 540), 'mclose': (1.6, 1.75, 960, 520)}

def ease(x): return x * x * (3 - 2 * x)

def mouth_env(path, fps):
    """voice -> per-frame mouth opening 0..1 (RMS with attack/release)."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    hop = 16000 // fps; n = len(a) // hop
    rms = np.array([np.sqrt(np.mean(a[i * hop:(i + 1) * hop] ** 2)) for i in range(n)])
    if rms.max() > 0: rms = rms / np.percentile(rms, 95)
    o = np.clip((rms - 0.08) / 0.8, 0, 1); out = []; v = 0
    for x in o: v += (x - v) * (0.6 if x > v else 0.35); out.append(float(v))
    return out, len(a) / 16000

def auto_cues(text, dur, sid, idx):
    """derive expressions from the script text when no explicit cues are given."""
    cues = []; L = max(len(text), 1)
    plain = re.sub(r'[\u064B-\u0652\u0670]', '', text)   # strip harakat before matching
    drama = re.search(r'(لكن|لم يتوقع|صدم|مفاجأ|لا أحد|أحد|خسر|سقط|انهار|ذهول|تاريخ)', plain)
    if re.search(r'(أهلا|اهلا|مرحب|مساء|صباح|أهلاً)', plain): cues.append([0.1, 'smile', 2.0])
    else: cues.append([0.2, 'serious', 1.8])
    for m in re.finditer(r'(لكن|لم يتوقع|صدم|مفاجأ|ذهول)', plain): cues.append([max(0.3, dur * m.start() / max(len(plain),1) - 0.3), 'surprise' if 'توقع' in m.group() or 'ذهول' in m.group() else 'emph', 1.3])
    for m in re.finditer(r'[؟?]', plain): cues.append([max(0.3, dur * m.start() / L - 0.6), 'curious', 1.6])
    for m in re.finditer(r'[!]|\d+', plain): cues.append([max(0.3, dur * m.start() / L - 0.3), 'emph', 1.1])
    t = 3.0
    while t < dur - 1.5:   # gentle variety every ~3s if nothing else there
        if all(abs(c[0] - t) > 1.8 for c in cues): cues.append([t, random.choice(['nod', 'emph', 'nod'] if drama else ['nod', 'warm', 'emph']), 1.0])
        t += 3.2
    cues.sort(); return cues

def env(t, t0, d, a=0.25, r=0.45):
    if t < t0 or t > t0 + d + r: return 0
    if t < t0 + a: return ease((t - t0) / a)
    if t < t0 + d: return 1
    return 1 - ease((t - t0 - d) / r)

def face(cues, t):
    f = {'uBrow': 0, 'uBrowL': 0, 'uBrowR': 0, 'uFurrow': 0, 'uSmile': 0, 'uSquint': 0, 'uBlink': 0, 'nod': 0, 'tilt': 0}
    for t0, n, d in cues:
        e = env(t, t0, d)
        if e > 0:
            for k, v in PRE[n].items():
                if k == 'nod': f['nod'] += v * e * math.sin(math.pi * min(1, (t - t0) / 0.7)) if t - t0 < 0.7 else 0
                else: f[k] += v * e
    return f

def blinks(dur):
    t = random.uniform(0.8, 1.6); L = []
    while t < dur + 1:
        L.append(t)
        if random.random() < 0.18: L.append(t + 0.32)
        t += random.uniform(2.4, 4.6)
    return L

def blinkv(t, L):
    for b in L:
        d = t - b
        if 0 <= d < 0.075: return ease(d / 0.075)
        if 0.075 <= d < 0.105: return 1.0
        if 0.105 <= d < 0.28: return 1 - ease((d - 0.105) / 0.175)
    return 0

async def render_segment(pg, seg, fps, frdir, idx):
    random.seed(hash(seg['id']) & 0xffff); idx = seg.get('idx', idx)
    op, dur = mouth_env(seg['voice'], fps)
    shot = seg.get('shot', 'auto')
    if shot == 'auto': shot = ['close', 'medium', 'mclose'][idx % 3]
    z0, z1, cx, cy = SHOTS[shot]
    cues = seg.get('cues') or auto_cues(seg.get('text', ''), dur, seg['id'], idx)
    anim = 'SA' if idx % 2 == 0 else 'SB'; t0 = 3.0 + idx * 7.3
    BL = blinks(dur); es = 0.0; ol = 0.0; meta = []; n = int(dur * fps) + 8
    os.makedirs(frdir, exist_ok=True)
    for i in range(n):
        t = i / fps; z = z0 + (z1 - z0) * ease(min(1, t / dur))
        oi = min(len(op) - 1, i); o = op[oi] if t < dur else 0
        ol += (o - ol) * 0.55
        w = op[max(0, oi - 15):oi + 1]; e = sum(w) / len(w) if t < dur else 0
        es += (e - es) * 0.10
        fc = face(cues, t)
        nod = 1.2 * math.sin(t * 2.1) + 3 * es + fc['nod']
        sw = math.sin(t * 1.3); sw2 = math.sin(t * 1.7 + 1)
        tt = t + idx * 1.7; ph = tt % 5.0; side = int(tt // 5) % 2
        lift = 0.5 - 0.5 * math.cos(2 * math.pi * ph / 1.9) if ph < 1.9 else 0.0
        lL = lift * (side == 0); lR = lift * (side == 1)
        breath = math.sin(t * 2 * math.pi / 4.2)
        off = {"LeftForeArm": [0, 0, 60 + 2 * es * sw + 11 * lL], "RightForeArm": [0, 0, -60 - 2 * es * sw2 - 11 * lR],
               "LeftArm": [20 - 4 * lL, -3 * es * sw2, -15], "RightArm": [20 - 4 * lR, 3 * es * sw, 15],
               "LeftHand": [3 * es * sw - 10 * lL, 0, 0], "RightHand": [3 * es * sw2 - 10 * lR, 0, 0],
               "Spine2": [0.8 * breath, 0, 0],
               "Head": [-12 - nod, 2 * math.sin(t * 0.7) + 1.5 * math.sin(t * 0.37), 2.5 * math.sin(t * 0.53) + fc['tilt']]}
        fu = {'uOpen': min(1, 1.5 * ol), 'uBlink': 0.95 * blinkv(t, BL) + fc['uBlink'],
              'uBrow': max(0, min(1, (e - es) * 3 + 0.1 * es)) * 0.6 + fc['uBrow'], 'uBrowL': fc['uBrowL'], 'uBrowR': fc['uBrowR'],
              'uFurrow': fc['uFurrow'], 'uSmile': 0.18 + fc['uSmile'], 'uSquint': fc['uSquint']}
        fn = f'{frdir}/f{i:05d}.png'
        if not (os.path.exists(fn) and os.path.getsize(fn) > 1000):
            await pg.evaluate(f"armOff={json.dumps(off)};blend([['{anim}',{t0 + t},1]]);view({z},{cx},{cy});setFace({json.dumps(fu)});render()")
            await pg.screenshot(path=fn, omit_background=True)
        meta.append([z, cx, cy])
    json.dump({'meta': meta, 'dur': dur, 'shot': shot, 'cues': cues}, open(frdir + '/meta.json', 'w'), ensure_ascii=False)
    return n

def composite(frdir, outjpg):
    from PIL import Image, ImageFilter
    sc = 0.95; ox = int(965 - 957 * sc); oy = int(330 - 357 * sc)
    PL = Image.open(PLATE).convert('RGBA'); FG = Image.open(DESK).convert('RGBA')
    yy, xx = np.mgrid[0:H, 0:W]; r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    VIG = Image.fromarray((255 * np.clip(1 - 0.22 * np.clip(r - 0.55, 0, 1) ** 1.5, 0, 1)).astype('uint8'))
    M = json.load(open(frdir + '/meta.json'))['meta']; os.makedirs(outjpg, exist_ok=True)
    crop = lambda im, b: im.transform((W, H), Image.EXTENT, (b[0], b[1], b[0] + b[2], b[1] + b[3]), Image.BICUBIC)
    for k, (z, cx, cy) in enumerate(M):
        rw, rh = W / z, H / z; rx, ry = cx - rw / 2, cy - rh / 2; box = (ox + rx * sc, oy + ry * sc, rw * sc, rh * sc)
        bg = crop(PL, box)
        if z > 1.5: bg = bg.filter(ImageFilter.GaussianBlur(2.2 if z > 1.9 else 1.2))
        a = Image.open(f'{frdir}/f{k:05d}.png').convert('RGBA')
        bg.alpha_composite(a); bg.alpha_composite(crop(FG, box))
        bg = bg.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.2, percent=35, threshold=2))
        Image.composite(bg, Image.new('RGB', (W, H)), VIG).save(f'{outjpg}/c{k:05d}.jpg', quality=93)

async def main():
    plan = json.load(open(sys.argv[1])); out = sys.argv[2]; fps = plan.get('fps', 30); os.makedirs(out, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=6000'])
        pg = await b.new_page(viewport={'width': W, 'height': H})
        await pg.goto('http://127.0.0.1:8765/anchor_scene.html?w=1920&h=1080&anims=sitting_talking,sit_talking_b_126490901,sit_idle_b_116270901')
        await pg.wait_for_function('window.ready', timeout=900000, polling=2000)
        await pg.evaluate("split('sitting_talking','sit_idle_b_116270901','SA');split('sit_talking_b_126490901','sit_idle_b_116270901','SB')")
        await pg.evaluate("window.fingerFix=0.7;window.wristFix=0.8;window.curl=10;window.faceFront=1.0;setup({pos:[0,140,560],look:[0,100,0],fov:22})")
        for idx, seg in enumerate(plan['segments']):
            fr = f"{out}/fr_{seg['id']}"; n = await render_segment(pg, seg, fps, fr, idx); print('rendered', seg['id'], n, flush=True)
        await b.close()
    lst = []
    for seg in plan['segments']:
        fr = f"{out}/fr_{seg['id']}"; cp = f"{out}/cp_{seg['id']}"; composite(fr, cp)
        mp4 = f"{out}/seg_{seg['id']}.mp4"
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(fps), '-i', f'{cp}/c%05d.jpg', '-i', seg['voice'],
                        '-filter_complex', '[1:a]apad,loudnorm=I=-16:TP=-1.5[a]', '-map', '0:v', '-map', '[a]', '-shortest',
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', mp4], check=True)
        lst.append(mp4); print('segment', mp4, flush=True)
    with open(f'{out}/list.txt', 'w') as f: f.writelines(f"file '{os.path.abspath(x)}'\n" for x in lst)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{out}/list.txt', '-c', 'copy', f'{out}/anchor_all.mp4'], check=True)
    print('DONE', f'{out}/anchor_all.mp4')

if __name__ == '__main__':
    asyncio.run(main())
