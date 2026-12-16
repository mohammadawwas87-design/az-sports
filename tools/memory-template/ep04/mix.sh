#!/bin/bash
# مكس «المغرب 2022» (قرار اجتماع 16 ديسمبر 06:40 — البند 3 جودة الصوت)
# التعليق 12-final-roomtone.flac (11-final-sabiri بعد سدّ 13 ثقب صمت رقمي عند نقاط التركيب: fix_roomtone.py)
# الموسيقى bed.mp3 في 5 جزر فقط بلا تكرار، −14 dB تقريباً تحت الكلام بعد Ducking؛ 4 مؤثرات؛ النهائي −15 LUFS و≤−1 dBTP
# الاستخدام: ./mix.sh [الناتج.wav]   ثم: ffmpeg -i ep04-video.mp4 -i ep04-mix.wav -c:v copy -c:a aac -b:a 320k -ar 48000 -shortest ep04-final.mp4
set -e; cd "$(dirname "$0")"
V=../ep04-voice/12-final-roomtone.flac; B=../../tiktok/bed.mp3; X=../../tiktok/sfx; OUT=${1:-ep04-mix.wav}; T=372
U=-21.4   # الموسيقى تحت الكلام قبل الـDucking (السرير −13.6 LUFS والتعليق −24)
# جزيرة: مصدر_البداية المدة موضع_الدخول دخول خروج كسب
isl(){ echo "[1:a]atrim=$1:$(echo "$1+$2"|bc),asetpts=PTS-STARTPTS,afade=t=in:d=$4,afade=t=out:st=$(echo "$2-$5"|bc):d=$5,volume=$6dB,adelay=$(echo "$3*1000/1"|bc)|$(echo "$3*1000/1"|bc),apad=whole_dur=$T"; }
FC="[0:a]highpass=f=80,deesser=i=0.25,acompressor=threshold=-24dB:ratio=1.8:attack=15:release=200:makeup=1,aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=$T,asplit[vo][key];"
FC+="$(isl 0 15 0 0.8 2.5 $U)[m1];"            # الافتتاح 0–15
FC+="$(isl 15 34 155 2.5 1.2 $U)[m2];"         # تصاعد الترجيح 155–189 ثم صمت موسيقي تام حتى بانينكا
FC+="$(isl 49 7.5 193.4 0.05 3 -19)[m3];"      # الانفراج بعد بانينكا 193.4
FC+="$(isl 57 15 226 1.5 2 $U)[m4];"           # رأسية النصيري 226–241
FC+="$(isl 72 33 328 3 0.01 $U)[m5];"          # الختام 328–361 تصاعد
FC+="$(isl 105 11.3 360.7 0.01 4 -15.4)[m6];"  # شاشة النهاية: موسيقى وحدها تتلاشى
FC+="[m1][m2][m3][m4][m5][m6]amix=inputs=6:normalize=0,aresample=48000,aformat=channel_layouts=stereo[mus];"
FC+="[mus][key]sidechaincompress=threshold=0.03:ratio=3:attack=30:release=450[musd];"
FC+="[2:a]volume=-14dB,adelay=78970|78970,apad=whole_dur=$T[w1];"     # whoosh انتقال بلجيكا
FC+="[2:a]volume=-14dB,adelay=194500|194500,apad=whole_dur=$T[w2];"   # whoosh انتقال ربع النهائي
FC+="[3:a]volume=-12dB,adelay=185000|185000,apad=whole_dur=$T[rs];"   # riser حتى 189 (حكيمي يتقدم)
FC+="[4:a]atrim=0:4,afade=t=out:st=2.5:d=1.5,volume=-15dB,adelay=265600|265600,apad=whole_dur=$T[bm];"  # boom التأهل لنصف النهائي
FC+="[vo][musd][w1][w2][rs][bm]amix=inputs=6:normalize=0,atrim=0:$T[mx]"
ffmpeg -v error -y -i $V -i $B -i $X/whoosh_3.mp3 -i $X/riser_2.mp3 -i $X/fx_trailer_boom_2.mp3 -filter_complex "$FC" -map "[mx]" -ar 48000 /tmp/ep04-premix.wav
J=$(ffmpeg -hide_banner -i /tmp/ep04-premix.wav -af loudnorm=I=-15:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g(){ echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -v error -y -i /tmp/ep04-premix.wav -af "loudnorm=I=-15:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" -ar 48000 -c:a pcm_s24le "$OUT"
ffmpeg -hide_banner -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):"
