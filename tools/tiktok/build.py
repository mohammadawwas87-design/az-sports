"""AZ SPORT — فقرات تيكتوك اليومية.
الاستخدام:
  python3 build.py <kind> <kooora.json> <crests_dir> <out.mp4> <YYYY-MM-DD تاريخ اليوم بتوقيت الإمارات>
  kind: today | results | tomorrow | bulletin (نشرة اليوم 13:00 الإمارات — اجتماعات 23 ديسمبر 06:40 و15:40)
kooora.json: {"أمس":[...], "اليوم":[...], "غداً":[...]} كما تجمعه سكربت الصفحة (scrape.js) من kooora.com
  (أوقات كووورة بتوقيت جهاز محمد = الإمارات UTC+4؛ نحوّلها لتوقيت مكة UTC+3 كما في موقعنا)
crests_dir: صور الشعارات بأسماء الملف الأخير من رابط الشعار (بدون الامتداد) + .png
"""
import json, sys, os, subprocess, pathlib, datetime as dt
HERE = pathlib.Path(__file__).resolve().parent
PRI = ['دوري أبطال أوروبا', 'كأس العرب', 'الدوري الإنجليزي الممتاز', 'الدوري الإسباني', 'دوري روشن السعودي', 'الدوري السعودي', 'السوبر السعودي', 'دوري أبطال آسيا النخبة',
       'الدوري الإيطالي', 'الدوري الألماني', 'الدوري الأوروبي', 'دوري أبطال أفريقيا', 'دوري أبطال إفريقيا', 'الدوري المصري', 'الدوري الفرنسي', 'كأس العالم', 'كأس ملك إسبانيا',
       'كأس إيطاليا', 'كأس ألمانيا', 'كأس الاتحاد الإنجليزي', 'كأس الرابطة الإنجليزية', 'كأس فرنسا', 'كأس العالم للناشئين', 'الدوري المغربي', 'الدوري الإماراتي',
       'الدوري القطري', 'الدوري الأردني', 'الدوري الجزائري', 'الدوري التونسي', 'الدوري العراقي', 'الدوري الكويتي']   # الجمهور عربي: الدوري السعودي وأبطال آسيا وأفريقيا قبل الدوريات الأوروبية الثانوية
DAYS = ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
ARAB = ['مصر', 'السعودية', 'المغرب', 'الجزائر', 'تونس', 'الأردن', 'قطر', 'الإمارات', 'العراق', 'الكويت', 'عمان', 'البحرين', 'سوريا', 'لبنان', 'فلسطين', 'ليبيا', 'السودان', 'الهلال', 'النصر', 'الأهلي', 'الاتحاد', 'الزمالك', 'الوداد', 'الرجاء', 'الترجي']

BIG = ['برشلونة', 'ريال مدريد', 'أتلتيكو مدريد', 'مانشستر سيتي', 'ليفربول', 'أرسنال', 'آرسنال', 'مانشستر يونايتد', 'تشيلسي', 'توتنهام', 'بايرن ميونخ', 'باريس سان جيرمان', 'يوفنتوس', 'إنتر', 'ميلان', 'بوروسيا دورتموند', 'نابولي']
def gpr(m):  # قرار محمد 12 ديسمبر: الأهم عالمياً أولاً (الأندية الكبرى ثم ترتيب الدوريات)
    big = any(b in m['home'] or b in m['away'] for b in BIG)
    return (0 if big else 1, lrank(m))
