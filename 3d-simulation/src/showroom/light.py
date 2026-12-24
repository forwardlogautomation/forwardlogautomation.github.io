#!/usr/bin/env python3
"""after ../../tools/finish.py showroom <cap> <out> 2048: light.py <cap> <out>
packs the floor picture, the light per wall point (smoothed, dark corners lifted as a camera does) and the reflections into sites/real/showroom/light.js"""
import base64,json,os,sys,cv2,numpy as np
from scipy.spatial import cKDTree
cap,out=sys.argv[1:3];D=os.path.dirname(os.path.abspath(__file__))+'/../../sites/real/showroom/';b=lambda x:base64.b64encode(x).decode()
B=np.load(out+'/bake.npz');G={e['ao']:e for e in json.load(open(cap+'/geo.json')) if e['ao']};raw=np.fromfile(cap+'/geo.bin',np.uint8)
al={'Hupf':.6};V={}
for k,e in G.items():
    P=raw[e['p'][0]:e['p'][0]+e['p'][1]*4].view(np.float32).reshape(-1,3);I=raw[e['i'][0]:e['i'][0]+e['i'][1]*4].view(np.uint32).reshape(-1,3)
    n=np.zeros_like(P);fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]])
    for c in range(3):np.add.at(n,I[:,c],fn)
    l=np.linalg.norm(n,axis=1);n/=np.maximum(l,1e-9)[:,None];v=B['h_'+k].mean(1);assert len(v)==len(P),(k,len(v),len(P))
    T=cKDTree(P);r=v.copy()
    for i in np.where(l>1e-9)[0]:
        q=np.array(T.query_ball_point(P[i],.62));q=q[(n[q]@n[i]>.9)&(np.abs((P[q]-P[i])@n[i])<.03)];q=q[v[q]>.2*np.median(v[q])]
        if len(q):w=np.exp(-(((P[q]-P[i])**2).sum(1))/(2*.24**2));r[i]=(v[q]*w).sum()/w.sum()
    V[k]=(r,l>1e-9)
ref=np.percentile(np.concatenate([r[m] for r,m in V.values()]),96);buf=b'';ao={}
for k,(r,m) in V.items():
    t=np.clip(np.power(np.clip(r/ref,0,1.2),.56)*.93,.12,1);ao[k]=[len(buf),len(t)];buf+=(t*255).astype(np.uint8).tobytes();print(k,round(float(t[m].mean()),2),end=' ')
e=cv2.imread(D+'env.hdr',cv2.IMREAD_UNCHANGED)[:,:,::-1];e=cv2.resize(e,(384,192),interpolation=cv2.INTER_AREA);Y=np.maximum(e.mean(2),1e-4);e=e*(np.power(Y/.5,-.35))[:,:,None]
m=np.maximum(e.max(2),1e-9);x=np.ceil(np.log2(m));s=np.exp2(8-x);R=np.concatenate([np.clip(e*s[:,:,None],0,255),(x+128)[:,:,None]],2).astype(np.uint8)
meta={'floor':json.load(open(D+'meta.json'))['floor'],'ao':ao,'env':[384,192],'hallK':1}
open(D+'light.js','w').write('window.LIGHT=(()=>{const u=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));return {gain:1,meta:%s,floor:"data:image/jpeg;base64,%s",lit:u("%s"),env:u("%s")};})();'%(json.dumps(meta),b(open(D+'floor.jpg','rb').read()),b(buf),b(R.tobytes())))
for f in('env.hdr','ao.bin','meta.json','floor.jpg'):os.remove(D+f)
print(os.path.getsize(D+'light.js'))
