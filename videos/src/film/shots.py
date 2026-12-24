M="const m=(a,b)=>a.map((v,i)=>v+(b[i]-v)*u);"
def mv(p0,p1,t0,t1,f=45): return "(u,s)=>{%sreturn {p:m(%s,%s),t:m(%s,%s),f:%s}}"%(M,p0,p1,t0,t1,f)
SIGN="""()=>{const v=__v;v.scene.traverse(o=>{if(o.isMesh&&o.material.name==='Sign'&&!o.material.userData.r){const m=o.material,i=m.map.image,c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);g.fillStyle='#171717';g.fillRect(0,72,1536,567);g.fillStyle='#f5f6f3';g.textAlign='center';g.textBaseline='middle';g.font='800 236px Montserrat,sans-serif';g.fillText('WHEEL',768,226);g.fillText('SORTER',768,470);const t=m.map.clone();t.image=c;t.needsUpdate=true;m.map=t;if(m.emissiveMap)m.emissiveMap=t;m.needsUpdate=true;m.userData.r=1;}});}"""
SH=[
 # wheel sorter
 dict(id='w1',site='jifee',pre=70,sec=4.6,js=SIGN,cam=mv([-2.9,4.3,6.9],[-1.0,3.5,5.7],[8.0,.6,-.4],[8.8,.7,-.4])),
 dict(id='w2',site='elgini',pre=70,sec=5.1,cam=mv([-2.5,1.95,-2.6],[-1.75,1.8,-2.35],[1.4,.95,0],[2.0,.95,.05])),
 dict(id='w3',site='jifee',pre=95,sec=5.1,js=SIGN,cam=mv([2.5,2.0,3.9],[3.7,1.85,3.3],[5.8,1.6,.15],[5.95,1.5,.1])),
 dict(id='w4',site='jifee',pre=120,sec=5.6,js=SIGN.replace('()=>{','()=>{__v.ev("pph=3800");',1),cam=mv([9.4,2.35,-1.5],[11.6,2.25,-1.4],[11.6,1.0,.05],[13.8,1.0,.05],50)),
 dict(id='w5',site='jifee',pre=150,sec=5.1,js=SIGN,cam=mv([28.8,2.7,3.3],[25.4,2.25,3.0],[18.5,.8,-.2],[17.0,.75,-.2])),
 # putwall
 dict(id='p1',site='gdex',pre=100,sec=4.6,cam=mv([-6.0,3.6,6.9],[-4.5,2.9,6.2],[.1,.8,.3],[.2,.95,.4])),
 dict(id='p2',site='gdex',pre=120,sec=5.1,cam=mv([2.35,1.9,4.1],[1.6,1.85,3.75],[.0,1.2,1.5],[-.1,1.2,1.4])),
 dict(id='p3',site='gdex',pre=140,sec=5.6,cam=mv([-1.10,1.74,1.74],[-.92,1.52,1.6],[.1,.95,.45],[.15,.95,.4],52)),
 dict(id='p4',site='gdex',pre=170,sec=5.1,cam=mv([4.7,1.75,3.5],[3.7,1.6,2.9],[1.8,1.0,.6],[1.7,1.0,.6])),
 dict(id='p5',site='gdex',pre=230,sec=5.1,cam=mv([1.8,1.75,-6.3],[-.4,1.65,-5.6],[.3,1.35,0],[-.1,1.35,0])),
 # t-sort + 3d sorter
 dict(id='t1',site='snt',pre=100,sec=4.6,cam=mv([4.2,6.4,19.6],[7.2,5.4,18.0],[11.0,.8,9.4],[11.8,.9,9.3])),
 dict(id='t2',site='snt',pre=115,sec=5.1,cam=mv([4.0,2.5,14.0],[3.3,2.2,13.0],[.9,1.2,9.4],[.9,1.15,9.3])),
 dict(id='t3',site='snt',pre=130,sec=5.6,cam=mv([2.6,1.75,11.0],[7.6,1.65,10.95],[7.4,.95,9.3],[12.4,.95,9.3],48)),
 dict(id='t4',site='snt',pre=150,sec=5.6,cam=mv([19.4,3.2,5.9],[17.2,2.8,6.2],[16.4,1.15,10.6],[15.3,1.15,10.6])),
 dict(id='t5',site='snt',pre=170,sec=5.1,cam=mv([7.0,1.8,13.4],[8.8,1.6,12.9],[10.6,.7,10.3],[12.0,.75,10.2])),
 # airrob
 dict(id='a1',site='jaya-grocer',pre=100,sec=4.6,cam=mv([2.2,1.7,11.9],[3.6,1.75,11.2],[9.6,3.6,2.7],[10.4,4.4,2.6],62)),
 dict(id='a2',site='snt',pre=100,sec=5.6,until="()=>{const A=ev('AR')[1];return A.tote&&A.step==='move'&&A.y<1.3&&A.ty>1.8}",js="()=>__v.scene.traverse(o=>{if(o.isDirectionalLight){o.castShadow=false;o.intensity*=.45;}})",cam="(u,s)=>{const A=ev('AR')[1],X=-48.2,Z=18.1;s.x=s.x===undefined?A.x:s.x+(A.x-s.x)*.12;s.y=s.y===undefined?A.y:s.y+(A.y-s.y)*.12;const e=A.a?3.075:1.025;return {p:[X+s.x+2.1,s.y+.75,Z+e-.12],t:[X+s.x,s.y+.12,Z+e],f:52}}"),
 dict(id='a3',site='jaya-grocer',pre=100,sec=5.6,until="()=>{const A=ev('AR')[1];return A.job&&A.phase===7&&A.tote&&Math.abs(A.x-A.job.x)<.5&&A.y<1.3}",cam="(u,s)=>{const A=ev('AR')[1];if(s.x===undefined)s.x=A.job?A.job.x:A.x;return {p:[s.x+.93-.12*u,.8,4.86],t:[s.x-.2,.06,3.72],f:62}}"),
 dict(id='a4',site='jaya-grocer',pre=140,sec=5.1,until="()=>ev('BOTS').some(b=>b.tote&&Math.abs(b.z-6.62)<.05&&b.x>5.4&&b.x<6.2)",cam="(u,s)=>{const B=ev('BOTS');if(!s.b)s.b=B.find(b=>b.tote&&Math.abs(b.z-6.62)<.05&&b.x>5.4&&b.x<6.2)||B[0];s.x=s.x===undefined?s.b.x:Math.max(s.x,s.b.x);return {p:[s.x+1.7,1.05,8.3-.2*u],t:[s.x+.15,.42,6.5],f:46}}"),
 dict(id='a5',site='jaya-grocer',pre=170,sec=5.1,until="()=>ev('BOTS').some(b=>b.state==='pick')",cam=mv([-1.0,2.1,7.25],[-.45,2.0,7.1],[1.6,1.2,6.0],[1.6,1.22,6.0],46)),
]
