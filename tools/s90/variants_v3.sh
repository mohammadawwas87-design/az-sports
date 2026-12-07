#!/bin/bash
# كل لقطات راشد المفرّغة × (واسعة، متوسطة، قريبة) + نسخ ممتدة (ذهاب وعودة) على استوديو v3
# variants_v3.sh <plates_dir> <cutouts_dir> <out_dir>
P="$1"; C="$2"; O="$3"; H=$(dirname "$0"); mkdir -p "$O"
one() { f="$1"; n=$(basename "$f" " مفرغ.webm")
  python3 $H/comp_v3.py "$f" "$P/plate_Cam_Host.png" "$O/$n - واسعة.mp4" 405 950 770 >/dev/null
  python3 $H/comp_v3.py "$f" "$P/plate_Cam_HostClose.png" "$O/$n - متوسطة.mp4" 560 1040 905 >/dev/null
  python3 $H/comp_v3.py "$f" "$P/plate_Cam_Host.png" "$O/$n - واسعة - ممتدة.mp4" 405 950 770 1.0 "" pp >/dev/null
  python3 $H/comp_v3.py "$f" "$P/plate_Cam_HostClose.png" "$O/$n - متوسطة - ممتدة.mp4" 560 1040 905 1.0 "" pp >/dev/null
  ffmpeg -v error -y -i "$O/$n - متوسطة.mp4" -vf "crop=900:506:590:305,scale=1920:1080:flags=lanczos,unsharp=5:5:0.5,setsar=1" -c:v libx264 -preset veryfast -crf 17 "$O/$n - قريبة.mp4"
  echo "done $n"; }
for f in "$C"/*مفرغ.webm; do one "$f" & done; wait
