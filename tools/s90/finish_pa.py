import json,subprocess as sp,sys,os
W=sys.argv[3] if len(sys.argv)>3 else os.getcwd(); os.chdir(W)  # usage: python3 finish_pa.py K|Y|O latentsync_out.mp4 WORK
c,ls=sys.argv[1],sys.argv[2]; meta=json.load(open('pa/meta.json'))[c]; os.makedirs('lsout_a',exist_ok=True)
for m in meta:
    x=m['line']
    sp.run(['ffmpeg','-v','error','-y','-ss',str(m['t0']),'-t',str(m['len']),'-i',ls,'-an','-vf','fps=25,setpts=PTS-STARTPTS','-c:v','libx264','-crf','14','-preset','fast',f'pa/{x}_ls.mp4'],check=True)
    sp.run(['ffmpeg','-v','error','-y','-i',f'lsout_c/{x}.mp4','-vn','-af',f"aresample=48000,adelay={int(m['off']*1000)}:all=1,apad,atrim=0:{m['len']}",'-ac','2',f'pa/{x}_a48.wav'],check=True)
    sp.run(['bash','/home/claude/az-sports/tools/s90/ls_finish.sh',f'pa/{x}_in.mp4',f'pa/{x}_ls.mp4',f'pa/{x}_a48.wav',f'lsout_a/{x}.mp4'],check=True,stdout=sp.DEVNULL)
    print('ok',x,m['len'])