def is_big(name): return any(b in name for b in BIG)
def is_arab(name): return any(a in name for a in ARAB)
ARAB_FIRST = False   # اختبار «العربي أولاً» — ينتظر موافقة محمد (اجتماع 27 ديسمبر 07:35)
def hero_key(m):
    # اجتماع 17 ديسمبر 09:40 (ChatGPT + Gemini): HERO لليوم/الغد = البطاقة الأولى والعنوان فقط، لا يغيّر الجدول ولا اختيار الـ12.
    # أ) كبير ضد كبير ← ب) فريق/منتخب عربي في بطولة من أعلى 8 في PRI ← ج) كبير ضد غيره ← د) الباقي؛ التعادل بأولوية البطولة.
    c = m.get('comp') or ''
    top8 = any(c.startswith(p) for p in PRI[:8])
    hb, ab = is_big(m['home']), is_big(m['away'])
    # اجتماع 27 ديسمبر 07:35 (ChatGPT + Gemini، حسم Claude): اختبار 7 أيام (27 ديسمبر ← 2 يناير، القياس 3 يناير):
    # العربي أولاً: منتخب عربي ← نادٍ عربي في دوري عربي أو بطولة قارية (b_tier 0/1) ← كبير ضد كبير ← عربي في أعلى 8 ← كبير ضد غيره ← الباقي.
    # يعكس قرار محمد 12 ديسمبر («لا دوريات عربية في الخطاف إن وُجدت مباراة عالمية») فلا يُفعَّل إلا بموافقته: ARAB_FIRST = True.
    bt = b_tier(m) if ARAB_FIRST else None
    if bt in (0, 1): t = -2 + bt
    elif hb and ab: t = 0
    elif top8 and (is_arab(m['home']) or is_arab(m['away'])): t = 1
    elif hb or ab: t = 2
    else: t = 3
    return (t, pr(m), lrank(m))
def pr(m):
    for i, p in enumerate(PRI):
        if (m.get('comp') or '').startswith(p): return i - (3 if any(a in m['home'] + m['away'] for a in ARAB) else 0)
    return 50 - (30 if any(a in m['home'] + m['away'] for a in ARAB) else 0)

# ترتيب عرض الدوريات في الجدول (قرار محمد 11 ديسمبر): الأكثر متابعة أولاً، ومباريات كل دوري متجاورة
LEAGUES = ['كأس إنتركونتيننتال', 'كأس العالم للأندية', 'دوري أبطال أوروبا', 'الدوري الإنجليزي الممتاز', 'الدوري الإسباني', 'كأس العرب', 'كأس العالم', 'دوري روشن السعودي', 'الدوري السعودي', 'السوبر السعودي',
           'الدوري الإيطالي', 'الدوري الألماني', 'الدوري الفرنسي', 'دوري أبطال آسيا النخبة', 'الدوري الأوروبي', 'دوري أبطال أفريقيا', 'دوري أبطال إفريقيا',
           'الدوري المصري', 'كأس ملك إسبانيا', 'كأس الاتحاد الإنجليزي', 'كأس الرابطة الإنجليزية', 'كأس إيطاليا', 'كأس ألمانيا', 'كأس فرنسا']
def lrank(m):
    c = m.get('comp') or ''
    for i, p in enumerate(LEAGUES):
        if c.startswith(p): return i
    return len(LEAGUES)
def grouped(L, key):  # الدوريات بالترتيب، وداخل كل دوري حسب المفتاح (الوقت)
    return sorted(L, key=lambda m: (lrank(m), m.get('comp') or '', key(m)))

def label(d): return f"{DAYS[d.weekday()]} {d.day} {MON[d.month-1]} {d.year}"
def crest(u, cdir, name=None):
    # قالب MATCHDAY (12 ديسمبر): الشعار عالي الدقة أولاً من crests_hd/<اسم الفريق كما في كووورة>.png
    if name:
        hd = HERE / 'crests_hd' / f'{name}.png'
        if hd.exists(): return str(hd)
    if not u: return None
    f = os.path.join(cdir, u.split('?')[0].rsplit('/', 1)[1].rsplit('.', 1)[0] + '.png')
    return os.path.abspath(f) if os.path.exists(f) else None

