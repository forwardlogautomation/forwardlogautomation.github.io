/* ---------- items on the floor ---------- */
const deg=r=>r*Math.PI/180, norm=a=>((a%360)+540)%360-180, dl=new THREE.Group(); scene.add(dl);
let ITEMS=[], sel=null, uid=0, name='today', hist=[], hpos=-1;
const kd=i=>i.k==='box'?{...KIND.box,n:i.p.n,w:i.p.w,d:i.p.d,h:i.p.h,top:i.p.h}:KIND[i.k], nm=i=>{const n=kd(i).n,s=ITEMS.filter(o=>kd(o).n===n);return s.length>1?n+' '+(s.indexOf(i)+1):n;};
/* footprint pieces in the room: centre, half sizes, angle, from/to height */
function rects(i,x=i.x,z=i.z,r=i.r){const k=kd(i),a=deg(r),c=Math.cos(a),s=Math.sin(a);return [[0,0,k.w,k.d,k.h],...(k.r||[])].map(([u,v,w,d,h])=>({x:x+u*c+v*s,z:z-u*s+v*c,w:w/2,d:d/2,c,s,y0:i.y,y1:i.y+h}));}
const WALLS=[[-.5,0,0,ZB,'TV wall'],[W,W+.5,0,ZB,'right wall'],[0,W,-.5,0,'window'],[0,W,ZB,ZB+.5,'back wall'],[0,SHU.x0,ZS,ZS+.1,'shutter wall'],[SHU.x1,4.805,ZS,ZS+.1,'shutter wall'],[SHU.x0,SHU.x1,ZS-.06,ZS+.1,'shutter'],[4.705,4.805,ZS,12.487,'door wall'],[4.705,4.805,12.487,13.487,'exit door'],[4.705,4.805,13.487,ZB,'door wall'],[4.805,6.417,14.602,ZB,'toilet'],
  [MR.x,MR.x+.1,MR.z0,1.0,'meeting room'],[MR.x,MR.x+.1,1.95,MR.z1,'meeting room'],[MR.x,7.4,MR.z1-.1,MR.z1,'meeting room'],[8.35,W,MR.z1-.1,MR.z1,'meeting room'],[MR.x,W,MR.z0,MR.z0+.1,'meeting room'],[ST.x-.05,ST.x+.05,ST.zw,ST.z1,'stair wall'],[0,.1,8.17,9.15,'pillar'],[0,.1,0,1.2,'pillar']].map(([a,b,c,d,n])=>({x:(a+b)/2,z:(c+d)/2,w:(b-a)/2,d:(d-c)/2,c:1,s:0,y0:0,y1:9,n}));
const wallsNow=()=>$('#tOpen').checked?WALLS.filter(w=>w.n!=='shutter'):WALLS;
const cor=r=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[r.x+u*r.w*r.c+v*r.d*r.s,r.z-u*r.w*r.s+v*r.d*r.c]);
/* how deep two footprints overlap (0 = apart) */
function over(a,b){const A=cor(a),B=cor(b);let m=1e9;for(const r of [a,b])for(const [ux,uz] of [[r.c,-r.s],[r.s,r.c]]){const f=P=>P.map(p=>p[0]*ux+p[1]*uz),p=f(A),q=f(B),o=Math.min(Math.max(...p),Math.max(...q))-Math.max(Math.min(...p),Math.min(...q));if(o<=0)return 0;m=Math.min(m,o);}return m;}
function segD(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);}
function apart(a,b){if(over(a,b)>0)return 0;const A=cor(a),B=cor(b);let m=1e9;for(let i=0;i<4;i++)for(let j=0;j<4;j++)m=Math.min(m,segD(A[i],B[j],B[(j+1)%4]),segD(B[i],A[j],A[(j+1)%4]));return m;}
const kids=i=>{const o=[];const go=a=>{for(const b of ITEMS)if(b.on===a.id&&!o.includes(b)){o.push(b);go(b);}};go(i);return o;};
function place(i){i.g.position.set(i.x,i.y,i.z);i.g.rotation.y=deg(i.r);}
const blobT=ctex(128,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.filter='blur(9px)';g.fillStyle='rgba(0,0,0,1)';g.fillRect(22,22,w-44,h-44);});
function make([id,k,x,z,r=0,on=null,p=null]){const i={id,k,x,z,r,on,p,y:0,g:new THREE.Group()};KIND[k].b(i.g,i);const K=kd(i);
  if(!K.flat)for(const [u,v,w,d] of [[0,0,K.w,K.d]]){const b=new THREE.Mesh(new THREE.PlaneGeometry(w*1.52,d*1.52).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:blobT,transparent:true,opacity:k==='tsort'?.34:k==='chair'||k==='sorter'?.4:.62,depthWrite:false}));b.position.set(u,.006,v);b.renderOrder=-1;i.g.add(b);i.blob=b;}
  i.hit=[];for(const [u,v,w,d,h] of [[0,0,K.w,K.d,K.h],...(K.r||[])]){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({visible:false}));m.position.set(u,h/2,v);m.userData.item=i;i.g.add(m);i.hit.push(m);}
  const el=document.createElement('div');el.className='lab';i.lab=new CSS2DObject(el);i.lab.position.set(0,(K.top||K.h)+.18,0);i.g.add(i.lab);i.g.traverse(o=>o.userData.nobake=true);dl.add(i.g);ITEMS.push(i);const n=+String(id).replace(/\D/g,'');if(String(id)[0]==='n'&&n>uid)uid=n;return i;}
function drop(i){dl.remove(i.g);i.g.traverse(o=>{if(o.isCSS2DObject)o.element.remove();if(o.isMesh)o.geometry.dispose?.();});ITEMS=ITEMS.filter(o=>o!==i);}
/* heights from what an item stands on */
function settle(){for(const i of ITEMS){let y=0,o=i,n=0;while(o.on&&n++<12){o=ITEMS.find(q=>q.id===o.on);if(!o){break;}y+=kd(o).h;}i.y=y;if(i.blob)i.blob.visible=true;place(i);}}
/* dropped on top of something that can carry it? */
function rest(i){const K=kd(i),ks=kids(i);i.on=null;if(!K.up)return;let best=null,by=-1;for(const b of ITEMS){if(b===i||ks.includes(b)||!kd(b).st)continue;const r=rects(b)[0],dx=i.x-r.x,dz=i.z-r.z,u=dx*r.c-dz*r.s,v=dx*r.s+dz*r.c;if(Math.abs(u)<r.w*.95&&Math.abs(v)<r.d*.95){const t=b.y+kd(b).h;if(t>by){by=t;best=b;}}}
  if(best&&by<1.7)i.on=best.id;}

