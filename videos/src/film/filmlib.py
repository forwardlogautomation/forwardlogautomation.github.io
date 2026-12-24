import os; REPO=os.environ.get('REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import re,json,base64,time,os,sys
from playwright.sync_api import sync_playwright
R=os.environ['THREE_DIR'].rstrip('/')+'/'; S=REPO+'/3d-simulation/sites/'
NAMES={'elgini':[("fillText('ELGINI',","fillText('SORTER',")],'ad-trends':[("fillText('ALAIN DELON',","fillText('SORTER',")],'watsons':[("fillText('WATSONS',","fillText('PUTWALL',")],'snt':[("fillText('SNT',","fillText('STATION',")]}
def source(site):
    s=open(S+site+'.html').read()
    n=s.count('const clock=new THREE.Clock();'); assert n==1,(site,n)
    s=s.replace('const clock=new THREE.Clock();','window.__v={ev:s=>eval(s),THREE,camera,controls,renderer,scene,labelR,step,get simT(){try{return simT}catch(e){return 0}}};labelR.render=()=>{};controls.enableDamping=false;controls.update=()=>{};const clock={getDelta:()=>window.__dt||0};',1)
    a=s.index('window.__v='); i=s.index('requestAnimationFrame(loop)',a); s=s[:i]+'window.__loop=loop'+s[i+len('requestAnimationFrame(loop)'):]
    for x,y in NAMES.get(site,[]):
        assert x in s,(site,x); s=s.replace(x,y)
    return s
INIT="""window.__now=1000;window.__dt=0;performance.now=()=>window.__now;
addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='#panel,.top,.hint,.labels,#load{display:none!important}';document.head.append(s)});"""
FR="""a=>{const v=__v,c=v.camera;if(!window.__sz){window.__sz=1;v.renderer.setPixelRatio(1);v.renderer.setSize(a.w,a.h);c.aspect=a.w/a.h;}
 c.clearViewOffset&&c.clearViewOffset();c.position.set(...a.p);v.controls.target.set(...a.t);c.fov=a.f;c.near=a.n||.05;c.up.set(0,1,0);c.lookAt(v.controls.target);c.updateProjectionMatrix();c.updateMatrixWorld();
 window.__dt=a.dt;window.__now+=a.dt*1000;window.__loop();if(a.skip)return '';return v.renderer.domElement.toDataURL('image/jpeg',a.q||.94);}"""
ARGS={'sw':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],'gl':['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist'],'egl':['--use-gl=egl','--ignore-gpu-blocklist'],'vk':['--use-angle=vulkan','--ignore-gpu-blocklist']}
def openpage(p,site,w=1920,h=1080,be='sw',seed=7):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS[be]); pg=b.new_page(viewport={'width':w,'height':h}); pg.set_default_timeout(600000)
    pg.on('pageerror',lambda e:print('ERR',site,str(e)[:300],flush=True))
    pg.add_init_script(INIT); src=source(site)
    pg.route('**/cdn.jsdelivr.net/npm/three@0.160.0/**',lambda r:r.fulfill(path=R+r.request.url.split('three@0.160.0/')[1],content_type='text/javascript'))
    pg.route('**/sites/'+site+'.html*',lambda r:r.fulfill(body=src,content_type='text/html')); pg.route('**accounts.google.com**',lambda r:r.abort())
    pg.goto('http://localhost:8123/3d-simulation/sites/'+site+'.html',wait_until='commit')
    for _ in range(300):
        time.sleep(1)
        if pg.evaluate('()=>!!window.__loop'): break
    else: raise SystemExit('no start '+site)
    time.sleep(1)
    return b,pg
def frame(pg,p,t,f,dt=1/30,w=1920,h=1080,q=.94,n=None,skip=False):
    r=pg.evaluate(FR,dict(p=p,t=t,f=f,dt=dt,w=w,h=h,q=q,n=n,skip=skip)); return None if skip else base64.b64decode(r.split(',')[1])

def pre(pg,sec,sub=.02):
    pg.evaluate("([n,h])=>{for(let i=0;i<n;i++)__v.step(h);window.__now+=n*h*1000;}",[int(sec/sub),sub])
