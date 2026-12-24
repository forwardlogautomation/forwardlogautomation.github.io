#!/usr/bin/env python3
"""Build videos/index.html from page.html and films.js (names, texts and specifications of the videos).

    python3 src/build.py          needs node and ffprobe; reads length and size from the .mp4 files beside index.html
"""
import json, os, subprocess
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.dirname(here)
films = json.loads(subprocess.check_output(['node', '-e', open(here + '/films.js', encoding='utf-8').read() + ';console.log(JSON.stringify(FILMS))']))
def info(f):
    p = f'{out}/{f}.mp4'
    d = round(float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p])))
    return {'file': f, 'len': f'{d // 60}:{d % 60:02d}', 'size': f'{os.path.getsize(p) / 1e6:.0f} MB'}
NAMES = {'wheel': ('Wheel Sorter', 'wheel-sorter'), 'putwall': ('Automatic Putwall', 'automatic-putwall'), 'tsort': ('T-Sort + 3D Sorter', 't-sort-3d-sorter'), 'airrob': ('AIRROB', 'airrob')}
V = [dict(id='all', name='All systems', sub='Four systems in one video: how each one works, its specifications and where it fits.', **info('all-systems'))]
for k, (n, f) in NAMES.items():
    V.append(dict(id=k, name=n, sub=films[k]['sub'], specs=films[k]['specs'], **info(f)))
html = open(here + '/page.html', encoding='utf-8').read().replace('/*DATA*/[]', json.dumps(V, ensure_ascii=False).replace('</', '<\\/'))
open(out + '/index.html', 'w', encoding='utf-8').write(html); print('index.html', len(html), [(v['name'], v['len'], v['size']) for v in V])
