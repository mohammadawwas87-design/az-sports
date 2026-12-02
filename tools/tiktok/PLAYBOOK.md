# فقرات تيكتوك اليومية — دليل التشغيل (AZ SPORT)

كل الرسائل لمحمد بالعربي، قصيرة، وتُوقَّع: AZ SPORT — azsport.net

## قاعدة الجودة (من محمد — دائمة)
لا يُرفع أي عمل منقوص أبداً، لا إلى الطابور ولا إلى تيكتوك. قبل الإضافة للطابور أو النشر تأكد أن:
- ملفا kooora_days.json و kooora_crests.json وصلا فعلاً من التنزيلات (لا بدائل مؤقتة).
- كل فريق في الفيديو له شعار حقيقي في crests_k (لا أحرف أولى مكان الشعار).
- خذ لقطة من الفيديو وافحصها بعينك (التاريخ، الأوقات، الأسماء، الشعارات).
- build.py يرفض الصناعة ويطبع MISSING_CRESTS إن نقص شعار. عندها أعد تشغيل crests.js (روابط الشعارات في window.name تُفقد إن فُتح تبويب جديد، فشغّل scrape.js ثم crests.js في نفس التبويب)، وخذ أحدث ملف شعارات بحسب mtimeMs في device_list_dir، ويمكن فكّ أكثر من ملف شعارات في نفس crests_k.
- مجلد C:\Users\moham\Downloads يجب أن يكون موصولاً بالمهمة. إن لم يكن، أبلغ محمد ولا تكمل.
إن نقص أي شيء: لا تضف للطابور ولا تنشر، واحذف من الطابور أي نسخة منقوصة لنفس التاريخ، وأبلغ محمد بالنقص وسببه بدقة.

## التاريخ
ساعة الحاوية قد تكون غير دقيقة. خذ التاريخ والوقت الحقيقيين من تذكير النظام في بداية الجلسة، وحوّله لتوقيت الإمارات (UTC+4). هذا هو «اليوم» (D).
تُعرض الأوقات في الفيديو بتوقيت مكة (UTC+3)، كما في موقعنا.

## التحضير (في مجلد البداية /home/claude)
1. `git clone https://github.com/mohammadawwas87-design/az-sports.git` (إن لم يكن موجوداً)، ثم `cd az-sports/tools/tiktok`.
2. البيانات من كووورة عبر Claude in Chrome (أدوات mcp__claude-in-chrome__*، ابدأ بـ tabs_context_mcp وافتح تبويباً جديداً):
   - افتح https://www.kooora.com/ وانتظر 5 ثوانٍ، ثم شغّل محتوى `scrape.js` كاملاً عبر javascript_tool. ينزّل `kooora_days.json` إلى مجلد التنزيلات عند محمد.
   - في نفس التبويب افتح أي صورة على https://cdn.sportfeeds.io/ (مثلاً https://cdn.sportfeeds.io/sdl/images/team/crest/small/mfBZm8JMmDsS4PE5-6flw.png) ثم شغّل `crests.js`. ينزّل `kooora_crests.json`.
   - انقل الملفين للجلسة: mcp__remote-devices__device_stage_files من `C:\Users\moham\Downloads\` (إن لم يجد الملف انتظر 5 ثوانٍ وأعد؛ إن وُجدت نسخ مثل «(1)» خذ الأحدث بحسب device_list_dir).
   - `python3 unpack_crests.py <kooora_crests.json> crests_k`
3. صناعة الفيديو: `python3 build.py <kind> <kooora_days.json> crests_k /home/claude/<اسم>.mp4 <D بصيغة YYYY-MM-DD> [تاريخ الهدف]`
   - kind: `today` | `tomorrow` | `results`. يطبع سطراً يبدأ بـ OK ومعه `caption_date` (تاريخ الوصف). إن طبع NO_MATCHES فلا تنشر وأبلغ محمد.
   - الملف الناتج ≤ 3.8MB (حد أداة الرفع). يجب أن يكون داخل /home/claude.

## النشر على تيكتوك (حساب azsport في Chrome محمد)
1. منع التكرار: افتح https://www.tiktok.com/tiktokstudio/content واقرأ أول المنشورات. إن وُجد منشور يبدأ وصفه بنفس السطر الأول (نفس النوع ونفس التاريخ) فلا تنشر، وأنهِ بهدوء.
2. افتح https://www.tiktok.com/tiktokstudio/upload ، جد `input[type=file]` بأداة find، وارفع الملف بـ mcp__claude-in-chrome__file_upload (origin https://www.tiktok.com).
3. انتظر حتى يكتمل التحميل (Uploaded / تم التحميل).
4. الوصف: لوحة المفاتيح فقط (computer: left_click على خانة الوصف، ثم key "ctrl+a Delete"، ثم type لكل سطر و key "shift+Enter" بين الأسطر). ممنوع execCommand وممنوع Escape (يفسدان الصفحة).
5. «متى تنشر» = الآن، «من يمكنه رؤية» = الجميع، ثم اضغط «نشر / Post». تحقق في صفحة المحتوى أن المنشور ظهر.
6. أرسل لمحمد سطراً واحداً: ما الذي نُشر ومتى. إن فشل شيء، أبلغه بالسبب بدقة ولا تجرّب طرقاً ملتوية.

## الأوصاف الثابتة (DATE = caption_date)
- today:
  📅 جدول مباريات اليوم | DATE
  ⚽ أبرز مواجهات اليوم بتوقيت مكة المكرمة
  🔴 النتائج لحظة بلحظة على azsport.net
  (سطر فارغ) #AZSPORT #ازسبورت #مباريات_اليوم #جدول_المباريات #كرة_القدم #football
- results:
  ✅ نتائج مباريات أمس | DATE
  ⚽ أبرز النتائج من كل البطولات
  🔴 كل التفاصيل على azsport.net
  (سطر فارغ) #AZSPORT #ازسبورت #نتائج_المباريات #كرة_القدم #football
- tomorrow:
  🗓️ جدول مباريات الغد | DATE
  ⚽ لا تفوّت مواجهات الغد بتوقيت مكة المكرمة
  🔴 تابعنا على azsport.net
  (سطر فارغ) #AZSPORT #ازسبورت #مباريات_الغد #جدول_المباريات #كرة_القدم #football

## الطابور (فيديوهات محضّرة مسبقاً)
مهمة الظهر تحضّر فيديوهات وتضعها في `tools/tiktok/queue/<kind>-<تاريخ الهدف>.mp4` (git add/commit/push).
مهام النشر تستعمل الملف من الطابور إن وُجد لتاريخها، وإلا تصنعه من جديد بالخطوات أعلاه.
