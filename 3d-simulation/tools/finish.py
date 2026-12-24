# turn a bake into the files the page loads: finish.py <site> <capture dir> <out dir> <width px>
import numpy as np,cv2,json,sys,os
HERE=os.path.dirname(os.path.abspath(__file__))
site,cap,out,W=sys.argv[1:4]+[int(sys.argv[4])]
CFG=json.load(open(HERE+'/bake_sites.json'))[site];F=CFG['floor'];D=np.load(out+'/bake.npz');dst=f'{HERE}/../sites/real/{site}/';os.makedirs(dst,exist_ok=True)
H=round(W*F['d']/F['w']);rng=np.random.default_rng(7)
L=D['floor'].astype(np.float32);L=np.minimum(L,np.percentile(L,99.8));px=L.shape[1]/F['w']
L=cv2.GaussianBlur(L,(0,0),max(.8,.045*px));L=cv2.resize(L,(W,H),interpolation=cv2.INTER_CUBIC).clip(0)
if 'skyL' in CFG:L=np.power(np.clip(L,0,1),.85)*CFG['skyL']+CFG['sunL']
def noise(m):     # smooth noise with features of about m metres
    h,w=max(2,int(F['d']/m)),max(2,int(F['w']/m));return cv2.resize(rng.standard_normal((h,w)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)
def warp(a,k):
    X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32));s=W/F['w'];return cv2.remap(a,X+(noise(3.2)+.5*noise(1.3))*k*s,Y+(noise(3.7)+.5*noise(1.1))*k*s,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
A=np.full((H,W),CFG.get('albedo',.36),np.float32)
st=warp(noise(6)+.7*noise(2.6)+.45*noise(1.1),.9);sk=CFG.get('stain',1);A*=1-.17*sk*np.clip(st-.35,0,1.6)+.05*sk*np.clip(-st-.2,0,1.5)
A*=1+.05*noise(12)+.02*noise(.35)+.015*rng.standard_normal((H,W)).astype(np.float32)
for i in range(int(F['w']*F['d']/45)):     # tyre and drag marks
    x,y=rng.uniform(0,W),rng.uniform(0,H);a=rng.choice([0,np.pi/2])+rng.normal(0,.25);l=rng.uniform(1,7)*W/F['w'];q=np.array([[x,y],[x+np.cos(a)*l/2+rng.normal(0,8),y+np.sin(a)*l/2+rng.normal(0,8)],[x+np.cos(a)*l,y+np.sin(a)*l]]);t=np.linspace(0,1,24)[:,None];c=(1-t)**2*q[0]+2*t*(1-t)*q[1]+t*t*q[2]
    x0,y0=np.maximum(c.min(0).astype(int)-6,0);x1,y1=np.minimum(c.max(0).astype(int)+7,[W,H]);
    if x1<=x0 or y1<=y0:continue
    m=np.zeros((y1-y0,x1-x0),np.uint8);cv2.polylines(m,[(c-[x0,y0]).astype(np.int32)],False,255,int(rng.integers(1,4)),cv2.LINE_AA);A[y0:y1,x0:x1]*=1-cv2.GaussianBlur(m,(0,0),1.2).astype(np.float32)/255*rng.uniform(.06,.2)
j=CFG.get('joint',6);s=W/F['w']
for g,N,ax in((F['x']-F['w']/2,W,1),(F['z']-F['d']/2,H,0)):
    k=np.ceil(g/j)*j
    while (k-g)*s<N-2:
        i=int((k-g)*s)
        if ax:A[:,i:i+1]*=.72
        else:A[i:i+1]*=.72
        k+=j
rgb=np.stack([A*.985,A,A*1.0],2)*np.array([.985,1,1.012])[None,None,::-1]*L if False else np.stack([A,A*.995,A*.965],2)*L
if 'extra' in CFG:exec(CFG['extra'])
k=float(np.percentile(rgb,99.7));srgb=np.clip(rgb/k,0,1);srgb=np.where(srgb<=.0031308,srgb*12.92,1.055*srgb**(1/2.4)-.055)
cv2.imwrite(dst+'floor.jpg',(srgb[:,:,::-1]*255+rng.uniform(-.5,.5,srgb.shape)).clip(0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,80])
meta={'floor':{**F,'k':round(k,4),'rough':CFG.get('rough',.4),'env':CFG.get('floorEnv',.5)},'ao':{}}
from scipy.spatial import cKDTree
G={e['ao']:e for e in json.load(open(cap+'/geo.json')) if e['ao']};raw=np.fromfile(cap+'/geo.bin',np.uint8);D={n:D[n] for n in D.files}
for n in list(D):      # calm the sampling noise on walls and roof
    if n in('h_HwallS','h_HwallN','h_HwallW','h_HwallE','h_Hroof'):
        e=G[n[2:]];P=raw[e['p'][0]:e['p'][0]+e['p'][1]*4].view(np.float32).reshape(-1,3);d,i=cKDTree(P).query(P,k=min(40,len(P)));w=np.exp(-(d/1.3)**2)[:,:,None];D[n]=(np.minimum(D[n][i],np.percentile(D[n],98))*w).sum(1)/w.sum(1)
if 'skyL' in CFG:
    meta['floor']['sun']=round(CFG['sunL']/(CFG['sunL']+CFG['skyL']),3)
    y=np.power(np.clip(cv2.GaussianBlur(D['yard'],(0,0),1.1),0,1),.85)*CFG['skyL']+CFG['sunL'];Y=CFG['yard'];n=2048;y=cv2.resize(y,(n,n),interpolation=cv2.INTER_CUBIC)
    W=H=n;F0=F;F=Y;a=.21*(1+.025*warp(noise(16)+.6*noise(6),2)+.03*noise(1.5)+.05*rng.standard_normal((n,n)).astype(np.float32));c=np.stack([a,a*1.01,a*1.04],2)*y;kk=float(np.percentile(c,99.8));t=np.clip(c/kk,0,1);t=np.where(t<=.0031308,t*12.92,1.055*t**(1/2.4)-.055)
    cv2.imwrite(dst+'yard.jpg',(t[:,:,::-1]*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,78]);meta['yard']={**Y,'k':round(kk,4)};F=F0
hk=[D[n] for n in D if n[:2]=='h_' and 'lamp' not in n];buf=b''
hallK=float(np.percentile(np.concatenate([h.max(1) for h in hk]),99.5)) if hk else 1;meta['hallK']=round(hallK,4)
for n in D:
    if n[:2]=='h_':b=(np.clip(D[n].mean(1)/hallK+CFG.get('hallAmb',0),0,1)*255).astype(np.uint8)
    elif n[2:] in CFG.get('noAO',[]):continue
    elif n[:2]=='a_':b=(111+144*np.clip(D[n],0,1)).astype(np.uint8)
    else:continue
    meta['ao'][n[2:]]=[len(buf),len(b)];buf+=b.tobytes()
open(dst+'ao.bin','wb').write(buf);json.dump(meta,open(dst+'meta.json','w'))
if 'env' in D:
    e=np.minimum(D['env'],40).astype(np.float32);e=e*np.float32(CFG.get('envK',1));e=cv2.resize(e,(CFG.get('envW',1024),CFG.get('envW',1024)//2),interpolation=cv2.INTER_AREA);cv2.imwrite(dst+'env.hdr',e[:,:,::-1])
print({f:os.path.getsize(dst+f) for f in os.listdir(dst)},'k',k,'hallK',hallK)
