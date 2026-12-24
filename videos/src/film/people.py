# real people: Microsoft Rocketbox avatars (MIT licence) with motion-capture clips
import bpy,glob,math,random; from mathutils import Matrix,Vector,Quaternion,Euler; from scene import *
AV={}; AN={}
def avatar(name):
    n0=set(bpy.data.objects); bpy.ops.wm.fbx_import(filepath=f'{B}av/{name}/{name}.fbx',use_anim=False); new=[o for o in bpy.data.objects if o not in n0]; arm=[o for o in new if o.type=='ARMATURE'][0]; ms=[o for o in new if o.type=='MESH']
    for o in new:
        if o.type not in('ARMATURE','MESH'): bpy.data.objects.remove(o)
    for me in ms:
        me['person']=1
        for sl in me.material_slots:
            k=next((k for k in ('body','head','helmet','tools','opacity','hair') if k in sl.material.name.lower()),'body'); key=(name,k)
            if key not in AV: AV[key]=skin(name,k)
            sl.material=AV[key]
    return arm,ms
def skin(name,k):
    f=lambda t:glob.glob(f'{B}av/{name}/*_{k}_{t}.png'); m=N(f'{name}_{k}'); c=m.n('ShaderNodeTexImage',image=bpy.data.images.load(f('color')[0],check_existing=True)); col=c.outputs[0]
    m.l(m.mix(1,col,(.92,.92,.92),'MULTIPLY'),m.b.inputs['Base Color']); 
    if k=='opacity': m.l(c.outputs[1],m.b.inputs['Alpha'])
    if f('normal'):
        im=bpy.data.images.load(f('normal')[0],check_existing=True); im.colorspace_settings.name='Non-Color'; t=m.n('ShaderNodeTexImage',image=im); q=m.n('ShaderNodeNormalMap'); q.inputs['Strength'].default_value=.9; m.l(t.outputs[0],q.inputs['Color']); m.l(q.outputs[0],m.b.inputs['Normal'])
    if f('specular'):
        im=bpy.data.images.load(f('specular')[0],check_existing=True); im.colorspace_settings.name='Non-Color'; t=m.n('ShaderNodeTexImage',image=im); m.l(m.rng(t.outputs[0],0,.6,.82 if k=='body' else .62,.38),m.b.inputs['Roughness'])
    if k=='head': m.b.inputs['Subsurface Weight'].default_value=.12; m.b.inputs['Subsurface Radius'].default_value=(.012,.004,.002)
    if k=='helmet': m.b.inputs['Roughness'].default_value=.3; m.b.inputs['Coat Weight'].default_value=.4
    return m.m

def clip(name):
    """motion clip as parent-relative rotations and positions per bone and frame (30 fps)"""
    if name in AN: return AN[name]
    n0=set(bpy.data.objects); a0=set(bpy.data.actions); bpy.ops.wm.fbx_import(filepath=f'{B}an/{name}.fbx'); new=[o for o in bpy.data.objects if o not in n0]; arm=[o for o in new if o.type=='ARMATURE'][0]
    sc=bpy.context.scene; f0=sc.frame_current; n=int(arm.animation_data.action.frame_range[1]); keep=[b.name for b in arm.pose.bones]; R={b:[] for b in keep}; T={b:[] for b in keep}; root=[]
    fps=sc.render.fps; sc.render.fps=30
    for f in range(1,n+1):
        sc.frame_set(f)
        for b in arm.pose.bones:
            m=(b.parent.matrix.inverted_safe()@b.matrix) if b.parent else arm.matrix_world@b.matrix
            l,q,_=m.decompose(); R[b.name].append(q); T[b.name].append(l)
    sc.render.fps=fps; sc.frame_set(f0)
    for o in new: bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        if a not in a0: bpy.data.actions.remove(a)
    AN[name]=(R,T,n); return AN[name]
