#!/usr/bin/env python3
"""بوابة النتائج (قرار اجتماع 25 ديسمبر 00:35).

ترفض أي نتيجة مكتوبة «رقم-رقم» أو «رقم:رقم» بين كلمتين في النصوص المرئية،
لأنها تنعكس بالاتجاه العربي (حادثة شورت اختبار الكرة ح4، 24 ديسمبر).
الصيغة المسموحة: «الفريق أ 2 · الفريق ب 1»، أو كائن score منظم في episode.json:
  {"score": {"home": "الجزائر", "homeScore": 2, "away": "ألمانيا الغربية", "awayScore": 1,
             "phase": "regular|extra|pens", "pens": [4, 2]}}

الاستخدام:
  python3 check_scores.py ep01/episode.json [ملفات نص أخرى…]
يخرج بالرمز 1 عند أي مخالفة (يتوقف الرندر).
"""
import json
import re
import sys

# نتيجة بين كلمتين: كلمة عربية ثم «رقم-رقم» (أو رقم:رقم) ثم كلمة عربية.
# الخيارات المستقلة مثل «3-0» والنتيجة بعد الفريقين «(1-0)» لا تُرفض؛ ولا الأوقات «20:30».
ISO = "\u2066\u2067\u2068\u2069\u200e\u200f"
AR = "\u0600-\u06FF"
SCORE = re.compile(
    rf"[{AR}][{ISO}\s]+[{ISO}]*(\d{{1,2}}\s*(?:[-‐‑–—−]|:(?=\s*\d{{1,2}}[{ISO}]*\s+[{AR}]))\s*\d{{1,2}})[{ISO}]*\s+(?=[{AR}])"
)
TIME_HINT = re.compile(r"(الساعة|توقيت|عند|ديسمبر|يناير|فبراير|مارس|قرار|اجتماع)\s*\d*\s*$")
SKIP_KEYS = {"score", "qa", "ra", "face", "id", "audio", "timeline"}


def walk(node, path=""):
    if isinstance(node, dict):
        for k, v in node.items():
            if k in SKIP_KEYS:
                continue
            yield from walk(v, f"{path}.{k}")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from walk(v, f"{path}[{i}]")
    elif isinstance(node, str):
        yield path, node


def check_text(label, text):
    bad = []
    for m in SCORE.finditer(text):
        hit = m.group(1)
        if ":" in hit and TIME_HINT.search(text[max(0, m.start() - 14): m.start(1)]):
            continue
        around = text[max(0, m.start() - 14): m.end() + 8]
        bad.append((label, hit, around.replace("\n", " ")))
    return bad


def main(paths):
    problems = []
    for p in paths:
        if p.endswith(".json"):
            data = json.load(open(p, encoding="utf-8"))
            for path, s in walk(data):
                problems += check_text(f"{p}{path}", s)
        else:
            for n, line in enumerate(open(p, encoding="utf-8"), 1):
                problems += check_text(f"{p}:{n}", line)
    for label, hit, ctx in problems:
        print(f"✗ {label}: «{hit}» … {ctx}")
    if problems:
        print(f"\n{len(problems)} مخالفة — اكتب «الفريق أ 2 · الفريق ب 1» أو استخدم كائن score. الرندر متوقف.")
        return 1
    print("✓ صفر نتائج بصيغة رقم-رقم.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