/* ---------- save, undo ---------- */
const pack=()=>ITEMS.map(i=>[i.id,i.k,+i.x.toFixed(3),+i.z.toFixed(3),+norm(i.r).toFixed(1),i.on,i.p]);
function load(list,keep){const s=keep&&sel?sel.id:null;const old=new Map(ITEMS.map(i=>[i.id,i])),nw=new Map(list.map(a=>[a[0],a]));for(const i of [...ITEMS])if(!nw.has(i.id)||nw.get(i.id)[1]!==i.k||JSON.stringify(nw.get(i.id)[6]||null)!==JSON.stringify(i.p||null)){drop(i);old.delete(i.id);}
  const out=[];for(const a of list){let i=old.get(a[0]);if(!i){if(!KIND[a[1]])continue;i=make(a);}Object.assign(i,{x:a[2],z:a[3],r:a[4]||0,on:a[5]||null});out.push(i);}ITEMS=out;settle();pick1(s?ITEMS.find(i=>i.id===s):null);}
const KEY='s3d_showroom', store={get(k){try{return JSON.parse(localStorage.getItem(KEY+k));}catch(e){return null;}},set(k,v){try{localStorage.setItem(KEY+k,JSON.stringify(v));}catch(e){}}};
function commit(n){hist.length=hpos+1;hist.push(JSON.stringify({l:pack(),n:n??''}));if(hist.length>80)hist.shift();hpos=hist.length-1;name=n??'';after();}
function step(d){const s=hist[hpos+d];if(!s)return;hpos+=d;const o=JSON.parse(s);name=o.n;load(o.l,1);after();}
function after(){$('#undo').disabled=hpos<1;$('#redo').disabled=hpos>=hist.length-1;store.set('_now',{l:pack(),n:name});dock();refresh();}
const optList=k=>TODAY.map(a=>OPT[k][a[0]]?[a[0],a[1],...OPT[k][a[0]],...a.slice(5)]:a);

/* ---------- T-sort and 3D sorter side by side: joined when the loading end touches the deck ---------- */
let LINK=null, linkWhy='';
function dockAt(t,s){const a=deg(s.r),lx=s.x-Math.sin(a)*1.2675,lz=s.z-Math.cos(a)*1.2675,b=deg(t.r),dx=lx-t.x,dz=lz-t.z,u=dx*Math.cos(b)-dz*Math.sin(b),v=dx*Math.sin(b)+dz*Math.cos(b),ang=norm(s.r-t.r);
  const o=[];if(Math.abs(norm(ang+90))<12)o.push({e:'W',gap:-.825-u,at:v,lo:-1.95,hi:1.1,L:-.55});if(Math.abs(norm(ang-90))<12)o.push({e:'E',gap:u-.825,at:v,lo:-.8,hi:1.1,L:.55});if(Math.abs(norm(ang-180))<12)o.push({e:'N',gap:-2.2-v,at:u,lo:-.6,hi:.1,L:-.55});return o[0]||null;}
function dock(){const t=ITEMS.find(i=>i.k==='tsort'),s=ITEMS.find(i=>i.k==='sorter');LINK=null;linkWhy='';if(!t||!s)return;const d=dockAt(t,s);if(d&&d.gap>-.05&&d.gap<.13&&d.at>=d.lo-.02&&d.at<=d.hi+.02)LINK={t,s,...d};
  const g=Math.min(...rects(t).flatMap(a=>rects(s).map(b=>apart(a,b))));linkWhy=LINK?'T-sort and 3D sorter are joined: robots can load the scoop.':`3D sorter stands ${mm(g)} mm from the T-sort, so it is loaded by hand.`;}
/* the nearest joining place on the free sides of the deck */
function dockPose(t,s){const b=deg(t.r),best=[];for(const c of [{e:'W',u:-.825-1.2675,v:-.264,r:-90},{e:'E',u:.825+1.2675,v:.1,r:90},{e:'N',u:-.3,v:-2.2-1.2675,r:180}]){const x=t.x+c.u*Math.cos(b)+c.v*Math.sin(b),z=t.z-c.u*Math.sin(b)+c.v*Math.cos(b),r=norm(t.r+c.r);const bad=clashOf(s,x,z,r).length;best.push([bad*100+Math.hypot(x-s.x,z-s.z),x,z,r]);}return best.sort((p,q)=>p[0]-q[0])[0];}

/* ---------- checks ---------- */
const stairH=z=>2.56-(z-ST.z0)*.57;
function clashOf(i,x=i.x,z=i.z,r=i.r){const R=rects(i,x,z,r),o=[],ks=kids(i);if(kd(i).flat)return o;
  for(const a of R){for(const w of wallsNow())if(over(a,w)>.02&&!(w.n==='pillar'&&over(a,w)<.06)&&!o.includes(w.n))o.push(w.n);
    for(const [px,pz] of cor(a)){if(px>UX+.02&&a.y1>MU&&pz<ZS&&!o.includes('upper floor'))o.push('upper floor');}
    if(a.x+a.w>ST.x+.05){const q=cor(a).filter(p=>p[0]>ST.x+.05&&p[1]>ST.z0);if(q.length&&a.y1>stairH(Math.min(ST.z1,Math.max(...q.map(p=>p[1]))))+.02&&!o.includes('stairs'))o.push('stairs');}
    for(const b of ITEMS){if(b===i||ks.includes(b)||kd(b).flat||b.on===i.id||i.on===b.id)continue;for(const q of rects(b))if(a.y0<q.y1-.02&&a.y1>q.y0+.02&&over(a,q)>(LINK&&(i.k==='tsort'&&b.k==='sorter'||i.k==='sorter'&&b.k==='tsort')?.07:.02)&&!o.includes(b))o.push(b);}}
  return o;}
