# «90 ثانية» — دليل الصوت (Audio Bible)

AZ SPORT ORIGINAL — azsport.net. يدمج هذا الملف أقوى ما في مسودتي ChatGPT وGemini، ويحسم ما اختلفتا فيه. الأسماء هنا هي نفسها المستخدمة في عمود «SFX / موسيقى» في `ep01.md` و`ep02.md` و`ep03.md`.

## 1. قرارات حاسمة

| المسألة | ChatGPT | Gemini | القرار |
|---|---|---|---|
| معلّق خارجي (Voice-over) | نعم، محدود | لا | **لا الآن.** صوت راشد هو هوية البرنامج، وشارة محمد تحمل الافتتاح. نعيد النظر بعد أول 3 حلقات فقط إذا احتجنا إعلاناً ترويجياً. |
| إيقاع موسيقى الأسئلة | 118 BPM ثابت بطبقات | 108 ← 118 ← 126 BPM | **120 BPM ثابت بثلاث طبقات (Stems) بنفس المفتاح.** تغيير الـBPM بين المراحل يمنع المزج السلس للطبقات؛ التوتر يأتي من الطبقات لا من السرعة. |
| ui_gold_shimmer_2 | يُخفف لأنه ذهبي | لكل إجابة صحيحة | **محجوز للحظات عمر فقط** (ذهبي = لونه الشخصي). الإجابات الصحيحة للباقين تأخذ `answer_correct`. |
| جمهور الملعب | خلفية خفيفة دائمة | تصفيق 3 أشخاص فقط | **أجواء خفيفة جداً + تصفيق ثلاثي عند الفوز.** الاستوديو ملعب مصغّر، لا مدرجات ممتلئة. |
| الجمل المميزة | كريم «أنا جاي ألعب»، ليان «استنوا»، عمر «لا تستعجلوا الحكم عليّ» | كريم «العداد ما يلحقني»، ليان «الهدوء يسبق النتيجة»، عمر «المفاجأة تحب الجريء» | كريم: **«العداد ما يلحقني!»** (من Gemini، تناسب سرعته). ليان: **«مش كل شي بالسرعة.»** (من ChatGPT، شامية طبيعية وتبني قوس الحلقة 3). عمر: **«لا تستعجلوا الحكم عليّ!»** (من ChatGPT، تناسب عنصر المفاجأة). راشد: **«العداد شغّال!»**. |

## 2. مواصفات الأصوات

النموذج المقترح في ElevenLabs: **Eleven Multilingual v2** للثبات، أو **Eleven v3** إذا أردنا وسوم المشاعر داخل النص مثل `[excited]` و`[whispers]`. تُسجَّل كل شخصية في ملف واحد لكل حلقة (كل الأرقام أقل من 5000 حرف؛ انظر أسفل كل حلقة). الأرقام والسنوات في الحوار مكتوبة كما تُنطق قدر الإمكان؛ وتُراجع السنوات المكتوبة بالأرقام (مثل 1930) عند أول تجربة.

### راشد — المقدم (خليجي)
- **العمر الظاهر:** 32–36. **الطبقة:** متوسطة مائلة للعمق، رنانة. **السرعة:** متوسطة 145–160 كلمة/د، وتتسارع قليلاً عند «العداد شغّال!».
- **النبرة:** واثقة وتلفزيونية، وفيها ابتسامة مسموعة. لا يصرخ؛ يصنع التوتر بالسكوت.
- **اللهجة:** خليجية بيضاء. مفردات: «يا هلا والله»، «وش»، «هالسؤال»، «يبي»، «ترى»، «سواها»، «مضبوط»، «العداد شغّال!».
- **التحولات:** الحماس: طاقة 9/10 ووضوح أعلى، بلا فقدان السيطرة. الحاسم (لقطة R9): صوت أخفض ونَفَس أطول ووقفات. الخطأ: «لا!» قصيرة ثم تمرير سريع. إعلان الفائز: وقفة نصف ثانية ثم انفجار.
- **ElevenLabs:** Stability 0.55 · Similarity 0.80 · Style 0.25 · Speed 1.00 · Speaker Boost ON.

