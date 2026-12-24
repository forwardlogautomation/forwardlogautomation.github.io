import sys,io; from filmlib import *; from shots import SH
mode=sys.argv[1]; ids=sys.argv[2].split(','); W,H=(960,540) if mode=='prev' else (1920,1080)
CAM="""a=>{const s=window.__cs=(a.i===0?{}:window.__cs||{});const ev=__v.ev;const c=(0,eval)('(ev)=>('+a.cam+')')(ev)(a.u,s);return c;}"""
from PIL import Image,ImageDraw
def run(p,site,shots):
    b,pg=openpage(p,site,W,H); now=0
    for sh in sorted(shots,key=lambda s:s['pre']):
        t0=time.time()
        if sh.get('js'): pg.evaluate(sh['js'])
        if sh['pre']>now: pre(pg,sh['pre']-now); now=sh['pre']
        if sh.get('until'):
            r=pg.evaluate("c=>{const ev=__v.ev,f=(0,eval)('(ev)=>('+c+')')(ev);let k=0;while(!f()&&k++<12000){__v.step(.02);window.__now+=20;}return k}",sh['until']); print(sh['id'],'waited',r*.02)
        n=round(sh['sec']*30); ims=[]
        frame(pg,[0,2,9],[0,0,0],45,w=W,h=H,dt=.0001,skip=True)
        out=None
        if mode=='film':
            import subprocess
            d=f'fr/{sh["id"]}'; os.makedirs(d,exist_ok=True)
        for i in range(n):
            u=i/(n-1); c=pg.evaluate(CAM,dict(cam=sh['cam'],u=u,i=i)); want=mode=='film' or i in(0,n//2,n-1)
            if want: d0=frame(pg,c['p'],c['t'],c['f'],w=W,h=H)
            else: pg.evaluate("()=>{__v.step(1/60);__v.step(1/60);window.__now+=33.3;}")
            if mode=='film': open(f'{d}/{i:04d}.jpg','wb').write(d0)
            elif want: ims.append(Image.open(io.BytesIO(d0)))
        now+=0
        if mode=='prev':
            o=Image.new('RGB',(960*3,540)); [o.paste(im,(960*k,0)) for k,im in enumerate(ims)]; ImageDraw.Draw(o).text((8,8),sh['id'],fill='red'); o.resize((1920,360)).save(f'f/p_{sh["id"]}.jpg',quality=88)
        print(sh['id'],n,'frames',round(time.time()-t0,1),'s',flush=True)
    b.close()
with sync_playwright() as p:
    S0=[s for s in SH if s['id'] in ids]
    for site in dict.fromkeys(s['site'] for s in S0): run(p,site,[s for s in S0 if s['site']==site])
