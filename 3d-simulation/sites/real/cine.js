/* Forwardlog 3D Simulation: cinematic camera, shared by all site models and the Operator Shift game.
   The page draws its scene as before, but into a high-range picture with depth. From that picture this file adds live floor
   reflections, contact shadows, sun shafts from the skylights, haze, glow around bright lamps, a sky, and film colour. Nothing in the layout or the simulation
   is touched, and no geometry is drawn twice. Steps down by itself on slow devices; "Cinematic look" in the panel turns it off. */
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
const KEY='s3d_cine', CAP=location.search==='?cap';

/* look per site: refl = floor gloss, haze = air per metre, sky = outdoor sky with a low sun,
   strip = [width, spacing, length] in metres of the skylights the sun shafts fall through, top = height where the shafts start */
const LOOK={
  'jifee':{refl:1,haze:.003,strip:[1.3,4.6,5],top:6}, 'ad-trends':{refl:1,haze:.0025,strip:[.9,3.4,4],top:3.6}, 'watsons':{refl:1,haze:.004,strip:[1.1,3.7,4],top:6},
  'elgini':{refl:.95,haze:.003,strip:[1,3.6,4],top:5}, 'gdex':{refl:1,haze:.004,strip:[1.4,4.6,6],top:5.5}, 'snt':{refl:1,haze:.0018,strip:[2.4,8.5,12],top:11},
  'jaya-grocer':{refl:.95,haze:.0025,strip:[1.2,4.2,5],top:8.5}, 'operator-shift':{refl:.9,haze:.004,strip:[1.2,4.2,5],top:7}, 'ninso':{refl:.7,haze:.0005,sky:true}, 'ninso-v21':{refl:.7,haze:.0005,sky:true}};

const VS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
/* steel edges can give the odd pixel without a valid colour; take it from its neighbours */
const COL=`bool bad(vec3 c){float s=c.r+c.g+c.b;return !(s>=0.&&s<6e4)||c.r<0.||c.g<0.||c.b<0.;}
vec3 col(sampler2D t,vec2 u,vec2 e){vec3 c=texture2D(t,u).rgb;if(!bad(c))return c;vec3 s=vec3(0);float n=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){c=texture2D(t,u+vec2(x,y)*e*1.5).rgb;if(!bad(c)){s+=c;n+=1.;}}return n>0.?s/n:vec3(0);}
`;
const COMMON=`precision highp float;varying vec2 vUv;
uniform sampler2D tCol,tDepth;uniform mat4 P,Pi,W,Vm;uniform vec2 px;
${COL}float dz(vec2 u){return texture2D(tDepth,u).x;}
vec3 vpos(vec2 u,float d){vec4 q=Pi*vec4(vec3(u,d)*2.-1.,1.);return q.xyz/q.w;}
vec3 vp(vec2 u){return vpos(u,dz(u));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

/* contact shadows: how much of the space right in front of each point is taken by something else */
const AO=COMMON+`#include <packing>
uniform float rad,top,dens,useSh,useMap;uniform sampler2D tSh;uniform mat4 shM;uniform vec3 strip,sunV;uniform vec2 ext;
/* sunlight at a point: inside a skylight strip and not in the shadow of anything */
float sunAt(vec3 w,float bias){vec4 q=shM*vec4(w,1.);vec3 c=q.xyz/q.w;vec2 m=c.xy*ext,g=abs(fract(m/strip.yz)-.5)*strip.yz;
  float e=.10+.05*strip.x,o=smoothstep(strip.x*.5+e,strip.x*.5-e,g.x)*smoothstep(strip.z*.5-.35,strip.z*.5-.35-2.*e,g.y);if(o<.01)return 0.;
  if(useMap>.5&&c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.&&c.z<1.)o*=step(c.z-bias,unpackRGBAToDepth(texture2D(tSh,c.xy)));return o;}
float shafts(vec3 p){vec3 a=W[3].xyz,b=(W*vec4(p,1.)).xyz,v=b-a;float L=length(v);v/=L;float t0=0.,t1=min(L,60.);
  if(a.y>top){if(v.y>-.001)return 0.;t0=(a.y-top)/-v.y;}else if(v.y>.001)t1=min(t1,(top-a.y)/v.y);if(t1<=t0)return 0.;
  float j=ign(gl_FragCoord.xy),s=0.,dt=(t1-t0)/float(VON);for(int i=0;i<VON;i++)s+=sunAt(a+v*(t0+dt*(float(i)+j)),.0015);
  return (1.-exp(-s*dt*dens))*(1.-smoothstep(.45,.95,-v.y));}
