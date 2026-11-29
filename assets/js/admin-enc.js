/* لوحة إدارة موسوعة AZ SPORT */
(function () {
  'use strict';
  var API = ((window.AZ_CONFIG && AZ_CONFIG.API_BASE) || '').replace(/\/$/, ''), PW = '';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(p, b) { return fetch(API + '/admin/enc/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin': PW }, body: JSON.stringify(b || {}) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); }); }
  function msg(t, ok) { var m = $('encMsg'); m.textContent = t; m.style.color = ok === false ? 'var(--bad)' : ok ? 'var(--ok)' : ''; }
  function when(iso) { return iso ? new Date(iso).toLocaleString('ar', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'; }
  var JS = { pending: ['لم يبدأ', 'mut'], running: ['قيد الاستيراد', 'warn'], done: ['مكتمل وفق المصادر المتاحة', 'ok'], failed: ['فشل — سيُعاد تلقائياً', 'warn'] };
  function load() {
    call('status').then(function (d) {
      var k = d.stats;
      $('encStats').innerHTML = [['البطولات', k.competitions], ['المواسم', k.seasons], ['الأندية', k.clubs], ['المنتخبات', k.national_teams], ['الإنجازات', k.achievements], ['الموثقة', k.verified], ['تحتاج مراجعة', k.review], ['تعارضات', k.conflicts], ['المصادر الفعالة', k.sources], ['آخر مزامنة', when(k.last_sync)]]
        .map(function (x) { return '<div class="kpi"><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></div>'; }).join('');
      $('encJobs').innerHTML = d.jobs.map(function (j) { var s = JS[j.status] || [j.status, 'mut']; return '<div class="rpa-row"><div style="flex:1;min-width:0"><b>' + esc(j.name || j.scope) + '</b><small class="muted" style="display:block">مواسم: ' + j.received + ' · معتمد: ' + j.accepted + ' · مراجعة: ' + j.review + ' · مرفوض: ' + j.rejected + (j.last_error ? ' · <span style="color:var(--bad)">' + esc(j.last_error) + '</span>' : '') + ' · ' + when(j.finished_at) + '</small></div><span class="rpa-st s-' + s[1] + '">' + s[0] + '</span><button class="btn ghost sm" data-run="' + esc(j.scope) + '">استورد الآن</button></div>'; }).join('');
      var R = d.conflicts.map(function (x) { return ['conflict', x]; }).concat(d.review.map(function (x) { return ['review', x]; }));
      $('encReview').innerHTML = R.length ? R.map(function (r) { var x = r[1]; return '<div class="rpa-row"><div style="flex:1;min-width:0"><b>' + (r[0] === 'conflict' ? 'تعارض' : 'مراجعة') + ': ' + esc(x.kind) + '</b><small class="muted" style="display:block;word-break:break-word">' + esc(x.ref) + ' — ' + esc(x.detail) + '</small></div><button class="btn sm" data-res="' + r[0] + '|' + x.id + '|approved">اعتماد</button><button class="btn ghost sm" data-res="' + r[0] + '|' + x.id + '|rejected">رفض</button></div>'; }).join('') : '<p class="muted">لا شيء بانتظار المراجعة. النظام لا يعرض المعلومات المتعارضة للزوار حتى تُحسم.</p>';
      $('encSources').innerHTML = d.sources.map(function (s) { return '<div class="rpa-row"><div style="flex:1"><b>' + esc(s.name) + '</b><small class="muted" style="display:block">' + esc(s.provides) + ' · الترخيص: ' + esc(s.license) + ' · ' + esc(s.terms) + ' · آخر جلب: ' + when(s.last_fetch) + '</small></div><span class="rpa-st s-' + (s.status === 'active' ? 'ok' : 'mut') + '">' + (s.status === 'active' ? 'فعّال' : 'مخطط') + '</span></div>'; }).join('');
      $('encLogs').innerHTML = d.logs.map(function (l) { return '<div style="padding:4px 0;border-bottom:1px solid var(--line)"><b style="color:' + (l.level === 'error' ? 'var(--bad)' : 'var(--tx2)') + '">' + when(l.at) + '</b> — ' + esc(l.msg) + '</div>'; }).join('') || 'لا عمليات بعد.';
    }).catch(function (e) { $('encStats').innerHTML = '<p style="color:var(--bad)">' + esc(e.message) + '</p>'; });
  }
  function run(scope, btn) { if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الاستيراد…'; } msg('جارٍ الاستيراد (قد يستغرق دقيقة)…'); call('run', scope ? { scope: scope } : {}).then(function (r) { msg(r.error ? 'خطأ: ' + r.error : r.skipped ? r.skipped : r.idle ? 'لا توجد مهام مستحقة الآن' : 'تم: ' + r.received + ' موسماً، ' + r.accepted + ' بطلاً', !r.error); load(); }).catch(function (e) { msg(e.message, false); load(); }); }
  function init(pw) {
    PW = pw; if (!$('encAdmin')) return; load();
    $('encRun').onclick = function () { run(null, null); };
    if (!$('encRefresh')) $('encRetry').insertAdjacentHTML('afterend', '<button class="btn ghost" type="button" id="encRefresh">تحديث كل البطولات تدريجياً</button>');
    $('encRefresh').onclick = function () { call('refresh').then(function () { msg('ستُحدَّث كل البطولات تلقائياً (بطولة كل ساعة) ✓', true); load(); }); };
    $('encRetry').onclick = function () { call('retry').then(function () { msg('أُعيدت جدولة المهام الفاشلة ✓', true); load(); }); };
    $('encJobs').addEventListener('click', function (e) { var b = e.target.closest('[data-run]'); if (b) run(b.dataset.run, b); });
    $('encReview').addEventListener('click', function (e) { var b = e.target.closest('[data-res]'); if (!b) return; var p = b.dataset.res.split('|'); call('resolve', { table: p[0], id: p[1], status: p[2] }).then(load).catch(function (x) { msg(x.message, false); }); });
  }
  window.AZEncAdmin = { init: init };
})();
