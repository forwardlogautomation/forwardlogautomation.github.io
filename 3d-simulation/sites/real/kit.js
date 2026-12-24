/* Forwardlog 3D Simulation: shared realistic look for the site models.
   Each page keeps its own layout and simulation; this kit adds rounded edges, real materials, swivel wheels, parcels,
   people, and the light baked in Blender for that site (real/<site>/: floor, reflections, contact shading, hall). */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), HERE=new URL('./',import.meta.url).href;
export const CAP=location.search==='?cap';

/* ---------- box with softly rounded edges: same 24 points as a plain box, so it merges and textures the same way ---------- */
const FACE=[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]], IDX=(()=>{
  const g=new THREE.BoxGeometry(1,1,1),p=g.attributes.position,key=[],out=[];
  for(let i=0;i<24;i++)key.push([p.getX(i),p.getY(i),p.getZ(i)].map(Math.sign)); const at=(c,f)=>{for(let i=f*4;i<f*4+4;i++)if(key[i].every((v,k)=>v===c[k]))return i;};
  const fOf=(a,s)=>a*2+(s>0?0:1), P=i=>{const f=i>>2,a=FACE[f][0];return V(...key[i].map((v,k)=>v*(k===a?1:.8)));};
  const tri=(a,b,c)=>{const A=P(a),n=P(b).sub(A).cross(P(c).sub(A)),m=P(a).add(P(b)).add(P(c));out.push(...(n.dot(m)>0?[a,b,c]:[a,c,b]));};
  for(let f=0;f<6;f++){const o=f*4;out.push(o,o+2,o+1,o+2,o+3,o+1);}
  for(let a=0;a<3;a++){const u=(a+1)%3,w=(a+2)%3;for(const su of [-1,1])for(const sw of [-1,1]){const c1=[0,0,0],c2=[0,0,0];c1[a]=-1;c2[a]=1;c1[u]=c2[u]=su;c1[w]=c2[w]=sw;const q=[at(c1,fOf(u,su)),at(c2,fOf(u,su)),at(c2,fOf(w,sw)),at(c1,fOf(w,sw))];tri(q[0],q[1],q[2]);tri(q[0],q[2],q[3]);}}
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const c=[x,y,z];tri(at(c,fOf(0,x)),at(c,fOf(1,y)),at(c,fOf(2,z)));}
  return out;})();
export function cbox(sx,sy,sz,mat,r=.004){
  const g=new THREE.BoxGeometry(sx,sy,sz),p=g.attributes.position,s=[sx,sy,sz],c=Math.min(r,Math.min(sx,sy,sz)*.3);
  if(Math.max(sx,sy,sz)>25) return g;
  for(let i=0;i<24;i++){const a=FACE[i>>2][0];for(let k=0;k<3;k++)if(k!==a){const v=p.getComponent(i,k);p.setComponent(i,k,v-Math.sign(v)*c);}}
  if(mat==='alu'){const L=s.indexOf(Math.max(...s)),uv=g.attributes.uv;for(let i=0;i<24;i++){const a=FACE[i>>2][0];if(a===L){uv.setXY(i,0,.12);continue;}const o=3-a-L;uv.setXY(i,p.getComponent(i,L)*4,p.getComponent(i,o)/s[o]+.5);}}
  g.setIndex(IDX); return g;}

