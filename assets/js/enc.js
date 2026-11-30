/* موسوعة AZ SPORT — البحث الفوري، وقسم «التاريخ والألقاب» في صفحة الفريق، ورابط البطولة */
(function () {
  'use strict';
  var API = ((window.AZ_CONFIG && AZ_CONFIG.API_BASE) || '').replace(/\/$/, '');
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var KIND = { competition: 'بطولة', club: 'نادٍ', national_team: 'منتخب', season: 'موسم', player: 'لاعب' };
  function hub() {
    var q = $('encQ'), box = $('encRes'), t = null; if (!q) return;
    q.addEventListener('input', function () {
      var v = q.value.trim(); clearTimeout(t); if (v.length < 2) { box.innerHTML = ''; return; }
      t = setTimeout(function () {
        fetch(API + '/enc/search?q=' + encodeURIComponent(v)).then(function (r) { return r.json(); }).then(function (d) {
          var R = d.results || [];
          box.innerHTML = R.length ? R.map(function (x) { return '<a role="option" href="' + esc(x.url) + '">' + (x.logo ? '<img src="' + esc(x.logo) + '" alt="" width="20" height="20">' : '<i class="enc-dot"></i>') + '<span>' + esc(x.name) + '</span><small>' + esc(KIND[x.kind] || '') + '</small></a>'; }).join('') : '<p class="muted" style="padding:10px 12px;margin:0">لا نتائج في الموسوعة بعد لهذا البحث.</p>';
        }).catch(function () {});
      }, 280);
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.enc-search')) box.innerHTML = ''; });
  }
  function team(id, tid) {
    var el = $(id); if (!el || !/^\d+$/.test(String(tid || ''))) return;
    fetch(API + '/enc/team?tid=' + tid).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.found) return;
      el.hidden = false;
      if (!(d.titles || []).length) { el.innerHTML = '<a class="rp-banner" href="' + esc(d.url) + '"><span class="rp-badge b-pre">موسوعة AZ SPORT</span><b>' + esc(d.name || '') + ' في الموسوعة</b>' + (d.founded ? '<small class="muted">تأسس عام ' + esc(d.founded) + '</small>' : '') + '</a>'; return; }
      el.innerHTML = '<div class="sec-h" style="margin:0 0 10px"><h2 style="font-size:18px">التاريخ والألقاب</h2><a href="' + esc(d.url) + '">الملف الكامل في الموسوعة</a></div>' +
        '<div class="enc-mini">' + d.titles.map(function (g) { return '<a href="/encyclopedia/competition/' + esc(g.slug) + '"><b>' + g.champion.length + '</b><span>' + esc(g.comp) + '</span>' + (g.runner_up.length ? '<small>وصيف ' + g.runner_up.length + '</small>' : '') + '</a>'; }).join('') + '</div>' +
        '<small class="muted">' + (d.founded ? 'تأسس عام ' + esc(d.founded) + ' · ' : '') + (d.stadium ? 'الملعب: ' + esc(d.stadium) + ' · ' : '') + 'المصدر: Wikidata</small>';
    }).catch(function () {});
  }
  function comp(id, tifoId) {
    var el = $(id); if (!el || !tifoId) return;
    fetch(API + '/enc/comp?tifo=' + tifoId).then(function (r) { return r.json(); }).then(function (d) { if (!d.url) return; el.hidden = false; el.innerHTML = '<a class="rp-banner" href="' + esc(d.url) + '"><span class="rp-badge b-pre">موسوعة AZ SPORT</span><b>تاريخ البطولة: كل النسخ والأبطال والأكثر تتويجاً</b><span aria-hidden="true">←</span></a>'; }).catch(function () {});
  }
  window.AZEnc = { hub: hub, team: team, comp: comp };
})();
