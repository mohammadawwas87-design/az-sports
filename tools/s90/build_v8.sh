#!/bin/bash
# «90 ثانية» ح1 — النسخة الثامنة: v7 + مزامنة المتسابقين (build_v8c.py) + ختام ممتد بشارة النهاية كاملة + صوت معاد بناؤه (rebuild_audio_v8.py)
# build_v8.sh V7.mp4 CPLAN CLDIR AUDIODIR(mix.wav,total.txt,timeline.json) OUT.mp4
set -e
V7="$1"; CP="$2"; CL="$3"; AD="$4"; OUT="$5"; T=$(mktemp -d); H=$(dirname "$0")
python3 $H/build_v8c.py "$V7" "$CP" "$CL" $T/a.mp4
TOT=$(cat $AD/total.txt); LS=$(python3 -c "import json;d=json.load(open('$AD/timeline.json'));print(max(v[0] for v in d['starts'].values()))")
EXT=$(echo "$TOT - $LS" | bc)
ffmpeg -v error -y -i $T/a.mp4 -t $LS -c copy -an $T/body.mp4
# الختام: بطاقة النهاية الأصلية ثم تثبيت آخر إطار مع تقريب بطيء وتلاشٍ في آخر 1.5 ث
ffmpeg -v error -y -ss $LS -i $T/a.mp4 -an -vf "fps=25,tpad=stop_mode=clone:stop_duration=40,trim=0:$EXT,setpts=PTS-STARTPTS,scale=2112:1188,zoompan=z='min(1+0.0009*on,1.10)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=25,fade=t=out:st=$(echo "$EXT-1.5"|bc):d=1.5" -c:v libx264 -preset veryfast -crf 17 -pix_fmt yuv420p $T/end.mp4
printf "file '%s'\nfile '%s'\n" $T/body.mp4 $T/end.mp4 > $T/l.txt
ffmpeg -v error -y -f concat -safe 0 -i $T/l.txt -i $AD/mix.wav -map 0:v -map 1:a -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT"
rm -rf $T; echo "ok $OUT"
