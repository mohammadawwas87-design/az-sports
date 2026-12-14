"""إيجاد موضع جملة صوتية داخل الحلقة بالترابط المتقاطع (16kHz). python3 locate_line.py EPISODE.mp4 a.mp3 [b.mp3 ...]
يطبع: الملف، أفضل بداية بالثواني، درجة الترابط المطبّعة (0..1)، ثاني أفضل موضع."""
import sys,subprocess as sp,numpy as np
SR=8000
def load(f): return np.frombuffer(sp.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).astype(np.float64)
E_=load(sys.argv[1]); N=len(E_)
for f in sys.argv[2:]:
    x=load(f); x=x[int(0.06*SR):]; nz=np.where(np.abs(x)>np.abs(x).max()*0.02)[0]; x=x[nz[0]:nz[-1]]
    L=len(x); n=1<<int(np.ceil(np.log2(N+L)))
    c=np.fft.irfft(np.fft.rfft(E_,n)*np.conj(np.fft.rfft(x,n)),n)[:N-L]
    e2=np.concatenate([[0],np.cumsum(E_**2)]); loc=np.sqrt(e2[L:L+len(c)]-e2[:len(c)])+1e-9
    s=c/(loc*np.linalg.norm(x)); i=int(np.argmax(s)); s2=s.copy(); s2[max(0,i-SR):i+SR]=-1; j=int(np.argmax(s2))
    fs=i/SR-0.06-nz[0]/SR
    print(f"{f.split('/')[-1][:50]}\t{i/SR:.3f}\tfile_at {fs:.3f}\t{s[i]:.3f}\t2nd {j/SR:.2f}:{s[j]:.3f}\tdur {L/SR:.2f}")
