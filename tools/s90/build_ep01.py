"""«90 ثانية» — مونتاج الحلقة 01 «أول صافرة» كاملة من السكربت (final/ep01.md).
python3 build_ep01.py WORK OUT.mp4 [from_scene] [to_scene]
المصادر:
  راشد المتزامن: WORK/lsout/Lxx.mp4 | المتسابقون المتزامنون: WORK/lsout_c/Xnn.mp4
  لقطات الغرف: WORK/booth/<clip>_booth.mp4 و _close.mp4 | لقطات راشد الصامتة: WORK/rsil/<clip>.mp4
  اللوحات: WORK/photo/*.png | الجرافيكس تُولَّد بـ gfx.py | الصوت: shows/90s/audio/mix
قانون التغطية: COVER = {scene: [(t0, t1, source)]} يغطي الصورة بلقطة استوديو/ردّة فعل مع إبقاء الصوت.
"""
import subprocess as sp, sys, os, json, math
sys.path.insert(0, os.path.dirname(__file__)); import gfx
WORK, OUT = sys.argv[1], sys.argv[2]
FROM = int(sys.argv[3]) if len(sys.argv) > 3 else 1
TO = int(sys.argv[4]) if len(sys.argv) > 4 else 999
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MIX = f'{REPO}/shows/90s/audio/mix'
G = f'{WORK}/gfx'; SEG = f'{WORK}/seg'; os.makedirs(G, exist_ok=True); os.makedirs(SEG, exist_ok=True)

