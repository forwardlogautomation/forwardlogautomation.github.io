# the 20 film shots: hall and light, camera, workers
from people import *
F1,M3,M7,M8='Construction_Female_01','Construction_Male_03','Construction_Male_07','Construction_Male_08'
SUN=lambda e,d,col=(1,.74,.46):dict(e=e,dir=d,col=col)
HALL=dict(
 jifee=dict(x0=-14,x1=42,z0=-5.2,z1=22,h=8.4,wins='NS',win=(3.4,7.4),lamps=(7,3,7.7),lampw=150,sun=SUN(22,(.55,-.62,.70)),skyk=.42),
 elgini=dict(x0=-19,x1=24,z0=-8.2,z1=2.75,h=4.7,wins='S',win=(3.0,4.5),lamps=(8,2,4.6),lampw=70,sun=SUN(22,(.35,-.62,-.72)),skyk=.45,dado=1.0),
)
def skip_jifee(o,m,lo,hi): return any(k in o['n'] for k in ('Roof_','WallA','WallB','WallR','WallL')) or (max(hi-lo)>25 and m['col']==[0,0,0])
def skip_elgini(o,m,lo,hi): return (max(hi-lo)>20 and (hi-lo)[1]>4.9) or (max(hi-lo)>20 and lo[1]>4.5) or (m['map']!=-1 and m['rough']==.8 and max(hi-lo)>4 and lo[1]>-.05 and hi[1]<.05)
SKIP=dict(jifee=skip_jifee,elgini=skip_elgini)
CAM=dict(t4=dict(p=[17.95,2.35,7.75],t=[16.55,1.12,10.95],f=50),w1=dict(p=[-3.35,3.75,6.5],t=[6.9,.75,-.25]),a2=dict(p=[-44.6,2.05,21.06],t=[-47.1,1.30,21.14],f=60),a4=dict(p=[9.9,1.15,8.65],t=[7.75,.45,6.45],f=48)); PEOPLE={}
def spawn(s,lo=1):   # parcels that start during the shot: [(first frame, object)]
    L=[]
    for i,o in s.rec.items():
        f=s.d['O'][i]['f']
        if f>=lo: L.append((f,o))
    return sorted(L,key=lambda a:a[0])
def near(s,x,z,r=.9,name=None): return [o for i,o in s.rec.items() if i not in s.moving and max(o.dimensions)<1.9 and math.hypot(o.matrix_world.translation.x-x,-o.matrix_world.translation.y-z)<r and (name is None or name in s.d['O'][i]['n'])]
def cartons(s,x,z,n=(3,3,3),size=(.42,.32,.36),y=.15,seed=1,pallet=True,skipn=0):
    """a pallet of cartons, made of the same parcels"""
    R=random.Random(seed); src=[o for i,o in s.rec.items() if s.d['M'][s.d['O'][i]['m'][0]]['map']!=-1 and (s.d['M'][s.d['O'][i]['m'][0]]['rough'] or 0)>.8 and o.data.name.startswith('g') and len(o.data.vertices)==24]
    if not src: return []
    out=[]; ms=list({o.data.name:o.data for o in src}.values()); wood=paint('wood',(.36,.22,.11),.8,0,.25,.3,8)
    if pallet:
        w,d=n[0]*size[0]+.06,n[2]*size[2]+.06
        for k in range(7): box('pl',wood,x-w/2+(w-.09)*k/6,x-w/2+(w-.09)*k/6+.09,.12,.145,z-d/2,z+d/2)
        for k in range(3): zz=z-d/2+(d-.09)*k/2; box('pl',wood,x-w/2,x+w/2,.0,.12,zz,zz+.09)
    for j in range(n[1]):
        for a in range(n[0]):
            for b in range(n[2]):
                if j==n[1]-1 and a*n[2]+b<skipn: continue
                o=bpy.data.objects.new('ct',R.choice(ms)); lk(o); o.matrix_world=C@Matrix.Translation((x+(a-(n[0]-1)/2)*size[0]+R.uniform(-.012,.012),y+(j+.5)*size[1],z+(b-(n[2]-1)/2)*size[2]+R.uniform(-.012,.012)))@Matrix.Rotation(R.uniform(-.03,.03)+R.choice([0,math.pi]),4,'Y')@Matrix.Diagonal((size[0]*.97,size[1]*.985,size[2]*.97,1)); out.append(o)
    return out
