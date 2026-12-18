/* AZ SPORTS — جلب المباريات الحقيقية حسب التاريخ من الخزنة الوسيطة */
(function () {
  'use strict';
  var API = (window.AZ_CONFIG && window.AZ_CONFIG.API_BASE || '').replace(/\/$/, '');
  // football-data.org
  var COMP_AR = {
    PL: 'الدوري الإنجليزي الممتاز', PD: 'الدوري الإسباني الممتاز (لاليغا)', SA: 'الدوري الإيطالي الممتاز (سيري آ)', BL1: 'الدوري الألماني الممتاز (بوندسليغا)', FL1: 'الدوري الفرنسي الممتاز (ليغ 1)',
    CL: 'دوري أبطال أوروبا', ELC: 'الدوري الإنجليزي - الدرجة الثانية (تشامبيونشيب)', DED: 'الدوري الهولندي الممتاز (إيرديفيزي)', PPL: 'الدوري البرتغالي الممتاز',
    BSA: 'الدوري البرازيلي', EC: 'بطولة أمم أوروبا', WC: 'كأس العالم', CLI: 'كوبا ليبرتادوريس'
  };
  var ORDER = ['CL', 'PL', 'PD', 'SA', 'BL1', 'FL1', 'PPL', 'DED', 'ELC', 'BSA', 'CLI', 'EC', 'WC'];
  // API-Football: [رقم البطولة, الدولة كما يرسلها المزوّد, الاسم العربي] — بالترتيب الذي يظهر في الصفحة
  // (س) ترتيب ذكي حسب قوة البطولة ومتابعتها: أبطال أوروبا ← الخمسة الكبرى ← الأوروبي والمؤتمر ← العربية الكبرى ← بقية العالم
  var AF = [
    [2, 'World', 'دوري أبطال أوروبا'], [39, 'England', 'الدوري الإنجليزي الممتاز'], [140, 'Spain', 'الدوري الإسباني الممتاز (لاليغا)'], [135, 'Italy', 'الدوري الإيطالي الممتاز (سيري آ)'], [78, 'Germany', 'الدوري الألماني الممتاز (بوندسليغا)'], [61, 'France', 'الدوري الفرنسي الممتاز (ليغ 1)'],
    [1, 'World', 'كأس العالم'], [4, 'World', 'بطولة أمم أوروبا'],
    [3, 'World', 'الدوري الأوروبي'], [848, 'World', 'دوري المؤتمر الأوروبي'],
    [307, 'Saudi-Arabia', 'دوري روشن السعودي'], [233, 'Egypt', 'الدوري المصري'], [301, 'United-Arab-Emirates', 'الدوري الإماراتي'],
    [305, 'Qatar', 'الدوري القطري'], [200, 'Morocco', 'الدوري المغربي'], [17, 'World', 'دوري أبطال آسيا'], [12, 'World', 'دوري أبطال أفريقيا'],
    [6, 'World', 'كأس أمم أفريقيا'], [7, 'World', 'كأس آسيا'], [202, 'Tunisia', 'الدوري التونسي'], [186, 'Algeria', 'الدوري الجزائري'],
    [45, 'England', 'كأس الاتحاد الإنجليزي'], [143, 'Spain', 'كأس ملك إسبانيا'], [137, 'Italy', 'كأس إيطاليا'], [81, 'Germany', 'كأس ألمانيا'], [66, 'France', 'كأس فرنسا'], [48, 'England', 'كأس الرابطة الإنجليزية'],
    [94, 'Portugal', 'الدوري البرتغالي الممتاز'], [88, 'Netherlands', 'الدوري الهولندي الممتاز (إيرديفيزي)'],
    [40, 'England', 'الدوري الإنجليزي - الدرجة الثانية (تشامبيونشيب)'], [141, 'Spain', 'الدوري الإسباني - الدرجة الثانية'], [136, 'Italy', 'الدوري الإيطالي - الدرجة الثانية (سيري ب)'],
    [79, 'Germany', 'الدوري الألماني - الدرجة الثانية'], [62, 'France', 'الدوري الفرنسي - الدرجة الثانية']
  ];
  // بطولات خارج القائمة: ترتيب بالاسم حسب الشهرة
  var NAME_RANK = [/البرتغالي/, /الهولندي/, /التركي/, /البرازيلي/, /الأرجنتيني/, /الأمريكي|MLS/, /البلجيكي/, /الاسكتلندي/, /المكسيكي/, /الياباني/, /الكوري/, /العراق/, /الكويتي/, /الأردني/, /البحريني/, /العماني/, /الليبي/, /السوداني/];
  function nameRank(n) { for (var i = 0; i < NAME_RANK.length; i++) if (NAME_RANK[i].test(n || '')) return 100 + i; return 999; }
  // أندية جماهيرية: مبارياتها أولاً داخل البطولة
  var BIG_CLUBS = { 8633: 1, 8634: 1, 8456: 1, 9825: 1, 8650: 1, 10260: 1, 8455: 1, 8586: 1, 9823: 1, 9789: 1, 9847: 1, 9885: 1, 8636: 1, 8564: 1, 9906: 1, 2529: 1, 101918: 1, 101917: 1, 101919: 1, 101924: 1, 101941: 1 };
  var AF_MAP = {}; AF.forEach(function (x, i) { AF_MAP[x[0]] = { country: x[1], ar: x[2], rank: i }; });
  // يُعرض الاسم العربي فقط إذا تطابق رقم البطولة ودولتها معاً، احتياطاً من أي رقم خاطئ
  // تيفو: [رقم البطولة عند تيفو، رقمها عند API-Football] لنفس الترتيب والروابط
  var TF = { 77: 1, 50: 4, 289: 6, 290: 7, 42: 2, 73: 3, 10216: 848, 525: 17, 526: 12, 536: 307, 519: 233, 538: 301, 535: 305, 530: 200, 544: 202, 516: 186,
    47: 39, 87: 140, 55: 135, 54: 78, 53: 61, 94: 94, 57: 88, 48: 40 };
  function known(c) {
    if (c.tifo != null) { var a = AF_MAP[TF[c.tifo]]; return a ? { ar: a.ar, rank: a.rank, af: TF[c.tifo] } : null; }
    if (c.id != null) { var k = AF_MAP[c.id]; return k && k.country === c.country ? k : null; }
    var i = ORDER.indexOf(c.code); return i < 0 ? null : { ar: COMP_AR[c.code], rank: i };
  }
  // ربط بطولات API-Football بصفحة البطولة (الترتيب والهدافون من football-data.org)
  var FD_CODE = { 39: 'PL', 140: 'PD', 135: 'SA', 78: 'BL1', 61: 'FL1', 2: 'CL', 94: 'PPL', 88: 'DED', 40: 'ELC', 1: 'WC', 4: 'EC' };
  function fdCode(c) { if (c.tifo != null) { var k = known(c); return k ? FD_CODE[k.af] || null : null; } if (c.id == null) return COMP_AR[c.code] ? c.code : null; var k = known(c); return k ? FD_CODE[c.id] || null : null; }
  function compName(c) { var k = known(c); if (k) return k.ar; if (c.name_ar) return c.name_ar; if (c.tifo != null) return c.name; return c.name; }   // اسم الدولة من API-Football إنجليزي (Iraq، Burkina-Faso) فلا يُلحق بالاسم العربي
  var NAMES = {};

  function norm(s) {
    s = (s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ');
    var stop = ' fc cf afc sc ac club cd ud rcd ssc as ss sv vfb vfl tsg rc ca sd ogc losc aj us usl ea bsc kaa krc kv kvc rsc raal fcv oh if ff de the calcio 1 04 05 07 98 96 ';
    return s.split(/\s+/).filter(function (w) { return w && stop.indexOf(' ' + w + ' ') < 0; }).join(' ');
  }
  // يحفظ لاحقة «(سيدات)» أو «تحت NN» عند ترجمة اسم النادي من القاموس
  function ar(t) {
    var n = t.name || '', sfx = ((n.match(/(\(سيدات\)|تحت \d+)\s*$/) || [''])[0]);
    var r = NAMES[norm(n)] || NAMES[norm(t.short)] || t.name_ar;   // name_ar: الاسم العربي من الخادم (صفحة المباراة)
    if (!r) return t.short || n || '—';
    return sfx && r.indexOf(sfx) < 0 ? r + ' ' + sfx : r;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function hm(iso) { return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  function arDate(s) { return new Date(s + 'T12:00:00').toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long' }); }

  function status(m) {
    switch (m.status) {
      case 'IN_PLAY': return ['live', 'مباشر' + (m.minute ? ' ' + m.minute + "'" : '')];
      case 'PAUSED': return ['live', 'استراحة'];
      case 'FINISHED': case 'AWARDED': return ['ft', 'انتهت'];
      case 'POSTPONED': return ['pp', 'مؤجلة'];
      case 'SUSPENDED': return ['pp', 'معلّقة'];
      case 'CANCELLED': return ['pp', 'ملغاة'];
      default: return Date.now() > Date.parse(m.utcDate) + 108e5 ? ['pp', 'انتهت · النتيجة غير متوفرة'] : ['ns', 'لم تبدأ'];   // مضى موعدها بأكثر من 3 ساعات بلا نتيجة من المزوّدين
    }
  }
  function crest(t) {
    if (!t.crest && t.tid != null && TIFO_TEAMS[t.tid]) t.crest = TIFO_TEAMS[t.tid].logo;
    // أي فريق له رقم في مزود البيانات (أندية ومنتخبات، رجال وسيدات) نعرض شعاره الرسمي؛ وإن تعذّر يبقى الدرع الافتراضي
    if (!t.crest && t.tid != null && /^\d+$/.test(String(t.tid))) t.crest = 'https://images.fotmob.com/image_resources/logo/teamlogo/' + t.tid + '.png';
    return '<img src="' + esc(t.crest || 'assets/img/shield.svg') + '" alt="" width="24" height="24" loading="lazy" style="object-fit:contain;flex:none" onerror="this.onerror=null;this.src=\'assets/img/shield.svg\'">';
  }
  function row(m) {
    var st = status(m), started = m.score.home != null && !/CANCELLED|POSTPONED/.test(m.status); // الملغاة قد تصل بنتيجة 0-0 وهمية
    var mid = started ? (m.score.away + ' - ' + m.score.home) : hm(m.utcDate); // ltr: الضيف يساراً والمضيف يميناً بمحاذاة الفريقين
    var href = /^(af|tf)/.test(String(m.id)) ? 'match?id=' + m.id : '#';
    return '<a class="mrow" href="' + href + '"><span class="st-' + st[0] + '">' + st[1] + '</span>' +
      '<span class="h" style="display:flex;align-items:center;gap:8px;justify-content:flex-end">' + esc(ar(m.home)) + crest(m.home) + '</span>' +
      '<b class="s score">' + mid + '</b>' +
      '<span class="a" style="display:flex;align-items:center;gap:8px">' + crest(m.away) + esc(ar(m.away)) + '</span><span></span></a>';
  }

  var state = { date: ymd(new Date()), timer: null };

  // (1) الشريط السينمائي: أهم مباراة مباشرة، وإلا أهم مباراة قادمة اليوم
  // (2) وضع «ليلة المباراة» عند وجود مباراة كبيرة مباشرة
  function spotlight(all, liveOnes) {
    var el = document.getElementById('spotlight'); if (!el) return;
    var isToday = state.date === ymd(new Date());
    var big = function (m) { var k = known(m.competition); return k && k.rank < 17; };
    var pick = isToday && liveOnes.filter(big)[0];
    if (!pick) pick = all.filter(function (m) { return big(m) && m.status === 'SCHEDULED' && new Date(m.utcDate) > Date.now(); })
      .sort(function (a, b) { return known(a.competition).rank - known(b.competition).rank || (a.utcDate < b.utcDate ? -1 : 1); })[0];
    document.body.classList.toggle('matchnight', !!(isToday && liveOnes.some(big)));
    if (!pick) { el.hidden = true; return; }
    var live = pick.status === 'IN_PLAY' || pick.status === 'PAUSED', st = status(pick);
    var href = /^(af|tf)/.test(String(pick.id)) ? 'match?id=' + pick.id : '#';
    function team(t) { crest(t); return '<span class="sp-t">' + (t.crest ? '<img src="' + esc(t.crest) + '" alt="" width="88" height="88">' : '') + '<b>' + esc(ar(t)) + '</b></span>'; }
    el.innerHTML = '<a class="spot' + (live ? ' is-live' : '') + '" href="' + href + '">' +
      '<span class="sp-head">' + (live ? '<span class="live"><i></i>' + esc(st[1]) + '</span>' : '<span class="tag" style="background:var(--gold);color:#0B0E12;border:0">المباراة الأبرز اليوم</span>') + '<span>' + esc(compName(pick.competition)) + '</span></span>' +
      '<span class="sp-row">' + team(pick.home) + '<span class="sp-mid">' + (pick.score.home != null ? '<b class="ltr">' + pick.score.away + ' - ' + pick.score.home + '</b>' : '<b>' + hm(pick.utcDate) + '</b><small>' + countdown(pick.utcDate) + '</small>') + '</span>' + team(pick.away) + '</span>' +
      '<span class="sp-cta">' + (live ? 'تابع المباراة مباشرة ‹' : 'مركز المباراة ‹') + '</span></a>';
    el.hidden = false;
  }
  function countdown(iso) {
    var m = Math.round((new Date(iso) - Date.now()) / 60000);
    if (m <= 0) return 'تبدأ الآن';
    // نفس صيغة عدّاد «قمم الأسبوع»: أيام ثم ساعات ثم دقائق
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    return 'بعد ' + (d ? d + (d === 1 ? ' يوم' : d === 2 ? ' يومين' : d <= 10 ? ' أيام' : ' يوماً') + ' و' : '') + (h ? h + ' س ' : '') + (d ? '' : mm + ' د');
  }
  // (8) فلتر المباريات و(6) مباريات فرقي
  function favIds() { var l = (window.AZ && AZ.favs) ? AZ.favs.all() : []; var o = {}; l.forEach(function (t) { o[t.id] = 1; }); return o; }
  function isFav(m, F) { return F[m.home.tid] || F[m.away.tid]; }
  function favNow(all, F) {
    var el = document.getElementById('favNow'); if (!el) return;
    var fm = all.filter(function (m) { return isFav(m, F); }).sort(function (a, b) {
      var la = a.status === 'IN_PLAY' || a.status === 'PAUSED', lb = b.status === 'IN_PLAY' || b.status === 'PAUSED'; return (lb - la) || (a.utcDate < b.utcDate ? -1 : 1); });
    el.innerHTML = fm.slice(0, 3).map(function (m) {
      var st = status(m), live = st[0] === 'live', mid = m.score.home != null && !/CANCELLED|POSTPONED/.test(m.status) ? m.score.away + ' - ' + m.score.home : hm(m.utcDate);
      return '<a class="card" href="' + (/^(af|tf)/.test(String(m.id)) ? 'match?id=' + m.id : '#') + '" style="display:flex;flex-direction:column;gap:6px;margin-top:6px">' +
        '<span style="font-size:12px;font-weight:700;color:' + (live ? 'var(--bad)' : 'var(--tx2)') + '">' + (live ? '● فريقك يلعب الآن — ' : '') + esc(st[1]) + ' · ' + esc(compName(m.competition)) + '</span>' +
        '<span style="display:flex;justify-content:space-between;font-weight:700;gap:8px"><span>' + esc(ar(m.home)) + ' × ' + esc(ar(m.away)) + '</span><span class="score ltr">' + mid + '</span></span></a>';
    }).join('') || (Object.keys(F).length ? '<small class="muted">لا مباريات لفرقك في هذا اليوم.</small>' : '');
  }
  // داخل البطولة: فرقي ← المباشر ← القادم الأقرب ← المنتهي الأحدث، والأندية الجماهيرية قبل غيرها
  function smartCmp(a, b) {
    var F = favIds();
    var g = function (m) { var st = m.status; return (isFav(m, F) ? 0 : 10) + (st === 'IN_PLAY' || st === 'PAUSED' ? 0 : st === 'FINISHED' || st === 'AWARDED' ? 2 : 1); };
    var big = function (m) { return (BIG_CLUBS[m.home.tid] ? 1 : 0) + (BIG_CLUBS[m.away.tid] ? 1 : 0); };
    var d = g(a) - g(b); if (d) return d;
    var bd = big(b) - big(a); if (bd) return bd;
    var fin = a.status === 'FINISHED' || a.status === 'AWARDED';
    return fin ? (a.utcDate < b.utcDate ? 1 : -1) : (a.utcDate < b.utcDate ? -1 : 1);
  }
  function render(data) {
    state.data = data;
    var box = document.getElementById('groups');
    var F = favIds(), f = state.filter || 'all';
    favNow(data.matches, F);
    var mine = data.matches.filter(function (m) {
      var st = status(m)[0];
      return f === 'all' || (f === 'fav' ? isFav(m, F) : st === f);
    });
    var allLive = data.matches.filter(function (m) { return m.status === 'IN_PLAY' || m.status === 'PAUSED'; });
    // شريط «مباشر الآن» في الرئيسية: البطولات المصنفة برقمها فقط (أو فرق الزائر المفضلة)؛ الباقي يبقى كاملاً في صفحة المباشر
    var liveOnes = allLive.filter(function (m) { return known(m.competition) || isFav(m, F); })
      .sort(function (a, b) { var x = known(a.competition), y = known(b.competition); return (x ? x.rank : 999) - (y ? y.rank : 999); }).slice(0, 8);
    var otherLive = allLive.length - liveOnes.length;
    spotlight(data.matches, liveOnes);
    var liveBox = document.getElementById('live');
    if (liveBox && state.date === ymd(new Date())) {
      var lsec = liveBox.closest('section'); if (lsec) lsec.classList.toggle('m-empty', !liveOnes.length && !(otherLive > 0));   // الجوال: يُخفى القسم حين لا مباشر
      liveBox.innerHTML = liveOnes.length ? liveOnes.map(function (m) {
        var href = /^(af|tf)/.test(String(m.id)) ? 'match?id=' + m.id : '';
        return (href ? '<a class="lcard" href="' + href + '" aria-label="' + esc(ar(m.home) + ' ضد ' + ar(m.away)) + '">' : '<div class="lcard">') + '<div class="top"><span>' + esc(compName(m.competition)) + '</span><span style="color:var(--bad);font-weight:700">● ' + status(m)[1] + '</span></div>' +
          // المضيف يميناً، النتيجة بالمنتصف، الضيف يساراً
          '<div class="lc-row"><span class="lc-t">' + crest(m.home) + '<b>' + esc(ar(m.home)) + '</b></span><b class="score ltr lc-s">' + (m.score.away ?? 0) + ' - ' + (m.score.home ?? 0) + '</b><span class="lc-t">' + crest(m.away) + '<b>' + esc(ar(m.away)) + '</b></span></div>' + (href ? '</a>' : '</div>');
      }).join('') : otherLive > 0 ? '<p class="muted" style="margin:0">لا توجد مباريات كبرى مباشرة الآن · <a href="live.html">' + (otherLive === 1 ? 'مباراة أخرى جارية' : otherLive === 2 ? 'مباراتان أخريان جاريتان' : otherLive + (otherLive <= 10 ? ' مباريات أخرى جارية' : ' مباراة أخرى جارية')) + ' ‹</a></p>' : '<p class="muted" style="margin:0">لا توجد مباريات مباشرة حالياً</p>';
    }
    if (!mine.length) { box.innerHTML = '<p class="muted" style="padding:24px 18px;margin:0">' + (f === 'fav' ? (Object.keys(F).length ? 'لا مباريات لفرقك في هذا التاريخ.' : 'أضف فرقك المفضلة بالضغط على ★ في صفحة أي نادٍ.') : f === 'all' ? 'لا توجد مباريات في هذا التاريخ.' : state.page === 'live' ? 'لا توجد مباريات مباشرة الآن. <a href="index.html#today">مباريات اليوم ‹</a>' : 'لا مباريات بهذا التصنيف الآن.') + '</p>'; return; }
    var groups = {};
    mine.forEach(function (m) { var c = m.competition.code || m.competition.name; (groups[c] = groups[c] || []).push(m); });
    var main = [], other = [];
    Object.keys(groups).forEach(function (k) { (known(groups[k][0].competition) ? main : other).push(k); });
    if (state.page === 'live') { main = main.concat(other); other = []; }
    var favRows = f === 'fav' ? [] : mine.filter(function (m) { return isFav(m, F); });
    main.sort(function (a, b) { var x = known(groups[a][0].competition), y = known(groups[b][0].competition); return (x ? x.rank : 999) - (y ? y.rank : 999); });
    other.sort(function (a, b) { var ca = groups[a][0].competition, cb = groups[b][0].competition, d = nameRank(ca.name) - nameRank(cb.name); return d || (compName(ca) < compName(cb) ? -1 : 1); });
    var fold = {}; try { fold = JSON.parse(localStorage.getItem('az-fold') || '{}'); } catch (e) {}
    function nMatches(n) { return n === 1 ? 'مباراة' : n === 2 ? 'مباراتان' : n <= 10 ? n + ' مباريات' : n + ' مباراة'; }
    // (تصميم 4) كل بطولة مجموعة قابلة للطي: الكبرى والمباشرة مفتوحة، مع عدد المباريات ورابط الترتيب
    function block(k, i) {
      var c = groups[k][0].competition, ms = groups[k];
      var title = esc(compName(c));
      // كل جداول الترتيب من تيفو (أسماء عربية)
      var AF2TF = { 39: 47, 140: 87, 135: 55, 78: 54, 61: 53, 2: 42, 3: 73, 848: 10216, 307: 536, 233: 519, 301: 538, 305: 535, 200: 530, 202: 544, 186: 516, 17: 525, 12: 526, 1: 77, 4: 50, 6: 289, 7: 290, 88: 57, 40: 48 };
      var tfId = c.tifo != null ? c.tifo : c.id != null ? AF2TF[c.id] : null;
      var link = tfId && known(c) ? 'competition?tifo=' + tfId : fdCode(c) ? 'competition?code=' + fdCode(c) : '';
      var em = c.emblem || (tfId ? 'https://images.fotmob.com/image_resources/logo/leaguelogo/' + tfId + '.png' : '');
      var nLive = ms.filter(function (m) { return status(m)[0] === 'live'; }).length;
      var open = fold[k] != null ? fold[k] === 1 : (state.page === 'live' || nLive > 0 || (typeof i === 'number' && i < 4 && !!known(c)));
      var page = tfId ? 'competition?tifo=' + tfId + (c.country ? '&cc=' + encodeURIComponent(c.country) : '') : link;
      var head = (em ? '<img class="comp-logo" src="' + esc(em) + '" alt="" width="22" height="22" loading="lazy" onerror="this.remove()">' : '') + '<span class="cg-t">' + title + '</span>';
      return '<details class="cgrp" data-k="' + esc(k) + '"' + (open ? ' open' : '') + '><summary class="comp-h">' + (page ? '<a class="cg-go" href="' + page + '" title="صفحة البطولة">' + head + '</a>' : head) + (nLive ? '<span class="cg-live">● ' + nLive + ' مباشر</span>' : '') + '<span class="cg-n">' + nMatches(ms.length) + '</span>' +
        (link ? '<a class="cg-st" href="' + link + '">الترتيب</a>' : '') + '<span class="cg-chev" role="button" aria-label="طي أو فتح المجموعة"></span></summary>' +
        ms.sort(smartCmp).map(row).join('') + '</details>';
    }
    if (!box.dataset.cl) { box.dataset.cl = 1; box.addEventListener('click', function (e) { var sm = e.target.closest && e.target.closest('summary.comp-h'); if (!sm) return; if (e.target.closest('a')) return; if (!e.target.closest('.cg-chev')) e.preventDefault(); }); }
    if (!box.dataset.fold) { box.dataset.fold = 1; box.addEventListener('toggle', function (e) { var d = e.target; if (!d.classList || !d.classList.contains('cgrp')) return; try { var F2 = JSON.parse(localStorage.getItem('az-fold') || '{}'); F2[d.dataset.k] = d.open ? 1 : 0; localStorage.setItem('az-fold', JSON.stringify(F2)); } catch (x) {} }, true); }
    var otherCount = other.reduce(function (n, k) { return n + groups[k].length; }, 0);
    box.innerHTML = (favRows.length ? '<div><div class="comp-h" style="color:var(--gold)">★ مباريات فرقي</div>' + favRows.map(row).join('') + '</div>' : '') + (main.length ? main.map(function (k, i) { return block(k, i); }).join('') : '<p class="muted" style="padding:18px;margin:0">لا مباريات في البطولات الرئيسية بهذا التاريخ.</p>') +
      (other.length ? '<div style="padding:12px 18px"><button class="pill" id="moreComps">بطولات أخرى حول العالم (' + otherCount + (otherCount >= 3 && otherCount <= 10 ? ' مباريات)' : ' مباراة)') + '</button></div><div id="moreBox"></div>' : '') +
      '<p class="muted" style="font-size:12px;padding:10px 18px;margin:0">المصدر: ' + esc(String(data.source || '').replace(/\s*\([^)]*\)/g, '')).replace('تيفو', '<a href="https://tifo.elyoxe.com" target="_blank" rel="noopener">تيفو</a>') + ' · آخر تحديث ' + hm(data.fetchedAt) + '</p>';
    var more = document.getElementById('moreComps');
    if (more) more.onclick = function () { document.getElementById('moreBox').innerHTML = other.map(function (k) { return block(k, 99); }).join(''); more.parentNode.remove(); };
    // الجوال (أولوية 7): الرئيسية تعرض المجموعات الأولى حتى ~8 مباريات، والباقي خلف زر واحد
    if (state.page !== 'live' && f === 'all' && !state.allGroups && window.matchMedia && matchMedia('(max-width:760px)').matches) {
      var gs = box.querySelectorAll(':scope > details.cgrp'), n = 0, hid = 0, cut = false;
      for (var gi = 0; gi < gs.length; gi++) {
        var c = gs[gi].querySelectorAll('.mrow').length;
        if (cut) { gs[gi].classList.add('m-cut'); hid += c; } else { n += c; if (n >= 8) cut = true; }
      }
      if (hid) {
        var last = gs[gs.length - 1], wrap = document.createElement('div');
        wrap.className = 'm-all'; wrap.innerHTML = '<button type="button" class="btn ghost" style="width:100%">كل مباريات البطولات الكبرى (' + nMatches(hid) + ' أخرى)</button>';
        last.after(wrap);
        wrap.firstChild.onclick = function () { state.allGroups = 1; box.querySelectorAll('.m-cut').forEach(function (x) { x.classList.remove('m-cut'); }); wrap.remove(); };
      }
    }
  }

  // (4) هيكل تحميل بدل النص
  function skel(n) { var h = ''; for (var i = 0; i < n; i++) h += '<div class="mrow skel-row"><i class="skel" style="width:60px"></i><i class="skel"></i><i class="skel" style="width:50px"></i><i class="skel"></i><i></i></div>'; return h; }
  function load() {
    var box = document.getElementById('groups');
    if (!box.querySelector('.mrow')) box.innerHTML = skel(6);
    // أيام الخادم بتوقيت مكة: بعد منتصف الليل (أو لمن يختلف تاريخه المحلي عن مكة) تبقى مباريات جارية في ملف يوم آخر، فنضمّ الجارية منها إلى «اليوم»
    var mk = new Date(Date.now() + 3 * 3600e3), mDay = mk.toISOString().slice(0, 10), extra = [];
    if (state.date === ymd(new Date())) {
      if (mDay !== state.date) extra.push(mDay);
      if (mk.getUTCHours() < 4) { var pv = new Date(mk.getTime() - 864e5).toISOString().slice(0, 10); if (pv !== state.date && extra.indexOf(pv) < 0) extra.push(pv); }
    }
    var get = function (dt) { return fetch(API + '/matches?date=' + dt).then(function (r) { return r.json(); }); };
    Promise.all([get(state.date)].concat(extra.map(function (dt) { return get(dt).catch(function () { return null; }); }))).then(function (all) {
      var d = all[0];
      if (d.error) throw new Error(d.error);
      var seen = {}; (d.matches || []).forEach(function (m) { seen[m.id] = 1; });
      all.slice(1).forEach(function (x) {
        var L = ((x && x.matches) || []).filter(function (m) { return (m.status === 'IN_PLAY' || m.status === 'PAUSED') && !seen[m.id]; });
        L.forEach(function (m) { seen[m.id] = 1; }); d.matches = L.concat(d.matches || []);
      });
      render(d);
    }).catch(function () {
      // تعثّر عابر في التحديث الدوري: نُبقي آخر نتائج معروضة ونحاول بعد 15 ثانية بدل مسح الصفحة
      if (box.querySelector('.mrow:not(.skel-row)')) return;
      box.innerHTML = '<p class="muted" style="padding:24px 18px;margin:0">تعذّر جلب المباريات الآن. حاول بعد قليل.</p>';
    });
  }

  function setDate(d) {
    state.date = d;
    document.getElementById('dateLabel').textContent = arDate(d);
    document.getElementById('datePick').value = d;
    var t = ymd(new Date());
    weekStrip(d, t);
    clearInterval(state.timer);
    if (API) { load(); if (d === t) state.timer = setInterval(load, 15000); }
  }

  // (9) تقويم مصغّر: أسبوع حول اليوم المختار
  var DN = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function weekStrip(d, t) {
    var el = document.getElementById('weekStrip'); if (!el) return;
    var h = '';
    for (var i = -3; i <= 3; i++) {
      var x = addDays(d, i), dt = new Date(x + 'T12:00:00');
      var lbl = x === t ? 'اليوم' : x === addDays(t, -1) ? 'أمس' : x === addDays(t, 1) ? 'غداً' : (window.innerWidth <= 560 ? ['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'] : DN)[dt.getDay()];
      h += '<button type="button" role="tab" aria-selected="' + (x === d) + '" class="wd' + (x === d ? ' on' : '') + (x === t ? ' today' : '') + '" data-date="' + x + '"><small>' + lbl + '</small><b>' + dt.getDate() + '</b></button>';
    }
    el.innerHTML = h;
    var on = el.querySelector('.wd.on'); if (on && el.scrollWidth > el.clientWidth) { var a = el.getBoundingClientRect(), b = on.getBoundingClientRect(); el.scrollLeft += (b.left + b.width / 2) - (a.left + a.width / 2); }
  }

  // القاموس المحلي أولاً، ثم أسماء تيفو العربية لتكميل ما ينقص (لا تطغى على قاموسنا)
  var TIFO_TEAMS = {}, namesP = null;
  function loadNames() {
    if (namesP) return namesP;
    var local = fetch('assets/data/teams-ar.json?v=202611300720').then(function (r) { return r.json(); }).then(function (n) { NAMES = n; }).catch(function () {});
    var tifo = API ? fetch(API + '/names').then(function (r) { return r.json(); }).catch(function () { return {}; }) : Promise.resolve({});
    namesP = Promise.all([local, tifo]).then(function (x) {
      var t = (x[1] && x[1].teams) || {};
      Object.keys(t).forEach(function (id) {
        TIFO_TEAMS[id] = { name: t[id][0], name_ar: t[id][1], logo: t[id][2] };
        var k = norm(t[id][0]); if (k && !NAMES[k]) NAMES[k] = t[id][1];
      });
    });
    return namesP;
  }

  window.AZLive = {
    refresh: function () { if (state.data) render(state.data); },
    util: { rank: function (c) { var k = known(c); return k ? k.rank : 999; }, crestOf: function (t) { crest(t); return t.crest; }, API: API, tifoTeam: function (id) { return TIFO_TEAMS[id]; }, ar: ar, esc: esc, hm: hm, status: status, compName: compName, loadNames: loadNames, arDate: arDate, ymd: ymd },
    // (13) صفحة «المباشر الآن»: المباريات الجارية فقط وتتحدث كل 30 ثانية
    initLive: function () {
      if (!API) return;
      state.page = 'live'; state.filter = 'live'; state.date = ymd(new Date());
      loadNames().then(function () { load(); state.timer = setInterval(load, 15000); });
      var lc = document.getElementById('liveCount');
      setInterval(function () { if (lc && state.data) lc.textContent = state.data.matches.filter(function (m) { return m.status === 'IN_PLAY' || m.status === 'PAUSED'; }).length; }, 2000);
    },
    init: function () {
      var bar = document.getElementById('dateBar');
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-day]'); if (b) setDate(addDays(ymd(new Date()), +b.dataset.day));
        var w = e.target.closest('[data-date]'); if (w) setDate(w.dataset.date);
        if (e.target.closest('#prevDay')) setDate(addDays(state.date, -1));
        if (e.target.closest('#nextDay')) setDate(addDays(state.date, 1));
      });
      var mf = document.getElementById('mFilter');
      if (mf) mf.addEventListener('click', function (e) {
        var b = e.target.closest('[data-f]'); if (!b) return;
        mf.querySelectorAll('.pill').forEach(function (x) { x.classList.toggle('on', x === b); });
        state.filter = b.dataset.f; if (state.data) render(state.data);
      });
      document.getElementById('datePick').addEventListener('change', function (e) { if (e.target.value) setDate(e.target.value); });
      if (!API) { setDate(state.date); return false; }
      loadNames().then(function () { setDate(state.date); });
      return true;
    }
  };
})();
