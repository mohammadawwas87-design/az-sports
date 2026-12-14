"""مشغّل ترميم الوجه على دفعات قابلة للاستئناف: يقسم كل جملة إلى قطع ≤40 إطاراً ويتوقف قبل نفاد المهلة.
python3 fr_driver.py jobs.json VIDEO OUTDIR BUDGET_SECONDS"""
import sys,json,os,time,subprocess as sp
J,V,OUT,B=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]); OUT=os.path.abspath(OUT); V=os.path.abspath(V); os.makedirs(OUT,exist_ok=True); T=time.time()
for j in json.load(open(J)):
    for c in range(0,j['n'],40):
        n=min(40,j['n']-c); f=f"{OUT}/{j['id']}_{c:03d}.mp4"
        if os.path.exists(f): continue
        if time.time()-T+n*6.5>B: print('budget stop'); sys.exit(0)
        r=sp.run(['python3','/home/claude/w/tools/face_restore.py',V,f"{j['t']+c/25:.3f}",str(n),f+'.tmp.mp4','0.7'],cwd='/home/claude/cf',capture_output=True,text=True)
        if r.returncode==0: os.rename(f+'.tmp.mp4',f); print(j['id'],c,n,'ok',round(time.time()-T),flush=True)
        else: print(j['id'],c,'FAIL',r.stderr[-300:]); sys.exit(1)
print('ALL DONE')
