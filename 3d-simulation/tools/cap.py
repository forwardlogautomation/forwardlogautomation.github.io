# capture a page's static geometry for Blender: cap.py <site> <outdir>
import sys,threading,http.server,functools,time,os
from playwright.sync_api import sync_playwright
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
THREE=os.environ.get('THREE_DIR','node_modules/three')   # npm install three@0.160.0
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
def serve(port=8124,root=R):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(H,directory=root));threading.Thread(target=s.serve_forever,daemon=True).start()
def page(b,w=1280,h=720):
    c=b.new_context(viewport={'width':w,'height':h});p=c.new_page();p.errs=[]
    p.on('pageerror',lambda e:p.errs.append('PE '+str(e)));p.on('console',lambda m:p.errs.append(m.text[:300]) if m.type in('error','info','warning') and 'GL Driver' not in m.text and 'GPU stall' not in m.text else None)
    c.route('**/cdn.jsdelivr.net/npm/three@0.160.0/**',lambda r:r.fulfill(path=THREE+'/'+r.request.url.split('three@0.160.0/')[1].split('?')[0],content_type='text/javascript',headers={'access-control-allow-origin':'*'}))
    # step rAF by hand after load
    c.add_init_script("""(()=>{const q=[];let n=0;window.__raf=()=>{const a=q.splice(0);const t=performance.now();a.forEach(f=>f(t));};const o=window.requestAnimationFrame.bind(window);window.__hold=false;window.requestAnimationFrame=f=>{if(window.__hold){q.push(f);return ++n;}return o(f);};Object.defineProperty(document,"hidden",{get:()=>true});})()""")
    return p
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']

import base64,json,sys
site,out=sys.argv[1:3];os.makedirs(out,exist_ok=True);serve()
JS="""async()=>{const FIXED=__FIXED__;const {scene,AO,THREE}=window.__cap;scene.updateMatrixWorld(true);const list=[],M4=THREE.Matrix4;const blobs=[];let off=0;
const push=a=>{const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);const o=off;blobs.push(b);off+=b.length;return [o,a.length];};
const avg=t=>{try{const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.drawImage(t.image,0,0,1,1);return [...g.getImageData(0,0,1,1).data].slice(0,4).map(v=>v/255);}catch(e){return [1,1,1,1];}};
scene.traverse(o=>{if(!o.isMesh)return;if(FIXED&&(o.parent!==scene||(o.isInstancedMesh&&[140,280,77,180,344,150,7,6,18,70,10,50,2,15439*0].includes(o.count))))return;for(let p=o;p;p=p.parent)if(p.userData.nobake||p.visible===false)return;const mats=Array.isArray(o.material)?o.material:[o.material],m=mats[mats.length-1];if(m.visible===false)return;
 const g=o.geometry,pos=g.attributes.position,n=pos.count,cols=m.map?avg(m.map):[1,1,1,1];if(cols[3]<.9&&!m.userData.x)return;if(m.transparent||m.alphaTest>0)return;
 const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;const col=[0,1,2].map(i=>m.color.getComponent?m.color.getComponent(i):[m.color.r,m.color.g,m.color.b][i]).map((v,i)=>v*(m.map?lin(cols[i]):1));
 const idx=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:n},(_,i)=>i);const mats4=[];
 if(o.isInstancedMesh){const t=new M4();for(let i=0;i<o.count;i++){o.getMatrixAt(i,t);if(Math.abs(t.determinant())<1e-9)continue;if(FIXED&&o.count===15439&&t.elements[13]<1.6)continue;mats4.push(new M4().multiplyMatrices(o.matrixWorld,t));}}else mats4.push(o.matrixWorld);
 if(!mats4.length)return;const P=new Float32Array(n*3*mats4.length),I=new Uint32Array(idx.length*mats4.length),v=new THREE.Vector3();mats4.forEach((M,k)=>{for(let i=0;i<n;i++){v.fromBufferAttribute(pos,i).applyMatrix4(M);P.set([v.x,v.y,v.z],(k*n+i)*3);}for(let i=0;i<idx.length;i++)I[k*idx.length+i]=idx[i]+k*n;});
 list.push({p:push(P),i:push(I),col,rough:m.roughness??.8,metal:m.metalness??0,basic:!!m.isMeshBasicMaterial,ao:o.userData.ao||null,emit:o.userData.emit||null,inst:!!o.isInstancedMesh});});
 const all=new Uint8Array(off);let q=0;for(const b of blobs){all.set(b,q);q+=b.length;}window.__blob=all;return {list,size:off};}"""
JS=JS.replace('__FIXED__','true' if site.startswith('ninso') else 'false')
with sync_playwright() as pw:
    b=pw.chromium.launch(args=ARGS);p=page(b);p.goto(f'http://127.0.0.1:8124/3d-simulation/sites/{site}.html?cap',wait_until='commit')
    try:p.wait_for_function("window.__cap",timeout=90000)
    except Exception:print('no cap');
    p.wait_for_timeout(2500);p.evaluate('__hold=true');print(p.errs)
    r=p.evaluate(JS);f=open(out+'/geo.bin','wb')
    for o in range(0,r['size'],6000000):
        f.write(base64.b64decode(p.evaluate("o=>{const a=__blob.subarray(o,o+6000000);let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode.apply(null,a.subarray(i,i+32768));return btoa(s);}",o)))
    f.close();json.dump(r['list'],open(out+'/geo.json','w'));print(len(r['list']),r['size']/1e6,'MB',sum(x['i'][1] for x in r['list'])//3,'tris');print({x['ao']:x['p'][1]//3 for x in r['list'] if x['ao']})
