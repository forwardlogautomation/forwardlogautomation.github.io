#!/usr/bin/env python3
"""Build index.html for the Sorting Report portal.

    python3 src/build.py <API_URL> [path to forwardlogautomation.github.io/index.html]

Takes the shared Forwardlog parts (base styles, FL-WIDE v1, FL-LOADER v2) from the main page so they stay identical,
then adds this portal's own page.css and page.js.
"""
import os, re, sys

here = os.path.dirname(os.path.abspath(__file__))
api = sys.argv[1] if len(sys.argv) > 1 else 'API_URL_HERE'
main_page = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, '..', '..', 'index.html')
CLIENT_ID = '91172054296-efavj9to958vrqkdk67pa96fo82466gk.apps.googleusercontent.com'

m = open(main_page, encoding='utf-8').read()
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
<title>Sorting Report · Forwardlog</title>
<link rel="icon" type="image/png" sizes="32x32" href="icon-32.png">
<link rel="icon" type="image/png" sizes="64x64" href="icon-64.png">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="stylesheet" href="/fonts/fonts.css">
{base}
<style>
{css}</style>
{wide}
</head>
<body>
<script>window.FL_LOADER={{"quiet": ["status", "contacts"], "messages": {{"request": "Sending your request\\u2026", "file": "Getting the file for the preview\\u2026", "share": "Sending the email\\u2026", "sharePreview": "Making the preview\\u2026"}}, "app": "Sorting Report"}}</script>
{loader}
<header class="top">
  <a class="logolink" id="logoHome" href="./" aria-label="Home" title="Home"><img class="logo" alt="Forwardlog" src="/logo.png"></a>
  <div id="acct"></div>
  <div class="htitle" id="htitle"><a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a><span class="app">Sorting Report</span><h1>Projects</h1></div>
</header>
<main id="main"><div class="empty">Loading…</div></main>
<footer class="tag">Forwardlog <b>Automation</b></footer>
<script>
var API_URL = {api!r}, CLIENT_ID = {CLIENT_ID!r};
{js}</script>
</body>
</html>
'''
out = os.path.join(here, '..', 'index.html')
open(out, 'w', encoding='utf-8').write(html)
print('wrote', os.path.normpath(out), len(html), 'bytes')