# ===== نشرة اليوم (اجتماع 23 ديسمبر 06:40 + 15:40) =====
NATIONS = ARAB[:16]   # المنتخبات العربية (الاسم مطابق تماماً)
ARAB_LEAGUES = ['دوري روشن السعودي', 'الدوري السعودي', 'السوبر السعودي', 'كأس الملك', 'الدوري المصري', 'كأس مصر', 'الدوري المغربي', 'الدوري الإماراتي', 'الدوري القطري',
                'الدوري الأردني', 'الدوري الجزائري', 'الدوري التونسي', 'الدوري العراقي', 'الدوري الكويتي', 'كأس العرب', 'دوري أدنوك للمحترفين']   # اجتماع 24 ديسمبر 10:35: اسم كووورة للدوري الإماراتي
CONTINENTAL = ['دوري أبطال أوروبا', 'دوري أبطال آسيا', 'دوري أبطال أفريقيا', 'دوري أبطال إفريقيا', 'الدوري الأوروبي', 'دوري المؤتمر', 'كأس العالم', 'كأس أمم أفريقيا', 'كأس أمم إفريقيا', 'كأس آسيا', 'كأس الكونفدرالية']
def b_tier(m):
    """الحدث الأهم: منتخب عربي ← نادٍ عربي ← قاري ← أوروبي كبير؛ None = لا يستحق (لا يُختار لمجرد وجوده في الجدول)."""
    c = m.get('comp') or ''
    if m['home'] in NATIONS or m['away'] in NATIONS: return 0
    if any(c.startswith(x) for x in ARAB_LEAGUES) or (any(c.startswith(x) for x in CONTINENTAL) and (is_arab(m['home']) or is_arab(m['away']))): return 1
    if any(c.startswith(x) for x in CONTINENTAL): return 2
    if is_big(m['home']) or is_big(m['away']): return 3
    return None
def b_key(m): return (b_tier(m), 0 if m['state'] == 'RESULT' else 1, pr(m), lrank(m))

