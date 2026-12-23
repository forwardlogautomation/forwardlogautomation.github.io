/* ===== Sorting Report portal ===== */
var APP_TITLE = 'Sorting Report', K = 'sr_', AUTH_KEY = 'fl_auth', HD = 'forwardlogauto.com';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } return null; }
function toast(msg, err) {
  var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; t.setAttribute('role', 'status'); document.body.appendChild(t);
  setTimeout(function () { t.remove(); }, err ? 5000 : 2200);
}
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function n0(v) { return v === null || v === undefined || v === '' ? '–' : Number(v).toLocaleString('en-US'); }
function pad(x) { return String(x).padStart(2, '0'); }
function dOf(s) { return new Date(s + 'T12:00:00'); }
function dayTxt(s, dow) { if (!s) return ''; var d = dOf(s); return (dow ? DOW[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MON[d.getMonth()]; }
function hm(iso) { var d = new Date(iso); return isNaN(d) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function localDay(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function ago(iso) {
  if (!iso) return ''; var s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return Math.round(s / 86400) + ' d ago';
}
function madeTxt(iso) {
  var d = new Date(iso); if (isNaN(d)) return '';
  var t = localDay(d) === localDay() ? 'Today' : localDay(d) === localDay(new Date(Date.now() - 864e5)) ? 'Yesterday' : DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()];
  return t + ' ' + hm(iso);
}

/* ---------- shared Forwardlog sign-in (localStorage key fl_auth, one sign-in for every portal) ---------- */
var _auth = null, _gsi = null, _waiters = [], _renew = null;
function readAuth() { try { var a = JSON.parse(ls(AUTH_KEY) || 'null'); if (a && a.token && a.exp - Date.now() > 60000) return a; } catch (e) { } return null; }
function lastEmail() { try { return (JSON.parse(ls(AUTH_KEY) || 'null') || {}).email || ''; } catch (e) { return ''; } }
function loadGsi() {
  if (_gsi) return _gsi;
  _gsi = new Promise(function (res, rej) {
    if (window.google && google.accounts && google.accounts.id) return res();
    var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = function () { res(); }; s.onerror = function () { _gsi = null; rej(new Error('Could not load Google sign-in')); };
    document.head.appendChild(s);
  }).then(function () { google.accounts.id.initialize({ client_id: CLIENT_ID, callback: onCredential, auto_select: true, hd: HD, use_fedcm_for_prompt: true }); });
  return _gsi;
}
function decodeJwt(t) { var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(p + '==='.slice((p.length + 3) % 4))))); }
function onCredential(resp) {
  try {
    var p = decodeJwt(resp.credential);
    if (p.hd !== HD) { toast('Please sign in with your @' + HD + ' account', true); return; }
    var prev = lastEmail();
    _auth = { token: resp.credential, exp: p.exp * 1000, name: p.name || p.email, email: p.email };
    ls(AUTH_KEY, JSON.stringify(_auth));
    if (prev && prev !== p.email) clearCaches();
    var w = $('#wall'); if (w) w.remove();
    scheduleRenew(); renderChip();
    var q = _waiters; _waiters = []; q.forEach(function (f) { f(_auth); });
  } catch (e) { toast('Sign-in failed. Try again.', true); }
}
function scheduleRenew() {
  clearTimeout(_renew);
  _renew = setTimeout(function () { loadGsi().then(function () { google.accounts.id.prompt(); }).catch(function () { }); }, Math.max(15000, _auth.exp - Date.now() - 5 * 60000));
}
function showWall() {
  if ($('#wall')) return;
  var d = document.createElement('div'); d.id = 'wall';
  d.innerHTML = '<div class="box"><img alt="Forwardlog" src="/logo.png"><h2>' + APP_TITLE + '</h2><p>Sign in with your @' + HD + ' Google account to continue.</p><div id="gbtn"></div><p id="wallerr" class="muted" style="margin:12px 0 0"></p></div>';
  document.body.appendChild(d);
  if (window.FL_LOADER_API) FL_LOADER_API.hideSplash();
  loadGsi().then(function () {
    google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 260 });
    google.accounts.id.prompt();
  }).catch(function (e) { $('#wallerr').textContent = e.message + '. Check your connection and reload.'; });
}
function requireLogin(quiet) {
  _auth = readAuth();
  if (_auth) { scheduleRenew(); renderChip(); return Promise.resolve(_auth); }
  return new Promise(function (res) {
    _waiters.push(res);
    if (quiet) {
      loadGsi().then(function () { google.accounts.id.prompt(); }).catch(function () { });
      setTimeout(function () { if (!_auth) showWall(); }, 2500);
    } else showWall();
  });
}
function clearCaches() { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(K + 'c_') === 0) ls(k, null); }); }
function signOut() {
  if (!confirm('Sign out of every Forwardlog portal?')) return;
  ls(AUTH_KEY, null); clearCaches(); _auth = null;
  loadGsi().then(function () { google.accounts.id.disableAutoSelect(); }).catch(function () { }).then(function () { location.reload(); });
}
function renderChip() {
  var a = $('#acct'); if (!a || !_auth) return;
  var ini = (_auth.name || '?').split(/\s+/).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase();
  a.innerHTML = '<div class="av">' + esc(ini) + '</div><div class="who"><b>' + esc(_auth.name) + '</b><span>' + esc(_auth.email) + '</span></div><button id="so" type="button">Sign out</button>';
  $('#so').onclick = signOut;
}
function api(fn, args) {
  var a = _auth || readAuth();
  if (!a) { _auth = null; return requireLogin().then(function () { return api(fn, args); }); }
  return fetch(API_URL, { method: 'POST', body: JSON.stringify({ fn: fn, args: args || [], token: a.token }), redirect: 'follow', credentials: 'omit' })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (j.ok) return j.result;
      if (j.error === 'LOGIN_REQUIRED') { ls(AUTH_KEY, null); _auth = null; return requireLogin().then(function () { return api(fn, args); }); }
      var e = new Error(j.error || 'Request failed'); e.server = true; throw e;
    });
}
function cacheGet(name) { try { var c = JSON.parse(ls(K + 'c_' + name) || 'null'); return c && c.email === lastEmail() ? c.data : null; } catch (e) { return null; } }
function cacheSet(name, data) { try { var s = JSON.stringify({ email: lastEmail(), at: Date.now(), data: data }); if (s.length < 3.5e6) ls(K + 'c_' + name, s); } catch (e) { } }
['pp_auth', 'slc_auth', 'fl_prog_tok', 'sc_idtok', 'sc_idexp', 'sc_idemail'].forEach(function (k) { ls(k, null); });

