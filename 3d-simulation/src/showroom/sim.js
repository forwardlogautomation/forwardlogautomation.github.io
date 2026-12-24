/* ---------- machines running: robots go round on the T-sort; joined, they load the 3D sorter, otherwise it is loaded by hand ---------- */
let RUN=false; const FLY=[], PB=[M.card,bagM,std(0xe9e9e6,.4),std(0x9aa0a6,.45)], UB=RB(1,1,1,.06);
function fling(m,to,dur,arc,done){const f=m.getWorldPosition(V(0,0,0)),q=m.getWorldQuaternion(new THREE.Quaternion()),s=m.getWorldScale(V(0,0,0));m.parent?.remove(m);scene.add(m);m.position.copy(f);m.quaternion.copy(q);m.scale.copy(s);FLY.push({m,f,to:to.clone(),t:0,dur,arc,done});}
function stepFly(dt){for(let i=FLY.length-1;i>=0;i--){const f=FLY[i];f.t+=dt/f.dur;const u=Math.min(1,f.t);f.m.position.lerpVectors(f.f,f.to,u);f.m.position.y+=f.arc*Math.sin(Math.PI*u);if(u>=1){FLY.splice(i,1);scene.remove(f.m);f.done&&f.done(f.m);}}}
const parcel=()=>{const m=new THREE.Mesh(UB,PB[rnd0()*PB.length|0]);m.scale.set(.18+rnd0()*.1,.04+rnd0()*.07,.13+rnd0()*.07);m.castShadow=true;return m;};
/* the round trip on the deck, in the T-sort's own frame */
function lane(){const d=LINK,L0=d?d.L:-.55,at=d?clamp(d.at,d.lo,d.hi):0,N=!!d&&d.e==='N',zn=N?-1.92:d?Math.max(d.e==='E'?-.85:-1.92,at-.55):-1.92,p=[[0,1.62],[L0,1.62],[L0,zn],[0,zn]],seg=[];let s=0;for(let i=0;i<4;i++){const a=p[i],b=p[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]);seg.push([a,b,s,l]);s+=l;}
  const drop=!d?-1:N?seg[2][2]+clamp(at+.55,0,.55):seg[1][2]+(1.62-at);return {seg,len:s,drop,face:!d?0:d.e==='W'?Math.PI/2:d.e==='E'?-Math.PI/2:0};}
const onLane=(T,s)=>{s=((s%T.len)+T.len)%T.len;for(const [a,b,o,l] of T.seg)if(s<=o+l+1e-9)return [a[0]+(b[0]-a[0])*(s-o)/l,a[1]+(b[1]-a[1])*(s-o)/l];return T.seg[0][0];};
let botKey='';
function stepBots(it,dt){if(!it.bots.length)for(let k=0;k<3;k++){const g=bBot();g.traverse(o=>o.userData.nobake=true);it.g.add(g);it.bots.push({g,s:-k*.75,p:null,w:0,st:'go',yaw:0});}
  const T=lane(),key=[T.len.toFixed(2),T.drop.toFixed(2)].join();if(key!==botKey){botKey=key;it.bots.forEach((b,k)=>{b.s=-k*.75;b.st='go';if(b.p){b.p.parent?.remove(b.p);b.p=null;}});}
  const lift=LINK?LINK.s.lift:null;
  for(const b of it.bots){const next=Math.min(...it.bots.filter(o=>o!==b).map(o=>{let d=(o.s-b.s)%T.len;if(d<=0)d+=T.len;return d;}));const pos=((b.s%T.len)+T.len)%T.len;
    if(b.st==='load'){b.w-=dt;if(b.w<=.35&&!b.p){b.p=parcel();b.p.position.set(0,.55,.02);b.g.userData.tray.add(b.p);}if(b.p)b.p.position.y=Math.max(.012+b.p.scale.y/2,b.p.position.y-dt*2.2);if(b.w<=0){if(b.p)b.p.position.y=.012+b.p.scale.y/2;b.st='go';b.left=1;}}
    else if(b.st==='drop'){if(!lift){b.st='go';}else if(b.w===0&&lift.state!=='idle'){}else{if(b.w===0)lift.state='recv';b.w+=dt;const t=b.w,A=-1.05;b.g.userData.tray.rotation.x=t<.3?A*t/.3:t<.75?A:t<1?A*(1-(t-.75)/.25):0;b.g.userData.tray.position.y=.19+.15*Math.sin(-b.g.userData.tray.rotation.x);
        if(b.p&&t>.28){const m=b.p,l=lift,s=LINK.s;b.p=null;fling(m,l.tray.localToWorld(V(0,.08,.09)),.34,.07,()=>recv(s));}if(t>=1){b.st='go';b.w=0;b.gone=1;b.g.userData.tray.rotation.x=0;}}}
    else{let mv=Math.min(dt*1.05,Math.max(0,next-.66));const aim=(q,f)=>{let d=(q-pos);if(d<-1e-6)d+=T.len;if(d<mv+1e-6&&!f){mv=Math.max(0,d);return true;}return false;};
      if(!b.p&&aim(0,b.left)){b.s+=mv;b.st='load';b.w=1.5+rnd0();b.left=0;}else if(b.p&&T.drop>=0&&aim(T.drop,b.gone)){b.s+=mv;b.st='drop';b.w=0;}else{b.s+=mv;}
      const q=((b.s%T.len)+T.len)%T.len;if(q>.3&&q<T.len-.3)b.left=0;if(Math.abs(q-T.drop)>.2)b.gone=0;}
    const [x,z]=onLane(T,b.s);b.g.position.set(x,DY,z);b.g.rotation.y=T.face;}}
