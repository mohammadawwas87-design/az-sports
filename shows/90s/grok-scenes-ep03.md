# «90 ثانية» ح3 — لقطة Grok مخصصة لكل مشهد

مولّد تلقائياً من السكربت بـ `tools/s90/scene_prompts.py`. لكل مشهد فيه شخصية لقطة خاصة به (حجم يتناوب حتى لا تتكرر الزاوية، ومدة حسب طول الجملة، وانفعال من ملاحظة الإخراج).
يُولَّد بالترتيب مع كل تجدد لحصة Grok، وكل لقطة تُحفظ باسم `ح{ep}-مشهد{n}` في «02 لقطات Grok\<الشخصية>\مشاهد الحلقات» وتدخل المكتبة الدائمة.
| المشهد | الشخصية | اللقطة الأساسية | الجملة | المدة | الحالة |
|---|---|---|---|---|---|
| 1 | كريم | K2 | — | 6 ث | ⏳ |
| 2 | عمر | O2 | — | 6 ث | ⏳ |
| 3 | ليان | L1 | — | 6 ث | ⏳ |
| 4 | راشد | R7 | «اثنين ضغطوا... وواحدة استنّت!» | 6 ث | ⏳ |
| 6 | راشد | R1 | «يا هلا فيكم في «90 ثانية»! عمر فاز بالأولى، كريم … | 10 ث | ⏳ |
| 7 | كريم | K3 | «ليان، لا تزعلي... السرعة ما إلها دوا.» | 6 ث | ⏳ |
| 8 | ليان | L3 | «ولا الغلط.» | 6 ث | ⏳ |
| 9 | عمر | O3 | «وأنا فزت مرة... وما بمانع بالثانية.» | 6 ث | ⏳ |
| 10 | راشد | R2 | «نبدأ بالسهل: أول منتخب إفريقي يوصل نص نهائي كأس ا… | 10 ث | ⏳ |
| 12 | ليان | L2 | — | 6 ث | ⏳ |
| 13 | ليان | L3 | «المغرب.» | 6 ث | ⏳ |
| 14 | راشد | R3 | «المغرب، قطر 2022! وكان أول منتخب عربي يوصلها كمان… | 10 ث | ⏳ |
| 15 | ليان | L4 | — | 6 ث | ⏳ |
| 16 | راشد | R2 | «قوانين: زميل الحارس رمى له الكورة من رمية تماس...… | 10 ث | ⏳ |
| 18 | عمر | O2 | — | 6 ث | ⏳ |
| 19 | عمر | O3 | «لا! ممنوع!» | 6 ث | ⏳ |
| 20 | راشد | R3 | «صح! مثل التمريرة الخلفية بالرجل بالضبط... وإذا مس… | 10 ث | ⏳ |
| 21 | عمر | O4 | — | 6 ث | ⏳ |
| 22 | راشد | R2 | «سرعة، خمس ثواني! أول دولة إفريقية تستضيف كأس العا… | 10 ث | ⏳ |
| 23 | كريم | K2 | — | 6 ث | ⏳ |
| 24 | كريم | K3 | «جنوب إفريقيا!» | 6 ث | ⏳ |
| 25 | راشد | R3 | «صح! 2010... وصارت أول مستضيف بالتاريخ يطلع من دور… | 10 ث | ⏳ |
| 27 | راشد | R2 | «تاريخ: أول كأس أمم إفريقية، سنة 1957... مين البطل… | 10 ث | ⏳ |
| 28 | كريم | K2 | — | 6 ث | ⏳ |
| 29 | كريم | K3 | «غانا!» | 6 ث | ⏳ |
| 30 | راشد | R4 | «لا! يرتدّ!» | 6 ث | ⏳ |
| 31 | ليان | L2 | — | 6 ث | ⏳ |
| 32 | ليان | L3 | «مصر.» | 6 ث | ⏳ |
| 33 | راشد | R3 | «مصر! والمفاجأة: البطولة كلها كانت ثلاث منتخبات...… | 10 ث | ⏳ |
| 34 | كريم | K5 | «ثلاث منتخبات وغلطت؟ لا تعليق.» | 6 ث | ⏳ |
| 35 | راشد | R2 | «تحكيم: أول ضربة جزاء بالتاريخ تنحسب بالفار في كأس… | 10 ث | ⏳ |
| 37 | كريم | K2 | — | 6 ث | ⏳ |
| 38 | كريم | K3 | «غريزمان! فرنسا ضد أستراليا!» | 6 ث | ⏳ |
| 39 | راشد | R3 | «صح! الحكم قال كمّل... رجع للشاشة، وغيّر القرار. و… | 10 ث | ⏳ |
| 40 | كريم | K4 | «العداد ما يلحقني!» | 6 ث | ⏳ |
| 41 | راشد | R2 | «لقطة تاريخية: نهائي 99، بايرن متقدم لحد الدقيقة ت… | 10 ث | ⏳ |
| 43 | عمر | O2 | — | 6 ث | ⏳ |
| 44 | عمر | O3 | «سولشاير!» | 6 ث | ⏳ |
| 45 | راشد | R3 | «سولشاير! وصاحب التعادل شيرينغهام... والاثنين نزلو… | 10 ث | ⏳ |
| 47 | راشد | R2 | «أرقام نادرة: ربع نهائي 2006، الحارس البرتغالي ريك… | 10 ث | ⏳ |
| 49 | عمر | O2 | — | 6 ث | ⏳ |
| 50 | عمر | O3 | «ثلاثة!» | 6 ث | ⏳ |
| 51 | راشد | R3 | «ثلاثة! أول حارس يصدّ ثلاث بركلات ترجيح مونديال. و… | 10 ث | ⏳ |
| 52 | كريم | K6 | «مستحيل!» | 6 ث | ⏳ |
| 53 | عمر | O3 | «ستين... وبعدني ما بلّشت.» | 6 ث | ⏳ |
| 54 | راشد | R2 | «تاريخ: ريال مدريد فاز بأول خمس نسخ من كأس أوروبا،… | 10 ث | ⏳ |
| 56 | كريم | K2 | — | 6 ث | ⏳ |
| 57 | كريم | K3 | «دي ستيفانو!» | 6 ث | ⏳ |
| 58 | راشد | R3 | «ألفريدو دي ستيفانو! خمس نهائيات ورا بعض... وبالخا… | 10 ث | ⏳ |
| 59 | كريم | K9 | «تعادلنا يا عمر.» | 6 ث | ⏳ |
| 60 | راشد | R2 | «جماهيرية: أول حارس مرمى يسجّل هدف بتاريخ الدوري ا… | 10 ث | ⏳ |
| 62 | ليان | L1 | — | 6 ث | ⏳ |
| 63 | ليان | L2 | — | 6 ث | ⏳ |
| 64 | ليان | L3 | «بيتر شمايكل.» | 6 ث | ⏳ |
| 65 | راشد | R3 | «شمايكل! بس المفاجأة: مش مع مانشستر يونايتد... مع … | 10 ث | ⏳ |
| 66 | راشد | R5 | — | 6 ث | ⏳ |
| 67 | راشد | R9 | «كريم ستين، عمر ستين، ليان خمسين... والحاسم «مين ا… | 10 ث | ⏳ |
| 68 | راشد | R2 | «السؤال الحاسم... مين اللاعب؟» | 6 ث | ⏳ |
| 70 | كريم | K2 | — | 6 ث | ⏳ |
| 71 | كريم | K3 | «مارادونا!» | 6 ث | ⏳ |
| 72 | راشد | R4 | «لا! ناقص عشرين!» | 6 ث | ⏳ |
| 74 | عمر | O2 | — | 6 ث | ⏳ |
| 75 | عمر | O3 | «بيكنباور!» | 6 ث | ⏳ |
| 76 | راشد | R4 | «بيكنباور سواها... بس مش هو! ناقص عشرين!» | 10 ث | ⏳ |
| 78 | ليان | L9 | — | 6 ث | ⏳ |
| 79 | ليان | L2 | — | 6 ث | ⏳ |
| 80 | ليان | L3 | «ثمانية وتسعين... زائد عشرين. ديديه ديشان.» | 10 ث | ⏳ |
| 81 | راشد | R5 | — | 6 ث | ⏳ |
| 82 | راشد | R3 | «صح! ديشان، كابتن فرنسا 98 ومدرّبها 2018... وانضم … | 10 ث | ⏳ |
| 83 | كريم | K6 | «مستحيل!» | 6 ث | ⏳ |
| 84 | راشد | R6 | «ليان مية وعشرة! الفايزة بالحلقة الثالثة... ليان!» | 10 ث | ⏳ |
| 85 | ليان | L7 | — | 6 ث | ⏳ |
| 86 | ليان | L3 | «قلتلكم... مش كل شي بالسرعة.» | 6 ث | ⏳ |
| 87 | كريم | K8 | «ماشي... الهدوء طلع أخطر من السرعة.» | 6 ث | ⏳ |
| 88 | عمر | O8 | «ثلاث حلقات، ثلاث أبطال... هلّق صارت حلوة!» | 10 ث | ⏳ |
| 89 | راشد | R8 | «كل واحد معه فوز... والتعادل ما يعجبنا. مين يكسره؟… | 10 ث | ⏳ |