### كريم — الأزرق (شامي)
- **العمر الظاهر:** 25–28. **الطبقة:** متوسطة مع خشونة خفيفة. **السرعة:** سريعة 160–175 كلمة/د.
- **النبرة:** واثق ومباشر، وساخر بخفة ودّية، بلا تعجرف. يضحك على نفسه حين يخطئ.
- **اللهجة:** شامية بيضاء. مفردات: «هلّق»، «ما حدا»، «طيب»، «ماشي»، «قلتلكم»، و«العداد ما يلحقني!».
- **التحولات:** الحماس: كلمات أولى سريعة ونبرة انتصار. «مستحيل!»: ارتفاع حاد في الطبقة. التحسّر: هبوط سريع وسخرية من نفسه («ما حدا خبّرني!»).
- **ElevenLabs:** Stability 0.40 · Similarity 0.80 · Style 0.40 · Speed 1.05.

### ليان — السماوي (شامي)
- **العمر الظاهر:** 24–27. **الطبقة:** متوسطة دافئة وواضحة. **السرعة:** متوسطة 135–150 كلمة/د، ووقفات قصيرة قبل الإجابة.
- **النبرة:** هادئة، ذكية، واثقة بلا تصنّع. جملها قصيرة، وحين تتأكد تصير حاسمة.
- **اللهجة:** شامية بيضاء ناعمة. مفردات: «منيح»، «بعدني»، «هيك»، «بس»، و«مش كل شي بالسرعة.».
- **التحولات:** الحماس محسوب: تأكيد على الكلمة المفتاحية لا صراخ. الخطأ: نبرة خافتة («حسبتها غلط»). الفوز (حلقة 3): أعلى طاقة لها في القوس، لكن تبقى أهدأ من الآخرين.
- **ElevenLabs:** Stability 0.62 · Similarity 0.82 · Style 0.20 · Speed 0.97.

### عمر — الذهبي (شامي، صوت مستقل عن كريم)
- **العمر الظاهر:** 27–30. **الطبقة:** متوسطة إلى مرتفعة قليلاً، أخف وألمع من كريم (فرق واضح حتى لا يختلطا).
- **السرعة:** متقلبة: هادئ ماكر ثم انفجار سريع. **النبرة:** مرح وعفوي، ليس مهرّجاً.
- **اللهجة:** شامية بيضاء. مفردات: «شو»، «هلّق»، «بعطيك»، «حلوة»، و«لا تستعجلوا الحكم عليّ!».
- **التحولات:** الحماس: اندفاع مرتفع عند الخطف. «مستحيل!»: حادة وقصيرة. التحسّر: ضحكة على نفسه («بس للاعب الغلط»).
- **ElevenLabs:** Stability 0.36 · Similarity 0.78 · Style 0.45 · Speed 1.04.

### قواعد الأداء
- لا تصرخ الشخصيات الأربع بالطريقة نفسها. ولا ضحكات مصطنعة.
- وقفة قصيرة قبل إعلان الصحيح أو الخطأ (لقطة R5 الصامتة في السكربت).
- راشد لا يتكلم فوق لحظة احتفال متسابق.
- كلمات «مستحيل!» تُسجَّل منفصلة بثلاث نسخ لكل متسابق، ويُختار الأفضل.

## 3. مكتبة المؤثرات (SFX)

