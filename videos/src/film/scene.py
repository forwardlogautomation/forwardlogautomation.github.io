# builds one exported shot in Blender: geometry, real materials, hall, light. Import from render scripts.
import bpy,json,math,os,sys,random,numpy as np
from mathutils import Matrix,Vector,Quaternion,Euler
B=os.environ.get('WORK',os.getcwd()).rstrip('/')+'/'; C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))   # simulator (y up) -> Blender (z up)
def P(x,y,z): return Vector((x,-z,y))
def lk(o): bpy.context.scene.collection.objects.link(o); return o
class N:   # small helper for node materials
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']
    def n(s,k,**kw):
        q=s.t.nodes.new(k)
        for a,b in kw.items():
            if a.startswith('i_'): q.inputs[a[2:].replace('_',' ')].default_value=b
            else: setattr(q,a,b)
        return q
    def l(s,a,b): s.t.links.new(a,b)
    def noise(s,scale,detail=4,rough=.6,vec=None,dim='3D'):
        q=s.n('ShaderNodeTexNoise',noise_dimensions=dim); q.inputs['Scale'].default_value=scale; q.inputs['Detail'].default_value=detail; q.inputs['Roughness'].default_value=rough
        if vec: s.l(vec,q.inputs['Vector'])
        return q.outputs[0]
    def rng(s,x,a,b,c,d):
        q=s.n('ShaderNodeMapRange'); [q.inputs[i].__setattr__('default_value',v) for i,v in zip((1,2,3,4),(a,b,c,d))]; s.l(x,q.inputs[0]); return q.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        q=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for i,v in ((0,f),(6,a),(7,b)):
            if hasattr(v,'links') : s.l(v,q.inputs[i])
            else: q.inputs[i].default_value=v if i==0 else (*v[:3],1)
        return q.outputs[2]
    def bump(s,h,strength,dist=.002):
        q=s.n('ShaderNodeBump'); q.inputs['Strength'].default_value=strength; q.inputs['Distance'].default_value=dist; s.l(h,q.inputs['Height']); s.l(q.outputs[0],s.b.inputs['Normal'])
def box(name,mat,x0,x1,y0,y1,z0,z1,bev=0):
    me=bpy.data.meshes.new(name); v=[P(x,y,z) for x in (x0,x1) for y in (y0,y1) for z in (z0,z1)]
    me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.materials.append(mat); me.validate(); 
    import bmesh; b=bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free(); return lk(bpy.data.objects.new(name,me))
# ---------------------------------------------------------------- hall materials
def concrete(tint=(.215,.21,.20),gloss=-.05):
    m=N('floor'); g=m.n('ShaderNodeNewGeometry').outputs['Position']; big=m.noise(.22,5,.62,g); mid=m.noise(1.7,6,.68,g); fine=m.noise(38,3,.6,g); spots=m.noise(5.5,8,.75,g)
    c=m.mix(m.rng(big,.3,.7,0,1),[v*.78 for v in tint],[v*1.18 for v in tint]); c=m.mix(m.rng(mid,.42,.72,0,.55),c,[v*.62 for v in tint]); c=m.mix(m.rng(fine,.35,.75,0,.35),c,[v*1.35 for v in tint])
    c=m.mix(m.rng(spots,.66,.74,0,.5),c,[v*.4 for v in tint])
    # saw-cut joints every 5 m
    sx=m.n('ShaderNodeSeparateXYZ'); m.l(g,sx.inputs[0]); J=[]
    for a in (0,1):
        f=m.n('ShaderNodeMath',operation='PINGPONG'); m.l(sx.outputs[a],f.inputs[0]); f.inputs[1].default_value=2.5; q=m.n('ShaderNodeMath',operation='LESS_THAN'); m.l(f.outputs[0],q.inputs[0]); q.inputs[1].default_value=.004; J.append(q.outputs[0])
    j=m.n('ShaderNodeMath',operation='MAXIMUM'); m.l(J[0],j.inputs[0]); m.l(J[1],j.inputs[1]); c=m.mix(j.outputs[0],c,(.06,.06,.06)); m.l(c,m.b.inputs['Base Color'])
    # forklift tyre marks: stretched noise
    mp=m.n('ShaderNodeMapping'); m.l(g,mp.inputs[0]); mp.inputs['Scale'].default_value=(.35,7,1); tr=m.noise(1,3,.5,mp.outputs[0]); c2=m.mix(m.rng(tr,.62,.72,0,.35),c,(.07,.068,.065)); m.l(c2,m.b.inputs['Base Color'])
    r=m.n('ShaderNodeMath',operation='ADD'); m.l(m.rng(mid,.3,.75,.20+gloss,.42+gloss),r.inputs[0]); m.l(m.rng(big,.3,.7,-.06,.10),r.inputs[1]); m.l(r.outputs[0],m.b.inputs['Roughness']); m.bump(fine,.12,.0015); m.b.inputs['Specular IOR Level'].default_value=.55; return m.m
