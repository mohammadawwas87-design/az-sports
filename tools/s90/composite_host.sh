# comp.sh plate webm out.mp4 targetH feetX feetY [ss dur] [extra]
P="$1"; W="$2"; O="$3"; TH=$4; FX=$5; FY=$6; SS=${7:-0}; DUR=${8:-10}
SC=$(python3 -c "print($TH/691)")
RW=$(python3 -c "print(int(1280*$SC)//2*2)"); RH=$(python3 -c "print(int(704*$SC)//2*2)")
FXs=$(python3 -c "print(int(629*$SC))"); FYs=$(python3 -c "print(int(697*$SC))")
OX=$((FX-FXs)); OY=$((FY-FYs)); RY=$((FY-(RH-FYs)))
SW=$(python3 -c "print(int(300*$SC))")
ffmpeg -v error -y -loop 1 -i "$P" -c:v libvpx-vp9 -ss $SS -t $DUR -i "$W" -filter_complex "\
[1:v]setpts=PTS*${SPD:-1},scale=$RW:$RH:flags=lanczos,format=rgba,eq=brightness=-0.035:saturation=0.92:gamma=0.96,colorbalance=bs=0.05:bm=0.03:rh=0.02[r];\
[r]split[r1][r2];[r2]vflip,colorchannelmixer=aa=0.16,gblur=sigma=4[refl];\
color=black@0.0:s=${SW}x$((SW/4)),format=rgba,geq=r=0:g=0:b=0:a='255*0.55*max(0,1-((X-W/2)/(W/2))^2-((Y-H/2)/(H/2))^2)'[sh];\
[0:v]format=rgba[bg];[bg]null[a1];[refl]nullsink;[a1][sh]overlay=$((FX-SW/2)):$((FY-SW/8))[a2];[a2][r1]overlay=$OX:$OY:shortest=1,format=yuv420p[v]" \
-map "[v]" -r 24 -t $DUR -c:v libx264 -preset veryfast -crf 18 "$O"
