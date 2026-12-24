from shots3d import *
M={}
for id in PEOPLE:
    if not os.path.exists(f'{B}sc/{id}/d.json'): continue
    d=json.load(open(f'{B}sc/{id}/d.json')); c=d['cam'][len(d['cam'])//2]; cam=dict(p=c['p'],t=c['t'],f=c['f']); cam.update(CAM.get(id,{})); p=np.array(cam['p'],float); t=np.array(cam['t'],float); f=t-p; D=np.linalg.norm(f); f/=D; r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); sd=np.array(HALL[d['site']]['sun']['dir'],float); sd/=np.linalg.norm(sd)
    q=t+sd*.5-p; q0=t-p; k=540/math.tan(math.radians(cam['f'])/2); pr=lambda q:np.array([q@r/(q@f)*k,-q@u/(q@f)*k]); a=pr(q)-pr(q0); M[id]=dict(dx=float(a[0]/np.hypot(*a)),dy=float(a[1]/np.hypot(*a)),toward=float(-(sd@f)),dist=float(D))
json.dump(M,open(B+'meta.json','w')); print({k:[round(x,2) for x in v.values()] for k,v in M.items()})
