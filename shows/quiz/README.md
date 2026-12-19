# برنامج الأسئلة الكرتوني — المرجع

- الدليل: https://claude.ai/artifact/6MvawSACZaAmVrVU3RkLgW (تبويب «سيناريو الحلقة 1» فيه برومبت الأداء الصوتي)
- لوحة التصميم: https://claude.ai/artifact/TFv9G4q9oAJ5AFSAqKSYxV
- الفريق: أزرو (المقدّم) · المدرب رزين (الخبير) · كُوّرة (المرافق المرح، بلا صوت يومياً). متكلم واحد في كل لحظة.

## الأصوات (ElevenLabs، مجموعة «AZ Quiz Favorites»)
- `AZ Quiz - Azro (Host)` — **معتمد من محمد 19 ديسمبر** — Voice Design v4، تينور شاب مشرق، عربية بيضاء بلمسة خليجية.
- `AZ Quiz - Coach Razin (Expert)` — **معتمد من محمد 19 ديسمبر** — Voice Design v4، باريتون عميق دافئ، ساخر بلطف.
- التوليد: Eleven v3 بوسوم الأداء ([excited] [short pause] [chuckles] [sighs] …)، كل سطر ملف مستقل بنسختين.

## أشكال الفم
`design/make_mouths.py` يولّد 7 أشكال (Rhubarb: X راحة، A م/ب، B ساكنة، C ي، D آ، E و، F ضم) لكل شخصية في `design/mouths/<char>_<V>.svg` من طبقة `<g id="mouth">` في الرسم الأصلي.
التحريك المقترح: Rhubarb Lip Sync (مفتوح المصدر، على المعالج، `--recognizer phonetic` للعربية) يحوّل ملف الصوت إلى جدول أشكال، ثم القالب يبدّل الشكل إطاراً إطاراً.
