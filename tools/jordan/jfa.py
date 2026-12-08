#!/usr/bin/env python3
"""قارئ صفحات نتائج وترتيب الاتحاد الأردني لكرة القدم (jfa.jo) لمهمة الكرة الأردنية (د).

الاستخدام:
  python3 -I tools/jordan/jfa.py <ملف نتيجة TinyFish المحفوظ> [ملفات أخرى...] > out.json
  python3 -I tools/jordan/jfa.py --new data/jordan-state.json <ملفات...>   # المباريات غير المغطاة فقط

المدخل: ملف JSON الذي تحفظه أداة TinyFish fetch_content (format html) لروابط
  https://www.jfa.jo/results_tourn.php?id=N  و  https://www.jfa.jo/ranking_tourn.php?id=N
المخرج: {"matches": [...], "tables": {"N": [...]}}
  كل مباراة: comp, comp_name, stage, order, home, away, hs, as, pens, scorers_home, scorers_away, key
  ترتيب الهدافين في الصفحة: هدافو المضيف أولاً ثم الضيف (العدد = النتيجة).
"""
import html as H, json, re, sys

COMPS = {
    '1': 'الدوري الأردني للمحترفين', '8': 'دوري الدرجة الأولى الأردني', '11': 'دوري الدرجة الثانية الأردني',
    '12': 'دوري الدرجة الثالثة الأردني', '9': 'كأس الأردن', '10': 'كأس السوبر الأردني', '2': 'درع الاتحاد الأردني',
    '6': 'الدوري الأردني للمحترفات', '19': 'دوري الدرجة الأولى للسيدات', '20': 'كأس الأردن للسيدات',
    '23': 'دوري الشباب ت20', '3': 'دوري الشباب ت18',
}

def clean(s):
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()

def parse_results(comp, text):
    out, stage, order = [], None, 0
    i = text.find('جدول النتائج')
    body = text[i:] if i >= 0 else text
    # نقسم إلى عناوين أدوار (<p>…</p> خارج الجداول) وجداول مباريات
    for m in re.finditer(r'<table>(.*?)</table>|<p>\s*([^<]{2,60}?)\s*</p>', body, re.S):
        if m.group(2) is not None:
            t = clean(m.group(2))
            if re.match(r'^(الجولة|دور|الدور|ربع|نصف|النهائي|المجموعة|المباراة|التصفيات|الأسبوع)', t):
                stage = t
            continue
        rows = re.findall(r'<tr>(.*?)</tr>', m.group(1), re.S)
        if not rows:
            continue
        cells = [clean(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', rows[0], re.S)]
        cells = [c for c in cells if c]
        if len(cells) < 3:
            continue
        home, score, away = cells[0], cells[1], cells[-1]
        sm = re.match(r'^(\d+)\s*-\s*(\d+)(?:\s*\(\s*(\d+)\s*-\s*(\d+)\s*\))?$', score)
        if not sm:
            continue  # مباراة لم تُلعب بعد
        hs, as_ = int(sm.group(1)), int(sm.group(2))
        pens = [int(sm.group(3)), int(sm.group(4))] if sm.group(3) else None
        sc = []
        if len(rows) > 1:
            for p in re.findall(r'<p>(.*?)</p>', rows[1], re.S):
                p = clean(p)
                pm = re.match(r"^(\d+(?:\+\d+)?)'\s*(.+)$", p)
                if pm:
                    sc.append({'min': pm.group(1), 'name': pm.group(2)})
        order += 1
        out.append({'comp': comp, 'comp_name': COMPS.get(comp, comp), 'stage': stage, 'order': order,
                    'home': home, 'away': away, 'hs': hs, 'as': as_, 'pens': pens,
                    'scorers_home': sc[:hs] if len(sc) == hs + as_ else [],
                    'scorers_away': sc[hs:] if len(sc) == hs + as_ else [],
                    'scorers_unsplit': sc if len(sc) != hs + as_ else [],
                    'key': f'{comp}|{stage}|{home}|{away}'})
    return out

def parse_table(text):
    groups, cur, name = {}, [], 'الترتيب'
    i = text.find('جدول ترتيب الأندية', text.find('جدول ترتيب الأندية') + 1)
    body = text[i:] if i >= 0 else text
    for m in re.finditer(r'<tr>(.*?)</tr>|<p>\s*(المجموعة[^<]*)</p>', body, re.S):
        if m.group(2):
            if cur: groups[name] = cur
            name, cur = clean(m.group(2)), []
            continue
        c = [clean(x) for x in re.findall(r'<td[^>]*>(.*?)</td>', m.group(1), re.S)]
        c = [x for x in c if x != '']
        if len(c) >= 10 and c[0].isdigit():
            cur.append({'pos': int(c[0]), 'team': c[1], 'p': int(c[2]), 'w': int(c[3]), 'd': int(c[4]), 'l': int(c[5]),
                        'gf': int(c[6]), 'ga': int(c[7]), 'gd': int(c[8]), 'pts': int(c[9])})
    if cur: groups[name] = cur
    return groups

def load(paths):
    matches, tables = [], {}
    for p in paths:
        d = json.load(open(p, encoding='utf-8'))
        for r in d.get('results', []):
            u, t = r.get('url', ''), r.get('text') or ''
            cm = re.search(r'[?&]id=(\d+)', u)
            if not cm or 'jfa.jo' not in u:
                continue
            if 'results_tourn' in u:
                matches += parse_results(cm.group(1), t)
            elif 'ranking_tourn' in u:
                tables[cm.group(1)] = parse_table(t)
    return {'matches': matches, 'tables': tables}

if __name__ == '__main__':
    a = sys.argv[1:]
    state = None
    if a and a[0] == '--new':
        state = json.load(open(a[1], encoding='utf-8')); a = a[2:]
    res = load(a)
    if state is not None:
        done = set(state.get('reported', []))
        res['matches'] = [m for m in res['matches'] if m['key'] not in done]
    json.dump(res, sys.stdout, ensure_ascii=False, indent=1)
