#!/bin/bash
# «90 ثانية» — تشطيب مخرجات LatentSync بجودة عالية:
# نأخذ من مخرج المزامنة فقط المنطقة التي تغيّرت (الفم/الفك) بقناع تكيّفي ناعم، ونركّبها فوق المدخل الأصلي 1080p
# فيبقى كل ما عدا الفم بجودته الأصلية، ثم نمدّ آخر إطار حتى نهاية الجملة ونضع الصوت المعالج (−16 LUFS).
# ls_finish.sh input_1080.mp4 latentsync_out.mp4 voice.wav out.mp4
set -e
IN="$1"; LS="$2"; V="$3"; O="$4"
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
ffmpeg -v error -y -i "$IN" -i "$LS" -i "$V" -filter_complex \
"[0:v]fps=25,setpts=PTS-STARTPTS,format=yuv444p,split[a1][a2];\
[1:v]fps=25,scale=1920:1080:flags=lanczos,setpts=PTS-STARTPTS,format=yuv444p,split[b1][b2];\
[a1][b1]blend=all_mode=difference,format=gray,lut=y='if(gt(val,14),255,0)',erosion,dilation,dilation,dilation,dilation,dilation,dilation,dilation,dilation,gblur=sigma=10[m];\
[b2]format=yuva444p[b3];[b3][m]alphamerge[fg];[a2][fg]overlay=shortest=1,unsharp=3:3:0.25,tpad=stop_mode=clone:stop_duration=2,trim=0:$D,format=yuv420p[v]" \
 -map "[v]" -map 2:a -c:v libx264 -preset slow -crf 15 -c:a aac -b:a 256k -movflags +faststart "$O"
echo "ok $O"
