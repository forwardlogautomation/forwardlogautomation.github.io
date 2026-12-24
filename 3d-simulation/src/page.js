/* ===== 3D Simulation portal ===== */
var APP_TITLE = '3D Simulation', PORTAL = '3d-simulation', K = 's3d_', AUTH_KEY = 'fl_auth', HD = 'forwardlogauto.com';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } return null; }
function toast(msg, err) {
  var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; t.setAttribute('role', 'status'); document.body.appendChild(t);
  setTimeout(function () { t.remove(); }, err ? 5000 : 2200);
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
['pp_auth', 'slc_auth', 'fl_prog_tok', 'sc_idtok', 'sc_idexp', 'sc_idemail', 'fla_filter', 'fla_ninso_panel'].forEach(function (k) { ls(k, null); });

/* ---------- the sites ----------
   Systems come from the Forwardlog sorter registry. A site with status 'ready' opens its 3D model from sites/;
   the others show what is needed to build one. Add a model: put its page in sites/ and its picture in img/, then set it here. */
/* stage: 'project' = completed project, 'presales' = still at tender. The home page groups the sites by stage. */
var STAGES = [
  { key: 'project', name: 'Projects', sub: 'Completed' },
  { key: 'presales', name: 'Presales', sub: 'Still at tender' }
];
var SITES = [
  { id: 'jifee', stage: 'project', client: 'JIFEE', system: 'Wheel sorter', type: 'wheel', status: 'ready', model: 'sites/jifee.html#embed', img: 'img/jifee.jpg',
    facts: [['Overall length', '25,405 mm'], ['Chutes', '24 + reject'], ['Infeed', 'Induction, 3 spacers, scan + checkweigher']] },
  { id: 'ninso', stage: 'presales', client: 'Ninso', system: 'AirRob + T-sort + seeding', type: 'tsort', status: 'ready', model: 'sites/ninso.html', img: 'img/ninso.jpg',
    facts: [['Stage', 'Tender · layout V25'], ['Building', '146 × 156 m'], ['AirRob', '30 (20 PRO + 10 PLUS)'], ['T-sort', '77 robots · 40 chutes']] },
  { id: 'ad-trends', stage: 'project', client: 'AD Trends', system: 'Wheel sorter', type: 'wheel', status: 'ready', model: 'sites/ad-trends.html#embed', img: 'img/ad-trends.jpg',
    facts: [['Line length', '15,729 mm'], ['Totes', '26 + reject'], ['Infeed', 'Induction, 2 incline belts, scan tunnel'], ['Building', 'Under a mezzanine']] },
  { id: 'elgini', stage: 'project', client: 'Elgini', system: 'Wheel sorter', type: 'sorter', status: 'ready', model: 'sites/elgini.html#embed', img: 'img/elgini.jpg',
    facts: [['Overall length', '9,865 mm'], ['Chutes', 'A01–A04 + ERR reject'], ['Infeed', 'Induction, 3 spacers, scan gantry'], ['Option 1', '21 m feed conveyor (planned)']] },
  { id: 'watsons', stage: 'project', client: 'Watsons', system: 'Putwall', type: 'putwall', status: 'ready', model: 'sites/watsons.html#embed', img: 'img/watsons.jpg',
    facts: [['Totes', '72 in 5 walls'], ['Tote size', '600 × 400 × 230 mm'], ['Induction', '1 station, 2 lanes, 2 lifts, 4 shuttles'], ['Footprint', '≈ 7.5 × 2.7 m']] },
  { id: 'jaya-grocer', stage: 'presales', client: 'Jaya Grocer', system: 'AIRROB', type: 'tsort', status: 'ready', model: 'sites/jaya-grocer.html#embed', img: 'img/jaya-grocer.jpg',
    facts: [['Storage', '1,728 cells · 3 rows × 16 levels'], ['AIRROB', '2 (one per aisle) · 120 totes/h each'], ['Floorbots', '8 · 1 workstation'], ['Area', '15,200 × 6,600 mm · racks 8,125 mm high']] },
  { id: 'gdex', stage: 'project', client: 'GDEX', system: 'Putwall', type: 'putwall', status: 'ready', model: 'sites/gdex.html#embed', img: 'img/gdex.jpg',
    facts: [['Crates', '72 in 5 walls, on rolling trolleys'], ['Induction', '1 station, 2 lanes, 2 lifts'], ['Shuttles', '8 (one per level, left and right)'], ['Footprint', '≈ 6.9 × 3.6 m (estimate)']] },
  { id: 'snt', stage: 'project', client: 'SNT', system: 'Wheel sorter, Tsort + 3D sorter, AIRROB', type: 'tsort', status: 'ready', model: 'sites/snt.html#embed', img: 'img/snt.jpg',
    facts: [['Wheel sorter', '20 chutes + reject'], ['Tsort', '22,000 × 2,200 mm · 58 chutes'], ['3D sorter', '4 lifts × 8 crates'], ['AIRROB', '2 AIRROB · 5 floorbots']] }
];
/* old links to the separate SNT cards open the merged SNT site */
var ALIAS = { 'snt-3d': 'snt', 'snt-wheel': 'snt', 'snt-airrob': 'snt' };
var NEED = [
  ['Layout drawing', 'Top view and one section, with overall length, belt lengths, chute pitch and cage or tote sizes.'],
  ['Site photos', '4 to 8 photos: infeed, scan area, sorter, chutes and the end of the line.'],
  ['Chute list', 'Chute names as used on site, for example L01, R01, ERR.'],
  ['Heights and speeds', 'Belt and gantry heights and belt speeds, if known.'],
  ['Scan and weigh', 'Scanner, checkweigher and reject rules, if the line has them.']
];

/* pictograms by sorter type, drawn in brand green */
var G = '#5F7A61';
function pict(t) {
  var o = '<svg viewBox="0 0 160 90" aria-hidden="true">', c = '</svg>', i, k, x, y;
  if (t === 'wheel') {
    var d = '', ch = '';
    for (i = 0; i < 18; i++) d += '<circle cx="' + (15 + i * 7.6) + '" cy="45" r="2.2" fill="#fff"/>';
    for (k = 0; k < 5; k++) { x = 24 + k * 24; ch += '<path d="M' + x + ' 37h16l-3-15h-10z M' + x + ' 53h16l-3 15h-10z" fill="#fff" stroke="' + G + '" stroke-width="2" stroke-linejoin="round"/>'; }
    return o + ch + '<rect x="8" y="37" width="144" height="16" rx="3" fill="' + G + '"/>' + d + '<rect x="58" y="29" width="16" height="11" rx="1.5" fill="#c79c6a" stroke="' + G + '" stroke-width="1.5"/>' + c;
  }
  if (t === 'putwall') {
    var r = '';
    for (y = 0; y < 3; y++) for (x = 0; x < 6; x++) {
      var lit = (x * 3 + y * 5) % 7 === 0;
      r += '<rect x="' + (26 + x * 19) + '" y="' + (12 + y * 22) + '" width="16" height="19" rx="2" fill="' + (lit ? G : '#fff') + '" stroke="' + G + '" stroke-width="2"/>';
      if (lit) r += '<circle cx="' + (34 + x * 19) + '" cy="' + (16 + y * 22) + '" r="2" fill="#f1c21b"/>';
    }
    return o + r + '<rect x="22" y="78" width="118" height="4" rx="2" fill="' + G + '"/>' + c;
  }
  if (t === 'tsort') {
    var g = '';
    for (i = 0; i <= 8; i++) g += '<path d="M' + (12 + i * 17) + ' 18v58" stroke="' + G + '" stroke-opacity=".35" stroke-width="1.5"/>';
    for (i = 0; i <= 4; i++) g += '<path d="M12 ' + (18 + i * 14.5) + 'h136" stroke="' + G + '" stroke-opacity=".35" stroke-width="1.5"/>';
    var bot = function (x, y) { return '<rect x="' + x + '" y="' + y + '" width="22" height="14" rx="3" fill="' + G + '"/><rect x="' + (x + 4) + '" y="' + (y - 8) + '" width="14" height="10" rx="1.5" fill="#c79c6a" stroke="' + G + '" stroke-width="1.5"/>'; };
    return o + g + bot(30, 40) + bot(78, 25) + bot(110, 55) + c;
  }
  if (t === 'sorter') return o + '<rect x="8" y="40" width="144" height="14" rx="3" fill="' + G + '"/><path d="M60 40l22-22h16M100 54l22 22h16" fill="none" stroke="' + G + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M92 13l8 5-8 5M130 71l8 5-8 5" fill="none" stroke="' + G + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="26" y="31" width="18" height="12" rx="1.5" fill="#c79c6a" stroke="' + G + '" stroke-width="1.5"/>' + c;
  return o + '<rect x="34" y="12" width="92" height="66" rx="10" fill="#fff" stroke="' + G + '" stroke-width="2.5" stroke-dasharray="7 6"/><text x="80" y="57" text-anchor="middle" font-family="Montserrat,sans-serif" font-weight="800" font-size="34" fill="' + G + '">?</text>' + c;
}
/* Client logos: shared files in /clients/ on the main site. A site with no logo, or whose logo fails to load, shows its initials. */
var CLIENT_LOGOS = [[/watsons/i, 'watsons'], [/elgini/i, 'elgini'], [/\bsnt\b/i, 'snt'], [/gdex/i, 'gdex'], [/jaya/i, 'jaya-grocer'], [/^ad\b|ad trends|alain delon/i, 'ad-trends'], [/jifee/i, 'jifee'], [/ninso/i, 'ninso']];
function logoFor(n) { for (var i = 0; i < CLIENT_LOGOS.length; i++) if (CLIENT_LOGOS[i][0].test(n)) return '/clients/' + CLIENT_LOGOS[i][1] + '.png'; return ''; }
function initials(n) { var w = n.split(/\s+/); return /^[A-Z]{2,3}$/.test(w[0]) ? w[0] : w.map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase(); }
function badge(n) {
  var u = logoFor(n);
  return '<div class="ic' + (u ? ' lg' : '') + '">' + (u ? '<img src="' + u + '" alt="" onerror="this.parentNode.classList.remove(\'lg\');this.remove()">' : '') + '<span>' + esc(initials(n)) + '</span></div>';
}
function stageChip(s) { return s.stage === 'presales' ? '<span class="chip pre">Presales · tender</span>' : '<span class="chip brand">Project · completed</span>'; }
function chip(s) { return s.status === 'ready' ? '<span class="chip ok">3D model</span>' : '<span class="chip warn">Waiting for layout</span>'; }
function factsHtml(f) { return f ? '<dl class="sf">' + f.map(function (p) { return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('') + '</dl>' : ''; }

/* ---------- header row 2 ---------- */
/* Games: first-person training games in games/. Kept out of SITES, so they are not counted as sites and do not show on the Projects page. */
var GAMES = [
  { id: 'operator-shift', game: true, client: 'Operator Shift', system: 'First-person operator game', status: 'ready', model: 'games/operator-shift.html', img: 'img/operator-shift.jpg',
    facts: [['Stations', 'Wheel sorter, putwall, TSORT, AirRob PRO'], ['Time', '40 seconds each'], ['Plays on', 'Computer, tablet, phone']] }
];
function setTitle(s) {
  var h = s ? '<a class="back" href="./" id="backbtn" aria-label="All sites">← All sites</a>'
            : '<a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a>';
  h += '<span class="app">' + APP_TITLE + '</span><h1>' + esc(s ? s.client + ' · ' + s.system : 'All sites') + '</h1>' + (s ? (s.game ? '<span class="chip brand">Training game</span>' : stageChip(s) + chip(s)) : '') + '<span class="hsp"></span>';
  if (s && s.status === 'ready') h += '<button class="fsbtn" id="fs" type="button">Full screen</button>';
  $('#htitle').innerHTML = h;
  if ($('#backbtn')) $('#backbtn').onclick = function (e) { e.preventDefault(); goHome(); };
  if ($('#fs')) $('#fs').onclick = function () { var f = $('#frameWrap iframe'); if (f && f.requestFullscreen) f.requestFullscreen().catch(function () { }); };
  document.title = (s ? s.client : 'All sites') + ' · ' + APP_TITLE + ' · Forwardlog';
}

/* ---------- home: all sites ---------- */
var S = { ok: false, view: '', fromHome: false, filter: ls(K + 'stage') || 'all', q: '' };
if (!/^(all|project|presales)$/.test(S.filter)) S.filter = 'all';
function drawHome() {
  var ready = SITES.filter(function (s) { return s.status === 'ready'; }).length;
  var n = function (k) { return SITES.filter(function (s) { return s.stage === k; }).length; };
  $('#main').innerHTML =
    '<section class="card hero"><div><h2>' + APP_TITLE + '</h2><p class="big">3D models of our sites</p>' +
    '<p>Completed projects and presales tenders. Open a site to walk around it, watch it run, and check layout dimensions against the drawing.</p></div>' +
    '<div class="hstats"><div><b>' + n('project') + '</b><span>Projects</span></div><div><b>' + n('presales') + '</b><span>Presales</span></div><div><b>' + ready + '</b><span>3D ready of ' + SITES.length + '</span></div></div></section>' +
    '<div class="tools"><input id="q" type="search" placeholder="Search site or system" aria-label="Search sites" autocomplete="off" value="' + esc(S.q) + '">' +
    '<div class="ftabs" id="ftabs" role="group" aria-label="Show"><button type="button" data-f="all">All</button>' +
    STAGES.map(function (g) { return '<button type="button" data-f="' + g.key + '">' + g.name + '</button>'; }).join('') + '</div></div>' +
    '<div id="grid"></div><p class="empty hidden" id="none">No site matches that search.</p>';
  $('#q').addEventListener('input', function () { S.q = this.value; drawGrid(); });
  $('#ftabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.filter = b.dataset.f; ls(K + 'stage', S.filter); drawGrid(); });
  drawGrid();
}
function drawGrid() {
  var q = S.q.trim().toLowerCase();
  var n = 0, total = 0;
  $('#grid').innerHTML = STAGES.map(function (g) {
    if (S.filter !== 'all' && S.filter !== g.key) return '';
    var list = SITES.filter(function (s) { return s.stage === g.key && (!q || (s.client + ' ' + s.system).toLowerCase().indexOf(q) >= 0); });
    total += list.length;
    if (!list.length) return '';
    return '<section class="stage" aria-label="' + g.name + '"><h2 class="gh">' + g.name + '<span>' + g.sub + ' · ' + list.length + (list.length === 1 ? ' site' : ' sites') + '</span></h2>' +
      '<div class="grid">' + list.map(card).join('') + '</div></section>';
  }).join('');
  var games = S.filter === 'all' ? GAMES.filter(function (s) { return !q || (s.client + ' ' + s.system + ' game training').toLowerCase().indexOf(q) >= 0; }) : [];
  total += games.length;
  if (games.length) $('#grid').innerHTML += '<section class="stage" aria-label="Training games"><h2 class="gh">Training games<span>Play the operator\'s job</span></h2><div class="grid">' + games.map(card).join('') + '</div></section>';
  function card(s) {
    return '<a class="site" style="--n:' + (n++) + '" href="#' + s.id + '">' +
      '<div class="pic">' + (s.img ? '<img src="' + s.img + '" alt="' + (s.game ? esc(s.client) + ' game' : '3D model of the ' + esc(s.client) + ' line') + '" loading="lazy">' : pict(s.type)) +
      (s.game ? '<span class="ov ok">Game</span>' : s.status === 'ready' ? '<span class="ov ok">3D model</span>' : '<span class="ov">No model yet</span>') + '</div>' +
      '<div class="sbody"><div class="nm">' + badge(s.client) + '<div><h3>' + esc(s.client) + '</h3><p class="sys">' + esc(s.system) + '</p></div></div>' + factsHtml(s.facts) +
      '<span class="open">' + (s.game ? 'Play →' : s.status === 'ready' ? 'Open 3D model →' : 'See what is needed →') + '</span></div></a>';
  }
  $('#none').classList.toggle('hidden', total > 0);
  $$('#ftabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.f === S.filter); });
}

/* ---------- routes: #  (all sites)   #<site id>  (one site). Each is a history step, so Back/Forward move between them. ---------- */
function route() {
  if (!S.ok) return;
  var id = location.hash.slice(1); if (ALIAS[id]) { location.replace('#' + ALIAS[id]); return; }
  var s = SITES.concat(GAMES).filter(function (x) { return x.id === id; })[0] || null;
  var ready = !!s && s.status === 'ready', wrap = $('#frameWrap');
  S.fromHome = !!s && S.view === 'home';
  S.view = s ? 'site' : 'home';
  document.body.classList.toggle('insite', !!s);
  document.body.classList.toggle('inmodel', ready);
  $('#main').classList.toggle('hidden', ready);
  $('#foot').classList.toggle('hidden', ready);
  wrap.classList.toggle('hidden', !ready);
  setTitle(s);
  if (ready) {
    var cur = wrap.querySelector('iframe');
    if (!cur || cur.dataset.id !== s.id) {
      wrap.innerHTML = '';
      var f = document.createElement('iframe');
      f.src = s.model; f.title = s.game ? s.client + ' game' : '3D model of the ' + s.client + ' line'; f.dataset.id = s.id;
      f.setAttribute('allow', 'fullscreen'); f.setAttribute('allowfullscreen', '');
      wrap.appendChild(f);
    }
  } else wrap.innerHTML = '';
  if (s && !ready) {
    $('#main').innerHTML = '<section class="card todo"><div class="tpic">' + pict(s.type) + '</div><div><div class="nm">' + badge(s.client) + '<h3>' + esc(s.client) + '</h3></div><p class="sys">' + esc(s.system) + '</p><p>' + stageChip(s) + ' ' + chip(s) + '</p>' + factsHtml(s.facts) +
      '<p>' + (s.systems ? 'This site has ' + s.systems + ' systems and no 3D model yet. Once their layouts and photos are in, all ' + s.systems + ' go into one walk-through model of the site, like the JIFEE and Elgini models.' : 'This site has no 3D model yet. Once its layout and photos are in, it gets the same walk-through model as JIFEE.') + '</p></div></section>' +
      '<section class="card"><h2>Needed to build the 3D model</h2><ol class="need">' + NEED.map(function (p) { return '<li><b>' + esc(p[0]) + '</b><span>' + esc(p[1]) + '</span></li>'; }).join('') + '</ol>' +
      '<p class="note">The JIFEE, AD Trends, Watsons and Elgini models were each built from one layout drawing plus site photos or a short video; SNT from its building layout and site photos of all three systems; Jaya Grocer from its layout drawing and photos of the empty building, and GDEX from photos and a video alone.</p></section>';
  }
  if (!s) drawHome();
  window.scrollTo(0, 0);
}
function goHome() { if (S.view === 'site' && S.fromHome) history.back(); else location.hash = ''; }
window.addEventListener('hashchange', route);
/* the model sits under the header: keep its top edge on the header's bottom edge */
(function () { var top = $('header.top'); if (window.ResizeObserver) new ResizeObserver(function () { document.documentElement.style.setProperty('--hh', top.offsetHeight + 'px'); }).observe(top); })();

/* ---------- access: decided in the control centre (Settings → Access), never here ----------
   myPortals lists the portals this person may open. Control-centre admins may open every portal. */
function hasAccess(d) { return !!d && (!!d.admin || (d.portals || []).some(function (p) { return p.key === PORTAL; })); }
function showNoAccess() {
  S.ok = false; S.view = '';
  document.body.classList.remove('insite', 'inmodel');
  $('#frameWrap').innerHTML = ''; $('#frameWrap').classList.add('hidden');
  $('#main').classList.remove('hidden'); $('#foot').classList.remove('hidden');
  setTitle(null); document.title = APP_TITLE + ' · Forwardlog';
  $('#main').innerHTML = '<section class="card noacc"><img alt="" src="icon-180.png"><h2>No access yet</h2>' +
    '<p>You don\'t have access to ' + APP_TITLE + '. Ask an admin to add you in Settings → Access.</p>' +
    '<a class="btn" href="https://forwardlogautomation.github.io/">All portals</a></section>';
}
function showFail(e) {
  $('#main').innerHTML = '<div class="empty">Could not check your access: ' + esc(e.message) + '<br><br><button class="btn sm" type="button" id="retry">Try again</button></div>';
  $('#retry').onclick = function () { location.reload(); };
}

/* ---------- start ---------- */
(function start() {
  $('#logoHome').addEventListener('click', function (e) { e.preventDefault(); if (location.hash.length > 1) goHome(); window.scrollTo(0, 0); });
  var had = !!lastEmail();
  function reveal() { if (window.FL_LOADER_API && $('#main').textContent.trim() !== 'Loading…') FL_LOADER_API.hideSplash(); }
  if (had && hasAccess(cacheGet('access'))) { S.ok = true; route(); reveal(); }      // saved answer on screen while the fresh check runs
  requireLogin(had).then(function () { return api('myPortals', []); }).then(function (d) {
    cacheSet('access', { admin: !!d.admin, portals: (d.portals || []).map(function (p) { return { key: p.key }; }) });
    if (hasAccess(d)) { if (!S.ok) { S.ok = true; route(); } } else { clearCaches(); showNoAccess(); }
    reveal();
  }).catch(function (e) { if (S.ok) toast('Could not check your access: ' + e.message, true); else showFail(e); reveal(); });
})();
