# finish.py <shot> [t,t,..] : finished frames of one shot -> fr24/<shot>/NNNN.jpg (or stills in /tmp)
from mix import *
import time
META=json.load(open(B+'meta.json'))
MOVE=dict(  # zoom start, zoom end, pan x, pan y (parts of the picture) over the shot
 w1=(1.03,1.10,.012,.004),w2=(1.10,1.04,-.012,0),w3=(1.03,1.09,.01,-.004),w4=(1.11,1.04,.015,.01),w5=(1.03,1.10,-.012,.006),p1=(1.03,1.10,.01,0),p2=(1.04,1.11,-.006,.0),p3=(1.10,1.04,.01,.01),p4=(1.03,1.09,-.012,0),p5=(1.09,1.03,.015,0),
 t1=(1.03,1.10,.012,.004),t2=(1.04,1.11,-.008,.004),t3=(1.03,1.12,.004,.004),t4=(1.10,1.04,-.014,0),t5=(1.03,1.10,.014,.004),a1=(1.03,1.10,0,-.012),a2=(1.04,1.10,0,-.012),a3=(1.04,1.10,.006,.004),a4=(1.10,1.04,-.01,0),a5=(1.03,1.11,.006,-.004))
EXPO=dict(a5=-.75,w4=-.5,p1=-.3)
def q4(a,s): return cv2.GaussianBlur(cv2.resize(a,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),s)
class Look:
    def __init__(s,sh):
        m=META[sh.id]; s.cpu=view('AgX - Medium High Contrast',EXPO.get(sh.id,-.12)); z=np.minimum(sh.bz,120.)[...,None]; s.hz=(1-np.exp(-z/150.)).astype(np.float32); s.hc=np.float32([.62,.56,.48])*.55
        lum=cv2.resize(sh.bg.max(2),(W//4,H//4),interpolation=cv2.INTER_AREA); br=np.clip(lum-.8,0,3); L_=130; ray=np.zeros_like(br); 
        for k in range(26): u=k/25*L_; ray+=cv2.warpAffine(br,np.float32([[1,0,m['dx']*u],[0,1,m['dy']*u]]),(W//4,H//4))*(1-k/25)**1.3
        ray=cv2.GaussianBlur(ray/26,(0,0),5); s.ray=cv2.resize(ray,(W,H))[...,None]*np.float32([1.,.80,.56])*(.05+.13*max(0,m['toward']))
        y,x=np.mgrid[0:H,0:W].astype(np.float32); r=np.hypot((x-W/2)/(W/2),(y-H/2)/(H/2)); s.vig=(255*(1-.30*np.clip(r-.35,0,2)**1.9)).clip(0,255).astype(np.uint8); s.vig=cv2.merge([s.vig]*3)
        g=np.random.default_rng(3); s.gr=[cv2.GaussianBlur(g.normal(0,1,(H+64,W+64)).astype(np.float32),(0,0),.75) for _ in range(5)]; s.gr=[np.clip(128+a/a.std()*4.2,0,255).astype(np.uint8) for a in s.gr]
        # colour: cooler shadows, warmer lights, a little more colour
        i=np.arange(256)/255.; sc=lambda i:i+.045*np.sin(2*np.pi*(i-.5))*.9*-1*-1; b=sc(i); R=b+.018*np.sin(np.pi*b)*(b*1.6-.35); G_=b+.002*np.sin(np.pi*b); B_=b-.030*(b-.40)*np.sin(np.pi*b)*2; s.lut=np.dstack([np.clip(c*255,0,255) for c in (R,G_,B_)]).astype(np.uint8).reshape(256,1,3)
    def __call__(s,img,t,n,id,seed):
        img+= (s.hc-img)*s.hz*.55; img+=s.ray; b=cv2.resize(np.maximum(0,img-1.1).clip(0,6),(W//4,H//4),interpolation=cv2.INTER_AREA); gl=cv2.GaussianBlur(b,(0,0),3)*.10+cv2.GaussianBlur(b,(0,0),16)*.07; img+=cv2.resize(gl,(W,H)); im=np.ascontiguousarray(img); s.cpu.applyRGB(im); im=np.clip(im*255+.5,0,255).astype(np.uint8)
        im=cv2.LUT(im,s.lut); g=cv2.cvtColor(cv2.cvtColor(im,cv2.COLOR_RGB2GRAY),cv2.COLOR_GRAY2RGB); im=cv2.addWeighted(im,1.14,g,-.14,0)
        z0,z1,px,py=MOVE[id]; u=t/max(1,n-1); z=z0*(z1/z0)**u; T=t/24; hx=2.6*math.sin(T*1.9+seed)+1.5*math.sin(T*4.3+2*seed)+.6*math.sin(T*9.1+seed); hy=2.2*math.sin(T*1.6+3+seed)+1.3*math.sin(T*3.7+seed)+.5*math.sin(T*8.3); a=math.radians(.05*math.sin(T*1.3+seed)); c,sn=z*math.cos(a),z*math.sin(a)
        cx=W/2+(u-.5)*px*W+hx; cy=H/2+(u-.5)*py*H+hy; lx=W/2-W/2/z; cx=min(max(cx,W/2-lx+3),W/2+lx-3); ly=H/2-H/2/z; cy=min(max(cy,H/2-ly+3),H/2+ly-3); M=np.float32([[c,-sn,W/2-c*cx+sn*cy],[sn,c,H/2-sn*cx-c*cy]]); im=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        sh=cv2.GaussianBlur(im,(0,0),1.1); im=cv2.addWeighted(im,1.35,sh,-.35,0); im=cv2.multiply(im,s.vig,scale=1/255.); k=int(t*7+seed*3); gr=s.gr[k%5]; oy,ox=(k*37)%64,(k*53)%64; g=cv2.cvtColor(gr[oy:oy+H,ox:ox+W],cv2.COLOR_GRAY2RGB); return cv2.addWeighted(im,1,g,.36,-128*.36)
if __name__=='__main__':
    id=sys.argv[1]; s=Shot(id); lk=Look(s); seed=sum(map(ord,id))%7; 
    if len(sys.argv)>2:
        for t in map(int,sys.argv[2].split(',')): t0=time.time(); im=lk(s.frame(t),t,s.nf,id,seed); cv2.imwrite(f'/tmp/f_{id}_{t}.jpg',im[...,::-1],[1,93]); print(id,t,round(time.time()-t0,2),'s')
    else:
        o=B+f'fr24/{id}/'; os.makedirs(o,exist_ok=True); t0=time.time()
        for t in range(s.nf): cv2.imwrite(f'{o}{t:04d}.jpg',lk(s.frame(t),t,s.nf,id,seed)[...,::-1],[1,94])
        print('PV film',id,s.nf,round(time.time()-t0),'s',flush=True)