def dur(f): return float(sp.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
def run(c): sp.run(c, check=True, stdin=sp.DEVNULL)

# ---- الجرافيكس ----
def png(name, fn, *a, **k):
    p = f'{G}/{name}.png'
    if not os.path.exists(p): fn(*a, p, **k)
    return p
def Q(n, lvl, pts, t): return png(f'q{n}', gfx.question, n, lvl, pts, t)
def SC(k, l, o, hi=None): return png(f's_{k}_{l}_{o}_{hi}', gfx.scores, k, l, o, hi=hi)
def INFO(t, key, title='معلومة'): return png(f'i_{key}', gfx.info, t, title=title)
def NAME(n, side): return png(f'n_{n}_{side}', gfx.nametag, n, side=side)
def LVL(a, b, key): return png(f'l_{key}', gfx.level_card, a, b)
def FL(t, key): return png(f'f_{key}', gfx.flash, t)
def CL(n, t): return png(f'c{n}_{abs(hash(t))%9999}', gfx.clue, n, t)
def WR(t=None): return png(f'w_{t}', gfx.wrong_frame, '', text=t)

# ---- المشاهد: (رقم، نوع، مصدر، مدة/None، جرافيكس[(png,بداية,نهاية)], مؤثرات[(اسم,وقت,dB)]) ----
# الأنواع: R=راشد متزامن، C=متسابق متزامن، B=غرفة صامتة (clip, offset)، S=لقطة مقسومة، P=لوحة/جرافيك، H=راشد صامت، T=شارة، X=أسود→90، E=ختام
q1 = Q(1, 'سهل', 10, 'مين فاز بأول كأس عالم سنة 1930؟'); q2 = Q(2, 'سهل', 10, 'كم متراً تبعد نقطة الجزاء عن خط المرمى؟')
q3 = Q(3, 'سرعة', 10, 'المنتخب الوحيد الذي لعب كل نسخ كأس العالم؟'); q4 = Q(4, 'متوسط', 20, 'البرازيل × الأوروغواي — ماراكانا 1950: كم النتيجة؟')
q5 = Q(5, 'متوسط', 20, 'مين اللاعب؟'); q6 = Q(6, 'متوسط', 20, 'ضربة مرمى تدخل مرمى منفّذها مباشرة: القرار؟')
q7 = Q(7, 'صعب', 30, 'كم هدفاً سجّل سالينكو في مباراة واحدة؟ (1994)'); q8 = Q(8, 'صعب', 30, 'قبل مبابي 2022: مَن سجّل هاتريك في نهائي كأس العالم؟')
q9 = Q(9, 'صعب', 30, 'كم هدفاً سجّل ميسي في سنة 2012؟'); q10 = Q(10, 'الحاسم', 60, 'أول حارس مرمى يفوز بالكرة الذهبية لأفضل لاعب في كأس العالم؟')
ALL = 99
S = [
 (1, 'R', 'L04', None, [(FL('السؤال الحاسم = ضعف النقاط', 'h'), 0, ALL)], [('Hook_Opener', 0, 0)]),
 (2, 'C', 'K10', None, [], [('Low_Boom', 0.05, -2)]),
 (3, 'X', None, 1.0, [], [('Whoosh', 0, 0)]),
 (4, 'T', None, 8.0, [], []),
 (5, 'R', 'L28', None, [(SC(0, 0, 0), 4.0, ALL)], [('Whoosh', 4.0, -3), ('Whoosh', 6.0, -4), ('Whoosh', 8.0, -4)]),
 (6, 'C', 'K03', None, [(NAME('كريم', 'left'), 0, ALL)], []),
 (7, 'C', 'O02', None, [(NAME('عمر', 'right'), 0, ALL)], []),
 (8, 'R', 'L26', None, [(q1, 0.6, ALL)], [('Reveal_Shine', 0.6, 0), ('Ticking_Clock', 1.0, -2)]),
 (9, 'Z', 'K', 2.5, [], [('Buzzer', 2.4, 0)]),
 (10, 'A', 'K06', None, [], []),
 (11, 'R', 'L15', None, [(INFO('شوط 1: كرة الأرجنتين 1–2  •  شوط 2: كرة الأوروغواي 4–2', 'q1'), 2.0, ALL), (SC(10, 0, 0, 'كريم'), 0.3, ALL)], [('Success_Chime', 0, 0), ('UI_Click', 0.3, 0)]),
 (12, 'C', 'K02', None, [], []),
 (13, 'R', 'L10', None, [(q2, 0.4, ALL)], [('Reveal_Shine', 0.4, 0)]),
 (14, 'Z', 'L', 2.5, [], [('Buzzer', 2.4, 0)]),
 (15, 'A', 'Y01', None, [], []),
 (16, 'R', 'L24', None, [(SC(10, 10, 0, 'ليان'), 0.3, ALL), (INFO('صاحب فكرة ضربة الجزاء: الحارس الإيرلندي ويليام ماكروم (1891)', 'q2'), 2.5, ALL)], [('Success_Chime', 0, 0), ('UI_Click', 0.3, 0)]),
 (17, 'C', 'O04', None, [], [('Comedy_2s', 0.6, -4)]),
 (18, 'R', 'L09', None, [(q3, 0.3, ALL)], [('Whoosh', 0, 0), ('Countdown_Beeps_5s', 0.6, -3)]),
 (19, 'Z', 'K', 2.5, [], [('Buzzer', 2.4, 0)]),
 (20, 'A', 'K01', None, [], []),
 (21, 'R', 'L12', None, [(SC(20, 10, 0, 'كريم'), 0.3, ALL)], [('Success_Chime', 0, 0), ('UI_Click', 0.3, 0)]),
 (22, 'B', ('O1', 1.0), 2.0, [(SC(20, 10, 0), 0, ALL)], []),
 (23, 'P', 'wide', 2.0, [(LVL('المتوسط', '20 نقطة', 'm'), 0.1, ALL)], [('Whoosh', 0, 0)]),
 (24, 'R', 'L23', None, [(q4, 0.5, ALL)], [('Reveal_Shine', 0.5, 0), ('Ticking_Clock', 1.0, -2)]),
 (25, 'Z', 'O', 2.5, [], [('Buzzer', 2.4, 0)]),
 (26, 'A', 'O01', None, [], []),
 (27, 'R', 'L16', None, [(SC(20, 10, 20, 'عمر'), 0.3, ALL), (INFO('لا نهائي في 1950 — مجموعة نهائية، والبرازيل يكفيها التعادل', 'q4'), 2.5, ALL)], [('Omar_Gold_Shimmer', 0, 0), ('UI_Click', 0.3, 0)]),
 (28, 'C', 'O09', None, [], []),
 (29, 'R', 'L25', None, [(q5, 0.5, ALL)], [('Reveal_Shine', 0.5, 0)]),
 (30, 'S', ('L1', 'K1'), 3.0, [(CL(1, 'سجّل برأسه مرتين في نهائي كأس عالم'), 0.2, ALL)], [('Reveal_Shine', 0.2, -2)]),
 (31, 'B', ('O1', 3.0), 3.0, [(CL(1, 'سجّل برأسه مرتين في نهائي كأس عالم'), 0, ALL), (CL(2, 'وبعد 8 سنين سجّل ركلة جزاء في نهائي ثانٍ'), 0.2, ALL)], [('Reveal_Shine', 0.2, -2)]),
 (32, 'Z', 'L', 2.5, [], [('Buzzer', 2.4, 0)]),
 (33, 'A', 'Y04', None, [], []),
 (34, 'R', 'L14', None, [(SC(20, 30, 20, 'ليان'), 0.3, ALL), (CL(3, 'وطُرد في نفس المباراة'), 2.0, ALL)], [('Success_Chime', 0, 0), ('UI_Click', 0.3, 0)]),
 (35, 'C', 'K04', None, [], []),
 (36, 'C', 'Y02', None, [], []),
 (37, 'R', 'L06', None, [(q6, 0.5, ALL)], [('Reveal_Shine', 0.5, 0), ('Ticking_Clock', 1.0, -2)]),
 (38, 'Z', 'K', 2.5, [], [('Buzzer', 2.4, 0)]),
 (39, 'A', 'K05', None, [], []),
 (40, 'R', 'L22', None, [(WR('ارتداد — 10 نقاط'), 0, ALL)], [('Failure_Stinger_2s', 0, 0), ('Countdown_Beeps_5s', 0.8, -4)]),
 (41, 'Z', 'O', 2.5, [], [('Buzzer', 2.4, 0)]),
 (42, 'A', 'O06', None, [], []),
 (43, 'R', 'L13', None, [(SC(20, 30, 30, 'عمر'), 0.3, ALL)], [('Omar_Gold_Shimmer', 0, 0), ('UI_Click', 0.3, 0)]),
 (44, 'B', ('K5', 1.0), 2.0, [], []),
 (45, 'P', 'wide', 2.0, [(LVL('الصعب', '30 نقطة', 'h'), 0.1, ALL)], [('Riser', 0, 0), ('Whoosh', 1.4, -2)]),
 (46, 'R', 'L01', None, [(q7, 0.5, ALL)], [('Reveal_Shine', 0.5, 0), ('Ticking_Clock', 1.0, -2)]),
 (47, 'B', ('L1', 1.0), 2.0, [(q7, 0, ALL)], []),
 (48, 'Z', 'L', 2.5, [], [('Buzzer', 2.4, 0)]),
 (49, 'A', 'Y03', None, [], []),
 (50, 'R', 'L07', None, [(SC(20, 60, 30, 'ليان'), 0.3, ALL)], [('Success_Chime', 0, 0), ('UI_Click', 0.3, 0)]),
 (51, 'C', 'O10', None, [], []),
 (52, 'R', 'L05', None, [(q8, 0.5, ALL)], [('Reveal_Shine', 0.5, 0), ('Ticking_Clock', 1.0, -2)]),
 (53, 'Z', 'K', 2.5, [], [('Buzzer', 2.4, 0)]),
 (54, 'A', 'K08', None, [], []),
 (55, 'R', 'L17', None, [(SC(50, 60, 30, 'كريم'), 0.3, ALL)], [('Success_Chime', 0, 0), ('UI_Click', 0.3, 0)]),
 (56, 'B', ('K4', 0.5), 2.0, [], []),
 (57, 'R', 'L08', None, [(q9, 0.5, ALL)], [('Reveal_Shine', 0.5, 0), ('Ticking_Clock', 1.0, -2)]),
 (58, 'Z', 'O', 2.5, [], [('Buzzer', 2.4, 0)]),
 (59, 'A', 'O05', None, [], []),
 (60, 'R', 'L21', None, [(WR('ارتداد — 15 نقطة'), 0, ALL)], [('Failure_Stinger_2s', 0, 0)]),
 (61, 'Z', 'K', 2.5, [], [('Buzzer', 2.4, 0)]),
 (62, 'A', 'K12', None, [], []),
 (63, 'R', 'L27', None, [(SC(65, 60, 30, 'كريم'), 0.3, ALL)], [('Success_Chime', 0, 0), ('UI_Click', 0.3, 0)]),
 (64, 'C', 'O07', None, [], []),
 (65, 'B', ('GT', 1.0), 4.0, [(SC(65, 60, 30), 0, ALL)], []),
 (66, 'R', 'L20', None, [(FL('السؤال الحاسم = ضعف النقاط', 'd'), 0.2, 2.2), (SC(65, 60, 30), 2.2, ALL)], [('Low_Boom', 0, -1)]),
 (67, 'R', 'L02', None, [(q10, 0.5, ALL)], [('Reveal_Shine', 0.5, 0), ('Countdown_Beeps_5s', 1.5, -3)]),
 (68, 'Z', 'K', 2.5, [], [('Buzzer', 2.4, 0)]),
 (69, 'A', 'K07', None, [], []),
 (70, 'R', 'L19', None, [(WR('−20'), 0, ALL), (SC(45, 60, 30, 'كريم'), 0.8, ALL)], [('Failure_Stinger_2s', 0, 0)]),
 (71, 'B', ('L1', 1.0), 2.0, [(q10, 0, ALL)], []),
 (72, 'Z', 'O', 2.5, [], [('Buzzer', 2.4, 0)]),
 (73, 'A', 'O03', None, [], []),
 (74, 'B', ('GTRI', 0.0), 3.0, [], []),  # مراجعة 8 ديسمبر: توتر قريب لكل متسابق قبل الحاسم (KT/L1/OT)
 (75, 'R', 'L11', None, [(SC(45, 60, 90, 'عمر'), 0.3, ALL)], [('Omar_Gold_Shimmer', 0, 0), ('Impact_trimmed', 0.1, -4)]),
 (76, 'C', 'K11', None, [], []),
 (77, 'R', 'L03', None, [(SC(45, 60, 90, 'عمر'), 0, ALL)], []),
 (78, 'B', ('GV', 7.0), 3.0, [], []),
 (79, 'C', 'O08', None, [], []),
 (80, 'C', 'Y05', None, [], []),
 (81, 'C', 'K09', None, [], []),
 (82, 'R', 'L18', None, [('__STAND1__', 0.2, 1.3), ('__STAND2__', 1.3, 2.4), ('__STAND__', 2.4, 6.4)], [('UI_Click', 0.2, -6), ('UI_Click', 1.3, -6), ('Omar_Gold_Shimmer', 2.4, -2)]),  # الترتيب النهائي قبل الوداع
 (83, 'E', None, 5.0, [], []),
]
TIMER = {n: at for n, kind, src, d, gf, fx in S for name, at, db in fx if name == 'Ticking_Clock'}
# الخلفيات الموسيقية: (من مشهد، إلى مشهد، ملف، dB) — خلفية واحدة في اللحظة، ودَكّ تحت الكلام
BEDS = [(4, 4, '90S_01_Main_Signature_Theme', 0), (5, 22, '90S_02_Host_Bed', -6), (23, 44, '90S_10_Game_Mode_Bed', -7),
        (45, 64, '90S_08_Quiz_Battle_Bed', -7), (65, 74, '90S_03_Suspense', -5), (75, 76, '90S_11_Final_Showdown', -4),
        (77, 78, '90S_05_Victory', -2), (79, 82, '90S_02_Host_Bed', -8), (83, 83, '90S_01_Main_Signature_Theme', 0)]
COVER = json.load(open(f'{WORK}/cover.json')) if os.path.exists(f'{WORK}/cover.json') else {}

_rot = -1
COVUSED = {}
PRESS = {'K': 3.6, 'L': 3.4, 'O': 2.7}
ZMAX = {'K': 3.3, 'L': 3.1, 'O': 3.0}
ZC = {'K': (300, 585), 'L': (585, 570), 'O': (1612, 585)}   # مراكز غرف المتسابقين في اللقطة العامة
GPRESS = {'K': 5.25, 'L': 5.5, 'O': 4.25, 'O2': 4.5}   # لحظة الضغط في اللقطات الجماعية GK/GL/GO          # لحظة لمس الزر في لقطات X2 (ثانية)
DL = '/mnt/user-data/uploads/Downloads'
# الصفقات (من صوت Grok الأصلي + المعاينة): أزمنة داخل اللقطة الخام
CLAPS = {'R3': [4.26], 'R6': [9.09, 9.38, 9.66], 'O7': [5.38, 5.98, 6.27, 6.59, 7.04, 7.36, 7.62, 7.90, 8.22, 8.54, 8.86, 9.22, 9.57, 9.95]}
CLIPDUR = {'R3': 6.042, 'R6': 10.042}
CLAPS.update({'GCK': [2.98, 3.30, 3.65, 3.97, 4.26, 4.54], 'GCO': [6.98, 7.97], 'GCL': [4.06, 7.49, 7.84, 8.06, 8.29, 8.67, 9.02, 9.31, 9.60, 9.95]})
RMAP = {l.split('\t')[0]: l.split('\t')[1] for l in open(f'{WORK}/map.tsv').read().strip().split('\n')}
V = "fps=25,scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p"
REUSE = bool(os.environ.get('REUSE'))
def seg(n, kind, src, d, gfxs):
    _sm = {'__STAND1__': ('stand1', 1), '__STAND2__': ('stand2', 2), '__STAND__': ('standings', 3)}
    gfxs = [((png(_sm[p][0], lambda q, kk=_sm[p][1]: _stand(q, kk)) if p in _sm else p), a, b) for p, a, b in gfxs]
    out = f'{SEG}/{n:03d}.mp4'
    voice = None; ins = []; vf = None
    if kind == 'R':
        ins = ['-i', f'{WORK}/lsout/{src}.mp4']; voice = f'{WORK}/lsout/{src}.mp4'
        d = dur(voice); vf = f"[0:v]{V}[v0]"  # ملاحظة محمد: كاميرا ثابتة تماماً (لا حركة رقمية على لقطات الكلام)
    elif kind == 'C':
        ins = ['-i', f'{WORK}/lsout_c/{src}.mp4']; voice = ins[1]; d = dur(voice); vf = f"[0:v]{V}[v0]"
    elif kind == 'A':  # ملاحظة محمد 7: من لحظة الضغط حتى الإجابة في لقطة واحدة متواصلة (KPA/LPA/OPA بعد مزامنة الشفاه، tools/s90/finish_pa.py)
        ins = ['-i', f'{WORK}/lsout_a/{src}.mp4']; voice = ins[1]; d = dur(voice); vf = f"[0:v]{V}[v0]"
    elif kind == 'B':
        clip, off = src; bf = f'{WORK}/booth/{clip}.mp4' if clip.startswith('G') else f'{WORK}/booth/{clip}_booth.mp4'; ins = ['-ss', str(off), '-t', str(d), '-i', bf]; vf = f"[0:v]{V}[v0]"
    elif kind == 'S':
        a, b = src
        ins = ['-ss', '1', '-t', str(d), '-i', f'{WORK}/booth/{a}_booth.mp4', '-ss', '1', '-t', str(d), '-i', f'{WORK}/booth/{b}_booth.mp4']
        vf = f"[0:v]fps=25,crop=960:1080:497:0[a];[1:v]fps=25,crop=960:1080:497:0[b];[a][b]hstack,drawbox=x=957:y=0:w=6:h=1080:color=0x8A5CFF:t=fill,setsar=1,format=yuv420p[v0]"
    elif kind == 'Z':  # ملاحظة محمد: الكل يتسابق في لقطة ثابتة، والكاميرا (رقمياً) تقترب ببطء ممن يسبق بالسكربت
        P = src[0]; t_hit = 2.4
        offs = {k: (PRESS[k] - t_hit if k == P else PRESS[k] - t_hit - 0.45) for k in 'KLO'}
        allv = f'{SEG}/{n:03d}_all.mp4'
        if not (REUSE and os.path.exists(allv)): run(['python3', os.path.join(os.path.dirname(__file__), 'comp_all.py'), f'{WORK}/photo/plate_Cam_Host.png', allv, str(d),
             f'{DL}/g_K2.mp4', str(offs['K']), f'{DL}/g_L2.mp4', str(offs['L']), f'{DL}/g_O2.mp4', str(offs['O'])])
        cx, cy = ZC[P]; T = min(d - 0.3, t_hit - 0.2); F = int(d * 25); TF = int(T * 25)
        e = f"(3*pow(min(1\\,on/{TF})\\,2)-2*pow(min(1\\,on/{TF})\\,3))"          # تباطؤ ناعم حتى لحظة الضغط
        zm = ZMAX[P]
        z = f"(1+{zm - 1}*{e})"
        ins = ['-i', allv]
        vf = (f"[0:v]scale=3840:2160:flags=lanczos,zoompan=z='{z}':x='(1920+({cx*2}-1920)*{e})-iw/zoom/2':y='(1080+({cy*2}-1080)*{e})-ih/zoom/2':"
              f"d=1:s=1920x1080:fps=25,unsharp=5:5:0.5,setsar=1,format=yuv420p[v0]")
    elif kind == 'H':
        ins = ['-t', str(d), '-i', f'{WORK}/rsil/{src}.mp4']; vf = f"[0:v]{V}[v0]"
    elif kind == 'P':
        ins = ['-loop', '1', '-t', str(d), '-i', f'{WORK}/photo/plate_Cam_Host_empty.png' if os.path.exists(f'{WORK}/photo/plate_Cam_Host_empty.png') else f'{WORK}/photo/plate_Cam_Host.png']
        vf = f"[0:v]scale=1920:1080,fps=25,setsar=1,format=yuv420p[v0]"
    elif kind == 'X':
        ins = ['-loop', '1', '-t', str(d), '-i', f'{WORK}/black.png']; vf = f"[0:v]scale=1920:1080,fps=25,setsar=1,format=yuv420p[v0]"
    elif kind == 'T':  # ملاحظة محمد 8: الكرة تُركل وتركّب الشعار على نبضات الشارة (tools/logo3d/s90_logo.py kick)
        ins = ['-t', str(d), '-i', f'{WORK}/logo_kick.mp4']
        t1 = png('title', lambda p: _title(p))
        ins += ['-loop', '1', '-t', str(d), '-i', t1]
        vf = (f"[0:v]{V},tpad=stop_mode=clone:stop_duration=1[bg];"
              f"[1:v]format=rgba,fade=t=in:st=5.2:d=0.6:alpha=1[tt];[bg][tt]overlay,fade=t=out:st={d-0.4}:d=0.4,setsar=1,format=yuv420p[v0]")
    elif kind == 'E':
        t1 = png('endcard', lambda p: _end(p))
        ins = ['-ss', '7.0', '-i', f'{WORK}/logo_kick.mp4', '-loop', '1', '-t', str(d), '-i', t1]
        vf = f"[0:v]{V},tpad=stop_mode=clone:stop_duration={d},trim=0:{d},gblur=sigma=14,eq=brightness=-0.42[bg];[1:v]format=rgba[tt];[bg][tt]overlay,fade=t=in:d=0.6,fade=t=out:st={d-1}:d=1,setsar=1,format=yuv420p[v0]"
    # التغطية (قانون محمد): استبدال الصورة في مقاطع زمنية مع بقاء الصوت
    k = 1 + (1 if kind in ('S', 'T', 'E') else 0)
    last = 'v0'
    cov = list(COVER.get(str(n), []))
    isq = any(os.path.basename(p).startswith('q') for p, a, b in gfxs)
    if kind == 'R' and isq:  # قرار محمد: أمام السؤال يظهر كل المتسابقين
        cov = [(t0, t1, 'ALL_think@' + o.split('@')[1] if '@' in o else 'ALL_think@1') for t0, t1, o in cov] or \
              [(round(d * 0.5, 2), round(min(d - 0.25, d * 0.5 + 3.4), 2), ['GH@2', 'ALL_think@1'][n % 2])]
    elif kind == 'R' and d > 5.5 and not cov:  # جمل راشد الطويلة: لقطات استماع وتنويع (مراجعة: تكرار راشد أمام الشعار)
        global _rot; _rot = (_rot + 1) % 3
        LIS = ['K1_booth@1.5', 'L1_booth@1.5', 'O1_booth@1.5']
        cov = [(round(d * 0.36, 2), round(d * 0.36 + 2.0, 2), LIS[_rot])]
        if d > 9.5: cov.append((round(d * 0.72, 2), round(min(d - 0.4, d * 0.72 + 1.8), 2), ['GH@3', 'ALL_think@2'][n % 2]))
    COVUSED[n] = cov
    for j, (t0, t1, csrc) in enumerate(cov):
        clip, off = csrc.split('@') if '@' in csrc else (csrc, '0')
        ins += ['-ss', off, '-i', f'{WORK}/booth/{clip}.mp4']
        vf += f";[{k}:v]{V},setpts=PTS-STARTPTS+{t0}/TB[cv{j}];[{last}][cv{j}]overlay=enable='between(t,{t0},{t1})':eof_action=pass[c{j}]"
        last = f'c{j}'; k += 1
    for j, (p, a, b) in enumerate(gfxs):
        b = min(b, d)
        ins += ['-loop', '1', '-t', str(d), '-i', p]
        vf += f";[{k}:v]format=rgba,fade=t=in:st={a}:d=0.25:alpha=1[g{j}];[{last}][g{j}]overlay=enable='between(t,{a},{b})'[o{j}]"
        last = f'o{j}'; k += 1
    # عدّاد مرئي (مراجعة Gemini/ChatGPT: «العداد شغّال» بلا عدّاد): يبدأ مع صوت الساعة ويعدّ من 10، ويحمرّ في آخر 3 ثوانٍ
    tt = TIMER.get(n)
    if tt is not None:
        FONT = os.path.join(REPO, 'tools', 'tiktok', 'fonts', 'Cairo.ttf').replace(':', '\\:')
        num = f"%{{eif\\:max(0\\,10-floor(t-{tt}))\\:d}}"
        en = f"gte(t\\,{tt})"
        hot = f"gte(t\\,{tt}+7)"
        vf += (f";[{last}]drawbox=x=48:y=40:w=184:h=184:color=0x0B1030@0.88:t=fill:enable='{en}',"
               f"drawbox=x=48:y=40:w=184:h=184:color=0x6E3BFF@0.95:t=6:enable='{en}*not({hot})',"
               f"drawbox=x=48:y=40:w=184:h=184:color=0xFF2D7A@1:t=6:enable='{hot}',"
               f"drawtext=fontfile='{FONT}':text='{num}':fontsize=116:fontcolor=0xE8ECF5:x=48+(184-tw)/2:y=40+(184-th)/2-8:enable='{en}*not({hot})',"
               f"drawtext=fontfile='{FONT}':text='{num}':fontsize=126:fontcolor=0xFF2D7A:x=48+(184-tw)/2:y=40+(184-th)/2-8:enable='{hot}'[tm]")
        last = 'tm'
    if voice:
        ins += ['-i', voice]; af = f"[{k}:a]aresample=48000,apad,atrim=0:{d}[a]"
    else:
        ins += ['-f', 'lavfi', '-t', str(d), '-i', 'anullsrc=r=48000:cl=stereo']; af = f"[{k}:a]atrim=0:{d}[a]"
    fc = vf + f";[{last}]trim=0:{d},setpts=PTS-STARTPTS[v];" + af
    if REUSE and os.path.exists(out) and kind not in ('T', 'E', 'X'): return out, dur(out)  # REUSE=1: إعادة استخدام المقاطع الجاهزة
    run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-t', str(d),
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-r', '25', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2', out])
    return out, dur(out)

