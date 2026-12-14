"""يحذف أجزاء الثانية (صورة+صوت) من الحلقة. python3 apply_trims.py IN.mp4 trims.json OUT.mp4  (trims: [{a,b}])"""
import sys,json,subprocess as sp
IN,TJ,OUT=sys.argv[1:4]
T=sorted(json.load(open(TJ)),key=lambda p:p['a']); keep=[]; t0=0.0
for p in T: keep.append((t0,p['a'])); t0=p['b']
keep.append((t0,None)); n=len(keep); fc=[f"[0:v]split={n}"+''.join(f'[v{i}]' for i in range(n)), f"[0:a]asplit={n}"+''.join(f'[a{i}]' for i in range(n))]
for i,(s,e) in enumerate(keep):
    fc.append(f"[v{i}]trim=start={s:.3f}"+(f":end={e:.3f}" if e else '')+f",setpts=PTS-STARTPTS[V{i}]")
    fc.append(f"[a{i}]atrim=start={max(0,s-0.02):.3f}"+(f":end={e+0.02:.3f}" if e else '')+f",asetpts=PTS-STARTPTS[A{i}]")
fc.append(''.join(f'[V{i}]' for i in range(n))+f"concat=n={n}:v=1:a=0[V]"); cur='A0'
for i in range(1,n): fc.append(f"[{cur}][A{i}]acrossfade=d=0.04[C{i}]"); cur=f'C{i}'
sp.run(['ffmpeg','-v','error','-y','-i',IN,'-filter_complex',';'.join(fc),'-map','[V]','-map',f'[{cur}]','-c:v','libx264','-preset','veryfast','-crf','17','-c:a','aac','-b:a','256k','-movflags','+faststart',OUT],check=True)
print('removed %.2fs'%sum(p['b']-p['a'] for p in T))
