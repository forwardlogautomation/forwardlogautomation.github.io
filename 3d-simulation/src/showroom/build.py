#!/usr/bin/env python3
"""Showroom planner: python3 build.py            -> ../../sites/showroom.html (light in sites/real/showroom/light.js)
                    python3 build.py one OUT.html -> one self-contained file (light and logo inside)"""
import base64,json,re,sys,os
H=os.path.dirname(os.path.abspath(__file__));S=H+'/../../sites';rd=lambda f:open(f,encoding='utf8').read()
kit=rd(S+'/real/kit.js');a=kit.index('const FACE=');b=kit.index('/* ---------- canvas textures')
box=kit[a:b].replace('export function','function')
main='\n'.join(rd(f'{H}/{f}.js') for f in('room','items','app','sim')).replace('/*CBOX*/',box)
page=rd(H+'/page.html').replace('/*MAIN*/',main);one=len(sys.argv)>1 and sys.argv[1]=='one'
light=S+'/real/showroom/light.js'
if one:
    page=page.replace('<!--FONTS-->','<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap">')
    logo='data:image/png;base64,'+base64.b64encode(open(H+'/../../../logo.png','rb').read()).decode()
    page=page.replace('<!--LIGHT-->',f'<script>window.LOGO_SRC="{logo}"</script>\n<script>{rd(light)}</script>');out=sys.argv[2]
else:
    page=page.replace('<!--FONTS-->','<link rel="icon" type="image/png" sizes="32x32" href="../icon-32.png">\n<link rel="stylesheet" href="/fonts/fonts.css">').replace('<!--LIGHT-->','<script src="real/showroom/light.js"></script>');out=S+'/showroom.html'
open(out,'w',encoding='utf8').write(page);print(out,len(page))