def paint(name,col,rough=.45,metal=0,wear=.12,bump=.0,scale=6):
    m=N(name); g=m.n('ShaderNodeNewGeometry').outputs['Position']; a=m.noise(scale,6,.7,g); m.l(m.mix(m.rng(a,.45,.8,0,wear*3),col,[v*.55 for v in col]),m.b.inputs['Base Color']); m.l(m.rng(a,.3,.75,rough-.08,rough+.14),m.b.inputs['Roughness']); m.b.inputs['Metallic'].default_value=metal
    if bump: m.bump(m.noise(60,3,.6,g),bump)
    return m.m
def clad(name,col,axis,pitch=.2):   # profiled sheet
    m=N(name); g=m.n('ShaderNodeNewGeometry').outputs['Position']; s=m.n('ShaderNodeSeparateXYZ'); m.l(g,s.inputs[0]); w=m.n('ShaderNodeMath',operation='PINGPONG'); m.l(s.outputs[axis],w.inputs[0]); w.inputs[1].default_value=pitch/2
    h=m.rng(w.outputs[0],pitch*.12,pitch*.2,0,1); m.bump(h,1,.03); d=m.noise(1.1,6,.7,g); m.l(m.mix(m.rng(d,.4,.8,0,.5),col,[v*.6 for v in col]),m.b.inputs['Base Color']); m.b.inputs['Roughness'].default_value=.42; m.b.inputs['Metallic'].default_value=.25; return m.m
def emit(name,col,k):
    m=N(name); m.b.inputs['Base Color'].default_value=(0,0,0,1); m.b.inputs['Emission Color'].default_value=(*col,1); m.b.inputs['Emission Strength'].default_value=k; m.m.cycles.emission_sampling='NONE'; return m.m
def area(x,y,z,sx,sy,w,col=(1,.96,.9),down=True,rot=None,spread=math.pi):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=w; l.color=col; l.spread=spread; o=lk(bpy.data.objects.new('a',l)); o.location=P(x,y,z)
    if rot: o.rotation_euler=rot
    o.visible_camera=False; return o
