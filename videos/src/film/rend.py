# renders one shot: rend.py <shot> [bg|mv] : the still set once at full quality, then only the parts of the picture that move
import sys,time; from shots3d import *
from bpy_extras.object_utils import world_to_camera_view as wcv
id=sys.argv[1]; what=sys.argv[2:] or ['bg','mv']; THR=int(os.environ.get('THR','2')); SPPB=int(os.environ.get('SPPB','28')); SPPM=min(6,int(os.environ.get('SPPM','6'))); MW,MH=1280,720
out=f'{B}sc/{id}/ex/'; os.makedirs(out,exist_ok=True); t0=time.time(); s=make(id); r=setup(1920,1080,SPPB); cam=r.camera; r.render.threads_mode='FIXED'; r.render.threads=THR; n=s.nf
def rect(ob,f):   # where an object is in the picture, 0..1
    v=[wcv(r,cam,ob.matrix_world@Vector(c)) for c in ob.bound_box]; 
    if max(q.z for q in v)<.05: return None
    v=[q for q in v if q.z>.05]; x=[q.x for q in v]; y=[q.y for q in v]; 
    if len(v)<8: return (min(x+[0]) if min(x)<.5 else min(x),min(y+[0]) if min(y)<.5 else min(y),max(x+[1]) if max(x)>.5 else max(x),max(y+[1]) if max(y)>.5 else max(y),min(q.z for q in v))
    return min(x),min(y),max(x),max(y),min(q.z for q in v)
people=[o for o in bpy.data.objects if o.get('person')]; carts=[o for o in s.mov if o.get('cart')]; mov=[o for o in s.mov if not o.get('cart')]
STEP=int(os.environ.get('STEP','2')); R={}; frames=list(range(0,n,STEP)); 
if frames[-1]!=n-1: frames.append(n-1)
for f in frames:
    r.frame_set(f); L=[]
    for o in mov+carts:
        if o.hide_render: continue
        q=rect(o,f); L.append((o.name,q))
    for o in people:   # skinned meshes: use the bones
        a=o.parent if o.parent and o.parent.type=='ARMATURE' else next(m.object for m in o.modifiers if m.type=='ARMATURE'); P3=[a.matrix_world@b.matrix.translation for b in a.pose.bones]; v=[wcv(r,cam,p) for p in P3]; v=[q for q in v if q.z>.1]
        if v: z=min(q.z for q in v); m=.17/z/ (2*math.tan(cam.data.angle_y/2)); L.append((o.name,(min(q.x for q in v)-m/1.78,min(q.y for q in v)-m*.6,max(q.x for q in v)+m/1.78,max(q.y for q in v)+m,z)))
    R[f]=L
def seen(q): return q and q[2]>0 and q[0]<1 and q[3]>0 and q[1]<1 and (q[2]-q[0])*1920>5 and (q[3]-q[1])*1080>5 and q[4]<38
tr={}
for f in frames:
    for k,q in R[f]:
        if q: tr.setdefault(k,[]).append(q)
real=set(); vis0={}
for k,v in tr.items():
    o=bpy.data.objects[k]
    if not any(seen(q) for q in v): continue
    d=max(max(abs(a-b) for a,b in zip(q[:4],v[0][:4])) for q in v)*1920
    if o.get('person') or d>1.2 or len(v)<len(frames): real.add(k)
    elif o.animation_data and any(c.data_path=='rotation_quaternion' and np.ptp([p.co[1] for p in c.keyframe_points])>.02 for c in fcurves(o)): real.add(k)
