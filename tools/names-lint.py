#!/usr/bin/env python3
"""فحص توحيد الأسماء العربية قبل النشر (الأولوية 6 — قرار فريق AZSPORT، 6 ديسمبر 2026).

المصدر الوحيد للأسماء: assets/data/teams-ar.json (قاموس الموقع).
- تهجئة ممنوعة لاسم موجود في القاموس ← خطأ يمنع النشر (exit 1).
- اسم فريق في spec غير موجود في القاموس ← تحذير للمراجعة فقط.
- يُفحص النص الظاهر للجمهور فقط (عناوين، أوصاف، تعليقات، هاشتاقات) في المحتوى
  غير المنشور بعد؛ ما نُشر لا يُعدَّل، والمعرّفات والبيانات الخام لا تُفحص.

الاستعمال:
  python3 tools/names-lint.py              # كل المحتوى المجدول
  python3 tools/names-lint.py <file.json>  # spec واحد (يُستدعى من fp-batch/build.py)
"""
import json, os, re, sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DICT = json.load(open(os.path.join(ROOT, 'assets/data/teams-ar.json'), encoding='utf-8'))
CANON = set(DICT.values())

# تهجئة ممنوعة ← الاسم المعتمد (يُضاف هنا كل تعارض يحسمه الفريق)
FORBIDDEN = {
    'آرسنال': 'أرسنال',
    'ارسنال': 'أرسنال',
    'أتلتيك بيلباو': 'أتلتيك بلباو',
    'أتلتيك_بيلباو': 'أتلتيك_بلباو',
    'أتلتيك كلوب': 'أتلتيك بلباو',
    'اتلتيك بلباو': 'أتلتيك بلباو',
    'سوسييداد': 'سوسيداد',
    'بادربورغ': 'بادربورن',
    'بايرن ميونيخ': 'بايرن ميونخ',
    'باريس سان جرمان': 'باريس سان جيرمان',
    'جوفنتوس': 'يوفنتوس',
    'مانشيستر': 'مانشستر',
    'توتنام': 'توتنهام',
    'ليفركوسن': 'ليفركوزن',
    'اشبيلية': 'إشبيلية',
    'نيوكاسيل': 'نيوكاسل',
    'وولفرهامبتون': 'ولفرهامبتون',
    'استون فيلا': 'أستون فيلا',
}
# حقول تقنية لا تُفحص
SKIP_KEYS = {'id', 'key', 'url', 'file', 'crest', 'match', 'color', 'kit', 'kit2', 'beam',
             'espn', 'publish', 'at', 'kickoff', 'thumb', 'poster', 'src_url'}
NOW = datetime.now(timezone.utc)


def when(s):
    try:
        return datetime.fromisoformat(str(s).replace('Z', '+00:00'))
    except Exception:
        return None


def pending(item):
    t = when(item.get('publish') or item.get('at'))
    return t is None or t > NOW


def texts(o, path=''):
    if isinstance(o, str):
        yield path, o
    elif isinstance(o, dict):
        for k, v in o.items():
            if k not in SKIP_KEYS:
                yield from texts(v, f'{path}.{k}' if path else k)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from texts(v, f'{path}[{i}]')


errors, warns = [], []


def check(label, obj):
    for p, s in texts(obj):
        for bad, good in FORBIDDEN.items():
            if bad in s:
                errors.append(f'{label} › {p}: «{bad}» ← المعتمد «{good}»')


def check_spec(fp):
    s = json.load(open(fp, encoding='utf-8'))
    label = os.path.relpath(fp, ROOT)
    if not pending(s):
        return
    check(label, s)
    for side in ('home', 'away'):
        n = (s.get(side) or {}).get('name')
        if n and n not in CANON:
            warns.append(f'{label} › {side}.name: «{n}» غير موجود في القاموس — راجعه وأضفه لـ teams-ar.json')


def main():
    if len(sys.argv) > 1:
        for fp in sys.argv[1:]:
            check_spec(fp)
    else:
        sp = os.path.join(ROOT, 'tools/fp-batch/specs')
        for f in sorted(os.listdir(sp)):
            if f.endswith('.json'):
                check_spec(os.path.join(sp, f))
        q = json.load(open(os.path.join(ROOT, 'tools/social/ig-queue.json'), encoding='utf-8'))
        for it in q:
            if pending(it):
                check(f"ig-queue › {it.get('id')}", it)
        ep = json.load(open(os.path.join(ROOT, 'assets/channel/fp/episodes.json'), encoding='utf-8'))
        for it in ep.get('episodes', []):
            if pending(it):
                check(f"episodes › {it.get('id')}", it)
    for w in warns:
        print('تحذير:', w)
    for e in errors:
        print('خطأ:', e)
    if errors:
        print(f'✗ {len(errors)} مخالفة تسمية — النشر ممنوع حتى التصحيح')
        sys.exit(1)
    print(f'✓ الأسماء موحّدة ({len(warns)} تحذير للمراجعة)')


if __name__ == '__main__':
    main()
