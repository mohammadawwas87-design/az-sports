#!/bin/bash
# «90 ثانية» — مدخل مزامنة شفاه لجملة متسابق: مقطع من لقطته القريبة المركّبة في الغرفة (1920x1080، 25 إطار).
# ls_prep_c.sh close.mp4 offset voice.wav out_prefix
set -e
V="$1"; OFF="$2"; VO="$3"; O="$4"
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VO"); L=$(echo "$D+0.5"|bc)
ffmpeg -nostdin -v error -y -ss "$OFF" -i "$V" -t "$L" -vf "fps=25" -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -an "${O}_in.mp4"
ffmpeg -nostdin -v error -y -i "$VO" -c:a libmp3lame -b:a 256k "${O}_voice.mp3"
echo "ok $O $D"
