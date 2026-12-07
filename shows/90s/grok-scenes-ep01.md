# «90 ثانية» ح1 — لقطة Grok مخصصة لكل مشهد

مولّد تلقائياً من السكربت بـ `tools/s90/scene_prompts.py`. لكل مشهد فيه شخصية لقطة خاصة به (حجم يتناوب حتى لا تتكرر الزاوية، ومدة حسب طول الجملة، وانفعال من ملاحظة الإخراج).
يُولَّد بالترتيب مع كل تجدد لحصة Grok، وكل لقطة تُحفظ باسم `ح{ep}-مشهد{n}` في «02 لقطات Grok\<الشخصية>\مشاهد الحلقات» وتدخل المكتبة الدائمة.
| المشهد | الشخصية | اللقطة الأساسية | الجملة | المدة | الحالة |
|---|---|---|---|---|---|
| 1 | راشد | R7 | «إذا خسرتوا هالسؤال... بتخسرون كل شي!» | 6 ث | ⏳ |
| 2 | كريم | K6 | «مستحيل!» | 6 ث | ⏳ |
| 5 | راشد | R1 | «يا هلا والله ومرحبا في «90 ثانية»! ملعب صغير، ثلا… | 10 ث | ⏳ |
| 6 | كريم | K3 | «جاهز من زمان.» | 6 ث | ⏳ |
| 7 | عمر | O3 | «أنا؟ أنا جاي أتسلّى.» | 6 ث | ⏳ |
| 8 | راشد | R2 | «نبدأ من أول صفحة بالتاريخ: أول كأس عالم، سنة 1930… | 10 ث | ⏳ |
| 9 | كريم | K2 | — | 6 ث | ⏳ |
| 10 | كريم | K3 | «الأوروغواي!» | 6 ث | ⏳ |
| 11 | راشد | R3 | «صح! والغريب؟ النهائي انلعب بكورتين: شوط بكورة الأ… | 10 ث | ⏳ |
| 12 | كريم | K4 | «العداد ما يلحقني!» | 6 ث | ⏳ |
| 13 | راشد | R2 | «سهل... بس بيخدع: كم متر بين نقطة الجزاء وخط المرم… | 10 ث | ⏳ |
| 14 | ليان | L2 | — | 6 ث | ⏳ |
| 15 | ليان | L3 | «إحدعش متر... يعني اثنعش ياردة.» | 6 ث | ⏳ |
| 16 | راشد | R3 | «مضبوط! وتدرون مين اقترح ضربة الجزاء؟ حارس مرمى إي… | 10 ث | ⏳ |
| 17 | عمر | O3 | «حارس... وعمل الفخ لحاله؟» | 6 ث | ⏳ |
| 18 | راشد | R2 | «سرعة! خمس ثواني بس: المنتخب الوحيد اللي لعب بكل ن… | 10 ث | ⏳ |
| 19 | كريم | K2 | — | 6 ث | ⏳ |
| 20 | كريم | K3 | «البرازيل!» | 6 ث | ⏳ |
| 21 | راشد | R3 | «صح! ثلاث وعشرين مشاركة، وما غابت ولا مرة.» | 10 ث | ⏳ |
| 22 | عمر | O1 | — | 6 ث | ⏳ |
| 24 | راشد | R2 | «لقطة تاريخية: ماراكانا 1950، البرازيل قدّام جمهور… | 10 ث | ⏳ |
| 25 | عمر | O2 | — | 6 ث | ⏳ |
| 26 | عمر | O3 | «اثنين–واحد للأوروغواي!» | 6 ث | ⏳ |
| 27 | راشد | R3 | «صح! والمفاجأة: هذي ما كانت نهائي أصلاً! 1950 البط… | 10 ث | ⏳ |
| 28 | عمر | O4 | «لا تستعجلوا الحكم عليّ!» | 6 ث | ⏳ |
| 29 | راشد | R2 | «مين اللاعب؟ التلميحات تنزل وحدة وحدة... وكل ما ان… | 10 ث | ⏳ |
| 32 | ليان | L2 | — | 6 ث | ⏳ |
| 33 | ليان | L3 | «زين الدين زيدان.» | 6 ث | ⏳ |
| 34 | راشد | R3 | «صح! والتلميح الثالث اللي ما احتجناه: بنفس النهائي… | 10 ث | ⏳ |
| 35 | كريم | K3 | «كنت بقولها من أول تلميح!» | 6 ث | ⏳ |
| 36 | ليان | L3 | «بس ما قلتها.» | 6 ث | ⏳ |
| 37 | راشد | R2 | «تحكيم: حارس نفّذ ضربة مرمى، الكورة طارت... ورجعت … | 10 ث | ⏳ |
| 38 | كريم | K2 | — | 6 ث | ⏳ |
| 39 | كريم | K3 | «هدف عكسي!» | 6 ث | ⏳ |
| 40 | راشد | R4 | «لا! يرتدّ... خمس ثواني!» | 6 ث | ⏳ |
| 41 | عمر | O2 | — | 6 ث | ⏳ |
| 42 | عمر | O3 | «ركنية للخصم!» | 6 ث | ⏳ |
| 43 | راشد | R3 | «صح! ضربة المرمى ما تنحسب بمرمى صاحبها... ركنية. ب… | 10 ث | ⏳ |
| 44 | كريم | K5 | — | 6 ث | ⏳ |
| 46 | راشد | R2 | «أرقام نادرة: مونديال 94، الروسي أوليغ سالينكو ضد … | 10 ث | ⏳ |
| 47 | ليان | L1 | — | 6 ث | ⏳ |
| 48 | ليان | L2 | — | 6 ث | ⏳ |
| 49 | ليان | L3 | «خمسة... مش كل شي بالسرعة.» | 6 ث | ⏳ |
| 50 | راشد | R3 | «خمسة! وروسيا طلعت من الدور الأول بعدها... وبنفس ا… | 10 ث | ⏳ |
| 51 | عمر | O6 | «مستحيل!» | 6 ث | ⏳ |
| 52 | راشد | R2 | «انتبهوا: قبل مبابي بنهائي 2022، لاعب واحد بس بالت… | 10 ث | ⏳ |
| 53 | كريم | K2 | — | 6 ث | ⏳ |
| 54 | كريم | K3 | «جيف هيرست! ستة وستين!» | 6 ث | ⏳ |
| 55 | راشد | R3 | «صح! ويمبلي 1966. ومبابي صار الثاني بعده... بس خسر… | 10 ث | ⏳ |
| 56 | كريم | K4 | — | 6 ث | ⏳ |
| 57 | راشد | R2 | «رقم ما ينسى: ميسي في سنة 2012... كم هدف سجّل بسنة… | 10 ث | ⏳ |
| 58 | عمر | O2 | — | 6 ث | ⏳ |
| 59 | عمر | O3 | «خمسة وثمانين!» | 6 ث | ⏳ |
| 60 | راشد | R4 | «لا! بس قريب... خمسة وثمانين هو رقم مولر القديم! ي… | 10 ث | ⏳ |
| 61 | كريم | K2 | — | 6 ث | ⏳ |
| 62 | كريم | K3 | «واحد وتسعين!» | 6 ث | ⏳ |
| 63 | راشد | R3 | «واحد وتسعين! وكسر رقم غيرد مولر اللي صمد من 1972.… | 10 ث | ⏳ |
| 64 | عمر | O5 | «عرفت الرقم... بس للاعب الغلط.» | 6 ث | ⏳ |
| 65 | راشد | R5 | — | 6 ث | ⏳ |
| 66 | راشد | R9 | «كريم خمسة وستين، ليان ستين، عمر ثلاثين... والحاسم… | 10 ث | ⏳ |
| 67 | راشد | R2 | «السؤال الحاسم: أول حارس مرمى بالتاريخ ياخذ الكرة … | 10 ث | ⏳ |
| 68 | كريم | K2 | — | 6 ث | ⏳ |
| 69 | كريم | K3 | «بوفون!» | 6 ث | ⏳ |
| 70 | راشد | R4 | «غلط! ناقص عشرين... والسؤال مفتوح!» | 6 ث | ⏳ |
| 71 | ليان | L1 | — | 6 ث | ⏳ |
| 72 | عمر | O2 | — | 6 ث | ⏳ |
| 73 | عمر | O3 | «أوليفر كان! ألفين واثنين!» | 6 ث | ⏳ |
| 74 | راشد | R5 | — | 6 ث | ⏳ |
| 75 | راشد | R3 | «صح! أوليفر كان، كوريا واليابان 2002. والمفارقة؟ غ… | 10 ث | ⏳ |
| 76 | كريم | K6 | «مستحيل!» | 6 ث | ⏳ |
| 77 | راشد | R6 | «النتيجة النهائية... عمر تسعين! من آخر الترتيب للم… | 10 ث | ⏳ |
| 78 | عمر | O7 | — | 6 ث | ⏳ |
| 79 | عمر | O3 | «قلتلكم... لا تستعجلوا الحكم عليّ!» | 6 ث | ⏳ |
| 80 | ليان | L8 | «مبروك... بس لا تتعوّد.» | 6 ث | ⏳ |
| 81 | كريم | K9 | «استمتع فيها يا عمر... الحلقة الجاية حسابنا.» | 10 ث | ⏳ |
| 82 | راشد | R8 | «عمر فاز، وكريم يبي ثأره، وليان بعدها ما قالت كلمت… | 10 ث | ⏳ |

