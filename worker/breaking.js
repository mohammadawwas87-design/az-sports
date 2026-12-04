// العاجل في AZ SPORT — يُستخرج من أخبارنا المنشورة فعلاً (index) بقواعد صارمة متفق عليها:
// P0 = خبر رسمي/مؤكد من مصدرين على الأقل، وبلا أي من المستثنيات (وفيات، قضايا، عقوبات، شائعات، تقارير غير مؤكدة).
// يُعرض في شريط العاجل بصفحة /today وبقية الموقع عبر GET /api/breaking.

const STRONG = /رسمي|رسميا|رسمياً|يعلن|أعلن|تعلن|أعلنت|يتعاقد|تعاقد|يضم|ضم |يقيل|أقال|إقالة|يعيّن|يعين|تعيين|يجدد|جدد|تجديد|يوقع|وقّع|ينضم|انضمام|يتوج|تتويج/;
const BAD = /شائع|تقارير|مصادر|قد |ربما|يقترب|اقتراب|مفاوض|اهتمام|يرغب|رغبة|يدرس|محتمل|وفاة|توفي|يتوفى|رحيل .{0,20}عن عالمنا|اعتقال|محكمة|قضية|اتهام|متهم|إيقاف|عقوبة|غرامة|تحقيق|فساد/;
const CATS = new Set(['انتقالات', 'رسمي', 'إقالات', 'تعيينات', 'تجديد عقود']);

export function classify(a) {
  const t = String(a.title || '') + ' ' + String(a.summary || '');
  if (BAD.test(t)) return null;
  const nsrc = a.card && a.card.source ? String(a.card.source).split('·').filter(s => s.trim()).length : 0;
  const official = /رسمي|رسميا|رسمياً/.test(t) || a.category === 'رسمي';
  if (CATS.has(a.category) && STRONG.test(String(a.title || '')) && (official || nsrc >= 2)) return 'P0';
  return null;
}

export async function breakingApi(env, json) {
  const KV = env.ARTICLES;
  const idx = JSON.parse((await KV.get('index')) || '[]');
  const now = Date.now(), day = 864e5;
  const fresh = idx.filter(a => a.at && now - Date.parse(a.at) < day && !a.region);
  const link = a => '/news?az=' + encodeURIComponent(a.id);
  const breaking = fresh.map(a => ({ a, level: classify(a) })).filter(x => x.level)
    .slice(0, 8).map(({ a, level }) => ({ id: a.id, title: a.title, at: a.at, level, url: link(a) }));
  const latest = fresh.slice(0, 15).map(a => ({ id: a.id, title: a.title, at: a.at, category: a.category, url: link(a) }));
  return json({ breaking, latest, at: new Date().toISOString() }, 200, 60);
}

// الموجز (صباحي/مسائي): أهم أخبار آخر h ساعة (افتراضياً 12) من أخبارنا المنشورة فقط، بلا أخبار المناطق.
// الترتيب: العاجل P0 أولاً، ثم أخبار الأقسام الثقيلة (انتقالات/رسمي/نتائج/منتخبات)، ثم الأحدث. خبر واحد لكل عنوان متقارب.
const HEAVY = { 'رسمي': 5, 'انتقالات': 4, 'إقالات': 4, 'تعيينات': 3, 'تجديد عقود': 3, 'نتائج': 3, 'منتخبات': 3, 'دوري أبطال أوروبا': 3, 'الكرة العربية': 3, 'إصابات': 2 };
export async function digestApi(env, json, url) {
  const h = Math.min(24, Math.max(3, +(url.searchParams.get('h') || 12)));
  const n = Math.min(8, Math.max(3, +(url.searchParams.get('n') || 6)));
  const idx = JSON.parse((await env.ARTICLES.get('index')) || '[]');
  const now = Date.now();
  const pool = idx.filter(a => a.at && now - Date.parse(a.at) < h * 36e5 && !a.region && a.title);
  const key = t => String(t).replace(/[^ء-ي ]/g, '').split(/\s+/).filter(w => w.length > 3).slice(0, 4).join(' ');
  const seen = new Set(), out = [];
  const score = a => (classify(a) ? 100 : 0) + (HEAVY[a.category] || 1) * 10 - (now - Date.parse(a.at)) / 36e5 - (BAD.test(String(a.title) + ' ' + String(a.summary || '')) ? 35 : 0);   // الشائعات والتقارير غير المؤكدة في آخر الموجز
  for (const a of pool.sort((x, y) => score(y) - score(x))) {
    const k = key(a.title); if (seen.has(k)) continue; seen.add(k);
    out.push({ id: a.id, title: String(a.title).replace(/\s*\([^)]{2,30}\)\s*$/, ''), summary: String(a.summary || '').slice(0, 260), category: a.category || 'أخبار', at: a.at, level: classify(a), url: 'https://azsport.net/news?az=' + encodeURIComponent(a.id) });
    if (out.length >= n) break;
  }
  return json({ hours: h, count: out.length, items: out, at: new Date().toISOString() }, 200, 120);
}
