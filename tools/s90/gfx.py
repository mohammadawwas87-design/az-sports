"""«90 ثانية» — جرافيكس الحلقة (PNG شفافة 1920x1080) بخط Cairo وهوية البرنامج: كحلي ليلي، بنفسجي كهربائي، ماجنتا،
وألوان المتسابقين (كريم أزرق، ليان سماوي، عمر ذهبي).
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
FONT = os.path.join(os.path.dirname(__file__), '..', 'tiktok', 'fonts', 'Cairo.ttf')
W, H = 1920, 1080
NAVY = (10, 12, 40); VIOLET = (138, 92, 255); MAG = (255, 46, 160); WHITE = (255, 255, 255)
COL = {'كريم': (47, 123, 255), 'ليان': (34, 216, 255), 'عمر': (255, 176, 32)}

def F(size, bold=True):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_axes([800 if bold else 500])
    except Exception: pass
    return f

def _canvas(): return Image.new('RGBA', (W, H), (0, 0, 0, 0))

def _panel(img, box, border=VIOLET, alpha=215, r=28, glow=True):
    x0, y0, x1, y1 = box
    if glow:
        g = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(g)
        d.rounded_rectangle((x0 - 6, y0 - 6, x1 + 6, y1 + 6), r + 6, outline=border + (200,), width=10)
        img.alpha_composite(g.filter(ImageFilter.GaussianBlur(14)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box, r, fill=NAVY + (alpha,), outline=border + (255,), width=4)

def _text(img, xy, s, size, fill=WHITE, anchor='mm', bold=True, stroke=0):
    d = ImageDraw.Draw(img)
    import re as _re
    rtl = bool(_re.search('[\u0600-\u06FF]', s))   # نص بلا حروف عربية (مثل «−20») يُرسم LTR وإلا تنقلب الإشارة
    d.text(xy, s, font=F(size, bold), fill=fill, anchor=anchor, direction='rtl' if rtl else 'ltr', language='ar' if rtl else None,
           stroke_width=stroke, stroke_fill=(0, 0, 0, 180))

def _wrap(s, size, maxw):
    f = F(size); words = s.split(); lines = []; cur = ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if f.getlength(t, direction='rtl', language='ar') <= maxw: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def question(num, level, pts, text, out, color=MAG):
    img = _canvas(); box = (150, 760, 1770, 1010); _panel(img, box, border=VIOLET)
    # شارة الرقم والمستوى (يمين)
    d = ImageDraw.Draw(img); d.rounded_rectangle((1440, 720, 1770, 790), 22, fill=color + (255,))
    _text(img, (1605, 752), f'س{num}  |  {level} {pts}', 38)
    lines = _wrap(text, 54, 1500)[:2]
    y = 885 - (len(lines) - 1) * 36
    for i, l in enumerate(lines): _text(img, (960, y + i * 72), l, 54)
    img.save(out)

def info(text, out, color=VIOLET, title=None):
    img = _canvas(); lines = _wrap(text, 46, 1420)[:3]
    h = 90 + len(lines) * 64 + (50 if title else 0); y0 = 1010 - h
    _panel(img, (220, y0, 1700, 1010), border=color)
    y = y0 + 55
    if title: _text(img, (960, y), title, 36, fill=color); y += 56
    for l in lines: _text(img, (960, y + 10), l, 46); y += 64
    img.save(out)

def scores(k, l, o, out, hi=None):
    img = _canvas(); x = 560
    for name, v in (('كريم', k), ('ليان', l), ('عمر', o)):
        c = COL[name]; box = (x, 40, x + 250, 140)
        _panel(img, box, border=c, alpha=225, r=24, glow=(name == hi))
        _text(img, (x + 170, 90), name, 40, fill=c)
        _text(img, (x + 62, 90), str(v), 48)
        x += 290
    img.save(out)

def nametag(name, out, side='right'):
    img = _canvas(); c = COL[name]
    x0 = 1330 if side == 'right' else 140
    _panel(img, (x0, 880, x0 + 450, 990), border=c, r=26)
    _text(img, (x0 + 225, 935), name, 56, fill=c)
    img.save(out)

def level_card(title, sub, out, color=VIOLET):
    img = _canvas(); _panel(img, (460, 380, 1460, 700), border=color, alpha=235, r=40)
    _text(img, (960, 500), title, 96, fill=WHITE)
    _text(img, (960, 610), sub, 56, fill=color)
    img.save(out)

def flash(text, out, color=MAG):
    img = _canvas(); _panel(img, (460, 820, 1460, 1010), border=color, alpha=215, r=40)
    _text(img, (960, 912), text, 62, fill=color, stroke=2)
    img.save(out)

def clue(n, text, out):
    img = _canvas(); y0 = 170 + (n - 1) * 120
    _panel(img, (330, y0, 1590, y0 + 100), border=MAG, r=26, glow=False)
    _text(img, (1520, y0 + 50), f'تلميح {n}', 34, fill=MAG)
    _text(img, (900, y0 + 50), text, 40)
    img.save(out)

def wrong_frame(name, out, text=None):
    img = _canvas(); d = ImageDraw.Draw(img)
    gl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(gl).rectangle((0, 0, W - 1, H - 1), outline=(255, 30, 60, 210), width=70)
    img.alpha_composite(gl.filter(ImageFilter.GaussianBlur(45)))   # توهج أحمر ناعم على الحواف بدل إطار صلب (مراجعة ChatGPT)
    if text: _panel(img, (660, 860, 1260, 990), border=(255, 40, 60), r=30); _text(img, (960, 925), text, 52)
    img.save(out)

if __name__ == '__main__':
    import sys; o = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
    question(1, 'سهل', 10, 'مين فاز بأول كأس عالم سنة 1930؟', f'{o}/t_q.png')
    scores(10, 0, 0, f'{o}/t_s.png', hi='كريم')
    info('شوط 1: كرة الأرجنتين 1–2  /  شوط 2: كرة الأوروغواي 4–2', f'{o}/t_i.png', title='معلومة')
    level_card('المتوسط', '20 نقطة', f'{o}/t_l.png')
    nametag('كريم', f'{o}/t_n.png', 'left')
    clue(1, 'سجّل برأسه مرتين في نهائي كأس عالم', f'{o}/t_c.png')
    flash('الحاسم ×2', f'{o}/t_f.png')