def _title(p):
    from PIL import Image
    img = gfx._canvas(); gfx._panel(img, (610, 950, 1310, 1050), border=gfx.VIOLET, alpha=225, r=30); gfx._text(img, (960, 1000), 'الحلقة 1 — «أول صافرة»', 48); gfx._text(img, (960, 50), 'AZ SPORT ORIGINAL', 34, fill=(200, 190, 255))
    img.save(p)
def _stand(p, k=3):
    img = gfx._canvas(); gfx._panel(img, (560, 250, 1360, 830), border=gfx.VIOLET, alpha=230, r=36)
    gfx._text(img, (960, 330), 'الترتيب النهائي', 64, fill=(200, 190, 255))
    rows = [('عمر', 90, (245, 182, 66), '🏆'), ('ليان', 60, (34, 211, 255), ''), ('كريم', 45, (47, 107, 255), '')]
    for i, (nm, pts, col, _) in enumerate(rows):
        if i < 3 - k: continue   # كشف متدرج: الثالث ثم الثاني ثم الأول
        y = 450 + i * 120
        gfx._panel(img, (640, y - 48, 1280, y + 48), border=col, alpha=235, r=24, glow=(i == 0))
        gfx._text(img, (1180, y), f'{i + 1}', 54, fill=col); gfx._text(img, (960, y), nm, 58)
        gfx._text(img, (740, y), str(pts), 58, fill=col)
    if k == 3: gfx._text(img, (960, 790), 'الفائز: عمر', 44, fill=gfx.MAG)
    img.save(p)
