# تجميعة «حدث في مثل هذا اليوم» (قرار محمد 16 ديسمبر: فئة «حلقات مجمعة» كل 15 يوماً)
# الحلقات كاملة بسرعتها الأصلية + مقدمة 6 ث + بطاقة فصل 2.5 ث قبل كل يوم + ختام 8 ث؛ كل حلقة تُوحَّد على −15 LUFS
# الاستخدام: python3 build_otd.py <مجلد عمل> <الناتج.mp4> 2026-12-01 ... (تواريخ الحلقات المنشورة بالترتيب)
import subprocess,sys,os,json,re
W,OUT,dates=sys.argv[1],sys.argv[2],sys.argv[3:]
H=os.path.dirname(os.path.abspath(__file__));A=os.path.join(H,'../../assets/channel/otd');X=os.path.join(H,'../tiktok')
os.makedirs(W,exist_ok=True)
MON={'12':'ديسمبر','01':'يناير','11':'نوفمبر','02':'فبراير'}
day=lambda d:f"{int(d[8:])} {MON[d[5:7]]}"
first,last=dates[0],dates[-1];n=len(dates)
rng=f"من {int(first[8:])} إلى {day(last)}";rng2=f"{int(first[8:])}–{day(last)}"
def run(*a):subprocess.run(a,check=True)
def dur(f):return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
def lufs(f):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',o)[-1])
nxt=sys.argv[0] and os.environ.get('NEXT','الدفعة التالية')
cards=[f"intro::k=intro&range={rng}&count={n}",f"outro::k=outro&range={rng2}&next={nxt}"]+[f"ch{i:02d}::k=ch&d={day(d)}&i={i}&count={n}" for i,d in enumerate(dates,1)]
run('node',os.path.join(H,'render_cards.js'),W,*cards)
V=['-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','192k','-ar','48000','-ac','2']
def card(png,d,out,aud,ag,af):
    zf=f"zoompan=z='1+0.04*on/({int(d*30)})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={int(d*30)}:s=1920x1080:fps=30,fade=t=in:d=0.4,fade=t=out:st={d-0.4}:d=0.4"
    run('ffmpeg','-v','error','-y','-loop','1','-framerate','30','-i',png,'-i',aud,'-filter_complex',
        f"[0:v]scale=2112:1188,{zf},format=yuv420p[v];[1:a]{af},volume={ag}dB,apad,atrim=0:{d},aresample=48000[a]",'-map','[v]','-map','[a]','-t',str(d),*V,out)
seg=[];chap=[];t=0.0
card(f"{W}/intro.png",6,f"{W}/s_intro.mp4",f"{X}/bed.mp3",-14,"atrim=0:6,asetpts=PTS-STARTPTS,afade=t=in:d=0.5,afade=t=out:st=4.8:d=1.2");seg.append(f"{W}/s_intro.mp4");t+=6
chap.append(("0:00","المقدمة"))
for i,d in enumerate(dates,1):
    c=f"{W}/s_ch{i:02d}.mp4";card(f"{W}/ch{i:02d}.png",2.5,c,f"{X}/sfx/ui_gold_shimmer_2.mp3",-20,"afade=t=out:st=1.8:d=0.7")
    chap.append((f"{int(t//60)}:{int(t%60):02d}",day(d)));seg.append(c);t+=2.5
    src=f"{A}/{d}.mp4";g=-15-lufs(src);e=f"{W}/s_ep{i:02d}.mp4"
    run('ffmpeg','-v','error','-y','-i',src,'-vf','scale=1920:1080,setsar=1,fps=30','-af',f'volume={g:.2f}dB,aresample=48000',*V,e)
    seg.append(e);t+=dur(e)
card(f"{W}/outro.png",8,f"{W}/s_outro.mp4",f"{X}/bed.mp3",-14,"atrim=20:28,asetpts=PTS-STARTPTS,afade=t=in:d=0.8,afade=t=out:st=5.5:d=2.5");seg.append(f"{W}/s_outro.mp4")
chap.append((f"{int(t//60)}:{int(t%60):02d}","الختام"));t+=8
open(f"{W}/list.txt",'w').write(''.join(f"file '{s}'\n" for s in seg))
run('ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',f"{W}/list.txt",'-c:v','copy','-af','alimiter=limit=0.84:level=disabled','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',OUT)
json.dump({'range':rng,'count':n,'duration':dur(OUT),'chapters':chap},open(OUT.rsplit('.',1)[0]+'.json','w'),ensure_ascii=False,indent=1)
print('المدة',round(dur(OUT),2));print('\n'.join(f"{a} {b}" for a,b in chap))
