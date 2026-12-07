#!/bin/bash
# تجربة ح1 v3b (بعد الجولة الثانية لـ ChatGPT): بلا سواد في البداية، راشد أكبر 17% في العامة، الشاشة أخفت (plates3)،
# راشد مزاح يميناً في المتوسطة لتوازن الكادر، دخول تدريجي (dolly-in 0.8 ث) إلى القريبة، والتعتيم بعد انتهاء الجملة.
set -e
P="$1"; W="$2"; V="$3"; BED="$4"; O="$5"; T=$(mktemp -d); H=$(dirname "$0")
python3 $H/comp_v3.py "$W" "$P/plate_Cam_Host.png"      $T/w.mp4 405 950 770 1.3 13.0
python3 $H/comp_v3.py "$W" "$P/plate_Cam_HostClose.png" $T/m.mp4 560 1040 905 1.3 13.0
E="(1-pow(1-min(1\,on/19.2)\,3))"
ffmpeg -v error -y -i $T/w.mp4 -i $T/m.mp4 -filter_complex \
 "[0]trim=0:2.6,setpts=PTS-STARTPTS,setsar=1[a];[1]trim=2.6:8.6,setpts=PTS-STARTPTS,setsar=1[b];\
[1]trim=8.6:13.0,setpts=PTS-STARTPTS,scale=3840:2160:flags=lanczos,zoompan=z='1+1.1333*$E':x='2*590*$E':y='2*305*$E':d=1:s=1920x1080:fps=24,unsharp=5:5:0.4,setsar=1[c];\
[a][b][c]concat=n=3:v=1,fade=t=in:d=0.12,fade=t=out:st=12.3:d=0.7[v]" -map "[v]" -c:v libx264 -preset veryfast -crf 18 $T/v.mp4
$H/voice_chain.sh "$V" $T/voice.wav clean
ffmpeg -v error -y -i $T/v.mp4 -i $T/voice.wav -i "$BED" -filter_complex \
 "[1]adelay=250|250,apad,asplit[va][vb];[2]aresample=48000,atrim=0:13.0,afade=t=in:d=0.3,afade=t=out:st=12.1:d=0.9,volume=0.32[m];[m][vb]sidechaincompress=threshold=0.015:ratio=10:attack=15:release=500[md];[md][va]amix=inputs=2:normalize=0,atrim=0:13.0,volume=-1.5dB,alimiter=limit=0.75[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -t 13.0 -movflags +faststart "$O"
rm -rf $T; echo "ok $O"
