"""«90 ثانية» — اللقطة العامة بالمتسابقين الثلاثة في غرفهم (قرار محمد 8 ديسمبر: أمام السؤال يظهر الجميع ويحاولون الضغط، والمرتَّب له بالسكربت يضغط أولاً).
python3 comp_all.py plate.png out.mp4 dur K_clip K_off L_clip L_off O_clip O_off
كل لقطة Grok خضراء (1280x704 مع مكتبها) تُصغَّر وتوضع في غرفتها، ثم تُعاد لوحة الاسم/المكتب الأمامي من اللقطة فوقها.
"""
import subprocess as sp, sys
plate, out, dur = sys.argv[1], sys.argv[2], sys.argv[3]
K, Ko, L, Lo, O, Oo = sys.argv[4:10]
S = 0.25; CX0, CX1 = 340, 940
CW = int((CX1 - CX0) * S) // 2 * 2; CH = int(704 * S) // 2 * 2
# (مركز الزر x، أعلى المكتب y، صندوق المكتب الأمامي للإعادة x0,y0,w,h، لون الإطار)
B = {'K': (285, 622, (200, 612, 182, 160), '0x2F7BFF'),
     'L': (580, 607, (495, 598, 168, 150), '0x22D8FF'),
     'O': (1615, 622, (1522, 612, 186, 160), '0xFFB020')}
ins = ['-loop', '1', '-t', dur, '-i', plate]
for c, off in ((K, Ko), (L, Lo), (O, Oo)): ins += ['-ss', off, '-t', dur, '-i', c]
fc = "[0:v]fps=25,split=4[bg][ck][cl][co];"
last = 'bg'
for i, key in enumerate('KLO'):
    cx, top, (x0, y0, w, h), col = B[key]
    ox = cx - CW // 2; oy = top - int(565 * S)
    fc += (f"[{i+1}:v]fps=25,crop={CX1-CX0}:704:{CX0}:0,scale={CW}:{CH}:flags=lanczos,chromakey=0x16A032:0.13:0.06,"
           f"despill=type=green:mix=0.7:expand=0.15,format=rgba,eq=brightness=-0.06:saturation=0.9:gamma=0.95,"
           f"colorbalance=bs=0.08:bm=0.05,format=rgba[p{key}];"
           f"[{last}][p{key}]overlay={ox}:{oy}:shortest=1[s{key}];")
    last = f's{key}'
for key, cs in (('K', 'ck'), ('L', 'cl'), ('O', 'co')):
    x0, y0, w, h = B[key][2]
    fc += f"[{cs}]crop={w}:{h}:{x0}:{y0}[d{key}];[{last}][d{key}]overlay={x0}:{y0}:shortest=1[t{key}];"
    last = f't{key}'
fc += f"[{last}]noise=alls=2:allf=t,format=yuv420p[v]"
sp.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', fc, '-map', '[v]', '-t', dur, '-c:v', 'libx264', '-preset', 'medium',
        '-crf', '17', '-r', '25', out], check=True, stdin=sp.DEVNULL)
print('ok', out)
