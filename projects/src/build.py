#!/usr/bin/env python3
"""Build index.html for the Projects page (the project view of the site, version 2 of the main page).

    python3 projects/src/build.py

Everything shared is taken from the other pages at build time, so the two versions stay the same:
  ../../index.html                      base styles, FL-WIDE v1, FL-LOADER v2, control-centre API URL
  ../../3d-simulation/src/page.js       sign-in, site list (SITES), pictograms, client logos
  ../../sorting-report/src/page.js      date / number helpers, online text, 7-day bars, solution names
  ../../sorting-report/index.html       Sorting Report API URL
Run it again after changing any of these (3d-simulation/src/build.py runs it for you).
"""
import os, re

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..', '..')
read = lambda *p: open(os.path.join(root, *p), encoding='utf-8').read()
CLIENT_ID = '91172054296-efavj9to958vrqkdk67pa96fo82466gk.apps.googleusercontent.com'


def between(s, a, b):
    i = s.index(a)
    return s[i:s.index(b, i)]


def swap(s, old, new, n=1):
    assert s.count(old) == n, f'expected {n} × {old!r}, found {s.count(old)}'
    return s.replace(old, new)


m = read('index.html')
api = re.search(r"var API_URL = '([^']+)'", m).group(1)
base = re.search(r'<style>:root\{.*?</style>', m, re.S).group(0)
cut = base.find(':root{--fl:')
if cut > 0:
    base = base[:base.rfind('/*', 0, cut)].rstrip() + '\n</style>'
wide = re.search(r'<style id="fl-wide">.*?</style>', m, re.S).group(0)
loader = re.search(r'<!-- FL-LOADER v2:.*?</script>', m, re.S).group(0)
report_api = re.search(r"var API_URL = '([^']+)'", read('sorting-report', 'index.html')).group(1)

sim = read('3d-simulation', 'src', 'page.js')
shared = between(sim, 'var APP_TITLE', '/* ---------- header row 2')
shared = swap(shared, "var APP_TITLE = '3D Simulation', PORTAL = '3d-simulation', K = 's3d_'", "var APP_TITLE = 'Projects', K = 'pj_'")
shared = swap(shared, 'function api(fn, args) {', 'function api(fn, args, url) {')      # this page calls two backends
shared = swap(shared, 'return api(fn, args);', 'return api(fn, args, url);', 2)
shared = swap(shared, 'fetch(API_URL,', 'fetch(url || API_URL,')
rep = read('sorting-report', 'src', 'page.js')
helpers = (between(rep, 'var MON =', '/* ---------- shared Forwardlog sign-in') + between(rep, 'function sum(', '/* Client logos')
           + between(rep, '/* Each client\'s solution', 'function initials(') + between(rep, 'function kindTxt(', '\n') + '\n')

css = read('projects', 'src', 'page.css')
js = read('projects', 'src', 'page.js')

html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#5F7A61">
<title>All projects · Projects · Forwardlog</title>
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
<script>window.FL_LOADER={{"quiet": [], "messages": {{}}, "app": "Projects"}}</script>
{loader}
<header class="top">
  <a class="logolink" id="logoHome" href="./" aria-label="Home" title="Home"><img class="logo" alt="Forwardlog" src="/logo.png"></a>
  <div id="acct"></div>
  <div class="htitle" id="htitle"><a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a><span class="app">Projects</span><h1>All projects</h1></div>
</header>
<main id="main"><div class="empty">Loading…</div></main>
<div id="panes" class="hidden"></div>
<footer class="tag" id="foot">Forwardlog <b>Automation</b></footer>
<script>
var API_URL = {api!r}, REPORT_API = {report_api!r}, CLIENT_ID = {CLIENT_ID!r};
{shared}
{helpers}
{js}</script>
</body>
</html>
'''
out = os.path.join(root, 'projects', 'index.html')
open(out, 'w', encoding='utf-8').write(html)
print('wrote', os.path.normpath(out), len(html), 'bytes')
