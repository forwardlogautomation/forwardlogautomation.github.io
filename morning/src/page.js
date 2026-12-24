/* ---------- the page ---------- */
var S = { home: null, proj: {}, err: {}, day: '', busy: false };
var LABEL = { ok: ['ok', 'OK'], check: ['bad', 'Check'], idle: ['', 'Not running'], wait: ['warn', 'Waiting'] }, ORDER = { check: 0, wait: 1, ok: 2, idle: 3 };
function nowMy() { return my(new Date().toISOString()); }
function yesterday() { return plusDays(nowMy().day, -1); }
/* one row per sorter: a project with two sorters gets two rows */
function rows(day) {
  var now = nowMy(), out = [];
  S.home.projects.filter(function (p) { return p.setUp; }).forEach(function (p) {
    var d = S.proj[p.key]; if (!d) return;
    var names = (d.project.sites || []).filter(function (s) { return d.reports.some(function (r) { return r.site === s; }); });
    if (!names.length) names = [p.name];
    names.forEach(function (s) {
      var reps = names.length > 1 ? d.reports.filter(function (r) { return r.site === s; }) : d.reports, t = dayTable(reps);
      out.push({ key: p.key, name: p.name, sys: names.length > 1 ? s : solution(p.sub, p.name), t: t, res: check(t, day, now, p.online) });
    });
  });
  return settle(out, day).sort(function (a, b) { return ORDER[a.res.state] - ORDER[b.res.state] || (a.name < b.name ? -1 : 1); });
}
function dayName(d) { return DOW[wday(d)] + ' ' + (+d.slice(8)) + ' ' + MON[+d.slice(5, 7) - 1]; }
function headline(list) {
  var c = list.filter(function (r) { return r.res.state === 'check'; }).length, w = list.filter(function (r) { return r.res.state === 'wait'; }).length;
  if (c) return c + ' of ' + list.length + (c === 1 ? ' sorters needs a look' : ' sorters need a look');
  if (w) return 'Waiting for ' + w + (w === 1 ? ' site PC' : ' site PCs');
  return list.some(function (r) { return r.res.state === 'ok'; }) ? 'All sorters look normal' : 'No sorter was running';
}
function dec(v) { return v === null || v === undefined ? '–' : (Math.round(v * 10) / 10).toFixed(1) + '%'; }
function draw() {
  if (!S.home) return;
  var last = yesterday(), day = S.day || last, list = rows(day), first = list.map(function (r) { return Object.keys(r.t).sort()[0]; }).filter(String).sort()[0] || day;
  var loading = S.home.projects.filter(function (p) { return p.setUp && !S.proj[p.key] && !S.err[p.key]; }), failed = S.home.projects.filter(function (p) { return S.err[p.key] && !S.proj[p.key]; });
  var total = list.reduce(function (a, r) { return a + (r.res.x ? r.res.x.sorted : 0); }, 0);
  document.title = headline(list) + ' · ' + APP_TITLE + ' · Forwardlog';
  var h = '<div class="sumr"><div class="tx"><h2>' + (list.length ? headline(list) : 'Loading the sites…') + '</h2><p>' + (day === last ? 'Yesterday, ' : '') + dayName(day) + ' · ' + n0(total) + ' pcs sorted</p></div>' +
    '<div class="dn"><button type="button" id="pv" aria-label="Day before"' + (day <= first ? ' disabled' : '') + '>←</button><button type="button" id="nx" aria-label="Day after"' + (day >= last ? ' disabled' : '') + '>→</button></div>' +
    '<button class="btn sec" type="button" id="cp"' + (list.length ? '' : ' disabled') + '>Copy for WhatsApp</button></div>';
  h += list.map(row).join('');
  if (loading.length && list.length) h += '<div class="empty">Loading ' + esc(loading.map(function (p) { return p.name; }).join(', ')) + '…</div>';
  if (failed.length) h += '<div class="empty">Could not load ' + esc(failed.map(function (p) { return p.name; }).join(', ')) + '. Refresh to try again.</div>';
  var off = S.home.projects.filter(function (p) { return !p.setUp; }).map(function (p) { return p.name; });
  h += '<div class="foot">' + (off.length ? '<p>No sorting data yet: ' + esc(off.join(', ')) + '.</p>' : '') +
    '<p>The black mark on the bar is the normal quantity: the middle value of the last 10 working days of the same kind (weekdays, Saturdays or Sundays). Rejects and speed are compared with the last 15 working days.</p>' +
    '<p>“Check” means less than half the normal quantity, rejects at least 1.5 times and 1.5 points above normal, speed 30% below normal, or no sorting on a day it normally runs.</p></div>';
  $('#main').innerHTML = h;
  $('#pv').onclick = function () { go(plusDays(day, -1)); }; $('#nx').onclick = function () { go(plusDays(day, 1)); };
  $('#cp').onclick = function () { copy(text(list, day)); };
}
function row(r) {
  var x = r.res.x, n = r.res.normal, st = LABEL[r.res.state], w = r.res.why.join(' '), on = x && x.sorted;
  var pct = on && n.sorted ? Math.min(100, x.sorted / n.sorted * 50) : 0, bad = function (word) { return r.res.why.some(function (y) { return y.indexOf(word) === 0; }) ? ' class="bad"' : ''; };
  return '<a class="r ' + r.res.state + '" href="/sorting-report/#p=' + esc(r.key) + '"><div class="nm">' + badge(r.name) + '<div><b>' + esc(r.name) + '</b><small>' + esc(r.sys) + '</small></div></div>' +
    (on ? '<div class="m q"><span>Sorted</span><b' + bad('Quantity') + '>' + n0(x.sorted) + '</b>' + (n.sorted ? '<div class="bar"><i style="width:' + pct.toFixed(1) + '%"' + bad('Quantity') + '></i><u></u></div><small>Normal ' + n0(Math.round(n.sorted)) + '</small>' : '') + '</div>' +
      '<div class="m"><span>Rejects</span><b' + bad('Rejects') + '>' + dec(r.res.rej) + '</b><small>' + (n.rej === null ? '&nbsp;' : 'Normal ' + dec(n.rej)) + '</small></div>' +
      '<div class="m"><span>Speed, pcs/h</span><b' + bad('Speed') + '>' + (x.rate ? n0(Math.round(x.rate)) : '–') + '</b><small>' + (n.rate ? 'Normal ' + n0(Math.round(n.rate)) : '&nbsp;') + '</small></div>'
      : '<div class="m q"><span>Sorted</span><b>–</b>' + (n.sorted ? '<small>Normal ' + n0(Math.round(n.sorted)) + '</small>' : '') + '</div><div></div><div></div>') +
    '<span class="chip ' + st[0] + '">' + st[1] + '</span>' + (w || r.res.notes.length ? '<p class="why">' + esc(w) + (r.res.notes.length ? ' <em>' + esc(r.res.notes.join(' ')) + '</em>' : '') + '</p>' : '') + '</a>';
}
/* plain text for the team chat */
function text(list, day) {
  return '*Morning check, ' + dayName(day) + '*\n' + headline(list) + '\n\n' + list.map(function (r) {
    var x = r.res.x, on = x && x.sorted;
    return (r.res.state === 'check' ? '⚠ ' : r.res.state === 'ok' ? '✅ ' : '– ') + r.name + ' (' + r.sys + '): ' + (on ? n0(x.sorted) + ' pcs, rejects ' + dec(r.res.rej) + (x.rate ? ', ' + n0(Math.round(x.rate)) + ' pcs/h' : '') : '') + (r.res.why.length ? (on ? '. ' : '') + r.res.why.join(' ') : '');
  }).join('\n') + '\n\n' + location.origin + '/morning/' + (day === yesterday() ? '' : '#' + day);
}
function copy(s) {
  var ok = function () { toast('Copied. Paste it into WhatsApp.'); };
  (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(ok, function () {
    var t = document.createElement('textarea'); t.value = s; document.body.appendChild(t); t.select(); var d = false; try { d = document.execCommand('copy'); } catch (e) { } t.remove(); d ? ok() : toast('Could not copy', true);
  });
}

/* ---------- days are history steps, so Back works ---------- */
function go(d) { location.hash = d >= yesterday() ? '' : d; }
function readHash() { var m = /^#(\d{4}-\d{2}-\d{2})$/.exec(location.hash); S.day = m && m[1] < yesterday() ? m[1] : ''; }
window.addEventListener('hashchange', function () { readHash(); draw(); });
$('#logoHome').onclick = function (e) { e.preventDefault(); location.hash = ''; scrollTo(0, 0); };

/* ---------- data: the Sorting Report backend, nothing of its own ---------- */
function load() {
  if (S.busy) return; S.busy = true;
  return api('home').then(function (d) {
    S.home = d; S.at = Date.now(); if (Object.keys(S.proj).length) draw();
    return Promise.all(d.projects.filter(function (p) { return p.setUp; }).map(function (p) {
      return api('project', [p.key]).then(function (x) { S.proj[p.key] = { project: { sites: x.project.sites }, reports: x.reports.map(function (r) { return { kind: r.kind, site: r.site, from: r.from, to: r.to, wave: r.wave, order: r.order, made: r.made, sorted: r.sorted, rejects: r.rejects, rate: r.rate, flags: r.flags, days: r.days }; }) }; delete S.err[p.key]; },
        function (e) { S.err[p.key] = e.message; }).then(draw);
    }));
  }).then(function () { cacheSet('data', { home: S.home, proj: S.proj }); S.busy = false; }, function (e) {
    S.busy = false; if (S.home) return toast(e.message, true);
    $('#main').innerHTML = '<div class="empty">' + esc(e.server ? e.message : 'Could not load. Check your connection and reload.') + '</div>';
  });
}
document.addEventListener('visibilitychange', function () { if (!document.hidden && _auth && Date.now() - (S.at || 0) > 5 * 60000) load(); });
(function () {
  readHash(); var had = !!lastEmail(), c = cacheGet('data');
  if (c) { S.home = c.home; S.proj = c.proj; draw(); setTimeout(function () { FL_LOADER_API.hideSplash(); }, 0); }
  requireLogin(had).then(load);
})();