def sm(x): x=max(0,min(1,x)); return x*x*(3-2*x)
class Person:
    """one worker. at(f) -> (x,z,yaw): place in simulator coordinates, yaw 0 looks along +z. hands(f) -> list of (side, (x,y,z), weight). lean(f) -> radians"""
    def __init__(s,av,clipname,at,t0=0,speed=1.,h=1.,hands=None,lean=None,twist=None):
        s.arm,s.ms=avatar(av); s.R,s.T,s.n=clip(clipname); s.at=at; s.t0=t0; s.speed=speed; s.h=h; s.hands=hands; s.lean=lean; s.twist=twist; A=s.arm; A.rotation_mode='QUATERNION'
        s.sc=A.scale[0]; s.bones=list(A.pose.bones); s.rest={}; s.off={}
        for b in s.bones:
            m=(b.parent.bone.matrix_local.inverted()@b.bone.matrix_local) if b.parent else b.bone.matrix_local.copy(); s.rest[b.name]=m; b.rotation_mode='QUATERNION'
        s.kids={b.name:[c.name for c in b.children] for b in s.bones}; s.root=[b for b in s.bones if not b.parent][0].name; s.par={b.name:(b.parent.name if b.parent else None) for b in s.bones}
    def pose(s,f,fps=24):
        """world matrices of all bones at film frame f, metres, Blender axes"""
        t=(s.t0+f/fps*30*s.speed); n=s.n-1; t=t%(2*n); t=2*n-t if t>n else t; i=int(t); j=min(n,i+1); u=t-i; W={}
        x,z,yaw=s.at(f)[:3]; base=Matrix.Translation(P(x,0,z))@Matrix.Rotation(yaw+math.pi/2+s.HEAD,4,'Z')@Matrix.Scale(s.h,4)
        s.L={}
        for b in s.bones:
            k=b.name; q=s.R[k][i].slerp(s.R[k][j],u) if k in s.R else s.rest[k].to_quaternion()
            if k==s.root: l=s.T[k][i].lerp(s.T[k][j],u); q0=q; l=Vector((l.x*0,l.y*0,l.z)); m=Matrix.LocRotScale(l,q,None)
            else: m=Matrix.LocRotScale(s.rest[k].to_translation()*s.sc,q,None)
            s.L[k]=m
        s.fk(base,W); 
        if s.lean:
            a=s.lean(f)
            if abs(a)>1e-4:
                right=(base.to_3x3().normalized()@Vector((0,1,0))) 
                for k,w in (('Bip01 Spine',.4),('Bip01 Spine1',.35),('Bip01 Spine2',.25)): s.turn(W,k,Quaternion(s.RIGHT(yaw),a*w))
        if s.twist:
            a=s.twist(f)
            for k,w in (('Bip01 Spine',.3),('Bip01 Spine1',.35),('Bip01 Spine2',.35)): s.turn(W,k,Quaternion((0,0,1),a*w))
        if s.hands:
            for side,T,w in s.hands(f):
                if w>.001: s.ik(W,side,P(*T),w,yaw)
        return W
    HEAD=-math.pi/2
    def RIGHT(s,yaw): return P(math.cos(yaw),0,-math.sin(yaw))   # the axis that tips the body forward
    def fk(s,base,W):
        for b in s.bones: W[b.name]=(W[s.par[b.name]] if s.par[b.name] else base)@s.L[b.name]
    def turn(s,W,k,q):   # rotate bone k and everything below it about the bone's own joint, world rotation q
        o=W[k].to_translation(); M=Matrix.Translation(o)@q.to_matrix().to_4x4()@Matrix.Translation(-o); st=[k]
        while st: c=st.pop(); W[c]=M@W[c]; st+=s.kids[c]
    def ik(s,W,side,T,w,yaw):
        u,fo,h=[f'Bip01 {side} {k}' for k in ('UpperArm','Forearm','Hand')]; a=W[u].to_translation(); e=W[fo].to_translation(); c=W[h].to_translation(); T=c.lerp(T,w); l1=(e-a).length; l2=(c-e).length; d=T-a; D=min(d.length,(l1+l2)*.995); d.normalize()
        fw=P(math.sin(yaw),0,math.cos(yaw)); rt=P(math.cos(yaw),0,-math.sin(yaw))*(1 if side=='L' else -1); pole=(Vector((0,0,-1))*1.0+rt*.55-fw*.35); pole=(pole-d*pole.dot(d)).normalized()
        ca=(l1*l1+D*D-l2*l2)/(2*l1*D); ca=max(-1,min(1,ca)); E=a+d*(l1*ca)+pole*(l1*math.sqrt(max(0,1-ca*ca))); Ee=e if w<=0 else E
        hq=W[h].to_quaternion(); s.turn(W,u,(e-a).rotation_difference(Ee-a)); e2=W[fo].to_translation(); s.turn(W,fo,(W[h].to_translation()-e2).rotation_difference(a+d*D-e2))
    def bake(s,n,fps=24):
        A=s.arm; A.animation_data_clear(); A.animation_data_create(); act=bpy.data.actions.new(A.name+'_film'); A.animation_data.action=act; Q={b.name:[] for b in s.bones}; LOC=[]; s.track=[]
        A.matrix_world=Matrix.Scale(s.sc,4); inv=A.matrix_world.inverted(); prev={}
        for f in range(n):
            W=s.pose(f); s.track.append({k:W[k].to_translation() for k in ('Bip01 L Hand','Bip01 R Hand','Bip01 Head')}); X={k:inv@W[k] for k in W}
            for b in s.bones:
                k=b.name; p=s.par[k]; m=s.rest[k].inverted()@((X[p].inverted()@X[k]) if p else X[k]); q=m.to_quaternion()
                if k in prev and prev[k].dot(q)<0: q.negate()
                prev[k]=q; Q[k].append(q)
                if not p: LOC.append(m.to_translation())
        fr=np.arange(n,dtype=np.float32)
        def put(path,i,v):
            c=act.fcurve_ensure_for_datablock(A,path,index=i); c.keyframe_points.add(n); co=np.empty(n*2,np.float32); co[::2]=fr; co[1::2]=v; c.keyframe_points.foreach_set('co',co); c.keyframe_points.foreach_set('interpolation',np.ones(n,np.int32)); c.update()
        for b in s.bones:
            a=np.array([[q.w,q.x,q.y,q.z] for q in Q[b.name]],np.float32)
            for i in range(4): put(f'pose.bones["{b.name}"].rotation_quaternion',i,a[:,i])
        a=np.array(LOC,np.float32)
        for i in range(3): put(f'pose.bones["{s.root}"].location',i,a[:,i])
        if s.h!=1: A.pose.bones[s.root].scale=(s.h,)*3
        return s