def make(id):
    clean(); AV.clear(); d=json.load(open(f'{B}sc/{id}/d.json')); c=d['cam'][len(d['cam'])//2]; cam=dict(p=c['p'],t=c['t'],f=c['f'],focus=None,fs=4); cam.update(CAM.get(id,{})); hall(**HALL[d['site']]); s=Shot(id,SKIP.get(d['site'],lambda *a:False),frustum(cam['p'],cam['t'],cam['f'])); s.cam=cam
    if id in PEOPLE: PEOPLE[id](s)
    fo=cam['focus'] or (P(*cam['t'])-P(*cam['p'])).length; camera(cam['p'],cam['t'],cam['f'],fo,cam['fs']); return s
def w1(s):
    sp=spawn(s); cartons(s,-.95,1.05,(2,3,2),seed=2); cartons(s,-.6,-1.35,(2,3,2),seed=3)
    loader(s,M7,.12,.98,math.pi*.98,[(-.62,1.0,.9)],sp[0::2],t0=20); loader(s,M8,.42,-.95,0.02,[(-.35,1.0,-1.1)],sp[1::2],t0=140)
    pusher(s,F1,[(14.2,3.75),(6,3.75)],near(s,*CAGE(s,16,2),.7),v=1.0); walker(s,M3,[(11.2,2.45),(26,2.5)],v=1.2,t0=5)
def CAGE(s,x,z):
    q=[(i,o) for i,o in s.rec.items() if 'Cage' in s.d['O'][i]['n']]; i,o=min(q,key=lambda a:(a[1].matrix_world.translation.x-x)**2+(-a[1].matrix_world.translation.y-z)**2); return o.matrix_world.translation.x,-o.matrix_world.translation.y
def w2(s):
    sp=spawn(s); loader(s,M3,.36,.70,math.pi+.25,[(-.22,.80,.62)],sp[0::2],t0=60); loader(s,F1,.34,-.78,-.25,[(-.20,.78,-.72)],sp[1::2],t0=0)
    Person(M8,'m_documents_check',lambda f:(9.35,1.55,-1.97),t0=100).bake(s.nf); walker(s,M7,[(15,-2.6),(4,-2.9)],v=1.1)

HALL.update(
 gdex=dict(x0=-10,x1=28,z0=-20.5,z1=7.6,h=8.2,wins='WS',win=(3.6,7.2),lamps=(6,4,7.6),lampw=200,sun=SUN(20,(.62,-.55,-.45)),skyk=.40),
 snt=dict(x0=-66,x1=42,z0=-35.5,z1=31,h=11.2,bays=(9,None),wins='',lamps=(12,7,10.4),lampw=420,sun=SUN(20,(.30,-.82,-.42)),skyk=.55),
)
HALL['jaya-grocer']=dict(x0=-15.75,x1=15.2,z0=-.05,z1=12.2,h=8.6,bays=(5.2,None),wins='S',win=(4.6,7.8),lamps=(6,2,8.2),lampw=230,sun=SUN(20,(.38,-.52,-.72)),skyk=.45)
def big(o,m,lo,hi):   # the page's own walls, floor and roof: replaced by the hall
    d=hi-lo; w=max(d[0],d[2])
    return (w>14 and d[1]<.12 and (hi[1]<.05 or lo[1]>4) and not (m['map']==-1 and m['rough'] and m['col'][0]>.6 and m['col'][2]<.2)) or (w>14 and min(d[0],d[2])<.12 and d[1]>4) or (lo[1]>8 and w>14)
SKIP['gdex']=lambda o,m,lo,hi: big(o,m,lo,hi) or (m['type']=='MeshBasicMaterial' and max(hi-lo)>14) or (hi-lo)[0]>24 and lo[1]>7 
SKIP['snt']=lambda o,m,lo,hi: not o['inst'] and (big(o,m,lo,hi) or ((hi-lo)[0]>90))
SKIP['jaya-grocer']=lambda o,m,lo,hi: not o['inst'] and big(o,m,lo,hi)
def pose(s,i,f=0):   # where the simulator's own person stands: x,z,yaw
    e=None
    for F in s.d['F']:
        if F['f']>f and e: break
        for k,q in F['p']:
            if k==i: e=q
    rig=len(e)>17; fx,fz=(e[0],e[2]) if rig else (e[8],e[10]); return e[12],e[14],math.atan2(fx,fz)
def pairs(s,x=None,z=None,r=.6):   # parcels (with their lids) that start near a point
    L=[]
    for f,o in spawn(s):
        bpy.context.scene.frame_set(min(f,s.nf-1)); t=o.matrix_world.translation
        if x is not None and (abs(t.x-x)>r or abs(-t.y-z)>r): continue
        if L and L[-1][0]==f and (L[-1][1].matrix_world.translation-t).length<.25: L[-1].append(o)
        else: L.append([f,o])
    return L
def stand(s,av,x,z,yaw,clipn='m_idle_neutral_02',t0=0,h=1.): return Person(av,clipn,lambda f:(x,z,yaw),t0=t0,h=h).bake(s.nf)
def gops(s,extra=True):   # the two putwall operators, plus the others in the hall
    a,b=pose(s,0),pose(s,1); loader(s,F1,a[0]-.02,a[1]-.06,a[2],[(-.95,1.0,2.55),(-.9,.98,2.5)],pairs(s,-.45,2.2,.3),t0=30,pick=18,lift=.16); loader(s,M8,b[0]+.06,b[1]-.06,b[2],[(1.02,1.0,2.6),(.98,1.0,2.52)],pairs(s,.45,2.2,.3),t0=170,pick=18,lift=.16)
    if extra:
        c=pose(s,2); stand(s,M3,c[0],c[1],c[2],'m_documents_check',90); c=pose(s,3); walker(s,M7,[(8.6,-3.6),(5.6,3.0)],v=1.1)
def p1(s): gops(s); walker(s,M8,[(-7.5,-6),(2.5,-6.5)],v=1.15,t0=11)
def p2(s): gops(s)
def p3(s):
    gops(s,False); area(.25,2.05,.55,1.3,.5,26,(1,.97,.92)); area(-1.6,1.9,1.3,.5,.5,16,(1,.9,.75),rot=(math.radians(62),0,math.radians(-58))); area(1.5,.55,.2,.4,.4,5,(.75,.85,1),rot=(math.radians(110),0,math.radians(80)))
def p4(s): gops(s,False); stand(s,M7,2.42,1.52,math.pi+.1,'m_work_mid',45)
def p5(s): gops(s,False); walker(s,M7,[(-3.4,-1.75),(3.4,-1.75)],v=1.05) ; stand(s,M3,2.35,-1.56,0,'m_work_mid',60)
def tops(s,far=True):
    for x,av,av2 in ((.5,M7,F1),(21.5,M8,M3)):
        loader(s,av,x,10.52,math.pi,[(x-.62,.95,10.9)],pairs(s,x,9.77,.35),t0=40+x,pick=15); q=pairs(s,x,8.43,.35)
        if far: loader(s,av2,x,7.68,0,[(x+.6,.95,7.3)],q,t0=90+x,pick=15)
def t1(s): tops(s); walker(s,M3,[(8.6,13.9),(14.5,13.3)],v=1.15); walker(s,F1,[(24,14.5),(17,14.2)],v=1.1)
def t2(s): tops(s); walker(s,M8,[(9.5,12.6),(3.9,6.0)],v=1.0) if 0 else walker(s,M8,[(8,5.2),(1.5,5.0)],v=1.1)
def t3(s): tops(s); walker(s,M3,[(12.5,11.9),(6.8,11.9)],v=.95) if 0 else walker(s,M3,[(16,12.6),(10,12.4)],v=1.0)
def t4(s): tops(s); walker(s,M7,[(17,15.4),(9,15.0)],v=1.2); stand(s,F1,12.6,14.2,math.pi-.3,'m_documents_check',60)
def t5(s): tops(s); stand(s,M8,12.75,12.15,math.pi+.15,'m_work_mid',70); walker(s,F1,[(21,16.5),(14,15.5)],v=1.1)
def rig(s,av=M7,h=1.):   # the picker at the storage station: hands follow the simulated picking routine
    R=[]; e=None; F={F['f']:F for F in s.d['F']}
    for f in range(s.nf):
        for k,q in F[f]['p']:
            if len(q)>17: e=q
        R.append(e)
    at=lambda f:(R[int(f)][12],R[int(f)][14],math.atan2(R[int(f)][0],R[int(f)][2]))
    def hands(f): q=R[int(f)]; return [('L',q[17:20],1.),('R',q[20:23],1.)]
    return Person(av,'m_idle_neutral_01',at,t0=20,h=h,hands=hands,lean=lambda f:-R[int(f)][23]*.72).bake(s.nf)
def a1(s): rig(s,M7); walker(s,M8,[(12.5,9.4),(5.8,9.6)],v=1.1); stand(s,F1,9.6,7.6,math.pi+.2,'m_documents_check',30)
def a4(s): rig(s,M7); walker(s,F1,[(14.2,8.9),(8.0,9.2)],v=1.1)
def a5(s): rig(s,M7); walker(s,M8,[(13.6,8.6),(7.5,8.7)],v=1.0)
def a3(s): pass
def a2(s): area(-46.2,4.6,21.08,2.6,.4,75,(1,.97,.92)); area(-44.2,3.4,21.08,.5,.5,14,(1,.97,.92))
def w3(s): sp=spawn(s); walker(s,M3,[(9.4,2.35),(6.2,2.15)],v=.7); stand(s,F1,7.55,-1.35,.35,'m_documents_check',40); 
def w4(s): pusher(s,M7,[(19.5,3.3),(12,3.3)],near(s,*CAGE(s,16,2),.7),v=1.0); stand(s,M8,14.6,-2.75,.1,'m_work_mid',80)
def w5(s): pusher(s,F1,[(12,3.1),(19.5,3.1)],near(s,*CAGE(s,16,2),.7),v=1.05); walker(s,M8,[(24.5,-3.1),(17,-3.0)],v=1.1)
PEOPLE.update({k:globals()[k] for k in 'w1 w2 w3 w4 w5 p1 p2 p3 p4 p5 t1 t2 t3 t4 t5 a1 a2 a3 a4 a5'.split()})
