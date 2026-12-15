#!/usr/bin/env python3
"""AZ SPORT — تركيب المذيع ثلاثي الأبعاد داخل الاستوديو الجديد (studio_world FIXED).
python3 anchor_studio3d.py <fr_dir> <voice.mp3> <out.mp4> [shot=wide|medium] [seed]
- يعيد كل إطار إلى «فضاء z=1» (يلغي تقريب الكاميرا المحفوظ في meta.json) ثم يضع المذيع على كرسي الاستوديو.
- المكتب الأمامي قناع مقصوص من صورة الاستوديو نفسها، فيظهر المذيع خلفه طبيعياً.
- حركة كاميرا بطيئة (دفع/انزلاق) + تدرج لون يطابق إضاءة الاستوديو الزرقاء + ظل خفيف على الكرسي.
"""
import sys, os, json, math, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

W, H = 1920, 1080
ROOT = os.path.dirname(os.path.abspath(__file__))
PLATE = os.path.join(ROOT, 'library/studio_world/studio_front_plate_1920.jpg')

def desk_mask():
    m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
    # سطح المكتب (بيضاوي) + جسمه حتى الأرض
    d.ellipse((372, 474, 1552, 560), fill=255)
    d.polygon([(378, 515), (1548, 515), (1500, 640), (1460, 752), (470, 752), (425, 640)], fill=255)
    d.rectangle((470, 700, 1460, 760), fill=255)
    return m.filter(ImageFilter.GaussianBlur(1.5))

def ease(x): x = max(0., min(1., x)); return x * x * (3 - 2 * x)

def main():
    frd, voice, out = sys.argv[1], sys.argv[2], sys.argv[3]
    shot = sys.argv[4] if len(sys.argv) > 4 else 'medium'
    seed = int(sys.argv[5]) if len(sys.argv) > 5 else 0
    hold = float(sys.argv[6]) if len(sys.argv) > 6 else 0.0
    meta = json.load(open(frd + '/meta.json'))['meta']
    plate = Image.open(PLATE).convert('RGB')
    if shot != 'wide': plate = plate.filter(ImageFilter.GaussianBlur(2.0))   # عمق ميدان: التركيز على المذيع
    DM = desk_mask(); FG = plate.copy(); FG.putalpha(DM)
    # المذيع في فضاء z=1 → الاستوديو: مقياس S وإزاحة T (رأس فوق ظهر الكرسي، منتصف الجسد على الكرسي)
    S = 1.0; TX = 967 - S * 977; TY = 214 - S * 372
    # ظل ناعم على الكرسي خلف المذيع
    n0 = len([f for f in os.listdir(frd) if f.endswith('.png')]); n = n0 + int(hold * 30)
    dur = n / 30.0
    # حركة الكاميرا: wide = دفع بطيء نحو المذيع، medium = أقرب مع انزلاق جانبي خفيف
    if shot == 'wide': z0, z1, fx0, fx1, fy = 1.10, 1.20, 960, 965, 450
    else: z0, z1, fx0, fx1, fy = 1.95, 2.05, 940 + 18 * (seed % 2 * 2 - 1), 940, 300
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                          '-i', voice, '-filter_complex', '[1:a]apad,loudnorm=I=-16:TP=-1.5[a]', '-map', '0:v', '-map', '[a]', '-t', str(n / 30),
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', out], stdin=subprocess.PIPE)
    for i in range(n):
        j = min(i, n0 - 1); z, cx, cy = meta[min(j, len(meta) - 1)]
        im = Image.open(f'{frd}/f{j:05d}.png').convert('RGBA')
        # x_final = TX + S*(cx + (x' - cx)/z)  → مقياس k=S/z وإزاحة
        k = S / z; ox = TX + S * cx - k * cx; oy = TY + S * cy - k * cy
        bb = im.getbbox()
        if bb:
            ch = im.crop(bb); ch = ch.resize((max(1, round(ch.width * k)), max(1, round(ch.height * k))), Image.LANCZOS)
            # تدرج لون المذيع ليناسب إضاءة الاستوديو: ظلال زرقاء + حافة سماوية
            rgb = ch.convert('RGB'); a = ch.getchannel('A')
            rgb = ImageEnhance.Contrast(rgb).enhance(1.05).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
            arr = np.asarray(rgb).astype(np.float32); arr[..., 0] *= 0.94; arr[..., 2] = np.minimum(255, arr[..., 2] * 1.05 + 4)
            rgb = Image.fromarray(arr.clip(0, 255).astype('uint8'))
            rim = Image.new('RGB', rgb.size, (80, 220, 255)); edge = a.filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(2)).point(lambda v: int(v * 0.35))
            rgb = Image.composite(rim, rgb, edge)
            ch = rgb.convert('RGBA'); ch.putalpha(a)
            px, py = round(ox + bb[0] * k), round(oy + bb[1] * k)
            frame = plate.copy().convert('RGBA')
            sh = Image.new('RGBA', ch.size, (0, 0, 0, 0)); sh.putalpha(a.resize(ch.size).point(lambda v: int(v * 0.35)))
            frame.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14)), (px + 10, py + 12))
            frame.alpha_composite(ch, (px, py))
        else: frame = plate.copy().convert('RGBA')
        frame.alpha_composite(FG)
        # كاميرا
        t = i / max(1, n - 1); zz = z0 + (z1 - z0) * ease(t); fx = fx0 + (fx1 - fx0) * ease(t)
        w, h = W / zz, H / zz; x0 = min(max(0, fx - w / 2), W - w); y0 = min(max(0, fy - h / 2), H - h)
        fr = frame.convert('RGB').transform((W, H), Image.EXTENT, (x0, y0, x0 + w, y0 + h), Image.BICUBIC)
        p.stdin.write(fr.tobytes())
    p.stdin.close(); p.wait()

if __name__ == '__main__':
    main()