/* ---------- routes: #  (projects)   #p=<key>  (one project) ---------- */
var S = { view: '', key: '', home: null, proj: {}, form: {}, lib: {}, poll: null, active: {} };
function route() {
  var m = location.hash.match(/p=([\w-]+)/), wasHome = S.view === 'home';
  stopPoll();
  if (m) { S.fromHome = wasHome; openProject(m[1]); } else openHome();
  window.scrollTo(0, 0);
}
function goHome() { if (S.view === 'project' && S.fromHome) history.back(); else location.hash = ''; }
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', function () { if (!document.hidden && _auth) refresh(); });
function refresh() { if (S.view === 'project') loadProject(S.key, true); else loadHome(true); }
function setTitle(app, h1, back) {
  $('#htitle').innerHTML = (back ? '<a class="back" href="#" id="backbtn" aria-label="All projects">←</a>' : '<a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a>') +
    '<span class="app">' + esc(app) + '</span><h1>' + esc(h1) + '</h1>';
  if (back) $('#backbtn').onclick = function (e) { e.preventDefault(); goHome(); };
  document.title = h1 + ' · ' + APP_TITLE + ' · Forwardlog';
}

/* ---------- projects page ---------- */
function openHome() {
  S.view = 'home'; S.key = '';
  setTitle('Sorting Report', 'Projects');
  var c = S.home || cacheGet('home');
  if (c) drawHome(c); else $('#main').innerHTML = '<div class="empty">Loading…</div>';
  loadHome();
}
function loadHome(quiet) {
  return api('home').then(function (d) { S.home = d; cacheSet('home', d); if (S.view === 'home') drawHome(d); })
    .catch(function (e) { if (!quiet) failMain(e); });
}
function failMain(e) {
  if (!$('#main .tiles') && !$('#main .grid2')) $('#main').innerHTML = '<div class="empty">' + esc(e.message) + '</div>';
  else toast(e.message, true);
}
function sum(list, k) { var t = null; list.forEach(function (p) { if (p[k] != null) t = (t || 0) + p[k]; }); return t; }
function sparkHtml(sp) {
  var mx = Math.max.apply(null, sp.map(function (x) { return x.sorted || 0; }).concat([1]));
  return '<div class="spark" title="Sorted pcs, last 7 days">' + sp.map(function (x) {
    return x.sorted == null ? '<i class="n" title="' + esc(dayTxt(x.day, true)) + ': no report"></i>'
      : '<i class="' + (x.today ? 't' : '') + '" style="height:' + Math.max(4, Math.round(x.sorted / mx * 100)) + '%" title="' + esc(dayTxt(x.day, true)) + ': ' + n0(x.sorted) + ' pcs"></i>';
  }).join('') + '</div>';
}
function onlineTxt(p) {
  if (!p.online) return '<span class="dot off"></span>' + (p.setUp ? 'Site PC never checked in' : 'Not set up yet');
  return p.online.up ? '<span class="dot"></span>Site PC online · checked ' + ago(p.online.at)
    : '<span class="dot warn"></span>Site PC offline · last seen ' + ago(p.online.at);
}
/* Client logos: shared files in /clients/ on the main site (same origin, so cached once for every portal).
   A project with no logo, or whose logo fails to load, shows its initials instead. */
var CLIENT_LOGOS = [[/watsons/i, 'watsons'], [/elgini/i, 'elgini'], [/\bsnt\b/i, 'snt'], [/gdex/i, 'gdex'], [/jaya/i, 'jaya-grocer'], [/^ad\b|ad trends|alain delon/i, 'ad-trends'], [/jifee/i, 'jifee'], [/ninso/i, 'ninso']];
function logoFor(n) { for (var i = 0; i < CLIENT_LOGOS.length; i++) if (CLIENT_LOGOS[i][0].test(n)) return '/clients/' + CLIENT_LOGOS[i][1] + '.png'; return ''; }
function badge(n) {
  var u = logoFor(n);
  return '<div class="ic' + (u ? ' lg' : '') + '">' + (u ? '<img src="' + u + '" alt="" onerror="this.parentNode.classList.remove(\'lg\');this.remove()">' : '') + '<span>' + esc(initials(n)) + '</span></div>';
}
/* Each client's solution, as Forwardlog names it. It wins over the backend's subtitle ('solution · supplier');
   for any other project the page shows the backend's solution only, never the supplier (that is for our own reference). */
var SOLUTIONS = [[/watsons/i, 'Putwall'], [/elgini/i, 'Wheel sorter'], [/^ad\b|ad trends/i, 'Wheel sorter'], [/\bsnt\b/i, 'Tsort + 3D sorter'],
  [/gdex/i, 'Putwall'], [/jifee/i, 'Wheel sorter'], [/jaya/i, 'AIRROB']];
function solution(sub, name) {
  for (var i = 0; i < SOLUTIONS.length; i++) if (SOLUTIONS[i][0].test(name || '')) return SOLUTIONS[i][1];
  return String(sub || '').split(' · ')[0];
}
function initials(n) { var w = n.split(/\s+/); return /^[A-Z]{2,3}$/.test(w[0]) ? w[0] : w.map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase(); }
function drawHome(d) {
  var P = d.projects, up = P.filter(function (p) { return p.online && p.online.up; }).length, live = P.filter(function (p) { return p.setUp; }).length;
  var now = new Date(d.now);
  var h = '<div class="card hero"><h2>All projects · ' + DOW[now.getDay()] + ' ' + now.getDate() + ' ' + MON[now.getMonth()] + ' ' + now.getFullYear() + ', ' + hm(d.now) + '</h2><div class="kp">' +
    '<div><span>Sorted today so far</span><b>' + n0(sum(P, 'today')) + '</b></div>' +
    '<div><span>Yesterday</span><b>' + n0(sum(P, 'yesterday')) + '</b></div>' +
    '<div><span>Last week</span><b>' + n0(sum(P, 'lastWeek')) + '</b></div>' +
    '<div><span>Site PCs online</span><b>' + up + ' of ' + live + '</b><small>' + (P.length - live) + ' projects not set up yet</small></div></div></div><div class="tiles">';
  P.forEach(function (p) {
    var off = !p.setUp;
    h += '<a class="tile' + (off ? ' off' : '') + '" href="#p=' + esc(p.key) + '"><div class="tn">' + badge(p.name) + '<div><b>' + esc(p.name) + '</b><small>' + esc(solution(p.sub, p.name)) + '</small></div></div>' +
      '<div class="st">' + onlineTxt(p) + '</div>';
    if (!off) {
      var third = p.rejectPct != null && p.fill == null ? '<div><span>Rejects</span><b>' + p.rejectPct + '%</b></div>' : '<div><span>Fill %</span><b>' + (p.fill == null ? '–' : p.fill) + '</b></div>';
      h += '<div class="num"><div><span>Today so far</span><b class="g">' + n0(p.today) + '</b></div><div><span>Yesterday</span><b>' + n0(p.yesterday) + '</b></div>' + third + '</div>' + sparkHtml(p.spark) +
        '<div class="open"><span>' + (p.latest ? 'Last report ' + esc(madeTxt(p.latest.made)) + ' · ' + kindTxt(p.latest.kind) : 'No reports yet') + '</span><b>Open →</b></div>';
    } else h += '<div class="open"><span>No reports</span><b>Open →</b></div>';
    h += '</a>';
  });
  $('#main').innerHTML = h + '</div>';
}
function kindTxt(k) { return { daily: 'Daily', weekly: 'Weekly', request: 'On request' }[k] || k; }

