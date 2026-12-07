"""«90 ثانية» — لقطة Grok مخصصة لكل مشهد في الحلقة (طلب محمد 7 ديسمبر: مكتبة تكبر مع كل حلقة).
python3 scene_prompts.py final/ep01.md 01 > grok-scenes-ep01.md
لكل سطر فيه شخصية: الحجم يتناوب (متوسطة/قريبة/واسعة) حتى لا تتكرر الزاوية، المدة 6 أو 10 ث حسب طول الجملة،
والانفعال من ملاحظة الإخراج. البداية والنهاية الثابتتان من grok-shotlist.md.
"""
import re, sys
src, ep = sys.argv[1], sys.argv[2]
rows = []
for l in open(src, encoding='utf-8').read().splitlines():
    if re.match(r'^\| \d+ \|', l):
        rows.append([x.strip().replace('\\|', '|') for x in re.split(r'(?<!\\)\|', l.strip().strip('|'))])
CH = {
 'راشد': dict(code='R', who="Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest", pron='He', base='standing'),
 'كريم': dict(code='K', who="Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer", pron='He', base='seated'),
 'ليان': dict(code='L', who="Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer", pron='She', base='seated'),
 'عمر': dict(code='O', who="Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer", pron='He', base='seated'),
}
ACT = {  # shot-library code -> action
 '1': "thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly",
 '2': "slams the round buzzer with one hand in a quick decisive motion, then looks up alert",
 '3': "speaks a short answer to the host with clear natural lip movement and a small hand gesture",
 '4': "celebrates a correct answer: a quick fist pump and a bright smile, then settles",
 '5': "reacts to a wrong answer: closes eyes briefly, small head shake, rueful half-smile",
 '6': "is shocked: eyes widen, mouth opens, leans back, says one short exclamation",
 '7': "celebrates winning: both arms up, big laugh, then points at the camera",
 '8': "applauds the winner with genuine sportsmanship, nodding and smiling",
 '9': "speaks a short teasing line while turning the head toward a rival, then back to camera",
}
RACT = {
 'R1': "welcomes the audience warmly with open arms, then gestures toward the studio around him while speaking",
 'R2': "presents a question, pointing to a big screen on the left side of the frame while speaking clearly",
 'R3': "announces a correct answer: points toward a contestant, small celebratory fist, one clap",
 'R4': "announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn",
 'R5': "waits in tense silence, hand on chin, eyes moving left and right between contestants, no speaking",
 'R6': "announces the winner: a dramatic pause, then extends one arm toward the winner and celebrates",
 'R7': "delivers a dramatic hook line with energy: raises one index finger, then opens both hands wide",
 'R8': "says goodbye: hand on chest, slight bow, friendly wave, teases the next episode",
 'R9': "introduces the final question seriously, leans slightly forward, raises his index finger slowly, then opens his palm toward the left",
}
MOOD = [('صدمة', 'shocked'), ('ثقة', 'confident'), ('واثق', 'confident'), ('سخري', 'playfully teasing'), ('هدوء', 'calm and composed'), ('هادئ', 'calm and composed'),
        ('حماس', 'energetic'), ('تحسّر', 'disappointed'), ('جدية', 'serious'), ('جدي', 'serious'), ('ترقّب', 'tense'), ('ضحك', 'amused'), ('فرح', 'joyful'), ('تحدٍّ', 'competitive'), ('تحد', 'competitive')]
SIZES = {'R': ["medium-wide full-body shot", "medium shot from the knees up", "medium close-up from the chest up"],
         'C': ["waist-up medium shot", "medium close-up from the chest up", "close-up of the face and shoulders"]}
START = "Static locked-off camera, {size}, no zoom, no camera movement."
END = ("{mouth} {P} stays in place and {pos} whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green "
       "the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.")
out = [f"# «90 ثانية» ح{int(ep)} — لقطة Grok مخصصة لكل مشهد",
       "", "مولّد تلقائياً من السكربت بـ `tools/s90/scene_prompts.py`. لكل مشهد فيه شخصية لقطة خاصة به (حجم يتناوب حتى لا تتكرر الزاوية، ومدة حسب طول الجملة، وانفعال من ملاحظة الإخراج).",
       "يُولَّد بالترتيب مع كل تجدد لحصة Grok، وكل لقطة تُحفظ باسم `ح{ep}-مشهد{n}` في «02 لقطات Grok\\<الشخصية>\\مشاهد الحلقات» وتدخل المكتبة الدائمة.",
       "| المشهد | الشخصية | اللقطة الأساسية | الجملة | المدة | الحالة |", "|---|---|---|---|---|---|"]
blocks = []; k = {'R': 0, 'C': 0}
for r in rows:
    n, sec, tc, who, shot, line, note = r[0], r[1], r[2], r[3], r[4], r[5], r[8] if len(r) > 8 else ''
    if who not in CH: continue
    c = CH[who]; m = re.search(r'([RKLO])(\d)', shot)
    code = m.group(0) if m else c['code'] + '3'
    if c['code'] == 'R': act = RACT.get(code, RACT['R1']); grp = 'R'
    else: act = ACT.get(code[1], ACT['3']); grp = 'C'
    if 'لقطة جديدة' in shot and c['code'] == 'R': act = RACT['R9']
    size = SIZES[grp][k[grp] % 3]; k[grp] += 1
    if code[-1] == '1' and grp == 'C': size = SIZES['C'][1]
    mood = next((en for ar, en in MOOD if ar in note + shot), None)
    silent = (line in ('—', '', 'صمت')) or code in ('R5',) or (grp == 'C' and code[1] in '158' and len(line) < 3)
    dur = 6 if (silent or len(line) < 40) else 10
    mouth = "Mouth stays closed, no speaking." if silent else "Mouth moves naturally as if speaking, clear lip movement."
    P = c['pron']; pos = 'his' if P == 'He' else 'her'
    prompt = " ".join([START.format(size=size), c['who'] + ".", f"{P} {act}" + (f", {mood} mood" if mood else "") + ".",
                       END.format(mouth=mouth, P=P, pos=pos).replace(f"{pos} whole body stays fully inside the frame", f"{pos} whole body stays fully inside the frame" if 'full-body' in size else f"{pos} head and hands stay fully inside the frame")])
    out.append(f"| {n} | {who} | {code} | {line[:50]}{'…' if len(line) > 50 else ''} | {dur} ث | ⏳ |")
    blocks.append(f"### مشهد {n} — {who} ({code}، {dur} ث، {size.split(',')[0]})\nالجملة: {line}\nملاحظة الإخراج: {note}\n```\n{prompt}\n```")
out += ["", "## الأوصاف", ""] + blocks
print("\n".join(out))
