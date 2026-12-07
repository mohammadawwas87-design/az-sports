"""ذاكرة الكرة ح3 — الصورة المصغرة «ركضة العويران» (قرار جولة 13:40، 7 ديسمبر 2026).
يبني على mem02v3.jpg: نفس المذيع والشعارات والعلم، ويستبدل «ليلة لوسيل» فقط."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = Path(__file__).parent
FONT = HERE.parents[1] / "tiktok/fonts/Cairo.ttf"
GOLD, WHITE = (212, 173, 98), (255, 255, 255)

img = Image.open(HERE / "mem02v3.jpg").convert("RGB")
W, H = img.size

# امسح النص القديم بلون الخلفية: نسخ عمود نظيف من يمين الصورة (لا نص فيه) وتمديده
box = (640, 205, 1279, 598)
px = img.load()
x0, x1 = box[0] - 1, box[2]
for y in range(box[1], box[3]):
    a, b = px[x0, y], px[x1, y]
    for x in range(box[0], box[2]):
        t = (x - x0) / (x1 - x0)
        px[x, y] = tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))
# تنعيم خفيف للحواف العلوية والسفلية
patch = img.crop((box[0], box[1] - 8, box[2], box[3] + 8)).filter(ImageFilter.GaussianBlur(3))
img.paste(patch, (box[0], box[1] - 8))

d = ImageDraw.Draw(img)

def font(size):
    f = ImageFont.truetype(str(FONT), size)
    try:
        f.set_variation_by_name("Black")
    except Exception:
        pass
    return f

def draw_centered(text, cx, top, size, color):
    f = font(size)
    l, t, r, b = d.textbbox((0, 0), text, font=f, direction="rtl", language="ar")
    x = cx - (r - l) / 2 - l
    d.text((x + 4, top - t + 5), text, font=f, fill=(0, 0, 0), direction="rtl", language="ar")
    d.text((x, top - t), text, font=f, fill=color, direction="rtl", language="ar")
    return b - t

cx = 945
h1 = draw_centered("ركضة", cx, 225, 150, WHITE)
draw_centered("العويران", cx, 225 + h1 + 30, 160, GOLD)

out = HERE / "mem03.jpg"
img.save(out, quality=92)
print(out)