def main():
    kind, src, cdir, out = sys.argv[1:5]
    # تاريخ اليوم بتوقيت الإمارات يُمرَّر صراحة (ساعة الحاوية قد لا تكون دقيقة): YYYY-MM-DD
    K = json.load(open(src)); now = dt.datetime.fromisoformat(sys.argv[5] + 'T06:00:00') if len(sys.argv) > 5 else dt.datetime.utcnow() + dt.timedelta(hours=4)
    rows = []
    for tab, off in (('أمس', -1), ('اليوم', 0), ('غداً', 1), ('بعد غد', 2)):
        for m in K.get(tab, []):
            d = (now + dt.timedelta(days=off)).date()
            if m.get('state') == 'FIXTURE' and ':' in (m.get('st') or ''):
                h, mi = map(int, m['st'].split(':')); k = dt.datetime.combine(d, dt.time(h, mi)) - dt.timedelta(hours=1)   # الإمارات → مكة
                m['k'] = k
            else: m['k'] = dt.datetime.combine(d, dt.time(0, 0)); m['dubai_day'] = d
            m['tab'] = tab; rows.append(m)
    mecca_today = now.date()
    if kind == 'bulletin': return bulletin(rows, mecca_today, cdir, out)
    if kind == 'results':
        L = [m for m in rows if m.get('state') == 'RESULT' and m['tab'] in ('أمس', 'اليوم')]
        L.sort(key=gpr)
        # اجتماع 15 ديسمبر 15:40: خطاف النتائج = النتيجة الأهم عالمياً (نفس أولوية HERO)، لا أول مباراة بعد ترتيب الدوريات،
        # ويُطبع سطر HERO لأول سطر في الوصف: «🔥 المضيف س - ص الضيف»
        hero = L[0] if L else None
        if hero: print('HERO', f"{hero['home']} {hero['sh']} - {hero['sa']} {hero['away']}", '|', hero['comp'])
        L = grouped(L[:12], lambda m: m['k'])
        ms = [{'comp': m['comp'], 'home': {'n': m['home'], 'img': crest(m['hc'], cdir, m['home'])}, 'away': {'n': m['away'], 'img': crest(m['ac'], cdir, m['away'])}, 'center': f"{m['sa']} - {m['sh']}", 'note': 'بالترجيح' if m.get('extra') else 'انتهت'} for m in L]
        day = mecca_today - dt.timedelta(days=1)
        seg = {'title': 'نتائج المباريات', 'sub': 'أبرز نتائج أمس · ' + label(day), 'voice': str(HERE / 'voice/results.wav')}
        hm = next((x for x in ms if hero and x['home']['n'] == hero['home'] and x['away']['n'] == hero['away']), None)
        if hm and hm['home']['img'] and hm['away']['img']:
            seg['hero'] = {'home': hm['home'], 'away': hm['away'], 'time': hm['center'], 'comp': hero['comp'], 'day': 'انتهت'}
    else:
        # kind: today | tomorrow (نسبةً لتاريخ اليوم الممرَّر) ؛ ويمكن تمرير تاريخ هدف صريح كوسيط سادس YYYY-MM-DD
        day = dt.date.fromisoformat(sys.argv[6]) if len(sys.argv) > 6 else mecca_today + (dt.timedelta(days=1) if kind == 'tomorrow' else dt.timedelta(0))
        L = [m for m in rows if m.get('state') == 'FIXTURE' and m.get('k') and m['k'].date() == day]
        L.sort(key=gpr); L = L[:12]
        # خطاف المباراة الكبرى (قرار جولة 7 ديسمبر 17:40): أعلى مباراة أولوية تُطبع لأول سطر في الوصف
        # اجتماع 17 ديسمبر 09:40: الاختيار بـ hero_key، ويُطبع HERO_CHANGED نعم/لا مقارنةً بالقاعدة القديمة (L[0]) لفصل أثر العنوان عن أثر القاعدة
        hero = min(L, key=hero_key) if L else None
        if hero: print('HERO', f"{hero['home']} × {hero['away']}", '|', hero['comp'], '|', hero['k'].strftime('%H:%M'))
        if hero: print('HERO_CHANGED', 'نعم' if hero is not L[0] else 'لا')
        L = grouped(L, lambda m: m['k'])
        ms = [{'comp': m['comp'], 'home': {'n': m['home'], 'img': crest(m['hc'], cdir, m['home'])}, 'away': {'n': m['away'], 'img': crest(m['ac'], cdir, m['away'])}, 'center': m['k'].strftime('%H:%M'), 'note': '', 'hot': m is hero} for m in L]
        seg = {'title': 'مباريات الغد' if kind == 'tomorrow' else 'مباريات اليوم', 'sub': label(day) + ' · بتوقيت مكة المكرمة', 'voice': str(HERE / ('voice/tomorrow.wav' if kind == 'tomorrow' else 'voice/today.wav'))}
        # الخطاف المرئي (جولة 7 ديسمبر 18:40، اتفاق ChatGPT وGemini: 1.8 ث بلا كلمة «قمة»): أول 1.8 ث بطاقة المباراة الكبرى بدل مقدمة الشعار
        if hero and crest(hero['hc'], cdir, hero['home']) and crest(hero['ac'], cdir, hero['away']):
            seg['hero'] = {'home': {'n': hero['home'], 'img': crest(hero['hc'], cdir, hero['home'])}, 'away': {'n': hero['away'], 'img': crest(hero['ac'], cdir, hero['away'])},
                           'day': 'غداً' if kind == 'tomorrow' else 'اليوم', 'time': hero['k'].strftime('%H:%M'), 'comp': hero['comp']}
    if not ms: print('NO_MATCHES'); sys.exit(2)
    # قاعدة محمد: لا عمل منقوص — كل فريق لازم يكون له شعار حقيقي
    miss = [t['n'] for m in ms for t in (m['home'], m['away']) if not t['img']]
    if miss: print('MISSING_CRESTS', ' | '.join(miss)); sys.exit(3)
    lo = sorted({t['n'] for m in ms for t in (m['home'], m['away']) if 'crests_hd' not in t['img']})
    if lo: print('LOWRES_CRESTS', json.dumps(lo, ensure_ascii=False)); sys.exit(4)   # اجلبها عالية الدقة أولاً (PLAYBOOK: شعارات MATCHDAY)
    seg.update({'matches': ms, 'hold': 4.2})
    render(seg, out)
    print('OK', out, os.path.getsize(out), 'matches', len(ms), 'day', day.isoformat(), 'caption_date', label(day))