def hall(x0,x1,z0,z1,h,bays=(6.0,None),win=(3.4,7.4),wins='N',lamps=(6,5,7.8),lampw=420,sun=None,dado=2.4,sky=(.55,.7,1.0),skyk=1.0,wall=(.52,.53,.52),steel=(.05,.09,.13),open_walls=''):
    fl=box('floor',concrete(),x0-20,x1+20,-.2,0,z0-20,z1+20); W=clad('wallx',wall,0); Wz=clad('wallz',wall,1); D=paint('dado',(.62,.62,.59),.6,0,.2,.1,2.5); S=paint('steel',steel,.45,.0,.2); R=clad('roof',(.36,.37,.38),0,.3); L=emit('lampface',(1,.97,.9),14); G=paint('white',(.75,.75,.73),.4)
    t=.12; a,b=win
    def wallx(z,s):    # wall along x at z, outside towards s
        k='N' if s<0 else 'S'
        if k in open_walls: return
        zz=(z-t,z) if s<0 else (z,z+t)
        box('d',D,x0,x1,0,dado,*( (z-.16,z+.04) if s<0 else (z-.04,z+.16)))
        if k in wins:
            box('w',W,x0,x1,dado,a,*zz); box('w',W,x0,x1,b,h+1.5,*zz)
            n=int((x1-x0)/1.5)
            for i in range(n+1): x=x0+(x1-x0)*i/n; box('mu',S,x-.03,x+.03,a,b,z-.05,z+.05)
            for y in (a,(a+b)/2,b): box('mu',S,x0,x1,y-.035,y+.035,z-.06,z+.06)
        else: box('w',W,x0,x1,dado,h+1.5,*zz)
    def wallz(x,s):
        k='W' if s<0 else 'E'
        if k in open_walls: return
        xx=(x-t,x) if s<0 else (x,x+t); box('d',D,*((x-.16,x+.04) if s<0 else (x-.04,x+.16)),0,dado,z0,z1)
        if k in wins:
            box('w',Wz,*xx,dado,a,z0,z1); box('w',Wz,*xx,b,h+1.5,z0,z1); n=int((z1-z0)/1.5)
            for i in range(n+1): z=z0+(z1-z0)*i/n; box('mu',S,x-.05,x+.05,a,b,z-.03,z+.03)
            for y in (a,(a+b)/2,b): box('mu',S,x-.06,x+.06,y-.035,y+.035,z0,z1)
        else: box('w',Wz,*xx,dado,h+1.5,z0,z1)
    wallx(z0,-1); wallx(z1,1); wallz(x0,-1); wallz(x1,1)
    # roof with skylight strips, frames, purlins
    n=max(1,round((x1-x0)/bays[0])); bw=(x1-x0)/n
    for i in range(n):
        xa=x0+i*bw; xb=xa+bw
        if i%2==0 and bays[1]!=0:
            box('r',R,xa,xa+bw*.36,h+1.35,h+1.45,z0,z1); box('r',R,xa+bw*.64,xb,h+1.35,h+1.45,z0,z1)
        else: box('r',R,xa,xb,h+1.35,h+1.45,z0,z1)
    for i in range(n+1):
        x=x0+i*bw
        for y,q in ((h,.1),(h+1.2,.1)): box('ch',S,x-.06,x+.06,y-q/2,y+q/2,z0,z1)
        m=max(2,round((z1-z0)/1.4)); 
        for k in range(m):
            za=z0+(z1-z0)*k/m; zb=z0+(z1-z0)*(k+1)/m; o=box('br',S,x-.03,x+.03,-.03,.03,0,math.hypot(zb-za,1.2)); ang=math.atan2(1.2,zb-za)*(1 if k%2==0 else -1); o.location=P(x,h if k%2==0 else h+1.2,za); o.rotation_euler=(-ang,0,0)
        for z,s in ((z0,1),(z1,-1)):
            if ('N' if s>0 else 'S') in open_walls: continue
            box('col',S,x-.12,x+.12,0,h+1.3,*(sorted((z+.02*s,z+.3*s))))
    m=max(2,round((z1-z0)/2.4))
    for k in range(m+1): z=z0+(z1-z0)*k/m; box('pu',S,x0,x1,h+1.26,h+1.35,z-.03,z+.03)
    # high-bay LED lamps: visible fixtures and real light
    nx,nz,ly=lamps
    for i in range(nx):
        for k in range(nz):
            x=x0+(x1-x0)*(i+.5)/nx; z=z0+(z1-z0)*(k+.5)/nz; box('lp',G,x-.62,x+.62,ly,ly+.09,z-.17,z+.17); box('lf',L,x-.58,x+.58,ly-.012,ly-.001,z-.14,z+.14); box('lr',S,x-.5,x-.48,ly+.09,h,z-.008,z+.008); box('lr',S,x+.48,x+.5,ly+.09,h,z-.008,z+.008); area(x,ly-.03,z,1.1,.3,lampw)
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(*sky,1); bg.inputs[1].default_value=skyk
    if sun:
        l=bpy.data.lights.new('sun','SUN'); l.energy=sun['e']; l.angle=math.radians(1.2); l.color=sun.get('col',(1,.80,.56)); o=lk(bpy.data.objects.new('sun',l)); d=P(*sun['dir']).normalized(); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
