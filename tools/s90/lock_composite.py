"""تركيب إصلاحات الفم على الفيديو.
- mode=lock (افتراضي): LOCKDIR/<id>.mp4 يبدأ عند أول إطار على شبكة 25fps بعد a ويغطي طوله الفعلي فقط.
- mode=still: {a,b,src} إطارات [a,b) تُستبدل بالإطار عند src (علاج الومضات).
- mode=cover: ذيل قصير قبل قطع اللقطة ← يُغطّى بأول إطار من اللقطة التالية (ثابت، ≤7 إطارات) والصوت باقٍ (قانون التغطية).
python3 lock_composite.py BASE.mp4 windows.json LOCKDIR OUT.mp4"""
import sys,json,math,subprocess as sp,numpy as np,os
B,WJ,LD,O=sys.argv[1:5]; W=json.load(open(WJ))
def find_cut(t,n=12):
    o=sp.run(['ffmpeg','-v','error','-ss',f'{t:.3f}','-i',B,'-frames:v',str(n),'-vf','scale=96:54','-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
    F=np.frombuffer(o,np.uint8).reshape(-1,54,96,3).astype(float)
    for j in range(1,len(F)):
        if np.abs(F[j]-F[j-1]).mean()>18: return j
    return None
args=['ffmpeg','-v','error','-y','-i',B]; fc=[]; prev='0:v'
for i,w in enumerate(W,1):
    s=math.ceil(w['a']*25-1e-6)/25
    if w.get('mode')=='still':
        # استبدال إطارات (ومضة) بإطار ثابت من src: الإطار السابق للومضة أو أول إطار بعدها
        n=round((w['b']-w['a'])*25); png=f"{LD}/{w['id']}_still.png"; s=round(w['a']*25)/25
        sp.run(['ffmpeg','-v','error','-y','-ss',f"{w['src']:.3f}",'-i',B,'-frames:v','1',png],check=True)
        args+=['-loop','1','-t','2','-i',png]; e=s+n/25
        fc.append(f"[{i}:v]setpts=PTS-STARTPTS+{s:.3f}/TB[l{i}]"); print(w['id'],'still',s,n,'frames from',w['src'])
    elif w.get('mode')=='cover':
        j=find_cut(s); assert j and j<=10, (w['id'],j)
        c=s+j/25; png=f"{LD}/{w['id']}_cover.png"
        sp.run(['ffmpeg','-v','error','-y','-ss',f'{c:.3f}','-i',B,'-frames:v','1',png],check=True)
        args+=['-loop','1','-t','2','-i',png]; e=c
        fc.append(f"[{i}:v]setpts=PTS-STARTPTS+{s:.3f}/TB[l{i}]")
        print(w['id'],'cover',s,'->',round(c,3),j,'frames')
    else:
        f=f"{LD}/{w['id']}.mp4"
        n=int(sp.run(['ffprobe','-v','error','-count_frames','-select_streams','v','-show_entries','stream=nb_read_frames','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip())
        e=s+n/25; args+=['-i',f]
        fc.append(f"[{i}:v]setpts=PTS-STARTPTS+{s:.3f}/TB,tpad=stop=1:stop_mode=clone[l{i}]")
    fc.append(f"[{prev}][l{i}]overlay=enable='between(t,{s-0.005:.3f},{e-0.005:.3f})':eof_action=pass[o{i}]"); prev=f"o{i}"
args+=['-filter_complex',';'.join(fc),'-map',f'[{prev}]','-map','0:a','-c:v','libx264','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-c:a','copy',O]
r=sp.run(args,capture_output=True,text=True); print(r.returncode,r.stderr[-500:])