| اسم الإشارة في السكربت | الاستخدام بالضبط | الملف | الحالة / وصف الصوت المطلوب |
|---|---|---|---|
| whoosh_1 | ظهور اسم كل متسابق في الترحيب | whoosh_1 | موجود |
| whoosh_2 | ظهور سؤال السرعة وبعض الأسئلة | whoosh_2 | موجود |
| whoosh_3 | بطاقة الانتقال بين المراحل (متوسط/صعب) | whoosh_3 | موجود |
| whoosh_4 | القطع من الهوك إلى الشارة | whoosh_4 | موجود |
| riser_2 | الهوك + الدخول للمرحلة الصعبة | riser_2 | موجود |
| fx_trailer_boom_2 | ضربة الهوك + ظهور السؤال الحاسم | fx_trailer_boom_2 | موجود |
| ui_glass_swoosh_1 | ظهور إطار السؤال الزجاجي | ui_glass_swoosh_1 | موجود |
| ui_text_hit_2 | ظهور نص السؤال (بالتناوب مع glass_swoosh) | ui_text_hit_2 | موجود |
| ui_gold_shimmer_2 | إجابة عمر الصحيحة وفوزه فقط | ui_gold_shimmer_2 | موجود (محجوز لعمر) |
| audio_logo_2 | نهاية الشارة + نهاية الحلقة | audio_logo_2 | موجود |
| final-whistle | لحظة إعلان الفائز | final-whistle | موجود |
| whistle | احتياطي: بداية «ركلة الترجيح» عند التعادل | whistle | موجود |
| bed | بديل مؤقت تحت الترحيب والوداع حتى تُولَّد MUS_BED | bed | موجود |
| buzz_blue | ضغطة زر كريم | — | **جديد:** نقرة ميكانيكية قصيرة (15 مللي ثانية) + نبضة إلكترونية منخفضة نحو 180 هرتز، 0.35 ث، جافة بلا صدى. |
| buzz_cyan | ضغطة زر ليان | — | **جديد:** نفس العائلة، نبضة أنظف وأعلى نحو 320 هرتز مع لمعة زجاجية خفيفة، 0.35 ث. |
| buzz_gold | ضغطة زر عمر | — | **جديد:** نفس العائلة، نقرة مزدوجة خفيفة جداً + نغمة لامعة نحو 440 هرتز، 0.4 ث. |
| timer_tick | كل ثانية من المؤقت (10 ← 4) | — | **جديد:** تكة رقمية نظيفة، 60 مللي ثانية، نغمة ثابتة، مستوى منخفض تحت الحوار. |
| timer_last3 | آخر 3 ثوانٍ، ومؤقت سؤال السرعة والارتداد | — | **جديد:** ثلاث نبضات أعلى وأقصر تتصاعد نصف نغمة كل ثانية، تنتهي بقطع حاد. |
| answer_correct | إجابة صحيحة (كريم وليان) | — | **جديد:** ثلاث نغمات صاعدة مشرقة (سينث + جرس معدني بارد)، 0.7 ث، طابع بنفسجي/فضي لا ذهبي. |
| answer_wrong | إجابة خاطئة | — | **جديد:** نغمتان هابطتان مكتومتان + ضربة باص قصيرة، 0.6 ث، بلا صوت إنذار مزعج. |
| rebound_open | فتح «الارتداد» للاثنين الباقيين | — | **جديد:** سحبة هوائية سريعة من اليسار لليمين + نغمة تنبيه ماجنتا قصيرة، 0.8 ث. |
| score_up | العدّاد الرقمي يرتفع على لوحة النتيجة | — | **جديد:** «تكتكة» رقمية متسارعة تنتهي بنقرة، طولها يتبع عدد النقاط (0.3–0.9 ث). |
| minus_20 | الخصم في الحاسم | — | **جديد:** عدّاد هابط سريع + ضربة باص هابطة ثقيلة، 0.8 ث. |
| clue_reveal | ظهور كل تلميح في «مين اللاعب؟» | — | **جديد:** «شووب» زجاجي قصير + نقرة، 0.4 ث، نغمته ترتفع درجة مع كل تلميح. |
| decider_charge | الصمت قبل الحاسم | — | **جديد:** نبضة سب-باص بطيئة (60 BPM) مع شحن كهربائي خافت يرتفع 3 ث، يتوقف فجأة. |
| winner_sting | إعلان الفائز | — | **جديد:** تصاعد 1.5 ث ثم ضربة سينمائية + لمعة سينث صاعدة، 3 ث إجمالاً. |
| booth_open | فتح الغرف الزجاجية | — | **جديد:** قفل مغناطيسي يُفتح (كليك عميق) + انزلاق زجاج ميكانيكي ناعم 1.2 ث + هسهسة هواء خفيفة. |
| applause_trio | تصفيق المتسابقين للفائز | — | **جديد:** تصفيق حي لـ3 أشخاص في مساحة متوسطة مغلقة، 3 ث، بلا هتاف مدرجات. |
| stadium_air | أجواء الملعب المصغّر تحت الحلقة كلها | — | **جديد:** همهمة مساحة واسعة مغلقة + طنين إضاءة خافت جداً، حلقة 60 ث بلا كلام مفهوم (−30 dB تحت الحوار). |

## 4. الموسيقى

الشارة خارج النطاق (يتولاها محمد). المطلوب ثلاث قطع، كلها آلية بلا أصوات بشرية.

### MUS_BED — موسيقى الأسئلة بثلاث طبقات توتر
- **120 BPM، مفتاح D minor، بلا لحن رئيسي يشغل الأذن.** تُولَّد الطبقات الثلاث بالبرومبت نفسه مع تغيير سطر الطبقة، ثم تُرصّ فوق بعضها في المونتاج.
- **L1 (السهل):** نبض خفيف + باص ناعم + بلاكات سينث. مساحة كبيرة للحوار.
- **L2 (المتوسط):** يضاف باص نابض بالثُّمن + أربيجيو إلكتروني.
- **L3 (الصعب):** يضاف سينث داكن + هاي-هات أسرع (1/16) + ضربة منخفضة كل 4 مازورات.
- يقطع المؤقت الموسيقى عند ضغط الزر (−6 dB فوراً)، وتعود بعد إعلان النتيجة.

