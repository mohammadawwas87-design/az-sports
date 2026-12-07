# «90 ثانية» ح2 — لقطة Grok مخصصة لكل مشهد

مولّد تلقائياً من السكربت بـ `tools/s90/scene_prompts.py`. لكل مشهد فيه شخصية لقطة خاصة به (حجم يتناوب حتى لا تتكرر الزاوية، ومدة حسب طول الجملة، وانفعال من ملاحظة الإخراج).
يُولَّد بالترتيب مع كل تجدد لحصة Grok، وكل لقطة تُحفظ باسم `ح{ep}-مشهد{n}` في «02 لقطات Grok\<الشخصية>\مشاهد الحلقات» وتدخل المكتبة الدائمة.
| المشهد | الشخصية | اللقطة الأساسية | الجملة | المدة | الحالة |
|---|---|---|---|---|---|
| 1 | راشد | R7 | «عشر نقاط بس بين الثلاثة... وسؤال واحد بستين!» | 10 ث | ⏳ |
| 2 | كريم | K2 | — | 6 ث | ⏳ |
| 5 | راشد | R1 | «يا هلا فيكم من جديد في «90 ثانية»! عمر داخل علينا… | 10 ث | ⏳ |
| 6 | عمر | O9 | «كريم، إذا تعبت من الانتظار... بعطيك دوري.» | 10 ث | ⏳ |
| 7 | كريم | K9 | «خليه معك... بتحتاجه اليوم.» | 6 ث | ⏳ |
| 8 | راشد | R2 | «نبدأ بالجماهيرية: هدف «يد الله» لمارادونا، مونديا… | 10 ث | ⏳ |
| 10 | عمر | O2 | — | 6 ث | ⏳ |
| 11 | عمر | O3 | «إنجلترا!» | 6 ث | ⏳ |
| 12 | راشد | R3 | «إنجلترا! وبعدها بأربع دقايق بس سجّل «هدف القرن» ب… | 10 ث | ⏳ |
| 13 | راشد | R2 | «قوانين: لاعب سدد، الكورة ضربت الحكم... وغيّرت اتج… | 10 ث | ⏳ |
| 14 | كريم | K2 | — | 6 ث | ⏳ |
| 15 | كريم | K3 | «هدف طبعاً! الحكم جزء من الملعب!» | 6 ث | ⏳ |
| 16 | راشد | R4 | «كانت صح... قبل 2019! يرتدّ!» | 6 ث | ⏳ |
| 17 | ليان | L2 | — | 6 ث | ⏳ |
| 18 | ليان | L3 | «لا... كرة ساقطة.» | 6 ث | ⏳ |
| 19 | راشد | R3 | «صح! من 2019، إذا لمست الحكم ودخلت المرمى مباشرة: … | 10 ث | ⏳ |
| 20 | كريم | K5 | «من 2019؟! ما حدا خبّرني!» | 6 ث | ⏳ |
| 21 | راشد | R2 | «سرعة، خمس ثواني! منتخب خسر أول مباراة له بمونديال… | 10 ث | ⏳ |
| 22 | كريم | K2 | — | 6 ث | ⏳ |
| 23 | كريم | K3 | «إسبانيا!» | 6 ث | ⏳ |
| 24 | راشد | R3 | «إسبانيا! خسرت من سويسرا واحد–صفر... وبعدها باثنعش… | 10 ث | ⏳ |
| 25 | كريم | K4 | «العداد ما يلحقني!» | 6 ث | ⏳ |
| 27 | راشد | R2 | «يورو 2004 بالبرتغال... منتخب ما أحد رشّحه، فاز عل… | 10 ث | ⏳ |
| 28 | ليان | L1 | — | 6 ث | ⏳ |
| 29 | ليان | L2 | — | 6 ث | ⏳ |
| 30 | ليان | L3 | «اليونان.» | 6 ث | ⏳ |
| 31 | راشد | R3 | «اليونان! اثنين–واحد بالافتتاح، وواحد–صفر بالنهائي… | 10 ث | ⏳ |
| 32 | عمر | O3 | «مرتين بنفس البطولة؟ قاسية!» | 6 ث | ⏳ |
| 33 | راشد | R2 | «نهائي إسطنبول 2005، ليفربول وميلان... كم كانت الن… | 10 ث | ⏳ |
| 34 | عمر | O2 | — | 6 ث | ⏳ |
| 35 | عمر | O3 | «اثنين–صفر لميلان!» | 6 ث | ⏳ |
| 36 | راشد | R4 | «لا! يرتدّ!» | 6 ث | ⏳ |
| 37 | كريم | K2 | — | 6 ث | ⏳ |
| 38 | كريم | K3 | «ثلاثة–صفر!» | 6 ث | ⏳ |
| 39 | راشد | R3 | «ثلاثة–صفر! ومالديني سجّل بالدقيقة الأولى... وبالآ… | 10 ث | ⏳ |
| 40 | عمر | O5 | — | 6 ث | ⏳ |
| 41 | راشد | R2 | «تحكيم: ركلة ترجيح، الحارسة صدّتها، الكورة طلعت لف… | 10 ث | ⏳ |
| 42 | ليان | L1 | — | 6 ث | ⏳ |
| 43 | ليان | L2 | — | 6 ث | ⏳ |
| 44 | ليان | L3 | «هدف. الركلة ما بتخلص إلا لما توقف الكورة... مش كل… | 10 ث | ⏳ |
| 45 | راشد | R3 | «هدف! وصارت فعلاً: كأس العالم للسيدات 2023، السويد… | 10 ث | ⏳ |
| 46 | عمر | O6 | «مستحيل!» | 6 ث | ⏳ |
| 48 | راشد | R2 | «أرقام نادرة: الفرنسي جوست فونتين، مونديال 1958...… | 10 ث | ⏳ |
| 50 | عمر | O2 | — | 6 ث | ⏳ |
| 51 | عمر | O3 | «ثلاثتعش!» | 6 ث | ⏳ |
| 52 | راشد | R3 | «ثلاثتعش هدف بست مباريات... وبجزمة مستعارة من زميل… | 10 ث | ⏳ |
| 53 | عمر | O3 | «يعني المشكلة مش بالجزمة.» | 6 ث | ⏳ |
| 54 | راشد | R2 | «مين اللاعب؟ تلميح ورا تلميح...» | 6 ث | ⏳ |
| 57 | كريم | K2 | — | 6 ث | ⏳ |
| 58 | كريم | K3 | «بانينكا!» | 6 ث | ⏳ |
| 59 | راشد | R3 | «أنطونين بانينكا! لعبها لوب ناعمة بالنص، والحارس ط… | 10 ث | ⏳ |
| 60 | راشد | R2 | «قوانين: كم أقل عدد لاعبين لازم يكون بالملعب عشان … | 10 ث | ⏳ |
| 62 | ليان | L2 | — | 6 ث | ⏳ |
| 63 | ليان | L3 | «ثمانية.» | 6 ث | ⏳ |
| 64 | راشد | R4 | «لا! يرتدّ!» | 6 ث | ⏳ |
| 65 | عمر | O2 | — | 6 ث | ⏳ |
| 66 | عمر | O3 | «سبعة!» | 6 ث | ⏳ |
| 67 | راشد | R3 | «سبعة! وفي 2002، شيفيلد يونايتد ضد وست بروم: ثلاث … | 10 ث | ⏳ |
| 68 | ليان | L5 | «حسبتها غلط.» | 6 ث | ⏳ |
| 69 | راشد | R5 | — | 6 ث | ⏳ |
| 70 | راشد | R9 | «عمر خمسة وخمسين، كريم خمسين، ليان خمسة وأربعين...… | 10 ث | ⏳ |
| 71 | راشد | R2 | «السؤال الحاسم: فريق كان آخر الترتيب بالدوري الإنج… | 10 ث | ⏳ |
| 72 | كريم | K2 | — | 6 ث | ⏳ |
| 73 | كريم | K3 | «ليستر سيتي!» | 6 ث | ⏳ |
| 74 | راشد | R5 | — | 6 ث | ⏳ |
| 75 | راشد | R3 | «ليستر! آخر الترتيب وبفارق سبع نقاط عن النجاة... ن… | 10 ث | ⏳ |
| 76 | راشد | R6 | «كريم مية وعشرة! ردّ اعتباره بضغطة وحدة. الفايز با… | 10 ث | ⏳ |
| 77 | كريم | K7 | — | 6 ث | ⏳ |
| 78 | كريم | K3 | «قلتلكم... العداد ما يلحقني!» | 6 ث | ⏳ |
| 79 | عمر | O8 | «مبروك... الحلقة الجاية أنا وإنت.» | 6 ث | ⏳ |
| 80 | ليان | L8 | «اثنين فازوا... وأنا بعدني. منيح، هيك الجاية أحلى.… | 10 ث | ⏳ |
| 81 | راشد | R8 | «عمر فاز، كريم ردّ... وليان؟ بعدها ما قالت كلمتها.… | 10 ث | ⏳ |

