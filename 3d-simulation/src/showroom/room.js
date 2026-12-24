import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {CSS2DRenderer,CSS2DObject} from 'three/addons/renderers/CSS2DRenderer.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
try{await Promise.race([Promise.all([document.fonts.load('800 40px Montserrat'),document.fonts.load('700 40px Montserrat')]),new Promise(r=>setTimeout(r,2500))]);}catch(e){}
const $=q=>document.querySelector(q), V=(x,y,z)=>new THREE.Vector3(x,y,z), CAP=location.search==='?cap', L=window.LIGHT||null;
const ease=u=>u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mm=m=>Math.round(m*1000).toLocaleString('en-US');

/* ---------- the room, in metres, from the drawing Office Layout V5.1 ----------
   x runs east from the long TV wall, z runs from the window wall to the roller shutter and on to the back of the building, y is up.
   Heights are not in the drawing (except the lamps, 5.325): they were worked out from the photos. */
const W=8.905, ZS=11.787, ZB=17.572, H=6.1, UX=4.871, MU=2.78, MT=3.34, F1=3.1;
const SHU={x0:.405,x1:4.305,h:4.06}, MR={x:4.875,z0:.587,z1:4.887}, ST={x:7.505,z0:8.887,z1:13.637,zw:10.77};

const stage=$('#stage'), renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.1; stage.appendChild(renderer.domElement);
const labelR=new CSS2DRenderer(); labelR.domElement.className='labels'; stage.appendChild(labelR.domElement);
const scene=new THREE.Scene(); scene.background=new THREE.Color(0xdcdeda);
const camera=new THREE.PerspectiveCamera(45,1,.08,260), controls=new OrbitControls(camera,renderer.domElement);
Object.assign(controls,{enableDamping:true,dampingFactor:.1,zoomToCursor:true,minDistance:.5,maxDistance:130,maxPolarAngle:Math.PI*.497});
const ANI=renderer.capabilities.getMaxAnisotropy();
/* the building must come out the same on every visit, so the baked light fits it */
const rnd0=Math.random; {let s=20261224;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];

