#!/bin/bash
# «90 ثانية» — سلسلة هندسة الصوت للحوار (قرار محمد 7 ديسمبر: كل مقطع صوتي يُنظَّف ويُعالَج قبل المونتاج)
# voice_chain.sh in.mp3 out.wav [fx]
#   fx: clean (افتراضي: تنظيف فقط + جو استوديو خفيف جداً) | dry (بلا أي صدى) | hall (صدى واضح للحظات الكبرى: الحاسم، إعلان الفائز)
#       | phone (صوت مكالمة/شاشة) | whisper (همس الترقب: أقرب وأدفأ)
IN="$1"; OUT="$2"; FX="${3:-clean}"
CLEAN="highpass=f=75,lowpass=f=15000,afftdn=nr=12:nf=-45:tn=1,equalizer=f=220:t=q:w=1.1:g=-2.5,equalizer=f=3200:t=q:w=1.0:g=2,equalizer=f=10500:t=h:w=0.7:g=1.5,deesser=i=0.35:m=0.5:f=0.5,acompressor=threshold=-20dB:ratio=3:attack=6:release=90:makeup=2"
case "$FX" in
  dry)     F="$CLEAN" ;;
  clean)   F="$CLEAN,aecho=0.9:0.6:28|47:0.07|0.04" ;;
  hall)    F="$CLEAN,aecho=0.85:0.75:60|110|170:0.22|0.14|0.08" ;;
  phone)   F="$CLEAN,highpass=f=350,lowpass=f=3400,acrusher=bits=12:mix=0.15" ;;
  whisper) F="$CLEAN,equalizer=f=180:t=q:w=1:g=2,volume=0.9" ;;
esac
ffmpeg -v error -y -i "$IN" -af "$F,aresample=48000,loudnorm=I=-16:TP=-1.5:LRA=7" -ar 48000 -ac 2 "$OUT" </dev/null