# ---------------------------------------------------------------- the exported shot
class Shot:
    def __init__(s,id,skip=lambda o,m,lo,hi:False,cull=None,tweak=None):
        s.id=id; s.d=d=json.load(open(f'{B}sc/{id}/d.json')); s.raw=np.fromfile(f'{B}sc/{id}/d.bin',np.uint8); s.nf=len(d['F']); s.img={}; s.mats={}; s.mesh={}; s.tweak=tweak; s.build(skip,cull)
    def rd(s,a,t): return s.raw[a[0]:a[0]+a[1]*4].view(t) if a[0]%4==0 else np.frombuffer(s.raw[a[0]:a[0]+a[1]*4].tobytes(),t)
    def mat(s,i,inst=False):
        if (i,inst) in s.mats: return s.mats[i,inst]
        q=s.d['M'][i]; nm=q['name'] or 'm%d'%i; m=N(nm); col=[max(0,v) for v in (q['col'] or [1,1,1])]; b=m.b; ro=q['rough'] if q['rough'] is not None else .6; me=q['metal'] or 0; tx=q['map']; vec=None
        base=raw=None
        if tx!=-1:
            im=s.image(tx['i']); u=m.n('ShaderNodeUVMap').outputs[0]; mp=m.n('ShaderNodeMapping'); m.l(u,mp.inputs[0]); mp.inputs['Scale'].default_value=(tx['rep'][0],tx['rep'][1],1); mp.inputs['Location'].default_value=(tx['off'][0],tx['off'][1],0)
            t=m.n('ShaderNodeTexImage',image=im,extension='REPEAT' if tx['wrap'] else 'EXTEND'); m.l(mp.outputs[0],t.inputs[0]); base=raw=t.outputs[0]
            if any(abs(v-1)>.01 for v in col): base=m.mix(1.,base,col,'MULTIPLY')
            if q['at'] or (q['tr'] and not s.solid(tx['i'])): m.l(t.outputs[1],b.inputs['Alpha'])
        if inst:
            oi=m.n('ShaderNodeObjectInfo').outputs['Color']; base=m.mix(1.,base if base is not None else col,oi,'MULTIPLY')
        emis=q['type']=='MeshBasicMaterial'; es=max(q['em'] or [0])*(q['emi'] or 0)
        if emis or es>.05:
            c=base if base is not None else None
            if emis: k=(1.15 if tx!=-1 else 5.) ; b.inputs['Base Color'].default_value=(0,0,0,1)
            else:
                k=min(es,14)*(1.0 if tx==-1 else .9); c=None if tx==-1 else raw
                if base is not None: m.l(base,b.inputs['Base Color'])
                else: b.inputs['Base Color'].default_value=(*col,1)
            ec=col if emis else [v/max(q['em']) for v in q['em']]
            if c is not None and not (q['emap']==-1 and not emis): m.l(c,b.inputs['Emission Color'])
            elif emis and c is not None: m.l(c,b.inputs['Emission Color'])
            else: b.inputs['Emission Color'].default_value=(*[min(1,v) for v in ec],1)
            b.inputs['Emission Strength'].default_value=k; m.m.cycles.emission_sampling='NONE'
            if q['op']<.6: b.inputs['Alpha'].default_value=.07; b.inputs['Emission Strength'].default_value=2.
            s.mats[i,inst]=m.m; return m.m
        g=m.n('ShaderNodeNewGeometry').outputs['Position']; tc=m.n('ShaderNodeTexCoord').outputs['Object']
        n1=m.noise(9,5,.65,tc); n2=m.noise(140,2,.5,tc); dark=m.rng(n1,.5,.85,0,.30 if me<.5 else .18)
        src=base if base is not None else (*col,1)
        out=m.mix(dark,src,[v*.5 for v in col],'MIX') if base is None else m.mix(dark,src,(.55,.53,.5),'MULTIPLY')
        m.l(out,b.inputs['Base Color']); b.inputs['Metallic'].default_value=me
        rmin=max(.12,ro-.12); rr=m.rng(n1,.3,.75,rmin,min(1,ro+.12)); m.l(rr,b.inputs['Roughness'])
        if me>.5: # brushed streaks
            mp=m.n('ShaderNodeMapping'); m.l(tc,mp.inputs[0]); mp.inputs['Scale'].default_value=(3,160,160); st=m.noise(1,2,.5,mp.outputs[0]); m.bump(st,.12,.0006)
        else: m.bump(n2,.10 if ro<.7 else .22,.0007)
        if q['cc']: b.inputs['Coat Weight'].default_value=q['cc']; b.inputs['Coat Roughness'].default_value=.25
        if q['op']<.99 and tx==-1: b.inputs['Alpha'].default_value=max(.12,q['op']); b.inputs['Roughness'].default_value=.05
        if s.tweak: s.tweak(q,m,i)
        s.mats[i,inst]=m.m; return m.m
    def solid(s,i):
        if not hasattr(s,'_so'): s._so={}
        if i not in s._so:
            import cv2; a=cv2.imread(f'{B}sc/{s.id}/t{i}.png',cv2.IMREAD_UNCHANGED); s._so[i]=a.ndim<3 or a.shape[2]<4 or int(a[...,3].min())>250
        return s._so[i]
    def image(s,i):
        if i not in s.img: s.img[i]=bpy.data.images.load(f'{B}sc/{s.id}/t{i}.png')
        return s.img[i]
    def geo(s,gi,mis,inst):
        key=(gi,tuple(mis),inst)
        if key in s.mesh: return s.mesh[key]
        g=s.d['G'][gi]; p=s.rd(g['p'],np.float32).reshape(-1,3); ix=s.rd(g['i'],np.uint32).reshape(-1,3).astype(np.int32); me=bpy.data.meshes.new('g%d'%gi)
        me.vertices.add(len(p)); me.vertices.foreach_set('co',p.ravel()); me.loops.add(ix.size); me.loops.foreach_set('vertex_index',ix.ravel()); me.polygons.add(len(ix)); me.polygons.foreach_set('loop_start',np.arange(0,ix.size,3,dtype=np.int32)); 
        for mi in mis: me.materials.append(s.mat(mi,inst))
        if g['gr'] and len(mis)>1:
            a=np.zeros(len(ix),np.int32)
            for st,ct,k in g['gr']: a[st//3:(st+ct)//3]=min(k,len(mis)-1)
            me.polygons.foreach_set('material_index',a)
        if g['u']:
            u=s.rd(g['u'],np.float32).reshape(-1,2).copy(); t=s.d['M'][mis[0]]['map']
            if t!=-1 and not t['flip']: u[:,1]=1-u[:,1]
            me.uv_layers.new(name='UVMap').data.foreach_set('uv',u[ix.ravel()].ravel())
        me.update(); me.validate()
        if g['n'] and len(me.polygons)==len(ix):
            n=s.rd(g['n'],np.float32).reshape(-1,3); me.polygons.foreach_set('use_smooth',np.ones(len(ix),bool)); me.normals_split_custom_set_from_vertices(n.tolist())
        s.mesh[key]=me; return me
    def build(s,skip,cull):
        d=s.d; F=d['F']; first={}; s.moving=set(); track={}; vis={}
        for f in F:
            for r in f['m']:
                if r[0] in track: s.moving.add(r[0])
                track.setdefault(r[0],[]).append((f['f'],Matrix(np.array(r[1:]).reshape(4,4).T.tolist())))
            for i,v in f['v']: vis.setdefault(i,[]).append((f['f'],v)); s.moving.add(i)
        for i,o in enumerate(d['O']):
            if o['f']>0: s.moving.add(i); vis.setdefault(i,[]).insert(0,(o['f'],1)); vis[i].insert(0,(0,0))
        im0={}; imt={}
        for f in F:
            for r in f['im']:
                if r[1]=='all': im0[r[0]]=(f['f'],s.rd(r[2],np.float32).reshape(-1,4,4).transpose(0,2,1))
                else: 
                    ids=s.rd(r[1],np.uint32); q=s.rd(r[2],np.float32).reshape(-1,4,4).transpose(0,2,1)
                    for j,k in enumerate(ids): imt.setdefault((r[0],int(k)),[]).append((f['f'],q[j]))
        s.objs=[]; s.mov=[]; s.rec=rec={}
        for i,o in enumerate(d['O']):
            if i not in track: continue
            gp=s.rd(d['G'][o['g']]['p'],np.float32).reshape(-1,3); M0=track[i][0][1]
            if not o['inst']:
                w=(np.c_[gp,np.ones(len(gp))]@np.array(M0).T)[:,:3]; lo,hi=w.min(0),w.max(0)
                if skip(o,d['M'][o['m'][0]],lo,hi): continue
                if cull and i not in s.moving and not cull(lo,hi): continue
                me=s.geo(o['g'],o['m'],False); ob=lk(bpy.data.objects.new('o%d'%i,me)); ob['i']=i; ob.rotation_mode='QUATERNION'; ob.matrix_world=C@M0; s.objs.append(ob); rec[i]=ob
                if i in s.moving: s.mov.append(ob); s.key(ob,track[i],vis.get(i))
            else:
                f0,A=im0[i]; Mw=np.array(M0); lo0,hi0=gp.min(0),gp.max(0); ic=s.rd(o['ic'],np.float32).reshape(-1,3) if o['ic'] else None; me=s.geo(o['g'],o['m'],ic is not None)
                cs=np.array([[x,y,z,1] for x in (lo0[0],hi0[0]) for y in (lo0[1],hi0[1]) for z in (lo0[2],hi0[2])])
                if skip(o,d['M'][o['m'][0]],lo0,hi0): continue
                for k in range(len(A)):
                    mv=(i,k) in imt or i in s.moving
                    if abs(np.linalg.det(A[k][:3,:3]))<1e-9 and not mv: continue
                    W=Mw@A[k]
                    if cull and not mv:
                        w=(cs@W.T)[:,:3]
                        if not cull(w.min(0),w.max(0)): continue
                    ob=lk(bpy.data.objects.new('i%d_%d'%(i,k),me)); ob.rotation_mode='QUATERNION'; ob.matrix_world=C@Matrix(W.tolist())
                    if ic is not None: ob.color=(*ic[k],1)
                    s.objs.append(ob)
                    if mv:
                        s.mov.append(ob); seq=[(f0,Matrix(W.tolist()))]+[(f,Matrix((np.array(M0)@q).tolist())) for f,q in imt.get((i,k),[])]
                        if i in s.moving and len(track[i])>1:
                            seq=[(f,M@Matrix(A[k].tolist())) for f,M in track[i]]
                        s.key(ob,seq,vis.get(i))
    def key(s,ob,seq,vis):   # keyframes at the film rate; hold until just before a change so still objects stay still
        n=s.nf; T=np.zeros((n,3),np.float32); Q=np.zeros((n,4),np.float32); S=np.zeros((n,3),np.float32); cur=None; it=iter(seq); nx=next(it); pq=None
        for f in range(n):
            while nx and nx[0]<=f: cur=nx[1]; nx=next(it,None)
            m=(C@(cur or seq[0][1])); l,q,sc=m.decompose()
            if pq and pq.dot(q)<0: q.negate()
            pq=q; T[f]=l; Q[f]=q; S[f]=sc
        if (abs(S).max(1)<1e-6).any(): ok=abs(S).max(1)>1e-6; vis=(vis or [])+[(f,1 if ok[f] else 0) for f in range(n) if f==0 or ok[f]!=ok[f-1]]
        ob.animation_data_create(); act=bpy.data.actions.new(ob.name); ob.animation_data.action=act; fr=np.arange(n,dtype=np.float32)
        def cur_(path,idx,v,const=False):
            if np.ptp(v)<1e-6 and path!='hide_render': 
                getattr(ob,path)[idx]=float(v[0]); return
            c=act.fcurve_ensure_for_datablock(ob,path,index=idx); c.keyframe_points.add(n); co=np.empty(n*2,np.float32); co[::2]=fr; co[1::2]=v; c.keyframe_points.foreach_set('co',co); c.keyframe_points.foreach_set('interpolation',np.full(n,0 if const else 1,np.int32)); c.update()
        for k in range(3): cur_('location',k,T[:,k]); cur_('scale',k,S[:,k])
        for k in range(4): cur_('rotation_quaternion',k,Q[:,k])
        if vis:
            h=np.zeros(n,np.float32); v=1; vs=sorted(vis,key=lambda a:a[0]); 
            for f in range(n):
                for a,b in vs:
                    if a==f: v=b
                h[f]=0 if v else 1
            if h.any():
                c=act.fcurve_ensure_for_datablock(ob,'hide_render',index=0); c.keyframe_points.add(n); co=np.empty(n*2,np.float32); co[::2]=fr; co[1::2]=h; c.keyframe_points.foreach_set('co',co); c.keyframe_points.foreach_set('interpolation',np.zeros(n,np.int32)); c.update()
def frustum(p,t,fov,far=60,near=4,ar=16/9,marg=1.12):
    p=np.array(p,float); f=np.array(t,float)-p; f/=np.linalg.norm(f); r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); ty=math.tan(math.radians(fov)/2)*marg; tx=ty*ar
    def ok(lo,hi):
        c=(lo+hi)/2; R=np.linalg.norm(hi-lo)/2; d=c-p; z=d@f
        if np.linalg.norm(d)<near+R: return True
        if z<-R or z>far+R: return False
        return abs(d@r)<z*tx+R*math.hypot(1,tx) and abs(d@u)<z*ty+R*math.hypot(1,ty)
    return ok
def camera(p,t,fov,focus=None,fstop=4,roll=0):
    cd=bpy.data.cameras.new('cam'); o=lk(bpy.data.objects.new('cam',cd)); o.location=P(*p); d=(P(*t)-P(*p)); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); cd.sensor_fit='VERTICAL'; cd.sensor_height=20.25; cd.lens=20.25/2/math.tan(math.radians(fov)/2); cd.clip_start=.02; cd.clip_end=400
    if focus: cd.dof.use_dof=True; cd.dof.focus_distance=focus; cd.dof.aperture_fstop=fstop
    bpy.context.scene.camera=o; return o
def setup(w,h,spp=32,mb=False):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.adaptive_min_samples=min(8,spp); c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=5; c.diffuse_bounces=3; c.glossy_bounces=3; c.transmission_bounces=3; c.transparent_max_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=3; c.sample_clamp_direct=0; c.blur_glossy=.6; c.use_light_tree=True; s.render.use_persistent_data=True
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.render.film_transparent=False; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.image_settings.file_format='PNG'; s.render.fps=24; s.render.use_motion_blur=mb; s.render.motion_blur_shutter=.5; return s
def clean(): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.system='METRIC'
