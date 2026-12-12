#!/bin/bash
# «90 ثانية» — مدخل مزامنة لراشد بكادر «متوسط واسع» (قرار 12 ديسمبر بعد نقد النسخة السادسة):
# قصّ 1152x648 بدل 720x405 حتى تظهر أطراف الغرف والأرضية فيُقرأ الكادر كجزء من نفس الاستوديو، وتقل القفزة مع اللقطات الواسعة.
# ls_prep_mw.sh clip.webm plate1080.png voice.wav out_prefix
set -e
CLIP="$1"; PLATE="$2"; VOICE="$3"; O="$4"; H=$(dirname "$0")
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VOICE")
CD=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$CLIP")
NEED=$(echo "$D+0.4"|bc)
if (( $(echo "$CD >= $NEED"|bc) )); then PP=""; else PP=pp; fi
T=$(mktemp -d)
python3 $H/comp_v3.py "$CLIP" "$PLATE" $T/m.mp4 540 962 858 1.0 $NEED $PP >/dev/null
ffmpeg -v error -y -i $T/m.mp4 -vf "fps=25,crop=1152:648:386:190,scale=1920:1080:flags=lanczos,unsharp=5:5:0.4" -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -an "${O}_in.mp4"
ffmpeg -v error -y -i "$VOICE" -c:a libmp3lame -b:a 256k "${O}_voice.mp3"
rm -rf $T; echo "ok $O $D $PP $(du -k "${O}_in.mp4"|cut -f1)KB"
