/* AZ SPORTS — ربط الصفحات بالبيانات الحقيقية
 *   صفحة المباراة  ← API-Football   (match?id=af123)
 *   صفحة البطولة   ← football-data  (competition?code=PL)
 *   ملف الفريق     ← TheSportsDB    (team?name=Arsenal)
 * إذا لم تتوفر البيانات، تبقى الصفحة على التصميم التجريبي. */
(function () {
  'use strict';
  var U = window.AZLive.util, esc = U.esc;
  function $(id) { return document.getElementById(id); }
  function q(k) { return new URLSearchParams(location.search).get(k); }
  function get(path) { return fetch(U.API + path).then(function (r) { return r.json(); }).then(function (d) { if (d.error) throw new Error(d.error); return d; }); }
  // إعادة المحاولة عند الرفض اللحظي (503 من الخادم) قبل إظهار الفشل — كانت صفحة المباراة تفشل من أول رفض
  function getRetry(path, waits) {
    return fetch(U.API + path + (path.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json().then(function (d) { return { s: r.status, d: d }; }); }).then(function (x) {
      if (!x.d.error) return x.d;
      if (x.s !== 404 && waits && waits.length) return new Promise(function (ok) { setTimeout(ok, waits[0]); }).then(function () { return getRetry(path, waits.slice(1)); });
      throw new Error(x.d.error);
    });
  }
  // شعار مفقود ← درع AZ بدلاً من صورة مكسورة
  function img(src, s) { return src ? '<img src="' + esc(src) + '" alt="" width="' + s + '" height="' + s + '" loading="lazy" style="object-fit:contain;flex:none" onerror="this.onerror=null;this.src=\'assets/img/shield.svg\'">' : ''; }
  function teamLink(t, extra) { return '<a href="team?name=' + encodeURIComponent(t.name) + '"' + (extra || '') + '>' + esc(U.ar(t)) + '</a>'; }
  // أسماء الحكام بالعربية (البند 6 من مراجعة الموقع، 7 ديسمبر): صيغة عربية واحدة بالنطق المحلي؛
  // من لا صيغة موثوقة له يبقى باللاتينية دون تعريب اجتهادي. اسم جديد = سطر واحد هنا.
  var REF_AR = {
    // إنجلترا
    'michael oliver': 'مايكل أوليفر', 'peter bankes': 'بيتر بانكس', 'robert jones': 'روبرت جونز', 'jarred gillett': 'جاريد جيليت',
    'samuel barrott': 'صامويل باروت', 'john brooks': 'جون بروكس', 'chris kavanagh': 'كريس كافانا', 'darren england': 'دارين إنغلاند',
    'stuart attwell': 'ستيوارت أتويل', 'andy madley': 'آندي مادلي', 'thomas bramall': 'توماس برامال', 'paul tierney': 'بول تيرني',
    'craig pawson': 'كريغ باوسون', 'tony harrington': 'توني هارينغتون', 'anthony taylor': 'أنتوني تايلور', 'simon hooper': 'سايمون هوبر',
    'tim robinson': 'تيم روبنسون',
    // إسبانيا
    'javier alberola rojas': 'خافيير ألبيرولا روخاس', 'juan martínez munuera': 'خوان مارتينيث مونويرا', 'francisco josé hernández maeso': 'فرانسيسكو خوسيه هيرنانديث مايسو',
    'josé luis munuera montero': 'خوسيه لويس مونويرا مونتيرو', 'mateo busquets ferrer': 'ماتيو بوسكيتس فيرير', 'miguel ángel ortiz arias': 'ميغيل أنخيل أورتيث أرياس',
    'víctor garcía verdura': 'فيكتور غارسيا فيردورا', 'manuel jesús orellana cid': 'مانويل خيسوس أوريانا ثيد', 'jon ander gonzález esteban': 'جون أندير غونثاليث إستيبان',
    'miguel sesma espinosa': 'ميغيل سيسما إسبينوسا', 'alejandro quintero gonzález': 'أليخاندرو كينتيرو غونثاليث', 'ricardo de burgos bengoetxea': 'ريكاردو دي بورغوس بينغويتشيا',
    'jesús gil manzano': 'خيسوس خيل مانثانو', 'alejandro hernández hernández': 'أليخاندرو هيرنانديث هيرنانديث', 'josé maría sánchez martínez': 'خوسيه ماريا سانشيث مارتينيث',
    // إيطاليا
    'luca pairetto': 'لوكا بايريتو', 'fabio maresca': 'فابيو ماريسكا', 'matteo marcenaro': 'ماتيو مارتشينارو', 'marco di bello': 'ماركو دي بيلو',
    'daniele chiffi': 'دانييلي كيفي', 'daniele doveri': 'دانييلي دوفيري', 'simone sozza': 'سيموني سوتسا', 'davide massa': 'دافيدي ماسا',
    'marco guida': 'ماركو غويدا', 'juan luca sacchi': 'خوان لوكا ساكي', 'andrea colombo': 'أندريا كولومبو', 'giovanni ayroldi': 'جيوفاني أيرولدي',
    'federico la penna': 'فيديريكو لا بينا', 'luca zufferli': 'لوكا تسوفيرلي', 'maurizio mariani': 'ماوريتسيو مارياني',
    // ألمانيا
    'florian badstübner': 'فلوريان بادشتوبنر', 'felix zwayer': 'فيليكس تسفاير', 'daniel schlager': 'دانيال شلاغر', 'robin braun': 'روبن براون',
    'sören storks': 'زورين شتوركس', 'bastian dankert': 'باستيان دانكرت', 'sascha stegemann': 'زاشا شتيغمان', 'daniel siebert': 'دانيال زيبرت',
    'sven jablonski': 'سفين يابلونسكي', 'martin petersen': 'مارتن بيترسن', 'robert schröder': 'روبرت شرودر', 'tobias stieler': 'توبياس شتيلر',
    'felix brych': 'فيليكس بريش', 'deniz aytekin': 'دينيز أيتكين',
    // فرنسا
    'jérôme brisard': 'جيروم بريزار', 'françois letexier': 'فرانسوا لوتكسييه', 'willy delajod': 'ويلي ديلاجو', 'mathieu vernice': 'ماتيو فيرنيس',
    'ruddy buquet': 'رودي بوكيه', 'eric wattellier': 'إريك واتيلييه', 'jérémie pignard': 'جيريمي بينيار', 'clément turpin': 'كليمان توربان', 'benoît bastien': 'بونوا باستيان',
    // السعودية
    'faisal al-balawi': 'فيصل البلوي', 'khalid al turais': 'خالد الطريس', 'majed al-shamrani': 'ماجد الشمراني', 'shukri al-hunfush': 'شكري الحنفوش',
    'mohammed al hoaish': 'محمد الهويش', 'abdullah al-harbi': 'عبدالله الحربي', 'mohammed abdullah nasser al shhrani': 'محمد الشهراني',
    // حكام أوروبا
    'szymon marciniak': 'شيمون مارتشينياك', 'glenn nyberg': 'غلين نيبيري', 'serdar gözübüyük': 'سردار غوزوبويوك', 'nick walsh': 'نيك والش',
    'irfan peljto': 'عرفان بيلغتو', 'istván kovács': 'إشتفان كوفاتش', 'slavko vinčić': 'سلافكو فينتشيتش', 'danny makkelie': 'داني ماكيلي'
  };
  function refName(n) { var a = n && REF_AR[String(n).trim().toLowerCase()]; return a ? esc(a) : '<span class="ltr">' + esc(n || '') + '</span>'; }
  function box(title, body) { return '<section class="box"><h2 style="font-size:18px;margin-bottom:12px">' + title + '</h2>' + body + '</section>'; }
  function note(t) {
    if (/^جارٍ/.test(t)) return '<div class="skel-box" aria-label="' + t + '"><i class="skel" style="width:40%"></i><i class="skel"></i><i class="skel" style="width:85%"></i><i class="skel" style="width:70%"></i></div>';
    return '<p class="muted" style="margin:0">' + t + '</p>';
  }

  /* ================= صفحة المباراة ================= */
  // لاعب من API-Football: الاسم العربي ورابط ملفه إن رُبط بلاعب تيفو في الخادم، وإلا الاسم الأجنبي داخل ltr
  function afPl(tid, ar, en) {
    var t = ar ? esc(ar) : '<span class="ltr">' + esc(en || '') + '</span>';
    return tid ? '<a href="player?id=' + encodeURIComponent(tid) + '">' + t + '</a>' : t;
  }
  var EV = { Goal: ['هدف', 'ok'], Card: ['بطاقة', 'warn'], subst: ['تبديل', 'acc2'], Var: ['فار', 'acc'] };
  var EV_DETAIL = { 'Yellow Card': 'بطاقة صفراء', 'Red Card': 'بطاقة حمراء', 'Second Yellow card': 'إنذار ثانٍ', 'Normal Goal': 'هدف', 'Own Goal': 'هدف عكسي', Penalty: 'هدف من ركلة جزاء', 'Missed Penalty': 'جزاء ضائع', 'Penalty confirmed': 'فار: ركلة جزاء', 'Goal confirmed': 'فار: هدف صحيح', 'Goal cancelled': 'فار: إلغاء هدف', 'Goal Disallowed': 'فار: إلغاء هدف', 'Penalty cancelled': 'فار: إلغاء ركلة جزاء', 'Card upgrade': 'فار: تعديل البطاقة' };
  var ST_AR = { 'Ball Possession': 'الاستحواذ', 'Total Shots': 'التسديدات', 'Shots on Goal': 'على المرمى', 'Corner Kicks': 'الركنيات', Fouls: 'الأخطاء', 'Yellow Cards': 'البطاقات الصفراء', 'Red Cards': 'البطاقات الحمراء', Offsides: 'التسلل', 'Goalkeeper Saves': 'تصديات الحارس', 'Total passes': 'التمريرات', 'Passes %': 'دقة التمرير', expected_goals: 'الأهداف المتوقعة' };

  function matchPage() {
    var id = q('id');
    if (!U.API || !id) return false;
    if (/^tf(365:)?\d+$/.test(id)) return tifoMatchPage(id.slice(2));
    U.loadNames().then(function () { return getRetry('/match?id=' + encodeURIComponent(id), [2500, 6000]); }).then(function (m) {
      var H = m.home, A = m.away, st = U.status(m), started = m.score.home != null, live = st[0] === 'live';
      var title = U.ar(H) + ' × ' + U.ar(A);
      document.title = title + ' — AZ SPORT';
      document.querySelector('nav[aria-label="مسار التنقل"] span:last-child').textContent = title;
      var when = new Date(m.utcDate);
      document.querySelector('.hero').innerHTML =
        '<div class="muted" style="display:flex;flex-wrap:wrap;gap:16px;justify-content:center;font-size:14px"><b style="color:var(--tx)">' + esc(U.compName(m.competition)) + '</b>' +
        '<span>' + when.toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long' }) + '</span>' +
        (m.venue && m.venue.name ? '<span class="ltr">' + esc(m.venue.name) + (m.venue.city ? ', ' + esc(m.venue.city) : '') + '</span>' : '') + '</div>' +
        '<div class="row"><div class="team">' + img(H.crest, 96) + '<h2 style="font-size:22px">' + teamLink(H) + '</h2><small class="muted">المضيف</small></div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:8px">' + (st[0] === 'live' ? '<span class="live"><i></i>' + st[1] + '</span>' : '<span class="muted">' + st[1] + '</span>') +
        '<b class="score big ltr">' + (started ? m.score.away + ' - ' + m.score.home : U.hm(m.utcDate)) + '</b></div>' +
        '<div class="team">' + img(A.crest, 96) + '<h2 style="font-size:22px">' + teamLink(A) + '</h2><small class="muted">الضيف</small></div></div>';

      function side(tid) { return tid === H.id ? U.ar(H) : U.ar(A); }
      var evs = live ? m.events.slice().reverse() : m.events;   // في المباشر: الأحدث أولاً
      var events = evs.length ? (live ? '<p class="muted" style="margin:0 0 8px">● مجريات مباشرة تتحدث كل 30 ثانية</p>' : '') + evs.map(function (e) {
        var k = EV[e.type] || [e.type, 'acc'], lbl = EV_DETAIL[e.detail] || k[0];
        return '<div class="card" style="display:flex;align-items:center;gap:12px;margin-bottom:6px"><b class="ltr muted" style="width:48px;text-align:center">' + (e.min == null || e.min < 0 ? '—' : e.min + (e.extra ? '+' + e.extra : '') + "'") + '</b>' +
          '<span style="font-size:12px;font-weight:700;padding:3px 9px;border-radius:8px;border:1px solid var(--' + k[1] + ');color:var(--' + k[1] + ')">' + lbl + '</span>' +
          '<span>' + afPl(e.pid, e.ar, e.player) + ' <span class="muted">— ' + esc(side(e.team)) + '</span></span></div>';
      }).join('') : note(m.partial ? 'تفاصيل الأحداث والتشكيلة غير متاحة مؤقتاً من مزوّد البيانات، أعد فتح الصفحة بعد دقائق.' : 'لا أحداث بعد.');

      var sH = (m.stats.find(function (s) { return s.team === H.id; }) || {}).items, sA = (m.stats.find(function (s) { return s.team === A.id; }) || {}).items;
      var stats = sH && sA ? '<div class="muted" style="display:flex;justify-content:space-between;font-size:13px"><span>' + esc(U.ar(H)) + '</span><span>' + esc(U.ar(A)) + '</span></div>' +
        Object.keys(ST_AR).filter(function (k) { return sH[k] != null || sA[k] != null; }).map(function (k) {
          var a = parseFloat(sH[k]) || 0, b = parseFloat(sA[k]) || 0, hv = a + b ? Math.round(a / (a + b) * 100) : 50;
          return '<div class="stat"><div class="l"><b>' + esc(sH[k] == null ? 0 : sH[k]) + '</b><span class="muted">' + ST_AR[k] + '</span><b>' + esc(sA[k] == null ? 0 : sA[k]) + '</b></div><div class="bars"><div><span style="width:' + hv + '%;background:var(--acc)"></span></div><div><span style="width:' + (100 - hv) + '%;background:var(--acc2)"></span></div></div></div>';
        }).join('') : note('تظهر الإحصائيات بعد انطلاق المباراة.');

      var lineup = m.lineups.length ? '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">' + m.lineups.map(function (l) {
        return '<div class="card"><b>' + esc(side(l.team)) + '</b> <span class="muted ltr">' + esc(l.formation || '') + '</span>' +
          (l.coach ? '<div class="muted" style="font-size:13px;margin:4px 0 8px">المدرب: ' + lbl('coach', l.coach) + '</div>' : '') +
          l.start.map(function (p) { return '<div class="lrow" style="padding:6px 0"><b class="muted" style="width:28px">' + esc(p.n || '') + '</b><span style="flex:1;text-align:right">' + afPl(p.tid, p.ar, p.name) + '</span></div>'; }).join('') +
          (l.subs.length ? '<div class="muted" style="font-size:12px;margin-top:8px">البدلاء: ' + l.subs.map(function (p) { return afPl(p.tid, p.ar, p.name); }).join('، ') + '</div>' : '') + '</div>';
      }).join('') + '</div>' : note(m.partial ? 'التشكيلة غير متاحة مؤقتاً من مزوّد البيانات، أعد فتح الصفحة بعد دقائق.' : 'تُعرض التشكيلة الرسمية عند إعلانها، عادةً قبل المباراة بساعة.');

      var area = $('tabArea');
      var views = [box('الأحداث', events) + box('الإحصائيات', stats), box('الأحداث', events), box('الإحصائيات', stats), box('التشكيلة', lineup)];
      var tabsEl = $('tabs'), fresh = tabsEl.cloneNode(false); tabsEl.parentNode.replaceChild(fresh, tabsEl);
      AZ.tabs(fresh, ['نظرة عامة', 'الأحداث', 'الإحصائيات', 'التشكيلة'], function (i) { area.innerHTML = views[i]; });
      area.innerHTML = views[0];
      // الجانب: يعرض باقي الأسماء العربية في الاستطلاع
      if (window.AZPoll) AZPoll(U.ar(H), U.ar(A));
      var wt = $('wtH'); if (wt) wt.parentNode.querySelector('p').textContent = 'لا تتوفر معلومات القنوات لهذه المباراة بعد.';
    }).catch(function () {
      $('tabArea').innerHTML = '<div class="card" style="text-align:center"><p class="muted">تعذّر جلب تفاصيل هذه المباراة الآن.</p><button type="button" class="btn" onclick="location.reload()">أعد المحاولة</button></div>';
    });
    return true;
  }

  /* ================= صفحة المباراة من تيفو ================= */
  var TEV = { goal: ['هدف', 'ok'], penalty_goal: ['هدف (جزاء)', 'ok'], own_goal: ['هدف عكسي', 'ok'], yellow: ['بطاقة صفراء', 'warn'], yellow_card: ['بطاقة صفراء', 'warn'],
    red: ['بطاقة حمراء', 'bad'], red_card: ['بطاقة حمراء', 'bad'], second_yellow: ['إنذار ثانٍ', 'bad'], sub: ['تبديل', 'acc2'], substitution: ['تبديل', 'acc2'], missed_penalty: ['جزاء ضائع', 'warn'], var: ['فار', 'acc'] };
  var TST = { BallPossesion: 'الاستحواذ %', expected_goals: 'الأهداف المتوقعة xG', total_shots: 'التسديدات', ShotsOnTarget: 'على المرمى', ShotsOffTarget: 'خارج المرمى',
    blocked_shots: 'تسديدات محجوبة', touches_opp_box: 'لمسات في منطقة الخصم', big_chance: 'فرص محققة', big_chance_missed_title: 'فرص محققة ضائعة', accurate_passes: 'تمريرات صحيحة',
    passes: 'التمريرات', own_half_passes: 'تمريرات في نصف الملعب', opposition_half_passes: 'تمريرات في نصف الخصم', long_balls_accurate: 'كرات طويلة صحيحة', accurate_crosses: 'عرضيات صحيحة',
    corners: 'الركنيات', Offsides: 'التسلل', fouls: 'الأخطاء', yellow_cards: 'البطاقات الصفراء', red_cards: 'البطاقات الحمراء', keeper_saves: 'تصديات الحارس',
    tackles_succeeded: 'افتكاك ناجح', interceptions: 'اعتراضات', clearances: 'إبعادات', duel_won: 'التحامات مكسوبة', ground_duels_won: 'التحامات أرضية مكسوبة', aerials_won: 'التحامات هوائية مكسوبة',
    dribbles_succeeded: 'مراوغات ناجحة', expected_goals_on_target: 'xG على المرمى', expected_assists: 'الصناعة المتوقعة xA', shots_inside_box: 'تسديدات داخل المنطقة', shots_outside_box: 'تسديدات خارج المنطقة', hit_woodwork: 'ارتطام بالقائم' };
  var ROLE = { GK: 'حارس', DF: 'مدافع', MF: 'وسط', FW: 'مهاجم' };
  function tname(t) { return esc(t.name_ar || t.name || ''); }
  function tlink(t, size) { if (t.id == null) return '<span style="display:inline-flex;align-items:center;gap:8px">' + (size ? img(t.logo, size) : '') + tname(t) + '</span>'; return '<a href="team?tid=' + t.id + '&name=' + encodeURIComponent(t.name || '') + '" style="display:inline-flex;align-items:center;gap:8px">' + (size ? img(t.logo, size) : '') + tname(t) + '</a>'; }
  function shotMap(m) {
    if (!m.shots.length) return note('لا تتوفر خريطة التسديد لهذه المباراة.');
    var dots = m.shots.map(function (x) {
      var cx = x.y, cy = 105 - x.x, r = 0.9 + (x.xg || 0) * 3.2, home = x.team === 'home', goal = x.res === 'Goal';
      var c = home ? 'var(--acc)' : 'var(--acc2)';
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(2) + '" fill="' + (goal ? c : 'none') + '" stroke="' + c + '" stroke-width="0.4" opacity="0.9"><title>' +
        esc(x.name) + ' ' + x.min + "' · xG " + (x.xg || 0).toFixed(2) + (goal ? ' · هدف' : '') + '</title></circle>';
    }).join('');
    return '<svg viewBox="0 -1 68 54" style="width:100%;max-width:520px;display:block;margin:auto;background:var(--bg2);border-radius:12px" role="img" aria-label="خريطة التسديد">' +
      '<g fill="none" stroke="var(--line)" stroke-width="0.35"><rect x="0" y="0" width="68" height="52.5"/><rect x="13.84" y="0" width="40.32" height="16.5"/><rect x="24.84" y="0" width="18.32" height="5.5"/>' +
      '<path d="M26.69 16.5 A9.15 9.15 0 0 0 41.31 16.5"/><path d="M24.85 52.5 A9.15 9.15 0 0 1 43.15 52.5"/></g>' + dots + '</svg>' +
      '<div class="muted" style="display:flex;gap:16px;justify-content:center;font-size:13px;margin-top:8px"><span><b style="color:var(--acc)">●</b> ' + tname(m.home) + '</span><span><b style="color:var(--acc2)">●</b> ' + tname(m.away) + '</span><span>الدائرة الأكبر = فرصة أخطر · الممتلئة = هدف</span></div>';
  }
  // متتبّع المباراة: ملعب كامل بهوية AZ — تسديدات حقيقية بإحداثياتها، اتجاه الضغط من زخم آخر الدقائق، وشريط آخر الأحداث
  function trackerView(m) {
    var live = m.status === 'live' || m.status === 'ht', done = m.status === 'finished' || m.status === 'awarded';
    if (!(live || done) || !((m.shots || []).length || (m.momentum || []).length > 4)) return '';
    var W = 105, Hh = 68, mo = m.momentum || [], last = mo.slice(-6), avg = last.length ? last.reduce(function (a, p) { return a + (p.value || 0); }, 0) / last.length : 0;
    var side = !live ? null : avg > 12 ? 'home' : avg < -12 ? 'away' : null, inten = Math.min(1, Math.abs(avg) / 70);
    var seen = window.__azSeen || {}, fresh = {};
    var shots = (m.shots || []).map(function (x) {
      var home = x.team === 'home', px = home ? x.x : W - x.x, py = home ? x.y : Hh - x.y, goal = x.res === 'Goal', r = 1 + (x.xg || 0) * 3.4;
      var k = (x.pid || '') + '-' + x.min + '-' + Math.round(x.x), isNew = live && window.__azSeenInit && !seen[k]; fresh[k] = 1;
      return '<g class="tk-shot' + (home ? ' h' : ' a') + (goal ? ' g' : '') + (isNew ? ' new' : '') + '"><circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + r.toFixed(2) + '"/>' + (goal ? '<text x="' + px.toFixed(1) + '" y="' + (py + 1.2).toFixed(1) + '" text-anchor="middle">⚽</text>' : '') +
        '<title>' + esc(x.name) + ' ' + x.min + "' · xG " + (x.xg || 0).toFixed(2) + (goal ? ' · هدف' : '') + '</title></g>';
    }).join('');
    window.__azSeen = fresh; window.__azSeenInit = true;
    var zone = side ? '<rect class="tk-zone ' + side + '" x="' + (side === 'home' ? 70 : 0) + '" y="0" width="35" height="68" style="opacity:' + (0.12 + inten * 0.33).toFixed(2) + '"/>' : '';
    var arrow = side ? '<g transform="translate(' + (side === 'home' ? 58 : 47) + ',34)' + (side === 'away' ? ' scale(-0.6,0.6)' : ' scale(0.6,0.6)') + '"><g class="tk-arrow"><path d="M-6,-4 L0,0 L-6,4" /><path d="M-11,-4 L-5,0 L-11,4" /></g></g>' : '';
    var pitch = '<svg class="tk-pitch" viewBox="-2 -2 109 72" role="img" aria-label="ملعب متتبّع المباراة">' +
      '<defs><pattern id="tkGrass" width="10.5" height="68" patternUnits="userSpaceOnUse"><rect width="5.25" height="68" class="g1"/><rect x="5.25" width="5.25" height="68" class="g2"/></pattern></defs>' +
      '<rect x="0" y="0" width="105" height="68" rx="1" fill="url(#tkGrass)"/>' + zone +
      '<g class="tk-lines"><rect x="0" y="0" width="105" height="68"/><line x1="52.5" y1="0" x2="52.5" y2="68"/><circle cx="52.5" cy="34" r="9.15"/><circle cx="52.5" cy="34" r=".5" class="dot"/>' +
      '<rect x="0" y="13.84" width="16.5" height="40.32"/><rect x="0" y="24.84" width="5.5" height="18.32"/><rect x="88.5" y="13.84" width="16.5" height="40.32"/><rect x="99.5" y="24.84" width="5.5" height="18.32"/>' +
      '<path d="M16.5 26.7 A9.15 9.15 0 0 1 16.5 41.3"/><path d="M88.5 26.7 A9.15 9.15 0 0 0 88.5 41.3"/><rect x="-1.5" y="30.34" width="1.5" height="7.32" class="goal"/><rect x="105" y="30.34" width="1.5" height="7.32" class="goal"/></g>' +
      arrow + shots + '</svg>';
    var EV = { goal: '⚽', own_goal: '⚽', penalty_goal: '⚽', yellow: '🟨', red: '🟥', second_yellow: '🟥', sub: '🔁', missed_penalty: '✖', var: '📺' };
    var evs = (m.events || []).filter(function (e) { return EV[e.type]; }).slice(-5).reverse();
    var tick = evs.map(function (e, i) {
      var who = e.team === 'home' ? m.home : m.away, nmP = e.player ? pname(e.player.id, e.player.name) : '';
      var extra = e.type === 'sub' && e.player_out ? ' <small class="muted">بدلاً من ' + pname(e.player_out.id, e.player_out.name) + '</small>' : e.assist ? ' <small class="muted">صناعة ' + pname(e.assist.id, e.assist.name) + '</small>' : '';
      return '<li class="' + (e.team === 'away' ? 'a' : 'h') + (i === 0 ? ' top' : '') + '"><b class="ltr">' + esc(e.minute) + (e.added ? '+' + esc(e.added) : '') + "'</b><span class=\"ic\">" + EV[e.type] + '</span><span class="tx">' + nmP + extra + '</span><small class="muted">' + tname(who) + '</small></li>';
    }).join('');
    var recent = live ? mo.slice(-15) : mo, nB = recent.length, mini = nB ? '<svg class="tk-mini" viewBox="0 0 ' + (nB * 4) + ' 30" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="15" x2="' + (nB * 4) + '" y2="15"/>' + recent.map(function (p, i) { var v = Math.max(-100, Math.min(100, p.value || 0)), bh = Math.max(0.6, Math.abs(v) / 100 * 14); return '<rect x="' + (i * 4 + 0.5) + '" y="' + (v >= 0 ? 15 - bh : 15) + '" width="3" height="' + bh.toFixed(1) + '" class="' + (v >= 0 ? 'h' : 'a') + '"/>'; }).join('') + '</svg>' : '';
    var xg = m.xg ? '<span class="tk-xg">xG <b class="ltr">' + esc(m.xg.home) + '</b> : <b class="ltr">' + esc(m.xg.away) + '</b></span>' : '';
    var state = live ? '<span class="live"><i></i>' + (m.status === 'ht' ? 'استراحة' : 'مباشر ' + (m.minute ? esc(m.minute) + "'" : '')) + '</span>' : '<span class="chip">انتهت</span>';
    var press = side ? '<b class="tk-press ' + side + '">ضغط ' + tname(side === 'home' ? m.home : m.away) + '</b>' : '<b class="tk-press">لعب متوازن</b>';
    return '<section class="box tk" aria-label="متتبّع المباراة"><div class="tk-head"><span class="tk-t h">' + tname(m.home) + ' <small class="tk-dir">→</small></span><div class="tk-mid">' + state + (live ? press : '') + xg + '</div><span class="tk-t a"><small>يهاجم →</small> ' + tname(m.away) + '</span></div>' +
      pitch + mini + (tick ? '<ul class="tk-ev">' + tick + '</ul>' : '') +
      '<div class="tk-legend muted"><span><i class="d h"></i>تسديدات ' + tname(m.home) + '</span><span><i class="d a"></i>تسديدات ' + tname(m.away) + '</span><span>الأكبر = فرصة أخطر · ⚽ هدف' + (live ? ' · يتحدّث كل 30 ثانية' : '') + '</span></div></section>';
  }
  function momentumView(m) {
    var mo = m.momentum || [];
    if (mo.length < 5) return '';
    var w = 600, h = 120, n = mo[mo.length - 1].minute || 90, bw = Math.max(2, w / (n + 1) - 1);
    var bars = mo.map(function (p) {
      var x = (p.minute / (n + 1)) * w, v = Math.max(-100, Math.min(100, p.value || 0)), bh = Math.abs(v) / 100 * (h / 2 - 4);
      return '<rect x="' + x.toFixed(1) + '" y="' + (v >= 0 ? h / 2 - bh : h / 2).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" fill="' + (v >= 0 ? 'var(--acc)' : 'var(--acc2)') + '" opacity=".85"/>';
    }).join('');
    var goals = (m.events || []).filter(function (e) { return /goal/.test(e.type); }).map(function (e) {
      var x = (e.minute / (n + 1)) * w; return '<text x="' + x.toFixed(1) + '" y="' + (e.team === 'home' ? 12 : h - 4) + '" font-size="11" text-anchor="middle" fill="var(--gold)">●</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:auto;direction:ltr;background:var(--card);border-radius:12px" role="img" aria-label="زخم المباراة"><line x1="0" y1="' + h / 2 + '" x2="' + w + '" y2="' + h / 2 + '" stroke="var(--line2)"/>' + bars + goals +
      '<text x="4" y="' + (h - 4) + '" font-size="10" fill="var(--tx2)">0\'</text><text x="' + (w - 4) + '" y="' + (h - 4) + '" font-size="10" fill="var(--tx2)" text-anchor="end">' + n + '\'</text></svg>' +
      '<div class="muted" style="display:flex;gap:16px;justify-content:center;font-size:13px;margin-top:6px"><span><b style="color:var(--acc)">▮</b> ضغط ' + tname(m.home) + '</span><span><b style="color:var(--acc2)">▮</b> ضغط ' + tname(m.away) + '</span></div>';
  }
  // تقرير المباراة: نص أصلي يُكتب آلياً من أرقام المباراة نفسها
  function matchReport(m) {
    if (!(m.status === 'finished' || m.status === 'awarded' || m.status === 'live') || !m.score) return note('يُنشر تقرير المباراة بعد انطلاقها.');
    var H = m.home.name_ar || m.home.name, A = m.away.name_ar || m.away.name, sh = m.score.home, sa = m.score.away, fin = m.status !== 'live';
    var goals = (m.events || []).filter(function (e) { return /goal/.test(e.type); });
    function stat(key) { var v = null; (m.stats || []).forEach(function (g) { (g.items || []).forEach(function (it) { if (it.key === key && v === null) v = it; }); }); return v; }
    function nm(p) { return p ? (PNAMES && PNAMES[p.id]) || p.name : ''; }
    var P = [];
    var winner = sh > sa ? H : sa > sh ? A : null, loser = sh > sa ? A : sa > sh ? H : null;
    var big = Math.abs(sh - sa) >= 3;
    if (!fin) P.push('تتواصل المباراة بين ' + H + ' و' + A + ' في ' + (m.compName || '') + '، والنتيجة حتى الدقيقة ' + (m.minute || '') + ' ' + sh + '-' + sa + '.');
    else if (winner) P.push((big ? 'حقق ' + winner + ' فوزاً عريضاً' : 'حقق ' + winner + ' فوزاً') + ' على ' + loser + ' بنتيجة ' + Math.max(sh, sa) + '-' + Math.min(sh, sa) + ' في ' + (m.compName || 'المباراة') + (m.round ? ' (' + m.round + ')' : '') + (m.venue && m.venue.name ? '، على ملعب ' + m.venue.name : '') + '.');
    else P.push('انتهت مواجهة ' + H + ' و' + A + ' بالتعادل ' + sh + '-' + sa + ' في ' + (m.compName || 'المباراة') + (m.round ? ' (' + m.round + ')' : '') + '.');
    if (m.ht && fin) P.push('وكانت نتيجة الشوط الأول ' + m.ht.home + '-' + m.ht.away + (m.ht.home === sh && m.ht.away === sa ? ' ولم تتغير في الشوط الثاني.' : '، قبل أن تتغير الأمور بعد الاستراحة.'));
    if (goals.length) P.push('الأهداف: ' + goals.map(function (e) {
      return nm(e.player) + ' (' + (e.team === 'home' ? H : A) + ') في الدقيقة ' + e.minute + (e.added ? '+' + e.added : '') + (e.how && e.how.ar ? ' ب' + e.how.ar.replace(/^تسديدة/, 'تسديدة') : '') + (e.assist ? ' بصناعة ' + nm(e.assist) : '');
    }).join('، ') + '.');
    var pos = stat('BallPossesion'), sh_ = stat('total_shots'), sot = stat('ShotsOnTarget'), bc = stat('big_chance');
    var parts = [];
    if (pos) parts.push('استحوذ ' + (+pos.home >= +pos.away ? H : A) + ' على الكرة بنسبة ' + Math.max(+pos.home, +pos.away) + '%');
    if (sh_) parts.push('وسدد ' + H + ' ' + sh_.home + ' كرة مقابل ' + sh_.away + ' لـ' + A + (sot ? ' (' + sot.home + ' و' + sot.away + ' على المرمى)' : ''));
    if (parts.length) P.push(parts.join('، ') + '.');
    if (m.xg) {
      var xh = +m.xg.home, xa = +m.xg.away, better = xh > xa ? H : A;
      P.push('وتشير الأهداف المتوقعة (xG) إلى ' + xh.toFixed(2) + ' لـ' + H + ' مقابل ' + xa.toFixed(2) + ' لـ' + A + (Math.abs(xh - xa) > 0.8 ? '، ما يعني أن ' + better + ' صنع الفرص الأخطر بوضوح.' : '، في مؤشر على تقارب الفرص بين الفريقين.'));
    }
    if (bc && (+bc.home + +bc.away) > 0) P.push('وأُتيحت ' + (+bc.home + +bc.away) + ' فرص محققة خلال اللقاء.');
    var best = null;
    ['home', 'away'].forEach(function (k) { var L = m.lineups && m.lineups[k]; ((L && L.starters) || []).concat((L && (L.subs || L.bench)) || []).forEach(function (p) { if (p.rating && (!best || p.rating > best.p.rating)) best = { p: p, t: k === 'home' ? H : A }; }); });
    if (best && fin) P.push('وكان ' + nm(best.p) + ' (' + best.t + ') الأعلى تقييماً في المباراة بـ' + best.p.rating + '.');
    (m.firsts || []).forEach(function (f) { if (f.kind === 'first_goal_season') P.push('وسجّل ' + ((PNAMES && PNAMES[f.player]) || f.name) + ' هدفه الأول هذا الموسم في الدقيقة ' + f.minute + '.'); });
    var cards = (m.events || []).filter(function (e) { return /red/.test(e.type); });
    if (cards.length) P.push('وشهدت المباراة ' + (cards.length === 1 ? 'بطاقة حمراء' : cards.length + ' بطاقات حمراء') + ' لـ' + cards.map(function (e) { return nm(e.player); }).join(' و') + '.');
    return '<article class="report">' + P.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') +
      '<p class="byline">تقرير AZ SPORT · كُتب تلقائياً من أرقام المباراة' + (fin ? '' : ' ويتحدث مع مجرياتها') + '.</p></article>';
  }
  function watchBox(id) {
    var el = $('wtH'); if (!el) return;
    var sec = el.parentNode;
    get('/watch?id=' + id).then(function (w) {
      var rows = w.tv.map(function (t) { return '<div class="card" style="display:flex;gap:10px;align-items:center"><span class="avatar" style="width:36px;height:36px;font-size:14px">' + AZ.icon('tv', 18) + '</span><span><b>' + esc(t.channel) + '</b><br><small class="muted">التعليق: ' + esc(t.commentator) + '</small></span></div>'; }).join('');
      var st = (w.streams || []).map(function (x) { return '<a class="btn" href="' + esc(x.url || x[1] || '#') + '" target="_blank" rel="noopener">بث رسمي مجاني ' + esc(x.platform || x[0] || '') + ' ↗</a>'; }).join('');
      sec.innerHTML = '<h2 id="wtH" style="font-size:18px">أين تشاهد المباراة؟</h2>' + (rows || st ? rows + st : '<p class="muted" style="margin:0">لا تتوفر معلومات القنوات لهذه المباراة بعد.</p>') + '<small class="muted">القنوات والمعلقون عبر ' + CREDIT + '</small>';
    }).catch(function () {});
  }
  // (31) الدقيقة بالدقيقة: تعليق نصي آلي من أحداث المباراة (قوالب عربية، بدون ذكاء اصطناعي)
  function commentary(m, H, A, live, fin) {
    var hn = tname(H), an = tname(A), L = [];
    var pick = function (arr, seed) { return arr[Math.abs(seed) % arr.length]; };
    var P = function (p) { return p ? pname(p.id, p.name) : 'لاعب'; };
    if (m.kickoff && (live || fin)) L.push([0, 'start', 'انطلقت المباراة بين ' + hn + ' و' + an + (m.venue && m.venue.name ? ' على ' + lbl('venue', m.venue.name) : '') + '.']);
    (m.events || []).forEach(function (e, i) {
      var who = e.team === 'home' ? hn : an, opp = e.team === 'home' ? an : hn, min = e.minute + (e.added ? '+' + e.added : ''), sc = e.score ? ' <b class="ltr score">' + e.score.home + '-' + e.score.away + '</b>' : '', seed = (e.minute || 0) + i;
      var t = e.type, txt;
      if (/own_goal/.test(t)) txt = pick(['يا للحظ العاثر! ' + P(e.player) + ' يسجل بالخطأ في مرماه، والهدف يُحتسب لـ' + who + '.', 'هدف عكسي! الكرة ترتد من ' + P(e.player) + ' وتدخل الشباك لمصلحة ' + who + '.'], seed) + sc;
      else if (/penalty_goal/.test(t)) txt = pick(['ركلة جزاء ناجحة! ' + P(e.player) + ' يسددها بثقة ويسجل لـ' + who + '.', P(e.player) + ' لا يخطئ من نقطة الجزاء، هدف لـ' + who + '.'], seed) + sc;
      else if (/goal/.test(t)) txt = pick(['هدف! ' + P(e.player) + ' يهز شباك ' + opp, 'جووول! ' + P(e.player) + ' يسجل لـ' + who, 'الكرة في الشباك! ' + P(e.player) + ' يضع ' + who + ' في الصورة'], seed) + (e.how && e.how.ar ? ' (' + esc(e.how.ar) + ')' : '') + (e.assist ? '، بتمريرة من ' + P(e.assist) : '') + '.' + sc;
      else if (/missed_penalty/.test(t)) txt = 'ركلة جزاء ضائعة! ' + P(e.player) + ' يهدر فرصة التسجيل لـ' + who + '.';
      else if (/second_yellow/.test(t)) txt = 'إنذار ثانٍ لـ' + P(e.player) + ' وطرد! ' + who + ' يكمل بعشرة لاعبين.';
      else if (/red/.test(t)) txt = 'بطاقة حمراء مباشرة لـ' + P(e.player) + '، ' + who + ' منقوص عددياً.';
      else if (/yellow/.test(t)) txt = pick(['بطاقة صفراء لـ' + P(e.player) + ' من ' + who + '.', 'الحكم يُنذر ' + P(e.player) + ' (' + who + ').'], seed);
      else if (/sub/.test(t)) txt = 'تبديل في ' + who + ': يدخل ' + P(e.player) + (e.player_out ? ' بدلاً من ' + P(e.player_out) : '') + '.';
      else if (/var/.test(t)) txt = 'تقنية الفيديو تتدخل لمراجعة لقطة' + (e.player ? ' تخص ' + P(e.player) : '') + '.';
      if (txt) L.push([e.minute || 0, t, txt, min]);
    });
    if (m.ht && (live && (m.minute || 0) > 45 || fin)) L.push([45.5, 'ht', 'نهاية الشوط الأول: ' + hn + ' <b class="ltr score">' + m.ht.away + ' - ' + m.ht.home + '</b> ' + an + '.']);
    if (fin && m.score) L.push([999, 'ft', 'صافرة النهاية! ' + hn + ' <b class="ltr score">' + m.score.away + ' - ' + m.score.home + '</b> ' + an + (m.score.home === m.score.away ? '، والتعادل يحسم اللقاء.' : '، والفوز لـ' + (m.score.home > m.score.away ? hn : an) + '.')]);
    if (!L.length) return note('يبدأ التعليق النصي مع صافرة البداية.');
    L.sort(function (a, b) { return a[0] - b[0]; });
    if (live) L.reverse();
    return (live ? '<p class="muted" style="margin:0 0 8px">● تعليق مباشر يتحدث كل 30 ثانية</p>' : '') + '<div class="cmt">' + L.map(function (x) {
      var cls = /goal/.test(x[1]) && !/missed/.test(x[1]) ? ' goal' : /red|second/.test(x[1]) ? ' red' : /ht|ft|start/.test(x[1]) ? ' key' : '';
      return '<div class="cmt-row' + cls + '"><b class="ltr">' + (x[3] ? x[3] + "'" : x[1] === 'ft' ? 'النهاية' : x[1] === 'ht' ? 'استراحة' : 'البداية') + '</b><p>' + x[2] + '</p></div>';
    }).join('') + '</div>';
  }

  // (36) رجل المباراة: تصويت الجمهور (محفوظ في جهازك) مقابل اختيار البيانات (أعلى تقييم)
  function motmBox(m, H, A, id, fin) {
    var all = [];
    ['home', 'away'].forEach(function (k) { var L = m.lineups && m.lineups[k]; ((L && L.starters) || []).concat((L && (L.subs || L.bench)) || []).forEach(function (p) { if (p.rating) all.push({ p: p, t: k === 'home' ? H : A }); }); });
    if (!fin || all.length < 4) return '';
    all.sort(function (a, b) { return b.p.rating - a.p.rating; });
    var top = all.slice(0, 6), key = 'az-motm-' + id, mine = null;
    try { mine = localStorage.getItem(key); } catch (e) {}
    var rows = top.map(function (x, i) {
      var on = String(x.p.id) === mine;
      return '<button type="button" class="motm-opt' + (on ? ' on' : '') + '" data-motm="' + x.p.id + '" data-key="' + key + '"><span class="pp" data-pp="' + x.p.id + '"></span><span style="flex:1;text-align:right"><b>' + pname(x.p.id, x.p.name) + '</b><small class="muted"> — ' + tname(x.t) + '</small></span>' +
        (i === 0 ? '<small class="tag">الأعلى تقييماً</small>' : '') + '<b class="ltr">' + x.p.rating + '</b>' + (on ? ' ✓' : '') + '</button>';
    }).join('');
    return box('رجل المباراة: صوّت لاختيارك', '<p class="muted" style="margin:0 0 8px;font-size:13px">' + (mine ? 'شكراً! صوتك محفوظ. يمكنك تغييره.' : 'من كان الأفضل في رأيك؟ (المرشحون: الأعلى تقييماً)') + '</p><div class="motm">' + rows + '</div>');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-motm]'); if (!b) return;
    try { localStorage.setItem(b.dataset.key, b.dataset.motm); } catch (er) {}
    b.parentNode.querySelectorAll('.motm-opt').forEach(function (x) { x.classList.toggle('on', x === b); });
    var p = b.closest('section').querySelector('p'); if (p) p.textContent = 'شكراً! صوتك محفوظ. يمكنك تغييره.';
  });

  // بعض المباريات (بطولات صغيرة) ليس لها ملف تفاصيل عند المصدر: نعرض النتيجة والحالة من جدول اليوم بدل رسالة خطأ
  function basicMatch(id) {
    var d0 = new Date(Date.now() + 3 * 3600e3), days = [-1, 0, 1].map(function (k) { return new Date(d0.getTime() + k * 864e5).toISOString().slice(0, 10); });
    Promise.all(days.map(function (d) { return get('/matches?date=' + d).catch(function () { return { matches: [] }; }); }).concat([U.loadNames().catch(function () {})])).then(function (R) {
      R = R.slice(0, 3);
      var m = null; R.forEach(function (r) { (r.matches || []).forEach(function (x) { if (x.id === 'tf' + id) m = x; }); });
      var hero = document.querySelector('.hero'), area = $('tabArea'), tabs = $('tabs');
      if (!m) { if (hero) hero.innerHTML = '<p class="muted" style="text-align:center;padding:24px">لا تتوفر بيانات هذه المباراة حالياً.</p>'; if (area) area.innerHTML = ''; if (tabs) tabs.innerHTML = ''; return; }
      var live = m.status === 'IN_PLAY' || m.status === 'PAUSED', fin = m.status === 'FINISHED', sc = m.score && m.score.home != null ? m.score.away + ' - ' + m.score.home : '—';
      var st = live ? '<span class="live"><i></i>' + (m.status === 'PAUSED' ? 'استراحة' : 'مباشر' + (m.minute ? ' ' + esc(m.minute) + "'" : '')) + '</span>' : fin ? '<span class="chip">انتهت</span>' : m.status === 'SCHEDULED' && Date.now() > Date.parse(m.utcDate) + 108e5 ? '<span class="chip">انتهت · النتيجة غير متوفرة</span>' : '<span class="chip">' + new Date(m.utcDate).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) + '</span>';
      // أسماء عربية من القاموس + روابط للفريقين والبطولة (حتى عندما لا يوفر المزود تفاصيل المباراة)
      var nmH = U.ar(m.home), nmA = U.ar(m.away);
      var tl = function (t, inner) { var en = (U.tifoTeam(t.tid) || {}).name || t.name || ''; return t.tid ? '<a href="team?tid=' + t.tid + '&name=' + encodeURIComponent(en) + '" style="color:inherit;text-decoration:none;display:flex;flex-direction:column;align-items:center;gap:8px">' + inner + '</a>' : inner; };
      var title = nmH + ' × ' + nmA; document.title = title + ' — AZ SPORT';
      var crumb = document.querySelector('nav[aria-label="مسار التنقل"] span:last-child'); if (crumb) crumb.textContent = title;
      var lg = function (t) { return t.tid ? img('https://images.fotmob.com/image_resources/logo/teamlogo/' + t.tid + '.png', 64) : ''; };
      if (hero) hero.innerHTML = '<div class="muted" style="text-align:center;font-size:14px">' + (m.competition.tifo ? '<a href="competition?tifo=' + m.competition.tifo + (m.competition.country ? '&cc=' + encodeURIComponent(m.competition.country) : '') + '" style="color:inherit">' + esc(m.competition.name || '') + '</a>' : esc(m.competition.name || '')) + '</div><div style="display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:center;margin-top:12px"><div class="team" style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center">' + tl(m.home, lg(m.home) + '<h2 style="font-size:17px;margin:0">' + esc(nmH) + '</h2>') + '</div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:8px"><b class="ltr score" style="font-size:34px">' + esc(sc) + '</b>' + st + '</div><div class="team" style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center">' + tl(m.away, lg(m.away) + '<h2 style="font-size:17px;margin:0">' + esc(nmA) + '</h2>') + '</div></div>';
      if (tabs) { tabs.innerHTML = ''; tabs.hidden = true; tabs.style.display = 'none'; }
      if (area) area.innerHTML = '<section class="box"><p class="muted" style="margin:0">التفاصيل الكاملة (الأحداث والإحصائيات والتشكيلة) غير متاحة لهذه المباراة من مصدر البيانات. النتيجة تتحدّث تلقائياً.</p></section>' + manualBox(m.manual);
      // لا معنى لاستطلاع «من سيفوز؟» بعد صافرة النهاية
      if (fin) { var pv = document.querySelector('[aria-labelledby="vtH"]'); if (pv) pv.remove(); }
      if (live) setTimeout(function () { basicMatch(id); }, 60000);
    });
  }
  // نتيجة موثّقة يدوياً من مصدرين خارجيين (لمباريات لا يغطيها أي مزوّد): الهدّافون والتشكيلتان وروابط المصادر
  function manualBox(mn) {
    if (!mn) return '';
    var nm = function (x) { x = esc(x || ''); return /[A-Za-z]/.test(x) ? '<span class="ltr">' + x + '</span>' : x; };
    var sc = (mn.scorers || []).map(function (g) { return '<li>' + AZ.icon('goal', 13) + ' <b class="ltr">' + esc(g.minute || '') + "'</b> " + nm(g.name) + (g.og ? ' <small class="muted">(في مرماه)</small>' : '') + (g.pen ? ' <small class="muted">(ركلة جزاء)</small>' : '') + ' <small class="muted">— ' + (g.team === 'away' ? 'الضيف' : 'المضيف') + '</small></li>'; }).join('');
    var lu = mn.lineups && (mn.lineups.home || []).length ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px"><div><b>المضيف</b><ul style="margin:6px 0;padding-inline-start:18px">' + mn.lineups.home.map(function (p) { return '<li>' + nm(p) + '</li>'; }).join('') + '</ul></div><div><b>الضيف</b><ul style="margin:6px 0;padding-inline-start:18px">' + (mn.lineups.away || []).map(function (p) { return '<li>' + nm(p) + '</li>'; }).join('') + '</ul></div></div>' : '';
    var src = (mn.sources || []).filter(function (u) { return /^https:\/\//.test(u); }).map(function (u, i) { var h = u.replace(/^https:\/\/(www\.)?/, '').split('/')[0]; return '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">المصدر ' + (i + 1) + ' <span class="ltr">(' + esc(h) + ')</span></a>'; }).join(' · ');
    return '<section class="box" style="margin-top:12px"><h3 style="font-size:16px;margin:0 0 8px">النتيجة من مصادر خارجية</h3><p class="muted" style="margin:0 0 8px;font-size:13px">لا يغطي مزوّدو البيانات هذه المباراة؛ النتيجة موثّقة من مصدرين متفقين.</p>' +
      (sc ? '<b>الأهداف</b><ul style="list-style:none;margin:6px 0;padding:0">' + sc + '</ul>' : '') + (lu ? '<b>التشكيلتان</b>' + lu : '') + (src ? '<p style="margin:8px 0 0;font-size:13px">' + src + '</p>' : '') + '</section>';
  }
  function tifoMatchPage(id) {
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return fetch(U.API + '/tmatch?id=' + id + '&t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { if (d.error) throw new Error(d.error); return d; }); }).then(function (m) {
      var fin = m.status === 'finished' || m.status === 'awarded', ht = /^(ht|halftime|break|paused)$/i.test(m.status || '');
      // حالة المباراة: «مباشر/استراحة» حتى لو تأخر المزوّد في تحديث الحالة (بدأت فعلاً ولها نتيجة شوط أول أو دقيقة)
      var started = !fin && m.status !== 'postponed' && m.status !== 'cancelled' && Date.now() > Date.parse(m.kickoff) && (m.minute || m.ht || (m.score && m.score.home != null));
      var H = m.home, A = m.away, live = m.status === 'live' || ht || !!started;
      var title = (H.name_ar || H.name) + ' × ' + (A.name_ar || A.name);
      document.title = title + ' — AZ SPORT';
      canon('https://azsport.net/match?id=tf' + id);
      if (m.venue && m.venue.name) jsonLd({ '@context': 'https://schema.org', '@type': 'SportsEvent', name: title, endDate: m.kickoff ? new Date(Date.parse(m.kickoff) + 72e5).toISOString() : undefined, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', performer: [{ '@type': 'SportsTeam', name: H.name_ar || H.name }, { '@type': 'SportsTeam', name: A.name_ar || A.name }], description: title + (m.compName ? ' — ' + m.compName : '') + '، موعد المباراة والتشكيلة والإحصائيات على AZ SPORT', image: H.logo || 'https://azsport.net/assets/img/og.jpg', organizer: m.compName ? { '@type': 'SportsOrganization', name: m.compName } : undefined, sport: 'Soccer', startDate: m.kickoff, inLanguage: 'ar', url: 'https://azsport.net/match?id=tf' + id,
        eventStatus: m.status === 'postponed' ? 'https://schema.org/EventPostponed' : 'https://schema.org/EventScheduled', homeTeam: { '@type': 'SportsTeam', name: H.name_ar || H.name, logo: H.logo }, awayTeam: { '@type': 'SportsTeam', name: A.name_ar || A.name, logo: A.logo },
        location: m.venue && m.venue.name ? { '@type': 'Place', name: m.venue.name, address: m.venue.city || '' } : undefined, superEvent: m.compName ? { '@type': 'SportsEvent', name: m.compName } : undefined });
      document.querySelector('nav[aria-label="مسار التنقل"] span:last-child').textContent = title;
      if (fin) { var pv0 = document.querySelector('[aria-labelledby="vtH"]'); if (pv0) pv0.remove(); }
      var when = new Date(m.kickoff), stTxt = ht ? 'استراحة بين الشوطين' : live ? 'مباشر' + (m.minute ? ' ' + m.minute + "'" : '') : fin ? 'انتهت' : m.status === 'postponed' ? 'مؤجلة' : m.status === 'cancelled' ? 'ملغاة' : m.status === 'suspended' ? 'معلّقة' : Date.now() > Date.parse(m.kickoff) + 108e5 ? 'انتهت · النتيجة غير متوفرة' : 'لم تبدأ';
      var wp = m.winprob ? '<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;font-size:13px"><span class="chip">فوز ' + tname(H) + ' ' + Math.round(m.winprob[0] * 100) + '%</span><span class="chip">تعادل ' + Math.round(m.winprob[1] * 100) + '%</span><span class="chip">فوز ' + tname(A) + ' ' + Math.round(m.winprob[2] * 100) + '%</span></div>' : '';
      document.querySelector('.hero').innerHTML =
        '<div class="muted" style="display:flex;flex-wrap:wrap;gap:16px;justify-content:center;font-size:14px"><b style="color:var(--tx)">' + esc(m.compName || '') + (m.round ? ' — ' + esc(m.round) : '') + '</b>' +
        '<span>' + when.toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + U.hm(m.kickoff) + '</span>' + (m.venue && m.venue.name ? '<span>' + lbl('venue', m.venue.name) + '</span>' : '') + '</div>' +
        '<div class="row"><div class="team">' + img(H.logo, 96) + '<h2 style="font-size:22px">' + tlink(H) + '</h2><small class="muted">المضيف</small></div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:8px">' + (live ? '<span class="live"><i></i>' + stTxt + '</span>' : '<span class="muted">' + stTxt + '</span>') +
        '<b class="score big ltr">' + (m.score && m.score.home != null ? m.score.away + ' - ' + m.score.home : U.hm(m.kickoff)) + '</b>' +
        (m.ht ? '<small class="muted">الشوط الأول <span class="ltr">' + m.ht.away + ' - ' + m.ht.home + '</span></small>' : '') + (m.xg ? '<small class="muted ltr">xG ' + m.xg.away + ' - ' + m.xg.home + '</small>' : '') + (live ? '<small class="muted" style="font-size:11px">يتحدّث تلقائياً · آخر تحديث ' + new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</small>' : '') + '</div>' +
        '<div class="team">' + img(A.logo, 96) + '<h2 style="font-size:22px">' + tlink(A) + '</h2><small class="muted">الضيف</small></div></div>' + wp + '<div style="display:flex;justify-content:center">' + AZ.shareBar(title, location.href) + '</div>' + manualBox(m.manual);

      var evs = live ? m.events.slice().reverse() : m.events;   // في المباشر: الأحدث أولاً
      var events = evs.length ? (live ? '<p class="muted" style="margin:0 0 8px">● مجريات مباشرة تتحدث كل 30 ثانية</p>' : '') + evs.map(function (e) {
        var k = TEV[e.type] || [e.type, 'acc'], who = e.team === 'home' ? tname(H) : tname(A);
        var evIc = /goal/.test(e.type) ? AZ.icon('goal', 14) : /red/.test(e.type) ? '<span style="color:var(--bad)">' + AZ.icon('card', 14, true) + '</span>' : /yellow/.test(e.type) ? '<span style="color:var(--warn)">' + AZ.icon('card', 14, true) + '</span>' : /sub/.test(e.type) ? AZ.icon('sub', 14) : '';
        var lbl = e.how && e.how.ar && /goal/.test(e.type) ? k[0] + ' · ' + esc(e.how.ar) : k[0];
        return '<div class="card" style="display:flex;align-items:center;gap:12px;margin-bottom:6px;flex-wrap:wrap"><b class="ltr muted" style="width:48px;text-align:center">' + e.minute + (e.added ? '+' + e.added : '') + "'</b>" +
          '<span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;padding:3px 9px;border-radius:8px;border:1px solid var(--' + k[1] + ');color:var(--' + k[1] + ')">' + evIc + lbl + '</span>' +
          '<span>' + (e.player ? '<a href="player?id=' + e.player.id + ((e.team === 'home' ? H : A).id ? '&tid=' + (e.team === 'home' ? H : A).id : '') + '">' + pname(e.player.id, e.player.name) + '</a>' : '') +
          (e.assist ? ' <small class="muted">بصناعة ' + pname(e.assist.id, e.assist.name) + '</small>' : '') + (e.player_out ? ' <small class="muted">بدلاً من ' + pname(e.player_out.id, e.player_out.name) + '</small>' : '') +
          ' <span class="muted">— ' + who + '</span>' + (e.score ? ' <b class="ltr score">' + e.score.home + '-' + e.score.away + '</b>' : '') + '</span></div>';
      }).join('') : note(fin ? 'لا أحداث مسجلة.' : 'تظهر الأحداث عند انطلاق المباراة.');

      var stats = m.stats.length ? m.stats.map(function (g) {
        var rows = (g.items || []).filter(function (it) { return TST[it.key] && it.home != null; }).map(function (it) {
          var a = parseFloat(it.home) || 0, b = parseFloat(it.away) || 0, hv = a + b ? Math.round(a / (a + b) * 100) : 50;
          return '<div class="stat"><div class="l"><b class="ltr">' + esc(it.home) + '</b><span class="muted">' + TST[it.key] + '</span><b class="ltr">' + esc(it.away) + '</b></div><div class="bars"><div><span style="width:' + hv + '%;background:var(--acc)"></span></div><div><span style="width:' + (100 - hv) + '%;background:var(--acc2)"></span></div></div></div>';
        }).join('');
        return rows;
      }).join('') : '';
      stats = stats ? '<div class="muted" style="display:flex;justify-content:space-between;font-size:13px"><span>' + tname(H) + '</span><span>' + tname(A) + '</span></div>' + stats : note('تظهر الإحصائيات بعد انطلاق المباراة.');

      function side(L, t) {
        if (!L) return '';
        var subs = L.subs || L.bench || L.substitutes || [];
        function prow(p) {
          return '<div class="lrow" style="padding:6px 0"><b class="muted" style="width:28px">' + esc(p.number || '') + '</b><span style="flex:1"><a href="player?id=' + p.id + (t && t.id ? '&tid=' + t.id : '') + '">' + pname(p.id, p.name) + '</a>' +
            (p.captain ? ' <small class="tag">قائد</small>' : '') + ' <small class="muted">' + (ROLE[p.role] || '') + '</small></span>' + (p.rating ? '<b style="width:36px;text-align:center">' + p.rating + '</b>' : '') + '</div>';
        }
        return '<div class="card"><b>' + tname(t) + '</b> <span class="muted ltr">' + esc(L.formation || '') + '</span>' +
          (L.coach ? '<div class="muted" style="font-size:13px;margin:4px 0 8px">المدرب: ' + lbl('coach', L.coach.name) + '</div>' : '') +
          (L.starters || []).map(prow).join('') + (subs.length ? '<div class="muted" style="font-size:13px;margin:10px 0 4px">البدلاء</div>' + subs.map(prow).join('') : '') + '</div>';
      }
      var lu = m.lineups && (m.lineups.home || m.lineups.away) ? '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px">' + side(m.lineups.home, H) + side(m.lineups.away, A) + '</div>' : note('تُعلن التشكيلة عادةً قبل المباراة بساعة.');

      var h2h = m.h2h && m.h2h.matches.length ? (m.h2h.summary ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><span class="chip">فوز ' + tname(H) + ': ' + (m.h2h.summary.home_wins || 0) + '</span><span class="chip">تعادل: ' + (m.h2h.summary.draws || 0) + '</span><span class="chip">فوز ' + tname(A) + ': ' + (m.h2h.summary.away_wins || 0) + '</span></div>' : '') +
        m.h2h.matches.map(function (x) { return '<div class="lrow"><small class="muted ltr" style="width:90px">' + esc((x.kickoff_utc || '').slice(0, 10)) + '</small><span style="flex:1">' + tname(x.home) + ' <b class="ltr score">' + x.score.away + ' - ' + x.score.home + '</b> ' + tname(x.away) + '</span></div>'; }).join('') : note('لا مواجهات سابقة مسجلة.');

      var ref = m.referee ? '<div class="card" style="display:flex;flex-direction:column;gap:4px"><b>الحكم: ' + refName(m.referee.name) + '</b>' +
        (m.refereeStats ? '<small class="muted">هذا الموسم: ' + m.refereeStats.matches + ' مباراة · ' + m.refereeStats.yellow_per_match + ' بطاقة صفراء للمباراة (معدل الدوري ' + m.refereeStats.yellow_league_avg_per_match + ') · ' + m.refereeStats.red + ' حمراء · ' + m.refereeStats.penalties + ' ركلة جزاء</small>' : '') + '</div>' : '';
      var mom = momentumView(m);
      var over = (window.AZ_TRACKER ? trackerView(m) : '') + (mom ? box('زخم المباراة', mom) : '') + box('الأحداث', events) + box('الإحصائيات', stats) + (ref ? box('طاقم التحكيم', ref) : '');
      var views = [over + motmBox(m, H, A, id, fin), box('تقرير AZ SPORT', matchReport(m)), box('الدقيقة بالدقيقة', commentary(m, H, A, live, fin)), box('الأحداث', events), box('الإحصائيات', stats), box('التشكيلة', lu), box('خريطة التسديد', shotMap(m)), box('المواجهات السابقة', h2h)];
      var names = ['نظرة عامة', 'التقرير', 'الدقيقة بالدقيقة', 'الأحداث', 'الإحصائيات', 'التشكيلة', 'خريطة التسديد', 'المواجهات'];
      var area = $('tabArea'), tabsEl = $('tabs'), fresh = tabsEl.cloneNode(false); tabsEl.parentNode.replaceChild(fresh, tabsEl);
      var cur = window.__azTab || 0;
      AZ.tabs(fresh, names, function (i) { window.__azTab = i; area.innerHTML = views[i] + credit(); lazyPhotos(area); });
      if (cur) { var b = fresh.querySelectorAll('.tab')[cur]; if (b) b.click(); } else { area.innerHTML = views[0] + credit(); lazyPhotos(area); }
      if (!window.__azWatch) { window.__azWatch = 1; watchBox(id); }
      if (window.AZPoll && !fin && !window.__azPolled && document.querySelector('[aria-labelledby="vtH"]')) { window.__azPolled = 1; AZPoll(H.name_ar || H.name, A.name_ar || A.name); }
      // تحديث تلقائي كل 30 ثانية أثناء المباراة (ومن قبل البداية بربع ساعة حتى 3 ساعات بعدها) حتى تنتهي
      var ko = Date.parse(m.kickoff), near = Date.now() > ko - 9e5 && Date.now() < ko + 108e5;
      clearTimeout(window.__azLive); window.__azLive = 0;
      if (!fin && (live || near)) window.__azLive = setTimeout(function () { tifoMatchPage(id); }, 30000);
      // مجريات حية: تحديث كل 30 ثانية بدون إعادة تحميل الصفحة
      if (live) setTimeout(function () { tifoMatchPage(id); }, 30000);
    }).catch(function (e) { if (window.console) console.error('tifoMatchPage', e); basicMatch(id); });
    return true;
  }

  /* ================= صفحة البطولة ================= */
  // (ص) صفحة دوري من المصدر الإضافي: الترتيب ونتائج/مباريات الجولة
  function xCompetition(lg) {
    var main = $('compMain'); main.innerHTML = note('جارٍ التحميل…');
    Promise.all([get('/xleague?l=' + lg), get('/xleague?l=' + lg + '&kind=scoreboard').catch(function () { return { matches: [] }; })]).then(function (r) {
      var d = r[0], sb = r[1]; document.title = d.name + ' — AZ SPORT';
      $('compTitle').innerHTML = AZ.icon('cup', 40) + '<span>' + esc(d.name) + '</span>';
      var tn = function (t) { return t.name_ar ? esc(t.name_ar) : lbl('club', t.name); };
      var tables = d.groups.map(function (g) {
        return (g.name && d.groups.length > 1 ? '<h3 style="font-size:15px;margin:14px 0 8px">' + esc(g.name) + '</h3>' : '') + '<div class="tbl-wrap"><table><thead><tr><th>المركز</th><th style="text-align:right">الفريق</th><th>لعب</th><th>فاز</th><th>تعادل</th><th>خسر</th><th>له</th><th>عليه</th><th>الفارق</th><th>النقاط</th></tr></thead><tbody>' +
          g.rows.map(function (x) { return '<tr><td><span class="pos"' + (x.color ? ' style="border-color:' + esc(x.color) + '"' : '') + '>' + (x.rank || '') + '</span></td><td class="t"><span style="display:flex;align-items:center;gap:8px">' + img(x.team.logo, 22) + tn(x.team) + '</span></td><td>' + x.p + '</td><td>' + x.w + '</td><td>' + x.d + '</td><td>' + x.l + '</td><td>' + x.gf + '</td><td>' + x.ga + '</td><td class="ltr">' + (x.gd > 0 ? '+' : '') + x.gd + '</td><td><b>' + x.pts + '</b></td></tr>'; }).join('') + '</tbody></table></div>';
      }).join('');
      var fx = (sb.matches || []).map(function (m) {
        var live = m.status === 'in', done = m.status === 'post';
        return '<div class="mrow"><span class="st-' + (live ? 'live' : done ? 'ft' : 'ns') + '">' + (live ? esc(m.clock || 'مباشر') : done ? 'انتهت' : U.hm(m.date)) + '</span><span class="tm h">' + tn(m.home) + img(m.home.logo, 22) + '</span><b class="score ltr">' + (live || done ? esc(m.away.score) + ' - ' + esc(m.home.score) : '—') + '</b><span class="tm a">' + img(m.away.logo, 22) + tn(m.away) + '</span><small class="muted">' + new Date(m.date).toLocaleDateString('ar', { weekday: 'short', day: 'numeric', month: 'short' }) + '</small></div>';
      }).join('');
      var views = [box('الترتيب', tables || note('لا يتوفر الترتيب.')), box('مباريات الجولة', fx || note('لا مباريات في هذه الجولة.'))];
      AZ.tabs($('compTabs'), ['الترتيب', 'المباريات'], function (i) { main.innerHTML = views[i] + '<small class="muted">بيانات هذا الدوري عبر ESPN</small>'; });
      main.innerHTML = views[0] + '<small class="muted">بيانات هذا الدوري عبر ESPN</small>';
    }).catch(function () { main.innerHTML = box('الترتيب', note('تعذّر جلب بيانات هذا الدوري الآن.')); });
  }
  function competitionPage() {
    if (U.API && q('x')) return xCompetition(q('x'));
    if (U.API && (q('tifo') || (!q('code') && !q('league')))) return tifoCompetition(+(q('tifo') || 47));
    var league = q('league'), code = (q('code') || 'PL').toUpperCase(), main = $('compMain');
    if (!U.API) { main.innerHTML = box('الترتيب', note('تظهر البيانات بعد ربط الخزنة.')); return; }
    main.innerHTML = note('جارٍ التحميل…');
    U.loadNames().then(function () { return get(league ? '/standings?league=' + encodeURIComponent(league) : '/standings?code=' + code); }).then(function (d) {
      var name = U.compName(league ? d.competition : { code: code, name: d.competition.name });
      document.title = name + ' — AZ SPORT';
      $('compTitle').innerHTML = img(d.competition.emblem, 48) + '<span>' + esc(name) + '</span>' + (d.season ? '<small class="muted">موسم ' + d.season + '/' + (+d.season + 1) + '</small>' : '');
      var tables = d.tables.map(function (t) {
        return (t.group ? '<h3 style="font-size:15px;margin:14px 0 8px">' + esc(t.group.replace('GROUP_', 'المجموعة ')) + '</h3>' : '') +
          '<div class="tbl-wrap"><table><thead><tr><th>المركز</th><th style="text-align:right">الفريق</th><th>لعب</th><th>فاز</th><th>تعادل</th><th>خسر</th><th>الفارق</th><th>النقاط</th></tr></thead><tbody>' +
          t.rows.map(function (r) {
            return '<tr><td><span class="pos">' + r.pos + '</span></td><td class="t"><span style="display:flex;align-items:center;gap:8px">' + img(r.team.crest, 22) + teamLink(r.team) + '</span></td><td>' + r.p + '</td><td>' + r.w + '</td><td>' + r.d + '</td><td>' + r.l + '</td><td class="ltr">' + (r.gd > 0 ? '+' : '') + r.gd + '</td><td><b>' + r.pts + '</b></td></tr>';
          }).join('') + '</tbody></table></div>';
      }).join('') || note('لا يوجد جدول ترتيب لهذه البطولة حالياً.');
      var scorers = d.scorers.length ? d.scorers.map(function (s, i) {
        return '<div class="lrow"><b class="muted" style="width:28px">' + (i + 1) + '</b>' + img(s.team.crest, 22) + '<span style="flex:1"><span class="ltr">' + esc(s.name) + '</span> <small class="muted">— ' + esc(U.ar(s.team)) + '</small></span><b>' + s.goals + '</b></div>';
      }).join('') : note(league ? 'قائمة الهدافين لهذه البطولة قريباً.' : 'لا تتوفر قائمة الهدافين.');
      var views = [box('الترتيب', tables), box('الهدافون', scorers)];
      AZ.tabs($('compTabs'), ['الترتيب', 'الهدافون'], function (i) { main.innerHTML = views[i]; });
      main.innerHTML = views[0];
    }).catch(function () { main.innerHTML = box('الترتيب', note('تعذّر جلب بيانات هذه البطولة الآن. حاول بعد قليل.')); });
  }

  function formDots(f) {
    return (f || []).slice(-5).map(function (x) { var c = x === 'W' ? 'W' : x === 'L' ? 'L' : 'D', t = x === 'W' ? 'ف' : x === 'L' ? 'خ' : 'ت'; return '<span class="frm ' + c + '" style="width:20px;height:20px;font-size:11px">' + t + '</span>'; }).join('');
  }
  function bracketView(br) {
    return '<div class="bracket">' + br.map(function (st) {
      return '<div class="round"><h3>' + esc(st.stage) + '</h3>' + st.ties.map(function (t) {
        function side(x, other) {
          var win = t.winner && x && t.winner.id === x.id;
          return '<div class="side' + (win ? ' win' : '') + '">' + (x ? tlink(x, 20) : '<span class="muted">يُحدد لاحقاً</span>') + '</div>';
        }
        var sc = t.matches.filter(function (m) { return m.score && m.score.home != null; });
        var agg = t.agg && (t.agg.homeScore || t.agg.awayScore) ? '<small class="muted ltr">مجموع ' + t.agg.homeScore + ' - ' + t.agg.awayScore + '</small>' : '';
        return '<div class="tie">' + side(t.home) + side(t.away) + (sc.length ? '<div class="legs">' + sc.map(function (m) { return '<a class="ltr" href="match?id=tf' + m.id + '">' + m.score.home + '-' + m.score.away + '</a>'; }).join(' · ') + ' ' + agg + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function simView(sim, rows) {
    var byId = {}; rows.forEach(function (r) { byId[r.team.id] = r.team; });
    var list = Object.keys(sim.teams).map(function (id) { return [id, sim.teams[id]]; }).sort(function (a, b) { return b[1].exp_pts - a[1].exp_pts; });
    function pct(v) { return v ? (v * 100 >= 1 ? Math.round(v * 100) + '%' : '<1%') : '—'; }
    return '<p class="muted" style="margin:0 0 10px">بعد محاكاة ما تبقى من مباريات الموسم ' + Number(sim.sims).toLocaleString('en') + ' مرة: فرصة كل فريق في اللقب والمراكز الأولى والهبوط.</p>' +
      '<div class="tbl-wrap"><table><thead><tr><th style="text-align:right">الفريق</th><th>النقاط المتوقعة</th><th>اللقب</th><th>المراكز 1-3</th><th>الهبوط</th></tr></thead><tbody>' +
      list.map(function (x) {
        var t = byId[x[0]] || (U.tifoTeam(x[0]) ? { id: x[0], name: U.tifoTeam(x[0]).name, name_ar: U.tifoTeam(x[0]).name_ar, logo: U.tifoTeam(x[0]).logo } : { id: x[0], name: x[0] });
        var v = x[1];
        return '<tr><td class="t"><span style="display:flex;align-items:center;gap:8px">' + tlink(t, 20) + '</span></td><td>' + v.exp_pts + '</td>' +
          '<td><span class="bar-pct" style="--w:' + Math.round((v.title || 0) * 100) + '%">' + pct(v.title) + '</span></td><td>' + pct(v.ranks_1_3) + '</td><td style="color:var(--bad)">' + pct(v.relegation) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function torView(tor) {
    var keys = Object.keys(tor.rounds || {}).sort(function (a, b) { return +a - +b; });
    if (!keys.length) return note('لا تتوفر تشكيلة الجولة.');
    var last = keys[keys.length - 1], r = tor.rounds[last];
    var ROLE_AR = { GK: 'حارس', DF: 'دفاع', MF: 'وسط', FW: 'هجوم' };
    var lines = ['FW', 'MF', 'DF', 'GK'].map(function (role) {
      var ps = r.players.filter(function (p) { return p.role === role; });
      return ps.length ? '<div class="pitch-line">' + ps.map(function (p) {
        var t = tteam({ id: p.team });
        var lg = t.logo || (p.team ? 'https://images.fotmob.com/image_resources/logo/teamlogo/' + p.team + '.png' : '');
        return '<a class="pitch-p" href="player?id=' + p.id + '"><span class="pp-tok">' + (lg ? '<img src="' + esc(lg) + '" alt="" width="30" height="30" loading="lazy" onerror="this.remove()">' : '') + '<i class="pp-rt' + (+p.rating >= 9 ? ' top' : '') + '">' + esc(p.rating) + '</i></span><b>' + pname(p.id, p.name) + '</b><small>' + esc(t.ar || '') + '</small></a>';
      }).join('') + '</div>' : '';
    }).join('');
    return '<p class="muted" style="margin:0 0 10px">أفضل 11 لاعباً في الجولة ' + esc(last) + ' حسب التقييم · الخطة ' + esc(r.formation || '') + '</p><div class="pitch pro"><span class="pm pm-half"></span><span class="pm pm-circle"></span><span class="pm pm-spot"></span><span class="pm pm-box top"></span><span class="pm pm-box bot"></span><span class="pm pm-six top"></span><span class="pm pm-six bot"></span><span class="pm pm-arc top"></span><span class="pm pm-arc bot"></span>' + lines + '</div>';
  }
  function tifoCompetition(comp) {
    var main = $('compMain');
    main.innerHTML = note('جارٍ التحميل…');
    Promise.all([U.loadNames(), loadPlayers()]).then(function () {
      // بطولة بلا ترتيب عند تيفو: ترتيب محسوب من نتائج مبارياتها (/lgtable)
      var stand = get('/tstandings?comp=' + comp).catch(function () { return get('/lgtable?comp=' + comp).then(function (x) { if (!x || x.pending || !x.groups) throw { pending: true }; return x; }); });
      return Promise.all([stand, get('/players?comp=' + comp).catch(function () { return null; }), get('/comps').catch(function () { return { comps: [] }; }),
        get('/extra?comp=' + comp + '&kind=sim').catch(function () { return null; }), get('/extra?comp=' + comp + '&kind=team-of-round').catch(function () { return null; })]);
    }).then(function (r) {
      var d = r[0], pl = r[1], info = (r[2].comps || []).find(function (c) { return c.id === comp; }) || {}, sim = r[3], tor = r[4];
      var name = info.name || (TIFO_COMPS.find(function (c) { return c[0] === comp; }) || [0, ''])[1] || (d.comp && d.comp.name) || 'البطولة';
      document.title = name + ': النتائج والترتيب والهدافون ومباريات اليوم — AZ SPORT';
      var logo = 'https://images.fotmob.com/image_resources/logo/leaguelogo/' + comp + '.png';
      $('compTitle').innerHTML = img(logo, 48) + '<span>' + esc(name) + '</span>' + (d.season ? '<small class="muted">موسم ' + esc(d.season) + '</small>' : '') + (info.country ? '<small class="chip">' + esc(info.country) + '</small>' : '');
      if (d.built) { var tr = function (t) { if (t) t.name_ar = U.ar({ name: t.name }); }; // أسماء عربية من القاموس للبطولات المحسوبة
        d.groups.forEach(function (g) { g.rows.forEach(function (x) { tr(x.team); }); }); (d.fixtures || []).concat(d.results || []).forEach(function (f) { tr(f.home); tr(f.away); }); }
      var zones = {}, allRows = [];
      var tables = d.groups.map(function (g) {
        allRows = allRows.concat(g.rows);
        return (g.name ? '<h3 style="font-size:15px;margin:14px 0 8px">' + esc(g.name) + '</h3>' : '') +
          '<div class="tbl-wrap"><table><thead><tr><th>المركز</th><th style="text-align:right">الفريق</th><th>لعب</th><th>فاز</th><th>تعادل</th><th>خسر</th><th>له</th><th>عليه</th><th>الفارق</th><th>النقاط</th><th>آخر 5</th></tr></thead><tbody>' +
          g.rows.map(function (x) {
            if (x.zone) zones[x.zone.color] = x.zone.label;
            return '<tr><td><span class="pos" style="' + (x.zone ? 'border-color:' + esc(x.zone.color) : '') + '">' + x.rank + '</span></td><td class="t"><span style="display:flex;align-items:center;gap:8px">' + tlink(x.team, 22) + (x.live ? ' <span class="live" style="font-size:11px"><i></i></span>' : '') + '</span></td>' +
              '<td>' + x.p + '</td><td>' + x.w + '</td><td>' + x.d + '</td><td>' + x.l + '</td><td>' + x.gf + '</td><td>' + x.ga + '</td><td class="ltr">' + (x.gd > 0 ? '+' : '') + x.gd + '</td><td><b>' + x.pts + '</b></td><td><span style="display:inline-flex;gap:3px">' + formDots(x.form) + '</span></td></tr>';
          }).join('') + '</tbody></table></div>';
      }).join('');
      var ZAR = { 'Champions League': 'دوري أبطال أوروبا', 'Europa League': 'الدوري الأوروبي', 'Conference League': 'دوري المؤتمر', 'Relegation': 'الهبوط', 'AFC Champions League': 'دوري أبطال آسيا', 'Playoff': 'الملحق', 'Promotion': 'الصعود', 'Knockout': 'الأدوار الإقصائية' };
      var legend = Object.keys(zones).map(function (c) { var l = zones[c]; Object.keys(ZAR).forEach(function (k) { if (l.indexOf(k) >= 0) l = ZAR[k]; }); return '<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:12px;height:12px;border-radius:3px;background:' + esc(c) + ';display:inline-block"></i>' + esc(l) + '</span>'; }).join('');
      if (legend) tables += '<div class="muted" style="display:flex;gap:14px;flex-wrap:wrap;font-size:13px;margin-top:10px">' + legend + '</div>';
      function list(rows, unit) {
        return rows && rows.length ? rows.map(function (x, i) {
          var t = tteam(x.team);
          return (x.id ? '<a class="lrow" href="player?id=' + x.id + '">' : '<div class="lrow">') + '<b class="muted" style="width:28px">' + (i + 1) + '</b>' + (i < 10 && x.id ? '<span class="pp" data-pp="' + x.id + '"></span>' : '') + img(t.logo, 22) + '<span style="flex:1">' + pname(x.id, x.name) + ' <small class="muted">— ' + esc(t.ar) + '</small></span><b>' + esc(x.value) + '</b><small class="muted">' + unit + '</small>' + (x.id ? '</a>' : '</div>');
        }).join('') : note('لا تتوفر القائمة.');
      }
      var names = [], views = [];
      if (tables) { names.push('الترتيب'); views.push(box('الترتيب', tables)); }
      // (ز) أخبار هذا الدوري فقط
      names.push('الأخبار'); views.push(box('أخبار ' + esc(name), '<div id="compNews" class="grid g-auto">' + note('جارٍ التحميل…') + '</div>'));
      var teamIds = {}; allRows.forEach(function (x) { if (x.team) teamIds[x.team.id] = 1; });
      (d.bracket || []).forEach(function (st) { (st.ties || []).forEach(function (t) { if (t.home) teamIds[t.home.id] = 1; if (t.away) teamIds[t.away.id] = 1; }); });
      function compNews() {
        var el = $('compNews'); if (!el) return;
        Promise.all([azStories('comp:' + comp), azStories()]).then(function (rr) {
          if (rr[0].length) { el.innerHTML = rr[0].slice(0, 24).map(newsCard).join(''); return; }
          var all = rr[1];
          var hz = function (x) { return String(x || '').replace(/[أإآ]/g, 'ا'); }, nm = hz(name);
          var mine = all.filter(function (n) { return (n.card && hz(n.card.comp) === nm) || (n.card && n.card.comp && nm.indexOf(hz(n.card.comp)) >= 0) || (n.tags || []).some(function (t) { return t.kind === 'team' && teamIds[t.id] && n.card && n.card.comp === name; }); });
          if (!mine.length) mine = all.filter(function (n) { return !n.card && (n.tags || []).some(function (t) { return teamIds[t.id]; }); });
          el.innerHTML = mine.length ? mine.slice(0, 24).map(newsCard).join('') : note('لا أخبار لهذا الدوري بعد. تكتب غرفة أخبار AZ SPORT تقريراً بعد كل مباراة كبيرة ومعاينة قبلها.');
        }).catch(function () { el.innerHTML = note('تعذّر جلب الأخبار الآن.'); });
      }
      if (d.built) {
        var fxs = function (L, t) { return L && L.length ? box(t, L.map(function (f) { return fxRow(f, -1); }).join('')) : ''; };
        names.push('المباريات'); views.push(fxs(d.fixtures, 'المباريات القادمة') + fxs(d.results, 'آخر النتائج') || box('المباريات', note('لا توجد مباريات مسجلة بعد.')));
        if (views[0]) views[0] += note('الترتيب محسوب من نتائج المباريات المسجلة لدى AZ SPORT' + (d.complete ? '.' : '، ويكتمل تدريجياً مع إضافة مباريات بداية الموسم.'));
      } else { names.push('المباريات'); views.push('<div id="compFx">' + note('جارٍ التحميل…') + '</div>'); }
      if (tables && !d.built && d.src !== 'af') {
        names.push('إحصائيات متقدمة'); views.push(box('الأهداف المتوقعة (xG) والأداء الحقيقي', '<div id="compXg">' + note('جارٍ التحميل…') + '</div>'));
        names.push('مسار الترتيب'); views.push(box('مسار الفرق في الترتيب جولة بجولة', '<div id="compBump">' + note('جارٍ التحميل…') + '</div>'));
        names.push('أرقام وسلاسل'); views.push(box('أرقام قياسية وسلاسل قبل مباريات الجولة', '<div id="compFacts">' + note('جارٍ التحميل…') + '</div>'));
      }
      if (d.bracket && d.bracket.length) { names.push('الأدوار الإقصائية'); views.push(box('الأدوار الإقصائية', bracketView(d.bracket))); }
      if (pl && pl.lists.goals.length) { names.push('الهدافون'); views.push(box('الهدافون', list(pl.lists.goals, 'هدف'))); names.push('صنّاع الأهداف'); views.push(box('صنّاع الأهداف', list(pl.lists.assists, 'تمريرة'))); }
      if (sim && sim.teams) { names.push('فرص اللقب'); views.push(box('من سيفوز باللقب؟', simView(sim, allRows))); }
      if (tor && tor.rounds) { names.push('تشكيلة الجولة'); views.push(box('تشكيلة الجولة', torView(tor))); }
      if (!views.length) { main.innerHTML = box('البطولة', note('لا تتوفر بيانات لهذه البطولة الآن.')); return; }
      AZ.tabs($('compTabs'), names, function (i) { main.innerHTML = views[i] + credit(); lazyPhotos(main); if (names[i] === 'الأخبار') compNews(); if (names[i] === 'إحصائيات متقدمة') xgView(comp); if (names[i] === 'مسار الترتيب') bumpView(comp); if (names[i] === 'أرقام وسلاسل') factsView(comp); if (names[i] === 'المباريات') compFxView(comp); history.replaceState(null, '', location.pathname + location.search + (names[i] === 'الأخبار' ? '#news' : '')); });
      main.innerHTML = views[0] + credit(); lazyPhotos(main); if (names[0] === 'الأخبار') compNews();
      if (location.hash === '#news') { var nb = $('compTabs').querySelectorAll('.tab')[names.indexOf('الأخبار')]; if (nb) nb.click(); }
    }).catch(function (e) {
      main.innerHTML = box('الترتيب', note(e && e.pending ? 'نجهّز سجل هذه البطولة من نتائج مبارياتها، ويظهر الترتيب والمباريات هنا خلال ساعات قليلة.' : 'تعذّر جلب بيانات هذه البطولة الآن.'));
    });
  }

  /* ================= ملف الفريق ================= */
  function teamPage() {
    if (q('tid') && U.API) return tifoTeamPage(q('tid'), q('name'));
    var name = q('name');
    if (!U.API || !name) return false;
    U.loadNames().then(function () { return get('/team?name=' + encodeURIComponent(name)); }).then(function (t) {
      var arName = U.ar({ name: name });
      document.title = arName + ' — ملف الفريق — AZ SPORT';
      document.querySelector('nav[aria-label="مسار التنقل"] span:last-child').textContent = arName;
      document.querySelector('h1').textContent = arName;
      document.querySelector('h1 + .ltr').textContent = t.name || name;
      if (t.badge) $('tb').innerHTML = img(t.badge, 140);
      var cap = $('tb').nextElementSibling; if (cap && t.badge) cap.textContent = 'الشعار الرسمي';
      var chips = [];
      if (t.founded) chips.push('التأسيس: ' + t.founded);
      if (t.stadium) chips.push('الملعب: <span class="ltr">' + esc(t.stadium) + '</span>');
      if (t.capacity) chips.push('السعة: ' + Number(t.capacity).toLocaleString('en'));
      if (t.location) chips.push('المدينة: <span class="ltr">' + esc(t.location) + '</span>');
      document.querySelector('h1').parentNode.nextElementSibling.innerHTML = chips.map(function (c) { return '<span class="chip">' + c + '</span>'; }).join('');
      $('form').parentNode.style.display = 'none';
      var tabsEl = $('tabs'); if (tabsEl) tabsEl.style.display = 'none';
      $('ov').innerHTML = '<section class="box" style="text-align:center;padding:36px"><p class="muted" style="margin:0">مباريات الفريق وإحصائياته تُضاف في الخطوة القادمة.</p></section>';
      if (t.description) document.querySelector('h1').parentNode.insertAdjacentHTML('afterend', '<p class="muted" style="margin:0;max-width:70ch">' + esc(t.description.slice(0, 400)) + '…</p>');
    }).catch(function () {});
    return true;
  }

  var GROUP_AR = { players: 'اللاعبون (حسب الدقائق)', keepers: 'حراس المرمى', defenders: 'المدافعون', midfielders: 'لاعبو الوسط', attackers: 'المهاجمون', forwards: 'المهاجمون', coach: 'الجهاز الفني' };
  function money(v) { return v ? (v >= 1e6 ? (v / 1e6).toFixed(1) + ' مليون €' : Math.round(v / 1e3) + ' ألف €') : '—'; }
  // تبويب مباريات البطولة: آخر النتائج والقادمة بنفس قاعدة العرض (المضيف يمين، النتيجة بالنص، الضيف يسار)
  function compFxView(comp) {
    var el = $('compFx'); if (!el) return;
    get('/extra?comp=' + comp + '&kind=fixtures').then(function (d) {
      var all = (d.matches || []).map(function (m) { return { id: m.id, kickoff: m.kickoff_utc, home: m.home, away: m.away, score: m.status === 'finished' || m.status === 'live' ? m.score : null, round: m.round_ar, live: m.status === 'live' }; });
      var now = Date.now(), past = all.filter(function (m) { return m.score && m.score.home != null; }).sort(function (a, b) { return Date.parse(b.kickoff) - Date.parse(a.kickoff); }).slice(0, 12);
      var next = all.filter(function (m) { return !(m.score && m.score.home != null) && Date.parse(m.kickoff) > now - 3 * 36e5; }).sort(function (a, b) { return Date.parse(a.kickoff) - Date.parse(b.kickoff); }).slice(0, 12);
      var row = function (f) { return fxRow({ id: f.id, kickoff: f.kickoff, home: { id: f.home.id, name: f.home.name, name_ar: f.home.name_ar, logo: f.home.logo || (f.home.id ? 'https://images.fotmob.com/image_resources/logo/teamlogo/' + f.home.id + '.png' : '') }, away: { id: f.away.id, name: f.away.name, name_ar: f.away.name_ar, logo: f.away.logo || (f.away.id ? 'https://images.fotmob.com/image_resources/logo/teamlogo/' + f.away.id + '.png' : '') }, score: f.score }, -1); };
      el.innerHTML = box('المباريات القادمة', next.length ? next.map(row).join('') : note('لا مباريات مجدولة قريباً.')) + box('آخر النتائج', past.length ? past.map(row).join('') : note('—'));
    }).catch(function () { el.innerHTML = note('تعذّر جلب المباريات الآن.'); });
  }
  function fxRow(f, tid) {
    var me = f.home.id == tid, sc = f.score, has = sc && sc.home != null;
    var res = has && tid !== -1 ? (sc.home === sc.away ? 'D' : ((sc.home > sc.away) === me ? 'W' : 'L')) : null;
    var side = function (t, cls) { return '<span class="fx-t ' + cls + (t.id == tid ? ' me' : '') + '">' + (cls === 'h' ? '<span class="fx-n">' + tname(t) + '</span>' + img(t.logo, 20) : img(t.logo, 20) + '<span class="fx-n">' + tname(t) + '</span>') + '</span>'; };
    return '<a class="fxr" href="match?id=' + (/^af/.test(f.id) ? '' : 'tf') + f.id + '"><small class="muted fx-d">' + new Date(f.kickoff).toLocaleDateString('ar', { day: 'numeric', month: 'short' }) + '</small>' +
      side(f.home, 'h') + (has ? '<b class="score ltr fx-s">' + sc.away + ' - ' + sc.home + '</b>' : (Date.now() > Date.parse(f.kickoff) && Date.now() - Date.parse(f.kickoff) < 108e5 ? '<b class="st-live fx-s">مباشر</b>' : '<b class="st-ns fx-s">' + U.hm(f.kickoff) + '</b>')) + side(f.away, 'a') +
      (res ? '<span class="frm ' + res + '">' + { W: 'ف', D: 'ت', L: 'خ' }[res] + '</span>' : '<span></span>') + '</a>';
  }
  function tifoTeamPage(tid, nameEn) {
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/tteam?id=' + tid); }).then(function (t) {
      var ar = t.name_ar || t.name;
      document.title = ar + ': أخبار ' + ar + ' اليوم ونتائج المباريات والترتيب — AZ SPORT';
      document.querySelector('nav[aria-label="مسار التنقل"] span:last-child').textContent = ar;
      document.querySelector('h1').textContent = ar;
      document.querySelector('h1 + .ltr').textContent = t.name || '';
      $('tb').innerHTML = img(t.logo, 140);
      var cap = $('tb').nextElementSibling; if (cap) cap.textContent = 'الشعار الرسمي';
      var chips = [];
      if (t.coach) chips.push('المدرب: ' + lbl('coach', t.coach.name));
      if (t.venue && t.venue.name) chips.push('الملعب: ' + lbl('venue', t.venue.name));
      if (t.venue && t.venue.city) chips.push('المدينة: <span class="ltr">' + esc(t.venue.city) + '</span>');
      var size = 0, val = 0; (t.squad || []).forEach(function (g) { (g.players || []).forEach(function (p) { size++; val += p.value || 0; }); });
      if (size) chips.push('عدد اللاعبين: ' + size); if (val) chips.push('القيمة السوقية: ' + money(val));
      document.querySelector('h1').parentNode.nextElementSibling.innerHTML = chips.map(function (c) { return '<span class="chip">' + c + '</span>'; }).join('');
      var form = t.past.slice(0, 5).reverse().map(function (f) { var me = f.home.id == tid, sc = f.score; var r = sc.home === sc.away ? 'D' : ((sc.home > sc.away) === me ? 'W' : 'L'); var op = me ? f.away : f.home; return '<span class="frm ' + r + '" title="' + esc((op.name_ar || op.name || '') + ' ' + (me ? sc.home + '-' + sc.away : sc.away + '-' + sc.home)) + '">' + { W: 'ف', D: 'ت', L: 'خ' }[r] + '</span>'; }).join('');
      $('form').innerHTML = form || '<small class="muted">—</small>';
      var fav = $('favBtn');
      if (fav) {
        var paint = function () { var on = AZ.favs.has(t.id); fav.className = 'btn' + (on ? '' : ' ghost'); fav.innerHTML = AZ.icon('star', 16, on) + (on ? ' في فرقي' : ' أضف إلى فرقي'); };
        paint(); fav.style.display = '';
        fav.onclick = function () { AZ.favs.toggle({ id: t.id, name: t.name, ar: t.name_ar, logo: t.logo }); paint(); };
        // «الفريق الذي أشجّعه» (منفصل عن المفضلة، يظهر تحت اسم المستخدم)
        if (!$('clubBtn')) fav.insertAdjacentHTML('afterend', ' <button class="btn ghost" type="button" id="clubBtn"></button>');
        var cb = $('clubBtn'), cpaint = function () { var on = AZ.club && AZ.club.get() && +AZ.club.get().id === +t.id; cb.className = 'btn' + (on ? '' : ' ghost'); cb.innerHTML = (on ? '❤ أشجّع هذا الفريق' : '♡ أشجّع هذا الفريق'); };
        cpaint(); cb.onclick = function () { var on = AZ.club.get() && +AZ.club.get().id === +t.id; AZ.club.set(on ? null : { id: t.id, name: t.name, ar: t.name_ar }); if (!on && !AZ.favs.has(t.id)) AZ.favs.toggle({ id: t.id, name: t.name, ar: t.name_ar, logo: t.logo }); paint(); cpaint(); };
      }

      var next = t.next[0];
      var overview = (next ? box('المباراة القادمة', fxRow(next, tid)) : '') + box('آخر النتائج', t.past.length ? t.past.map(function (f) { return fxRow(f, tid); }).join('') : note('لا نتائج بعد.')) +
        (t.primary_comp ? '<a class="btn ghost" href="competition?tifo=' + t.primary_comp + '">جدول ترتيب الدوري ‹</a>' : '');
      var squad = (t.squad || []).map(function (g) {
        if (!g.players || !g.players.length) return '';
        return '<h3 style="font-size:15px;margin:14px 0 8px">' + (GROUP_AR[g.group] || esc(g.group)) + '</h3>' + g.players.map(function (p) {
          return '<a class="lrow" href="player?id=' + p.id + '&tid=' + encodeURIComponent(tid) + '"><b class="muted" style="width:28px">' + esc(p.number || '') + '</b><span style="flex:1">' + pname(p.id, p.name) + (p.injury ? ' <small class="tag" style="color:var(--bad)">مصاب</small>' : '') + '</span>' +
            '<small class="muted" style="width:60px">' + (p.age ? p.age + ' سنة' : '') + '</small><small class="muted ltr" style="width:40px">' + esc(p.country || '') + '</small>' +
            (p.minutes ? '<small class="muted">' + p.minutes + "'</small>" : '') + (p.goals ? '<span class="tag">' + AZ.icon('goal', 13) + ' ' + p.goals + '</span>' : '') + (p.assists ? '<span class="tag">' + AZ.icon('assist', 13) + ' ' + p.assists + '</span>' : '') +
            (p.rating ? '<span class="tag">★ ' + p.rating + '</span>' : '') + (p.value ? '<small class="muted" style="width:90px;text-align:left">' + money(p.value) + '</small>' : '') + '</a>';
        }).join('');
      }).join('') || note('لا تتوفر التشكيلة.');
      var fixtures = box('المباريات القادمة', t.next.length ? t.next.map(function (f) { return fxRow(f, tid); }).join('') : note('لا مباريات مجدولة.')) + box('النتائج', t.past.map(function (f) { return fxRow(f, tid); }).join('') || note('—'));
      function trRow(x, dir) {
        var other = dir === 'in' ? x.from : x.to;
        return '<div class="lrow"><span style="flex:1"><a href="player?id=' + x.player.id + '">' + pname(x.player.id, x.player.name) + '</a> <small class="muted">' + (dir === 'in' ? 'من' : 'إلى') + ' ' + (other ? tname(other) : '—') + '</small></span><small class="muted">' + esc((x.date || '').slice(0, 10)) + '</small></div>';
      }
      var transfers = t.transfers ? box('القادمون', t.transfers.in.map(function (x) { return trRow(x, 'in'); }).join('') || note('—')) + box('المغادرون', t.transfers.out.map(function (x) { return trRow(x, 'out'); }).join('') || note('—')) : note('لا بيانات انتقالات.');
      if (t.partial) squad = note('قائمة اللاعبين الذين شاركوا في الدوري هذا الموسم.') + squad;
      var views = [overview, box('التشكيلة', squad), fixtures, transfers, '<div id="teamNews" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px"></div>'];
      var ov = $('ov'), other = $('other'); if (other) other.remove();
      ov.className = ''; ov.style.cssText = 'display:flex;flex-direction:column;gap:16px';
      var tabsEl = $('tabs'), fresh = tabsEl.cloneNode(false); tabsEl.parentNode.replaceChild(fresh, tabsEl);
      AZ.tabs(fresh, ['نظرة عامة', 'التشكيلة', 'المباريات', 'الانتقالات', 'الأخبار'], function (i) { ov.innerHTML = views[i] + credit(); if (i === 4) news('teamNews', 20, tid); });
      ov.innerHTML = views[0] + credit();
    }).catch(function () {
      if (nameEn) { history.replaceState(null, '', 'team?name=' + encodeURIComponent(nameEn)); teamPage(); }
    });
    return true;
  }

  /* أنواع الغياب من المزوّد بالإنجليزية → عربي */
  var SIDE_PART = [['achilles', 'وتر أكيليس'], ['hamstring', 'العضلة الخلفية'], ['groin', 'أعلى الفخذ'], ['adductor', 'العضلة المقرّبة'], ['ankle', 'الكاحل'], ['foot', 'القدم'], ['knee', 'الركبة'], ['thigh', 'الفخذ'], ['calf', 'ربلة الساق'], ['leg', 'الساق'], ['muscle', 'العضلات'], ['back', 'الظهر'], ['hip', 'الورك'], ['shoulder', 'الكتف'], ['head', 'الرأس'], ['toe', 'إصبع القدم'], ['hand', 'اليد'], ['wrist', 'الرسغ'], ['rib', 'الضلوع'], ['face', 'الوجه'], ['nose', 'الأنف']];
  function sideAr(t) {
    t = String(t || '').trim(); if (!t) return 'غياب'; if (!/[A-Za-z]/.test(t)) return t;
    var l = t.toLowerCase();
    if (/suspen|red card|yellow card/.test(l)) return 'إيقاف';
    if (/covid|corona/.test(l)) return 'كورونا';
    if (/illness|virus|flu|sick/.test(l)) return 'مرض';
    if (/personal|family/.test(l)) return 'أسباب شخصية';
    if (/national/.test(l)) return 'مع المنتخب';
    if (/concussion/.test(l)) return 'ارتجاج';
    var parts = SIDE_PART.filter(function (x) { return new RegExp('\\b' + x[0]).test(l); }).map(function (x) { return x[1]; });
    var kind = /strain/.test(l) ? 'شد' : /fractur|broken/.test(l) ? 'كسر' : /surgery/.test(l) ? 'جراحة' : /ligament|acl/.test(l) ? 'إصابة أربطة' : /bruise|knock/.test(l) ? 'كدمة' : 'إصابة';
    return parts.length ? kind + ' في ' + parts.slice(0, 2).join(' و') : kind;
  }
  /* ================= الأخبار (تيفو) ================= */
  var KIND = { transfer: 'انتقالات', injury: 'إصابات', official: 'رسمي', statement: 'تصريحات', match: 'مباريات', other: 'أخبار' };
  var CREDIT = '<a href="https://tifo.elyoxe.com" target="_blank" rel="noopener">تيفو</a>';
  function ago(iso) {
    if (window.AZTime) return AZTime.html(iso);
    var m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
    function n(k, one, two, few, many) { return k === 1 ? one : k === 2 ? two : k <= 10 ? k + ' ' + few : k + ' ' + many; }
    return m < 60 ? 'قبل ' + n(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة') : m < 1440 ? 'قبل ' + n(Math.round(m / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة') : 'قبل ' + n(Math.round(m / 1440), 'يوم', 'يومين', 'أيام', 'يوماً');
  }
  function remember(list) { try { sessionStorage.setItem('az-news', JSON.stringify(list.slice(0, 60))); } catch (e) {} }
  function recall() { try { return JSON.parse(sessionStorage.getItem('az-news') || '[]'); } catch (e) { return []; } }
  var CREDIT_ON = true;
  function nhref(n) { return n.az ? 'news?az=' + encodeURIComponent(n.az) : 'news?id=' + encodeURIComponent(n.id); }
  function azBadge(n) { return n.az ? '<span style="display:inline-flex;gap:6px;flex-wrap:wrap"><span class="tag excl">AZ SPORT</span>' + (n.category ? '<span class="tag">' + esc(n.category) + '</span>' : '') + '</span>' : ''; }
  // صورة الخبر الخاصة بـ AZ SPORT: بطاقة عنابية فيها شعارا الفريقين والنتيجة
  function newsCardArt(c, big) {
    if (!c) return '';
    if (c.kind === 'press' || c.kind === 'story') {
      var tl = c.team && c.team.id ? 'https://images.fotmob.com/image_resources/logo/teamlogo/' + c.team.id + '.png' : '';
      return '<div class="az-art newsart scene' + (big ? ' big' : '') + '" data-scene="' + (c.team && c.team.id || '') + '"><span class="az-comp">' + esc(c.label || '') + '</span>' +
        '<div class="az-news">' + (c.player && c.player.id ? '<span class="pp xl" data-pp="' + c.player.id + '"></span>' : '') + (tl ? img(tl, big ? 96 : 64) : '') + '</div>' +
        '<b class="az-who">' + esc((c.player && c.player.name) || (c.team && c.team.name) || '') + '</b>' + (c.source ? '<small class="az-src">' + esc(c.source) + '</small>' : '') +
        '<img class="az-mark" src="assets/img/logo-128.jpg" alt=""></div>';
    }
    if (c.kind === 'digest') return '<div class="az-art digest scene' + (big ? ' big' : '') + '" data-scene="' + (c.lead || '') + '"><span class="az-comp">' + esc(c.comp || '') + '</span><b class="az-dig">' + esc(c.label || 'ملخص الأسبوع') + '</b><img class="az-mark" src="assets/img/logo-128.jpg" alt=""></div>';
    var lg = function (t) { return t.logo || (t.id ? 'https://images.fotmob.com/image_resources/logo/teamlogo/' + t.id + '.png' : ''); };
    var mid = c.score ? '<b class="ltr sc">' + c.score.away + ' - ' + c.score.home + '</b>' : '<b class="sc">' + new Date(c.kickoff).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) + '</b>';
    return '<div class="az-art scene' + (big ? ' big' : '') + '" data-scene="' + (c.home && c.home.id || '') + '"><span class="az-comp">' + esc(c.comp || '') + (c.kind === 'preview' ? ' · معاينة' : c.kind === 'report' ? ' · تقرير' : '') + '</span>' +
      '<div class="az-row"><span class="az-t">' + img(lg(c.home), big ? 84 : 54) + '<b>' + esc(c.home.name) + '</b></span>' + mid + '<span class="az-t">' + img(lg(c.away), big ? 84 : 54) + '<b>' + esc(c.away.name) + '</b></span></div>' +
      '<img class="az-mark" src="assets/img/logo-128.jpg" alt=""></div>';
  }
  function azStories(tag) {
    return get('/articles' + (tag ? '?tag=' + encodeURIComponent(tag) : '')).then(function (d) {
      return (d.articles || []).map(function (a) { return { id: 'az-' + a.id, az: a.id, kind: 'az', title: a.title, image: a.image, card: a.card, tags: a.tags || [], at: a.at, source: { name: 'AZ SPORT', url: 'news?az=' + a.id }, category: a.category }; });
    }).catch(function () { return []; });
  }
  // (تصميم 5) كروت أخبار موحّدة: وسائط بنسبة ثابتة، ثم التصنيف والتوقيت، ثم العنوان (3 أسطر كحد أقصى)، ثم المصدر
  function nTag(n) { return n.az ? (n.category ? esc(n.category) : 'AZ SPORT') : (KIND[n.kind] || 'أخبار'); }
  function nThumb(n) {
    if (n.image) return '<img src="' + esc(n.image) + '" alt="" loading="lazy">';
    var c = n.card || {}, lg = function (t) { return t && (t.logo || (t.id ? 'https://images.fotmob.com/image_resources/logo/teamlogo/' + t.id + '.png' : '')); };
    var a = c.home ? lg(c.home) : c.team ? lg(c.team) : '', b = c.away ? lg(c.away) : '';
    return '<span class="n-ph">' + (a ? img(a, 34) : '') + (b ? img(b, 34) : '') + (!a && !b ? '<img src="assets/img/logo-128.jpg" alt="" width="34" height="38">' : '') + '</span>';
  }
  // كروت الأخبار بلا صورة: صورة ملعب أول فريق مذكور (ويكيميديا كومنز)
  function sceneTid(n) {
    if (n.image || n.card) return '';
    var ids = (n.tags || []).map(function (x) { return typeof x === 'string' ? (/^team:(\d+)$/.exec(x) || [])[1] : x && x.kind === 'team' ? x.id : null; }).filter(Boolean);
    return ids[0] || '';
  }
  function hydrateScenes(root) {
    (root || document).querySelectorAll('[data-scene]').forEach(function (el) {
      var tid = el.getAttribute('data-scene'); el.removeAttribute('data-scene');
      get('/scene?id=' + tid).then(function (d) { if (d && d.image) el.innerHTML = '<img src="' + esc(d.image) + '" alt="' + esc(d.stadium || '') + '" loading="lazy" title="صورة: ويكيميديا كومنز">'; }).catch(function () {});
    });
  }
  window.AZScenes = hydrateScenes;
  if (window.MutationObserver) { var scT = 0; new MutationObserver(function () { clearTimeout(scT); scT = setTimeout(hydrateScenes, 60); }).observe(document.documentElement, { childList: true, subtree: true }); }
  function newsCard(n) {
    return '<a class="card ncard" href="' + nhref(n) + '"><span class="n-media"' + (sceneTid(n) ? ' data-scene="' + sceneTid(n) + '"' : '') + '>' + (n.image ? '<img src="' + esc(n.image) + '" alt="" loading="lazy">' : n.card ? newsCardArt(n.card) : nThumb(n)) + '</span>' +
      '<span class="n-meta"><span class="tag' + (n.az ? ' excl' : '') + '">' + nTag(n) + '</span><small class="muted">' + ago(n.at) + '</small></span>' +
      '<b class="n-title">' + esc(n.title) + '</b><small class="muted n-src">' + esc(n.source.name) + '</small></a>';
  }
  function newsHero(list) {
    var lead = list[0], rest = list.slice(1, 5), more = list.slice(5);
    return '<div class="news-hero"><a class="lead" href="' + nhref(lead) + '"' + (lead.image ? ' style="background-image:linear-gradient(180deg,transparent 30%,rgba(0,0,0,.85)),url(\'' + esc(lead.image) + '\')"' : '') + '>' +
      (!lead.image && lead.card ? newsCardArt(lead.card, true) : '') + '<span class="tag" style="align-self:flex-start;background:var(--gold);color:#0B0E12;border:0">' + (lead.az ? 'حصري AZ SPORT' : KIND[lead.kind] || 'أخبار') + '</span><b>' + esc(lead.title) + '</b><small>' + esc(lead.source.name) + ' · ' + ago(lead.at) + '</small></a>' +
      '<div class="side">' + rest.map(function (n) {
        return '<a class="card nside" href="' + nhref(n) + '"><span class="n-thumb">' + nThumb(n) + '</span><span class="n-body"><span class="n-meta"><span class="tag' + (n.az ? ' excl' : '') + '">' + nTag(n) + '</span><small class="muted">' + ago(n.at) + '</small></span><b class="n-title">' + esc(n.title) + '</b></span></a>';
      }).join('') + '</div></div>' +
      (more.length ? '<div class="grid ngrid" style="margin-top:12px">' + more.map(newsCard).join('') + '</div>' : '');
  }
  function news(boxId, limit, team, mode) {
    var box_ = $(boxId); if (!box_) return;
    if (!U.API) { box_.innerHTML = note('تظهر الأخبار بعد ربط الخزنة.'); return; }
    // بمجرد وجود أخبار AZ SPORT نعرضها وحدها (محتوانا فقط)؛ قبلها تظهر العناوين الخارجية مؤقتاً
    Promise.all([azStories(team ? 'team:' + team : ''), team ? azStories() : null, get('/news' + (team ? '?team=' + team : '')).catch(function () { return { stories: [] }; })]).then(function (r) {
      var az = r[0], d = r[2];
      var ownMode = team ? (r[1] || []).length > 0 : r[0].length > 0;
      var list = (ownMode ? az : d.stories).slice(0, limit || 40);
      CREDIT_ON = !ownMode;
      remember(d.stories.concat(recall()));
      if (!list.length) { box_.innerHTML = note(ownMode ? 'لا أخبار لهذا النادي بعد.' : 'لا أخبار الآن.'); return; }
      if (mode === 'hero') { box_.innerHTML = newsHero(list) + (CREDIT_ON ? '<small class="muted" style="display:block;margin-top:8px">العناوين عبر ' + CREDIT + '</small>' : ''); return; }
      if (box_.className.indexOf('grid') < 0) { box_.className = 'grid'; box_.style.cssText = 'grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px'; }
      box_.innerHTML = list.map(newsCard).join('') + (CREDIT_ON ? '<small class="muted" style="grid-column:1/-1">العناوين عبر ' + CREDIT + '</small>' : '');
    }).catch(function () { box_.innerHTML = note('تعذّر جلب الأخبار الآن.'); });
  }

  // (م) أخبار مرتبطة بأي كيان (لاعب/فريق/منتخب/بطولة) — تظهر فقط إن وُجدت
  function tagNews(wrapId, tag, title, limit) {
    var w = $(wrapId); if (!w || !U.API) return;
    azStories(tag).then(function (L) {
      if (!L.length) return;
      w.innerHTML = box(esc(title), '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">' + L.slice(0, limit || 6).map(newsCard).join('') + '</div>');
    }).catch(function () {});
  }
  // روابط الكيانات داخل الخبر
  function tagChips(tags) {
    var cn = function (id) { return (TIFO_COMPS.find(function (c) { return c[0] === +id; }) || [0, ''])[1]; };
    var seen = {};
    return (tags || []).map(function (t) {
      var k = t.kind + t.id; if (seen[k]) return ''; seen[k] = 1;
      var name = t.name || (t.kind === 'comp' ? cn(t.id) : ''); if (!name) return '';
      var href = t.kind === 'player' ? 'player?id=' + t.id : t.kind === 'comp' ? 'competition?tifo=' + t.id + '#news' : 'team?tid=' + t.id;
      var ic = t.kind === 'player' ? AZ.icon('player', 14) : t.kind === 'comp' ? AZ.icon('cup', 14) : t.kind === 'national' ? AZ.icon('star', 14) : img('https://images.fotmob.com/image_resources/logo/teamlogo/' + t.id + '.png', 16);
      return '<a class="chip" href="' + href + '" style="gap:6px">' + ic + esc(name) + '</a>';
    }).join('');
  }

  // (21) الأخبار حسب البطولة أو فرقي المفضلة
  function newsFiltered() {
    var bar = $('newsFilter'), all = $('newsAll');
    var head = $('newsHead'); if (head) head.querySelector('p').textContent = 'تقارير ومعاينات وملخصات من غرفة أخبار AZ SPORT، مكتوبة من بيانات المباريات الرسمية.';
    azStories().then(function (list) {
      if (!list.length) return news('newsAll', 40);
      var comps = {}; list.forEach(function (n) { var k = n.category || (n.card && n.card.comp); if (k) comps[k] = (comps[k] || 0) + 1; if (n.card && n.card.comp) comps[n.card.comp] = (comps[n.card.comp] || 0) + 1; });
      var names = Object.keys(comps).sort(function (a, b) { return comps[b] - comps[a]; });
      var favIds = ((AZ.favs && AZ.favs.all && AZ.favs.all()) || []).map(function (t) { return String(t.id); });
      if (bar) bar.innerHTML = '<button class="pill on" data-c="">الكل</button>' + (favIds.length ? '<button class="pill" data-c="*fav">★ فرقي</button>' : '') +
        names.map(function (c) { return '<button class="pill" data-c="' + esc(c) + '">' + esc(c) + ' <small class="muted">' + comps[c] + '</small></button>'; }).join('');
      function show(c) {
        var L = !c ? list : c === '*fav' ? list.filter(function (n) { return (n.tags || []).some(function (t) { return favIds.indexOf(String(t.id)) >= 0; }); }) : list.filter(function (n) { return (n.card && n.card.comp === c) || n.category === c; });
        all.innerHTML = L.length ? L.map(newsCard).join('') : note('لا أخبار في هذا التصنيف بعد.');
      }
      if (bar) bar.onclick = function (e) { var b = e.target.closest('[data-c]'); if (!b) return; bar.querySelectorAll('.pill').forEach(function (x) { x.classList.toggle('on', x === b); }); show(b.dataset.c); };
      var pre = q('c'); show(pre || ''); if (pre && bar) bar.querySelectorAll('.pill').forEach(function (x) { x.classList.toggle('on', x.dataset.c === pre); });
    });
  }

  // صفحة الخبر داخل الموقع: العنوان والصورة والمصدر والأندية واللاعبون المذكورون وأخبار ذات صلة
  // (28) بيانات منظمة لمحركات البحث
  function jsonLd(obj) { var el = document.getElementById('ld'); if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ld'; document.head.appendChild(el); } el.textContent = JSON.stringify(obj); }
  function canon(url) { var c = document.querySelector('link[rel="canonical"]'); if (c) c.href = url; }
  function azArticle(id, main) {
    get('/article?id=' + encodeURIComponent(id)).then(function (a) {
      document.title = a.title + ' — AZ SPORT';
      canon('https://azsport.net/news?az=' + encodeURIComponent(a.id));
      jsonLd({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.title, description: a.summary || '', datePublished: a.at, dateModified: a.updated || a.at, inLanguage: 'ar',
        image: a.image ? [a.image] : ['https://azsport.net/assets/img/og.jpg'], author: { '@type': 'Organization', name: 'AZ SPORT', url: 'https://azsport.net' },
        publisher: { '@type': 'Organization', name: 'AZ SPORT', logo: { '@type': 'ImageObject', url: 'https://azsport.net/assets/img/icon-512.png' } }, mainEntityOfPage: 'https://azsport.net/news?az=' + encodeURIComponent(a.id) });
      var m = document.querySelector('meta[name="description"]'); if (m) m.content = a.summary || a.title;
      var body = a.body.split(/\n{2,}/).map(function (p) { p = p.trim(); if (/^##\s*/.test(p)) { var parts = p.split('\n'); return '<h3 class="art-h">' + esc(parts[0].replace(/^##\s*/, '')) + '</h3>' + (parts.length > 1 ? '<p>' + esc(parts.slice(1).join('\n')).replace(/\n/g, '<br>') + '</p>' : ''); } return /^حرّره صحفيو/.test(p) ? '<p class="sign">' + esc(p) + '</p>' : '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
      main.innerHTML = '<nav class="muted" style="font-size:14px;display:flex;gap:8px"><a href="index.html">الرئيسية</a><span>/</span><a href="news.html">الأخبار</a></nav>' +
        '<span style="display:flex;gap:8px;align-items:center">' + (a.via ? '' : '<span class="tag excl">حصري AZ SPORT</span>') + '<span class="tag">' + esc(a.category) + '</span><small class="muted">' + new Date(a.at).toLocaleString('ar', { dateStyle: 'long', timeStyle: 'short' }) + '</small></span>' +
        '<h1>' + esc(a.title) + '</h1>' + (a.summary ? '<p class="lede">' + esc(a.summary) + '</p>' : '') +
        (!a.image && a.card ? newsCardArt(a.card, true) + (a.card.match ? '<a class="btn ghost" href="match?id=tf' + a.card.match + '" style="align-self:flex-start">مركز المباراة: الأرقام والتشكيلة والأحداث ‹</a>' : '') : '') +
        (a.image ? '<figure style="margin:0"><img class="cover" src="' + esc(a.image) + '" alt="">' + (a.imageCredit ? '<figcaption class="muted" style="font-size:12px;margin-top:6px">الصورة: ' + esc(a.imageCredit) + '</figcaption>' : '') + '</figure>' : '') +
        '<div class="article-body">' + body + '</div>' + ((a.tags || []).length ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><small class="muted" style="width:100%">مرتبط بـ:</small>' + tagChips(a.tags) + '</div>' : '') + AZ.shareBar(a.title, location.href) +
        (a.sources && a.sources.length ? '<div class="muted" style="font-size:13px">المصادر: ' + a.sources.map(function (x) { return /^https?:/.test(x) ? '<a href="' + esc(x) + '" target="_blank" rel="noopener">' + esc(x.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) + '</a>' : esc(x); }).join('، ') + '</div>' : '') +
        (a.deskInfo ? '<p class="ed-line"><span>' + (a.deskInfo.person ? 'المحرر المسؤول' : 'القسم المسؤول') + ':</span> <a href="desk.html?d=' + esc(a.deskInfo.id) + '">' + esc(a.deskInfo.name) + '</a>' + (a.deskInfo.person ? ' — <small>' + esc(a.deskInfo.desk) + ' · AZ SPORT</small>' : '') + '</p>' :
        '<p class="byline">' + esc(a.author || 'فريق تحرير AZ SPORT') + (a.auto ? ' · أُعدّ اعتماداً على البيانات الرسمية للمباراة' : '') + ' — جميع الحقوق محفوظة لـ AZ SPORT</p>') +
        '<div id="moreNews"></div>';
      news('moreNews', 6);
    }).catch(function () { main.innerHTML = note('هذا الخبر غير متاح.') + '<a class="btn" href="news.html">كل الأخبار</a>'; });
  }
  function article() {
    var id = q('id'), main = $('newsAll');
    if (q('az')) {
      $('newsHead').style.display = 'none'; var bc0 = document.querySelector('main > nav'); if (bc0) bc0.style.display = 'none';
      main.className = 'article'; main.removeAttribute('style'); main.innerHTML = note('جارٍ التحميل…');
      return azArticle(q('az'), main);
    }
    if (!id) return newsFiltered();
    $('newsHead').style.display = 'none';
    var bc = document.querySelector('main > nav'); if (bc) bc.style.display = 'none';
    main.className = 'article'; main.removeAttribute('style');
    main.innerHTML = note('جارٍ التحميل…');
    function show(n, all) {
      document.title = n.title + ' — AZ SPORT';
      var tags = (n.tags || []).map(function (t) {
        var en = t.kind === 'team' && U.tifoTeam(t.id) ? '&name=' + encodeURIComponent(U.tifoTeam(t.id).name) : '';
        var href = t.kind === 'team' ? 'team?tid=' + t.id + en : t.kind === 'player' ? 'player?id=' + t.id : '#';
        return '<a class="chip" href="' + href + '">' + (t.kind === 'player' ? AZ.icon('player', 14) : AZ.icon('club', 14)) + ' ' + esc(t.name) + '</a>';
      }).join('');
      var ids = (n.tags || []).map(function (t) { return t.id; });
      var related = all.filter(function (x) { return x.id !== n.id && (x.tags || []).some(function (t) { return ids.indexOf(t.id) >= 0; }); }).slice(0, 4);
      var others = all.filter(function (x) { return x.id !== n.id && related.indexOf(x) < 0; }).slice(0, 6);
      main.innerHTML = '<nav class="muted" style="font-size:14px;display:flex;gap:8px"><a href="index.html">الرئيسية</a><span>/</span><a href="news.html">الأخبار</a></nav>' +
        '<span style="display:flex;gap:8px;align-items:center"><span class="tag">' + (KIND[n.kind] || 'أخبار') + '</span><small class="muted">' + ago(n.at) + '</small></span>' +
        '<h1>' + esc(n.title) + '</h1>' + (n.image ? '<img class="cover" src="' + esc(n.image) + '" alt="">' : '') +
        (tags ? '<div style="display:flex;gap:8px;flex-wrap:wrap">' + tags + '</div>' : '') +
        '<div class="box" style="display:flex;flex-direction:column;gap:12px"><span>نُشر هذا الخبر في <b>' + esc(n.source.name) + '</b>. تفاصيله الكاملة متاحة عند ناشره.</span>' +
        '<a class="btn" href="' + esc(n.source.url) + '" target="_blank" rel="noopener" style="align-self:flex-start">اقرأ التفاصيل في ' + esc(n.source.name) + ' ↗</a></div>' +
        (related.length ? box('أخبار ذات صلة', '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px">' + related.map(newsCard).join('') + '</div>') : '') +
        box('المزيد من الأخبار', '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px">' + others.map(newsCard).join('') + '</div>') +
        '<small class="muted">العناوين عبر ' + CREDIT + '</small>';
    }
    var cached_ = recall(), hit = cached_.find(function (x) { return x.id === id; });
    U.loadNames().then(function () { return get('/news'); }).then(function (d) {
      var all = d.stories.concat(cached_.filter(function (x) { return !d.stories.some(function (y) { return y.id === x.id; }); }));
      remember(all);
      var n = all.find(function (x) { return x.id === id; }) || hit;
      if (n) show(n, all); else main.innerHTML = note('هذا الخبر لم يعد ضمن آخر الأخبار.') + '<a class="btn" href="news.html">كل الأخبار</a>';
    }).catch(function () { if (hit) show(hit, cached_); else main.innerHTML = note('تعذّر جلب الخبر الآن.'); });
  }

  /* ================= اللاعبون (تيفو) ================= */
  var TIFO_COMPS = [[47, 'الدوري الإنجليزي'], [87, 'الدوري الإسباني'], [55, 'الدوري الإيطالي'], [54, 'الدوري الألماني'], [53, 'الدوري الفرنسي'],
    [42, 'دوري أبطال أوروبا'], [536, 'دوري روشن السعودي'], [519, 'الدوري المصري'], [538, 'الدوري الإماراتي'], [535, 'الدوري القطري'],
    [530, 'الدوري المغربي'], [544, 'الدوري التونسي'], [516, 'الدوري الجزائري'], [524, 'دوري نجوم العراق'], [529, 'الدوري الكويتي'], [268, 'الدوري البرازيلي'], [112, 'الدوري الأرجنتيني'], [130, 'الدوري الأمريكي'], [45, 'كأس ليبرتادوريس'], [526, 'دوري أبطال أفريقيا'], [525, 'دوري أبطال آسيا للنخبة']];
  var POS = { CDM: 'وسط دفاعي', CAM: 'وسط هجومي', GK: 'حارس مرمى', CB: 'قلب دفاع', LB: 'ظهير أيسر', RB: 'ظهير أيمن', LWB: 'ظهير جناح أيسر', RWB: 'ظهير جناح أيمن', DM: 'وسط دفاعي', CM: 'وسط', AM: 'وسط هجومي', LM: 'وسط أيسر', RM: 'وسط أيمن', LW: 'جناح أيسر', RW: 'جناح أيمن', ST: 'مهاجم', CF: 'مهاجم', DF: 'مدافع', MF: 'لاعب وسط', FW: 'مهاجم' };
  // قاموس أسماء اللاعبين العربية (برقم اللاعب عند تيفو)، والإنجليزي يبقى للمطابقة
  var PNAMES = null;
  var PNP = null;
  function loadPlayers() {
    if (PNAMES) return Promise.resolve();
    // قاموسنا اليدوي أولاً، ثم أسماء ويكي داتا العربية لتكميل الباقي
    return PNP || (PNP = Promise.all([fetch('assets/data/players-ar.json?v=202701020025').then(function (r) { return r.json(); }).catch(function () { return {}; }),
      U.API ? fetch(U.API + '/pnames').then(function (r) { return r.json(); }).catch(function () { return {}; }) : {}]).then(function (x) {
      var m = {}; Object.keys(x[1] || {}).forEach(function (k) { m[k] = x[1][k]; }); Object.keys(x[0] || {}).forEach(function (k) { m[k] = x[0][k]; }); PNAMES = m;
    }));
  }
  function pname(id, en) { var a = PNAMES && PNAMES[id]; return a ? esc(a) : '<span class="ltr">' + esc(en) + '</span>'; }
  function tteam(t) {
    var k = U.tifoTeam(t.id) || {};
    return { name: t.name || k.name, ar: t.name_ar || k.name_ar || U.ar({ name: t.name || k.name || '' }), logo: t.logo || k.logo };
  }
  function playersPage() {
    var comp = +(q('comp') || 47), main = $('plMain');
    $('compPick').innerHTML = TIFO_COMPS.map(function (c) { return '<a class="pill' + (c[0] === comp ? ' on' : '') + '" href="players.html?comp=' + c[0] + '">' + c[1] + '</a>'; }).join('');
    if (!U.API) { main.innerHTML = note('تظهر البيانات بعد ربط الخزنة.'); return; }
    main.innerHTML = note('جارٍ التحميل…');
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/players?comp=' + comp); }).then(function (d) {
      var title = (TIFO_COMPS.find(function (c) { return c[0] === comp; }) || [0, ''])[1];
      document.title = 'اللاعبون — ' + title + ' — AZ SPORT';
      function list(rows, unit) {
        return rows.length ? rows.map(function (r, i) {
          var t = tteam(r.team);
          return '<a class="lrow" href="player?id=' + r.id + '"><b class="muted" style="width:28px">' + (i + 1) + '</b>' + (i < 10 ? '<span class="pp" data-pp="' + r.id + '"></span>' : '') + img(t.logo, 24) +
            '<span style="flex:1">' + pname(r.id, r.name) + ' <small class="muted">— ' + esc(t.ar) + '</small></span><b>' + esc(r.value) + '</b><small class="muted">' + unit + '</small></a>';
        }).join('') : note('لا تتوفر هذه القائمة لهذه البطولة.');
      }
      var views = [box('الهدافون', list(d.lists.goals, 'هدف')), box('صنّاع الأهداف', list(d.lists.assists, 'تمريرة')),
        box('الأهداف + الصناعة', list(d.lists.goals_assists, '')), box('الأعلى تقييماً', list(d.rated, ''))];
      var tabsEl = $('plTabs'), fresh = tabsEl.cloneNode(false); tabsEl.parentNode.replaceChild(fresh, tabsEl);
      AZ.tabs(fresh, ['الهدافون', 'صنّاع الأهداف', 'أهداف + صناعة', 'الأعلى تقييماً'], function (i) { main.innerHTML = views[i] + credit(); lazyPhotos(main); });
      main.innerHTML = views[0] + credit(); lazyPhotos(main);
    }).catch(function () { main.innerHTML = box('اللاعبون', note('تعذّر جلب بيانات اللاعبين الآن.')); });
  }
  function credit() { return '<small class="muted">بيانات اللاعبين عبر ' + CREDIT + '</small>'; }

  var NAT = { Egypt: 'مصر', Morocco: 'المغرب', Algeria: 'الجزائر', Tunisia: 'تونس', 'Saudi Arabia': 'السعودية', Qatar: 'قطر', 'United Arab Emirates': 'الإمارات', Kuwait: 'الكويت', Bahrain: 'البحرين',
    Oman: 'عُمان', Iraq: 'العراق', Jordan: 'الأردن', Syria: 'سوريا', Lebanon: 'لبنان', Palestine: 'فلسطين', Libya: 'ليبيا', Sudan: 'السودان', Yemen: 'اليمن', Mauritania: 'موريتانيا',
    England: 'إنجلترا', Scotland: 'اسكتلندا', Wales: 'ويلز', 'Northern Ireland': 'أيرلندا الشمالية', Ireland: 'أيرلندا', Spain: 'إسبانيا', France: 'فرنسا', Germany: 'ألمانيا', Italy: 'إيطاليا',
    Portugal: 'البرتغال', Netherlands: 'هولندا', Belgium: 'بلجيكا', Croatia: 'كرواتيا', Serbia: 'صربيا', Norway: 'النرويج', Sweden: 'السويد', Denmark: 'الدنمارك', Switzerland: 'سويسرا',
    Austria: 'النمسا', Poland: 'بولندا', 'Czech Republic': 'التشيك', Czechia: 'التشيك', Turkey: 'تركيا', Türkiye: 'تركيا', Greece: 'اليونان', Ukraine: 'أوكرانيا', Russia: 'روسيا', Georgia: 'جورجيا',
    Brazil: 'البرازيل', Argentina: 'الأرجنتين', Uruguay: 'الأوروغواي', Colombia: 'كولومبيا', Chile: 'تشيلي', Ecuador: 'الإكوادور', Paraguay: 'باراغواي', Peru: 'البيرو', Mexico: 'المكسيك',
    'United States': 'الولايات المتحدة', USA: 'الولايات المتحدة', Canada: 'كندا', Japan: 'اليابان', 'South Korea': 'كوريا الجنوبية', Iran: 'إيران', Australia: 'أستراليا', China: 'الصين',
    Senegal: 'السنغال', Nigeria: 'نيجيريا', Ghana: 'غانا', Cameroon: 'الكاميرون', 'Ivory Coast': 'كوت ديفوار', "Côte d'Ivoire": 'كوت ديفوار', Mali: 'مالي', 'Burkina Faso': 'بوركينا فاسو',
    Guinea: 'غينيا', Gabon: 'الغابون', 'DR Congo': 'الكونغو الديمقراطية', 'South Africa': 'جنوب أفريقيا', Hungary: 'المجر', Slovenia: 'سلوفينيا', Slovakia: 'سلوفاكيا', Albania: 'ألبانيا',
    Kosovo: 'كوسوفو', 'Bosnia and Herzegovina': 'البوسنة والهرسك', Montenegro: 'الجبل الأسود', Iceland: 'آيسلندا', Finland: 'فنلندا', Romania: 'رومانيا', Bulgaria: 'بلغاريا', Venezuela: 'فنزويلا',
    Jamaica: 'جامايكا', 'New Zealand': 'نيوزيلندا', 'Cape Verde': 'الرأس الأخضر', Angola: 'أنغولا', Zambia: 'زامبيا', Kenya: 'كينيا', Uzbekistan: 'أوزبكستان' };
  var FOOT = { Right: 'اليمنى', Left: 'اليسرى', Both: 'كلتاهما' };
  function avatar(name, size) { var n = (name || '?').trim(); return '<span class="avatar" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size / 2.6) + 'px">' + esc(n.charAt(0)) + '</span>'; }
  // صورة لاعب من ويكيميديا كومنز (رخص حرة) مع بديل الحرف الأول عند الفشل
  function photo(src, name, size) {
    return '<img class="pphoto" src="' + esc(src) + '" alt="' + esc(name) + '" width="' + size + '" height="' + size + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span class=&quot;avatar&quot; style=&quot;width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size / 2.6) + 'px&quot;>' + esc((name || '?').charAt(0)) + '</span>\'">';
  }
  function infoChips(i, withAge) {
    var c = [];
    if (i.nationality_ar) c.push('المنتخب: ' + esc(i.nationality_ar));
    if (i.born) c.push('تاريخ الميلاد:&nbsp;<span class="ltr">' + esc(i.born) + '</span>' + (withAge ? '' : ' (' + Math.floor((Date.now() - new Date(i.born)) / 31557600000) + ' سنة)'));
    if (i.birthplace_ar) c.push('مكان الميلاد: ' + esc(i.birthplace_ar));
    if (i.height) c.push('الطول:&nbsp;<span class="ltr">' + i.height + '</span>&nbsp;سم');
    if (i.weight) c.push('الوزن:&nbsp;<span class="ltr">' + i.weight + '</span>&nbsp;كغ');
    if (i.foot && FOOT[i.foot]) c.push('القدم المفضلة: ' + FOOT[i.foot]);
    if (i.club_ar && !withAge) c.push('النادي: ' + esc(i.club_ar));
    if (i.position_ar && !withAge) c.push('المركز: ' + esc(i.position_ar));
    return c.map(function (x) { return '<span class="chip">' + x + '</span>'; }).join('') + (i.image ? '<small class="muted" style="width:100%">الصورة: ويكيميديا كومنز · المعلومات: ويكي داتا</small>' : '');
  }
  // المسيرة مع الأندية والمنتخب من ويكي داتا (المباريات والأهداف كما وثّقها محررو ويكي داتا، وقد تتأخر عن آخر المباريات)
  function careerBoxes(i) {
    var C = (i && i.career) || []; if (!C.length) return '';
    var nm = function (c) { return c.ar ? esc(c.ar.replace(/\s+لكرة القدم$/, '').replace(/\s+لكرة القدم للرجال$/, '')) : '<span class="ltr">' + esc(c.en) + '</span>'; };
    var per = function (c) { return '<span class="ltr">' + (c.from || '؟') + (c.to === c.from && c.to ? '' : ' – ' + (c.to || 'الآن')) + '</span>'; };
    var cnt = function (n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : (n % 100 >= 3 && n % 100 <= 10) ? n + ' ' + few : n + ' ' + many; };
    var row = function (c) { return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:10px 0;border-bottom:1px solid var(--line, rgba(127,127,127,.18))"><small class="muted" style="min-width:84px">' + per(c) + '</small><span style="flex:1 1 140px;min-width:0">' + nm(c) + (c.youth ? ' <small class="muted">(فئات سنية/رديف)</small>' : '') + '</span>' +
      '<span style="display:flex;gap:12px;white-space:nowrap"><small class="muted">' + (c.apps != null ? cnt(c.apps, 'مباراة واحدة', 'مباراتان', 'مباريات', 'مباراة') : '—') + '</small><b>' + (c.goals != null ? (c.goals === 0 ? 'بلا أهداف' : cnt(c.goals, 'هدف واحد', 'هدفان', 'أهداف', 'هدفاً')) : '—') + '</b></span></div>'; };
    var clubs = C.filter(function (c) { return !c.nt; }), nts = C.filter(function (c) { return c.nt; });
    var tot = function (L, k) { var v = L.filter(function (c) { return !c.youth && c[k] != null; }); return v.length ? v.reduce(function (a, c) { return a + c[k]; }, 0) : null; };
    var sum = function (L) { var a = tot(L, 'apps'), g = tot(L, 'goals'); return a != null ? '<small class="muted" style="display:block;margin-top:8px">المجموع (الفريق الأول): ' + cnt(a, 'مباراة واحدة', 'مباراتان', 'مباريات', 'مباراة') + (g != null ? ' و' + cnt(g, 'هدف واحد', 'هدفان', 'أهداف', 'هدفاً') : '') + '</small>' : ''; };
    var src = '<small class="muted" style="display:block;margin-top:6px">المصدر: ويكي داتا — الأرقام كما وثّقها محرروها وقد تتأخر عن آخر المباريات.</small>';
    return (clubs.length ? box('المسيرة مع الأندية', clubs.map(row).join('') + sum(clubs) + src) : '') + (nts.length ? box('مع المنتخبات', nts.map(row).join('') + sum(nts)) : '');
  }
  // لاعب خارج تغطية تيفو (مثل ميسي ونيمار): ملف من ويكي داتا
  function wdPlayerPage(qid) {
    var main = $('pMain');
    $('pHead').innerHTML = note('جارٍ التحميل…');
    get('/wplayer?id=' + encodeURIComponent(qid)).then(function (i) {
      var n = i.name_ar || i.name_en || 'لاعب';
      document.title = n + ' — AZ SPORT';
      $('pHead').innerHTML = '<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">' + (i.image ? photo(i.image, n, 110) : avatar(n, 96)) +
        '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap"><h1 style="font-size:34px">' + esc(n) + '</h1>' + (i.name_en && i.name_ar ? '<span class="muted ltr">' + esc(i.name_en) + '</span>' : '') + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' + infoChips(i, false) + '</div></div></div>';
      main.innerHTML = box('إحصائيات الموسم', note('هذا اللاعب يلعب في بطولة خارج تغطيتنا الحالية، فلا تتوفر أرقام موسمه الجاري.')) + careerBoxes(i);
    }).catch(function () { $('pHead').innerHTML = ''; main.innerHTML = box('اللاعب', note('تعذّر جلب بيانات هذا اللاعب الآن.')); });
  }
  function playerPage() {
    if (q('wd')) return wdPlayerPage(q('wd'));
    var id = q('id'), main = $('pMain');
    if (!U.API || !id) { main.innerHTML = note('اختر لاعباً من صفحة اللاعبين.'); return; }
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/player?id=' + encodeURIComponent(id) + (/^\d+$/.test(q('tid') || '') ? '&tid=' + q('tid') : '')); }).then(function (p) {
      var t = tteam({ id: p.team });
      var arName = PNAMES[p.id], tOk = !!(t.ar && t.ar !== '—');
      document.title = (arName || p.name) + ': أخبار ' + (arName || p.name) + ' وأهدافه وإحصائياته — AZ SPORT';
      var age = p.dob ? Math.floor((Date.now() - new Date(p.dob)) / 31557600000) : null;
      $('pHead').innerHTML = '<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">' + avatar(arName || p.name, 96) +
        '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap"><h1 style="font-size:34px">' + esc(arName || p.name) + '</h1>' + (arName ? '<span class="muted ltr">' + esc(p.name) + '</span>' : '') + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (tOk ? '<a class="chip" style="gap:6px" href="team?tid=' + p.team + '&name=' + encodeURIComponent(t.name || '') + '">' + img(t.logo, 18) + esc(t.ar) + '</a>' : '') +
        (p.position ? '<span class="chip">' + p.position.split(',').map(function (x) { return POS[x.trim()] || esc(x.trim()); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' / ') + '</span>' : '') + (p.number ? '<span class="chip">رقم ' + p.number + '</span>' : '') +
        (age ? '<span class="chip">العمر ' + age + '</span>' : '') + '</div><div id="pInfo" style="display:flex;gap:8px;flex-wrap:wrap"></div></div></div>';
      // ما لا يرسله تيفو يكمّله الخادم من API-Football (p.af): الطول والوزن وتاريخ الميلاد إن لم تجدها ويكي داتا
      var afFb = function (i) { i = i || {}; if (p.af) { if (!i.height && p.af.height) i.height = p.af.height; if (!i.weight && p.af.weight) i.weight = p.af.weight; } if (!i.born && p.dob) i.born = p.dob; return i; };
      var afNote = p.af && (p.af.fields.length || p.af.height || p.af.weight) ? '<small class="muted" style="width:100%">' + (p.af.fields.length ? 'المركز والرقم وتاريخ الميلاد' : 'الطول والوزن') + ': API-Football</small>' : '';
      get('/pinfo?name=' + encodeURIComponent(p.name) + (p.dob ? '&dob=' + p.dob : '')).then(function (i) {
        if (i.image) { var av = $('pHead').querySelector('.avatar'); if (av) av.outerHTML = photo(i.image, arName || p.name, 96); }
        $('pInfo').innerHTML = infoChips(afFb(i), true) + (!tOk && i.club_ar ? '<span class="chip">النادي: ' + esc(i.club_ar) + '</span>' : '') + afNote;
        var pc = $('pCareer'); if (pc) pc.innerHTML = careerBoxes(i);
        // ملفه الكامل في موسوعة AZ SPORT (المسيرة والجوائز) إن وُجد
        if (/^Q\d+$/.test(i.qid || '')) get('/enc/pl?wd=' + i.qid).then(function (r) { if (r && r.url && /^\/encyclopedia\/player\//.test(r.url)) $('pInfo').insertAdjacentHTML('beforeend', '<a class="chip" href="' + esc(r.url) + '">ملفه في موسوعة AZ SPORT</a>'); }).catch(function () {});
      }).catch(function () { $('pInfo').innerHTML = infoChips(afFb({}), true) + afNote; });
      var kpi = function (l, v) { return '<div class="kpi"><small>' + l + '</small><b>' + (v == null ? '—' : v) + '</b></div>'; };
      // ملخص الموسم من المزود قد يتأخر عن سجل المباريات؛ نعرض الأحدث (مجموع سجل المباريات) إن كان أكبر
      var L = p.matches || [], sum = function (k) { return L.reduce(function (a, m) { return a + (+m[k] || 0); }, 0); };
      var lm = sum('minutes'), useLog = L.length && lm > (+p.minutes || 0);
      if (useLog) { p.minutes = lm; p.goals = sum('goals'); p.assists = sum('assists'); var rs = L.filter(function (m) { return m.rating != null; }); if (rs.length) p.rating = (rs.reduce(function (a, m) { return a + (+m.rating); }, 0) / rs.length).toFixed(2); p.shots = null; p.chances = null; }
      var stats = '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px">' +
        kpi('الدقائق', p.minutes) + kpi('الأهداف', p.goals) + kpi('الصناعة', p.assists) + (p.shots != null ? kpi('التسديدات', p.shots) : '') + (p.chances != null ? kpi('الفرص المصنوعة', p.chances) : '') + kpi(useLog ? 'متوسط التقييم' : 'التقييم', p.rating) + '</div>' + (useLog ? '<small class="muted" style="display:block;margin-top:8px">مجموع آخر ' + L.length + ' مباراة بكل البطولات، لأن الملخص الرسمي لم يُحدَّث بعد.</small>' : '');
      var log = p.matches.length ? p.matches.map(function (m) {
        var opp = tteam({ id: m.opp });
        var d = String(m.date || '').slice(5).replace('-', '/');
        return '<div class="plog"><small class="muted ltr pl-d">' + esc(d) + '</small><span class="pl-o">' + img(opp.logo || (m.opp ? 'https://images.fotmob.com/image_resources/logo/teamlogo/' + m.opp + '.png' : ''), 20) + '<span>' + esc(opp.ar || '—') + '</span></span><b class="ltr score pl-s">' + m['for'] + '-' + m.against + '</b>' +
          '<span class="pl-x">' + (m.goals ? '<span class="tag">' + AZ.icon('goal', 12) + ' ' + m.goals + '</span>' : '') + (m.assists ? '<span class="tag">' + AZ.icon('assist', 12) + ' ' + m.assists + '</span>' : '') + '<small class="muted">' + m.minutes + "'</small></span>" +
          '<b class="pl-r">' + (m.rating == null ? '—' : m.rating) + '</b></div>' + (m.team && p.team && m.team !== p.team && /[\u0600-\u06FF]/.test(tteam({ id: m.team }).ar || '') && tteam({ id: m.team }).ar !== '—' ? '<small class="muted" style="display:block;margin:-6px 0 6px">مع ' + esc(tteam({ id: m.team }).ar) + '</small>' : '');
      }).join('') : note('لا مباريات مسجلة هذا الموسم.');
      main.innerHTML = box('إحصائيات الموسم ' + esc(p.season || ''), stats) + '<div id="pNewsWrap"></div>' + box('آخر المباريات', log) + '<div id="pCareer"></div>' + credit();
      tagNews('pNewsWrap', 'player:' + p.id, 'أخبار ' + (arName || p.name));
      main.insertAdjacentHTML('beforeend', '<div id="pExtra"></div>');
      get('/pextra?name=' + encodeURIComponent(p.name) + (p.dob ? '&dob=' + p.dob : '')).then(function (x) {
        if (!x || !x.found) return;
        var ar = function (s) { return /[\u0600-\u06FF]/.test(s || '') ? esc(s) : '<span class="ltr">' + esc(s || '') + '</span>'; };
        var TT = { 'Transfer': 'انتقال', 'Loan': 'إعارة', 'Free': 'انتقال حر', 'Back from Loan': 'عودة من إعارة', 'N/A': 'انتقال' };
        var h = '';
        if (x.trophies && x.trophies.length) h += box('الألقاب (' + x.trophies.length + ')', '<div style="display:flex;flex-wrap:wrap;gap:8px">' + x.trophies.map(function (t) { return '<span class="chip">' + AZ.icon('cup', 14) + ' ' + ar(t.league) + ' <small class="muted ltr">' + esc(t.season || '') + '</small></span>'; }).join('') + '</div>');
        if (x.transfers && x.transfers.length) h += box('مسيرة الانتقالات', x.transfers.map(function (t) { return '<div class="plog"><small class="muted ltr pl-d">' + esc(String(t.date || '').slice(0, 7)) + '</small><span>' + img(t.fromLogo, 18) + ' ' + ar(t.from) + ' ← ' + img(t.toLogo, 18) + ' ' + ar(t.to) + '</span><span class="tag">' + esc(TT[t.type] || (/€|\$|M|K/.test(t.type || '') ? t.type : 'انتقال')) + '</span></div>'; }).join(''));
        if (x.sidelined && x.sidelined.length) h += box('الإصابات والغيابات', x.sidelined.map(function (s) { return '<div class="plog"><small class="muted ltr pl-d">' + esc(s.start || '') + (s.end ? ' → ' + esc(s.end) : '') + '</small><span>' + esc(sideAr(s.type)) + '</span></div>'; }).join(''));
        $('pExtra').innerHTML = h;
      }).catch(function () {});
    }).catch(function () { main.innerHTML = box('اللاعب', note('تعذّر جلب بيانات هذا اللاعب الآن.')); });
  }

  /* ================= العرب في الملاعب ================= */
  // (تصميم 6) كرت لاعب عربي موحّد: شعار النادي، الاسم (سطر واحد)، النادي والبطولة، ثم ثلاث خانات ثابتة للأرقام
  function arabRow(x) {
    var t = tteam({ id: x.team });
    var st = function (v, l) { return '<span class="ar-st"><b>' + (v == null || v === '' ? '—' : esc(String(v))) + '</b><small>' + l + '</small></span>'; };
    return '<a class="card arcard" href="player?id=' + x.id + '"><span class="ar-logo">' + img(t.logo, 40) + '</span>' +
      '<span class="ar-who"><b>' + pname(x.id, x.name) + '</b><small class="muted">' + esc(t.ar || '') + (x.comps && x.comps.length ? ' · ' + esc(x.comps.join('، ')) : '') + '</small></span>' +
      '<span class="ar-stats">' + st(x.goals, 'أهداف') + st(x.assists, 'صناعة') + st(x.rating, 'تقييم') + '</span></a>';
  }
  function arabs(boxId, limit) {
    var box_ = $(boxId); if (!box_) return;
    if (!U.API) { box_.innerHTML = note('تظهر البيانات بعد ربط الخزنة.'); return; }
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/arabs'); }).then(function (d) {
      var list = d.players.slice(0, limit || 200);
      box_.innerHTML = list.length ? list.map(arabRow).join('') + '<small class="muted" style="grid-column:1/-1">أرقام الموسم عبر ' + CREDIT + '</small>' : note('لا بيانات الآن.');
    }).catch(function () { box_.innerHTML = note('تعذّر جلب البيانات الآن.'); });
  }

  /* ================= الانتقالات ================= */
  function transfersPage() {
    var main = $('trMain');
    if (!U.API) { main.innerHTML = note('تظهر البيانات بعد ربط الخزنة.'); return; }
    main.innerHTML = note('جارٍ التحميل…');
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/transfers'); }).then(function (d) {
      var club = function (c) { if (!c) return '—'; var k = U.tifoTeam(c.id) || {}; var n = c.name_ar || k.name_ar || c.name || k.name || '—'; if (/^free agent$/i.test(n)) n = 'لاعب حر'; return (k.logo ? img(k.logo, 20) : '') + esc(n); };
      var STC = { 'إشاعة': 'muted', 'مفاوضات': 'warn', 'اتفاق': 'acc2', 'رسمي': 'ok' };
      // بطاقة واحدة لكل لاعب: الأحدث تبقى، والوجهات الأخرى المطروحة تُذكر داخلها بدل تكرار البطاقة
      var RANK = { 'رسمي': 4, 'اتفاق': 3, 'مفاوضات': 2, 'إشاعة': 1 }, byP = {}, uniq = [];
      d.rumours.forEach(function (r) {
        var key = r.pid || r.name, cur = byP[key];
        if (!cur) { byP[key] = r; r.alt = []; uniq.push(r); return; }
        var better = (RANK[r.stage] || 0) > (RANK[cur.stage] || 0) || ((RANK[r.stage] || 0) === (RANK[cur.stage] || 0) && String(r.last || '') > String(cur.last || ''));
        var keep = better ? r : cur, drop = better ? cur : r;
        keep.alt = (cur.alt || []).concat(drop.to && (!keep.to || drop.to.id !== keep.to.id) ? [drop.to] : []);
        if (better) { uniq[uniq.indexOf(cur)] = r; byP[key] = r; }
      });
      var rum = uniq.map(function (r) {
        return '<div class="card" style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:16px"><a href="player?id=' + r.pid + '">' + esc(r.name) + '</a></b>' +
          '<span class="tag" style="color:var(--' + (r.done ? 'ok' : STC[r.stage] || 'muted') + ')">' + (r.done ? 'تمّت' : r.stage) + '</span>' + (r.fee ? '<small class="muted">' + money(r.fee) + '</small>' : '') + '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="display:inline-flex;gap:6px;align-items:center">' + club(r.from) + '</span><b class="muted">←</b><span style="display:inline-flex;gap:6px;align-items:center">' + club(r.to) + '</span></div>' +
          (r.alt && r.alt.length ? '<small class="muted">وجهات أخرى مطروحة: ' + r.alt.filter(function (c, i, a) { return a.findIndex(function (x) { return x.id === c.id; }) === i; }).map(club).join('، ') + '</small>' : '') + (r.story ? '<small class="muted">' + esc(r.story[1]) + (r.story[3] ? ' — ' + esc(r.story[3]) : '') + '</small>' : '') + '<small class="muted">آخر تحديث ' + esc(r.last || '') + '</small></div>';
      }).join('') || note('لا إشاعات الآن.');
      var mv = d.moves.map(function (m) {
        return '<div class="lrow"><span style="flex:1"><a href="player?id=' + m.pid + '">' + pname(m.pid, m.name) + '</a> <small class="muted">' + club(m.from) + ' ← ' + club(m.to) + '</small></span><small class="muted">' + esc(m.date) + '</small><b style="width:110px;text-align:left">' + (m.fee ? money(m.fee) : 'مجاناً/غير معلن') + '</b></div>';
      }).join('') || note('لا صفقات.');
      var views = ['<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px">' + rum + '</div>', box('أغلى الصفقات منذ ' + esc(d.since || ''), mv)];
      AZ.tabs($('trTabs'), ['الإشاعات والمفاوضات', 'الصفقات المؤكدة'], function (i) { main.innerHTML = views[i] + credit(); });
      main.innerHTML = views[0] + credit();
    }).catch(function () { main.innerHTML = box('الانتقالات', note('تعذّر جلب البيانات الآن.')); });
  }

  /* ================= كل البطولات ================= */
  function competitionsHub() {
    var main = $('hubMain');
    if (!U.API) { main.innerHTML = note('تظهر البطولات بعد ربط الخزنة.'); return; }
    get('/comps').then(function (d) {
      var G = [
        ['الدوريات الأوروبية الكبرى', [47, 87, 55, 54, 53]],
        ['البطولات الأوروبية', [42, 73, 10216, 9806, 50, 10195]],
        ['الدوريات العربية', [536, 519, 538, 535, 530, 544, 516, 524, 529, 10721]],
        ['البطولات العربية والخليجية', [10242, 11156, 329, 10474]],
        ['الكؤوس المحلية العربية', [9942, 10074, 9941, 10314, 9943, 11026, 11027, 11018, 11840]],
        ['آسيا', [525, 10622, 9469, 9470, 290, 10609, 10197, 9571]],
        ['أفريقيا', [526, 9468, 289, 10608, 10196]],
        ['كأس العالم والمنتخبات', [77, 78, 10703, 114]],
        ['الأمريكتان', [130, 10043, 297, 44, 45, 299, 112, 268, 10199, 10198]]
      ];
      var used = {}, byId = {}; d.comps.forEach(function (c) { byId[c.id] = c; });
      function card(c) {
        used[c.id] = 1;
        var prog = c.matches ? Math.round((c.finished || 0) / c.matches * 100) : 0;
        return '<a class="card comp-card" href="competition?tifo=' + c.id + '">' + img('https://images.fotmob.com/image_resources/logo/leaguelogo/' + c.id + '.png', 40) +
          '<span style="flex:1;display:flex;flex-direction:column;gap:4px"><b>' + esc(c.name) + '</b><small class="muted">' + esc(c.country || '') + (c.season ? ' · ' + esc(c.season) : '') + '</small>' +
          (c.matches ? '<span class="prog"><i style="width:' + prog + '%"></i></span>' : '') + '</span></a>';
      }
      var html = G.map(function (g) {
        var cs = g[1].map(function (id) { return byId[id]; }).filter(Boolean);
        return cs.length ? '<section class="box"><h2 style="font-size:18px;margin-bottom:12px">' + g[0] + '</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px">' + cs.map(card).join('') + '</div></section>' : '';
      }).join('');
      var rest = d.comps.filter(function (c) { return !used[c.id]; });
      if (rest.length) html += '<section class="box"><h2 style="font-size:18px;margin-bottom:12px">بطولات أخرى</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px">' + rest.map(card).join('') + '</div></section>';
      // (ص) دوريات من المصدر الإضافي
      var X = [['por.1', 'الدوري البرتغالي', 'البرتغال'], ['ned.1', 'الدوري الهولندي', 'هولندا'], ['tur.1', 'الدوري التركي', 'تركيا'], ['bel.1', 'الدوري البلجيكي', 'بلجيكا'], ['sco.1', 'الدوري الاسكتلندي', 'اسكتلندا'], ['gre.1', 'الدوري اليوناني', 'اليونان'], ['aut.1', 'الدوري النمساوي', 'النمسا'], ['sui.1', 'الدوري السويسري', 'سويسرا'], ['den.1', 'الدوري الدنماركي', 'الدنمارك'], ['mex.1', 'الدوري المكسيكي', 'المكسيك']];
      html = html.replace('<section class="box"><h2 style="font-size:18px;margin-bottom:12px">البطولات الأوروبية', '<section class="box"><h2 style="font-size:18px;margin-bottom:12px">دوريات أوروبية وعالمية أخرى</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px">' +
        X.map(function (x) { return '<a class="card comp-card" href="competition?x=' + x[0] + '">' + AZ.icon('cup', 36) + '<span style="flex:1;display:flex;flex-direction:column;gap:4px"><b>' + x[1] + '</b><small class="muted">' + x[2] + '</small></span></a>'; }).join('') + '</div></section><section class="box"><h2 style="font-size:18px;margin-bottom:12px">البطولات الأوروبية');
      main.innerHTML = html + credit();
    }).catch(function () { main.innerHTML = note('تعذّر جلب البطولات الآن.'); });
  }

  /* ================= الفيديو: الملخصات والأهداف ================= */
  var COMP_VID = { 'ENGLAND: Premier League': 'الدوري الإنجليزي', 'SPAIN: La Liga': 'الدوري الإسباني', 'ITALY: Serie A': 'الدوري الإيطالي', 'GERMANY: Bundesliga': 'الدوري الألماني',
    'FRANCE: Ligue 1': 'الدوري الفرنسي', 'CHAMPIONS LEAGUE': 'دوري أبطال أوروبا', 'EUROPA LEAGUE': 'الدوري الأوروبي', 'SAUDI ARABIA: Saudi Pro League': 'دوري روشن السعودي' };
  // نأخذ رابط المشغّل فقط ونبني الإطار بأنفسنا، ولا نقبل إلا روابط ScoreBat
  function safeEmbed(html) {
    var m = /src=['"](https:\/\/www\.scorebat\.com\/embed\/[^'"]+)['"]/.exec(html || '');
    return m ? '<iframe src="' + esc(m[1]) + '" allowfullscreen allow="autoplay; fullscreen" loading="lazy" title="ملخص المباراة"></iframe>' : note('تعذّر تشغيل هذا الفيديو.');
  }
  // صفحة الفيديو: برامج AZ SPORT الأصلية أولاً (أحدث حلقة منشورة لكل برنامج)، والملخصات تظهر فقط عند وجودها
  var NEW_MS = 48 * 3600 * 1000;
  function originals() {
    var box_ = $('origBox'); if (!box_) return;
    var now = Date.now(), live = function (t) { return !t || Date.parse(t) <= now; };
    var badge = function (t) { var d = t ? now - Date.parse(t) : -1; return d >= 0 && d < NEW_MS ? 'جديد' : ''; };
    var card = function (v, big) {
      return '<div class="vp-item' + (big ? ' big' : '') + '"><a class="vd-card' + (big ? ' big' : '') + '" href="' + esc(v.href) + '"><span class="vd-th"><img src="' + esc(v.poster) + '" alt="" loading="' + (big ? 'eager' : 'lazy') + '"><i class="vd-play" aria-hidden="true"></i>' + (v.badge ? '<em class="vd-badge">' + esc(v.badge) + '</em>' : '') + '</span><span class="vd-tx"><small>' + esc(v.show) + '</small><b>' + esc(v.title) + '</b><span class="muted">' + esc(v.meta) + '</span></span></a>' +
        '<a class="vp-all" href="' + esc(v.all) + '">' + esc(v.allTx) + ' ‹</a></div>';
    };
    var mem = MEMORY_EPS.filter(function (e) { return live(e.from); });
    var m = mem[0];
    var memCard = { href: m.href, poster: m.poster, show: 'ذاكرة الكرة', title: m.title, meta: m.meta, badge: badge(m.from), all: 'memory.html#eps', allTx: mem.length > 1 ? 'شاهد جميع الحلقات (' + mem.length + ')' : 'صفحة البرنامج' };
    var j = function (u) { return fetch(u + '?t=' + Math.floor(now / 6e4)).then(function (r) { return r.json(); }).catch(function () { return {}; }); };
    Promise.all([j('assets/channel/fp/episodes.json'), j('assets/channel/otd/episodes.json')]).then(function (r) {
      var latest = function (d) { return (d.episodes || []).filter(function (e) { return Date.parse(e.publish) <= now; }).sort(function (a, b) { return Date.parse(b.publish) - Date.parse(a.publish); }); };
      var fp = latest(r[0]), otd = latest(r[1]), L = [card(memCard, true)];
      if (fp[0]) L.push(card({ href: 'fans-tv.html#' + (fp[0].id || fp[0].date), poster: fp[0].poster, show: 'توقعات الجماهير', title: fp[0].title, meta: (fp[0].kind ? fp[0].kind + ' · ' : '') + fp[0].duration, badge: badge(fp[0].publish), all: 'fans-tv.html', allTx: 'جميع الحلقات (' + fp.length + ')' }));
      if (otd[0]) L.push(card({ href: 'otd.html#' + otd[0].date, poster: otd[0].poster, show: 'حدث في مثل هذا اليوم', title: otd[0].title, meta: otd[0].duration + ' · ' + (otd[0].items || []).length + ' أحداث', badge: badge(otd[0].publish), all: 'otd.html', allTx: 'أرشيف الحلقات (' + otd.length + ')' }));
      box_.innerHTML = L.join('');
    });
  }
  function videosPage() {
    originals();
    var main = $('vidMain'), sec = $('hlSec');
    if (!U.API || !main) return;
    U.loadNames().then(function () { return fetch(U.API + '/videos').then(function (r) { return r.json(); }); }).then(function (d) {
      if (d.error || !d.videos || !d.videos.length) return;
      if (sec) sec.hidden = false;
      var comps = [];
      d.videos.forEach(function (v) { if (comps.indexOf(v.comp) < 0) comps.push(v.comp); });
      function grid(list) {
        return '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px">' + list.map(function (v, i) {
          var t = v.title.split(' - ');
          var title = t.length === 2 ? esc(U.ar({ name: t[0] })) + ' × ' + esc(U.ar({ name: t[1] })) : esc(v.title);
          return '<button type="button" class="card vid" data-i="' + d.videos.indexOf(v) + '">' + (v.thumb ? '<img src="' + esc(v.thumb) + '" alt="" loading="lazy">' : '') +
            '<span class="play">▶</span><b>' + title + '</b><small class="muted">' + esc(COMP_VID[v.comp] || v.comp) + ' · ' + new Date(v.date).toLocaleDateString('ar', { day: 'numeric', month: 'short' }) + '</small></button>';
        }).join('') + '</div>';
      }
      var names = ['الأحدث'].concat(comps.slice(0, 8).map(function (c) { return COMP_VID[c] || c; }));
      var views = [grid(d.videos)].concat(comps.slice(0, 8).map(function (c) { return grid(d.videos.filter(function (v) { return v.comp === c; })); }));
      AZ.tabs($('vidTabs'), names, function (i) { main.innerHTML = views[i]; });
      main.innerHTML = views[0];
      main.addEventListener('click', function (e) {
        var b = e.target.closest('.vid'); if (!b) return;
        var v = d.videos[+b.dataset.i];
        $('player').innerHTML = '<div class="box"><b style="font-size:18px">' + b.querySelector('b').innerHTML + '</b><div class="embed">' + (v.embed || '') + '</div><small class="muted">فيديو رسمي عبر ScoreBat</small></div>';
        $('player').scrollIntoView({ behavior: 'smooth' });
      });
    }).catch(function () {});
  }

  // للوحة التحرير: مسودة تقرير نصية من بيانات مباراة
  function reportDraft(id) {
    return Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/tmatch?id=' + id + '&t=' + Math.floor(Date.now() / 30000)); }).then(function (m) {
      var div = document.createElement('div'); div.innerHTML = matchReport(m);
      var ps = [].slice.call(div.querySelectorAll('p:not(.byline)')).map(function (p) { return p.textContent; });
      var H = m.home.name_ar || m.home.name, A = m.away.name_ar || m.away.name;
      return { title: H + ' ' + (m.score ? m.score.home + '-' + m.score.away : '×') + ' ' + A + ': تقرير المباراة', summary: ps[0] || '', body: ps.join('\n\n'), category: 'تقارير المباريات', sources: [] };
    });
  }

  /* ================= تحدي التوقعات (مباريات حقيقية، محفوظة في الجهاز) ================= */
  var PK = 'az-preds';
  function preds() { try { return JSON.parse(localStorage.getItem(PK) || '{}'); } catch (e) { return {}; } }
  function savePreds(p) { try { localStorage.setItem(PK, JSON.stringify(p)); } catch (e) {} }
  function scoreOf(p) { if (!p.res) return null; var a = p.h, b = p.a, x = p.res.h, y = p.res.a; if (a === x && b === y) return 5; return Math.sign(a - b) === Math.sign(x - y) ? 2 : 0; }
  function predStats() {
    var P = preds(), pts = 0, done = 0, exact = 0, wait = 0;
    Object.keys(P).forEach(function (k) { var sc = scoreOf(P[k]); if (sc === null) wait++; else { done++; pts += sc; if (sc === 5) exact++; } });
    return { pts: pts, done: done, exact: exact, wait: wait, n: Object.keys(P).length };
  }
  // تحديث نتائج التوقعات المنتهية من مصدر المباريات
  function settlePreds() {
    var P = preds(), days = {};
    Object.keys(P).forEach(function (k) { if (!P[k].res && P[k].d) days[P[k].d] = 1; });
    return Promise.all(Object.keys(days).map(function (d) { return get('/matches?date=' + d).catch(function () { return { matches: [] }; }); })).then(function (r) {
      r.forEach(function (x) { x.matches.forEach(function (m) { var p = P[m.id]; if (p && !p.res && m.status === 'FINISHED' && m.score.home != null) p.res = { h: m.score.home, a: m.score.away }; }); });
      savePreds(P); return P;
    });
  }
  function predictPage() {
    var box = $('preds');
    function paintStats() { var s_ = predStats(); $('pPts').textContent = s_.pts; $('pDone').textContent = s_.done; $('pExact').textContent = s_.exact; $('pWait').textContent = s_.wait; }
    function today_() { return U.ymd(new Date()); }
    function plus(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return U.ymd(x); }
    box.innerHTML = note('جارٍ التحميل…');
    Promise.all([U.loadNames(), settlePreds()]).then(function () { return Promise.all([today_(), plus(today_(), 1)].map(function (d) { return get('/matches?date=' + d).then(function (x) { x.matches.forEach(function (m) { m._d = d; }); return x.matches; }).catch(function () { return []; }); })); }).then(function (r) {
      var all = r[0].concat(r[1]).filter(function (m) { return m.status === 'SCHEDULED' && new Date(m.utcDate) > Date.now() && U.rank(m.competition) < 17; })
        .sort(function (a, b) { return U.rank(a.competition) - U.rank(b.competition) || (a.utcDate < b.utcDate ? -1 : 1); }).slice(0, 16)
        .sort(function (a, b) { return a.utcDate < b.utcDate ? -1 : 1; });
      var P = preds();
      function draw() {
        box.innerHTML = all.length ? all.map(function (m) {
          var p = P[m.id] || {}, H = U.ar(m.home), A = U.ar(m.away);
          function st(k) { return '<div class="step"><button type="button" data-id="' + m.id + '" data-k="' + k + '" data-d="1" aria-label="زيادة">+</button><b>' + (p[k] == null ? '–' : p[k]) + '</b><button type="button" data-id="' + m.id + '" data-k="' + k + '" data-d="-1" aria-label="إنقاص">−</button></div>'; }
          return '<div class="prow"><small class="muted prow-meta">' + esc(U.compName(m.competition)) + ' · ' + new Date(m.utcDate).toLocaleString('ar', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + '</small>' +
            '<div class="prow-t">' + img(m.home.crest, 40) + '<b>' + esc(H) + '</b></div>' +
            '<div class="prow-s">' + st('h') + '<span class="muted" style="font-size:20px">:</span>' + st('a') + '</div>' +
            '<div class="prow-t">' + img(m.away.crest, 40) + '<b>' + esc(A) + '</b></div></div>';
        }).join('') : note('لا مباريات كبيرة متاحة للتوقع اليوم والغد.');
        box.querySelectorAll('img').forEach(function () {});
        paintStats();
        var hist = Object.keys(P).filter(function (k) { return P[k].res; }).slice(-10).reverse();
        $('pHist').innerHTML = hist.length ? hist.map(function (k) { var x = P[k], sc = scoreOf(x); return '<div class="lrow"><span style="flex:1">' + esc(x.t) + '</span><small class="muted ltr">' + x.h + '-' + x.a + ' / ' + x.res.h + '-' + x.res.a + '</small><b style="color:var(--' + (sc ? 'ok' : 'bad') + ')">+' + sc + '</b></div>'; }).join('') : note('تظهر هنا توقعاتك بعد انتهاء مبارياتها.');
      }
      all.forEach(function (m) { U.crestOf && U.crestOf(m.home); U.crestOf && U.crestOf(m.away); });
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-id]'); if (!b) return;
        var m = all.find(function (x) { return String(x.id) === b.dataset.id; }); if (!m || new Date(m.utcDate) <= Date.now()) return;
        var p = P[m.id] || { t: U.ar(m.home) + ' × ' + U.ar(m.away), d: m._d, h: null, a: null };
        p[b.dataset.k] = Math.max(0, Math.min(9, (p[b.dataset.k] == null ? 0 : p[b.dataset.k]) + +b.dataset.d));
        if (p.h == null) p.h = 0; if (p.a == null) p.a = 0;
        P[m.id] = p; savePreds(P); draw();
      });
      draw();
    }).catch(function () { box.innerHTML = note('تعذّر جلب المباريات الآن.'); });
  }
  // (توقعات الجماهير) تصويت 1 / X / 2 لزوار AZ SPORT + مؤشر خارجي مرجعي منفصل
  function fansPage() {
    var box = $('fans'), tabs = $('fanDays'), cur = null, data = [];
    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function dev() { var d = ls('az-fan-dev'); if (!d) { d = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(16) + '-' + Math.random().toString(16).slice(2) + '-' + Math.random().toString(16).slice(2)); ls('az-fan-dev', d); } return d; }
    function hdr(post) { var h = { 'X-Fan-Device': dev() }, t = ls('az-token'); if (t) h.Authorization = 'Bearer ' + t; if (post) h['Content-Type'] = 'application/json'; return h; }
    function ymd(n) { var x = new Date(); x.setDate(x.getDate() + n); return U.ymd(x); }
    function pct(v, n) { return n ? Math.round(v * 100 / n) : 0; }
    function bars(o, n, mine, cls) {
      var L = [['1', 'فوز المضيف'], ['X', 'تعادل'], ['2', 'فوز الضيف']];
      return '<div class="fan-bars ' + cls + '">' + L.map(function (l) { var p = n ? pct(o[l[0]], n) : 0; return '<div class="fan-bar' + (mine === l[0] ? ' me' : '') + '"><span>' + l[1] + '</span><i><b style="width:' + p + '%"></b></i><em class="ltr">' + (n ? p + '%' : '–') + '</em></div>'; }).join('') + '</div>';
    }
    function res(m) { if (m.status !== 'FINISHED' || !m.score || m.score.home == null) return null; return m.score.home > m.score.away ? '1' : m.score.home < m.score.away ? '2' : 'X'; }
    function card(m) {
      var H = U.ar(m.home), A = U.ar(m.away), n = m.az.n, r = res(m);
      var src_ = n ? m.az : m.crowd ? { 1: m.crowd.h, X: m.crowd.x, 2: m.crowd.a } : null, top = src_ ? ['1', 'X', '2'].sort(function (a, b) { return src_[b] - src_[a]; })[0] : null;
      var when = new Date(m.utcDate).toLocaleString('ar', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
      var state = m.open ? '<span class="fan-open">التصويت مفتوح</span>' : r ? '<span class="fan-closed">انتهت <b class="ltr">' + m.score.away + ' - ' + m.score.home + '</b>' + (top ? (top === r ? ' · <i class="fan-ok">الجمهور توقّعها ✓</i>' : ' · <i class="fan-no">خالفت توقع الجمهور</i>') : '') + '</span>' : '<span class="fan-closed">أُغلق التصويت</span>';
      var btn = function (k, t) { return '<button type="button" class="fan-pick' + (m.mine === k ? ' on' : '') + '" data-id="' + esc(String(m.id)) + '" data-k="' + k + '"' + (m.open ? '' : ' disabled') + '>' + t + '</button>'; };
      return '<article class="fan-card">' +
        '<small class="muted fan-meta">' + esc(U.compName(m.competition)) + ' · ' + when + ' · ' + state + '</small>' +
        '<div class="fan-teams"><div class="fan-t">' + img(m.home.crest, 44) + '<b>' + esc(H) + '</b><small class="muted">المضيف</small></div><span class="fan-vs">VS</span><div class="fan-t">' + img(m.away.crest, 44) + '<b>' + esc(A) + '</b><small class="muted">الضيف</small></div></div>' +
        '<div class="fan-picks">' + btn('1', 'فوز ' + esc(H)) + btn('X', 'تعادل') + btn('2', 'فوز ' + esc(A)) + '</div>' +
        (n ? '<div class="fan-src"><h3>تصويت جمهور AZ SPORT <small class="muted">' + n.toLocaleString('ar') + ' صوت</small></h3>' + bars(m.az, n, m.mine, 'az') + '</div>' : '') +
        (m.crowd ? '<div class="fan-src"><h3>تصويت جمهور <span class="ltr">Sofascore</span> <small class="muted">' + (m.crowd ? (m.crowd.n ? m.crowd.n.toLocaleString('ar') + ' صوت · ' : '') + '<a href="' + esc(m.crowd.url) + '" target="_blank" rel="noopener nofollow">صفحة المصدر</a>' : '') + '</small></h3>' + (m.crowd ? bars({ 1: m.crowd.h, X: m.crowd.x, 2: m.crowd.a }, m.crowd.h + m.crowd.x + m.crowd.a, null, 'crowd') : '<p class="muted" style="margin:0;font-size:13px">' + (m.open ? 'تُنشر نسب هذا التصويت مع صافرة البداية، وتظهر هنا بعدها.' : 'لم تُضف نسب هذه المباراة بعد.') + '</p>') + '</div>' : '') +
        (m.ext ? '<div class="fan-src"><h3>المؤشر الإحصائي <small class="muted">المصدر: <span class="ltr">' + esc(m.ext.src) + '</span></small></h3>' + bars({ 1: m.ext.h, X: m.ext.x, 2: m.ext.a }, m.ext.h + m.ext.x + m.ext.a, null, 'ext') + '</div>' : '') +
        '</article>';
    }
    function draw() { box.innerHTML = data.length ? data.map(card).join('') : note('لا توجد مباريات كبرى في هذا اليوم.'); }
    function load(d) {
      cur = d; tabs.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.d === d); });
      box.innerHTML = note('جارٍ التحميل…');
      fetch(U.API + '/fans?date=' + d, { headers: hdr() }).then(function (r) { return r.json(); }).then(function (x) { if (x.error) throw new Error(x.error); data = x.matches || []; draw(); })
        .catch(function () { box.innerHTML = note('تعذّر جلب المباريات الآن، حاول بعد قليل.'); });
    }
    var D = [[ymd(0), 'اليوم'], [ymd(1), 'غداً'], [ymd(2), 'بعد غد'], [ymd(-1), 'أمس']];
    tabs.innerHTML = D.map(function (x) { return '<button type="button" data-d="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button[data-d]'); if (b) load(b.dataset.d); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button.fan-pick'); if (!b || b.disabled) return;
      var m = data.find(function (x) { return String(x.id) === b.dataset.id; }); if (!m || !m.open) return;
      box.querySelectorAll('button.fan-pick[data-id="' + b.dataset.id + '"]').forEach(function (x) { x.disabled = true; });
      fetch(U.API + '/fans/vote', { method: 'POST', headers: hdr(true), body: JSON.stringify({ mid: m.id, pick: b.dataset.k, date: cur }) }).then(function (r) { return r.json(); })
        .then(function (x) { if (x.error) throw new Error(x.error); m.mine = x.mine; m.az = x.az; draw(); })
        .catch(function (err) { draw(); var s = $('fanMsg'); s.textContent = err.message || 'تعذّر حفظ صوتك'; s.hidden = false; setTimeout(function () { s.hidden = true; }, 4000); });
    });
    U.loadNames().then(function () { load(D[0][0]); }, function () { load(D[0][0]); });
  }
  function homePredBox() { var e = $('myPts'); if (!e) return; settlePreds().then(function () { var s_ = predStats(); e.textContent = s_.pts; $('myPreds').textContent = s_.n; }); }


  // (12) صفحة المنتخبات: من بيانات البطولات الدولية الحقيقية في تيفو
  function nationsPage() {
    var COMPS = [[77, 'كأس العالم'], [10242, 'كأس العرب'], [329, 'كأس الخليج العربي'], [290, 'كأس آسيا'], [289, 'كأس أمم أفريقيا'], [10197, 'تصفيات كأس العالم - آسيا'], [10608, 'تصفيات كأس أمم أفريقيا'], [11156, 'تصفيات كأس العرب'], [44, 'كوبا أمريكا'], [10199, 'تصفيات كأس العالم - أمريكا الجنوبية']];
    var ARAB = ['السعودية', 'مصر', 'المغرب', 'الجزائر', 'تونس', 'قطر', 'الإمارات', 'الأردن', 'العراق', 'سوريا', 'فلسطين', 'لبنان', 'الكويت', 'البحرين', 'عمان', 'عُمان', 'اليمن', 'ليبيا', 'السودان', 'موريتانيا', 'جزر القمر', 'جيبوتي', 'الصومال'];
    $('compsGrid').innerHTML = COMPS.map(function (c) {
      return '<a class="comp-card" href="competition?tifo=' + c[0] + '">' + img('https://images.fotmob.com/image_resources/logo/leaguelogo/' + c[0] + '.png', 36) + '<b>' + esc(c[1]) + '</b></a>';
    }).join('');
    function collect(o, out) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(function (x) { collect(x, out); }); return; }
      if (o.id && (o.name_ar || o.name) && /teamlogo/.test(o.logo || '')) out[o.id] = { id: o.id, name: o.name || '', ar: o.name_ar || o.name, logo: o.logo };
      Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') collect(o[k], out); });
    }
    function grid(list) {
      return list.map(function (t) {
        return '<a class="nat" href="team?tid=' + t.id + '&name=' + encodeURIComponent(t.name) + '">' + img(t.logo, 44) + '<span>' + esc(t.ar) + '</span></a>';
      }).join('');
    }
    $('arabNats').innerHTML = note('جارٍ التحميل…'); $('worldNats').innerHTML = note('جارٍ التحميل…');
    azStories().then(function (L) {
      var N = L.filter(function (n) { return n.category === 'منتخبات' || (n.tags || []).some(function (t) { return t.kind === 'national'; }); });
      if (N.length && $('natNews')) $('natNews').innerHTML = box('أخبار المنتخبات', '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">' + N.slice(0, 9).map(newsCard).join('') + '</div>');
    }).catch(function () {});
    Promise.all([10242, 11156, 329, 10197, 10608, 77].map(function (id) { return get('/tstandings?comp=' + id).catch(function () { return null; }); })).then(function (r) {
      var arab = {}, world = {};
      r.slice(0, 5).forEach(function (d) { collect(d, arab); });
      collect(r[5], world);
      var A = Object.keys(arab).map(function (k) { return arab[k]; }).filter(function (t) { return ARAB.indexOf(t.ar) >= 0; });
      A.sort(function (a, b) { return ARAB.indexOf(a.ar) - ARAB.indexOf(b.ar); });
      var W = Object.keys(world).map(function (k) { return world[k]; }).sort(function (a, b) { return a.ar < b.ar ? -1 : 1; });
      $('arabNats').innerHTML = A.length ? grid(A) : note('تعذّر جلب المنتخبات العربية الآن.');
      $('worldNats').innerHTML = W.length ? grid(W) : note('لم تُعلن قائمة منتخبات كأس العالم بعد.');
      $('wcCount').textContent = W.length ? '(' + W.length + ' منتخباً)' : '';
    });
  }



  // (22) إحصائيات متقدمة: xG، النقاط المتوقعة، الفارق عن المتوقع
  function xgView(comp) {
    var el = $('compXg'); if (!el) return;
    get('/extra?comp=' + comp + '&kind=xg').then(function (d) {
      var R = (d.rows || []).slice().sort(function (a, b) { return b.xg_diff - a.xg_diff; });
      if (!R.length || d.available === false) { el.innerHTML = note('لا تتوفر أرقام xG لهذه البطولة.'); return; }
      el.innerHTML = '<p class="muted" style="margin:0 0 10px;font-size:13px;line-height:1.8">الأهداف المتوقعة (xG) تقيس جودة الفرص: كم هدفاً «كان يجب» أن يسجّل الفريق أو يستقبل. الفارق بين النقاط الحقيقية والمتوقعة يكشف من يتفوق على أدائه ومن يظلمه الحظ.</p>' +
        '<div class="tbl-wrap"><table><thead><tr><th>#</th><th style="text-align:right">الفريق</th><th>لعب</th><th>xG له</th><th>xG عليه</th><th>فارق xG</th><th>النقاط المتوقعة</th><th>النقاط</th><th>الفارق</th></tr></thead><tbody>' +
        R.map(function (x, i) {
          var t = tteam({ id: x.team }), luck = x.pts - x.xpts;
          return '<tr><td>' + (i + 1) + '</td><td class="t"><span style="display:flex;align-items:center;gap:8px">' + img(t.logo, 20) + esc(t.ar || '') + '</span></td><td>' + x.played + '</td><td>' + x.xg_for.toFixed(1) + '</td><td>' + x.xg_against.toFixed(1) + '</td><td class="ltr">' + (x.xg_diff > 0 ? '+' : '') + x.xg_diff.toFixed(1) + '</td><td>' + x.xpts.toFixed(1) + '</td><td><b>' + x.pts + '</b></td><td class="ltr" style="color:' + (luck >= 2 ? 'var(--ok)' : luck <= -2 ? 'var(--bad)' : 'inherit') + '">' + (luck > 0 ? '+' : '') + luck.toFixed(1) + '</td></tr>';
        }).join('') + '</tbody></table></div><small class="muted">مرتبة حسب فارق xG · ' + (d.matches_counted || '') + ' مباراة محسوبة · عبر ' + CREDIT + '</small>';
    }).catch(function () { el.innerHTML = note('لا تتوفر أرقام xG لهذه البطولة.'); });
  }

  // (37) أرقام قياسية وسلاسل تاريخية للفرق قبل مبارياتها القادمة
  function factsView(comp) {
    var el = $('compFacts'); if (!el) return;
    Promise.all([get('/extra?comp=' + comp + '&kind=facts'), get('/extra?comp=' + comp + '&kind=fixtures').catch(function () { return {}; })]).then(function (r) {
      var F = r[0].matches || {}, fx = {}; (r[1].matches || []).forEach(function (m) { fx[m.id] = m; });
      var ids = Object.keys(F).filter(function (k) { return F[k] && F[k].length; }).sort(function (a, b) { return ((fx[a] || {}).kickoff_utc || '').localeCompare((fx[b] || {}).kickoff_utc || ''); });
      if (!ids.length) { el.innerHTML = note('لا تتوفر أرقام لهذه البطولة الآن.'); return; }
      el.innerHTML = (r[0].since ? '<p class="muted" style="margin:0 0 10px;font-size:13px">السجلات محسوبة منذ موسم ' + esc(r[0].since) + '</p>' : '') + ids.slice(0, 12).map(function (k) {
        var m = fx[k], head = m ? '<a href="match?id=tf' + k + '" style="display:flex;align-items:center;gap:8px;font-weight:700">' + img(m.home.logo, 22) + esc(m.home.name_ar || m.home.name) + ' <small class="muted">ضد</small> ' + esc(m.away.name_ar || m.away.name) + img(m.away.logo, 22) + '<small class="muted" style="margin-inline-start:auto">' + new Date(m.kickoff_utc).toLocaleDateString('ar', { weekday: 'short', day: 'numeric', month: 'short' }) + '</small></a>' : '';
        return '<div class="card" style="margin-bottom:10px">' + head + '<ul class="facts">' + F[k].filter(function (f) { return f.text_ar; }).slice(0, 5).map(function (f) {
          return '<li' + (f.record_at_stake ? ' class="stake"' : '') + '>' + (f.record_at_stake ? '<b class="tag" style="background:var(--gold);color:#0B0E12">رقم قياسي مهدد</b> ' : '') + esc(f.text_ar) + '</li>';
        }).join('') + '</ul></div>';
      }).join('') + '<small class="muted">عبر ' + CREDIT + '</small>';
    }).catch(function () { el.innerHTML = note('لا تتوفر أرقام لهذه البطولة الآن.'); });
  }

  // (25) مسار الترتيب جولة بجولة (رسم بياني)
  var BUMP_COLORS = ['#C7F36B', '#C7F36B', '#4FB0E0', '#7BD389', '#B07BE0', '#F08A4B'];
  function bumpView(comp) {
    var el = $('compBump'); if (!el) return;
    get('/extra?comp=' + comp + '&kind=bump').then(function (d) {
      var ids = Object.keys(d.positions || {}), R = d.rounds || [];
      if (!ids.length || R.length < 2) { el.innerHTML = note('لا يتوفر مسار الترتيب لهذه البطولة بعد.'); return; }
      var N = ids.length, last = function (id) { var p = d.positions[id]; return p[p.length - 1]; };
      ids.sort(function (a, b) { return last(a) - last(b); });
      var sel = ids.slice(0, 4);
      function draw() {
        var W = 640, H = 28 + N * 22, pl = 30, pr = 12, step = (W - pl - pr) / (R.length - 1);
        var X = function (i) { return W - pl - i * step; }, Y = function (p) { return 14 + (p - 1) * 22; };   // من اليمين لليسار
        var g = '';
        for (var p = 1; p <= N; p++) g += '<text x="' + (W - 6) + '" y="' + (Y(p) + 4) + '" font-size="10" fill="currentColor" opacity=".5" text-anchor="end">' + p + '</text>';
        R.forEach(function (r, i) { g += '<text x="' + X(i) + '" y="' + (H - 2) + '" font-size="10" fill="currentColor" opacity=".5" text-anchor="middle">' + r + '</text>'; });
        ids.forEach(function (id) {
          var k = sel.indexOf(id), pts = d.positions[id].map(function (p, i) { return p ? X(i) + ',' + Y(p) : null; }).filter(Boolean).join(' ');
          g += '<polyline points="' + pts + '" fill="none" stroke="' + (k >= 0 ? BUMP_COLORS[k] : 'currentColor') + '" stroke-width="' + (k >= 0 ? 3 : 1) + '" opacity="' + (k >= 0 ? 1 : .15) + '" stroke-linejoin="round"/>';
        });
        var legend = ids.map(function (id) {
          var t = tteam({ id: id }), k = sel.indexOf(id);
          return '<button type="button" class="pill' + (k >= 0 ? ' on' : '') + '" data-t="' + id + '"' + (k >= 0 ? ' style="border-color:' + BUMP_COLORS[k] + '"' : '') + '>' + img(t.logo, 16) + ' ' + esc(t.ar || '') + ' <small class="muted">' + last(id) + '</small></button>';
        }).join('');
        el.innerHTML = '<div class="bump"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="مسار الترتيب">' + g + '</svg></div><p class="muted" style="font-size:13px;margin:8px 0">اختر حتى 6 فرق لإبراز مسارها (الجولة الأولى يميناً):</p><div class="bump-legend">' + legend + '</div>';
        el.querySelector('.bump-legend').onclick = function (e) {
          var b = e.target.closest('[data-t]'); if (!b) return;
          var id = b.dataset.t, k = sel.indexOf(id);
          if (k >= 0) sel.splice(k, 1); else { if (sel.length >= 6) sel.shift(); sel.push(id); }
          draw();
        };
      }
      draw();
    }).catch(function () { el.innerHTML = note('لا يتوفر مسار الترتيب لهذه البطولة بعد.'); });
  }

  // (27) أسماء عربية للملاعب والمدربين من ويكي داتا (تظهر بالإنجليزية ثم تُستبدل إن وُجد اسم عربي)
  var LBC = {};
  function lbl(kind, name) { return name ? '<span class="ltr" data-lbl="' + kind + '" data-n="' + esc(name) + '">' + esc(name) + '</span>' : ''; }
  function fillLabels(root) {
    if (!U.API) return;
    (root || document).querySelectorAll('[data-lbl]').forEach(function (el) {
      var k = el.getAttribute('data-lbl'), n = el.getAttribute('data-n'), key = k + '|' + n; el.removeAttribute('data-lbl');
      (LBC[key] = LBC[key] || get('/label?kind=' + k + '&name=' + encodeURIComponent(n)).catch(function () { return {}; })).then(function (d) {
        if (d && d.ar) { el.textContent = d.ar; el.classList.remove('ltr'); el.title = n; }
      });
    });
  }
  if (window.MutationObserver) new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (x) { if (x.nodeType === 1 && (x.hasAttribute('data-lbl') || x.querySelector('[data-lbl]'))) fillLabels(x.parentNode || x); }); }); }).observe(document.documentElement, { childList: true, subtree: true });

  // خلفية بطاقة الخبر: صورة ملعب صاحب الأرض من ويكيميديا كومنز (رخص حرة) — صورة مختلفة لكل مباراة
  var SCN = {};
  function fillScenes(root) {
    if (!U.API) return;
    (root || document).querySelectorAll('[data-scene]').forEach(function (el) {
      var id = el.getAttribute('data-scene'); el.removeAttribute('data-scene'); if (!id) return;
      (SCN[id] = SCN[id] || get('/scene?id=' + id).catch(function () { return {}; })).then(function (d) {
        if (!d || !d.image) return;
        var src = el.classList.contains('big') ? d.image : d.image.replace('width=900', 'width=600');
        var im = new Image(); im.referrerPolicy = 'no-referrer';
        im.onload = function () {
          el.style.backgroundImage = 'linear-gradient(180deg,rgba(42,8,18,.55),rgba(42,8,18,.88)),url("' + src + '")';
          el.classList.add('has-scene');
          if (d.stadium && !el.querySelector('.az-cap')) el.insertAdjacentHTML('beforeend', '<small class="az-cap">' + esc(d.stadium) + ' · ويكيميديا كومنز</small>');
        };
        im.src = src;
      });
    });
  }
  if (window.MutationObserver) new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (x) { if (x.nodeType === 1 && (x.hasAttribute('data-scene') || x.querySelector('[data-scene]'))) fillScenes(x.parentNode || x); if (x.nodeType === 1 && x.querySelector && x.querySelector('.az-art [data-pp]')) lazyPhotos(x); }); }); }).observe(document.documentElement, { childList: true, subtree: true });

  // صور اللاعبين في القوائم (ويكيميديا كومنز) — تُجلب بعد ظهور القائمة
  var PPC = {};
  function lazyPhotos(root) {
    (root || document).querySelectorAll('[data-pp]').forEach(function (el) {
      var id = el.getAttribute('data-pp'); el.removeAttribute('data-pp');
      (PPC[id] = PPC[id] || get('/pphoto?id=' + id).catch(function () { return {}; })).then(function (d) {
        if (d && d.image) el.innerHTML = '<img src="' + esc(d.image.replace('width=330', /xl|big/.test(el.className) ? 'width=260' : 'width=80')) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode && this.parentNode.remove()">';
        else el.remove();
      });
    });
  }

  var LEAGUES = [[47, 'الإنجليزي'], [87, 'الإسباني'], [55, 'الإيطالي'], [54, 'الألماني'], [53, 'الفرنسي'], [42, 'أبطال أوروبا'], [536, 'السعودي'], [519, 'المصري'], [538, 'الإماراتي'], [535, 'القطري'], [530, 'المغربي'], [544, 'التونسي'], [516, 'الجزائري'], [524, 'العراقي'], [529, 'الكويتي']];
  function leagueChips(elId, cur, onPick) {
    var el = $(elId);
    el.innerHTML = LEAGUES.map(function (l) { return '<button type="button" class="pill' + (l[0] === cur ? ' on' : '') + '" data-l="' + l[0] + '">' + l[1] + '</button>'; }).join('');
    el.onclick = function (e) { var b = e.target.closest('[data-l]'); if (!b) return; el.querySelectorAll('.pill').forEach(function (x) { x.classList.toggle('on', x === b); }); history.replaceState(null, '', '?l=' + b.dataset.l); onPick(+b.dataset.l); };
  }

  // (14) الحكام
  function refereesPage() {
    var cur = +q('l') || 47, out = $('refs');
    function load(comp) {
      out.innerHTML = note('جارٍ التحميل…');
      get('/extra?comp=' + comp + '&kind=referees').then(function (d) {
        var R = (d.referees || []).filter(function (r) { return r.matches > 0; }).sort(function (a, b) { return b.matches - a.matches; });
        if (!R.length) { out.innerHTML = note('لا تتوفر بيانات الحكام لهذه البطولة بعد.'); return; }
        var maxY = Math.max.apply(null, R.map(function (r) { return r.yellow_per_match || 0; }));
        out.innerHTML = '<p class="muted" style="margin:0 0 10px;font-size:13px">موسم ' + esc(d.season || '') + ' · ' + (d.matches_counted || 0) + ' مباراة محسوبة</p><div class="tbl-wrap"><table><thead><tr><th style="text-align:right">الحكم</th><th>المباريات</th><th>صفراء/مباراة</th><th>بطاقات حمراء</th><th>ركلات جزاء</th><th>تدخلات VAR</th></tr></thead><tbody>' +
          R.map(function (r) {
            var ypm = r.yellow_per_match != null ? r.yellow_per_match : (r.matches ? r.yellow / r.matches : 0);
            return '<tr><td class="t"><span style="display:flex;align-items:center;gap:8px"><b>' + refName(r.name) + '</b>' + (r.country ? '<small class="chip ltr">' + esc(r.country) + '</small>' : '') + (r.foreign ? '<small class="tag">أجنبي</small>' : '') + '</span></td>' +
              '<td>' + r.matches + '</td><td><span class="ybar"><i style="width:' + Math.round(100 * ypm / (maxY || 1)) + '%"></i></span> ' + ypm.toFixed(2) + '</td><td>' + (r.red || 0) + '</td><td>' + (r.penalties || 0) + '</td><td>' + (r['var'] || 0) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }).catch(function () { out.innerHTML = note('تعذّر جلب بيانات الحكام الآن.'); });
    }
    leagueChips('refLeagues', cur, load); load(cur);
  }

  // (17) الملاعب والجماهير
  function crowdsPage() {
    var cur = +q('l') || 47, out = $('crowds');
    function load(comp) {
      out.innerHTML = note('جارٍ التحميل…');
      U.loadNames().then(function () { return get('/extra?comp=' + comp + '&kind=attendance'); }).then(function (d) {
        var T = (d.teams || []).slice().sort(function (a, b) { return b.avg - a.avg; });
        if (!T.length) { out.innerHTML = note('لا تتوفر أرقام الحضور لهذه البطولة.'); return; }
        var top = T[0].avg || 1;
        out.innerHTML = '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:14px">' +
          '<div class="kpi"><small>متوسط الحضور</small><b>' + (d.avg || 0).toLocaleString('en') + '</b></div><div class="kpi"><small>إجمالي الجماهير</small><b>' + (d.total || 0).toLocaleString('en') + '</b></div><div class="kpi"><small>المباريات</small><b>' + (d.matches || 0) + '</b></div></div>' +
          T.map(function (x, i) {
            var t = tteam({ id: x.team });
            return '<a class="lrow" href="team?tid=' + x.team + '&name=' + encodeURIComponent(t.name || '') + '"><b class="muted" style="width:26px">' + (i + 1) + '</b>' + img(t.logo, 26) +
              '<span style="flex:1;display:flex;flex-direction:column;gap:4px"><b>' + esc(t.ar || '') + '</b><span class="cbar"><i style="width:' + Math.round(100 * x.avg / top) + '%"></i></span></span>' +
              '<span style="text-align:left"><b class="ltr">' + x.avg.toLocaleString('en') + '</b><br><small class="muted">الأعلى ' + (x.max || 0).toLocaleString('en') + '</small></span></a>';
          }).join('') + '<small class="muted">أرقام الحضور في ملعب كل نادٍ هذا الموسم عبر ' + CREDIT + '</small>';
      }).catch(function () { out.innerHTML = note('تعذّر جلب أرقام الحضور الآن.'); });
    }
    leagueChips('crowdLeagues', cur, load); load(cur);
  }

  // (15) في مثل هذا اليوم: نجوم وُلدوا اليوم
  function bornCards(list, n) {
    var y = new Date().getFullYear();
    return list.slice(0, n).map(function (p) {
      var age = y - +p.born.slice(0, 4);
      return '<a class="born" href="player?wd=' + p.qid + '">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'">' : '<span class="avatar" style="width:72px;height:72px;font-size:26px">' + esc(p.name.charAt(0)) + '</span>') +
        '<b' + (p.ar ? '' : ' class="ltr"') + '>' + esc(p.name) + '</b><small class="muted">' + (p.nat ? esc(p.nat) + ' · ' : '') + 'مواليد ' + p.born.slice(0, 4) + ' (' + age + ' عاماً)</small></a>';
    }).join('');
  }
  function historyPage() {
    var out = $('born');
    var d = new Date(Date.now() + 4 * 3600e3);
    $('hDate').textContent = d.toLocaleDateString('ar', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    get('/onthisday').then(function (r) {
      out.innerHTML = r.players.length ? bornCards(r.players, 16) : note('لا نتائج لهذا اليوم.');
    }).catch(function () { out.innerHTML = note('تعذّر الجلب الآن.'); });
  }
  function homeHistory() {
    var out = $('bornHome'); if (!out) return;
    get('/onthisday').then(function (r) { out.innerHTML = bornCards(r.players.filter(function (p) { return p.image; }), 4); }).catch(function () { out.closest('section').remove(); });
  }

  // (16) المقارنة: لاعب ضد لاعب
  function comparePage() {
    var IDX = null, slots = [null, null];
    function nz(s) { return String(s || '').normalize('NFKD').replace(/[̀-ًͯ-ْ]/g, '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim(); }
    var ready = Promise.all([U.loadNames(), loadPlayers(), get('/search')]).then(function (r) {
      IDX = (r[2].players || []).map(function (p) { var ar = PNAMES[p[0]] || ''; return { id: p[0], en: p[1], ar: ar, team: p[2], s: nz(p[1] + ' ' + ar) }; });
    });
    [0, 1].forEach(function (k) {
      var inp = $('cIn' + k), dd = $('cDd' + k);
      inp.addEventListener('input', function () {
        var v = nz(inp.value); if (v.length < 2) { dd.innerHTML = ''; return; }
        ready.then(function () {
          var res = IDX.filter(function (p) { return p.s.indexOf(v) >= 0; }).slice(0, 6);
          dd.innerHTML = res.map(function (p) { var t = tteam({ id: p.team }); return '<button type="button" data-id="' + p.id + '">' + img(t.logo, 18) + esc(p.ar || p.en) + ' <small class="muted">' + esc(t.ar || '') + '</small></button>'; }).join('') || '<small class="muted">لا نتائج</small>';
        });
      });
      dd.addEventListener('click', function (e) { var b = e.target.closest('[data-id]'); if (!b) return; dd.innerHTML = ''; pick(k, b.dataset.id); });
    });
    function pick(k, id) {
      $('cIn' + k).value = '';
      get('/player?id=' + id).then(function (p) { slots[k] = p; render(); var a = slots[0] && slots[0].id, b = slots[1] && slots[1].id; history.replaceState(null, '', '?a=' + (a || '') + '&b=' + (b || '')); });
    }
    function render() {
      var A = slots[0], B = slots[1];
      [A, B].forEach(function (p, k) {
        var el = $('cHead' + k);
        if (!p) { el.innerHTML = '<span class="muted">اختر لاعباً</span>'; return; }
        var t = tteam({ id: p.team }), n = (PNAMES && PNAMES[p.id]) || p.name;
        var age = p.dob ? Math.floor((Date.now() - new Date(p.dob)) / 31557600000) : null;
        el.innerHTML = '<span class="pp big" data-pp="' + p.id + '"></span><a href="player?id=' + p.id + '"><b>' + esc(n) + '</b></a><small class="muted">' + img(t.logo, 16) + ' ' + esc(t.ar || '') + (age ? ' · ' + age + ' عاماً' : '') + '</small>';
      });
      lazyPhotos($('cHeads'));
      if (!A || !B) { $('cRows').innerHTML = ''; return; }
      var rows = [['المباريات', A.matches.length, B.matches.length], ['الدقائق', A.minutes, B.minutes], ['الأهداف', A.goals, B.goals], ['صناعة الأهداف', A.assists, B.assists],
        ['الأهداف + الصناعة', (A.goals || 0) + (A.assists || 0), (B.goals || 0) + (B.assists || 0)], ['التسديدات', A.shots, B.shots], ['الفرص المصنوعة', A.chances, B.chances], ['التقييم', A.rating, B.rating]];
      $('cRows').innerHTML = rows.map(function (r) {
        var a = +r[1] || 0, b = +r[2] || 0, tot = a + b || 1;
        return '<div class="cmp-row"><b class="' + (a > b ? 'win' : '') + '">' + (r[1] == null ? '—' : r[1]) + '</b><span><small>' + r[0] + '</small><span class="cmp-bar"><i style="width:' + Math.round(100 * a / tot) + '%"></i><i style="width:' + Math.round(100 * b / tot) + '%"></i></span></span><b class="' + (b > a ? 'win' : '') + '">' + (r[2] == null ? '—' : r[2]) + '</b></div>';
      }).join('') + '<small class="muted">أرقام هذا الموسم في كل البطولات عبر ' + CREDIT + '</small>' + AZ.shareBar('مقارنة: ' + ((PNAMES[A.id]) || A.name) + ' ضد ' + ((PNAMES[B.id]) || B.name), location.href);
    }
    render();
    AZ.tabs($('cMode'), ['لاعب ضد لاعب', 'فريق ضد فريق'], function (i) { $('cPlayers').hidden = i !== 0; $('cTeams').hidden = i !== 1; if (i === 1) teamCompare(); });
    if (q('ta')) { $('cMode').querySelectorAll('.tab')[1].click(); return; }
    ready.then(function () { pick(0, q('a') || '1083323'); pick(1, q('b') || '1467236'); });
  }

  // (24) فريق ضد فريق: الأرقام هذا الموسم والمواجهات المباشرة
  var TC = { started: false };
  function teamCompare() {
    if (TC.started) return; TC.started = true;
    var comp = +q('tl') || 47;
    function loadComp(c) {
      comp = c; $('tOut').innerHTML = note('جارٍ التحميل…');
      U.loadNames().then(function () {
        return Promise.all([get('/tstandings?comp=' + c), get('/extra?comp=' + c + '&kind=xg').catch(function () { return {}; }), get('/extra?comp=' + c + '&kind=attendance').catch(function () { return {}; }), get('/extra?comp=' + c + '&kind=fixtures').catch(function () { return {}; })]);
      }).then(function (r) {
        var rows = []; (r[0].groups || []).forEach(function (g) { rows = rows.concat(g.rows); });
        if (rows.length < 2) { $('tOut').innerHTML = note('لا يتوفر ترتيب لهذه البطولة.'); return; }
        TC.rows = rows; TC.xg = {}; (r[1].rows || []).forEach(function (x) { TC.xg[x.team] = x; });
        TC.att = {}; (r[2].teams || []).forEach(function (x) { TC.att[x.team] = x; }); TC.fx = r[3].matches || [];
        var opts = rows.map(function (x) { return '<option value="' + x.team.id + '">' + esc(x.team.name_ar || x.team.name) + '</option>'; }).join('');
        $('tA').innerHTML = opts; $('tB').innerHTML = opts;
        var a = q('ta') && rows.some(function (x) { return String(x.team.id) === q('ta'); }) ? q('ta') : rows[0].team.id, b = q('tb') && rows.some(function (x) { return String(x.team.id) === q('tb'); }) ? q('tb') : rows[1].team.id;
        $('tA').value = a; $('tB').value = b; show();
      }).catch(function () { $('tOut').innerHTML = note('تعذّر جلب بيانات البطولة الآن.'); });
    }
    function show() {
      var A = +$('tA').value, B = +$('tB').value;
      history.replaceState(null, '', '?tl=' + comp + '&ta=' + A + '&tb=' + B);
      var ra = TC.rows.find(function (x) { return x.team.id === A; }), rb = TC.rows.find(function (x) { return x.team.id === B; });
      var xa = TC.xg[A] || {}, xb = TC.xg[B] || {}, aa = TC.att[A] || {}, ab = TC.att[B] || {};
      var head = function (r) { return '<div class="cmp-head" style="min-height:0">' + img(r.team.logo, 64) + '<b>' + esc(r.team.name_ar || r.team.name) + '</b><small class="muted">المركز ' + r.rank + '</small></div>'; };
      // أقل أفضل: المركز والأهداف عليه وxG عليه
      var L = [['النقاط', ra.pts, rb.pts], ['الفوز', ra.w, rb.w], ['التعادل', ra.d, rb.d, 0], ['الخسارة', ra.l, rb.l, -1], ['الأهداف له', ra.gf, rb.gf], ['الأهداف عليه', ra.ga, rb.ga, -1], ['فارق الأهداف', ra.gd, rb.gd],
        ['xG له', xa.xg_for, xb.xg_for], ['xG عليه', xa.xg_against, xb.xg_against, -1], ['النقاط المتوقعة', xa.xpts, xb.xpts], ['متوسط الحضور', aa.avg, ab.avg]];
      var rowsH = L.filter(function (r) { return r[1] != null && r[2] != null; }).map(function (r) {
        var a = +r[1], b = +r[2], dir = r[3] == null ? 1 : r[3], wa = dir > 0 ? a > b : dir < 0 ? a < b : false, wb = dir > 0 ? b > a : dir < 0 ? b < a : false;
        var fa = typeof r[1] === 'number' && r[1] % 1 ? r[1].toFixed(1) : (r[0] === 'متوسط الحضور' ? a.toLocaleString('en') : r[1]), fb = typeof r[2] === 'number' && r[2] % 1 ? r[2].toFixed(1) : (r[0] === 'متوسط الحضور' ? b.toLocaleString('en') : r[2]);
        var tot = Math.abs(a) + Math.abs(b) || 1;
        return '<div class="cmp-row"><b class="' + (wa ? 'win' : '') + '">' + fa + '</b><span><small>' + r[0] + '</small><span class="cmp-bar"><i style="width:' + Math.round(100 * Math.abs(a) / tot) + '%"></i><i style="width:' + Math.round(100 * Math.abs(b) / tot) + '%"></i></span></span><b class="' + (wb ? 'win' : '') + '">' + fb + '</b></div>';
      }).join('');
      var form = function (r) { return (Array.isArray(r.form) ? r.form : String(r.form || '').split('')).slice(-5).map(function (c) { return '<i class="f f' + c + '">' + ({ W: 'ف', D: 'ت', L: 'خ' }[c] || c) + '</i>'; }).join(''); };
      var meet = TC.fx.filter(function (m) { return (m.home.id === A && m.away.id === B) || (m.home.id === B && m.away.id === A); });
      var meetH = meet.length ? meet.map(function (m) {
        var done = m.status === 'finished';
        return '<a class="lrow" href="match?id=tf' + m.id + '"><small class="muted" style="width:90px">' + esc(m.round_ar || '') + '</small><span style="flex:1">' + esc(m.home.name_ar || m.home.name) + ' <b class="ltr score">' + (done ? m.score.away + ' - ' + m.score.home : U.hm(m.kickoff_utc)) + '</b> ' + esc(m.away.name_ar || m.away.name) + '</span><small class="muted">' + (done ? 'انتهت' : new Date(m.kickoff_utc).toLocaleDateString('ar', { day: 'numeric', month: 'long' })) + '</small></a>';
      }).join('') : note('لم يلتقِ الفريقان في هذه البطولة هذا الموسم بعد.');
      $('tOut').innerHTML = '<div class="cmp-heads">' + head(ra) + head(rb) + '</div><div class="cmp-heads" style="justify-items:center;margin:6px 0 10px"><span class="form">' + form(ra) + '</span><span class="form">' + form(rb) + '</span></div>' + rowsH +
        '<h3 style="font-size:16px;margin:16px 0 8px">المواجهات المباشرة هذا الموسم</h3>' + meetH + '<small class="muted">الأرقام عبر ' + CREDIT + '</small>' + AZ.shareBar('مقارنة: ' + (ra.team.name_ar || ra.team.name) + ' ضد ' + (rb.team.name_ar || rb.team.name), location.href);
    }
    $('tA').onchange = show; $('tB').onchange = show;
    leagueChips('tLeagues', comp, function (c) { history.replaceState(null, '', '?tl=' + c); loadComp(c); });
    loadComp(comp);
  }

  // (35) اعرف اللاعب من أرقامه
  function guessPage() {
    var main = $('gMain'), score = 0, total = 0, pool = [];
    var comps = [47, 87, 55, 54, 53, 536];
    function load() {
      main.innerHTML = note('جارٍ تجهيز اللعبة…');
      Promise.all([U.loadNames(), loadPlayers()].concat(comps.map(function (c) { return get('/players?comp=' + c).catch(function () { return null; }); }))).then(function (r) {
        r.slice(2).forEach(function (pl, i) { if (!pl) return; (pl.lists.goals_assists || pl.lists.goals || []).slice(0, 15).forEach(function (x) { if (x.id && !pool.some(function (y) { return y.id === x.id; })) pool.push({ id: x.id, name: x.name, team: x.team, comp: comps[i], ga: x.value, matches: x.matches, minutes: x.minutes, g: (pl.lists.goals.find(function (y) { return y.id === x.id; }) || {}).value || 0, a: (pl.lists.assists.find(function (y) { return y.id === x.id; }) || {}).value || 0 }); }); });
        pool = pool.filter(function (p) { return PNAMES && PNAMES[p.id]; });   // لاعبون بأسماء عربية فقط
        if (pool.length < 8) { main.innerHTML = note('تعذّر تجهيز اللعبة الآن.'); return; }
        round();
      });
    }
    function rnd(n) { return Math.floor(Math.random() * n); }
    function round() {
      var ans = pool[rnd(pool.length)], opts = [ans];
      var same = pool.filter(function (p) { return p.comp === ans.comp && p.id !== ans.id; });
      while (opts.length < 4 && same.length) opts.push(same.splice(rnd(same.length), 1)[0]);
      while (opts.length < 4) { var x = pool[rnd(pool.length)]; if (opts.indexOf(x) < 0) opts.push(x); }
      opts.sort(function () { return Math.random() - .5; });
      var nm = function (p) { return (PNAMES && PNAMES[p.id]) || p.name; };
      var lname = (TIFO_COMPS.find(function (c) { return c[0] === ans.comp; }) || [0, ''])[1];
      main.innerHTML = '<div class="box" style="display:flex;flex-direction:column;gap:12px"><div class="sec-h" style="margin:0"><h2 style="font-size:18px">من هذا اللاعب؟</h2><b class="chip">نقاطك ' + score + ' / ' + total + '</b></div>' +
        '<p class="muted" style="margin:0">لاعب في ' + esc(lname) + ' هذا الموسم:</p>' +
        '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px"><div class="kpi"><small>الأهداف</small><b>' + ans.g + '</b></div><div class="kpi"><small>صناعة الأهداف</small><b>' + ans.a + '</b></div>' +
        (ans.matches ? '<div class="kpi"><small>المباريات</small><b>' + ans.matches + '</b></div>' : '') + (ans.minutes ? '<div class="kpi"><small>الدقائق</small><b>' + ans.minutes + '</b></div>' : '') + '</div>' +
        '<div class="guess-opts">' + opts.map(function (p) { return '<button type="button" class="opt" data-g="' + p.id + '">' + esc(nm(p)) + '</button>'; }).join('') + '</div><div id="gRes"></div></div>';
      main.querySelector('.guess-opts').onclick = function (e) {
        var b = e.target.closest('[data-g]'); if (!b || main.querySelector('.opt.right')) return;
        total++; var ok = +b.dataset.g === ans.id; if (ok) score++;
        main.querySelectorAll('.opt').forEach(function (x) { if (+x.dataset.g === ans.id) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        var t = tteam(ans.team || {});
        $('gRes').innerHTML = '<div class="card" style="display:flex;align-items:center;gap:12px"><span class="pp big" data-pp="' + ans.id + '"></span><span style="flex:1"><b>' + (ok ? 'إجابة صحيحة! ' : 'الإجابة: ') + esc(nm(ans)) + '</b><br><small class="muted">' + img(t.logo, 16) + ' ' + esc(t.ar || '') + '</small></span><button type="button" class="btn" id="gNext">السؤال التالي ‹</button></div>';
        lazyPhotos($('gRes')); $('gNext').onclick = round;
      };
    }
    load();
  }

  // (38) عدّاد تنازلي لقمم الأسبوع
  function bigCountdown() {
    var el = $('bigCd'); if (!el || !U.API) return;
    Promise.all([U.loadNames(), get('/bigmatches')]).then(function (r) {
      var L = r[1].matches || [];
      if (!L.length) { el.closest('section').remove(); return; }
      var cn = function (c) { return (TIFO_COMPS.find(function (x) { return x[0] === c; }) || [0, ''])[1]; };
      el.innerHTML = L.map(function (m) {
        return '<a class="bigm" href="match?id=tf' + m.id + '" data-scene="' + m.home.id + '"><small class="az-comp">' + esc(cn(m.comp)) + (m.derby ? ' · ديربي' : '') + '</small>' +
          '<span class="bigm-row"><span>' + img(m.home.logo, 44) + '<b>' + esc(m.home.name) + '</b></span><b class="cd ltr" data-t="' + m.kickoff + '"></b><span>' + img(m.away.logo, 44) + '<b>' + esc(m.away.name) + '</b></span></span>' +
          '<small class="muted">' + new Date(m.kickoff).toLocaleString('ar', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '</small></a>';
      }).join('');
      function tick() {
        el.querySelectorAll('.cd').forEach(function (c) {
          var s = Math.max(0, Math.floor((new Date(c.dataset.t) - Date.now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60;
          var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
          c.innerHTML = s ? (d ? '<small class="cdd">بعد ' + (d === 1 ? 'يوم' : d === 2 ? 'يومين' : d + ' أيام') + ' و</small>' : '') + '<span class="ltr">' + p2(h) + ':' + p2(mi) + ':' + p2(se) + '</span>' : 'الآن';
        });
      }
      tick(); setInterval(tick, 1000);
    }).catch(function () { var s = el.closest('section'); if (s) s.remove(); });
  }

  // أخبار غرف الدوريات العربية: قسم مستقل في الرئيسية (الواجهة تبقى للدوريات الكبرى)
  function arabLeagueNews(id, limit) {
    var box_ = $(id); if (!box_) return;
    get('/articles?region=all').then(function (d) {
      var L = (d.articles || []).slice(0, limit || 6).map(function (a) { return { id: 'az-' + a.id, az: a.id, kind: 'az', title: a.title, image: a.image, card: a.card, tags: a.tags || [], at: a.at, category: a.category, source: { name: 'AZ SPORT', url: 'news?az=' + a.id } }; });
      if (!L.length) return;
      box_.innerHTML = L.map(newsCard).join(''); var sec = box_.closest('section'); if (sec) sec.hidden = false;
    }).catch(function () {});
  }
  // شاشة AZ SPORT في الرئيسية: أحدث حلقة منشورة من «حدث في مثل هذا اليوم» + حلقات «ذاكرة الكرة»
  var MEMORY_EPS = [{ href: 'memory-2.html', from: '2026-12-06T13:00:00Z', poster: 'assets/channel/memory/ep02t.jpg', show: 'ذاكرة الكرة', title: 'الحلقة 2: ليلة لوسيل — كيف توقفت سلسلة الأرجنتين؟', meta: 'لوسيل 2022 · 4 دقائق' }, { href: 'memory.html', poster: 'assets/channel/memory/ep01c.jpg', show: 'ذاكرة الكرة', title: 'الحلقة 1: تونس تكتب أول سطر في تاريخ كأس العرب', meta: 'بيروت 1963 · 3 دقائق' }];
  function homeVideos(id) {
    var box_ = $(id); if (!box_) return;
    var card = function (v, big) { return '<a class="vd-card' + (big ? ' big' : '') + '" href="' + esc(v.href) + '"><span class="vd-th"><img src="' + esc(v.poster) + '" alt="" loading="lazy"><i class="vd-play" aria-hidden="true"></i>' + (v.badge ? '<em class="vd-badge">' + esc(v.badge) + '</em>' : '') + '</span><span class="vd-tx"><small>' + esc(v.show) + '</small><b>' + esc(v.title) + '</b><span class="muted">' + esc(v.meta) + '</span></span></a>'; };
    var render = function (otd) {
      var L = (otd ? [otd] : []).concat(MEMORY_EPS.filter(function (e) { return !e.from || Date.now() >= Date.parse(e.from); }));
      box_.innerHTML = L.map(function (v, i) { return card(v, i === 0); }).join('') + '<a class="vd-more" href="videos.html"><b>كل برامج القناة</b><span class="muted">ذاكرة الكرة · حدث في مثل هذا اليوم · نشرات المباريات</span></a>';
      var sec = box_.closest('section'); if (sec) sec.hidden = false;
    };
    fetch('assets/channel/otd/episodes.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
      var now = Date.now(), pub = (d.episodes || []).filter(function (e) { return Date.parse(e.publish) <= now; });
      var e = pub[pub.length - 1];
      render(e ? { href: 'otd.html#' + e.date, poster: e.poster, show: 'حدث في مثل هذا اليوم', title: e.title, meta: e.duration + ' · ' + (e.items || []).length + ' أحداث', badge: 'جديد اليوم' } : null);
    }).catch(function () { render(null); });
  }
  window.AZPages = { homeVideos: homeVideos, arabLeagueNews: arabLeagueNews, tagNews: tagNews, bigCountdown: bigCountdown, guess: guessPage, referees: refereesPage, crowds: crowdsPage, history: historyPage, homeHistory: homeHistory, compare: comparePage, lazyPhotos: lazyPhotos, nations: nationsPage, predict: predictPage, fans: fansPage, homePred: homePredBox, reportDraft: reportDraft, videos: videosPage, hub: competitionsHub, article: article, arabs: arabs, transfers: transfersPage, match: matchPage, competition: competitionPage, team: teamPage, news: news, players: playersPage, player: playerPage };
})();