const DOORS=[[4.805,5.75,12.5,13.47,'exit door'],[7.4,8.35,4.887,5.65,'meeting room door'],[4.0,4.875,1.0,1.95,'meeting room side door']].map(([a,b,c,d,n])=>({x:(a+b)/2,z:(c+d)/2,w:(b-a)/2,d:(d-c)/2,c:1,s:0,n}));
function checks(){const out=[],seen=new Set();for(const i of ITEMS){i.bad=false;}
  for(const i of ITEMS){if(i.on)continue;const cl=clashOf(i),clashes=new Set(cl);for(const c of cl){const o=typeof c==='string'?c:nm(c),k=[nm(i),o].sort().join('|');i.bad=true;if(typeof c!=='string'){c.bad=true;let q=c;while(q.on)q=ITEMS.find(o=>o.id===q.on)||{};if(q!==c&&clashes.has(q))continue;}if(seen.has(k))continue;seen.add(k);out.push(['bad',c==='upper floor'?`${nm(i)} is too tall for the space under the upper floor (${mm(MU)} mm)`:c==='stairs'?`${nm(i)} does not fit under the stairs here`:`${nm(i)} overlaps the ${typeof c==='string'?c:o}`]);}
    if(!kd(i).flat)for(const d of DOORS)if(rects(i).some(r=>over(r,d)>.03))out.push(['bad',`${nm(i)} blocks the ${d.n}`]);}
  const lim=+$('#walk').value/1000,G=[];const main=ITEMS.filter(i=>kd(i).main);
  for(const i of main){const R=rects(i);const near=new Map();for(const w of wallsNow()){const d=Math.min(...R.map(r=>apart(r,w)));if(!near.has(w.n)||near.get(w.n)>d)near.set(w.n,d);}for(const [n,d] of near)if(d>.005&&d<lim)G.push([d,`${nm(i)} to the ${n}`]);
    for(const b of main)if(ITEMS.indexOf(b)>ITEMS.indexOf(i)&&!(LINK&&(b===LINK.s||b===LINK.t)&&(i===LINK.s||i===LINK.t))){const d=Math.min(...R.flatMap(r=>rects(b).map(q=>apart(r,q))));if(d>.005&&d<lim)G.push([d,`${nm(i)} to the ${nm(b)}`]);}}
  G.sort((a,b)=>a[0]-b[0]).forEach(([d,t])=>out.push(['warn',`${t}: ${mm(d)} mm, less than the walkway`]));return out;}

/* ---------- tape measure: from each side of the chosen item to the first thing in the way ---------- */
const gapG=new THREE.Group(); scene.add(gapG); const gapM=new THREE.MeshBasicMaterial({color:0x1d47d8,depthTest:false,transparent:true}), gapR=new THREE.MeshBasicMaterial({color:0xd2351f,depthTest:false,transparent:true});
function rayTo(px,pz,dx,dz,r){const ox=px-r.x,oz=pz-r.z,u=ox*r.c-oz*r.s,v=ox*r.s+oz*r.c,a=dx*r.c-dz*r.s,b=dx*r.s+dz*r.c;let t0=-1e9,t1=1e9;for(const [p,q,h] of [[u,a,r.w],[v,b,r.d]]){if(Math.abs(q)<1e-9){if(Math.abs(p)>h)return null;}else{let m=(-h-p)/q,n=(h-p)/q;if(m>n)[m,n]=[n,m];t0=Math.max(t0,m);t1=Math.min(t1,n);}}return t1>=t0&&t1>1e-4?Math.max(0,t0):null;}
function gaps(i){const K=kd(i),R=[[0,0,K.w,K.d],...(K.r||[])],x0=Math.min(...R.map(r=>r[0]-r[2]/2)),x1=Math.max(...R.map(r=>r[0]+r[2]/2)),z0=Math.min(...R.map(r=>r[1]-r[3]/2)),z1=Math.max(...R.map(r=>r[1]+r[3]/2)),a=deg(i.r),c=Math.cos(a),s=Math.sin(a),w=(u,v)=>[i.x+u*c+v*s,i.z-u*s+v*c],ks=kids(i);
  const obs=[...wallsNow().map(r=>[r,r.n]),...ITEMS.filter(b=>b!==i&&!ks.includes(b)&&!b.on&&!kd(b).flat).flatMap(b=>rects(b).map(r=>[r,nm(b)]))];
  return [[[x0,z0],[x0,z1],[-1,0]],[[x1,z0],[x1,z1],[1,0]],[[x0,z0],[x1,z0],[0,-1]],[[x0,z1],[x1,z1],[0,1]]].map(([p,q,d])=>{const D=[d[0]*c+d[1]*s,-d[0]*s+d[1]*c];let best=null;for(let k=0;k<=16;k++){const t=.02+.96*k/16,P=w(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t);for(const [r,n] of obs){const h=rayTo(P[0],P[1],D[0],D[1],r);if(h===null)continue;const sc=h+Math.abs(t-.5)*.004;if(!best||sc<best.sc)best={sc,d:h,P,Q:[P[0]+D[0]*h,P[1]+D[1]*h],n,D};}}return best;}).filter(Boolean);}
function drawGaps(){for(const o of [...gapG.children]){if(o.isCSS2DObject)o.element.remove();gapG.remove(o);}if(!sel)return [];const lim=+$('#walk').value/1000,L0=gaps(sel);
  for(const g of L0){if(g.d<.01)continue;const b=kd(sel).main&&g.d<lim,m=b?gapR:gapM,l=new THREE.Mesh(new THREE.BoxGeometry(g.d,.012,.022),m);l.position.set((g.P[0]+g.Q[0])/2,.03,(g.P[1]+g.Q[1])/2);l.rotation.y=-Math.atan2(g.D[1],g.D[0]);l.renderOrder=5;gapG.add(l);
    for(const p of [g.P,g.Q]){const e=new THREE.Mesh(new THREE.BoxGeometry(.02,.012,.16),m);e.position.set(p[0],.03,p[1]);e.rotation.y=l.rotation.y;e.renderOrder=5;gapG.add(e);}
    const el=document.createElement('div');el.className='gap'+(b?' warn':'');el.textContent=mm(g.d);const t=new CSS2DObject(el);t.position.set(l.position.x,.06,l.position.z);gapG.add(t);}
  return L0;}