برومبت L1:
```
Original instrumental background bed for a premium TV football quiz show. 120 BPM, D minor, 60 seconds, seamless loop. Modern cinematic electronic sports style. Layer 1 only: soft steady electronic pulse, warm sub bass on beats 1 and 3, gentle synth plucks, airy pads, light tight percussion. Confident, focused, not busy. No lead melody, no vocals, no choir, no spoken words. Leave the midrange clear for Arabic dialogue. Broadcast-clean mix, no distortion.
```
برومبت L2:
```
Original instrumental background bed for a premium TV football quiz show. 120 BPM, D minor, 60 seconds, seamless loop, designed to stack on top of a soft Layer 1 bed. Layer 2 only: driving eighth-note pulsing bass, evolving electronic arpeggio, crisp electronic snare on 2 and 4. Competitive, rising focus. No lead melody, no vocals, no choir. Midrange kept clear for dialogue. Broadcast-clean mix.
```
برومبت L3:
```
Original instrumental background bed for a premium TV football quiz show. 120 BPM, D minor, 60 seconds, seamless loop, designed to stack on top of Layers 1 and 2. Layer 3 only: dark analog synth swells, fast sixteenth-note hi-hats, subtle ticking percussion, a low cinematic impact every four bars. Tense, high pressure, suspenseful. No lead melody, no vocals, no choir. Controlled low end, midrange clear for dialogue.
```

### MUS_DECIDER — موسيقى السؤال الحاسم
- **130 BPM، F minor، 40 ثانية.** تبدأ بضربة عميقة وصمت، ثم نبض باص قوي، ثم تسارع واضح في آخر 5 ثوانٍ، وتنتهي بفجوة متعمدة (لحظة الإجابة) ثم ضربة حل قصيرة.
```
Original instrumental final-question music for a premium TV football quiz show called "90 Seconds". 130 BPM, F minor, 40 seconds. Open with one deep cinematic impact followed by two seconds of near silence and a low magenta-dark synth drone. Then a strong rhythmic sub-bass pulse and tight modern drums. Build tension steadily with ticking percussion and rising synth layers; clearly accelerate in the last 5 seconds of the countdown. Leave a deliberate one-second gap for the contestant's answer, then a short powerful resolving hit. High stakes, dramatic, decisive. No vocals, no choir, no narration. Keep space for Arabic dialogue; avoid constant loud impacts. Fully original, do not imitate any existing soundtrack.
```

### MUS_OUTRO_12 — شارة النهاية (12 ثانية)
- **120 BPM، D major/minor مضيء، 12 ثانية بالضبط.** 0–3 ث ضربة + نسيج صاعد، 3–6 ث إيقاع الهوية، 6–9 ث تصاعد تحت جملة راشد الأخيرة، 9–12 ث ضربة ختام نظيفة ثم صمت للشعار.
```
Original 12-second instrumental closing theme for a premium TV football quiz show called "90 Seconds". 120 BPM. 0-3 s: strong cinematic opening hit with a rising electronic texture. 3-6 s: punchy electronic drums, deep bass and bright synth brass establish a confident rhythmic identity. 6-9 s: uplifting energetic build that sits under a short spoken line. 9-12 s: one memorable final hit with a clean ending and a short tail of silence for a logo reveal. Victorious, stylish, forward-looking. No vocals, no lyrics, no speech, no choir. Broadcast mastering, controlled bass, clean highs.
```

## 5. قواعد المزج

| العنصر | المستوى بالنسبة للحوار |
|---|---|
| الحوار | المرجع 0 dB |
| الموسيقى أثناء الحوار | −18 إلى −24 dB |
| stadium_air | −28 إلى −32 dB |
| أزرار المتسابقين | −8 إلى −12 dB |
| مؤثرات الإجابة والنقاط | −8 إلى −12 dB |
| الضربات (boom/winner_sting) | حسب اللحظة، ولا تغطي الكلام أبداً |

- تخفيض تلقائي (Ducking) للموسيقى عند أي كلام. أقصى ذروة −1 dBTP، والهدف نحو −16 LUFS للمنصات الاجتماعية.
- الصمت جزء من الصوت: قبل الحاسم صمت حقيقي ثانيتين (لقطة R5).
- اختبار نهائي على سماعة الهاتف قبل النشر.