## الأوصاف

### مشهد 1 — راشد (R7، 10 ث، medium-wide full-body shot)
الجملة: «عشر نقاط بس بين الثلاثة... وسؤال واحد بستين!»
ملاحظة الإخراج: فلاش للأمام. لا نكشف من فاز.
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He delivers a dramatic hook line with energy: raises one index finger, then opens both hands wide. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 2 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: يد كريم على الزر ثم قطع.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 5 — راشد (R1، 10 ث، medium shot from the knees up)
الجملة: «يا هلا فيكم من جديد في «90 ثانية»! عمر داخل علينا بطل، وكريم من الحلقة الماضية وهو يحسب... وليان هادية، وهذا اللي يخوّف.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He welcomes the audience warmly with open arms, then gestures toward the studio around him while speaking. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 6 — عمر (O9، 10 ث، medium close-up from the chest up)
الجملة: «كريم، إذا تعبت من الانتظار... بعطيك دوري.»
ملاحظة الإخراج: يلتفت نحو غرفة كريم ويبتسم.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short teasing line while turning the head toward a rival, then back to camera, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 7 — كريم (K9، 6 ث، close-up of the face and shoulders)
الجملة: «خليه معك... بتحتاجه اليوم.»
ملاحظة الإخراج: يلتفت نحو غرفة عمر.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short teasing line while turning the head toward a rival, then back to camera, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 8 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «نبدأ بالجماهيرية: هدف «يد الله» لمارادونا، مونديال 86... ضد أي منتخب؟ العداد شغّال!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 10 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 11 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «إنجلترا!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 12 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «إنجلترا! وبعدها بأربع دقايق بس سجّل «هدف القرن» بنفس المباراة. من الجدل للأسطورة بأربع دقايق!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 13 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «قوانين: لاعب سدد، الكورة ضربت الحكم... وغيّرت اتجاهها ودخلت المرمى. هدف ولا لا؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 14 — كريم (K2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 15 — كريم (K3، 6 ث، waist-up medium shot)
الجملة: «هدف طبعاً! الحكم جزء من الملعب!»
ملاحظة الإخراج: واثق جداً.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture, confident mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 16 — راشد (R4، 6 ث، medium close-up from the chest up)
الجملة: «كانت صح... قبل 2019! يرتدّ!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 17 — ليان (L2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 18 — ليان (L3، 6 ث، close-up of the face and shoulders)
الجملة: «لا... كرة ساقطة.»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 19 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «صح! من 2019، إذا لمست الحكم ودخلت المرمى مباشرة: الهدف يُلغى، وكرة ساقطة.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 20 — كريم (K5، 6 ث، waist-up medium shot)
الجملة: «من 2019؟! ما حدا خبّرني!»
ملاحظة الإخراج: تحسّر كوميدي.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He reacts to a wrong answer: closes eyes briefly, small head shake, rueful half-smile, disappointed mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 21 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «سرعة، خمس ثواني! منتخب خسر أول مباراة له بمونديال 2010... وبالآخر رفع الكأس. مين؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 22 — كريم (K2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 23 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «إسبانيا!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 24 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «إسبانيا! خسرت من سويسرا واحد–صفر... وبعدها باثنعش سنة عادتها الأرجنتين بعد خسارتها من السعودية!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 25 — كريم (K4، 6 ث، waist-up medium shot)
الجملة: «العداد ما يلحقني!»
ملاحظة الإخراج: رجع لثقته.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He celebrates a correct answer: a quick fist pump and a bright smile, then settles. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 27 — راشد (R2، 10 ث، medium-wide full-body shot)
الجملة: «يورو 2004 بالبرتغال... منتخب ما أحد رشّحه، فاز على صاحب الأرض مرتين: بالافتتاح وبالنهائي. مين؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 28 — ليان (L1، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: تفكر ثانيتين.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 29 — ليان (L2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 30 — ليان (L3، 6 ث، waist-up medium shot)
الجملة: «اليونان.»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 31 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «اليونان! اثنين–واحد بالافتتاح، وواحد–صفر بالنهائي... والبرتغال على أرضها!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 32 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «مرتين بنفس البطولة؟ قاسية!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 33 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «نهائي إسطنبول 2005، ليفربول وميلان... كم كانت النتيجة بين الشوطين؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 34 — عمر (O2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 35 — عمر (O3، 6 ث، waist-up medium shot)
الجملة: «اثنين–صفر لميلان!»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 36 — راشد (R4، 6 ث، medium-wide full-body shot)
الجملة: «لا! يرتدّ!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 37 — كريم (K2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 38 — كريم (K3، 6 ث، close-up of the face and shoulders)
الجملة: «ثلاثة–صفر!»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 39 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «ثلاثة–صفر! ومالديني سجّل بالدقيقة الأولى... وبالآخر ليفربول عادلها ثلاثة–ثلاثة وأخذ الكأس بالترجيح!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 40 — عمر (O5، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: تحسّر عمر.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He reacts to a wrong answer: closes eyes briefly, small head shake, rueful half-smile, disappointed mood. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 41 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «تحكيم: ركلة ترجيح، الحارسة صدّتها، الكورة طلعت لفوق ونزلت على الخط... وعدّت بمليمترات. هدف ولا لا؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 42 — ليان (L1، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She thinks silently, eyes toward the left side of the frame as if reading a screen, small focused frown, fingers tapping lightly. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 43 — ليان (L2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 44 — ليان (L3، 10 ث، waist-up medium shot)
الجملة: «هدف. الركلة ما بتخلص إلا لما توقف الكورة... مش كل شي بالسرعة.»
ملاحظة الإخراج: زرع الجملة للمرة الثانية في القوس.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 45 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «هدف! وصارت فعلاً: كأس العالم للسيدات 2023، السويد ضد أمريكا... تقنية خط المرمى حسمتها، وطلعت أمريكا!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 46 — عمر (O6، 6 ث، medium close-up from the chest up)
الجملة: «مستحيل!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He is shocked: eyes widen, mouth opens, leans back, says one short exclamation, shocked mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 48 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «أرقام نادرة: الفرنسي جوست فونتين، مونديال 1958... كم هدف سجّل بالبطولة كلها؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 50 — عمر (O2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 51 — عمر (O3، 6 ث، waist-up medium shot)
الجملة: «ثلاثتعش!»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 52 — راشد (R3، 10 ث، medium close-up from the chest up)
الجملة: «ثلاثتعش هدف بست مباريات... وبجزمة مستعارة من زميله، لأن جزمته انقطعت قبل البطولة!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 53 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «يعني المشكلة مش بالجزمة.»
ملاحظة الإخراج: ضحكة.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture, amused mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 54 — راشد (R2، 6 ث، medium-wide full-body shot)
الجملة: «مين اللاعب؟ تلميح ورا تلميح...»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 57 — كريم (K2، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 58 — كريم (K3، 6 ث، waist-up medium shot)
الجملة: «بانينكا!»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 59 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «أنطونين بانينكا! لعبها لوب ناعمة بالنص، والحارس طار على جنب... ومن يومها كل ركلة مثلها اسمها «بانينكا».»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 60 — راشد (R2، 10 ث، medium close-up from the chest up)
الجملة: «قوانين: كم أقل عدد لاعبين لازم يكون بالملعب عشان تكمل المباراة؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 62 — ليان (L2، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 63 — ليان (L3، 6 ث، close-up of the face and shoulders)
الجملة: «ثمانية.»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 64 — راشد (R4، 6 ث، medium-wide full-body shot)
الجملة: «لا! يرتدّ!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a wrong answer: shakes his head, palms down, then sweeps one hand sideways to pass the turn. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 65 — عمر (O2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 66 — عمر (O3، 6 ث، medium close-up from the chest up)
الجملة: «سبعة!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 67 — راشد (R3، 10 ث، medium shot from the knees up)
الجملة: «سبعة! وفي 2002، شيفيلد يونايتد ضد وست بروم: ثلاث حمرا وإصابتين... بقوا ستة، والحكم أنهى المباراة قبل نهايتها بثماني دقايق!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 68 — ليان (L5، 6 ث، close-up of the face and shoulders)
الجملة: «حسبتها غلط.»
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She reacts to a wrong answer: closes eyes briefly, small head shake, rueful half-smile, disappointed mood. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 69 — راشد (R5، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He waits in tense silence, hand on chin, eyes moving left and right between contestants, no speaking, tense mood. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 70 — راشد (R9، 10 ث، medium-wide full-body shot)
الجملة: «عمر خمسة وخمسين، كريم خمسين، ليان خمسة وأربعين... عشر نقاط بين الأول والأخير. والحاسم بستين، والغلط يخصم عشرين.»
ملاحظة الإخراج: إطفاء الإضاءة المحيطة.
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He introduces the final question seriously, leans slightly forward, raises his index finger slowly, then opens his palm toward the left, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 71 — راشد (R2، 10 ث، medium shot from the knees up)
الجملة: «السؤال الحاسم: فريق كان آخر الترتيب بالدوري الإنجليزي في أبريل 2015... وبعدها بسنة صار البطل. مين؟»
ملاحظة الإخراج: 
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He presents a question, pointing to a big screen on the left side of the frame while speaking clearly. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 72 — كريم (K2، 6 ث، waist-up medium shot)
الجملة: —
ملاحظة الإخراج: أسرع ضغطة في البرنامج، نُظهر رقم المؤقت.
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He slams the round buzzer with one hand in a quick decisive motion, then looks up alert. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 73 — كريم (K3، 6 ث، medium close-up from the chest up)
الجملة: «ليستر سيتي!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 74 — راشد (R5، 6 ث، medium close-up from the chest up)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He waits in tense silence, hand on chin, eyes moving left and right between contestants, no speaking, tense mood. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 75 — راشد (R3، 10 ث، medium-wide full-body shot)
الجملة: «ليستر! آخر الترتيب وبفارق سبع نقاط عن النجاة... نجا، وبعدها بسنة رفع الدوري!»
ملاحظة الإخراج: 
```
Static locked-off camera, medium-wide full-body shot, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces a correct answer: points toward a contestant, small celebratory fist, one clap. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his whole body stays fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 76 — راشد (R6، 10 ث، medium shot from the knees up)
الجملة: «كريم مية وعشرة! ردّ اعتباره بضغطة وحدة. الفايز بالحلقة الثانية: كريم!»
ملاحظة الإخراج: فتح الغرف.
```
Static locked-off camera, medium shot from the knees up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He announces the winner: a dramatic pause, then extends one arm toward the winner and celebrates. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 77 — كريم (K7، 6 ث، close-up of the face and shoulders)
الجملة: —
ملاحظة الإخراج: 
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He celebrates winning: both arms up, big laugh, then points at the camera. Mouth stays closed, no speaking. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 78 — كريم (K3، 6 ث، waist-up medium shot)
الجملة: «قلتلكم... العداد ما يلحقني!»
ملاحظة الإخراج: 
```
Static locked-off camera, waist-up medium shot, no zoom, no camera movement. Same man as the reference, identical face, dark hair, neat beard and identical clothing, seated behind the dark charcoal contestant desk with the glowing electric blue LED strip and the round electric blue buzzer. He speaks a short answer to the host with clear natural lip movement and a small hand gesture. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 79 — عمر (O8، 6 ث، medium close-up from the chest up)
الجملة: «مبروك... الحلقة الجاية أنا وإنت.»
ملاحظة الإخراج: يصفق ثم يلتفت نحو كريم.
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, blond spiky hair, blue eyes and identical clothing, seated behind the dark charcoal contestant desk with the glowing warm gold LED strip and the round warm gold buzzer. He applauds the winner with genuine sportsmanship, nodding and smiling, serious mood. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 80 — ليان (L8، 10 ث، close-up of the face and shoulders)
الجملة: «اثنين فازوا... وأنا بعدني. منيح، هيك الجاية أحلى.»
ملاحظة الإخراج: هدوء مخيف: هذا تشويق الحلقة 3.
```
Static locked-off camera, close-up of the face and shoulders, no zoom, no camera movement. Same woman as the reference, identical face, long brown hair and identical clothing, seated behind the dark charcoal contestant desk with the glowing bright cyan LED strip and the round bright cyan buzzer. She applauds the winner with genuine sportsmanship, nodding and smiling, calm and composed mood. Mouth moves naturally as if speaking, clear lip movement. She stays in place and her head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
### مشهد 81 — راشد (R8، 10 ث، medium close-up from the chest up)
الجملة: «عمر فاز، كريم ردّ... وليان؟ بعدها ما قالت كلمتها. الحلقة الجاية على azsport.net.»
ملاحظة الإخراج: 
```
Static locked-off camera, medium close-up from the chest up, no zoom, no camera movement. Same man as the reference, identical face, white thobe, white ghutra and black agal, small AZ SPORT pin on the chest. He says goodbye: hand on chest, slight bow, friendly wave, teases the next episode. Mouth moves naturally as if speaking, clear lip movement. He stays in place and his head and hands stay fully inside the frame. Background stays perfectly flat solid chroma-key green the whole time, even lighting, no shadows, no props, no text. Photorealistic, smooth natural motion.
```