/* ---------- mark around the chosen item, and its turning handle ---------- */
const markG=new THREE.Group(); scene.add(markG); const okM=new THREE.MeshBasicMaterial({color:0x2f9a55,transparent:true,opacity:.95}), badM=new THREE.MeshBasicMaterial({color:0xd2351f,transparent:true,opacity:.95}), okF=new THREE.MeshBasicMaterial({color:0x2f9a55,transparent:true,opacity:.16,depthWrite:false}), badF=new THREE.MeshBasicMaterial({color:0xd2351f,transparent:true,opacity:.22,depthWrite:false});
const handT=ctex(128,128,(g,w,h)=>{g.fillStyle='#2f9a55';g.beginPath();g.arc(64,64,62,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=11;g.lineCap='round';g.beginPath();g.arc(64,64,33,.6,5.4);g.stroke();g.fillStyle='#fff';g.beginPath();g.moveTo(98,20);g.lineTo(101,58);g.lineTo(68,42);g.fill();});
const hand=new THREE.Mesh(new THREE.PlaneGeometry(.46,.46).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:handT,transparent:true,depthTest:false,toneMapped:false}));hand.renderOrder=6;scene.add(hand);hand.visible=false;markG.userData.nobake=gapG.userData.nobake=hand.userData.nobake=true;
function mark(){for(const o of [...markG.children])markG.remove(o);hand.visible=!!sel;const L1=sel?[sel,...ITEMS.filter(i=>i.bad&&i!==sel)]:ITEMS.filter(i=>i.bad);
  for(const i of L1){for(const r of rects(i)){const m=i.bad?badM:okM,g=new THREE.Group();g.position.set(r.x,Math.max(.012,i.y+.004),r.z);g.rotation.y=deg(i.r);const p=.03;for(const s of [-1,1]){const a=new THREE.Mesh(new THREE.BoxGeometry(2*r.w+2*p,.014,.026),m);a.position.z=s*(r.d+p);const b=new THREE.Mesh(new THREE.BoxGeometry(.026,.014,2*r.d+2*p),m);b.position.x=s*(r.w+p);g.add(a,b);}const f=new THREE.Mesh(new THREE.PlaneGeometry(2*r.w,2*r.d).rotateX(-Math.PI/2),i.bad?badF:okF);f.position.y=.002;g.add(f);markG.add(g);}}
  if(sel){const K=kd(sel),a=deg(sel.r),v=(K.r?2.44:K.d/2)+.42;hand.position.set(sel.x+v*Math.sin(a),sel.y+.05,sel.z+v*Math.cos(a));hand.rotation.y=a;}}
function pick1(i){sel=i||null;if(sel&&innerWidth>760)$('#panel').classList.remove('min');refresh();}

/* ---------- moving with mouse or finger ---------- */
const ray=new THREE.Raycaster(), ndc=new THREE.Vector2(), floorP=new THREE.Plane(V(0,1,0),0), hitP=V(0,0,0);
function aim(e){const r=renderer.domElement.getBoundingClientRect(),o=camera.view&&camera.view.enabled?camera.view:null;ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);}
function under(e){aim(e);if(sel&&hand.visible){const h=ray.intersectObject(hand,false);if(h.length)return 'hand';}const h=ray.intersectObjects(ITEMS.flatMap(i=>i.hit),false);if(!h.length)return null;const o=h[0].object.userData.item;/* walls that are showing come first */const w=ray.intersectObjects(SHELL.filter(([m])=>m.visible&&m.isMesh&&!m.material.transparent&&m.userData.ao).map(a=>a[0]),false);return w.length&&w[0].distance<h[0].distance-.05?null:o;}
const atFloor=(e,y=0)=>{aim(e);floorP.constant=-y;return ray.ray.intersectPlane(floorP,hitP)?[hitP.x,hitP.z]:null;};
let drag=null;
function snap(i,x,z){if(!$('#tSnap').checked)return [x,z];
  if(i.k==='sorter'||i.k==='tsort'){const t=ITEMS.find(o=>o.k==='tsort'),s=ITEMS.find(o=>o.k==='sorter');if(t&&s){const o={x:i.x,z:i.z};i.x=x;i.z=z;const d=dockAt(t,s);i.x=o.x;i.z=o.z;if(d&&Math.abs(d.gap)<.22&&d.at>d.lo-.3&&d.at<d.hi+.3){const b=deg(t.r),n=d.e==='W'?[-1,0]:d.e==='E'?[1,0]:[0,-1],al=d.e==='N'?[1,0]:[0,1],k=i===s?-1:1,mv=clamp(d.at,d.lo,d.hi)-d.at,q=[n[0]*d.gap*k-al[0]*mv*k,n[1]*d.gap*k-al[1]*mv*k];return [x+q[0]*Math.cos(b)+q[1]*Math.sin(b),z-q[0]*Math.sin(b)+q[1]*Math.cos(b)];}}}
  const q=norm(i.r)/90;if(Math.abs(q-Math.round(q))>.012)return [x,z];const bb=(a,X,Z)=>{const R=rects(a,X,Z).flatMap(cor);return [Math.min(...R.map(p=>p[0])),Math.max(...R.map(p=>p[0])),Math.min(...R.map(p=>p[1])),Math.max(...R.map(p=>p[1]))];},me=bb(i,x,z),ks=kids(i);let bx=.07,bz=.07,ax=0,az=0;const T=.12;
  const others=[...wallsNow().map(w=>[w.x-w.w,w.x+w.w,w.z-w.d,w.z+w.d]),...ITEMS.filter(o=>o!==i&&!ks.includes(o)&&!o.on&&!kd(o).flat&&Math.abs(norm(o.r)/90-Math.round(norm(o.r)/90))<.02).map(o=>bb(o))];
  for(const o of others){const oz=me[2]<o[3]+T&&me[3]>o[2]-T,ox=me[0]<o[1]+T&&me[1]>o[0]-T;if(oz)for(const [m,t] of [[0,1],[1,0],[0,0],[1,1]]){const d=o[t]-me[m];if(Math.abs(d)<bx){bx=Math.abs(d);ax=d;}}if(ox)for(const [m,t] of [[2,3],[3,2],[2,2],[3,3]]){const d=o[t]-me[m];if(Math.abs(d)<bz){bz=Math.abs(d);az=d;}}}
  return [x+ax,z+az];}
function moveTo(i,x,z){x=clamp(x,-.3,W+.3);z=clamp(z,-.3,ZB+.4);const dx=x-i.x,dz=z-i.z;for(const k of kids(i)){k.x+=dx;k.z+=dz;place(k);}i.x=x;i.z=z;place(i);}
function turnTo(i,r){const d=deg(r-i.r),c=Math.cos(d),s=Math.sin(d);for(const k of kids(i)){const u=k.x-i.x,v=k.z-i.z;k.x=i.x+u*c+v*s;k.z=i.z-u*s+v*c;k.r=norm(k.r+r-i.r);place(k);}i.r=norm(r);place(i);}
stage.addEventListener('pointerdown',e=>{if(e.button||drag||e.isPrimary===false)return;fly=null;const o=under(e);if(!o){drag={free:1,x:e.clientX,y:e.clientY};return;}
  if(o==='hand'){drag={i:sel,turn:1,r0:sel.r,id:e.pointerId};}
  else{const touch=e.pointerType==='touch';if(touch&&o!==sel){drag={tap:o,x:e.clientX,y:e.clientY,free:1};return;}const p=atFloor(e,o.y);if(!p)return;drag={i:o,ox:o.x-p[0],oz:o.z-p[1],y:o.y,x:e.clientX,y0:e.clientY,moved:false};}
  e.stopPropagation();e.preventDefault();},true);
