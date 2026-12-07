#!/bin/bash
# تجربة ح1 v3: ترحيب راشد بثلاث لقطات (عامة ← متوسطة ← قريبة) على استوديو v3، بصوته المعالَج وخلفية منخفضة
# build_welcome_v3.sh <plates_dir> <R1.webm> <voice.mp3> <bed.mp3> <out.mp4>
set -e
P="$1"; W="$2"; V="$3"; BED="$4"; O="$5"; T=$(mktemp -d); H=$(dirname "$0")
python3 $H/comp_v3.py "$W" "$P/plate_Cam_Host.png"      $T/w.mp4 345 950 760 1.16 12.4
python3 $H/comp_v3.py "$W" "$P/plate_Cam_HostClose.png" $T/m.mp4 560 960 905 1.16 12.4
ffmpeg -v error -y -i $T/m.mp4 -vf "crop=900:506:510:305,scale=1920:1080:flags=lanczos,unsharp=5:5:0.5,setsar=1" -c:v libx264 -preset veryfast -crf 17 $T/c.mp4
ffmpeg -v error -y -i $T/w.mp4 -i $T/m.mp4 -i $T/c.mp4 -filter_complex \
 "[0]trim=0:2.6,setpts=PTS-STARTPTS,setsar=1[a];[1]trim=2.6:8.9,setpts=PTS-STARTPTS,setsar=1[b];[2]trim=8.9:12.4,setpts=PTS-STARTPTS,setsar=1[c];[a][b][c]concat=n=3:v=1,fade=t=in:d=0.4,fade=t=out:st=11.7:d=0.7[v]" \
 -map "[v]" -c:v libx264 -preset veryfast -crf 17 $T/v.mp4
$H/voice_chain.sh "$V" $T/voice.wav clean
ffmpeg -v error -y -i $T/v.mp4 -i $T/voice.wav -i "$BED" -filter_complex \
 "[1]adelay=400|400,apad,asplit[va][vb];[2]aresample=48000,atrim=0:12.4,afade=t=in:d=1.0,afade=t=out:st=11.3:d=1.1,volume=0.32[m];[m][vb]sidechaincompress=threshold=0.015:ratio=10:attack=15:release=500[md];[md][va]amix=inputs=2:normalize=0,atrim=0:12.4,volume=-1.5dB,alimiter=limit=0.75[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -t 12.4 -movflags +faststart "$O"
rm -rf $T; echo "ok $O"