/* 3D sorter: travel 1.7 m/s along the aisle, 1 m/s up, half a second to turn, tip, back; speeds from the video */
function recv(s){const l=s.lift,o=s.crates.filter(c=>c.n+c.pend<CRCAP);if(!o.length){l.state='idle';return;}const c=o[rnd0()*o.length|0];c.pend++;l.crate=c;const m=parcel();m.position.set(0,.02+m.scale.y/2,.075);l.tray.add(m);l.parcel=m;go(l,'up',c.z,c.y+.385);}
function go(l,st,z,y){l.state=st;l.t=0;l.za=l.z;l.ya=l.y;l.zb=z;l.yb=y;l.dur=Math.max(.6,Math.abs(z-l.z)/1.7+.3,Math.abs(y-l.y)/1.05+.3);}
function stepLift(s,dt){const l=s.lift;
  if(l.state==='up'||l.state==='down'){l.t+=dt;const u=Math.min(1,l.t/l.dur),e=u*u*(3-2*u),up=l.state==='up',w=up?(l.t-l.dur+.5)/.45:1-(l.t-.05)/.45;l.z=l.za+(l.zb-l.za)*e;l.y=l.ya+(l.yb-l.ya)*e;l.yaw=-l.crate.side*Math.PI/2*ease(clamp(w,0,1));if(u>=1){if(up){l.state='tip';l.t=0;}else{l.state='idle';l.wait=1.2+rnd0()*2;l.crate=null;l.yaw=0;}}}
  else if(l.state==='tip'){l.t+=dt;const t=l.t;l.tilt=-.86*(t<.25?ease(t/.25):t<.75?1:ease(Math.max(0,1-(t-.75)/.25)));
    if(l.parcel&&t>=.22){const m=l.parcel,c=l.crate;l.parcel=null;fling(m,s.inner.localToWorld(V(c.x+c.side*.05,c.y+.14,c.z)),.34,.05,()=>{c.pend--;c.n++;drawCrate(s,s.crates.indexOf(c));if(c.n>=CRCAP)c.full=6;});}if(t>=1){l.tilt=0;go(l,'down',DS.lz,DS.ly);}}
  else if(l.state==='idle'&&!LINK&&(l.wait-=dt)<0){l.state='recv';recv(s);}
  for(const c of s.crates)if(c.full&&(c.full-=dt)<=0){c.full=0;c.n=0;drawCrate(s,s.crates.indexOf(c));}
  placeLift(l);}
function stop(){for(const f of FLY.splice(0))scene.remove(f.m);for(const i of ITEMS){if(i.bots){i.bots.forEach(b=>i.g.remove(b.g));i.bots=[];}if(i.lift){const l=i.lift;if(l.parcel){l.tray.remove(l.parcel);l.parcel=null;}for(const c of i.crates)c.pend=0;Object.assign(l,{state:'idle',z:DS.lz,y:DS.ly,yaw:0,tilt:0,crate:null,wait:0});placeLift(l);}}}
$('#run').onclick=()=>{RUN=!RUN;const b=$('#run');b.classList.toggle('on',RUN);b.setAttribute('aria-pressed',RUN);b.textContent=RUN?'Stop machines':'Run machines';if(!RUN)stop();else toast(LINK?'Running: the robots load the 3D sorter':'Running apart: join the 3D sorter to the T-sort to see them work together');};
function stepSim(dt){for(const i of ITEMS){if(i.bots)stepBots(i,dt);if(i.lift)stepLift(i,dt);}stepFly(dt);}