addEventListener('pointermove',e=>{if(!drag||drag.free)return;const i=drag.i;
  if(drag.turn){const p=atFloor(e,i.y);if(!p)return;let r=Math.atan2(p[0]-i.x,p[1]-i.z)*180/Math.PI;const q=Math.round(r/15)*15;if(!e.shiftKey&&Math.abs(norm(r-q))<5)r=q;turnTo(i,Math.round(r));drag.moved=true;}
  else{if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y0)<5)return;if(!drag.moved){drag.moved=true;if(i.on){i.on=null;}if(sel!==i)pick1(i);}const p=atFloor(e,drag.y);if(!p)return;let [x,z]=snap(i,p[0]+drag.ox,p[1]+drag.oz);moveTo(i,x,z);}
  stage.style.cursor='grabbing';soon=true;});
addEventListener('pointerup',e=>{const d=drag;drag=null;stage.style.cursor='';if(!d)return;if(d.free){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6){if(d.tap)pick1(d.tap);else if(e.target===renderer.domElement&&sel)pick1(null);}return;}
  if(d.moved){if(!d.turn)rest(d.i);settle();commit();}else pick1(d.i);});
addEventListener('pointercancel',()=>{drag=null;});
renderer.domElement.addEventListener('pointermove',e=>{if(drag||e.pointerType==='touch'||e.buttons)return;const o=under(e);stage.style.cursor=o==='hand'?'grab':o?'move':'';const n=o&&o!=='hand'?o:null;if(n!==hover){hover=n;names();}});
let hover=null, soon=false;
addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const z=(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z';if(z){e.preventDefault();step(e.shiftKey?1:-1);return;}if(!sel)return;const s=e.shiftKey?.01:.05,k={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];
  if(k){e.preventDefault();moveTo(sel,sel.x+k[0],sel.z+k[1]);settle();commit();}else if(e.key==='r'||e.key==='R'){turnTo(sel,sel.r+(e.shiftKey?-90:90));settle();commit();}else if(e.key==='Delete'){takeOut();}else if(e.key==='Escape')pick1(null);});

/* ---------- panel ---------- */
const box4=i=>{const R=rects(i).flatMap(cor);return [Math.min(...R.map(p=>p[0])),Math.max(...R.map(p=>p[0])),Math.min(...R.map(p=>p[1])),Math.max(...R.map(p=>p[1]))];};
function names(){const all=$('#tNames').checked;for(const i of ITEMS){const on=!!(i===sel||i===hover||(all&&!i.on));i.lab.visible=on;const el=i.lab.element;el.classList.toggle('sel',i===sel);if(el.textContent!==nm(i))el.textContent=nm(i);}}
const li=(c,t)=>{const l=document.createElement('li');if(c)l.className=c;l.textContent=t;return l;};
function moveList(){const out=[],T=new Map(TODAY.map(a=>[a[0],a]));for(const i of ITEMS){if(i.on&&T.has(i.id)&&T.get(i.id)[5]===i.on)continue;const t=T.get(i.id);if(!t){out.push(`Bring in ${nm(i)}: ${mm(box4(i)[0])} mm from the TV wall, ${mm(box4(i)[2])} mm from the window`);continue;}
    const dx=i.x-t[2],dz=i.z-t[3],r=norm(i.r-(t[4]||0)),p=[];if(Math.abs(dz)>.015)p.push(`${mm(Math.abs(dz))} mm towards the ${dz>0?'shutter':'window'}`);if(Math.abs(dx)>.015)p.push(`${mm(Math.abs(dx))} mm towards the ${dx>0?'right wall':'TV wall'}`);if(Math.abs(r)>1)p.push(`turn ${Math.round(Math.abs(r))}° ${r>0?'left':'right'}`);if(i.on&&i.on!==(t[5]||null)){const o=ITEMS.find(q=>q.id===i.on);if(o)p.push(`put on ${nm(o)}`);}if(p.length)out.push(`${nm(i)}: ${p.join(', ')}`);}
  for(const [id,t] of T)if(!ITEMS.some(i=>i.id===id))out.push(`Take out ${KIND[t[1]].n}`);return out;}
let busy=false;
function refresh(){if(busy)return;busy=true;const C=checks(),bad=C.filter(c=>c[0]==='bad').length;$('#checks').replaceChildren(...(C.length?C.map(c=>li(...c)):[li('','Nothing overlaps, and the walkway around the machines is clear.')]),li('',linkWhy));
  $('#wV').textContent=mm(+$('#walk').value/1000)+' mm';const G=drawGaps();mark();names();
  $('#sel').hidden=!sel;if(sel){const K=kd(sel),b=box4(sel);$('#sName').textContent=nm(sel);$('#sSize').textContent=`${mm(K.w)} × ${mm(K.r?4.72:K.d)} × ${mm(K.top||K.h)} mm high · angle ${Math.round(norm(sel.r))}°`;if(document.activeElement!==$('#sL'))$('#sL').value=Math.round(b[0]*1000);if(document.activeElement!==$('#sT'))$('#sT').value=Math.round(b[2]*1000);
    const D=[];for(const g of G)D.push(g.d<.012?[`Touches ${/^(TV|window|right|back|shutter|door|exit|toilet|meeting|stair|pillar)/.test(g.n)?'the ':''}${g.n}`,'']:[`To ${/^(TV|window|right|back|shutter|door|exit|toilet|meeting|stair|pillar)/.test(g.n)?'the ':''}${g.n}`,mm(g.d)+' mm']);if(K.main){let m=null;for(const s of SOCK){const d=Math.min(...rects(sel).map(r=>apart(r,{x:s[0],z:s[1],w:.01,d:.01,c:1,s:0})));if(!m||d<m[0])m=[d,s[2]];}D.push(['Nearest socket',mm(m[0])+' mm'],['',m[1]]);}
    $('#sGaps').replaceChildren(...D.flatMap(([a,v])=>{const t=document.createElement('dt'),d=document.createElement('dd');t.textContent=a;d.textContent=v;return [t,d];}));$('#sBack').disabled=!TODAY.some(a=>a[0]===sel.id);$('#sDock').hidden=!(sel.k==='sorter'&&!LINK&&ITEMS.some(i=>i.k==='tsort'));$('#sDup').disabled=!!K.main;}
  if(drag&&drag.moved){busy=false;return;}
  const M0=moveList();$('#moves').replaceChildren(...(M0.length?M0.slice(0,40).map(t=>li('',t)):[li('','Nothing yet: this is how the showroom stands today.')]));
  $('#items').replaceChildren(...ITEMS.map(i=>{const l=document.createElement('li'),b=document.createElement('button');b.className='nm'+(i===sel?' on':'');b.textContent=nm(i);b.onclick=()=>{pick1(i);look(i);};l.append(b);return l;}));
  document.querySelectorAll('[data-l]').forEach(b=>b.classList.toggle('on',b.dataset.l===name));$('#moreT').textContent=sel?nm(sel):'Layouts and items';more();busy=false;}
