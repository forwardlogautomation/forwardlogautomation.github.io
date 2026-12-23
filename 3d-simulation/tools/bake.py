# Blender (bpy) bake for a captured site: floor light, per-point hall light, contact shading, reflections.
# python3 bake.py <site> <capture dir> <out dir> [quality 0..1] [stages]
import bpy,numpy as np,json,sys,os,time,cv2,math
site,cap,out=sys.argv[1:4];Q=float(sys.argv[4]) if len(sys.argv)>4 else 1;stages=(sys.argv[5] if len(sys.argv)>5 else 'floor,hall,ao,env').split(',')
CFG=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'bake_sites.json')))[site]
os.makedirs(out,exist_ok=True);L=json.load(open(cap+'/geo.json'));raw=np.fromfile(cap+'/geo.bin',np.uint8)
t0=time.time();log=lambda *a:print(f'[{time.time()-t0:.0f}s]',*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
sc.render.engine='CYCLES';cy=sc.cycles;cy.device='CPU';cy.use_denoising=True;cy.max_bounces=5;cy.diffuse_bounces=4;cy.glossy_bounces=2;cy.caustics_reflective=cy.caustics_refractive=False;cy.sample_clamp_indirect=4;sc.view_settings.view_transform='Raw'
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs[0].default_value=(*CFG['sky'],1);bg.inputs[1].default_value=CFG['skyK'];w.light_settings.distance=CFG.get('aoDist',.9)
mats={}
def mat(col,rough,metal,emit=0):
    key=(tuple(round(c,3) for c in col),round(rough,2),round(metal,2),emit)
    if key in mats:return mats[key]
    m=bpy.data.materials.new('m%d'%len(mats));m.use_nodes=True;n=m.node_tree.nodes;b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=(*[min(.85,c) for c in col[:3]],1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit:b.inputs['Emission Color'].default_value=(*[min(1,c) for c in col[:3]],1);b.inputs['Emission Strength'].default_value=emit
    mats[key]=m;return m
def mesh(name,P,I,m):
    me=bpy.data.meshes.new(name);n=len(P);t=len(I)//3
    me.vertices.add(n);me.vertices.foreach_set('co',P.ravel());me.loops.add(t*3);me.loops.foreach_set('vertex_index',I.astype(np.int32));me.polygons.add(t);me.polygons.foreach_set('loop_start',np.arange(0,t*3,3,dtype=np.int32));me.update(calc_edges=True)
    me.materials.append(m);o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
yup=lambda P:np.stack([P[:,0],-P[:,2],P[:,1]],1)      # three.js (y up) -> Blender (z up)
objs=[];ao={}
for k,e in enumerate(L):
    P=raw[e['p'][0]:e['p'][0]+e['p'][1]*4].view(np.float32).reshape(-1,3);I=raw[e['i'][0]:e['i'][0]+e['i'][1]*4].view(np.uint32)
    if e['basic'] and not e['emit']:continue
    if len(I)==0:continue
    em=CFG['emit'].get(e['emit'],0) if e['emit'] else 0
    o=mesh(f'g{k}',yup(P).astype(np.float32),I,mat(e['col'],e['rough'],e['metal'],em));o['ao']=e['ao'] or '';o['emit']=e['emit'] or '';objs.append(o)
    if e['ao']:ao[e['ao']]=(o,len(P))
log('scene',len(objs),'objects')
for s in CFG.get('suns',[]):
    l=bpy.data.lights.new('sun','SUN');l.energy=s['k'];l.angle=s.get('soft',.1);l.color=s.get('col',(1,.96,.9));o=bpy.data.objects.new('sun',l);d=s['dir'];from mathutils import Vector
    o.rotation_euler=Vector((d[0],-d[2],d[1])).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o)
F=CFG['floor'];gl=.32
fx,fz,fw,fd=F['x'],F['z'],F['w'],F['d'];fy=F.get('y',0)
fP=np.array([[fx-fw/2,-(fz+fd/2),fy],[fx+fw/2,-(fz+fd/2),fy],[fx+fw/2,-(fz-fd/2),fy],[fx-fw/2,-(fz-fd/2),fy]],np.float32)
fl=mesh('floor',fP,np.array([0,1,2,0,2,3]),mat((gl,gl,gl*.97),.5,0));uv=fl.data.uv_layers.new();uv.data.foreach_set('uv',np.array([0,0,1,0,1,1,0,0,1,1,0,1],np.float32))
def bake_verts(o,typ,spp,**kw):
    me=o.data;a=me.color_attributes.new('bk','FLOAT_COLOR','POINT');me.color_attributes.active_color=a
    for x in bpy.context.selected_objects:x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o;cy.samples=spp;sc.render.bake.target='VERTEX_COLORS'
    bpy.ops.object.bake(type=typ,**kw);v=np.empty(len(me.vertices)*4,np.float32);a.data.foreach_get('color',v);me.color_attributes.remove(a);return v.reshape(-1,4)[:,:3]
if 'yard' in CFG:
    R=CFG['yard'];x,z,ww,dd,yy=R['x'],R['z'],R['w'],R['d'],R['y'];yd=mesh('yard',np.array([[x-ww/2,-(z+dd/2),yy],[x+ww/2,-(z+dd/2),yy],[x+ww/2,-(z-dd/2),yy],[x-ww/2,-(z-dd/2),yy]],np.float32),np.array([0,1,2,0,2,3]),mat((.2,.2,.2),.9,0));u=yd.data.uv_layers.new();u.data.foreach_set('uv',np.array([0,0,1,0,1,1,0,0,1,1,0,1],np.float32))
if 'bounces' in CFG:cy.max_bounces=cy.diffuse_bounces=CFG['bounces']
meta={}
old=out+'/bake.npz';D=dict(np.load(old)) if os.path.exists(old) else {}
if 'floor' in stages:
    W=int(2048*Q);H=round(W*fd/fw);img=bpy.data.images.new('f',W,H,float_buffer=True);m=fl.data.materials[0];n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=img;m.node_tree.nodes.active=n
    for x in bpy.context.selected_objects:x.select_set(False)
    fl.select_set(True);bpy.context.view_layer.objects.active=fl;cy.samples=int(256*Q);sc.render.bake.target='IMAGE_TEXTURES';sc.render.bake.margin=0
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'});px=np.empty(W*H*4,np.float32);img.pixels.foreach_get(px);D['floor']=px.reshape(H,W,4)[::-1,:,:3].copy();log('floor',D['floor'].mean(),np.percentile(D['floor'],[2,50,98]))
if 'yard' in stages:
    W=1024;img=bpy.data.images.new('y',W,W,float_buffer=True);m=yd.data.materials[0];n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=img;m.node_tree.nodes.active=n
    for x in bpy.context.selected_objects:x.select_set(False)
    yd.select_set(True);bpy.context.view_layer.objects.active=yd;cy.samples=int(160*Q);sc.render.bake.target='IMAGE_TEXTURES';bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'});px=np.empty(W*W*4,np.float32);img.pixels.foreach_get(px);D['yard']=px.reshape(W,W,4)[::-1,:,:3].copy();log('yard',D['yard'].mean())
if 'hall' in stages:
    for k,(o,n) in ao.items():
        if k[0]=='H':D['h_'+k]=bake_verts(o,'DIFFUSE',int(192*Q)+8,pass_filter={'DIRECT','INDIRECT'})
    log('hall',{k[2:]:round(float(v.mean()),3) for k,v in D.items() if k[:2]=='h_'})
if 'ao' in stages:
    for k,(o,n) in ao.items():
        if k[0]!='H':D['a_'+k]=bake_verts(o,'AO',int(96*Q)+8)[:,0]
    log('ao',{k[2:]:round(float(v.mean()),2) for k,v in D.items() if k[:2]=='a_'})
if 'env' in stages:
    c=bpy.data.cameras.new('c');c.type='PANO';c.panorama_type='EQUIRECTANGULAR';o=bpy.data.objects.new('c',c);x,y,z=CFG['env'];o.location=(x,-z,y);o.rotation_euler=(math.pi/2,0,-math.pi/2);sc.collection.objects.link(o);sc.camera=o
    sc.render.resolution_x=1024;sc.render.resolution_y=512;cy.samples=int(384*Q)+16;sc.render.image_settings.file_format='OPEN_EXR';sc.render.filepath=out+'/env.exr';bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(out+'/env.exr');px=np.empty(1024*512*4,np.float32);im.pixels.foreach_get(px);D['env']=px.reshape(512,1024,4)[::-1,:,:3].copy();log('env',D['env'].mean())
if 'view' in stages:
    c=bpy.data.cameras.new('v');o=bpy.data.objects.new('v',c);v=CFG['view'];from mathutils import Vector
    p=Vector((v[0],-v[2],v[1]));t=Vector((v[3],-v[5],v[4]));o.location=p;o.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler();c.lens=30;sc.collection.objects.link(o);sc.camera=o;sc.view_settings.view_transform='AgX'
    sc.render.resolution_x=960;sc.render.resolution_y=540;cy.samples=48;sc.render.image_settings.file_format='JPEG';sc.render.filepath=out+'/view.jpg';bpy.ops.render.render(write_still=True);log('view')
np.savez(old,**D)
