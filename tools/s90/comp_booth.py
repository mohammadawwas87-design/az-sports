"""«90 ثانية» — تركيب المتسابق (لقطة Grok بخلفية خضراء ومكتبه) داخل غرفته الزجاجية في الاستوديو الفوتوغرافي.
python3 comp_booth.py clip.mp4 plate.png out.mp4 COLOR [frame=booth|close] [dur]
- يقصّ الكادر أفقياً حول المتسابق (المكتب أعرض من الغرفة) بحواف متلاشية، ويضعه خلف لوحة الاسم الأمامية (تُعاد من اللقطة فوقه).
- تدرج لوني يطابق إضاءة الاستوديو، وإطار ضوئي بلون الشخصية.
- close: كادر قريب 1280x720 حول المتسابق مكبّر إلى 1920x1080 (لجمل الكلام).
"""
import subprocess as sp, sys
clip, plate, out, COLOR = sys.argv[1:5]
FRAME = sys.argv[5] if len(sys.argv) > 5 else "booth"
DUR = sys.argv[6] if len(sys.argv) > 6 and sys.argv[6] else sp.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",clip],capture_output=True,text=True).stdout.strip()
S = 0.87; CX0, CX1 = 340, 940            # قصّ أفقي داخل لقطة Grok (1280x704)
CW = int((CX1 - CX0) * S) // 2 * 2; CH = int(704 * S) // 2 * 2
OX = 977 - CW // 2; OY = 159             # موضع المتسابق في الغرفة
fc = (
  f"[1:v]fps=25,crop={CX1-CX0}:704:{CX0}:0,scale={CW}:{CH}:flags=lanczos,"
  f"chromakey=0x16A032:0.13:0.06,despill=type=green:mix=0.7:expand=0.15,format=rgba,"
  f"eq=brightness=-0.05:saturation=0.92:gamma=0.95,colorbalance=bs=0.08:bm=0.05:rh=0.02,format=rgba,"
  f"geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*min(1,min(X,W-1-X)/38)',format=rgba,split=3[p0][p1][p2];"
  f"[p2]alphaextract,format=gray,erosion,erosion,erosion[er];[p1]alphaextract,format=gray[al];[al][er]blend=all_mode=difference,gblur=sigma=3[edge];"
  f"color=c={COLOR}:s={CW}x{CH},format=rgba[cc];[cc][edge]alphamerge,colorchannelmixer=aa=0.35[rim];"
  f"[p0][rim]overlay=format=auto[person];"
  f"[0:v]split=2[bg][c1];"
  f"[bg][person]overlay={OX}:{OY}:shortest=1[s2];"
  f"[c1]crop=380:390:785:690[con];[s2][con]overlay=785:690:shortest=1,noise=alls=2:allf=t"
)
fc += ",crop=1056:594:449:106,scale=1920:1080:flags=lanczos,unsharp=5:5:0.35[v]" if FRAME == "close" else "[v]"
cmd = ["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", plate, "-i", clip, "-filter_complex", fc, "-map", "[v]",
       "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", "25"]
if DUR: cmd += ["-t", DUR]
cmd += ["-shortest", out]
sp.run(cmd, check=True, stdin=sp.DEVNULL)
print("ok", out)
