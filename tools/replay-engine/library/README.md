# مكتبة الإنتاج ثلاثية الأبعاد — AZ SPORT (ذاكرة الكرة)
مكتبة ثابتة لكل الحلقات القادمة. لا نعيد تحميل أي ملف موجود هنا.

- `chars/` شخصيات Mixamo (FBX, T-pose). الفهرس: `chars/index.json` (الاسم، الملف، الجنس، البشرة، الشعر، اللحية، الملابس، صلاحيته كـ«رأس متبرّع»).
- `anims/` حركات Mixamo بدون جسم (FBX, Without Skin). الفهرس: `anims/index.json` (الفئة، الاسم، المدة، in-place).
- المحرك: `../engine.js` — جسم الطقم الثابت Bryce + زرع رأس أي شخصية (`pl.head`) + الطقم/الاسم/الرقم/الشعار.
- مراجع اللاعبين: `../../players/refs/` + `../../players/players.json`.

## طريقة الاستخدام
1. اختر لكل لاعب رأساً من `chars/index.json` الأقرب له (بشرة/شعر/لحية/شكل وجه).
2. اضبط `head`, `skin`, `beard`, `face` في players.json.
3. الحركات تُحمّل بالاسم من `anims/`.

## faces/index.json (WC2026 cards — 1324 players, 48 nations)
- Built from the user's World Cup.rar pack. Nation assigned by clustering card crest + kit icon, every cluster labelled by eye (48/48).
- Names are OCR (some garbled); `name_verified:true` marks hand-checked ones. `pos` mostly '?'.
- Usage policy: reference / 3D likeness only. Never on site pages.
- players.json entries carry `wc2026_card` → id in this index.