## الأوصاف

### مشهد 1 — راشد (R7، 6 ث، medium-wide full-body shot)
الجملة: «إذا خسرتوا هالسؤال... بتخسرون كل شي!»
ملاحظة الإخراج: فلاش للأمام من نهاية الحلقة. قطع حاد من أول فريم.
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He delivers a dramatic hook line with energy: raises one index finger, then opens both hands wide. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 2 — كريم (K6، 6 ث، waist-up medium shot)
الجملة: «مستحيل!»
ملاحظة الإخراج: لقطة كريم من لحظة الحاسم. نقطع قبل أن نكشف السبب.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He is shocked: eyes widen, mouth opens, leans back, says one short exclamation, shocked mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 5 — راشد (R1، 10 ث، medium shot from the knees up)
الجملة: «يا هلا والله ومرحبا في «90 ثانية»! ملعب صغير، ثلاث غرف قزاز، وعشر أسئلة. أول من يضغط... يجاوب.»
ملاحظة الإخراج: راشد في دائرة المنتصف. إضاءة كل غرفة تشتعل مع اسمها: كريم ثم ليان (يسار) ثم عمر (يمين).
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He welcomes the audience warmly with open arms, then gestures toward the studio around him while speaking. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 6 — كريم (K3، 6 ث، medium close-up from the chest up)
الجملة: «جاهز من زمان.»
ملاحظة الإخراج: ثقة سريعة.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture, confident mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 7 — عمر (O3، 6 ث، close-up of the face and shoulders)
الجملة: «أنا؟ أنا جاي أتسلّى.»
ملاحظة الإخراج: يزرع الاستهانة به.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 8 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «نبدأ من أول صفحة بالتاريخ: أول كأس عالم، سنة 1930... مين رفعها؟ العداد شغّال!»
ملاحظة الإخراج: راشد يشير للشاشة يساره.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 9 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: خط ضوئي من غرفته للشاشة.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 10 — كريم (K3، 6 ث، medium close-up from the chest up)
الجملة: «الأوروغواي!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 11 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «صح! والغريب؟ النهائي انلعب بكورتين: شوط بكورة الأرجنتين وكانت متقدمة، وشوط بكورة الأوروغواي... وفازت أربعة–اثنين!»
ملاحظة الإخراج: المعلومة المفاجئة تظهر نصاً على الشاشة.
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 12 — كريم (K4، 6 ث، close-up of the face and shoulders)
الجملة: «العداد ما يلحقني!»
ملاحظة الإخراج: أول استخدام لجملته المميزة.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He celebrates a correct answer: a quick fist pump and a bright smile, then settles. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 13 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «سهل... بس بيخدع: كم متر بين نقطة الجزاء وخط المرمى؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 14 — ليان (L2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 15 — ليان (L3، 6 ث، medium close-up from the chest up)
الجملة: «إحدعش متر... يعني اثنعش ياردة.»
ملاحظة الإخراج: هادئة ودقيقة.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture, calm and composed mood. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 16 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «مضبوط! وتدرون مين اقترح ضربة الجزاء؟ حارس مرمى إيرلندي... واعتمدوها سنة 1891!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 17 — عمر (O3، 6 ث، close-up of the face and shoulders)
الجملة: «حارس... وعمل الفخ لحاله؟»
ملاحظة الإخراج: ضحكة الحلقة الأولى.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture, amused mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 18 — راشد (R2، 10 ث، medium-wide full-body shot)
الجملة: «سرعة! خمس ثواني بس: المنتخب الوحيد اللي لعب بكل نسخ كأس العالم؟»
ملاحظة الإخراج: إيقاع أسرع في المونتاج.
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 19 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: كريم يضغط قبل أن يكمل راشد تقريباً.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 20 — كريم (K3، 6 ث، medium close-up from the chest up)
الجملة: «البرازيل!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 21 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «صح! ثلاث وعشرين مشاركة، وما غابت ولا مرة.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 22 — عمر (O1، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: عمر يفكر بصمت وينظر للوحة: ما زال صفراً.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 24 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «لقطة تاريخية: ماراكانا 1950، البرازيل قدّام جمهورها ضد الأوروغواي، واللقب على المحك... كم انتهت؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 25 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 26 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «اثنين–واحد للأوروغواي!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 27 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «صح! والمفاجأة: هذي ما كانت نهائي أصلاً! 1950 البطولة الوحيدة بلا نهائي، والبرازيل كان يكفيها التعادل.»
ملاحظة الإخراج: ui_gold_shimmer_2 محجوز للحظات عمر فقط.
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 28 — عمر (O4، 6 ث، close-up of the face and shoulders)
الجملة: «لا تستعجلوا الحكم عليّ!»
ملاحظة الإخراج: أول استخدام لجملته.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He celebrates a correct answer: a quick fist pump and a bright smile, then settles. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 29 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «مين اللاعب؟ التلميحات تنزل وحدة وحدة... وكل ما انتظرت، سهلت عليك وعلى غيرك.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 32 — ليان (L2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 33 — ليان (L3، 6 ث، medium close-up from the chest up)
الجملة: «زين الدين زيدان.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 34 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «صح! والتلميح الثالث اللي ما احتجناه: بنفس النهائي طلع بالحمرا... وكانت آخر مباراة بمسيرته.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 35 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «كنت بقولها من أول تلميح!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 36 — ليان (L3، 6 ث، waist-up medium shot)
الجملة: «بس ما قلتها.»
ملاحظة الإخراج: ابتسامة باردة. أول شرارة ليان/كريم.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 37 — راشد (R2، 10 ث، medium-wide full-body shot)
الجملة: «تحكيم: حارس نفّذ ضربة مرمى، الكورة طارت... ورجعت دخلت مرماه هو بدون ما يلمسها أحد. وش يصفّر الحكم؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 38 — كريم (K2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 39 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «هدف عكسي!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 40 — راشد (R4، 6 ث، medium shot from the knees up)
الجملة: «لا! يرتدّ... خمس ثواني!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 41 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 42 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «ركنية للخصم!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 43 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «صح! ضربة المرمى ما تنحسب بمرمى صاحبها... ركنية. بس لو دخلت مرمى الخصم مباشرة؟ هدف!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 44 — كريم (K5، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: كريم يتحسر ويرمق عمر.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He reacts to a wrong answer: closes eyes briefly, small head shake, rueful half-smile, disappointed mood. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 46 — راشد (R2، 10 ث، medium-wide full-body shot)
الجملة: «أرقام نادرة: مونديال 94، الروسي أوليغ سالينكو ضد الكاميرون... كم هدف سجّل بمباراة وحدة؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 47 — ليان (L1، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: ليان تنتظر ثانيتين قبل الضغط: أسلوبها.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 48 — ليان (L2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 49 — ليان (L3، 6 ث، close-up of the face and shoulders)
الجملة: «خمسة... مش كل شي بالسرعة.»
ملاحظة الإخراج: أول زرع لجملتها المميزة.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 50 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «خمسة! وروسيا طلعت من الدور الأول بعدها... وبنفس المباراة سجّل للكاميرون روجيه ميلا، وعمره اثنين وأربعين!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 51 — عمر (O6، 6 ث، waist-up medium shot)
الجملة: «مستحيل!»
ملاحظة الإخراج: صدمة من عمر ميلا.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He is shocked: eyes widen, mouth opens, leans back, says one short exclamation, shocked mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 52 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «انتبهوا: قبل مبابي بنهائي 2022، لاعب واحد بس بالتاريخ سجّل هاتريك بنهائي كأس العالم... مين؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 53 — كريم (K2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 54 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «جيف هيرست! ستة وستين!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 55 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «صح! ويمبلي 1966. ومبابي صار الثاني بعده... بس خسر الكأس بالترجيح.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 56 — كريم (K4، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: قبضة احتفال.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He celebrates a correct answer: a quick fist pump and a bright smile, then settles. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 57 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «رقم ما ينسى: ميسي في سنة 2012... كم هدف سجّل بسنة ميلادية وحدة؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 58 — عمر (O2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 59 — عمر (O3، 6 ث، close-up of the face and shoulders)
الجملة: «خمسة وثمانين!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 60 — راشد (R4، 10 ث، medium close-up from the chest up)
الجملة: «لا! بس قريب... خمسة وثمانين هو رقم مولر القديم! يرتدّ!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 61 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 62 — كريم (K3، 6 ث، medium close-up from the chest up)
الجملة: «واحد وتسعين!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 63 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «واحد وتسعين! وكسر رقم غيرد مولر اللي صمد من 1972.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 64 — عمر (O5، 6 ث، close-up of the face and shoulders)
الجملة: «عرفت الرقم... بس للاعب الغلط.»
ملاحظة الإخراج: يضحك على نفسه.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He reacts to a wrong answer: closes eyes briefly, small head shake, rueful half-smile, disappointed mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 65 — راشد (R5، 6 ث، medium shot from the knees up)
الجملة: —
ملاحظة الإخراج: صمت كامل ثانيتين: أقوى من أي مؤثر.
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He waits in tense silence, hand on chin, eyes moving left and right between contestants, no speaking, tense mood. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 66 — راشد (R9، 10 ث، medium close-up from the chest up)
الجملة: «كريم خمسة وستين، ليان ستين، عمر ثلاثين... والحاسم بستين. يعني ولا واحد طلع من الملعب. والغلط هنا يخصم عشرين.»
ملاحظة الإخراج: الإضاءة المحيطة تنطفئ وتبقى الشاشة والغرف.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He introduces the final question seriously, leans slightly forward, raises his index finger slowly, then opens his palm toward the left, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 67 — راشد (R2، 10 ث، medium-wide full-body shot)
الجملة: «السؤال الحاسم: أول حارس مرمى بالتاريخ ياخذ الكرة الذهبية لأفضل لاعب في كأس العالم... مين؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 68 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: يضغط في أول ثانية.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 69 — كريم (K3، 6 ث، medium close-up from the chest up)
الجملة: «بوفون!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 70 — راشد (R4، 6 ث، medium shot from the knees up)
الجملة: «غلط! ناقص عشرين... والسؤال مفتوح!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 71 — ليان (L1، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: ليان تحلّل... وتتأخر نصف ثانية.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 72 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: يسبقها.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 73 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «أوليفر كان! ألفين واثنين!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 74 — راشد (R5، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: تعليق متعمد قبل الحكم.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He waits in tense silence, hand on chin, eyes moving left and right between contestants, no speaking, tense mood. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 75 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «صح! أوليفر كان، كوريا واليابان 2002. والمفارقة؟ غلط غلطة وحدة بالبطولة كلها... بالنهائي، وجاب منها رونالدو هدف!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 76 — كريم (K6، 6 ث، close-up of the face and shoulders)
الجملة: «مستحيل!»
ملاحظة الإخراج: عودة للقطة الهوك: الآن نفهمها.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He is shocked: eyes widen, mouth opens, leans back, says one short exclamation, shocked mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 77 — راشد (R6، 10 ث، medium shot from the knees up)
الجملة: «النتيجة النهائية... عمر تسعين! من آخر الترتيب للمركز الأول بسؤال واحد! الفايز بأول حلقة: عمر!»
ملاحظة الإخراج: فتح الغرف: الأبواب الزجاجية تنزلق (Blender) على لقطة احتفال عمر.
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces the winner: a dramatic pause, then extends one arm toward the winner and celebrates. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 78 — عمر (O7، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He celebrates winning: both arms up, big laugh, then points at the camera. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 79 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «قلتلكم... لا تستعجلوا الحكم عليّ!»
ملاحظة الإخراج: الجملة المميزة كضربة ختام.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 80 — ليان (L8، 6 ث، close-up of the face and shoulders)
الجملة: «مبروك... بس لا تتعوّد.»
ملاحظة الإخراج: تصفق ثم تقول جملتها (تُقطع على L3 للكلام).
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She applauds the winner with genuine sportsmanship, nodding and smiling. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 81 — كريم (K9، 10 ث، waist-up medium shot)
الجملة: «استمتع فيها يا عمر... الحلقة الجاية حسابنا.»
ملاحظة الإخراج: يلتفت نحو غرفة عمر: بداية الثأر.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short teasing line while turning the head toward a rival, then back to camera, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 82 — راشد (R8، 10 ث، medium close-up from the chest up)
الجملة: «عمر فاز، وكريم يبي ثأره، وليان بعدها ما قالت كلمتها. الحلقة الجاية على azsport.net.»
ملاحظة الإخراج: لا دعوة للتعليق أو التصويت.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He says goodbye: hand on chest, slight bow, friendly wave, teases the next episode. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