function takeOut(){if(!sel)return;const n=nm(sel),g=[sel,...kids(sel)];g.forEach(drop);sel=null;settle();commit();toast(`${n} taken out. Undo brings it back.`);}
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2800);}
$('#sX').onclick=()=>pick1(null);$('#undo').onclick=()=>step(-1);$('#redo').onclick=()=>step(1);
document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{if(!sel)return;turnTo(sel,sel.r-(+b.dataset.r));settle();commit();});
for(const [id,ax] of [['sL',0],['sT',1]])$('#'+id).onchange=e=>{if(!sel||e.target.value==='')return;const b=box4(sel),d=+e.target.value/1000-b[ax?2:0];moveTo(sel,sel.x+(ax?0:d),sel.z+(ax?d:0));sel.on=null;rest(sel);settle();commit();};
$('#sBack').onclick=()=>{const t=TODAY.find(a=>a[0]===sel.id);turnTo(sel,t[4]||0);moveTo(sel,t[2],t[3]);sel.on=t[5]&&ITEMS.some(i=>i.id===t[5])?t[5]:null;settle();commit();};
$('#sDel').onclick=takeOut;$('#sZoom').onclick=()=>look(sel);
$('#sDup').onclick=()=>{const i=make(['n'+(++uid),sel.k,sel.x+.5,sel.z+.4,sel.r,null,sel.p]);settle();pick1(i);commit();};
$('#sDock').onclick=()=>{const t=ITEMS.find(i=>i.k==='tsort'),p=dockPose(t,sel);turnTo(sel,p[3]);moveTo(sel,p[1],p[2]);settle();commit();toast(LINK?'Joined to the T-sort':'Placed next to the T-sort');};
$('#walk').oninput=()=>{refresh();store.set('_walk',+$('#walk').value);};
$('#lToday').onclick=()=>use(TODAY,'today','As it stands today');
OPT.forEach((o,k)=>{const b=document.createElement('button');b.className='btn';b.dataset.l='opt'+k;b.textContent=k+1;b.setAttribute('aria-label','Drawing option '+(k+1));b.onclick=()=>use(optList(k),'opt'+k,'Drawing option '+(k+1));$('#lOpt').append(b);});
function use(l,n,t){sel=null;load(l);commit(n);setView(view==='plan'?'plan':'overview');toast(t);}
const ADD=[['carton','Carton'],['cartonL','Large carton'],['tote','Blue crate'],['crateG','Grey crate'],['pallet','Pallet'],['chair','Chair'],['table','Table'],['person','Person']];
function add(k,p){const c=[controls.target.x,controls.target.z],i=make(['n'+(++uid),k,clamp(c[0],.8,4.2),clamp(c[1],.8,11),0,null,p||null]);settle();rest(i);settle();pick1(i);commit();toast(nm(i)+' added. Drag it into place.');}
$('#addB').append(...ADD.map(([k,t])=>{const b=document.createElement('button');b.className='btn';b.textContent=t;b.onclick=()=>add(k);return b;}));
$('#cAdd').onclick=()=>{const v=q=>clamp(+$(q).value||0,50,6000)/1000;add('box',{w:v('#cW'),d:v('#cD'),h:v('#cH'),n:($('#cN').value.trim()||'New item').slice(0,30)});};
$('#more').onclick=()=>{$('#panel').classList.toggle('min');};
function more(){$('#moreS').textContent=$('#panel').classList.contains('min')?(sel?'Details':'Open'):'Close';}
new MutationObserver(()=>{more();if(innerWidth<=760)size();}).observe($('#panel'),{attributes:true,attributeFilter:['class']});

/* ---------- saved layouts: shared through the page where that exists, otherwise in this browser ---------- */
let SAVED=[], db=null;
function drawSaved(){$('#lSaved').replaceChildren(...SAVED.map(s=>{const l=document.createElement('li'),b=document.createElement('button'),x=document.createElement('button');b.className='nm'+(name==='s:'+s.id?' on':'');b.textContent=s.name;b.onclick=()=>use(s.items,'s:'+s.id,s.name);x.className='x';x.textContent='Delete';let sure=0;x.onclick=()=>{if(!sure){sure=1;x.textContent='Sure?';setTimeout(()=>{sure=0;x.textContent='Delete';},2600);return;}del(s.id);};l.append(b,x);return l;}));$('#lNote').textContent=SAVED.length?'Saved layouts'+(db?', shared with everyone who can open this page':' in this browser'):'No saved layouts yet';}
async function saveNow(){const n=$('#lName').value.trim();if(!n){$('#lName').focus();toast('Give the layout a name first');return;}const same=SAVED.find(s=>s.name.toLowerCase()===n.toLowerCase()),id=same?same.id:'l'+Date.now().toString(36),o={name:n,items:pack().map(a=>JSON.stringify(a)),at:Date.now()};
  try{if(db)await db.doc('layouts/'+id).set(o);else{SAVED=[{id,name:n,items:pack()},...SAVED.filter(s=>s.id!==id)];store.set('_saved',SAVED);drawSaved();}hist[hpos]=JSON.stringify({l:pack(),n:'s:'+id});name='s:'+id;$('#lName').value='';refresh();drawSaved();toast(same?`“${n}” updated`:`“${n}” saved`);}catch(e){console.error(e);toast('Not saved: only people who can edit this page can save layouts');}}