## الأوصاف

### مشهد 1 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: فلاش للأمام: ضغطة كريم.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 2 — عمر (O2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: ضغطة عمر.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 3 — ليان (L1، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: ليان قريبة، صامتة، نصف ابتسامة.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 4 — راشد (R7، 6 ث، medium-wide full-body shot)
الجملة: «اثنين ضغطوا... وواحدة استنّت!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He delivers a dramatic hook line with energy: raises one index finger, then opens both hands wide. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 6 — راشد (R1، 10 ث، medium shot from the knees up)
الجملة: «يا هلا فيكم في «90 ثانية»! عمر فاز بالأولى، كريم بالثانية... وليان الوحيدة بدون فوز. اليوم يا تكسر القاعدة، يا القاعدة تكسرها.»
ملاحظة الإخراج: ضوء أطول نصف ثانية على غرفة ليان.
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He welcomes the audience warmly with open arms, then gestures toward the studio around him while speaking. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 7 — كريم (K3، 6 ث، waist-up medium shot)
الجملة: «ليان، لا تزعلي... السرعة ما إلها دوا.»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 8 — ليان (L3، 6 ث، medium close-up from the chest up)
الجملة: «ولا الغلط.»
ملاحظة الإخراج: ردّ بارد سريع.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 9 — عمر (O3، 6 ث، close-up of the face and shoulders)
الجملة: «وأنا فزت مرة... وما بمانع بالثانية.»
ملاحظة الإخراج: عمر يذكّر أنه موجود.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 10 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «نبدأ بالسهل: أول منتخب إفريقي يوصل نص نهائي كأس العالم؟ العداد شغّال!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 12 — ليان (L2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 13 — ليان (L3، 6 ث، medium close-up from the chest up)
الجملة: «المغرب.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 14 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «المغرب، قطر 2022! وكان أول منتخب عربي يوصلها كمان.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 15 — ليان (L4، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She celebrates a correct answer: a quick fist pump and a bright smile, then settles. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 16 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «قوانين: زميل الحارس رمى له الكورة من رمية تماس... يقدر يمسكها بإيده؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 18 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 19 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «لا! ممنوع!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 20 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «صح! مثل التمريرة الخلفية بالرجل بالضبط... وإذا مسكها: ركلة حرة غير مباشرة.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 21 — عمر (O4، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He celebrates a correct answer: a quick fist pump and a bright smile, then settles. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 22 — راشد (R2، 10 ث، medium-wide full-body shot)
الجملة: «سرعة، خمس ثواني! أول دولة إفريقية تستضيف كأس العالم؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 23 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 24 — كريم (K3، 6 ث، medium close-up from the chest up)
الجملة: «جنوب إفريقيا!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 25 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «صح! 2010... وصارت أول مستضيف بالتاريخ يطلع من دور المجموعات.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 27 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «تاريخ: أول كأس أمم إفريقية، سنة 1957... مين البطل؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 28 — كريم (K2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 29 — كريم (K3، 6 ث، waist-up medium shot)
الجملة: «غانا!»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 30 — راشد (R4، 6 ث، medium-wide full-body shot)
الجملة: «لا! يرتدّ!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 31 — ليان (L2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 32 — ليان (L3، 6 ث، close-up of the face and shoulders)
الجملة: «مصر.»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 33 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «مصر! والمفاجأة: البطولة كلها كانت ثلاث منتخبات... مصر والسودان وإثيوبيا. وإثيوبيا وصلت النهائي بدون ما تلعب نص النهائي!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 34 — كريم (K5، 6 ث، waist-up medium shot)
الجملة: «ثلاث منتخبات وغلطت؟ لا تعليق.»
ملاحظة الإخراج: يضحك على نفسه.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He reacts to a wrong answer: closes eyes briefly, small head shake, rueful half-smile, disappointed mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 35 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «تحكيم: أول ضربة جزاء بالتاريخ تنحسب بالفار في كأس العالم، روسيا 2018... مين سددها؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 37 — كريم (K2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 38 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «غريزمان! فرنسا ضد أستراليا!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 39 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «صح! الحكم قال كمّل... رجع للشاشة، وغيّر القرار. والتاريخ انكتب.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 40 — كريم (K4، 6 ث، waist-up medium shot)
الجملة: «العداد ما يلحقني!»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He celebrates a correct answer: a quick fist pump and a bright smile, then settles. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 41 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «لقطة تاريخية: نهائي 99، بايرن متقدم لحد الدقيقة تسعين... ومانشستر يونايتد سجّل هدفين بالوقت بدل الضائع. مين سجّل هدف الفوز؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 43 — عمر (O2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 44 — عمر (O3، 6 ث، close-up of the face and shoulders)
الجملة: «سولشاير!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 45 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «سولشاير! وصاحب التعادل شيرينغهام... والاثنين نزلوا بدلاء!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 47 — راشد (R2، 10 ث، medium-wide full-body shot)
الجملة: «أرقام نادرة: ربع نهائي 2006، الحارس البرتغالي ريكاردو قدّام إنجلترا... كم ركلة ترجيح صدّ؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 49 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 50 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «ثلاثة!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 51 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «ثلاثة! أول حارس يصدّ ثلاث بركلات ترجيح مونديال. وقبلها بسنتين، قدّام إنجلترا كمان: شلح القفازات، صدّ ركلة... وسجّل الحاسمة بنفسه!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 52 — كريم (K6، 6 ث، close-up of the face and shoulders)
الجملة: «مستحيل!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He is shocked: eyes widen, mouth opens, leans back, says one short exclamation, shocked mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 53 — عمر (O3، 6 ث، waist-up medium shot)
الجملة: «ستين... وبعدني ما بلّشت.»
ملاحظة الإخراج: عمر يتصدر لأول مرة.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 54 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «تاريخ: ريال مدريد فاز بأول خمس نسخ من كأس أوروبا، من ستة وخمسين لستين. مين اللاعب اللي سجّل بالنهائيات الخمسة كلها؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 56 — كريم (K2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 57 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «دي ستيفانو!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 58 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «ألفريدو دي ستيفانو! خمس نهائيات ورا بعض... وبالخامس سجّل هاتريك.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 59 — كريم (K9، 6 ث، waist-up medium shot)
الجملة: «تعادلنا يا عمر.»
ملاحظة الإخراج: يلتفت نحو غرفة عمر.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short teasing line while turning the head toward a rival, then back to camera, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 60 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «جماهيرية: أول حارس مرمى يسجّل هدف بتاريخ الدوري الإنجليزي الممتاز؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 62 — ليان (L1، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 63 — ليان (L2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 64 — ليان (L3، 6 ث، waist-up medium shot)
الجملة: «بيتر شمايكل.»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 65 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «شمايكل! بس المفاجأة: مش مع مانشستر يونايتد... مع أستون فيلا ضد إيفرتون، 2001.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 66 — راشد (R5، 6 ث، medium-wide full-body shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He waits in tense silence, hand on chin, eyes moving left and right between contestants, no speaking, tense mood. Mouth stays closed, no speaking. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 67 — راشد (R9، 10 ث، medium shot from the knees up)
الجملة: «كريم ستين، عمر ستين، ليان خمسين... والحاسم «مين اللاعب؟» بستين. تلميح ورا تلميح، والغلط يخصم عشرين. اللي يستعجل... يخسر.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He introduces the final question seriously, leans slightly forward, raises his index finger slowly, then opens his palm toward the left, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 68 — راشد (R2، 6 ث، medium close-up from the chest up)
الجملة: «السؤال الحاسم... مين اللاعب؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 70 — كريم (K2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 71 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «مارادونا!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 72 — راشد (R4، 6 ث، medium-wide full-body shot)
الجملة: «لا! ناقص عشرين!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 74 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 75 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «بيكنباور!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 76 — راشد (R4، 10 ث، medium shot from the knees up)
الجملة: «بيكنباور سواها... بس مش هو! ناقص عشرين!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 78 — ليان (L9، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: تحسب على أصابعها بصمت ثم تبتسم.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short teasing line while turning the head toward a rival, then back to camera, serious mood. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 79 — ليان (L2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 80 — ليان (L3، 10 ث، medium close-up from the chest up)
الجملة: «ثمانية وتسعين... زائد عشرين. ديديه ديشان.»
ملاحظة الإخراج: بطيئة ومتأكدة.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 81 — راشد (R5، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He waits in tense silence, hand on chin, eyes moving left and right between contestants, no speaking, tense mood. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 82 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «صح! ديشان، كابتن فرنسا 98 ومدرّبها 2018... وانضم لزاغالو وبيكنباور!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 83 — كريم (K6، 6 ث، close-up of the face and shoulders)
الجملة: «مستحيل!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He is shocked: eyes widen, mouth opens, leans back, says one short exclamation, shocked mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 84 — راشد (R6، 10 ث، medium shot from the knees up)
الجملة: «ليان مية وعشرة! الفايزة بالحلقة الثالثة... ليان!»
ملاحظة الإخراج: فتح الغرف.
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces the winner: a dramatic pause, then extends one arm toward the winner and celebrates. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 85 — ليان (L7، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She celebrates winning: both arms up, big laugh, then points at the camera. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 86 — ليان (L3، 6 ث، medium close-up from the chest up)
الجملة: «قلتلكم... مش كل شي بالسرعة.»
ملاحظة الإخراج: ضربة القوس.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 87 — كريم (K8، 6 ث، close-up of the face and shoulders)
الجملة: «ماشي... الهدوء طلع أخطر من السرعة.»
ملاحظة الإخراج: يصفق ويقول عنوان الحلقة.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He applauds the winner with genuine sportsmanship, nodding and smiling. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 88 — عمر (O8، 10 ث، waist-up medium shot)
الجملة: «ثلاث حلقات، ثلاث أبطال... هلّق صارت حلوة!»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He applauds the winner with genuine sportsmanship, nodding and smiling. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 89 — راشد (R8، 10 ث، medium close-up from the chest up)
الجملة: «كل واحد معه فوز... والتعادل ما يعجبنا. مين يكسره؟ الحلقة الجاية على azsport.net.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He says goodbye: hand on chest, slight bow, friendly wave, teases the next episode. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
