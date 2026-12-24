# export one shot from the simulator: every mesh, material and texture once, then the changed matrices for every film frame
import sys,json,time,re,base64,os; import filmlib as F; from shots import SH
from playwright.sync_api import sync_playwright
FPS=24
LEN30=dict(w1=138,w2=153,w3=153,w4=168,w5=153,p1=138,p2=153,p3=168,p4=153,p5=153,t1=138,t2=153,t3=168,t4=168,t5=153,a1=138,a2=168,a3=168,a4=153,a5=153)
JS=r"""()=>{const v=__v,T=v.THREE,S=v.scene;const X=window.__x={geo:new Map(),mat:new Map(),tex:new Map(),obj:new Map(),blobs:[],off:0,G:[],M:[],O:[],TX:[],F:[]};
 X.push=a=>{const b=new Uint8Array(a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength));const o=X.off;X.blobs.push(b);X.off+=b.length;return [o,a.length];};
 X.fl=(a,k)=>{const f=new Float32Array(a.count*k);const g=['getX','getY','getZ'];for(let i=0;i<a.count;i++)for(let j=0;j<k;j++)f[i*k+j]=a[g[j]](i);return f;};
 X.g=g=>{let r=X.geo.get(g.uuid);if(r!==undefined)return r;r=X.G.length;X.geo.set(g.uuid,r);const n=g.attributes.position.count;const idx=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:n},(_,i)=>i);let dr=g.drawRange,ix=idx;if(dr&&dr.count!==Infinity)ix=idx.slice(dr.start,dr.start+dr.count);
   X.G.push({p:X.push(X.fl(g.attributes.position,3)),n:g.attributes.normal?X.push(X.fl(g.attributes.normal,3)):null,u:g.attributes.uv?X.push(X.fl(g.attributes.uv,2)):null,i:X.push(ix),gr:g.groups.length>1?g.groups.map(q=>[q.start,q.count,q.materialIndex]):null});return r;};
 X.t=t=>{if(!t||!t.image)return -1;const key=t.source?t.source.uuid:t.uuid;let r=X.tex.get(key);if(r===undefined){r=X.TX.length;X.tex.set(key,r);const im=t.image;(X.TI||=[])[r]=im;const c=document.createElement('canvas');c.width=im.width||im.videoWidth;c.height=im.height;let d='';try{c.getContext('2d').drawImage(im,0,0);d=c.toDataURL('image/png');}catch(e){}X.TX.push(d);}
   return {i:r,rep:t.repeat.toArray(),off:t.offset.toArray(),rot:t.rotation,wrap:t.wrapS===T.RepeatWrapping?1:0,flip:t.flipY};};
 X.m=m=>{let r=X.mat.get(m.uuid);if(r!==undefined)return r;r=X.M.length;X.mat.set(m.uuid,r);const c=k=>m[k]?[m[k].r,m[k].g,m[k].b]:null;
   X.M.push({name:m.name||'',type:m.type,col:c('color'),rough:m.roughness??null,metal:m.metalness??null,map:X.t(m.map),em:c('emissive'),emi:m.emissiveIntensity??0,emap:X.t(m.emissiveMap),op:m.opacity,tr:m.transparent,at:m.alphaTest,side:m.side,cc:m.clearcoat||0,vis:m.visible!==false,trans:m.transmission||0,vc:!!m.vertexColors});return r;};
 X.h=a=>{let h=0;for(let i=0;i<a.length;i++)h=(h*31+(a[i]*4096|0))|0;return h;};
 X.vis=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
 X.per=o=>{for(let p=o;p;p=p.parent)if(p.userData.person)return p;return null;};
 X.PP=new Map();X.P=[];
 X.snap=f=>{S.updateMatrixWorld(true);const D={f,m:[],v:[],im:[],c:[],p:[]};
  S.traverse(o=>{ if(o.userData.person){const vis=X.vis(o);let r=X.PP.get(o.uuid);const e=[...o.matrixWorld.elements,vis?1:0];if(o.userData.rig){const R=o.userData.rig;for(const k of ['eL','eR']){const q=new T.Vector3(0,-.3,0);R[k].localToWorld(q);e.push(q.x,q.y,q.z);}e.push(R.up.rotation.z);}const s=JSON.stringify(e);if(!r){r={id:X.P.length,s:''};X.PP.set(o.uuid,r);X.P.push({o:o.userData.person});}if(r.s!==s){r.s=s;D.p.push([r.id,e]);}}
   if(!o.isMesh||(X.per(o)&&!o.userData.keep))return;const mats=[].concat(o.material);if(mats.every(m=>m.visible===false))return;const vis=X.vis(o);let r=X.obj.get(o.uuid);
   if(!r){if(!vis)return;r={id:X.O.length,m:'',v:true,iv:-1,ih:0};X.obj.set(o.uuid,r);let nm=[];for(let p=o;p&&p!==S;p=p.parent)if(p.name)nm.push(p.name);
     X.O.push({g:X.g(o.geometry),m:mats.map(X.m),n:nm.join('/'),f,inst:o.isInstancedMesh?o.count:0,ic:o.instanceColor?X.push(Float32Array.from(o.instanceColor.array.slice(0,o.count*3))):null,u:o.userData.kind||''});}
   if(r.v!==vis){r.v=vis;D.v.push([r.id,vis?1:0]);} if(!vis)return;
   const s=o.matrixWorld.elements.map(x=>Math.round(x*1e5)).join();if(s!==r.m){r.m=s;D.m.push([r.id,...o.matrixWorld.elements.map(x=>+x.toFixed(5))]);}
   if(o.isInstancedMesh&&(r.iv!==o.instanceMatrix.version||f===0)){r.iv=o.instanceMatrix.version;const a=o.instanceMatrix.array,n=o.count;if(!r.prev){r.prev=Float32Array.from(a.slice(0,n*16));D.im.push([r.id,'all',X.push(r.prev.slice())]);}
     else{const ch=[];for(let i=0;i<n;i++){let d=false;for(let k=0;k<16;k++)if(Math.abs(a[i*16+k]-r.prev[i*16+k])>1e-5){d=true;break;}if(d){ch.push(i);for(let k=0;k<16;k++)r.prev[i*16+k]=a[i*16+k];}}
       if(ch.length){const q=new Float32Array(ch.length*16);ch.forEach((i,j)=>q.set(a.subarray(i*16,i*16+16),j*16));D.im.push([r.id,X.push(Uint32Array.from(ch)),X.push(q)]);}}}
   const q=X.m(mats[0]),m=mats[0];const cs=[m.color?.getHex(),m.emissive?.getHex(),+(m.emissiveIntensity||0).toFixed(2),+(m.opacity).toFixed(2),q].join();if(r.cs===undefined)r.cs=cs;else if(r.cs!==cs){r.cs=cs;D.c.push([r.id,[m.color?.r,m.color?.g,m.color?.b],m.emissive?[m.emissive.r,m.emissive.g,m.emissive.b]:null,m.emissiveIntensity||0,m.opacity]);}
  });X.F.push(D);};
 v.renderer.render=()=>{};}"""