async function del(id){try{if(db)await db.doc('layouts/'+id).delete();else{SAVED=SAVED.filter(s=>s.id!==id);store.set('_saved',SAVED);drawSaved();}toast('Layout deleted');}catch(e){toast('Not deleted: only people who can edit this page can do that');}}
$('#lSave').onclick=saveNow;$('#lName').addEventListener('keydown',e=>{if(e.key==='Enter')saveNow();});
SAVED=store.get('_saved')||[];drawSaved();
(async()=>{try{const d=await window.claude?.use?.('db');if(!d)return;db=d;d.collection('layouts').onSnapshot(s=>{SAVED=s.docs.map(x=>{const v=x.data();return {id:x.id,name:String(v.name||'Layout').slice(0,40),at:v.at||0,items:(v.items||[]).map(a=>{try{return JSON.parse(a);}catch(e){return null;}}).filter(Boolean)};}).sort((a,b)=>b.at-a.at);drawSaved();},e=>console.warn(e));}catch(e){console.warn('no shared store',e);}})();

/* ---------- list and picture to take along ---------- */
$('#mCopy').onclick=async()=>{const M0=moveList(),t='Showroom, what to move\n'+(M0.length?M0.map(a=>'- '+a).join('\n'):'- Nothing')+'\nMeasured in mm from the TV wall and the window.';try{await navigator.clipboard.writeText(t);toast('List copied');}catch(e){toast('Copying is blocked here');}};
function planPic(){const S=92,ox=110,oz=150,w=Math.round(ox*2+W*S)+560,h=Math.round(oz+ZB*S+90),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),X=v=>ox+v*S,Z=v=>oz+v*S;g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#17201a';g.font='800 34px Montserrat,sans-serif';const ttl=name==='today'?'As it stands today':name.startsWith('opt')?'Drawing option '+(+name.slice(3)+1):name.startsWith('s:')?(SAVED.find(s=>'s:'+s.id===name)||{}).name||'Layout':'New layout';g.fillText('Showroom: '+ttl,ox-60,58);g.font='600 18px Montserrat,sans-serif';g.fillStyle='#57625a';g.fillText('Measures in mm. Window at the top, shutter below.',ox-60,90);
  g.strokeStyle='#eceeea';g.lineWidth=1;for(let i=0;i<=W;i++){g.beginPath();g.moveTo(X(i),Z(0));g.lineTo(X(i),Z(ZB));g.stroke();}for(let i=0;i<=ZB;i++){g.beginPath();g.moveTo(X(0),Z(i));g.lineTo(X(W),Z(i));g.stroke();}
  g.fillStyle='#8c9196';g.fillRect(X(-.1),Z(0),.1*S,ZB*S);g.fillRect(X(W),Z(0),.1*S,ZB*S);for(const r of WALLS.slice(4,17)){g.fillStyle=/shutter$|exit/.test(r.n)?'#c7ccd0':'#8c9196';g.fillRect(X(r.x-r.w),Z(r.z-r.d),2*r.w*S,2*r.d*S);}g.fillStyle='#7fb0d8';g.fillRect(X(0),Z(0)-7,UX*S,7);g.fillStyle='#8c9196';g.fillRect(X(UX),Z(0)-7,(W-UX)*S,7);
  g.strokeStyle='#a9afa9';for(let k=0;k<=17;k++){const z=ST.z0+(ST.z1-ST.z0)*k/17;g.beginPath();g.moveTo(X(ST.x),Z(z));g.lineTo(X(W),Z(z));g.stroke();}g.fillStyle='#57625a';g.font='600 15px Montserrat,sans-serif';g.textAlign='center';g.fillText('Stairs',X(8.2),Z(13.3));g.fillText('Meeting room',X(6.9),Z(2.7));g.fillText('Shutter',X(2.35),Z(ZS)+28);g.fillText('Exit',X(4.4),Z(13.05));
  const col={tsort:'#cfd8cf',sorter:'#dfe8df'};for(const i of ITEMS){if(kd(i).flat)continue;for(const r of rects(i)){g.save();g.translate(X(r.x),Z(r.z));g.rotate(-deg(i.r));g.fillStyle=col[i.k]||'#ecdcc3';g.strokeStyle=i.bad?'#c8321f':'#33433a';g.lineWidth=kd(i).main?3:1.6;g.fillRect(-r.w*S,-r.d*S,2*r.w*S,2*r.d*S);g.strokeRect(-r.w*S,-r.d*S,2*r.w*S,2*r.d*S);g.restore();}}
  let n=0;const rows=[];for(const i of ITEMS){if(i.on||kd(i).flat)continue;n++;const b=box4(i);g.fillStyle='#17201a';g.font=`800 ${kd(i).main?22:15}px Montserrat,sans-serif`;g.textAlign='center';g.fillText(n,X(i.x),Z(i.z)+6);rows.push([n,nm(i)+(kids(i).length?` (+${kids(i).length} on top)`:''),mm(b[0]),mm(b[2]),Math.round(norm(i.r))+'°']);}
  const tx=ox+W*S+70;g.textAlign='left';g.font='800 17px Montserrat,sans-serif';g.fillText('Item',tx,oz);g.textAlign='right';g.fillText('TV wall',tx+320,oz);g.fillText('Window',tx+410,oz);g.fillText('Angle',tx+480,oz);rows.forEach((r,k)=>{const y=oz+30+k*30;g.font='600 16px Montserrat,sans-serif';g.textAlign='left';g.fillText(r[0]+'  '+r[1],tx,y,235);g.textAlign='right';g.fillText(r[2],tx+320,y);g.fillText(r[3],tx+410,y);g.fillText(r[4],tx+480,y);});
  g.strokeStyle='#1d47d8';g.fillStyle='#1d47d8';g.lineWidth=2;g.font='800 16px Montserrat,sans-serif';for(const i of ITEMS.filter(o=>kd(o).main))for(const a of gaps(i)){if(a.d<.01)continue;g.beginPath();g.moveTo(X(a.P[0]),Z(a.P[1]));g.lineTo(X(a.Q[0]),Z(a.Q[1]));g.stroke();const mx=X((a.P[0]+a.Q[0])/2),mz=Z((a.P[1]+a.Q[1])/2),t=mm(a.d),tw=g.measureText(t).width;g.fillStyle='rgba(255,255,255,.92)';g.fillRect(mx-tw/2-3,mz-11,tw+6,20);g.fillStyle='#1d47d8';g.textAlign='center';g.fillText(t,mx,mz+5);}
  return c;}