def loader(shot,av,x,z,yaw,src,spawns,clipname='m_idle_neutral_02',t0=0,grip=.0,pick=16,twist=None,h=1.,lift=.22,lean_=.32):
    """a worker who takes each new parcel from src and lays it on the belt at the moment the simulation starts it.
    spawns: [(frame, object)] ; the parcel is shown in his hands before that"""
    if not spawns: return Person(av,'m_work_table',lambda f:(x,z,yaw),t0=t0,h=h).bake(shot.nf)
    n=shot.nf; K=[]; EX=[]; fw=(math.sin(yaw),math.cos(yaw)); rt=(math.cos(yaw),-math.sin(yaw))   # rt = worker's left in simulator axes
    for k,(fs,ob,*ex) in enumerate(spawns):
        bpy.context.scene.frame_set(min(fs,n-1)) if fs<n else None; m=ob.matrix_world.copy(); l,q,sc=m.decompose(); dst=(l.x,l.z,-l.y); hw=max(.07,min(.24,abs((m.to_3x3()@Vector((.5,0,0))).dot(Vector((rt[0],-rt[1],0))))+abs((m.to_3x3()@Vector((0,0,.5))).dot(Vector((rt[0],-rt[1],0)))))); sr=src[k%len(src)]; K.append((fs,ob,dst,sr,hw,q,sc)); EX.append([(e,e.matrix_world.translation-l) for e in ex])
    rest=lambda s:(x+fw[0]*.22+rt[0]*(.22 if s=='L' else -.22),.98,z+fw[1]*.22+rt[1]*(.22 if s=='L' else -.22))
    def item(k,f):
        fs,ob,dst,sr,hw,q,sc=K[k]; u=sm((f-(fs-pick))/pick); p=[a+(b-a)*u for a,b in zip(sr,dst)]; p[1]+=math.sin(math.pi*u)*lift; return p,hw,u
    def cen(f):   # centre of the hands, half width, weight
        for k,(fs,*_) in enumerate(K):
            if fs-pick<=f<=fs: p,hw,u=item(k,f); return p,hw,1.
        prev=[k for k in range(len(K)) if K[k][0]<f]; nxt=[k for k in range(len(K)) if K[k][0]-pick>f]; kn=nxt[0] if nxt else 0
        busy=[c+q for c,q in zip(K[kn][3],(.07*math.sin(f/24*3.1+t0),.03+.035*math.sin(f/24*4.7+t0),.05*math.sin(f/24*2.3+1+t0)))]; hb=K[kn][4]+.02+.03*math.sin(f/24*3.7+t0)
        if nxt: u=sm((K[kn][0]-pick-f)/8); busy=[i+(j-i)*u for i,j in zip(K[kn][3],busy)]; hb=K[kn][4]+(hb-K[kn][4])*u
        if not prev: return busy,hb,1.
        a=K[prev[-1]]; u=sm((f-a[0])/15); p=[i+(j-i)*u for i,j in zip(a[2],busy)]; p[1]+=.16*math.sin(math.pi*u); return p,a[4]+(hb-a[4])*u+.05*math.sin(math.pi*u),1.
    def hands(f):
        p,hw,w=cen(f); d=[p[0]-x,p[2]-z]; L=math.hypot(*d) or 1; r=(d[1]/L,-d[0]/L)   # across the line of sight
        if (r[0]*rt[0]+r[1]*rt[1])<0: r=(-r[0],-r[1])
        back=(-d[0]/L*.07,-d[1]/L*.07)
        return [(s,(p[0]+r[0]*(hw+.03)*e+back[0],p[1]+.02,p[2]+r[1]*(hw+.03)*e+back[1]),w) for s,e in (('L',1),('R',-1))]
    def lean(f): p,hw,w=cen(f); d=math.hypot(p[0]-x,p[2]-z); return w*max(0,min(.85,(1.12-p[1])*.7+(d-.36)*1.15))
    def tw(f): p,hw,w=cen(f); a=math.atan2(p[0]-x,p[2]-z)-yaw; a=(a+math.pi)%(2*math.pi)-math.pi; return w*max(-1.15,min(1.15,a*.72))
    P_=Person(av,clipname,lambda f:(x,z,yaw),t0=t0,h=h,hands=hands,lean=lean,twist=tw).bake(n)
    for k,(fs,ob,dst,sr,hw,q,sc) in enumerate(K):   # show and move the parcel before it reaches the belt
      for ob,of in [(ob,Vector())]+EX[k]:
          act=ob.animation_data.action if ob.animation_data else None
          if not act: continue
          for c in list(shot.fc(ob)):
              if c.data_path=='hide_render':
                  for kp in c.keyframe_points:
                      if fs-pick-12<=kp.co[0]<fs or (k==0 and kp.co[0]<fs): kp.co[1]=0
                  c.update()
          for i in range(3):
              c=act.fcurve_ensure_for_datablock(ob,'location',index=i)
              if not len(c.keyframe_points):
                  v=ob.location[i]; c.keyframe_points.add(n); co=np.empty(n*2,np.float32); co[::2]=np.arange(n); co[1::2]=v; c.keyframe_points.foreach_set('co',co); c.keyframe_points.foreach_set('interpolation',np.ones(n,np.int32))
              for f in range(0,min(fs,n)): 
                  p=item(k,max(f,fs-pick))[0]; c.keyframe_points[f].co[1]=(p[0],-p[2],p[1])[i]+of[i]
              c.update()
    return P_