/* ---------- light on the things, start, draw loop ---------- */
{const s=new THREE.DirectionalLight(0xfffaf2,.95);s.position.set(2.4,14,3.4);s.target.position.set(4.4,0,8.4);scene.add(s,s.target);s.castShadow=true;const n=renderer.capabilities.maxTextureSize>=4096?2048:1024;s.shadow.mapSize.set(n,n);Object.assign(s.shadow.camera,{left:-8,right:8,top:12,bottom:-12,near:1,far:30});s.shadow.bias=-.0004;s.shadow.normalBias=.03;s.shadow.radius=7;
 const f=new THREE.DirectionalLight(0xffffff,.35);f.position.set(6,8,16);scene.add(f);scene.add(new THREE.HemisphereLight(0xffffff,0xb9b2a6,L&&!CAP?.75:0));}
SHELL.forEach(([o])=>o.traverse(m=>{if(m.isMesh)m.castShadow=false;}));
if(L&&!CAP){const [w,h]=L.meta.env,b=L.env,d=new Float32Array(w*h*4);for(let i=0;i<w*h;i++){const e=b[i*4+3],k=e?Math.pow(2,e-136):0;d[i*4]=b[i*4]*k;d[i*4+1]=b[i*4+1]*k;d[i*4+2]=b[i*4+2]*k;d[i*4+3]=1;}
  const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.FloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.flipY=false;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(t).texture;t.dispose();pm.dispose();}
else{const a=new THREE.HemisphereLight(0xffffff,0x9a968c,1.6);scene.add(a);}
Math.random=rnd0;
load(TODAY);{const n=store.get('_now'),w=store.get('_walk');if(w)$('#walk').value=w;commit('today');if(n&&Array.isArray(n.l)&&n.l.length&&JSON.stringify(n.l)!==hist[0]&&n.n!=='today'){try{load(n.l);commit(n.n||'');}catch(e){load(TODAY);}}}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({l:pack(),n:name}));hot?.ready?.(d=>{if(d&&d.l){load(d.l);commit(d.n);}});
if(innerWidth>760)$('#panel').classList.remove('min');
size();{const [p,t,f]=VIEWS.overview();camera.position.copy(p);controls.target.copy(t);camera.fov=f;camera.updateProjectionMatrix();controls.update();}
let t0=performance.now(),slow=0,fc=0,ft=0;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,(now-t0)/1000);t0=now;
  if(fly){fly.t+=dt/fly.d;const u=ease(Math.min(1,fly.t));camera.position.lerpVectors(fly.p0,fly.p1,u);controls.target.lerpVectors(fly.t0,fly.t1,u);camera.fov=fly.f0+(fly.f1-fly.f0)*u;camera.updateProjectionMatrix();if(fly.t>=1)fly=null;}
  controls.update();if(RUN)for(let k=0,n=Math.ceil(dt/.035);k<n;k++)stepSim(dt/n);if(!matchMedia('(prefers-reduced-motion:reduce)').matches)fan.rotation.y+=dt*(RUN?1.6:.5);
  const o=$('#tOpen').checked?1:0;shutY+=clamp(o-shutY,-dt*.6,dt*.6);shutter.scale.y=1-.97*shutY;
  if(soon){soon=false;refresh();}shell();renderer.render(scene,camera);labelR.render(scene,camera);
  if(!document.hidden&&slow<2){ft+=dt;fc++;if(ft>3){if(fc/ft<22){slow++;if(slow===1)renderer.setPixelRatio(1);else renderer.shadowMap.enabled=false;}ft=fc=0;}}}
if(CAP){dl.visible=false;SHELL.forEach(([o])=>o.visible=true);shutter.scale.y=1;scene.traverse(o=>{if(o===dl)o.userData.nobake=true;});window.__cap={scene,AO,THREE};}
window.__ok=1;$('#load').classList.add('gone');if(!CAP)requestAnimationFrame(frame);