$('#mPng').onclick=async()=>{const c=planPic(),b=await new Promise(r=>c.toBlob(r,'image/png')),f='Showroom plan.png';try{const d=await window.claude?.use?.('downloads');if(d){await d.save({filename:f,data:b});return;}if(window.claude){toast('Saving files is not possible here');return;}const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=f;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}catch(e){console.warn(e);}};

/* ---------- camera ---------- */
let visA=1, fly=null, view='overview';
const fit=(p,t,f=45)=>{const k=visA<.9?1.62:visA<1.25?1.12:1;return [t.clone().add(p.clone().sub(t).multiplyScalar(k)),t,f];};
const VIEWS={overview:()=>innerWidth<=760?[V(4.45,17.5,27.5),V(4.45,0,7.6),46]:fit(V(-6.4,10.4,17.2),V(4.5,.1,7.0),41),plan:()=>{const f=13,t=Math.tan(deg(f/2)),h=Math.max((innerWidth<=760?11.6:10.2)/t,5.1/(t*(innerWidth<=760?innerWidth/innerHeight:visA)));return [V(4.45,h,8.62),V(4.45,0,8.6),f];},shutter:()=>[V(2.2,1.65,11.45),V(2.9,1.0,4),visA<.9?74:62],window:()=>[V(4.35,1.7,.75),V(3.2,.95,8.5),visA<.9?74:62],entrance:()=>[V(6.35,1.62,13.6),V(4.6,1.15,6),visA<.9?74:60],upstairs:()=>[V(4.75,4.3,8.95),V(2.3,.4,4.6),visA<.9?80:60]};
function flyTo(p,t,f=45,d=1.1){fly={p0:camera.position.clone(),t0:controls.target.clone(),f0:camera.fov,p1:p,t1:t,f1:f,t:0,d};}
/* in the plan a drag slides the picture, elsewhere it turns it */
function hands(plan){controls.mouseButtons.LEFT=plan?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;controls.mouseButtons.RIGHT=plan?THREE.MOUSE.ROTATE:THREE.MOUSE.PAN;controls.touches.ONE=plan?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;controls.touches.TWO=plan?THREE.TOUCH.DOLLY_ROTATE:THREE.TOUCH.DOLLY_PAN;}
function setView(v){view=v;hands(v==='plan');document.querySelectorAll('#views button[data-v]').forEach(b=>{b.classList.toggle('on',b.dataset.v===v);});flyTo(...VIEWS[v]());}
document.querySelectorAll('#views button[data-v]').forEach(b=>b.onclick=()=>setView(b.dataset.v));
function look(i){if(!i)return;const K=kd(i),s=Math.max(K.w,K.r?4.7:K.d,1.2),t=V(i.x,Math.min(1,(K.top||K.h)/2)+i.y,i.z);const d=t.clone().sub(camera.position).setY(0);if(d.length()<.1)d.set(-1,0,-1);d.normalize();flyTo(V(t.x-d.x*s*1.25,t.y+s*.85+.3,t.z-d.z*s*1.25),t,45,.8);view='';hands(false);document.querySelectorAll('#views button[data-v]').forEach(b=>b.classList.remove('on'));}
controls.addEventListener('start',()=>{fly=null;$('#hint').classList.add('fade');});
function shell(){const c=camera.position,in0=c.x>-.02&&c.x<W+.02&&c.z>-.05&&c.z<ZB&&c.y<H,up=$('#tUp').checked&&(c.y<MU-.05||(in0&&(c.x<UX+.4||c.y>F1+.4)));for(const [o,t] of SHELL)o.visible=t==='R'?c.y<5.5||in0:t==='U'?up:t==='W'?c.x>0:t==='E'?c.x<W:t==='N'?c.z>0:t==='S'?c.z<ZS||c.y<4&&c.x>4.8&&c.z<ZS+.1:t==='V'?c.z>0&&(in0||c.y<5):t==='T'?c.y<20:t==='t'?c.y>=20:t==='B'?c.z<ZB&&(c.y<8||c.z<ZS)||in0:true;
  gridG.visible=$('#tGrid').checked;const k=$('#tSock').checked;if(sockG.visible!==k){sockG.visible=k;}for(const o of sockG.children)o.visible=k;}
const gridG=new THREE.Group();{const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0x1d47d8,transparent:true,opacity:.35});for(let i=1;i<W;i++){const l=new THREE.Mesh(new THREE.BoxGeometry(.008,.004,ZB),m);l.position.set(i,.008,ZB/2);g.add(l);}for(let i=1;i<ZB;i++){const l=new THREE.Mesh(new THREE.BoxGeometry(W,.004,.008),m);l.position.set(W/2,.008,i);g.add(l);}gridG.add(g);gridG.userData.nobake=true;scene.add(gridG);}
const sockG=new THREE.Group();{for(const [x,z,t] of SOCK){const y=/1,200/.test(t)?1.2:.3,m=new THREE.Mesh(new THREE.BoxGeometry(.03,.1,.17),new THREE.MeshBasicMaterial({color:0x1d47d8}));if(z>17)m.rotation.y=Math.PI/2;m.position.set(x,y,z);sockG.add(m);const e=document.createElement('div');e.className='lab sock';e.textContent=t;const l=new CSS2DObject(e);l.position.set(x,y+.16,z);sockG.add(l);}sockG.userData.nobake=true;scene.add(sockG);}
for(const id of ['tNames','tUp','tGrid','tSock','tSnap'])$('#'+id).onchange=()=>names();
function syncLab(){const on=$('#tNames').checked,b=$('#labBtn');b.textContent=on?'Hide names':'Show names';b.setAttribute('aria-pressed',String(on));}
$('#tNames').addEventListener('change',syncLab);function toggleLabs(){$('#tNames').checked=!$('#tNames').checked;syncLab();names();}$('#labBtn').onclick=toggleLabs;
addEventListener('keydown',e=>{if((e.key==='l'||e.key==='L')&&!e.ctrlKey&&!e.metaKey&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||''))toggleLabs();});
let shutY=0;$('#tOpen').onchange=()=>{refresh();};
function size(){const w=innerWidth,h=innerHeight,ph=w<=760;visA=ph?w/(h*.62):(w-350)/h;renderer.setSize(w,h);labelR.setSize(w,h);camera.aspect=w/h;if(ph)camera.setViewOffset(w,h,0,h*($('#panel').classList.contains('min')?-.045:.13),w,h);else camera.setViewOffset(w,h,172,0,w,h);camera.updateProjectionMatrix();}
addEventListener('resize',size);