def walker(shot,av,path,clipname='m_walk_neutral_01',speed=1.,t0=0,h=1.,v=1.3,hands=None,push=0):
    """walks along path [(x,z),...] at v m/s, starting f0 frames in"""
    pts=[Vector((a,b)) for a,b in path]; seg=[(b-a).length for a,b in zip(pts,pts[1:])]
    def at(f):
        d=f/24*v
        for a,b,l in zip(pts,pts[1:],seg):
            if d<=l or b is pts[-1]: 
                q=a+(b-a)*(d/l); return (q.x,q.y,math.atan2(b.x-a.x,b.y-a.y))
            d-=l
    p=Person(av,clipname,at,t0=t0,h=h,speed=v/1.35*speed,hands=hands(at) if hands else None).bake(shot.nf); p.at=at; return p
def pusher(shot,av,path,objs,v=1.0,dist=.62,grip=(1.02,.24),t0=0):
    """a worker who pushes a cage or trolley (copies of objs) along the path"""
    hd=lambda at:(lambda f:[(s,(at(f)[0]+math.sin(at(f)[2])*(dist-.1)+math.cos(at(f)[2])*grip[1]*e,grip[0],at(f)[1]+math.cos(at(f)[2])*(dist-.1)-math.sin(at(f)[2])*grip[1]*e),1.) for s,e in (('L',1),('R',-1))])
    w=walker(shot,av,path,'m_walk_neutral_01',v=v,t0=t0,hands=hd); lo=Vector((1e9,)*3); hi=-lo
    for o in objs:
        for c in o.bound_box: q=o.matrix_world@Vector(c); lo=Vector(map(min,lo,q)); hi=Vector(map(max,hi,q))
    c0=(lo+hi)/2; half=(hi-lo)/2; alongx=half.x>half.y; ln=max(half.x,half.y); e=bpy.data.objects.new('cart',None); lk(e); base=Matrix.Translation((-c0.x,-c0.y,0))
    for o in objs: q=o.copy(); q.animation_data_clear(); lk(q); q.parent=e; q.matrix_parent_inverse=Matrix(); q.matrix_basis=base@o.matrix_world; shot.mov.append(q); q['cart']=1
    e.rotation_mode='XYZ'
    for f in range(shot.nf):
        x,z,yaw=w.at(f); r=ln+dist; e.location=P(x+math.sin(yaw)*r,0,z+math.cos(yaw)*r); e.rotation_euler=(0,0,yaw-(math.pi/2 if alongx else 0)); e.keyframe_insert('location',frame=f); e.keyframe_insert('rotation_euler',frame=f)
    return w
def fcurves(ob):
    a=ob.animation_data.action; out=[]
    for l in a.layers:
        for st in l.strips:
            for sl in a.slots:
                b=st.channelbag(sl)
                if b: out+=list(b.fcurves)
    return out
Shot.fc=lambda s,ob:fcurves(ob)