/* ---------- one project ---------- */
function openProject(key) {
  S.view = 'project'; S.key = key;
  var c = S.proj[key] || cacheGet('p_' + key), name = c ? c.project.name : ((S.home && (S.home.projects.find(function (p) { return p.key === key; }) || {}).name) || 'Project');
  var sol = solution(c ? c.project.sub : '', name);
  setTitle('Sorting Report', name + (sol ? ' · ' + sol : ''), true);
  if (c) drawProject(c); else $('#main').innerHTML = '<div class="empty">Loading…</div>';
  loadProject(key);
}
function loadProject(key, quiet) {
  return api('project', [key]).then(function (d) {
    S.proj[key] = d; cacheSet('p_' + key, d);
    if (S.view === 'project' && S.key === key) { if (!S.active[key] && d.myRequests[0]) S.active[key] = d.myRequests[0]; drawProject(d); }
  }).catch(function (e) { if (!quiet) failMain(e); });
}
function F(key) {
  if (!S.form[key]) S.form[key] = { period: 'today', from: localDay(new Date(Date.now() - 864e5)), to: '', wave: '', order: '', last: false, pdf: true, xlsx: true, site: '' };
  return S.form[key];
}
var PERIODS = [['today', 'Today so far'], ['yesterday', 'Yesterday'], ['this week', 'This week'], ['last week', 'Last week'], ['last 7 days', 'Last 7 days'], ['custom', 'Custom dates']];
function drawProject(d) {
  var p = d.project, f = F(p.key), keep = document.activeElement && document.activeElement.id;
  var sol = solution(p.sub, p.name);
  setTitle('Sorting Report', p.name + (sol ? ' · ' + sol : ''), true);
  var h = '<div class="card hero"><div class="tn ph">' + badge(p.name) + '<div><b>' + esc(p.name) + '</b>' + (sol ? '<small>' + esc(sol) + '</small>' : '') + '</div></div>' +
    '<h2>' + onlineTxt(p) + '</h2><div class="kp">' +
    '<div><span>Today so far' + (p.todayAt ? ' (' + hm(p.todayAt) + ')' : '') + '</span><b>' + n0(p.today) + '</b></div>' +
    '<div><span>Yesterday</span><b>' + n0(p.yesterday) + '</b></div>' +
    '<div><span>This week</span><b>' + n0(p.thisWeek) + '</b></div>' +
    '<div><span>Last week</span><b>' + n0(p.lastWeek) + '</b><small>' + dayTxt(p.lastWeekRange[0]) + ' – ' + dayTxt(p.lastWeekRange[1]) + '</small></div></div></div>';
  if (!p.setUp) h += '<div class="card"><h2>Not set up yet</h2><p class="muted" style="margin:0">' + esc(p.name) + ' has no site PC sending reports yet. Once the reporting agent is installed on the site PC, its daily reports appear here and you can ask for reports from this page.</p></div>';
  h += '<div class="grid2"><div class="card"><h2>New report</h2>';
  if (p.sites.length > 1) h += '<label for="f_site">Sorter</label><select id="f_site">' + p.sites.map(function (s) { return '<option' + (s === (f.site || p.sites[0]) ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>';
  var byRef = !!(f.wave || f.order || f.last);
  h += '<label>Period</label><div class="pills" id="f_period">' + PERIODS.map(function (x) { return '<button type="button" data-v="' + x[0] + '" class="' + (!byRef && f.period === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
  if (f.period === 'custom' && !byRef) h += '<label for="f_from">Custom dates (up to 31 days)</label><div class="inrow"><input type="date" id="f_from" value="' + esc(f.from) + '" max="' + localDay() + '"><span class="or">to</span><input type="date" id="f_to" value="' + esc(f.to) + '" max="' + localDay() + '"></div>';
  h += '<label for="f_wave">Or one wave / order</label><div class="inrow"><input id="f_wave" placeholder="Wave no." value="' + esc(f.wave) + '" autocomplete="off"><input id="f_order" placeholder="Order no." value="' + esc(f.order) + '" autocomplete="off">' +
    '<label class="cb"><input type="checkbox" id="f_last"' + (f.last ? ' checked' : '') + '>Last wave</label></div>' +
    '<label>Files</label><div class="inrow"><label class="cb"><input type="checkbox" id="f_pdf"' + (f.pdf ? ' checked' : '') + '>PDF summary</label><label class="cb"><input type="checkbox" id="f_xlsx"' + (f.xlsx ? ' checked' : '') + '>Excel history</label></div>';
  if (p.setUp && !(p.online && p.online.up)) h += '<div class="warnbox">The site PC is offline' + (p.online ? ' (last seen ' + ago(p.online.at) + ')' : '') + '. Your request will wait and run when it is back on.</div>';
  h += '<div class="gen"><span class="muted">' + esc(whatTxt(f)) + '</span><button class="btn" id="gen" type="button"' + (p.setUp ? '' : ' disabled') + '>Generate report ▶</button></div></div>';
  h += '<div class="card" id="result">' + resultHtml(p, S.active[p.key], d.myRequests) + '</div></div>';
  h += '<div class="card" id="lib">' + libHtml(p, d.reports) + '</div>';
  $('#main').innerHTML = h;
  bindProject(d);
  if (keep && $('#' + keep)) { var el = $('#' + keep); el.focus(); if (el.setSelectionRange && el.value) try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { } }
  var a = S.active[p.key]; if (a && (a.status === 'Waiting' || a.status === 'Running')) startPoll(p.key, a.id);
}
function whatTxt(f) {
  if (f.wave) return 'Wave ' + f.wave; if (f.order) return 'Order ' + f.order; if (f.last) return 'The newest wave';
  if (f.period === 'custom') return f.from ? (f.to && f.to !== f.from ? dayTxt(f.from) + ' – ' + dayTxt(f.to) : dayTxt(f.from, true)) : '';
  var t = new Date(), dow = (t.getDay() + 6) % 7, D = function (n) { return localDay(new Date(Date.now() + n * 864e5)); };
  return { today: 'Today until now', yesterday: dayTxt(D(-1), true), 'this week': dayTxt(D(-dow)) + ' – today', 'last week': dayTxt(D(-dow - 7)) + ' – ' + dayTxt(D(-dow - 1)), 'last 7 days': dayTxt(D(-7)) + ' – ' + dayTxt(D(-1)) }[f.period] || '';
}
function bindProject(d) {
  var p = d.project, f = F(p.key), redraw = function () { drawProject(S.proj[p.key] || d); };
  $$('#f_period button').forEach(function (b) { b.onclick = function () { f.period = b.dataset.v; f.wave = f.order = ''; f.last = false; redraw(); }; });
  var on = function (id, ev, fn) { var el = $('#' + id); if (el) el.addEventListener(ev, fn); };
  on('f_site', 'change', function (e) { f.site = e.target.value; });
  on('f_from', 'change', function (e) { f.from = e.target.value; redraw(); });
  on('f_to', 'change', function (e) { f.to = e.target.value; redraw(); });
  on('f_wave', 'input', function (e) { f.wave = e.target.value.trim(); if (f.wave) { f.order = ''; f.last = false; $('#f_order').value = ''; $('#f_last').checked = false; } $$('#f_period button').forEach(function (b) { b.classList.toggle('on', !f.wave && b.dataset.v === f.period); }); $('.gen .muted').textContent = whatTxt(f); });
  on('f_order', 'input', function (e) { f.order = e.target.value.trim(); if (f.order) { f.wave = ''; f.last = false; $('#f_wave').value = ''; $('#f_last').checked = false; } $$('#f_period button').forEach(function (b) { b.classList.toggle('on', !f.order && b.dataset.v === f.period); }); $('.gen .muted').textContent = whatTxt(f); });
  on('f_last', 'change', function (e) { f.last = e.target.checked; if (f.last) { f.wave = f.order = ''; } redraw(); });
  on('f_pdf', 'change', function (e) { f.pdf = e.target.checked; });
  on('f_xlsx', 'change', function (e) { f.xlsx = e.target.checked; });
  on('gen', 'click', function () { generate(p); });
  bindLib(p, d.reports);
  $$('#result [data-req]').forEach(function (a) {
    a.onclick = function (e) { e.preventDefault(); var r = d.myRequests.find(function (x) { return x.id === a.dataset.req; }); if (r) { S.active[p.key] = r; $('#result').innerHTML = resultHtml(p, r, d.myRequests); bindProject(d); if (r.status === 'Waiting' || r.status === 'Running') startPoll(p.key, r.id); } };
  });
}
function generate(p) {
  var f = F(p.key), outs = [];
  if (f.pdf) outs.push('pdf'); if (f.xlsx) outs.push('xlsx');
  if (!outs.length) return toast('Tick PDF or Excel', true);
  if (!f.wave && !f.order && !f.last && f.period === 'custom' && !f.from) return toast('Pick the first day', true);
  var args = { project: p.key, site: f.site || p.sites[0], outputs: outs };
  if (f.wave) args.wave = f.wave; else if (f.order) args.order = f.order; else if (f.last) args.last = true;
  else if (f.period === 'custom') { args.period = 'custom'; args.from = f.from; args.to = f.to; } else args.period = f.period;
  api('request', [args]).then(function (r) {
    S.active[p.key] = r;
    var d = S.proj[p.key]; if (d) { d.myRequests.unshift(r); d.myRequests = d.myRequests.slice(0, 6); }
    $('#result').innerHTML = resultHtml(p, r, d ? d.myRequests : [r]); if (d) bindProject(d);
    toast('Request sent to the site PC');
    startPoll(p.key, r.id);
    if (matchMedia('(max-width:760px)').matches) $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }).catch(function (e) { toast(e.message, true); });
}
function stopPoll() { clearTimeout(S.poll); S.poll = null; }
function startPoll(key, id) {
  stopPoll();
  var tries = 0;
  (function tick() {
    S.poll = setTimeout(function () {
      if (S.view !== 'project' || S.key !== key) return;
      api('status', [[id]]).then(function (res) {
        var r = res[0], d = S.proj[key]; if (!r || !d) return;
        S.active[key] = r;
        d.myRequests = d.myRequests.map(function (x) { return x.id === r.id ? r : x; });
        $('#result').innerHTML = resultHtml(d.project, r, d.myRequests); bindProject(d);
        if (r.status === 'Done' || r.status === 'Failed' || r.status === 'Missing') { stopPoll(); if (r.status === 'Done') { toast('Report ready'); loadProject(key, true); } return; }
        if (++tries < 200) tick();
      }).catch(function () { if (++tries < 200) tick(); });
    }, tries < 6 ? 5000 : 10000);
  })();
}
function reqTitle(r) {
  if (r.wave) return 'Wave ' + r.wave; if (r.order) return 'Order ' + r.order; if (r.last) return 'Newest wave';
  var w = String(r.from || '').toLowerCase();
  var words = { today: 'Today so far', yesterday: 'Yesterday', 'this week': 'This week', 'last week': 'Last week', 'last 7 days': 'Last 7 days' };
  if (words[w]) return words[w];
  if (!r.from) return 'Today so far';
  return r.to && r.to !== r.from ? dayTxt(r.from) + ' – ' + dayTxt(r.to) : dayTxt(r.from, true);
}
function stepsHtml(st) {
  var i = { Waiting: 0, Running: 1, Done: 2, Failed: 2 }[st]; if (i == null) i = 0;
  var c = function (k) { return st === 'Failed' && k === 2 ? 'bad' : k < i || (k === i && st === 'Done') ? 'on' : k === i ? 'now' : ''; };
  return '<div class="steps"><div class="' + c(0) + '"><i>' + (i > 0 ? '✓' : '1') + '</i>Waiting</div><hr class="' + (i > 0 ? 'on' : '') + '"><div class="' + c(1) + '"><i>' + (i > 1 ? '✓' : '2') + '</i>Running</div><hr class="' + (i > 1 ? 'on' : '') + '"><div class="' + c(2) + '"><i>' + (st === 'Failed' ? '!' : '✓') + '</i>' + (st === 'Failed' ? 'Failed' : 'Done') + '</div></div>';
}
function daysChart(days, label) {
  if (!days || days.length < 2) return '';
  var mx = Math.max.apply(null, days.map(function (x) { return x.sorted; }).concat([1]));
  return '<div class="mini">' + days.map(function (x) { return '<div title="' + esc(dayTxt(x.day, true)) + '"><small>' + n0(x.sorted) + '</small><i style="height:' + Math.max(1, Math.round(x.sorted / mx * 80)) + '%"></i></div>'; }).join('') + '</div>' +
    '<div class="mlab">' + days.map(function (x) { return '<span>' + (days.length <= 8 ? DOW[dOf(x.day).getDay()] : dOf(x.day).getDate()) + '</span>'; }).join('') + '</div>';
}
function fileBtns(pdf, xlsx, shareId) {
  return '<div class="btns">' + (pdf ? '<a class="btn sm" data-file="1" href="' + esc(pdf) + '" target="_blank" rel="noopener">Preview PDF</a>' : '') +
    (xlsx ? '<a class="btn sm sec" data-file="1" href="' + esc(xlsx) + '" target="_blank" rel="noopener">Preview Excel</a>' : '') +
    (shareId ? '<button class="btn sm sec" type="button" data-share="' + esc(shareId) + '">✉ Email</button>' : '') + '</div>';
}
function resultHtml(p, r, mine) {
  var h = '<h2>Result' + (r ? ' <span class="sp chip ' + ({ Done: 'ok', Failed: 'bad', Running: 'warn' }[r.status] || '') + '">' + esc(r.status === 'Done' ? 'Done ' + hm(r.done) : r.status) + '</span>' : '') + '</h2>';
  if (!r) return h + '<p class="muted" style="margin:0">Pick a period and press <b>Generate report</b>. The site PC makes the report, usually within a minute or two, and you download it here. Reports you ask for are kept for 7 days; daily and weekly reports are also saved in the SORTING REPORT folder in Google Drive.</p>' + prevHtml(mine, null);
  h += stepsHtml(r.status) + '<div class="ptitle">' + esc(reqTitle(r)) + (r.site && p.sites.length > 1 ? ' · ' + esc(r.site) : '') + ' <span class="muted">· asked ' + esc(madeTxt(r.requested)) + '</span></div>';
  if (r.status === 'Waiting') h += '<p class="muted" style="margin:0">Waiting for the site PC to pick it up' + (p.online && p.online.up ? ' (it checks every minute).' : '. The site PC is offline, so this waits until it is back on.') + '</p>';
  else if (r.status === 'Running') h += '<p class="muted" style="margin:0">The site PC is reading the sorter and making the files' + (r.picked ? ' (started ' + hm(r.picked) + ')' : '') + '. A long period can take a few minutes.</p>';
  else if (r.status === 'Failed') h += '<div class="badbox">' + esc(String(r.result || 'The report could not be made.').replace(/^ERROR:\s*/, '')) + '</div><p class="muted" style="margin:0">"No sorting data" means the sorter has no records for that period.</p>';
  else if (r.status === 'Missing') h += '<p class="muted" style="margin:0">This request is no longer in the list.</p>';
  else {
    var x = r.report;
    if (x) {
      h += '<div class="res"><div><b>' + n0(x.sorted) + '</b><span>Sorted pcs</span></div><div><b>' + (x.fill == null ? '–' : x.fill + '%') + '</b><span>Fill</span></div>' +
        '<div><b>' + n0(x.rate) + '</b><span>Adj pcs/h</span></div><div><b class="' + (x.rejects ? 'r' : '') + '">' + n0(x.rejects) + '</b><span>Rejects</span></div></div>';
      h += x.flags.slice(0, 3).map(function (f) { return '<div class="flag">⚠ ' + esc(f) + '</div>'; }).join('') + (x.flags.length > 3 ? '<div class="muted">+ ' + (x.flags.length - 3) + ' more in the PDF</div>' : '');
      h += daysChart(x.days) + fileBtns(x.pdf, x.xlsx, x.id);
    } else {
      h += '<p style="margin:0 0 4px;font-weight:600">' + esc(r.result) + '</p>';
      var pdf = r.files.find(function (u) { return /pdf/i.test(u); }) || r.files[0], xl = r.files.find(function (u) { return u !== pdf; });
      h += fileBtns(pdf, xl);
    }
  }
  return h + prevHtml(mine, r);
}
function prevHtml(mine, cur) {
  var rest = (mine || []).filter(function (x) { return !cur || x.id !== cur.id; }).slice(0, 4);
  if (!rest.length) return '';
  return '<div class="prev"><div class="muted" style="font-weight:700;margin-bottom:2px">Your earlier requests</div>' + rest.map(function (x) {
    return '<a href="#" data-req="' + esc(x.id) + '"><span>' + esc(reqTitle(x)) + ' · ' + esc(madeTxt(x.requested)) + '</span><span class="chip ' + ({ Done: 'ok', Failed: 'bad', Running: 'warn' }[x.status] || '') + '">' + esc(x.status) + '</span></a>';
  }).join('') + '</div>';
}

/* ---------- report library ---------- */
function L(key) { if (!S.lib[key]) S.lib[key] = { kind: 'all', month: '', q: '', n: 30 }; return S.lib[key]; }
function repLabel(r) {
  if (r.wave) return 'Wave ' + r.wave; if (r.order) return 'Order ' + r.order;
  if (!r.from) return 'Newest wave';
  if (r.to && r.to !== r.from) return dayTxt(r.from) + ' – ' + dayTxt(r.to);
  if (r.kind === 'request' && r.from === localDay(new Date(r.made))) return dayTxt(r.from, true) + ', until ' + hm(r.made);
  return dayTxt(r.from, true);
}
function monthOf(r) { return (r.from || localDay(new Date(r.made))).slice(0, 7); }
function libHtml(p, reps) {
  var l = L(p.key), months = [];
  reps.forEach(function (r) { var m = monthOf(r); if (months.indexOf(m) < 0) months.push(m); });
  var list = reps.filter(function (r) {
    if (l.kind !== 'all' && r.kind !== l.kind) return false;
    if (l.month && monthOf(r) !== l.month) return false;
    if (l.q) { var q = l.q.toLowerCase(); if ((r.wave + ' ' + r.order + ' ' + repLabel(r) + ' ' + r.site + ' ' + r.by).toLowerCase().indexOf(q) < 0) return false; }
    return true;
  });
  var multi = p.sites.length > 1;
  var h = '<h2>Report library <span class="sp chip brand">' + reps.length + ' reports</span></h2><div class="tabs" id="libtabs">' +
    [['all', 'All'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['request', 'On request']].map(function (x) { return '<button type="button" data-k="' + x[0] + '" class="' + (l.kind === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') +
    '<select id="libmonth" aria-label="Month"><option value="">All months</option>' + months.map(function (m) { var d = dOf(m + '-01'); return '<option value="' + m + '"' + (l.month === m ? ' selected' : '') + '>' + MON[d.getMonth()] + ' ' + d.getFullYear() + '</option>'; }).join('') + '</select>' +
    '<input id="libq" type="search" placeholder="Search wave, order, date" value="' + esc(l.q) + '"></div>';
  if (!list.length) return h + '<div class="muted" style="padding:8px 2px">' + (reps.length ? 'No reports match.' : 'No reports yet. Daily reports appear here every morning once the site PC is set up.') + '</div>';
  h += '<div class="scroll"><table><thead><tr><th>Period</th>' + (multi ? '<th class="hide-m">Sorter</th>' : '') + '<th class="hide-m">Type</th><th class="hide-m">Made</th><th class="n">Sorted pcs</th><th class="n hide-m">Fill %</th><th class="n hide-m">Rejects</th><th>Files</th></tr></thead><tbody>';
  list.slice(0, l.n).forEach(function (r) {
    var chip = '<span class="chip ' + ({ weekly: 'brand', request: 'warn' }[r.kind] || '') + '">' + kindTxt(r.kind) + '</span>';
    h += '<tr><td>' + esc(repLabel(r)) + (r.flags.length ? ' <span title="' + esc(r.flags.join('\n')) + '" style="color:var(--warn)">⚠</span>' : '') +
      '<div class="show-m">' + chip + (multi ? ' <span class="muted">' + esc(r.site) + '</span>' : '') + '</div></td>' + (multi ? '<td class="hide-m">' + esc(r.site) + '</td>' : '') +
      '<td class="hide-m"><span class="chip ' + ({ weekly: 'brand', request: 'warn' }[r.kind] || '') + '">' + kindTxt(r.kind) + '</span></td><td class="hide-m">' + esc(madeTxt(r.made)) + (r.kind === 'request' && r.by ? ' · ' + esc(r.by.split('@')[0]) : '') + '</td>' +
      '<td class="n">' + n0(r.sorted) + '</td><td class="n hide-m">' + (r.fill == null ? '–' : r.fill) + '</td><td class="n hide-m">' + n0(r.rejects) + '</td><td>' +
      (r.expired ? '<span class="muted" title="On-request files are kept 7 days. Generate it again if you need it.">Removed</span>' : '') +
      (r.expired ? '' : r.pdf ? '<a data-file="1" href="' + esc(r.pdf) + '" target="_blank" rel="noopener">PDF</a>' : '') + (!r.expired && r.xlsx ? '<a data-file="1" href="' + esc(r.xlsx) + '" target="_blank" rel="noopener">Excel</a>' : '') +
      (!r.expired && (r.pdf || r.xlsx) ? '<a href="#" data-share="' + esc(r.id) + '" title="Email this report">Email</a>' : '') + '</td></tr>';
  });
  h += '</tbody></table></div>';
  if (list.length > l.n) h += '<div class="more"><button class="btn sm sec" id="libmore" type="button">Show more (' + (list.length - l.n) + ')</button></div>';
  return h;
}
function bindLib(p, reps) {
  var l = L(p.key), redraw = function (keepQ) { $('#lib').innerHTML = libHtml(p, reps); bindLib(p, reps); if (keepQ) { var q = $('#libq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } };
  $$('#libtabs button').forEach(function (b) { b.onclick = function () { l.kind = b.dataset.k; l.n = 30; redraw(); }; });
  var m = $('#libmonth'); if (m) m.onchange = function () { l.month = m.value; l.n = 30; redraw(); };
  var q = $('#libq'); if (q) q.oninput = function () { l.q = q.value.trim(); l.n = 30; redraw(true); };
  var more = $('#libmore'); if (more) more.onclick = function () { l.n += 50; redraw(); };
}

/* ---------- files: download through the portal (no Google Drive sign-in) ---------- */
function fileId(u) { var m = String(u).match(/\/d\/([\w-]{10,})/) || String(u).match(/[?&]id=([\w-]{10,})/); return m ? m[1] : ''; }
/* ---------- preview a report file, then download ----------
   PDF pages are drawn with pdf.js and Excel sheets shown as tables with SheetJS; both load
   only the first time a preview opens. Download saves the same file without asking again. */
var FILES = {};
function loadScript(src) {
  return new Promise(function (ok, bad) {
    var s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = function () { bad(new Error('Could not load the preview tool')); };
    document.head.appendChild(s);
  });
}
var LIB = {};
function pdfLib() {
  return LIB.pdf || (LIB.pdf = loadScript('https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js').then(function () {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    return window.pdfjsLib;
  }));
}
function xlsxLib() {
  return LIB.xlsx || (LIB.xlsx = loadScript('https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js').then(function () { return window.XLSX; }));
}
function getFile(id) {
  if (FILES[id]) return Promise.resolve(FILES[id]);
  return api('file', [id]).then(function (f) {
    var bin = atob(f.b64), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    FILES[id] = { name: f.name, mime: f.mime, bytes: u8 };
    return FILES[id];
  });
}
function saveFile(f) {
  var url = URL.createObjectURL(new Blob([f.bytes], { type: f.mime })), d = document.createElement('a');
  d.href = url; d.download = f.name; document.body.appendChild(d); d.click(); document.body.removeChild(d);
  setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  toast('Downloaded ' + f.name);
}
function drawPdf(f, box) {
  return pdfLib().then(function (lib) {
    return lib.getDocument({ data: f.bytes.slice() }).promise;
  }).then(function (doc) {
    var max = Math.min(doc.numPages, 30), w = Math.max(280, box.clientWidth - 24), chain = Promise.resolve();
    box.innerHTML = '<div class="pvinfo">' + doc.numPages + (doc.numPages === 1 ? ' page' : ' pages') + (doc.numPages > max ? ' · showing the first ' + max : '') + '</div>';
    for (var i = 1; i <= max; i++) (function (n) {
      chain = chain.then(function () { return doc.getPage(n); }).then(function (pg) {
        var v1 = pg.getViewport({ scale: 1 }), dpr = Math.min(window.devicePixelRatio || 1, 2);
        var vp = pg.getViewport({ scale: w / v1.width * dpr }), c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height; c.style.width = w + 'px';
        box.appendChild(c);
        return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      });
    })(i);
    return chain;
  });
}
function drawXlsx(f, box) {
  return xlsxLib().then(function (X) {
    var wb = X.read(f.bytes, { type: 'array', cellDates: true }), names = wb.SheetNames;
    box.innerHTML = '<div class="tabs pvtabs">' + names.map(function (n, i) { return '<button type="button" data-i="' + i + '"' + (i ? '' : ' class="on"') + '>' + esc(n) + '</button>'; }).join('') + '</div><div class="pvsheet"></div>';
    var sheetBox = box.querySelector('.pvsheet');
    function show(i) {
      var rows = X.utils.sheet_to_json(wb.Sheets[names[i]], { header: 1, raw: false, defval: '' }), lim = 300;
      var head = rows[0] || [], body = rows.slice(1, lim + 1);
      sheetBox.innerHTML = '<div class="pvinfo">' + Math.max(rows.length - 1, 0).toLocaleString('en-US') + ' rows' + (rows.length - 1 > lim ? ' · showing the first ' + lim : '') + '</div>' +
        '<div class="pvtable"><table><thead><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        body.map(function (r) { return '<tr>' + head.map(function (_, j) { return '<td>' + esc(r[j]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
      Array.prototype.forEach.call(box.querySelectorAll('.pvtabs button'), function (b) { b.classList.toggle('on', +b.getAttribute('data-i') === i); });
    }
    box.querySelector('.pvtabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(+b.getAttribute('data-i')); });
    show(0);
  });
}
function openPreview(id, label) {
  var o = openSheet('<div class="pvhead"><h3>' + esc(label) + '</h3><div class="pvbtns"><button class="btn sm" type="button" id="pv_dl" disabled>⬇ Download</button>' +
    '<button class="btn sm sec" type="button" id="pv_x">Close</button></div></div><div class="sub" id="pv_name">Getting the file…</div><div class="pvbox" id="pv_box"><div class="pvinfo">Loading the preview…</div></div>');
  o.querySelector('.sheet').classList.add('wide');
  $('#pv_x', o).onclick = function () { o.close(); };
  var box = $('#pv_box', o);
  getFile(id).then(function (f) {
    $('#pv_name', o).textContent = f.name;
    var dl = $('#pv_dl', o); dl.disabled = false; dl.onclick = function () { saveFile(f); };
    var isPdf = /pdf/i.test(f.mime) || /\.pdf$/i.test(f.name);
    return (isPdf ? drawPdf(f, box) : drawXlsx(f, box)).catch(function (e) {
      box.innerHTML = '<div class="pvinfo">Preview not available (' + esc(e.message) + '). You can still download the file.</div>';
    });
  }).catch(function (err) { o.close(); toast(err.message, true); });
}
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[data-file]'); if (!a) return;
  var id = fileId(a.getAttribute('href')); if (!id) return;          // not a Drive link: open it normally
  e.preventDefault();
  openPreview(id, /excel/i.test(a.textContent) ? 'Excel preview' : 'PDF preview');
});

/* ---------- email a report ---------- */
function findReport(id) {
  var d = S.proj[S.key]; if (!d) return null;
  var r = d.reports.find(function (x) { return x.id === id; });
  if (!r) d.myRequests.forEach(function (q) { if (q.report && q.report.id === id) r = q.report; });
  return r;
}
/* ---------- Email a report ----------
   To / CC: type to see company people (directory + Admin Portal sheet); any other
   address can be typed in full. Fixed email text; the sender fills "Hi ___" and
   their name, position and mobile (remembered). */
var CONTACTS = null;
function loadContacts() {
  if (!CONTACTS) CONTACTS = cacheGet('contacts');
  return api('contacts', []).then(function (c) { CONTACTS = c; cacheSet('contacts', c); return c; })
    .catch(function () { return CONTACTS || { people: [], me: {} }; });
}
var EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i;
function personName(em) {
  var p = CONTACTS && CONTACTS.people.filter(function (x) { return x.email === em; })[0];
  return p ? p.name : em;
}
function chipBox(o, id, init) {
  var wrap = $('#' + id, o), inp = $('input', wrap), drop = $('#' + id + '_drop', o), list = [], hi = 0, opts = [];
  function isCo(em) { return /@forwardlogauto\.com$/i.test(em); }
  function draw() {
    Array.prototype.forEach.call(wrap.querySelectorAll('.chipx'), function (c) { wrap.removeChild(c); });
    list.forEach(function (em, i) {
      var c = document.createElement('span'); c.className = 'chipx' + (isCo(em) ? '' : ' ext'); c.title = em;
      c.innerHTML = esc(isCo(em) ? personName(em) : em) + '<button type="button" aria-label="Remove ' + esc(em) + '">✕</button>';
      c.querySelector('button').onclick = function () { list.splice(i, 1); draw(); inp.focus(); };
      wrap.insertBefore(c, inp);
    });
    inp.placeholder = list.length ? '' : inp.getAttribute('data-ph');
  }
  function add(em) {
    em = String(em || '').trim().toLowerCase().replace(/[,;]+$/, '');
    if (!em) return true;
    if (!EMAIL_RE.test(em)) { toast('Check this email address: ' + em, true); return false; }
    if (list.indexOf(em) < 0) list.push(em);
    inp.value = ''; draw(); suggest(); return true;
  }
  function suggest() {
    var q = inp.value.trim().toLowerCase(), people = (CONTACTS && CONTACTS.people) || [];
    if (!q) { drop.classList.add('hidden'); opts = []; return; }
    opts = people.filter(function (p) { return list.indexOf(p.email) < 0 && (p.name.toLowerCase().indexOf(q) >= 0 || p.email.indexOf(q) >= 0); }).slice(0, 6)
      .map(function (p) { return { email: p.email, name: p.name }; });
    opts.push({ email: q, raw: true });
    hi = 0; paint();
  }
  function paint() {
    drop.innerHTML = opts.map(function (p, i) {
      var ini = p.raw ? '+' : p.name.split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
      return '<div class="sug' + (i === hi ? ' on' : '') + (p.raw ? ' raw' : '') + '" data-i="' + i + '"><span class="av">' + esc(ini) + '</span><span><b>' +
        (p.raw ? 'Use “' + esc(p.email) + '”' : esc(p.name)) + '</b><small>' +
        (p.raw ? (EMAIL_RE.test(p.email) ? 'Other email address' : 'For people outside Forwardlog, type the full address') : esc(p.email)) + '</small></span></div>';
    }).join('');
    drop.classList.remove('hidden');
  }
  drop.addEventListener('mousedown', function (e) {
    var d = e.target.closest('.sug'); if (!d) return; e.preventDefault();
    add(opts[+d.getAttribute('data-i')].email); inp.focus();
  });
  inp.addEventListener('input', function () {
    if (/[,;\s]$/.test(inp.value) && EMAIL_RE.test(inp.value.trim().replace(/[,;]$/, ''))) { add(inp.value); return; }
    suggest();
  });
  inp.addEventListener('keydown', function (e) {
    var open = !drop.classList.contains('hidden') && opts.length;
    if (e.key === 'ArrowDown' && open) { e.preventDefault(); hi = Math.min(hi + 1, opts.length - 1); paint(); }
    else if (e.key === 'ArrowUp' && open) { e.preventDefault(); hi = Math.max(hi - 1, 0); paint(); }
    else if ((e.key === 'Enter' || e.key === 'Tab' || e.key === ',' || e.key === ';') && inp.value.trim()) {
      e.preventDefault(); add(open ? opts[hi].email : inp.value);
    } else if (e.key === 'Backspace' && !inp.value && list.length) { list.pop(); draw(); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); drop.classList.add('hidden'); }
  });
  inp.addEventListener('blur', function () { setTimeout(function () { drop.classList.add('hidden'); }, 150); });
  wrap.addEventListener('click', function (e) { if (e.target === wrap) inp.focus(); });
  (init || []).forEach(function (em) { if (EMAIL_RE.test(em) && list.indexOf(em) < 0) list.push(em); });
  draw();
  return {
    get: function () { if (inp.value.trim() && !add(inp.value)) return null; return list.slice(); },
    redraw: draw
  };
}
function openShare(id) {
  var r = findReport(id), d = S.proj[S.key]; if (!r || !d) return;
  var me = (CONTACTS && CONTACTS.me) || {}, sig = {};
  try { sig = JSON.parse(ls(K + 'sig') || '{}') || {}; } catch (e) { }
  var savedTo = String(ls(K + 'to_' + S.key) || '').split(/[\s,;]+/).filter(Boolean);
  var f = function (fid, label, val, ph) { return '<div><label for="' + fid + '">' + label + '</label><input id="' + fid + '" value="' + esc(val || '') + '" placeholder="' + esc(ph) + '" autocomplete="off"></div>'; };
  var o = openSheet('<h3>Email this report</h3><div class="sub">' + esc(d.project.name) + ' · ' + esc(repLabel(r)) + ' · ' + n0(r.sorted) + ' sorted pcs</div>' +
    '<label for="sh_to_in">To</label><div class="chips" id="sh_to"><input id="sh_to_in" data-ph="Type a name or email" autocomplete="off"></div><div class="sugs hidden" id="sh_to_drop"></div>' +
    '<label for="sh_cc_in">CC</label><div class="chips" id="sh_cc"><input id="sh_cc_in" data-ph="Optional · e.g. your own email" autocomplete="off"></div><div class="sugs hidden" id="sh_cc_drop"></div>' +
    '<div class="two">' + f('sh_hi', 'Hi …', '', 'e.g. Mr. Lim') + f('sh_name', 'Regards, (your name)', sig.name || me.name, 'Your name') + '</div>' +
    '<div class="two">' + f('sh_title', 'Your position', sig.title || me.title, 'e.g. Project Engineer') + f('sh_mobile', 'Your mobile', sig.mobile || me.mobile, 'e.g. +6012 345 6789') + '</div>' +
    '<p class="muted" style="margin:6px 0 0">Your name, position and mobile are remembered for next time.</p>' +
    '<label>Attach</label><div class="inrow">' + (r.pdf ? '<label class="cb"><input type="checkbox" id="sh_pdf" checked>PDF summary</label>' : '') +
    (r.xlsx ? '<label class="cb"><input type="checkbox" id="sh_xlsx"' + (r.pdf ? '' : ' checked') + '>Excel history</label>' : '') + '</div>' +
    '<p class="muted" style="margin:10px 0 0">The email text is standard: press Preview to see it. Replies come to you. Up to 10 people (To and CC together).</p>' +
    '<div class="btns"><button class="btn sec" type="button" id="sh_cancel">Cancel</button><button class="btn sec" type="button" id="sh_prev">Preview</button><button class="btn" type="button" id="sh_send">Send email</button></div>');
  var toBox = chipBox(o, 'sh_to', savedTo), ccBox = chipBox(o, 'sh_cc', []);
  loadContacts().then(function (c) {
    toBox.redraw(); ccBox.redraw();
    [['sh_name', 'name'], ['sh_title', 'title'], ['sh_mobile', 'mobile']].forEach(function (k) {
      var el = $('#' + k[0], o); if (el && !el.value && c.me && c.me[k[1]]) el.value = c.me[k[1]];
    });
  });
  function collect(preview) {
    var to = toBox.get(), cc = ccBox.get(), files = []; if (!to || !cc) return null;
    if ($('#sh_pdf', o) && $('#sh_pdf', o).checked) files.push('pdf');
    if ($('#sh_xlsx', o) && $('#sh_xlsx', o).checked) files.push('xlsx');
    var a = { id: id, to: to, cc: cc, files: files, hi: $('#sh_hi', o).value.trim(), name: $('#sh_name', o).value.trim(),
      title: $('#sh_title', o).value.trim(), mobile: $('#sh_mobile', o).value.trim(), preview: !!preview };
    if (preview) return a;
    if (!to.length) { toast('Add at least one person in To', true); return null; }
    if (to.length + cc.length > 10) { toast('Up to 10 people (To and CC together)', true); return null; }
    if (!a.hi) { toast('Type the name for “Hi …”', true); $('#sh_hi', o).focus(); return null; }
    if (!a.name) { toast('Type your name for “Regards”', true); $('#sh_name', o).focus(); return null; }
    if (!files.length) { toast('Tick PDF or Excel', true); return null; }
    return a;
  }
  $('#sh_cancel', o).onclick = function () { o.close(); };
  $('#sh_prev', o).onclick = function () {
    var a = collect(true); if (!a) return;
    api('sharePreview', [a]).then(function (p) {
      var v = openSheet('<h3>Preview</h3><div class="sub">' + esc(p.subject) + '</div><iframe class="mailprev" title="Email preview" sandbox=""></iframe>' +
        '<div class="btns"><button class="btn sec" type="button" id="pv_close">Back</button></div>');
      $('iframe', v).srcdoc = '<!DOCTYPE html><html><body style="margin:12px">' + p.html + '</body></html>';
      $('#pv_close', v).onclick = function () { v.close(); };
    }).catch(function (e) { toast(e.message, true); });
  };
  $('#sh_send', o).onclick = function () {
    var a = collect(false); if (!a) return;
    api('share', [a]).then(function (res) {
      ls(K + 'to_' + S.key, a.to.join(', '));
      ls(K + 'sig', JSON.stringify({ name: a.name, title: a.title, mobile: a.mobile }));
      o.close(); toast('Sent to ' + res.sent + (res.sent === 1 ? ' person' : ' people'));
    }).catch(function (e) { toast(e.message, true); });
  };
}
function openSheet(html) {
  var o = document.createElement('div'); o.className = 'overlay';
  o.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
  function close() { o.remove(); document.removeEventListener('keydown', key); }
  function key(e) { if (e.key === 'Escape') close(); }
  o.addEventListener('mousedown', function (e) { if (e.target === o) close(); });
  document.addEventListener('keydown', key);
  document.body.appendChild(o); o.close = close;
  var f = o.querySelector('textarea, input:not([type=checkbox])'); if (f && matchMedia('(min-width:641px)').matches) f.focus();
  return o;
}
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('[data-share]'); if (!a) return;
  e.preventDefault(); openShare(a.getAttribute('data-share'));
});

/* ---------- embedded (?embed=1): the Projects page shows this page inside a project, without the header.
   The outer page renews the sign-in; a new sign-in reaches this page through the storage event. ---------- */
if (/[?&]embed=1\b/.test(location.search)) {
  document.documentElement.classList.add('embed');
  scheduleRenew = function () { };
  window.addEventListener('storage', function (e) {
    var a = e.key === AUTH_KEY && readAuth(); if (!a) return;
    _auth = a; var w = $('#wall'); if (w) w.remove();
    var q = _waiters; _waiters = []; q.forEach(function (f) { f(a); });
  });
}

/* ---------- start ---------- */
(function start() {
  $('#logoHome').addEventListener('click', function (e) { e.preventDefault(); location.hash = ''; window.scrollTo(0, 0); });
  var had = !!lastEmail();
  function reveal() { if (window.FL_LOADER_API && $('#main').textContent.trim() !== 'Loading…') FL_LOADER_API.hideSplash(); }
  if (had && !readAuth() && (cacheGet('home') || /p=/.test(location.hash))) {   // saved data on screen while a quiet sign-in runs
    var m = location.hash.match(/p=([\w-]+)/), c = m ? cacheGet('p_' + m[1]) : cacheGet('home');
    if (c) { if (m) { S.view = 'project'; S.key = m[1]; setTitle('Sorting Report', c.project.name, true); drawProject(c); } else { S.view = 'home'; setTitle('Sorting Report', 'Projects'); drawHome(c); } reveal(); }
  }
  requireLogin(had).then(function () { route(); reveal(); });
})();