froz=[o for o in mov+carts+people if o.name not in real]
r.frame_set(n//2)
for o in froz:
    if o.get('person'): continue
    m=o.matrix_world.copy(); h=o.hide_render; 
    if not o.parent: o.animation_data_clear(); o.matrix_world=m; o.hide_render=h
R_=[bpy.data.objects[k] for k in real]
for o in R_: o.pass_index=1
print('PV',id,'frames',len(frames),'movers',len(R_),'of',len(mov)+len(carts)+len(people),'setup',round(time.time()-t0),'s',flush=True)
vl=r.view_layers[0]; vl.use_pass_z=True; vl.use_pass_vector=True; vl.use_pass_object_index=True; vl.use_pass_combined=True
im=r.render.image_settings; im.media_type='MULTI_LAYER_IMAGE'; im.file_format='OPEN_EXR_MULTILAYER'; im.color_depth='16'; im.exr_codec='ZIPS' if 'ZIPS' in [e.identifier for e in im.bl_rna.properties['exr_codec'].enum_items] else 'ZIP'
if 'bg' in what and not os.path.exists(out+'bg.exr'):
    H=[(c,c.mute) for o in R_ if o.animation_data and not o.get('person') for c in fcurves(o) if c.data_path=='hide_render']
    for c,_ in H: c.mute=True
    for o in R_: o.hide_render=True
    vl.use_pass_vector=False; r.render.use_persistent_data=False; t1=time.time(); r.render.filepath=out+'bg_.exr'; bpy.ops.render.render(write_still=True); os.rename(out+'bg_.exr',out+'bg.exr'); print('PV',id,'background',round(time.time()-t1),'s',flush=True); vl.use_pass_vector=True
    for c,m in H: c.mute=m
    for o in R_: o.hide_render=False
def boxes(f,mrg,cost):
    B_=[]
    for k,q in R[f]:
        if k not in real or not q or q[2]<0 or q[0]>1 or q[3]<0 or q[1]>1: continue
        mx=.006+mrg*.12*(q[2]-q[0]); my=.01+mrg*.10*(q[3]-q[1]); B_.append([max(0,q[0]-mx),max(0,q[1]-my-.02*mrg),min(1,q[2]+mx),min(1,q[3]+my)])
    A=lambda b:(b[2]-b[0])*(b[3]-b[1]); ch=True
    while ch and len(B_)>1:   # join boxes while that costs little
        ch=False; best=None
        for i in range(len(B_)):
            for j in range(i+1,len(B_)):
                u=[min(B_[i][0],B_[j][0]),min(B_[i][1],B_[j][1]),max(B_[i][2],B_[j][2]),max(B_[i][3],B_[j][3])]; g=A(u)-A(B_[i])-A(B_[j])
                if best is None or g<best[0]: best=(g,i,j,u)
        if best[0]<cost or len(B_)>14: _,i,j,u=best; B_=[b for k,b in enumerate(B_) if k not in (i,j)]+[u]; ch=True
    return B_
lim=[int(x) for x in os.environ.get('FR','').split(',') if x]; c=r.cycles; c.use_adaptive_sampling=False; c.denoising_quality='BALANCED'; c.denoising_prefilter='FAST'; c.max_bounces=4; r.render.use_persistent_data=True; r.render.use_border=True; r.render.use_crop_to_border=True
def go(tag,w,h,spp,mrg,cost):
    r.render.resolution_x,r.render.resolution_y=w,h; c.samples=spp; T=[]; fs=lim or frames; ar=0
    for q,f in enumerate(fs):
        for k,b in enumerate(boxes(f,mrg,cost)):
            fn=f'{out}{tag}{f:04d}_{k}.exr'
            if os.path.exists(fn): continue
            t1=time.time(); r.frame_set(f); r.render.border_min_x,r.render.border_min_y,r.render.border_max_x,r.render.border_max_y=b; r.render.filepath=fn[:-4]+'.tmp.exr'; bpy.ops.render.render(write_still=True); os.rename(fn[:-4]+'.tmp.exr',fn); json.dump(b,open(fn[:-4]+'.json','w')); T.append(time.time()-t1); ar+=(b[2]-b[0])*(b[3]-b[1])
        if T and (q%15==0 or lim or f==fs[-1]): print('PV',id,tag,f,'s/frame',round(sum(T)/(q+1),1),'area',round(ar/(q+1),2),flush=True)
if 'mv' in what:
    go('d',512,288,int(os.environ.get('SPPD','4')),1,.05)      # the light and shadow the moving parts put on the set
    for o in bpy.data.objects:      # the moving parts alone: lit, shaded and reflected by the set, but the set itself is not drawn again
        if o.type=='MESH' and o.name not in real: o.visible_camera=False
    r.render.film_transparent=True; go('m',int(os.environ.get('MW','1280')),int(os.environ.get('MH','720')),SPPM,.35,.018); open(out+'done','w').write('1')