STEP="""a=>{const v=__v,c=v.camera;c.fov=a.f;c.position.set(...a.p);v.controls.target.set(...a.t);c.lookAt(v.controls.target);c.updateProjectionMatrix();c.updateMatrixWorld();window.__dt=a.dt;window.__now+=a.dt*1000;if(a.dt||a.go)window.__loop();__x.snap(a.k);}"""
T4U="()=>{const L=ev('LIFTS')[2],p=window.__py??L.y;window.__py=L.y;return p<=.785&&L.y>.785}"
def run(id,sec_extra=0):
    s=next(x for x in SH if x['id']==id); site=s['site']; out=os.environ.get('WORK','.')+f'/sc/{id}'; os.makedirs(out,exist_ok=True); n=round(LEN30[id]*FPS/30)
    kit=open(F.S+'real/kit.js').read(); kit=kit.replace("export function person(scene,x,z,ry,o={}){const g=new THREE.Group(),","export function person(scene,x,z,ry,o={}){const g=new THREE.Group();g.userData.person={x,z,ry,...o,skin:o.skin||0,shirt:o.shirt||0};const ",1); assert 'userData.person' in kit
    src0=F.source
    def src(site):
        t=src0(site); t=t.replace("function person(x,z,ry,o={}){const g=new THREE.Group(),shirt","function person(x,z,ry,o={}){const g=new THREE.Group();g.userData.person={x,z,ry,...o};const shirt",1)
        t=t.replace("g.fillText('MAKING THE WORLD MORE EFFICIENT',w/2,292,w-44);",'')
        t=t.replace('s.rig=opRig();','s.rig=opRig();s.rig.g.userData.person={rig:1};s.rig.g.userData.rig=s.rig;s.rig.item.userData.keep=1;',1)
        t=t.replace('if(KIT.CAP){for(const b of BOTS)','if(0){for(const b of BOTS)').replace('if(!KIT.CAP) for(let i=0;i<','if(1) for(let i=0;i<')
        return t
    F.source=src
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=F.ARGS['sw']); pg=b.new_page(viewport={'width':960,'height':540}); pg.set_default_timeout(600000)
        pg.on('pageerror',lambda e:print('ERR',str(e)[:300],flush=True)); pg.add_init_script(F.INIT); html=src(site)
        pg.route('**/cdn.jsdelivr.net/npm/three@0.160.0/**',lambda r:r.fulfill(path=F.R+r.request.url.split('three@0.160.0/')[1].split('?')[0],content_type='text/javascript'))
        pg.route('**/sites/'+site+'.html*',lambda r:r.fulfill(body=html,content_type='text/html')); pg.route('**/real/kit.js*',lambda r:r.fulfill(body=kit,content_type='text/javascript')); pg.route('**accounts.google.com**',lambda r:r.abort())
        pg.goto('http://localhost:8123/3d-simulation/sites/'+site+'.html'+('' if site=='jifee' else '?cap'),wait_until='commit')
        for _ in range(200):
            time.sleep(1)
            if pg.evaluate('()=>!!window.__loop'): break
        else: raise SystemExit('no start')
        time.sleep(2)
        if s.get('js'): pg.evaluate(s['js'])
        pg.evaluate('()=>{__v.renderer.render=()=>{}}'); F.pre(pg,s['pre'])
        if id=='t4': s=dict(s,until=T4U)
        if s.get('until'):
            ok=pg.evaluate("([u])=>{const ev=__v.ev,f=eval(u);for(let i=0;i<60000;i++){if(f())return i;__v.step(.02);}return -1}",[s['until']]); print('until',ok,flush=True)
        pg.evaluate("c=>{const ev=__v.ev;window.__cam=eval(c);window.__s={}}",s['cam']); pg.evaluate(JS)
        cams=[]
        for k in range(n):
            c=pg.evaluate("u=>__cam(u,__s)",k/max(1,n-1)); cams.append(c); pg.evaluate(STEP,dict(p=c['p'],t=c['t'],f=c['f'],dt=1/FPS if k else 0,go=1,k=k))
            if k==n//2: pg.evaluate("()=>{__x.TI.forEach((im,i)=>{if(im instanceof HTMLCanvasElement){try{__x.TX[i]=im.toDataURL('image/png')}catch(e){}}})}")
        size=pg.evaluate("()=>{const X=__x,a=new Uint8Array(X.off);let q=0;for(const b of X.blobs){a.set(b,q);q+=b.length;}window.__blob=a;return X.off}")
        with open(out+'/d.bin','wb') as f:
            for o in range(0,size,6000000): f.write(base64.b64decode(pg.evaluate("o=>{const a=__blob.subarray(o,o+6000000);let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode.apply(null,a.subarray(i,i+32768));return btoa(s);}",o)))
        tx=pg.evaluate('()=>__x.TX.length')
        for i in range(tx):
            d=pg.evaluate('i=>__x.TX[i]',i)
            if d: open(f'{out}/t{i}.png','wb').write(base64.b64decode(d.split(',')[1]))
        meta=pg.evaluate('()=>({G:__x.G,M:__x.M,O:__x.O,P:__x.P,F:__x.F})'); meta['cam']=cams; meta['id']=id; meta['site']=site; json.dump(meta,open(out+'/d.json','w'))
        print(id,'frames',n,'geo',len(meta['G']),'mats',len(meta['M']),'objs',len(meta['O']),'people',len(meta['P']),'tex',tx,round(size/1e6,1),'MB','moving',sum(len(f['m'])+len(f['im']) for f in meta['F'][1:]),'recolour',sum(len(f['c']) for f in meta['F']),flush=True); b.close()
    F.source=src0
for a in sys.argv[1:]:
    t=time.time(); run(a); print(round(time.time()-t),'s',flush=True)
