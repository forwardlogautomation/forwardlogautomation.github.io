#!/usr/bin/env python3
"""Build index.html for the 3D Simulation portal.

    python3 src/build.py [path to forwardlogautomation.github.io/index.html]

Takes the shared Forwardlog parts (base styles, FL-WIDE v1, FL-LOADER v2) and the control-centre API URL from the
main page so they stay identical, then adds this portal's own page.css and page.js.
The portal has no backend of its own: access is checked with the control centre's myPortals.
"""
import os, re, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
main_page = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', '..', 'index.html')
CLIENT_ID = '91172054296-efavj9to958vrqkdk67pa96fo82466gk.apps.googleusercontent.com'
THREE = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'   # the version the models load

m = open(main_page, encoding='utf-8').read()
api = re.search(r"var API_URL = '([^']+)'", m).group(1)
base = re.search(r'<style>:root\{.*?</style>', m, re.S).group(0)
cut = base.find(':root{--fl:')                     # the main page's own hub styles start here: leave them out
if cut > 0:
    base = base[:base.rfind('/*', 0, cut)].rstrip() + '\n</style>'
wide = re.search(r'<style id="fl-wide">.*?</style>', m, re.S).group(0)
loader = re.search(r'<!-- FL-LOADER v2:.*?</script>', m, re.S).group(0)
css = open(os.path.join(here, 'page.css'), encoding='utf-8').read()
js = open(os.path.join(here, 'page.js'), encoding='utf-8').read()

html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#5F7A61">
<title>All sites · 3D Simulation · Forwardlog</title>
<link rel="icon" type="image/png" sizes="32x32" href="icon-32.png">
<link rel="icon" type="image/png" sizes="64x64" href="icon-64.png">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="stylesheet" href="/fonts/fonts.css">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="prefetch" href="{THREE}" as="script" crossorigin="anonymous">
{base}
<style>
{css}</style>
{wide}
</head>
<body>
<script>window.FL_LOADER={{"quiet": [], "messages": {{}}, "app": "3D Simulation"}}</script>
{loader}
<header class="top">
  <a class="logolink" id="logoHome" href="./" aria-label="Home" title="Home"><img class="logo" alt="Forwardlog" src="/logo.png"></a>
  <div id="acct"></div>
  <div class="htitle" id="htitle"><a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a><span class="app">3D Simulation</span><h1>All sites</h1></div>
</header>
<main id="main"><div class="empty">Loading…</div></main>
<div id="frameWrap" class="hidden"></div>
<footer class="tag" id="foot">Forwardlog <b>Automation</b></footer>
<script>
var API_URL = {api!r}, CLIENT_ID = {CLIENT_ID!r};
{js}</script>
</body>
</html>
'''
out = os.path.join(here, '..', 'index.html')
open(out, 'w', encoding='utf-8').write(html)
print('wrote', os.path.normpath(out), len(html), 'bytes')

# the Projects page is built from this portal's site list and sign-in: keep it up to date
projects = os.path.join(here, '..', '..', 'projects', 'src', 'build.py')
if os.path.exists(projects):
    subprocess.run([sys.executable, projects], check=True)
