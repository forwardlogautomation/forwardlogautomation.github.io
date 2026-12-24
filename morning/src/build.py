#!/usr/bin/env python3
"""Build index.html for the Morning Check page.

    python3 morning/src/build.py

Shared parts come from the other pages at build time:
  index.html                       base styles, FL-WIDE v1, FL-LOADER v2
  3d-simulation/src/page.js        sign-in, client logos
  sorting-report/src/page.js       date and number helpers, solution names
  sorting-report/index.html        Sorting Report API URL (this page has no backend of its own)
"""
import os, re

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
read = lambda *p: open(os.path.join(root, *p), encoding='utf-8').read()
CLIENT_ID = '91172054296-efavj9to958vrqkdk67pa96fo82466gk.apps.googleusercontent.com'


def between(s, a, b):
    i = s.index(a)
    return s[i:s.index(b, i)]


m = read('index.html')
base = re.search(r'<style>:root\{.*?</style>', m, re.S).group(0)
cut = base.find(':root{--fl:')
if cut > 0:
    base = base[:base.rfind('/*', 0, cut)].rstrip() + '\n</style>'
wide = re.search(r'<style id="fl-wide">.*?</style>', m, re.S).group(0)
loader = re.search(r'<!-- FL-LOADER v2:.*?</script>', m, re.S).group(0)
api = re.search(r"var API_URL = '([^']+)'", read('sorting-report', 'index.html')).group(1)
sim, rep = read('3d-simulation', 'src', 'page.js'), read('sorting-report', 'src', 'page.js')
shared = between(sim, 'var APP_TITLE', '/* ---------- the sites')
old = "var APP_TITLE = '3D Simulation', PORTAL = '3d-simulation', K = 's3d_'"
assert shared.count(old) == 1
shared = shared.replace(old, "var APP_TITLE = 'Morning Check', K = 'mc_'") + between(sim, '/* Client logos', 'function stageChip(')
helpers = between(rep, 'var MON =', '/* ---------- shared Forwardlog sign-in') + between(rep, "/* Each client's solution", 'function initials(')

html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#5F7A61">
<title>Morning Check · Forwardlog</title>
<link rel="icon" type="image/png" sizes="32x32" href="icon-32.png">
<link rel="icon" type="image/png" sizes="64x64" href="icon-64.png">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="stylesheet" href="/fonts/fonts.css">
{base}
<style>
{read('morning', 'src', 'page.css')}</style>
{wide}
</head>
<body>
<script>window.FL_LOADER={{"quiet": ["project"], "messages": {{}}, "app": "Morning Check"}}</script>
{loader}
<header class="top">
  <a class="logolink" id="logoHome" href="./" aria-label="Home" title="Home"><img class="logo" alt="Forwardlog" src="/logo.png"></a>
  <div id="acct"></div>
  <div class="htitle" id="htitle"><a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a><span class="app">Morning Check</span><h1>All sorters</h1></div>
</header>
<main id="main"><div class="empty">Loading…</div></main>
<footer class="tag">Forwardlog <b>Automation</b></footer>
<script>
var API_URL = {api!r}, CLIENT_ID = {CLIENT_ID!r};
{shared}
{helpers}
{read('morning', 'src', 'rules.js')}
{read('morning', 'src', 'page.js')}</script>
</body>
</html>
'''
out = os.path.join(root, 'morning', 'index.html')
open(out, 'w', encoding='utf-8').write(html)
print('wrote', os.path.normpath(out), len(html), 'bytes')