def render(seg, out):
    sj = out + '.seg.json'; json.dump(seg, open(sj, 'w'), ensure_ascii=False)
    full = out + '.full.mp4'
    subprocess.run([sys.executable, str(HERE / 'render.py'), sj, full], check=True, env={**os.environ, 'SEG_HTML': os.environ.get('SEG_HTML', 'matchday.html')})
    # ≤3.8MB لأداة الرفع
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', full, '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '5M', '-bufsize', '10M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out], check=True)

def bulletin(rows, today, cdir, out):
    """نشرة اليوم: حتى 3 نتائج أمس + حتى 3 مباريات اليوم (بتوقيت مكة) مما يستحق فقط؛ أقل من عنصرين = لا نشرة (خروج 5).
    يطبع: سجل التحقق (CAND/SKIP) ثم HERO وHOOK وTITLE، ثم يرندر بقالب matchday.html في وضع النشرة."""
    seen, R, F = set(), [], []
    for m in rows:
        key = (m['home'], m['away'])
        if m.get('state') == 'RESULT' and m['tab'] in ('أمس', 'اليوم'):
            if not (str(m.get('sh') or '').isdigit() and str(m.get('sa') or '').isdigit()): print('SKIP', m['home'], '×', m['away'], '| نتيجة غير رقمية/غير نهائية'); continue
            box = R
        elif m.get('state') == 'FIXTURE' and m.get('k') and m['k'].date() == today and ':' in (m.get('st') or ''): box = F
        else: continue
        if key in seen: print('SKIP', m['home'], '×', m['away'], '| مكررة'); continue
        seen.add(key)
        if b_tier(m) is None: print('SKIP', m['home'], '×', m['away'], '|', m.get('comp'), '| لا يستحق (ليس عربياً ولا قارياً ولا كبيراً)'); continue
        box.append(m)
    R.sort(key=b_key); F.sort(key=b_key)
    for m in R[3:] + F[3:]: print('SKIP', m['home'], '×', m['away'], '|', m.get('comp'), '| فائض عن 3')
    R, F = R[:3], F[:3]
    for m in R: print('CAND', 'نتيجة', f"{m['home']} {m['sh']}-{m['sa']} {m['away']}", '|', m['comp'], '| فئة', b_tier(m))
    for m in F: print('CAND', 'موعد', f"{m['home']} × {m['away']}", m['k'].strftime('%H:%M'), 'مكة |', m['comp'], '| فئة', b_tier(m))
    if len(R) + len(F) < 2: print('NO_BULLETIN', 'أقل من عنصرين يستحقان', len(R) + len(F)); sys.exit(5)
    hero = min(R + F, key=b_key); hc_ = (hero.get('comp') or '').split(' - ')[0].strip()   # اسم البطولة بلا «الجولة»
    if hero['state'] == 'RESULT':
        hook = f"{hero['home']} ضد {hero['away']}… {hero['sh']}-{hero['sa']} في {hc_}!"
        spot = None   # لا سياق موثّق للنتيجة = تُحذف فقرة 32–42 (لا اختلاق)
    else:
        hook = f"{hero['home']} ضد {hero['away']}… اليوم {hero['k'].strftime('%H:%M')} بتوقيت مكة في {hc_}!"
        spot = f"{hero['home']} يواجه {hero['away']} في {hc_}، اليوم {hero['k'].strftime('%H:%M')} بتوقيت مكة"
    title = f"{hook} 🔥 | نشرة AZ SPORT اليوم #Shorts"
    if len(title) > 100: title = f"{hero['home']} ضد {hero['away']}… " + (f"{hero['sh']}-{hero['sa']}" if hero['state'] == 'RESULT' else f"اليوم {hero['k'].strftime('%H:%M')} مكة") + " 🔥 | نشرة AZ SPORT اليوم #Shorts"
    print('HERO', hook); print('HOOK', hook); print('TITLE', title)
    def card(m):
        r = m['state'] == 'RESULT'
        return {'comp': ('أمس · ' if r else 'اليوم · ') + m['comp'], 'res': r, 'hot': m is hero,
                'home': {'n': m['home'], 'img': crest(m['hc'], cdir, m['home'])}, 'away': {'n': m['away'], 'img': crest(m['ac'], cdir, m['away'])},
                'center': f"{m['sa']} - {m['sh']}" if r else m['k'].strftime('%H:%M'), 'note': ('بالترجيح' if m.get('extra') else 'انتهت') if r else ''}
    RC, FC = [card(m) for m in R], [card(m) for m in F]
    hold = lambda cs: max(4.5, sum(4.0 if c['res'] else 6.0 for c in cs))   # ≈4 ث للنتيجة و6 ث للموعد (مواصفة 04:35) (35–45 ث بلا حشو)
    pages = [{'cards': RC + FC, 'hold': hold(RC + FC)}] if len(RC) + len(FC) <= 3 else [p for p in ({'cards': RC, 'hold': hold(RC)}, {'cards': FC, 'hold': hold(FC)}) if p['cards']]
    if spot: pages.append({'cards': [card(hero)], 'hold': 5.0, 'cap': spot})
    allc = RC + FC
    miss = [t['n'] for c in allc for t in (c['home'], c['away']) if not t['img']]
    if miss: print('MISSING_CRESTS', ' | '.join(miss)); sys.exit(3)
    lo = sorted({t['n'] for c in allc for t in (c['home'], c['away']) if 'crests_hd' not in t['img']})
    if lo: print('LOWRES_CRESTS', json.dumps(lo, ensure_ascii=False)); sys.exit(4)
    hc = card(hero)
    voice = HERE / 'voice/bulletin.wav'   # صوت ثابت مسجّل: «نشرة اليوم من AZ SPORT» (لا قارئ آلي لأسماء الفرق)
    if not voice.exists():
        print('VOICE_MISSING', 'voice/bulletin.wav — يُرندر بالموسيقى والمؤثرات فقط')
        voice = pathlib.Path(out + '.silence.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '1', str(voice)], check=True)
    seg = {'bulletin': True, 'title': 'نشرة اليوم', 'sub': label(today), 'voice': str(voice), 'hookText': hook, 'pages': pages, 'matches': allc,
           'hero': {'home': hc['home'], 'away': hc['away'], 'time': hc['center'], 'comp': hero['comp'], 'res': hc['res'], 'day': 'انتهت' if hc['res'] else 'اليوم'}}
    render(seg, out)
    if os.path.getsize(out) > 3_800_000:   # النشرة أطول (≈20–45 ث): ضغط بمعدل محسوب لتبقى ≤3.8MB لأداة الرفع
        d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], capture_output=True, text=True).stdout)
        vb = int(3_500_000 * 8 / d - 96_000); tmp = out + '.small.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out + '.full.mp4', '-c:v', 'libx264', '-preset', 'slow', '-b:v', str(vb), '-maxrate', str(vb), '-bufsize', str(2 * vb), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tmp], check=True)
        os.replace(tmp, out)
    print('OK', out, os.path.getsize(out), 'items', len(allc), 'pages', len(pages), 'day', today.isoformat())

if __name__ == '__main__': main()