/* ---------- canvas textures ---------- */
let ANI=4;
export function ctex(w,h,draw,rx,ry){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANI;if(rx){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);}return t;}
function speckle(g,w,h,n,a){for(let i=0;i<n;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*a})`;g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);}}
const MEMO={}, once=(k,f)=>MEMO[k]||=f();
export const beltTex=()=>once('belt',()=>ctex(256,256,(g,w,h)=>{g.fillStyle='#25272a';g.fillRect(0,0,w,h);
  for(let i=0;i<14;i++){const x=Math.random()*w,y=Math.random()*h,r=20+Math.random()*50,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(160,160,160,.06)');gr.addColorStop(1,'rgba(0,0,0,0)');for(const d of [-w,0,w]){g.setTransform(1,0,0,1,d,0);g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}g.setTransform(1,0,0,1,0,0);}
  g.fillStyle='rgba(255,255,255,.035)';for(let y=0;y<h;y+=4)for(let x=(y/4%2)*2;x<w;x+=4)g.fillRect(x,y,2,2);
  g.strokeStyle='rgba(200,200,200,.07)';for(let i=0;i<4;i++){const y=Math.random()*h,x=Math.random()*w*.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+40+Math.random()*70,y+Math.random()*4);g.stroke();}},1,1));
const aluTex=()=>once('alu',()=>ctex(32,128,(g,w,h)=>{g.fillStyle='#f1f3f5';g.fillRect(0,0,w,h);const y=h/2,b=h*.2;g.fillStyle='#4b4f54';g.fillRect(0,y-b/2,w,b);g.fillStyle='#24272a';g.fillRect(0,y-b/2,w,b*.55);g.fillStyle='#ffffff';g.fillRect(0,y+b/2,w,2);g.fillStyle='#c9cdd1';g.fillRect(0,h*.2,w,1);g.fillRect(0,h*.8,w,1);},1,1));
const cardFlat=()=>once('card',()=>ctex(512,512,(g,w,h)=>{g.fillStyle='#b88d5d';g.fillRect(0,0,w,h);speckle(g,w,h,5000,.06);for(let i=0;i<260;i++){g.fillStyle=`rgba(${Math.random()<.5?'255,235,200':'60,35,10'},.04)`;g.fillRect(Math.random()*w,Math.random()*h,30+Math.random()*120,1);}
  g.fillStyle='rgba(205,160,95,.55)';g.fillRect(0,h*.44,w,h*.12);g.fillStyle='rgba(50,28,8,.35)';g.fillRect(0,h*.5-1,w,2);const e=g.createLinearGradient(0,0,0,h);e.addColorStop(0,'rgba(40,22,6,.22)');e.addColorStop(.06,'rgba(0,0,0,0)');e.addColorStop(.94,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(40,22,6,.28)');g.fillStyle=e;g.fillRect(0,0,w,h);}));
export const perfTex=(color,nx=12,ny=6)=>ctex(512,256,(g,w,h)=>{g.fillStyle=color;g.fillRect(0,0,w,h);g.globalCompositeOperation='destination-out';const cw=w/nx,ch=h/ny;for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){g.beginPath();g.roundRect(x*cw+cw*.2,y*ch+ch*.18,cw*.6,ch*.64,6);g.fill();}});
export function cartonTex(base,lab){return ctex(1024,1024,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);speckle(g,w,h,9000,.05);
  for(let i=0;i<500;i++){g.fillStyle=`rgba(${Math.random()<.5?'255,235,200':'60,35,10'},.035)`;g.fillRect(Math.random()*w,Math.random()*h,30+Math.random()*120,1);}
  const tape=(x,y,ww,hh)=>{g.fillStyle='rgba(205,160,95,.62)';g.fillRect(x,y,ww,hh);g.fillStyle='rgba(255,240,210,.22)';g.fillRect(x,y+hh*.25,ww,hh*.12);};
  tape(0,226,512,64);g.fillStyle='rgba(50,28,8,.35)';g.fillRect(0,257,512,2);g.save();g.translate(224,512);tape(0,0,64,150);g.restore();g.fillStyle='rgba(60,35,10,.25)';g.fillRect(0,508,1024,4);g.fillRect(508,0,4,1024);
  g.save();g.translate(300,40);g.fillStyle='#f4f3ee';g.fillRect(0,0,170,160);g.fillStyle='#1a1a1a';let x=12;while(x<155){const b=1+Math.random()*4|0;g.fillRect(x,14,b,56);x+=b+2+Math.random()*3;}g.font='800 40px Montserrat, Arial';g.textBaseline='middle';g.fillText(lab,12,98);g.fillStyle='#777';for(let i=0;i<3;i++)g.fillRect(12,126+i*10,60+Math.random()*80,4);g.restore();});}
/* parcels: cartons (one texture atlas) and crumpled poly mailers */
export const BOXG=(()=>{const b=new THREE.BoxGeometry(1,1,1),uv=b.attributes.uv,cell=[[0,0],[0,0],[0,.5],[.5,0],[.5,0],[.5,0]];for(let i=0;i<24;i++){const [a,c]=cell[i>>2];uv.setXY(i,a+.004+uv.getX(i)*.492,c+.004+uv.getY(i)*.492);}return b;})();
export const cartons=(labs=['A07','A18',''])=>['#b08656','#c29a68','#9c7547'].map((c,i)=>new THREE.MeshStandardMaterial({map:cartonTex(c,labs[i]),roughness:.82,envMapIntensity:ENVI}));
export const bags=(cols=['#e6e6e3','#b9bdc1','#2b2d31','#dcd5bf'])=>cols.map(c=>new THREE.MeshPhysicalMaterial({map:ctex(512,512,(g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);g.save();g.translate(290,150);g.fillStyle='#f6f5f1';g.fillRect(0,0,130,180);g.fillStyle='#1c1c1c';let x=10;while(x<118){const b=1+Math.random()*3|0;g.fillRect(x,12,b,48);x+=b+2+Math.random()*2;}g.fillStyle='#888';for(let i=0;i<5;i++)g.fillRect(12,84+i*15,50+Math.random()*55,4);g.restore();}),roughness:.42,clearcoat:.35,clearcoatRoughness:.3,envMapIntensity:ENVI}));
export let MAILG=[];

/* polished warehouse concrete for very large floors: colour and gloss maps that tile */
export function concrete(size=1024){const bl=(g,w,h,n,r0,r1,cs)=>{for(let i=0;i<n;i++){const x=Math.random()*w,y=Math.random()*h,r=r0+Math.random()*(r1-r0),c=cs[Math.random()*cs.length|0];for(const ox of [-w,0,w])for(const oy of [-h,0,h]){if(x+ox+r<0||x+ox-r>w||y+oy+r<0||y+oy-r>h)continue;const gr=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);gr.addColorStop(0,c);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x+ox-r,y+oy-r,2*r,2*r);}}};
  const map=ctex(size,size,(g,w,h)=>{g.fillStyle='#a2a29d';g.fillRect(0,0,w,h);bl(g,w,h,90,40,220,['rgba(62,60,56,.13)','rgba(62,60,56,.10)','rgba(236,234,226,.10)']);speckle(g,w,h,15000,.09);
    g.lineCap='round';for(let i=0;i<22;i++){g.strokeStyle=`rgba(45,43,40,${.03+Math.random()*.07})`;g.lineWidth=1+Math.random()*4;g.beginPath();const x=Math.random()*w,y=Math.random()*h;g.moveTo(x,y);g.quadraticCurveTo(x+(Math.random()-.5)*240,y+(Math.random()-.5)*240,x+(Math.random()-.5)*480,y+(Math.random()-.5)*160);g.stroke();}
    g.strokeStyle='rgba(50,50,48,.5)';g.lineWidth=2;for(const q of [0,w/2]){g.beginPath();g.moveTo(q+1,0);g.lineTo(q+1,h);g.moveTo(0,q+1);g.lineTo(w,q+1);g.stroke();}},1,1);
  const rough=ctex(512,512,(g,w,h)=>{g.fillStyle='#707070';g.fillRect(0,0,w,h);bl(g,w,h,60,25,120,['rgba(40,40,40,.4)','rgba(235,235,235,.35)']);},1,1);rough.colorSpace=THREE.NoColorSpace;return {map,rough};}

/* ---------- people ---------- */
const clothTex=()=>once('cloth',()=>{const N=256,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),d=g.createImageData(N,N),T=Math.PI*2/N;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const w=Math.sin(x*T*2+2.2*Math.sin(y*T*3)+1.3*Math.sin(x*T*3+y*T*2)),f=Math.sin(y*T*5+2.6*Math.sin(x*T*2+1)+Math.sin(y*T*2)),v=128+52*(1-Math.abs(w))*(1-Math.abs(w))+34*f*Math.abs(f)+((x+y)%3?0:14),i=(y*N+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255;}
  g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,1);t.anisotropy=ANI;return t;});
export function person(scene,x,z,ry,o={}){const g=new THREE.Group(),st=(c,r)=>new THREE.MeshStandardMaterial({color:c,roughness:r,envMapIntensity:.5}),shirt=st(o.shirt||0xb9c93a,.85),pant=st(o.pant||0x23262d,.85),skin=st(o.skin||0x8a5a3c,.6),hair=st(0x14100e,.8),shoe=st(0x1c1c1e,.6),eye=st(0x0d0b0a,.15);cloth(shirt,pant);
  const lim=(m,a,b,r0,r1)=>{const d=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),L=d.length(),c=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,L,14),m);c.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);c.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());c.castShadow=c.receiveShadow=true;return c;};
  const ball=(m,r,x,y,z,sx=1,sy=1,sz=1)=>{const c=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),m);c.position.set(x,y,z);c.scale.set(sx,sy,sz);c.castShadow=c.receiveShadow=true;return c;};
  for(const e of [-1,1]){g.add(lim(pant,[e*.1,.07,-.01],[e*.095,.48,.015],.052,.066),ball(pant,.066,e*.095,.48,.015),lim(pant,[e*.095,.48,.015],[e*.085,.92,0],.066,.083));const s=new THREE.Mesh(new RoundedBoxGeometry(.095,.075,.26,3,.03),shoe);s.position.set(e*.105,.04,.04);s.castShadow=true;g.add(s);}
  const t=new THREE.Mesh(new THREE.LatheGeometry([[.15,.83],[.166,.832],[.164,.95],[.155,1.08],[.175,1.25],[.185,1.36],[.16,1.43],[.085,1.475],[.052,1.49],[.001,1.49]].map(p=>new THREE.Vector2(p[0],p[1])),26),shirt);t.scale.set(1.08,1,.7);t.castShadow=t.receiveShadow=true;g.add(t);
  g.add(lim(skin,[0,1.46,0],[0,1.56,.012],.052,.05),ball(skin,.098,0,1.645,.018,.86,1.16,.98),ball(hair,.1,0,1.685,-.02,.92,.98,.98),ball(pant,.085,0,.865,0,1.45,.9,.86),ball(skin,.016,0,1.635,.118),ball(eye,.011,-.034,1.662,.104,1.2,.7,.6),ball(eye,.011,.034,1.662,.104,1.2,.7,.6),ball(hair,.012,-.034,1.683,.104,1.7,.3,.6),ball(hair,.012,.034,1.683,.104,1.7,.3,.6),ball(skin,.02,-.086,1.64,.01,.5,1,.8),ball(skin,.02,.086,1.64,.01,.5,1,.8));
  for(const e of [-1,1]){const a=new THREE.Group();a.position.set(e*.182,1.375,0);const work=o.pose!=='stand',el=work?[e*.05,-.27,.06]:[e*.03,-.29,-.02],hd=work?[-e*.02,-.36,.32]:[e*.03,-.55,.06];
    a.add(ball(shirt,.06,0,0,0,.95,1.05,.95),lim(shirt,[0,0,0],[el[0]*.62,el[1]*.62,el[2]*.62],.062,.06),lim(skin,[el[0]*.55,el[1]*.55,el[2]*.55],el,.044,.04),ball(skin,.041,...el),lim(skin,el,hd,.039,.029),ball(skin,.043,hd[0],hd[1],hd[2],.75,.65,1.25));g.add(a);}
  g.scale.setScalar(o.h||1);g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);return g;}

export const cloth=(...M)=>{M.forEach((m,i)=>{m.bumpMap=clothTex();m.bumpScale=i?.8:1.8;});};

/* torso, head and hair for the walking figures of the large models (they face +x and keep their own animated limbs) */
export const TORSO=new THREE.LatheGeometry([[.15,.83],[.166,.832],[.164,.95],[.155,1.08],[.175,1.25],[.185,1.36],[.16,1.43],[.085,1.475],[.05,1.49],[.05,1.56]].map(p=>new THREE.Vector2(p[0],p[1]-1.2)),18).scale(.7,1,1.08);
export const HEAD=new THREE.SphereGeometry(.098,14,10).scale(.98,1.16,.86), HAIR=new THREE.SphereGeometry(.102,14,10).scale(.98,.98,.92).translate(-.022,.042,0), HAIRM=new THREE.MeshStandardMaterial({color:0x14100e,roughness:.8});

/* ---------- wires: line segments drawn as real steel wire ---------- */
export function wires(pos,r,mat){const L=[],m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=V(0,1,0),g0=new THREE.CylinderGeometry(r,r,1,5,1,true);
  for(let i=0;i<pos.length;i+=6){const a=V(pos[i],pos[i+1],pos[i+2]),b=V(pos[i+3],pos[i+4],pos[i+5]),d=b.clone().sub(a),l=d.length();if(l<1e-4)continue;q.setFromUnitVectors(up,d.normalize());m.compose(a.add(b).multiplyScalar(.5),q,V(1,l,1));const g=g0.clone();g.applyMatrix4(m);L.push(g);}
  const o=new THREE.Mesh(mergeGeometries(L),mat);o.receiveShadow=true;return o;}

/* ---------- swivel-wheel deck: drop-in for the plain wheels InstancedMesh ---------- */
let PARTS=null, ENVI=.8;
function floatGeo(mesh){const g=mesh.geometry;mesh.updateWorldMatrix(true,false);const out=new THREE.BufferGeometry();for(const k of ['position','normal']){const a=g.attributes[k],f=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){f[i*3]=a.getX(i);f[i*3+1]=a.getY(i);f[i*3+2]=a.getZ(i);}out.setAttribute(k,new THREE.BufferAttribute(f,3));}out.setIndex(g.index.clone());return out.applyMatrix4(mesh.matrixWorld);}
export function swivel(n,lit){const grp=new THREE.Group(),sets=[];PARTS.wheel.forEach(([g,m])=>{const im=new THREE.InstancedMesh(g,m.name==='Green drive band'?m.clone():m,n);im.receiveShadow=true;im.frustumCulled=false;im.name=m.name;grp.add(im);sets.push(im);});
  const strip=sets.find(s=>s.name==='Green drive band'),on=new THREE.Color(9,7,9),off=new THREE.Color(1,1,1);strip.material.color.set(0x16a03a);
  grp.setMatrixAt=(i,M)=>{for(const s of sets)s.setMatrixAt(i,M);};grp.setColorAt=(i,c)=>strip.setColorAt(i,c.getHex()===lit?on:off);
  grp.instanceMatrix={set needsUpdate(v){for(const s of sets)s.instanceMatrix.needsUpdate=v;}};grp.instanceColor={set needsUpdate(v){if(strip.instanceColor)strip.instanceColor.needsUpdate=v;}};return grp;}

/* ---------- which parts of a hall the camera may see: walls, roof and low ceiling open up when it stands outside them ---------- */
const part=nm=>{const t=/Wall([NSEWU])__|Roof__|Ceil__/.exec(nm);return t?t[1]||t[0][0]:null;};
const inSight=(t,c,b)=>t==='R'?c.y<b.h-.4:t==='C'?c.y<b.low&&c.z<b.z1:t==='U'?c.x>0&&c.z<b.z1:t==='N'?c.z>b.z0:t==='S'?c.z<b.z1:t==='W'?c.x>b.x0:c.x<b.x1;
/* baked floor and hall alone, for the light versions of the pages */
export function shell(site,scene,gain=1){const base=HERE+site+'/',L=[];let b=null;
  Promise.all([fetch(base+'meta.json').then(r=>r.json()),new THREE.TextureLoader().loadAsync(base+'floor.jpg'),new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base+'hall.glb')]).then(([meta,t,g])=>{
    const f=meta.floor;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const m=new THREE.Mesh(new THREE.PlaneGeometry(f.w,f.d),new THREE.MeshBasicMaterial({map:t}));m.material.color.setScalar(f.k*gain);m.rotation.x=-Math.PI/2;m.position.set(f.x,0,f.z);scene.add(m);
    b=meta.hall;g.scene.traverse(o=>{if(!o.isMesh)return;if(o.material.emissiveMap)o.material=new THREE.MeshBasicMaterial({map:o.material.emissiveMap,color:new THREE.Color().setScalar(o.material.emissiveIntensity*gain)});const q=part(o.name+' '+(o.parent?.name||''));if(q)L.push([o,q]);});scene.add(g.scene);}).catch(e=>console.warn('hall not loaded',e));
  return {tick(camera){if(b)for(const [o,t] of L)o.visible=inSight(t,camera.position,b);}};}

/* ---------- one site ---------- */
export async function open(site,{renderer,scene,progress,envi=.8,hall=true,lite=false}){
  ENVI=envi; ANI=renderer.capabilities.getMaxAnisotropy(); const base=HERE+site+'/', tl=new THREE.TextureLoader(), gl=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let done=0; const tick=p=>{progress?.(Math.min(1,++done/(lite?2:hall?6:5)));return p;}, get=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r;};
  const [parts,meta,env,floor,ao,hg]=await Promise.all([gl.loadAsync(HERE+'parts.glb').then(tick),CAP||lite?null:get(base+'meta.json').then(r=>r.json()).then(tick),CAP?null:new RGBELoader().loadAsync(base+'env.hdr').then(tick),CAP||lite?null:tl.loadAsync(base+'floor.jpg').then(tick),CAP||lite?null:get(base+'ao.bin').then(r=>r.arrayBuffer()).then(tick),CAP||lite||!hall?null:gl.loadAsync(base+'hall.glb').then(tick)]);
  parts.scene.updateMatrixWorld(true); const wheel=[]; parts.scene.getObjectByName('ProtoWheel').traverse(o=>{if(o.isMesh){o.material.envMapIntensity=envi;wheel.push([floatGeo(o),o.material]);}}); PARTS={wheel};
  MAILG=['Mailer0','Mailer1','Mailer2'].map(n=>{const o=parts.scene.getObjectByName(n);let me;o.traverse(c=>{if(c.isMesh)me=c;});const g=floatGeo(me).translate(0,5,0),p=g.attributes.position,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[i*2]=p.getX(i)+.5;uv[i*2+1]=.5-p.getZ(i);}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;});
  if(env){const pm=new THREE.PMREMGenerator(renderer);env.mapping=THREE.EquirectangularReflectionMapping;scene.environment=pm.fromEquirectangular(env).texture;env.dispose();pm.dispose();}
  const rnd0=Math.random, AO=[], shell=[]; let pfT=0,pfN=0,pfS=0;
  const K={meta,
    /* the static scene must come out the same on every visit, so the baked shading fits it */
    seed(){let s=1234567;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}, unseed(){Math.random=rnd0;},
    ao(k,m){m.userData.ao=k;AO.push(m);if(!ao||!m.material.isMeshStandardMaterial)return;const e=meta.ao[k],n=m.geometry.attributes.position.count;if(!e||e[1]!==n){console.info('shading skipped',k);return;}
      const src=new Uint8Array(ao,e[0],n),c=new Uint8Array(n*4);for(let i=0;i<n;i++){c[i*4]=c[i*4+1]=c[i*4+2]=src[i];c[i*4+3]=255;}m.geometry.setAttribute('color',new THREE.BufferAttribute(c,4,true));m.material=m.material.clone();m.material.vertexColors=true;},
    materials(M){const s=(m,o)=>{if(!m)return;if('color' in o){m.color.set(o.color);delete o.color;}Object.assign(m,o);m.needsUpdate=true;};
      s(M.alu,{color:0xffffff,map:aluTex(),roughness:.38,metalness:.6});s(M.steel,{color:0xe9e9e7,roughness:.34,metalness:.85});s(M.ss,{color:0xf0efec,roughness:.3,metalness:.9});s(M.steelX,{color:0xe9e9e7,roughness:.34,metalness:.85});s(M.plate,{color:0xe4e4e2,roughness:.34,metalness:.88});
      s(M.carton,M.carton?.map?{}:{color:0xffffff,map:cardFlat(),roughness:.85});s(M.black,{color:0x141517,roughness:.45});s(M.dark,{roughness:.6});},
    /* baked floor and hall */
    dress(hide=[]){hide.forEach(o=>{if(o)o.visible=false;});scene.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial&&o.material.envMapIntensity===1)o.material.envMapIntensity=envi;});
      if(CAP){window.__cap={scene,AO,THREE};return;} if(lite) return;
      const f=meta.floor;floor.colorSpace=THREE.SRGBColorSpace;floor.anisotropy=ANI;const m=new THREE.Mesh(new THREE.PlaneGeometry(f.w,f.d),new THREE.MeshStandardMaterial({color:0,emissive:0xffffff,emissiveMap:floor,emissiveIntensity:f.k,roughness:f.rough,envMapIntensity:f.env??.55}));m.rotation.x=-Math.PI/2;m.position.set(f.x,f.y||0,f.z);scene.add(m);K.floor=m;
      if(hg){hg.scene.traverse(o=>{if(!o.isMesh)return;const nm=o.name+' '+(o.parent?.name||'');o.material.envMapIntensity=envi;if(o.material.map)o.material.map.anisotropy=ANI;const t=part(nm);if(t)shell.push([o,t]);});scene.add(hg.scene);}},
    /* very large floors: the baked picture gives light and stains, this adds a tiling close-up surface */
    detail(rx,ry){const m=K.floor?.material;if(!m)return;const c=concrete(1024);c.map.colorSpace=THREE.NoColorSpace;c.rough.repeat.set(rx/2,ry/2);m.roughnessMap=c.rough;m.roughness=1.15*m.roughness/.45;
      m.onBeforeCompile=s=>{s.uniforms.dMap={value:c.map};s.uniforms.dRep={value:new THREE.Vector2(rx,ry)};s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D dMap;uniform vec2 dRep;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=mix(1.,texture2D(dMap,vEmissiveMapUv*dRep).g/.62,.8);');};m.needsUpdate=true;},
    dressOnce(){if(K.done)return;K.done=1;K.dress();},
    tick(camera,dt){const c=camera.position,b=meta?.hall;if(b)for(const [o,t] of shell)o.visible=inSight(t,c,b);
      /* keep it smooth: lower resolution, then shadows off, when the device cannot hold 24 frames a second */
      if(document.hidden||pfS>2)return;pfT+=dt;pfN++;if(pfT<3)return;const f=pfN/pfT;pfT=pfN=0;if(f<24){if(K.cine?.on)return;pfS++;if(pfS===1)renderer.setPixelRatio(Math.min(devicePixelRatio,1));else if(pfS===2)scene.traverse(o=>{if(o.isDirectionalLight)o.castShadow=false;});else renderer.setPixelRatio(.75);}}
  };
  return K;}