void main(){float d=dz(vUv);if(d>=1.){gl_FragColor=vec4(1.,useSh>.5?shafts(vpos(vUv,.9999)):0.,0.,1.);return;}
  vec3 p=vpos(vUv,d),r=vp(vUv+vec2(px.x,0)),l=vp(vUv-vec2(px.x,0)),t=vp(vUv+vec2(0,px.y)),b=vp(vUv-vec2(0,px.y));
  vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b,n=normalize(cross(dx,dy));
  float z=-p.z,R=max(rad,z*.018),sr=min(R*P[1][1]*.5/z,.16),asp=P[1][1]/P[0][0],a0=ign(gl_FragCoord.xy)*6.2831853,s=0.,bias=.012+z*.0016;
  vec2 st=vec2(sr/asp,sr);
  for(int i=0;i<AON;i++){float f=(float(i)+.5)/float(AON),a=a0+f*6.2831853*5.;vec3 v=vp(vUv+vec2(cos(a),sin(a))*st*f)-p;float vv=dot(v,v),q=max(0.,1.-vv/(R*R));s+=q*q*max(0.,(dot(v,n)-bias)/sqrt(vv+1e-5));}
  float sh=0.,lit=0.;if(useSh>.5){vec3 w=(W*vec4(p,1.)).xyz;sh=shafts(p);float nl=max(0.,dot(n,sunV));if(nl>.05&&w.y<top){vec3 o=(W*vec4(n,0.)).xyz*(.03+z*.002);lit=(sunAt(w+o+vec3(.03,0,.02),.002)+sunAt(w+o-vec3(.03,0,.02),.002))*.5*smoothstep(.05,.5,nl);}}
  gl_FragColor=vec4(max(0.,1.-2.7*s/float(AON)),sh,lit,1.);}`;

/* polished floor: follow the mirrored line of sight through the picture until it meets something */
const SSR=COMMON+`uniform float fy,refl,rmax;
void main(){gl_FragColor=vec4(0);float d=dz(vUv);if(d>=1.)return;vec3 p=vpos(vUv,d),w=(W*vec4(p,1.)).xyz,c=W[3].xyz;float z=-p.z;
  if(abs(w.y-fy)>.014+z*z*3e-6||c.y<fy)return;
  vec3 v=normalize(w-c);float j=ign(gl_FragCoord.xy),k=ign(gl_FragCoord.yx+17.3);
  float wear=vn(w.xz*.55)*.6+vn(w.xz*2.3)*.4;                         // traffic wears the polish off in patches
  vec3 n=normalize(vec3((j-.5)*.035+(vn(w.xz*3.1)-.5)*.012,1.,(k-.5)*.035+(vn(w.zx*3.1+9.)-.5)*.012)),r=reflect(v,n);if(r.y<.004)return;
  vec3 rv=mat3(Vm)*r,o=p+mat3(Vm)*vec3(0.,.012,0.)*(1.+z*.05);float t=0.,pt=0.;vec2 hu=vec2(-1);float ht=0.;
  for(int i=0;i<SSN;i++){float f=(float(i)+.25+j)/float(SSN);t=rmax*f*f;vec3 q=o+rv*t;if(q.z>-.05)break;vec4 s=P*vec4(q,1.);vec2 u=s.xy/s.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;
    float g=vp(u).z-q.z,step=(t-pt)*1.3+.06;
    if(g>0.&&g<step+.35){float a=pt,b=t;for(int m=0;m<5;m++){float e=(a+b)*.5;vec3 y=o+rv*e;vec4 h=P*vec4(y,1.);if(vp(h.xy/h.w*.5+.5).z>y.z)b=e;else a=e;}vec3 y=o+rv*b;vec4 h=P*vec4(y,1.);hu=h.xy/h.w*.5+.5;ht=b;break;}pt=t;}
  if(hu.x<0.||dz(hu)>=1.)return;
  vec2 e=smoothstep(vec2(0),vec2(.09),hu)*smoothstep(vec2(0),vec2(.09),1.-hu);float F=.34+.6*pow(1.-max(0.,-v.y),2.);
  float a=refl*F*e.x*e.y*mix(.6,1.,wear)*exp(-ht*2.2/rmax);
  gl_FragColor=vec4(min(col(tCol,hu,px),vec3(6./EXPO)),1.)*a;}`;

/* smooth the two half-size pictures without bleeding over edges */
const BLUR=COMMON+`uniform sampler2D tIn;uniform vec2 dir;
void main(){float z=-vp(vUv).z;vec4 s=vec4(0);float n=0.;for(int i=-3;i<=3;i++){vec2 u=vUv+dir*float(i);float w=exp(-float(i*i)*.12)*max(1e-4,1.-abs(-vp(u).z-z)/(.06+z*.02));s+=texture2D(tIn,u)*w;n+=w;}gl_FragColor=s/n;}`;

const DOWN=`precision highp float;varying vec2 vUv;uniform sampler2D tIn;uniform vec2 px;uniform float first,expo;
${COL}vec3 g(vec2 o){vec3 c=min(col(tIn,vUv+o*px,px),vec3(60.));if(first>.5){c*=expo;float l=max(c.r,max(c.g,c.b)),k=max(0.,l-1.05);k=k*k/(k+.6);c*=k/max(l,1e-4);c/=1.+.25*max(c.r,max(c.g,c.b));}return c;}
void main(){gl_FragColor=vec4((g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.125+g(vec2(0))*.5,1.);}`;
const UP=`precision highp float;varying vec2 vUv;uniform sampler2D tIn;uniform vec2 px;
vec3 g(float x,float y){return texture2D(tIn,vUv+vec2(x,y)*px).rgb;}
void main(){gl_FragColor=vec4((g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.)+2.*(g(0.,-1.)+g(0.,1.)+g(-1.,0.)+g(1.,0.))+4.*g(0.,0.))/16.,1.);}`;

/* put together, then film colour: the same ACES curve as before, warm lights, cool shadows, soft corners, fine grain */
const FINAL=COMMON+`uniform sampler2D tAO,tSSR,tGlow;uniform float expo,haze,time,useSh,useAO,useSSR,useGlow;uniform vec3 hazeC,shaftC;
vec3 aces(vec3 c){c*=expo/.6;mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(B*c,0.,1.);}
void main(){vec2 q=vUv-.5;float r2=dot(q,q),d=dz(vUv);vec3 c=col(tCol,vUv,px);
  vec3 fr=vec3(col(tCol,vUv+q*r2*.004,px).r,c.g,col(tCol,vUv-q*r2*.004,px).b);c=mix(c,fr,.8);
  if(d<1.){float z=length(vpos(vUv,d)),lum=dot(c,vec3(.3,.6,.1))*expo;
    vec3 ao=texture2D(tAO,vUv).rgb;if(useAO>.5){float a=ao.r;if(useSh>.5)c*=mix(vec3(.87,.89,.95),vec3(1.62,1.42,1.12),ao.b*(1.-smoothstep(.9,1.6,lum)));c*=mix(mix(vec3(a),vec3(1),.12+.1*(1.-a)*vec3(1.,.75,.6)),vec3(1),smoothstep(1.1,2.2,lum));}
    if(useSSR>.5){vec4 s=texture2D(tSSR,vUv);c=c*(1.-s.a*.85)+s.rgb;}
    c=mix(c,hazeC,.55*(1.-exp(-z*haze)));}
  if(useSh>.5)c+=shaftC*texture2D(tAO,vUv).g;
  if(useGlow>.5)c+=texture2D(tGlow,vUv).rgb*.085/expo;
  c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.93,.985,1.07),vec3(1.045,1.,.93),smoothstep(.04,.62,l));c=mix(vec3(l),c,1.14);c=mix(c,c*c*(3.-2.*c),.42);
  c*=1.-.62*smoothstep(.12,.62,r2)*1.;c=clamp(c,0.,1.);
  c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(h21(gl_FragCoord.xy+fract(time)*vec2(311.,173.))-.5)*.016;gl_FragColor=vec4(c,1.);}`;

/* late-afternoon sky with thin clouds */
const SKY=`precision highp float;varying vec3 vD;uniform vec3 sunD;uniform float k;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.),s=max(0.,dot(d,sunD));
  vec3 c=mix(vec3(1.,.60,.38),vec3(.93,.55,.56),smoothstep(0.,.12,y));c=mix(c,vec3(.33,.42,.68),smoothstep(.06,.38,y));c=mix(c,vec3(.10,.20,.46),smoothstep(.3,.95,y));
  c+=vec3(1.,.5,.2)*(pow(s,6.)*.35+pow(s,60.)*.8)+vec3(1.,.85,.6)*smoothstep(.9994,.9998,s)*14.;
  if(d.y>.01){vec2 p=d.xz/(d.y+.12)*1.4;float f=smoothstep(.48,.82,fbm(p*vec2(.8,1.7)+3.));c=mix(c,mix(vec3(1.,.62,.5),vec3(1.25,.95,.75),pow(s,3.)),f*.7*smoothstep(.01,.16,d.y));}
  if(d.y<0.)c=mix(c,vec3(.30,.27,.27),smoothstep(0.,-.22,d.y));
  gl_FragColor=vec4(c*k,1.);}`;

export function cinema(site,{renderer,scene,camera,sun,K}){
  const plain={render(){renderer.render(scene,camera);},on:false,use(s){scene=s;}};
  if(CAP||!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float')) return plain;
  const L=LOOK[site]||{refl:.7,haze:.005}, fy=(K?.meta?.floor?.y||0), small=Math.min(innerWidth,innerHeight)<=560;
  let on=true, forced=false, level=small?1:2, t0=0, n0=0, warm=0, W=0, H=0, S=null, sky=null; const sw=document.getElementById('cShd'); try{if(sw)on=localStorage.getItem(KEY)!=='0';}catch(e){}

  let sun0=sun.color.clone(); const sunI=sun.intensity, bias0=sun.shadow.bias, nb0=sun.shadow.normalBias, sunP=sun.position.clone(), fog0=scene.fog;
  if(L.sky){const dir=sun.position.clone().sub(sun.target.position);dir.y=Math.hypot(dir.x,dir.z)*.17;dir.normalize();
    sky=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:{sunD:{value:dir},k:{value:.8/renderer.toneMappingExposure}},
      vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p;}`,fragmentShader:SKY}));
    sky.frustumCulled=false;sky.renderOrder=-1e6;sky.raycast=()=>{};sky.visible=false;scene.add(sky);}
  const look=v=>{if(sky)sky.visible=v;if(L.sky){sun.color.copy(v?new THREE.Color(0xffb56e):sun0);const t=sun.target.position;sun.position.copy(sunP);sun.intensity=v?sunI*1.7:sunI;sun.shadow.bias=v?-.0011:bias0;sun.shadow.normalBias=v?nb0*3:nb0;if(v)sun.position.y=t.y+(sunP.y-t.y)*.5;scene.traverse(o=>{if(o.isHemisphereLight){o.userData.i??=o.intensity;o.intensity=v?o.userData.i*.4:o.userData.i;o.color.set(v?0xb9c6ff:0xffffff);}});scene.fog=v?null:fog0;}else sun.color.copy(v?sun0.clone().lerp(new THREE.Color(0xffdcb0),.45):sun0);};

  const u=v=>({value:v}), C={tCol:u(null),tDepth:u(null),P:u(camera.projectionMatrix),Pi:u(camera.projectionMatrixInverse),W:u(camera.matrixWorld),Vm:u(camera.matrixWorldInverse),px:u(new THREE.Vector2())};
  const EX=u(1), mat=(fs,un,defines={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:fs,uniforms:un,defines,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});
  const mAO=mat(AO,{...C,rad:u(.42),top:u(L.top||0),dens:u(.17/(L.top||6)),useSh:u(L.strip?1:0),useMap:u(0),tSh:u(null),shM:u(sun.shadow.matrix),strip:u(new THREE.Vector3(...(L.strip||[1,2,3]))),sunV:u(new THREE.Vector3()),
      ext:u(new THREE.Vector2(sun.shadow.camera.right-sun.shadow.camera.left,sun.shadow.camera.top-sun.shadow.camera.bottom))},{AON:12,VON:14}), mSSR=mat(SSR,{...C,fy:u(fy),refl:u(L.refl),rmax:u(L.sky?30:14)},{SSN:30,EXPO:renderer.toneMappingExposure.toFixed(3)}), mBL=mat(BLUR,{...C,tIn:u(null),dir:u(new THREE.Vector2())}),
    mDn=mat(DOWN,{tIn:u(null),px:u(new THREE.Vector2()),first:u(0),expo:EX}), mUp=mat(UP,{tIn:u(null),px:u(new THREE.Vector2())}),
    hz=(L.sky?new THREE.Color(1,.68,.52):new THREE.Color(1,.93,.82)).multiplyScalar((L.sky?.62:.6)/renderer.toneMappingExposure),
    mF=mat(FINAL,{...C,tAO:u(null),tSSR:u(null),tGlow:u(null),expo:EX,haze:u(L.haze),time:u(0),useAO:u(1),useSSR:u(1),useGlow:u(1),useSh:u(L.strip?1:0),hazeC:u(hz),shaftC:u(new THREE.Color(1,.80,.54).multiplyScalar(.62/renderer.toneMappingExposure))});
  mUp.blending=THREE.AdditiveBlending; mUp.transparent=true;
  const Q=new FullScreenQuad(mF), pass=(m,t,clear=false)=>{Q.material=m;renderer.setRenderTarget(t);if(clear)renderer.clear();Q.render(renderer);};
  const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type:THREE.HalfFloatType,depthBuffer:false,...o});
  const free=()=>{if(!S)return;S.main.depthTexture.dispose();[S.main,S.a,S.b,S.r,S.s,...S.g].forEach(t=>t.dispose());S=null;};
  function size(w,h){free();W=w;H=h;const cap=level===2?3.8e6:2.2e6,k=Math.min(1,Math.sqrt(cap/(w*h))),mw=Math.round(w*k),mh=Math.round(h*k),hw=mw/2,hh=mh/2,dt=new THREE.DepthTexture(mw,mh,THREE.UnsignedIntType);
    S={main:rt(mw,mh,{depthBuffer:true,depthTexture:dt,samples:level===2?4:2}),a:rt(hw,hh),b:rt(hw,hh),r:rt(hw,hh),s:rt(hw,hh),g:[]};for(let i=0,x=hw,y=hh;i<6&&Math.min(x,y)>6;i++,x/=2,y/=2)S.g.push(rt(x,y));}

  const box=document.createElement('label'), inp=document.createElement('input'); inp.type='checkbox';inp.id='cCine';inp.checked=on;box.append(inp,'Cinematic look'); sw?.closest('label')?.after(box);
  inp.addEventListener('change',()=>{on=forced=inp.checked;if(on&&level===0)level=1;t0=0;look(on);W=0;if(!on)free();try{localStorage.setItem(KEY,on?'1':'0');}catch(e){}});
  look(on);
  const buf=new THREE.Vector2(), sunT=new THREE.Vector3();
  /* real clock, checked every 2 seconds: below 24 frames a second first the reflections go, then the whole look, unless the person asked for it */
  document.addEventListener('visibilitychange',()=>{t0=0;});
  const lower=()=>{t0=0;if(level===2){level=1;W=0;}else if(!forced){on=false;level=0;inp.checked=false;look(false);free();}};
  const pace=()=>{if(document.hidden)return;const t=performance.now();if(!warm)warm=t;if(t-warm<1500)return;if(!t0){t0=t;n0=0;return;}n0++;if(t-t0<2000)return;const f=n0*1000/(t-t0);t0=0;if(f<24)lower();};
  return {get on(){return on;},
    /* a page with several scenes (the game): draw this one from now on */
    use(s,l){if(s===scene)return;scene=s;sun=l;sun0=(l.userData.c0??=l.color.clone());const a=mAO.uniforms,c=l.shadow.camera;a.shM.value=l.shadow.matrix;a.ext.value.set(c.right-c.left,c.top-c.bottom);look(on);t0=0;},
    render(dt=0){
      if(on)pace();if(!on)return plain.render();
      renderer.getDrawingBufferSize(buf);if(buf.x!==W||buf.y!==H)size(buf.x,buf.y);
      const ac=renderer.autoClear;renderer.setRenderTarget(S.main);renderer.render(scene,camera);renderer.autoClear=false;
      C.tCol.value=S.main.texture;C.tDepth.value=S.main.depthTexture;C.px.value.set(1/S.main.width,1/S.main.height);EX.value=renderer.toneMappingExposure;
      const x=1/S.a.width,y=1/S.a.height,bl=(s,t,ax,ay)=>{mBL.uniforms.tIn.value=s.texture;mBL.uniforms.dir.value.set(ax,ay);pass(mBL,t);};
      const a=mAO.uniforms;a.useMap.value=sun.castShadow&&sun.shadow.map?1:0;a.tSh.value=sun.shadow.map?.texture||null;a.sunV.value.setFromMatrixPosition(sun.matrixWorld).sub(sunT.setFromMatrixPosition(sun.target.matrixWorld)).transformDirection(camera.matrixWorldInverse);
      pass(mAO,S.a);bl(S.a,S.b,x,0);bl(S.b,S.a,0,y);
      if(level===2){pass(mSSR,S.r);bl(S.r,S.s,x,0);bl(S.s,S.r,0,y);}
      const g=S.g;let src=S.main;g.forEach((t,i)=>{mDn.uniforms.tIn.value=src.texture;mDn.uniforms.px.value.set(1/src.width,1/src.height);mDn.uniforms.first.value=i?0:1;pass(mDn,t);src=t;});
      for(let i=g.length-1;i>0;i--){mUp.uniforms.tIn.value=g[i].texture;mUp.uniforms.px.value.set(1/g[i].width,1/g[i].height);pass(mUp,g[i-1]);}
      const f=mF.uniforms;f.tAO.value=S.a.texture;f.tSSR.value=S.r.texture;f.useSSR.value=level===2?1:0;f.tGlow.value=g[0].texture;f.time.value=(f.time.value+dt)%64;
      pass(mF,null);renderer.autoClear=ac;}};}
