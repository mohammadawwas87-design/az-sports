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
