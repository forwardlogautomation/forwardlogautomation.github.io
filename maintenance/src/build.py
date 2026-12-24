#!/usr/bin/env python3
"""Build index.html for the Maintenance portal.

    python3 maintenance/src/build.py [<Apps Script /exec URL>]     (without a URL it keeps the current one)

Shared parts come from the main page (base styles, FL-WIDE v1, FL-LOADER v2) and from
3d-simulation/src/page.js (sign-in, client logos).
"""
import os, re, sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
read = lambda *p: open(os.path.join(root, *p), encoding='utf-8').read()
out = os.path.join(root, 'maintenance', 'index.html')
CLIENT_ID = '91172054296-efavj9to958vrqkdk67pa96fo82466gk.apps.googleusercontent.com'
api = sys.argv[1] if len(sys.argv) > 1 else (re.search(r"var API_URL = '([^']*)'", open(out, encoding='utf-8').read()).group(1) if os.path.exists(out) else '')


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
sim = read('3d-simulation', 'src', 'page.js')
shared = between(sim, 'var APP_TITLE', '/* ---------- the sites')
old = "var APP_TITLE = '3D Simulation', PORTAL = '3d-simulation', K = 's3d_'"
assert shared.count(old) == 1
shared = shared.replace(old, "var APP_TITLE = 'Maintenance', K = 'mt_'") + between(sim, '/* Client logos', 'function stageChip(')

html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#5F7A61">
<title>Maintenance · Forwardlog</title>
<link rel="icon" type="image/png" sizes="32x32" href="icon-32.png">
<link rel="icon" type="image/png" sizes="64x64" href="icon-64.png">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="stylesheet" href="/fonts/fonts.css">
{base}
<style>
{read('maintenance', 'src', 'page.css')}</style>
{wide}
</head>
<body>
<script>window.FL_LOADER={{"quiet": [], "messages": {{"completeVisit": "Saving the visit\\u2026"}}, "app": "Maintenance"}}</script>
{loader}
<header class="top">
  <a class="logolink" id="logoHome" href="./" aria-label="Home" title="Home"><img class="logo" alt="Forwardlog" src="/logo.png"></a>
  <div id="acct"></div>
  <div class="htitle" id="htitle"><a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a><span class="app">Maintenance</span><h1>All machines</h1></div>
</header>
<main id="main"><div class="empty">Loading…</div></main>
<footer class="tag">Forwardlog <b>Automation</b></footer>
<script>
var API_URL = {api!r}, CLIENT_ID = {CLIENT_ID!r};
{shared}
{read('maintenance', 'src', 'page.js')}</script>
</body>
</html>
'''
open(out, 'w', encoding='utf-8').write(html)
print('wrote', os.path.normpath(out), len(html), 'bytes', 'API set' if api else 'NO API URL')