def _end(p):
    img = gfx._canvas(); gfx._text(img, (960, 470), '90 ثانية', 140, fill=gfx.WHITE, stroke=2); gfx._text(img, (960, 610), 'الحلقة الجاية على', 50, fill=(200, 190, 255))
    gfx._text(img, (960, 690), 'azsport.net', 72, fill=gfx.MAG); gfx._text(img, (960, 1000), 'AZ SPORT', 36, fill=(180, 180, 200)); img.save(p)
gfx_png_old = png
def png(name, fn, *a, **k):  # noqa — نسخة تقبل دوالّ بلا وسائط إضافية
    p = f'{G}/{name}.png'
    if not os.path.exists(p): fn(*a, p, **k)
    return p

segs = []; t = 0.0; starts = {}
for n, kind, src, d, gf, fx in S:
    if n < FROM or n > TO: continue
    f, dd = seg(n, kind, src, d, gf); segs.append(f); starts[n] = (t, dd); t += dd
    print(f'scene {n:02d} {kind} {dd:5.2f}s  @ {starts[n][0]:6.2f}', flush=True)
total = t
lst = f'{SEG}/list.txt'; open(lst, 'w').write(''.join(f"file '{s}'\n" for s in segs))
run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', f'{SEG}/joined.mov'])

# ---- خلفيات قابلة للتكرار بلا فجوات (مراجعة: صمت عند 3:54 و4:04 و5:56 — ذيل التلاشي في آخر كل مقطوعة كان يتكرر) ----
def bed_loop(name):
    out = f'{WORK}/beds/{name}_loop.wav'; os.makedirs(f'{WORK}/beds', exist_ok=True)
    if os.path.exists(out): return out
    src = f'{MIX}/{name}.mp3'; D = dur(src)
    raw = sp.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
    import array; a = array.array('h', raw); w = 2000
    lv = [20 * math.log10(max(1e-9, (sum(x * x for x in a[i:i + w]) / w) ** 0.5 / 32768)) for i in range(0, len(a) - w + 1, w)]
    ref = sorted(lv)[len(lv) // 2]; L = D
    for i in range(len(lv) - 1, -1, -1):
        if lv[i] >= ref - 6: L = min(D, (i + 1) * w / 8000); break
    L = max(2.0, L - 0.3); n = max(2, int(120 / L) + 1); X = min(0.5, L / 4)
    ins_, fc_ = [], []
    for i in range(n): ins_ += ['-t', f'{L:.3f}', '-i', src]
    cur = '0:a'
    for i in range(1, n):
        fc_.append(f'[{cur}][{i}:a]acrossfade=d={X:.2f}:c1=tri:c2=tri[x{i}]'); cur = f'x{i}'
    run(['ffmpeg', '-v', 'error', '-y', *ins_, '-filter_complex', ';'.join(fc_), '-map', f'[{cur}]', '-ar', '48000', '-ac', '2', out])
    return out

# ---- المزج النهائي: حوار + خلفية واحدة مدكوكة + مؤثرات ----
ins = ['-i', f'{SEG}/joined.mov']; parts = []; k = 1
for a, b, name, db in BEDS:
    sc = [n for n in starts if a <= n <= b]
    if not sc: continue
    t0 = starts[min(sc)][0]; t1 = starts[max(sc)][0] + starts[max(sc)][1]; L = t1 - t0
    ins += ['-stream_loop', '-1', '-i', bed_loop(name)]
    parts.append(f"[{k}:a]aresample=48000,atrim=0:{L:.3f},afade=t=in:d=0.4,afade=t=out:st={max(0, L-0.8):.3f}:d=0.8,volume={db}dB,adelay={int(t0*1000)}|{int(t0*1000)}[m{k}]"); k += 1
mus = [p.split('[')[-1][:-1] for p in parts]
def claps_for(n, kind, src, d):
    out = []
    if kind == 'R' and RMAP.get(src) in CLAPS:
        c = RMAP[src]; CD = CLIPDUR[c]; ts = CLAPS[c] + [2 * CD - t for t in CLAPS[c]]
        out = [t for t in ts if 0 < t < d - 0.05]
    elif kind == 'B' and src[0] in CLAPS:
        out = [t - src[1] for t in CLAPS[src[0]] if 0 < t - src[1] < d - 0.05]
    cv = COVUSED.get(n, [])
    out = [t for t in out if not any(a <= t <= b for a, b, _ in cv)]
    for a, b, csrc in cv:  # صفقات داخل لقطات التغطية نفسها
        c, off = (csrc.split('@') + ['0'])[:2]
        out += [a + tc - float(off) for tc in CLAPS.get(c, []) if a <= a + tc - float(off) <= b]
    return sorted(out)
for n, kind, src, d, gf, fx in S:
    if n not in starts: continue
    fx = list(fx) + [(f'Clap_{1 + i % 3}', round(t - 0.02, 3), -3) for i, t in enumerate(claps_for(n, kind, src, starts[n][1]))]
    for name, at, db in fx:
        tt = starts[n][0] + at
        ins += ['-i', f'{MIX}/{name}.mp3']
        lim = 4.0 if name == 'Ticking_Clock' else 8.0
        parts.append(f"[{k}:a]aresample=48000,atrim=0:{min(lim, starts[n][1]-at+0.6):.3f},afade=t=out:st={max(0, min(lim, starts[n][1]-at+0.6)-0.3):.3f}:d=0.3,volume={db}dB,adelay={int(tt*1000)}|{int(tt*1000)}[x{k}]"); k += 1
# ملاحظة محمد (8 ديسمبر 06:50): من يضحك أو يحتفل أو يتحسر في الخلفية يُسمع صوته — صوت Grok الأصلي للقطة نفسها
# (ضحكة كل شخصية بصوتها وتوقيتها)، مخففاً تحت صوت راشد. للقطات الغرف واللقطات الجماعية في التغطية ومشاهد B.
AMB_DB = -1
def amb_src(clip):
    clip = clip.replace('_booth', '')
    if clip.startswith('G'): return f'{WORK}/booth/{clip}.mp4'
    p = f'{DL}/g_{clip}.mp4'
    return p if os.path.exists(p) else None
for n, kind, src, d, gf, fx in S:
    if n not in starts: continue
    t0n, dn = starts[n]; pieces = []
    if kind == 'B': pieces.append((0.0, dn, src[0], float(src[1])))
    for a, b, csrc in COVUSED.get(n, []):
        c, off = (csrc.split('@') + ['0'])[:2]; pieces.append((a, b, c, float(off)))
    for a, b, c, off in pieces:
        f_ = amb_src(c)
        if not f_ or b - a < 0.3: continue
        L = b - a; tt = t0n + a
        ins += ['-ss', f'{off:.3f}', '-t', f'{L:.3f}', '-i', f_]
        parts.append(f"[{k}:a]aresample=48000,highpass=f=140,lowpass=f=8000,afade=t=in:d=0.12,afade=t=out:st={max(0, L-0.25):.3f}:d=0.25,"
                     f"volume={AMB_DB}dB,adelay={int(tt*1000)}|{int(tt*1000)}[x{k}]"); k += 1
sfx = [p.split('[')[-1][:-1] for p in parts if p.endswith(f'[x{p.split("[x")[-1]}') or '[x' in p.split(';')[-1]]
sfx = [p.split('[')[-1][:-1] for p in parts if p.split('[')[-1].startswith('x')]
fc = ';'.join(parts)
fc += f";[0:a]aresample=48000,asplit[dlg][key]"
fc += f";{''.join('['+m+']' for m in mus)}amix=inputs={len(mus)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f}[bed]"
fc += f";[bed]asplit[bA][bB];[bA][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400[bD];[bB]volume=-15dB[bF];[bD][bF]amix=inputs=2:normalize=0[bedd]"  # أرضية موسيقية لا تختفي (مراجعة: فجوات صامتة)
fc += f";{''.join('['+x+']' for x in sfx)}amix=inputs={len(sfx)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f}[fx]" if sfx else f";anullsrc=r=48000:cl=stereo,atrim=0:{total:.3f}[fx]"
fc += f";[dlg][bedd][fx]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=9,alimiter=limit=0.84[aout]"
run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', fc, '-map', '0:v', '-map', '[aout]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
     '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-t', f'{total:.3f}', OUT])
json.dump({str(k): v for k, v in starts.items()}, open(f'{SEG}/starts.json', 'w'))
print('ok', OUT, round(total, 2))