/* ---------- textures ---------- */
function ctex(w,h,draw,rx,ry){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANI;if(rx){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);}return t;}
function speckle(g,w,h,n,a){for(let i=0;i<n;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*a})`;g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);}}
const aluT=ctex(32,128,(g,w,h)=>{g.fillStyle='#f1f3f5';g.fillRect(0,0,w,h);const y=h/2,b=h*.2;g.fillStyle='#4b4f54';g.fillRect(0,y-b/2,w,b);g.fillStyle='#24272a';g.fillRect(0,y-b/2,w,b*.55);g.fillStyle='#fff';g.fillRect(0,y+b/2,w,2);g.fillStyle='#c9cdd1';g.fillRect(0,h*.2,w,1);g.fillRect(0,h*.8,w,1);},1,1);
const cardT=ctex(512,512,(g,w,h)=>{g.fillStyle='#b88d5d';g.fillRect(0,0,w,h);speckle(g,w,h,5000,.06);for(let i=0;i<260;i++){g.fillStyle=`rgba(${Math.random()<.5?'255,235,200':'60,35,10'},.04)`;g.fillRect(Math.random()*w,Math.random()*h,30+Math.random()*120,1);}
  g.fillStyle='rgba(214,176,118,.6)';g.fillRect(0,h*.44,w,h*.12);g.fillStyle='rgba(50,28,8,.35)';g.fillRect(0,h*.5-1,w,2);g.fillStyle='#f1efe8';g.fillRect(w*.66,h*.08,w*.24,h*.26);g.fillStyle='#2a2a2a';for(let k=0;k<16;k++)g.fillRect(w*.68+k*7,h*.12,1+(k%3)*1.4,h*.1);});
const woodT=ctex(256,256,(g,w,h)=>{g.fillStyle='#a67d4f';g.fillRect(0,0,w,h);for(let i=0;i<120;i++){g.fillStyle=`rgba(${Math.random()<.5?'235,200,150':'70,42,16'},${.05+Math.random()*.1})`;g.fillRect(0,Math.random()*h,w,1+Math.random()*3);}speckle(g,w,h,900,.12);});
const shutT=ctex(64,256,(g,w,h)=>{const n=4,p=h/n;for(let i=0;i<n;i++){const e=g.createLinearGradient(0,i*p,0,i*p+p);e.addColorStop(0,'#70757a');e.addColorStop(.12,'#9ea3a8');e.addColorStop(.45,'#d9dcde');e.addColorStop(.8,'#b9bdc1');e.addColorStop(1,'#54585c');g.fillStyle=e;g.fillRect(0,i*p,w,p);}speckle(g,w,h,160,.08);},SHU.x1-SHU.x0,SHU.h/.4);
/* outside the window: sky, hills, houses, the roof with solar panels next door */
const outT=ctex(2048,1024,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h*.62);s.addColorStop(0,'#8fb6de');s.addColorStop(.6,'#cfe0ee');s.addColorStop(1,'#eef3f5');g.fillStyle=s;g.fillRect(0,0,w,h);
  for(let k=0;k<26;k++){const x=Math.random()*w,y=h*(.05+Math.random()*.42),r=60+Math.random()*150;for(let i=0;i<14;i++){const a=x+(Math.random()-.5)*r*2.6,b=y+(Math.random()-.5)*r*.5,q=r*(.25+Math.random()*.4),e=g.createRadialGradient(a,b,0,a,b,q);e.addColorStop(0,'rgba(255,255,255,.55)');e.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=e;g.fillRect(a-q,b-q,2*q,2*q);}}
  const hill=(y,a,c,f)=>{g.fillStyle=c;g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=8)g.lineTo(x,y-a*(.5+.5*Math.sin(x/f+y))-a*.4*Math.sin(x/(f*.37)));g.lineTo(w,h);g.fill();};
  hill(h*.60,46,'#8ea7bd',330);hill(h*.625,30,'#7c9a93',210);hill(h*.65,20,'#6f8f69',140);
  for(let i=0;i<340;i++){const y=h*(.645+Math.random()*.085),k=(y/h-.62)*9,x=Math.random()*w;g.fillStyle=pick(['#c9674c','#b9573f','#e9e4da','#d8cfc0','#ecebe6','#8a9aa6']);g.fillRect(x,y,16*k+10,7*k+4);g.fillStyle='rgba(60,90,50,.75)';g.beginPath();g.arc(x+rnd(-20,40),y+8*k,7*k+3,0,7);g.fill();}
  for(let i=0;i<9;i++){const x=w*(.52+Math.random()*.45),t=60+Math.random()*90;g.fillStyle='#dfe2e4';g.fillRect(x,h*.655-t,26,t);g.fillStyle='rgba(90,110,130,.5)';for(let y=0;y<t;y+=7)g.fillRect(x+2,h*.655-t+y,22,3);}
  const r=g.createLinearGradient(0,h*.74,0,h);r.addColorStop(0,'#cfcdc4');r.addColorStop(1,'#dedbd0');g.fillStyle=r;g.fillRect(0,h*.74,w,h*.26);
  for(let i=0;i<6;i++){const y0=h*(.755+.04*i),p=20+9*i;g.fillStyle='#4b5f7f';g.fillRect(0,y0,w,h*.03);g.strokeStyle='rgba(220,232,245,.7)';g.lineWidth=1.5;for(let x=-(i*13%p);x<w;x+=p){g.beginPath();g.moveTo(x,y0);g.lineTo(x+(x-w/2)*.05,y0+h*.03);g.stroke();}g.beginPath();g.moveTo(0,y0+h*.015);g.lineTo(w,y0+h*.015);g.stroke();}});
/* pictures with the Forwardlog logo: drawn again when the logo has arrived */
const LOGO=new Image(), LOGOT=[]; let logoW=null;
function logoTex(w,h,draw){const t=ctex(w,h,()=>{});const go=()=>{const g=t.image.getContext('2d');g.clearRect(0,0,w,h);draw(g,w,h);t.needsUpdate=true;};go();LOGOT.push(go);return t;}
LOGO.onload=()=>{const c=document.createElement('canvas');c.width=LOGO.naturalWidth;c.height=LOGO.naturalHeight;const g=c.getContext('2d');g.drawImage(LOGO,0,0);const d=g.getImageData(0,0,c.width,c.height),p=d.data;
  for(let i=0;i<p.length;i+=4){const l=(p[i]+p[i+1]+p[i+2])/3;if(l>150)p[i+3]=p[i+3]*Math.max(0,(255-l)/105);p[i]=p[i+1]=p[i+2]=255;}g.putImageData(d,0,0);logoW=c;LOGOT.forEach(f=>f());}; LOGO.src=window.LOGO_SRC||new URL('../../logo.png',location.href).href;

/* ---------- materials ---------- */
const std=(color,roughness=.6,metalness=0,o={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...o});
const M={alu:std(0xffffff,.38,.6,{map:aluT}),black:std(0x17181a,.48),dark:std(0x2b2d30,.7),steel:std(0xe9e9e7,.34,.85),white:std(0xf2f2ee,.5),cab:std(0xdfe2e2,.45,.1),grey:std(0x8c9196,.6,.2),red:std(0xc8321f,.5),
  chg:std(0xf0a01c,.42,.05),yellow:std(0xf0c21b,.45),scoop:std(0xf59a14,.4,.03,{side:THREE.DoubleSide}),cast:std(0x175a7d,.5),flgreen:std(0x5a7a5c,.45,.1),card:std(0xffffff,.85,0,{map:cardT}),wood:std(0xffffff,.85,0,{map:woodT}),
  blue:std(0x1f78bb,.5),bluep:std(0x1767a8,.55),dgrey:std(0x4a4d50,.55),orange:std(0xe8551f,.5),helmet:std(0xf58a12,.28,.02),shelf:std(0xe4ddc6,.55,.1),fabric:std(0x1c1d1f,.95),mesh:std(0x202123,.8,0,{transparent:true,opacity:.62,side:THREE.DoubleSide}),
  floorU:std(0xb9a58e,.8),step:std(0xb98d62,.7),frame:std(0x202326,.45,.35),glass:new THREE.MeshStandardMaterial({color:0xcfe0e4,transparent:true,opacity:.14,roughness:.04,metalness:0,depthWrite:false,side:THREE.DoubleSide}),
  shut:std(0xffffff,.42,.55,{map:shutT}),galv:std(0xaeb3b5,.42,.55),pipe:std(0xe7e6e0,.5),blade:std(0x8d9196,.45,.4),tv:std(0x0b0c0d,.18),wrap:std(0xb9a48c,.22,.05),stool:std(0xeeeeea,.5),
  smoke:new THREE.MeshStandardMaterial({color:0x30373a,transparent:true,opacity:.36,roughness:.07,depthWrite:false,side:THREE.DoubleSide}),smokeD:new THREE.MeshStandardMaterial({color:0x111416,transparent:true,opacity:.78,roughness:.1,depthWrite:false,side:THREE.DoubleSide})};
M.deck=std(0xffffff,.72,.1,{map:ctex(512,512,(g,w,h)=>{g.fillStyle='#2a2826';g.fillRect(0,0,w,h);speckle(g,w,h,4000,.22);for(let i=0;i<30;i++){g.strokeStyle='rgba(255,255,255,.03)';g.beginPath();g.moveTo(Math.random()*w,Math.random()*h);g.lineTo(Math.random()*w,Math.random()*h);g.stroke();}
  g.strokeStyle='rgba(200,198,190,.5)';g.lineWidth=2;for(const v of [0,1])for(let i=0;i<16;i++){const a=i*32,o=(i%2?6:-6);g.beginPath();if(v){g.moveTo(a,(o+512)%512);g.lineTo(a+20,(o+512)%512);}else{g.moveTo((o+512)%512,a);g.lineTo((o+512)%512,a+20);}g.stroke();}},1,1)});
Object.values(M).forEach(m=>m.envMapIntensity=.9);

/* ---------- parts that are joined per material ---------- */
/*CBOX*/
const ONE=V(1,1,1), tM=new THREE.Matrix4(), tQ=new THREE.Quaternion(), tE=new THREE.Euler(), tP=V(0,0,0);
const ixd=g=>{if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()]);return g;};
class Parts{constructor(){this.b={};}
  put(m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){tE.set(rx,ry,rz);tQ.setFromEuler(tE);tM.compose(tP.set(x,y,z),tQ,ONE);ixd(g).applyMatrix4(tM);(this.b[m]||=[]).push(g);return this;}
  box(m,sx,sy,sz,x,y,z,rx,ry,rz){return this.put(m,cbox(sx,sy,sz,m),x,y,z,rx,ry,rz);}
  cyl(m,r,l,x,y,z,ax='y',seg=12,r2=r){const g=new THREE.CylinderGeometry(r2,r,l,seg);if(ax==='z')g.rotateX(Math.PI/2);else if(ax==='x')g.rotateZ(Math.PI/2);return this.put(m,g,x,y,z);}
  bar(m,a,b,t,t2=t){const A=V(...a),B=V(...b),d=B.clone().sub(A),l=d.length(),g=cbox(t,l,t2,m);tQ.setFromUnitVectors(V(0,1,0),d.normalize());tM.compose(A.add(B).multiplyScalar(.5),tQ,ONE);g.applyMatrix4(tM);(this.b[m]||=[]).push(g);return this;}
  done(g,o={}){for(const k in this.b){const m=new THREE.Mesh(mergeGeometries(this.b[k]),M[k]);m.castShadow=o.cast!==false;m.receiveShadow=true;g.add(m);}this.b={};return g;}}
const mk=(g,m,x,y,z,par,cast=true)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;par.add(o);return o;};

/* ---------- the building ---------- */
const SHELL=[], AO=[];                                                   // [object, which side it belongs to]
const side=(o,t)=>{SHELL.push([o,t]);scene.add(o);return o;};
/* light per point, baked in Blender from this same geometry */
function lit(key,geos,color,t,map){const g=mergeGeometries(geos.map(ixd)),n=g.attributes.position.count,e=L&&L.meta.ao['H'+key];let mat;
  if(CAP||!e||e[1]!==n){if(L&&!CAP)console.info('light skipped',key,n,e);mat=new THREE.MeshStandardMaterial({color,map:map||null,roughness:.9,side:THREE.DoubleSide});}
  else{const s=L.lit.subarray(e[0],e[0]+n),c=new Uint8Array(n*4);for(let i=0;i<n;i++){c[i*4]=c[i*4+1]=c[i*4+2]=s[i];c[i*4+3]=255;}g.setAttribute('color',new THREE.BufferAttribute(c,4,true));mat=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(L.meta.hallK*L.gain),map:map||null,vertexColors:true,side:THREE.DoubleSide});}
  const m=new THREE.Mesh(g,mat);m.userData.ao='H'+key;AO.push(m);return side(m,t);}
const cuts=(a,b,extra,s=.22)=>{const c=[a,b,...extra.filter(v=>v>a&&v<b)].sort((p,q)=>p-q),o=[c[0]];for(let i=1;i<c.length;i++){const n=Math.max(1,Math.round((c[i]-c[i-1])/s));for(let k=1;k<=n;k++)o.push(c[i-1]+(c[i]-c[i-1])*k/n);}return o;};
/* a flat sheet cut into small squares with holes: f(u,v) gives the point */
function sheet(u0,u1,v0,v1,holes,f,s){const U=cuts(u0,u1,holes.flatMap(h=>[h[0],h[1]]),s),Q=cuts(v0,v1,holes.flatMap(h=>[h[2],h[3]]),s),P=[],T=[],I=[],n=U.length;
  for(const v of Q)for(const u of U){P.push(...f(u,v));T.push(u,v);}
  for(let j=0;j<Q.length-1;j++)for(let i=0;i<n-1;i++){const cu=(U[i]+U[i+1])/2,cv=(Q[j]+Q[j+1])/2;if(holes.some(h=>cu>h[0]&&cu<h[1]&&cv>h[2]&&cv<h[3]))continue;const a=j*n+i;I.push(a,a+1,a+n+1,a,a+n+1,a+n);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));g.setIndex(I);g.computeVertexNormals();return g;}
/* turn a sheet so that it faces d (the light is baked on that side) */
const face=(g,d)=>{const n=g.attributes.normal,I=g.index.array;let k=0;for(let i=0;i<I.length&&!k;i++)k=n.getX(I[i])*d[0]+n.getY(I[i])*d[1]+n.getZ(I[i])*d[2];if(k<0){for(let i=0;i<I.length;i+=3){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t;}for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));}return g;};
/* a wall with thickness: along x (at z) or along z (at x), both faces, ends, top and the reveals of its openings */
function wallG(ax,at,t,u0,u1,v0,v1,holes=[]){const X=ax==='x',f=d=>X?(u,v)=>[u,v,at+d]:(u,v)=>[at+d,v,u],e=(p,q)=>X?[p[0],p[1],at+q]:[at+q,p[1],p[0]],D=(u,v,w)=>X?[u,v,w]:[w,v,u],G=[face(sheet(u0,u1,v0,v1,holes,f(0)),D(0,0,-1)),face(sheet(u0,u1,v0,v1,holes,f(t)),D(0,0,1))];
  const edge=(p,q,u,v)=>G.push(face(sheet(0,1,0,1,[],(a,b)=>e([p[0]+(q[0]-p[0])*a,p[1]+(q[1]-p[1])*a],t*b),1/Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.25))),D(u,v,0)));
  edge([u0,v0],[u0,v1],-1,0);edge([u1,v0],[u1,v1],1,0);edge([u0,v1],[u1,v1],0,1);for(const h of holes){edge([h[0],h[2]],[h[0],h[3]],1,0);edge([h[1],h[2]],[h[1],h[3]],-1,0);edge([h[0],h[3]],[h[1],h[3]],0,-1);if(h[2]>v0+.01)edge([h[0],h[2]],[h[1],h[2]],0,1);}
  return G;}
const boxG=(x0,x1,y0,y1,z0,z1,s=.25)=>[face(sheet(z0,z1,y0,y1,[],(u,v)=>[x0,v,u],s),[-1,0,0]),face(sheet(z0,z1,y0,y1,[],(u,v)=>[x1,v,u],s),[1,0,0]),face(sheet(x0,x1,y0,y1,[],(u,v)=>[u,v,z0],s),[0,0,-1]),face(sheet(x0,x1,y0,y1,[],(u,v)=>[u,v,z1],s),[0,0,1]),face(sheet(x0,x1,z0,z1,[],(u,v)=>[u,y1,v],s),[0,1,0]),face(sheet(x0,x1,z0,z1,[],(u,v)=>[u,y0,v],s),[0,-1,0])];
const WALLC=0xe3ded3, WIN1=[[1.55,4.56],[4.82,8.15]];
lit('west',[face(sheet(0,ZS,0,H,[],(u,v)=>[0,v,u]),[1,0,0]),...boxG(0,.1,0,5.3,8.17,9.15),...boxG(0,.1,0,5.3,0,1.2),...boxG(0,.035,2.45,3.05,1.2,8.17)],WALLC,'W');
lit('south',wallG('x',ZS,.1,0,4.805,0,H,[[SHU.x0,SHU.x1,0,SHU.h]]),WALLC,'S');
lit('east',[face(sheet(0,ZB,0,H,[],(u,v)=>[W,v,u]),[-1,0,0])],WALLC,'E');
const GWIN=[[5.15,6.75,.95,2.35],[7.0,8.6,.95,2.35]], UWIN=[[5.2,6.85,3.95,5.1],[7.05,8.7,3.95,5.1]];
lit('north',[face(sheet(0,W,0,H,[[.12,UX-.05,0,5],...GWIN,...UWIN],(u,v)=>[u,v,0]),[0,0,1])],WALLC,'N');
lit('partx',wallG('z',4.705,.1,ZS,ZB,0,MU,[[12.487,13.487,0,2.12]]),WALLC,'B');
lit('toilet',[...wallG('x',14.602,.1,4.805,6.417,0,MU),...wallG('z',6.317,.1,14.702,ZB,0,MU,[[15.0,15.9,0,2.1]])],WALLC,'B');
lit('back',[face(sheet(4.7,W,0,MU,[],(u,v)=>[u,v,ZB]),[0,0,-1]),face(sheet(UX,W,F1,H,[],(u,v)=>[u,v,ZB]),[0,0,-1])],WALLC,'B');
lit('stairw',wallG('z',ST.x-.05,.1,ST.zw,ST.z1,0,MU),WALLC,'X');
lit('meet',[...wallG('z',MR.x,.1,MR.z0,MR.z1,0,MU,[[1.0,1.95,0,2.1],[2.6,MR.z1-.1,1.03,2.37]]),...wallG('x',MR.z1-.1,.1,MR.x+.1,W,0,MU,[[MR.x+.1,6.77,1.03,2.37],[7.4,8.35,0,2.17]]),...wallG('x',MR.z0,.1,MR.x+.1,W,0,MU)],WALLC,'X');
lit('ceil',[face(sheet(0,W,0,ZB,[],(u,v)=>[u,H,v],.3),[0,-1,0]),...[1.3,4.4,7.55,10.7].flatMap(z=>boxG(0,W,5.55,H,z-.15,z+.15,.3)),...boxG(0,W,5.0,H,.0,.3,.3)],0xe6e2d8,'R');
/* upper floor: slab with its edge beam, the office wall with two windows, the end wall */
lit('slab',[face(sheet(UX,W,0,ZB,[[ST.x-.05,W,ST.z0,ST.z1]],(u,v)=>[u,MU,v]),[0,-1,0]),...boxG(UX,UX+.24,MU,MT,0,ZS)],0xdedad0,'U');
lit('upper',[...wallG('z',UX,.2,0,8.56,MT,H,WIN1.map(w=>[w[0],w[1],4.085,4.97])),...wallG('x',8.46,.1,UX+.2,W,F1,H,[[5.3,6.3,F1,5.2]])],WALLC,'U');
lit('upw',wallG('z',UX,.2,ZS,ZB,F1,H),WALLC,'U');
lit('upf',[face(sheet(UX+.2,W,0,ZB,[[ST.x-.05,W,ST.z0,ST.z1]],(u,v)=>[u,F1,v],.35),[0,1,0])],0xc8b59c,'U');
lit('stairs',[face(sheet(0,1,0,1,[],(a,b)=>[ST.x+(W-ST.x)*a,2.56-(4.75*b)*.57,ST.z0+4.75*b],.12),[0,-1,-.3])],0xe3e2dc,'T');

/* floor: the baked picture, plus soft shadows of the things on it */
const FL={x0:-.05,x1:W+.05,z0:-.07,z1:17.73};
{const g=new THREE.PlaneGeometry(FL.x1-FL.x0,FL.z1-FL.z0).rotateX(-Math.PI/2);let m;
 if(L&&!CAP){const t=new THREE.TextureLoader().load(L.floor,()=>{});t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANI;m=new THREE.MeshStandardMaterial({color:0,emissive:0xffffff,emissiveMap:t,emissiveIntensity:L.meta.floor.k*L.gain,roughness:.42,envMapIntensity:.35});}
 else m=std(0xa8a49b,.7);
 if(!CAP){const f=new THREE.Mesh(g,m);f.position.set((FL.x0+FL.x1)/2,0,(FL.z0+FL.z1)/2);scene.add(f);}
 const sh=new THREE.Mesh(g.clone(),new THREE.ShadowMaterial({opacity:.2}));sh.position.set((FL.x0+FL.x1)/2,.003,(FL.z0+FL.z1)/2);sh.receiveShadow=true;sh.userData.nobake=true;scene.add(sh);
 const out=new THREE.Mesh(new THREE.PlaneGeometry(90,90).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xcfd1cc}));out.position.set(4,-.03,8);scene.add(out);}

/* window wall: dark aluminium frames, glass, and the view */
{const P=new Parts(),G=[],f=(x0,x1,y0,y1,t=.07)=>P.box('frame',x1-x0,y1-y0,t,(x0+x1)/2,(y0+y1)/2,-.03),pane=(x0,x1,y0,y1)=>G.push(new THREE.PlaneGeometry(x1-x0,y1-y0).translate((x0+x1)/2,(y0+y1)/2,-.04));
 const X=[.12,.5,1.78,3.1,4.36,UX-.05],Y=[0,1.27,2.5,4.06,5];for(const x of X)f(x-.03,x+.03,0,5);for(const y of Y)f(.09,UX-.02,Math.max(0,y-.03),y+(y?.03:.08));pane(.12,UX-.05,0,5);
 for(const [a,b] of [[1.84,3.04]]){f(a,b,1.3,1.36,.1);f(a,b,2.41,2.47,.1);f(a,a+.06,1.3,2.47,.1);f(b-.06,b,1.3,2.47,.1);}
 for(const w of [...GWIN,...UWIN]){f(w[0],w[1],w[2],w[2]+.05);f(w[0],w[1],w[3]-.05,w[3]);for(const x of [w[0],(w[0]+w[1])/2-.03,w[1]-.06])f(x,x+.06,w[2],w[3]);pane(...w);}
 side(P.done(new THREE.Group(),{cast:false}),'N');side(new THREE.Mesh(mergeGeometries(G),M.glass),'N');
 const o=new THREE.Mesh(new THREE.PlaneGeometry(66,33),new THREE.MeshBasicMaterial({map:outT,toneMapped:false,color:0xf4f6f8}));o.position.set(5,6.2,-26);side(o,'V');
 if(CAP){const e=(x0,x1,y0,y1)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,y1-y0),new THREE.MeshBasicMaterial({color:0xffffff}));m.position.set((x0+x1)/2,(y0+y1)/2,-.12);m.userData.emit='sky';scene.add(m);};e(.12,UX-.05,0,5);for(const w of [...GWIN,...UWIN])e(...w);}}
/* glass of the meeting room and the upper office */
{const G=[],P=new Parts(),gz=(x,z0,z1,y0,y1)=>G.push(new THREE.PlaneGeometry(z1-z0,y1-y0).rotateY(Math.PI/2).translate(x,(y0+y1)/2,(z0+z1)/2)),gx=(z,x0,x1,y0,y1)=>G.push(new THREE.PlaneGeometry(x1-x0,y1-y0).translate((x0+x1)/2,(y0+y1)/2,z));
 gz(MR.x+.05,2.6,MR.z1-.02,1.03,2.37);gx(MR.z1-.05,MR.x+.05,6.77,1.03,2.37);gx(MR.z1-.05,7.4,8.35,0,2.17);gz(MR.x+.05,1.0,1.95,0,2.1);
 for(const [x0,x1] of [[7.4,8.35]]){P.box('frame',.06,2.17,.06,x0+.03,1.085,MR.z1-.05).box('frame',.06,2.17,.06,x1-.03,1.085,MR.z1-.05).box('frame',x1-x0,.06,.06,(x0+x1)/2,2.14,MR.z1-.05).cyl('steel',.012,.14,x0+.1,1.05,MR.z1+.02,'x');}
 for(const z of [1.03,1.92])P.box('frame',.06,2.1,.06,MR.x+.05,1.05,z);P.box('frame',.06,.06,.95,MR.x+.05,2.07,1.475);
 side(P.done(new THREE.Group()),'X');side(new THREE.Mesh(mergeGeometries(G),M.glass),'X');
 const U=[];for(const w of WIN1)U.push(new THREE.PlaneGeometry(w[1]-w[0],.885).rotateY(Math.PI/2).translate(UX+.1,4.5275,(w[0]+w[1])/2));side(new THREE.Mesh(mergeGeometries(U),M.glass),'U');}
/* roller shutter, its box, guides and motor */
const shutter=new THREE.Group();{const g=new THREE.PlaneGeometry(SHU.x1-SHU.x0,SHU.h,1,1).translate(0,-SHU.h/2,0);const m=new THREE.Mesh(g,M.shut);m.material.side=THREE.DoubleSide;shutter.add(m);const b=new Parts();b.box('galv',SHU.x1-SHU.x0,.09,.05,0,-SHU.h+.045,0);b.done(shutter);shutter.position.set((SHU.x0+SHU.x1)/2,SHU.h,ZS-.05);side(shutter,'S');
 const P=new Parts();P.box('galv',SHU.x1-SHU.x0+.3,.54,.34,(SHU.x0+SHU.x1)/2,SHU.h+.29,ZS-.18).box('galv',.5,.42,.36,.42,SHU.h+.34,ZS-.52);for(const x of [SHU.x0,SHU.x1])P.box('galv',.1,SHU.h,.09,x,SHU.h/2,ZS-.05);side(P.done(new THREE.Group()),'S');}
/* exit door with its sign, toilet door, pipes, television, lamps */
{const P=new Parts();P.box('black',.05,2.1,.98,4.755,1.05,12.987).cyl('steel',.012,.13,4.83,1.02,12.62,'z').box('dark',.05,.05,.3,4.83,2.03,13.1).box('dark',.05,2.08,.88,6.367,1.04,15.45);side(P.done(new THREE.Group()),'B');
 const s=new THREE.Mesh(new THREE.PlaneGeometry(.5,.18).rotateY(Math.PI/2),new THREE.MeshBasicMaterial({map:ctex(256,92,(g,w,h)=>{g.fillStyle='#12a04a';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='800 58px Montserrat,sans-serif';g.textAlign='center';g.fillText('KELUAR',w/2,67,w-20);})}));s.position.set(4.83,2.33,12.99);side(s,'B');
 const T=new Parts();T.box('tv',.06,.72,1.24,.09,2.0,9.86).box('dark',.05,.3,.4,.04,2.0,9.86);const y=2.52;for(const o of [0,.05])T.cyl('pipe',.012,3.4,.03,y+o,10.08,'z',8);T.cyl('pipe',.012,1.5,.115,y+.02,7.5,'z',8).cyl('pipe',.012,2.0,.05,1.5,6.77,'y',8).box('white',.03,.09,.16,.03,.42,6.77).box('white',.03,.09,.16,.03,.37,9.75);side(T.done(new THREE.Group(),{cast:false}),'W');
 const E=new Parts();E.cyl('pipe',.02,ZS-.4,UX-.03,MU+.26,ZS/2-.1,'z',8).box('white',.02,.09,.16,W-.02,.3,5.4);side(E.done(new THREE.Group(),{cast:false}),'U');
 const Q=new Parts(),lamp=[],tube=[],tubeU=[];
 for(const x of [1.28,3.66])for(const z of [1.35,5.1,8.05,11.0]){Q.cyl('dark',.006,.7,x,5.7,z,'y',6).cyl('dark',.17,.07,x,5.36,z,'y',20,.08);lamp.push(new THREE.CircleGeometry(.15,20).rotateX(Math.PI/2).translate(x,5.322,z));}
 side(Q.done(new THREE.Group(),{cast:false}),'R');
 const R=new Parts();for(const x of [5.65,7.62])for(const z of [6.1,8.35])R.box('white',.09,.05,1.25,x,MU-.03,z),tube.push(new THREE.PlaneGeometry(.07,1.2).rotateX(Math.PI/2).translate(x,MU-.057,z));R.box('white',.09,.05,1.25,5.5,MU-.03,10.45);tube.push(new THREE.PlaneGeometry(.07,1.2).rotateX(Math.PI/2).translate(5.5,MU-.057,10.45));
 for(const [z,x] of [[9.4,6.27],[11.6,6.33],[14.2,7]]){R.box('black',.03,.02,1,x,MU-.012,z);for(const d of [-.2,.35])R.cyl('black',.035,.13,x+.03,MU-.13,z+d,'y',12);}
 side(R.done(new THREE.Group(),{cast:false}),'U');
 const em=(g,c,e,t)=>{const m=new THREE.Mesh(mergeGeometries(g),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(CAP?1:1.4)}));m.userData.emit=e;return side(m,t);};
 em(lamp,0xfff6e6,'lamp','R');em(tube,0xfffaf0,'tube','U');for(const x of [6.2,8])for(const z of [2.2,5.6,10.2,13.6])tubeU.push(new THREE.PlaneGeometry(.08,1.2).rotateX(Math.PI/2).translate(x,5.4,z));em(tubeU,0xffe2bd,'warm','U');}
/* stairs, railing */
{const P=new Parts(),n=17,rise=F1/n,run=(ST.z1-ST.z0-.1)/n;for(let i=0;i<n;i++){const z=ST.z1-.05-run*(i+.5);P.box('step',W-ST.x-.06,rise,run+.02,(ST.x+W)/2+.02,rise*(i+.5),z);}
 for(let i=0;i<n;i+=1)P.box('black',.02,.95,.02,ST.x+.08,rise*(i+1)+.45,ST.z1-.05-run*(i+.5));P.bar('black',[ST.x+.08,rise+.95,ST.z1-.2],[ST.x+.08,F1+.95,ST.z0+.1],.04);side(P.done(new THREE.Group()),'T');
 const O=new Parts();for(let i=0;i<=n;i++)O.box('dgrey',W-ST.x,.006,.014,(ST.x+W)/2,.006,ST.z1-.05-run*i);O.box('dgrey',.02,.006,ST.z1-ST.z0,ST.x,.006,(ST.z0+ST.z1)/2);side(O.done(new THREE.Group(),{cast:false}),'t');
 const Q=new Parts(),x=UX+.09;for(let z=8.62;z<=ZS-.02;z+=.115)Q.box('black',.016,.74,.016,x,MT+.37,z);for(const z of [8.62,9.68,10.72,ZS-.04])Q.box('black',.045,.78,.045,x,MT+.39,z);Q.box('black',.05,.04,ZS-8.6,x,MT+.74,(ZS+8.6)/2);side(Q.done(new THREE.Group()),'U');}
/* big slow ceiling fan */
const fan=new THREE.Group();{const P=new Parts();P.cyl('steel',.17,.13,0,0,0,'y',28).cyl('dark',.13,.02,0,-.075,0,'y',28);for(let i=0;i<6;i++){const a=i*Math.PI/3,c=Math.cos(a),s=Math.sin(a);P.put('blade',cbox(1.6,.022,.15,'blade'),c*.98,0,-s*.98,.16,a,0);P.put('orange',cbox(.13,.026,.15,'orange'),c*1.84,0,-s*1.84,.16,a,0);}P.done(fan);fan.position.set(2.42,4.35,8.28);side(fan,'R');
 const Q=new Parts();Q.cyl('pipe',.03,1.65,2.42,5.25,8.28);side(Q.done(new THREE.Group(),{cast:false}),'R');fan.traverse(o=>o.userData.nobake=true);}
/* meeting room furniture (fixed) and plan lines that stay when a wall is taken away */
const PLAN=new Parts();{const l=(x0,z0,x1,z1)=>PLAN.box('dgrey',x1-x0,.03,z1-z0,(x0+x1)/2,.016,(z0+z1)/2);
 l(-.12,-.12,-.012,ZB+.1);l(W+.012,-.12,W+.12,ZB+.1);l(-.12,-.12,W+.12,-.02);l(4.7,ZB,W+.1,ZB+.1);l(0,ZS,SHU.x0,ZS+.1);l(SHU.x1,ZS,4.8,ZS+.1);l(4.705,ZS,4.805,12.487);l(4.705,13.487,4.805,ZB);const g=new THREE.Group();g.userData.nobake=true;scene.add(g);PLAN.done(g,{cast:false});}
