#!/bin/bash
# تجميعة «ليلتان للتاريخ»: افتتاحية 4ث ← ح3 (حتى 121ث، بلا شعار النهاية) ← جسر 6ث ← ح2 (21.45–195.6ث) ← ختام 6ث
# الاستخدام: compile.sh <مجلد العمل فيه c-open.mp4 c-bridge.mp4 c-close.mp4 ep03-video.mp4 ep03-audio.m4a> <ح2 mp4> <الناتج>
set -e
W=$1; E2=$2; OUT=$3; X=$(cd "$(dirname "$0")/../../tiktok/sfx" && pwd); BED=$(cd "$(dirname "$0")/../../tiktok" && pwd)/bed.mp3
ffmpeg -v error -y \
 -i $W/c-open.mp4 -i $W/ep03-video.mp4 -i $W/ep03-audio.m4a -i $W/c-bridge.mp4 -ss 21.45 -to 195.6 -i "$E2" -i $W/c-close.mp4 \
 -i $X/riser_2.mp3 -i $X/whoosh_3.mp3 -i $BED -i $X/audio_logo_2.mp3 \
 -filter_complex "\
[0:v]fps=30,format=yuv420p,setsar=1[v0];\
[1:v]trim=0:121,setpts=PTS-STARTPTS,fps=30,format=yuv420p,setsar=1[v1];\
[3:v]fps=30,format=yuv420p,setsar=1[v2];\
[4:v]scale=1920:1080:flags=lanczos,fps=30,format=yuv420p,setsar=1,setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.4,fade=t=out:st=173.55:d=0.6[v3];\
[5:v]fps=30,format=yuv420p,setsar=1[v4];\
[6:a]atrim=0:4,asetpts=PTS-STARTPTS,afade=t=in:d=1,afade=t=out:st=3.4:d=0.6,volume=-4dB,apad=whole_dur=4,aresample=48000,aformat=channel_layouts=stereo[a0];\
[2:a]atrim=0:121,asetpts=PTS-STARTPTS,afade=t=out:st=120.4:d=0.6,aresample=48000,aformat=channel_layouts=stereo[a1];\
[8:a]atrim=30:36,asetpts=PTS-STARTPTS,afade=t=in:d=0.5,afade=t=out:st=5:d=1,volume=-16dB,aresample=48000,aformat=channel_layouts=stereo[bb];[7:a]adelay=150|150,volume=-8dB,aresample=48000,aformat=channel_layouts=stereo[wh];[bb][wh]amix=inputs=2:normalize=0,apad=whole_dur=6,atrim=0:6[a2];\
[4:a]asetpts=PTS-STARTPTS,afade=t=in:d=0.4,afade=t=out:st=173.4:d=0.75,volume=-1.3dB,aresample=48000,aformat=channel_layouts=stereo[a3];\
[9:a]adelay=250|250,volume=-6dB,apad=whole_dur=6,atrim=0:6,aresample=48000,aformat=channel_layouts=stereo[a4];\
[v0][a0][v1][a1][v2][a2][v3][a3][v4][a4]concat=n=5:v=1:a=1[v][a0x];[a0x]alimiter=limit=0.89:level=disabled[a]" \
 -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 19 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
