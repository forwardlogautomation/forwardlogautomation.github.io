# puts the moving parts on the still set, fills the frames in between, then lens, light and colour like a film camera
import numpy as np,cv2,ctypes,json,glob,os,sys,math,OpenEXR,PyOpenColorIO as ocio
cv2.setNumThreads(1); B=os.environ.get('WORK',os.getcwd()).rstrip('/')+'/'; L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'splat.so')); fp=lambda a:a.ctypes.data_as(ctypes.POINTER(ctypes.c_float)); W,H=1920,1080; K=1.5
CFG=ocio.Config.CreateFromFile(os.environ['BLENDER_OCIO'])
def view(look,exp):
    t=ocio.GroupTransform(); t.appendTransform(ocio.ExponentTransform([1,1,1,1])); t=ocio.GroupTransform(); t.appendTransform(ocio.MatrixTransform.Scale([2**exp]*3+[1])); t.appendTransform(ocio.LookTransform(src='Linear Rec.709',dst='Linear Rec.709',looks=look,skipColorSpaceConversion=False)) if look else None
    t.appendTransform(ocio.DisplayViewTransform(src='Linear Rec.709',display='sRGB',view='AgX')); return CFG.getProcessor(t).getOptimizedCPUProcessor(ocio.BIT_DEPTH_F32,ocio.BIT_DEPTH_F32,ocio.OPTIMIZATION_DEFAULT)
def exr(fn):
    f=OpenEXR.File(fn,separate_channels=True); d={}
    for p in f.parts:
        for k,v in p.channels.items(): d['.'.join(k.split('.')[1:])]=v.pixels
    r={'c':np.dstack([d['Combined.'+c] for c in 'RGB']).astype(np.float32),'z':d['Depth.Z'].astype(np.float32),'a':d['Combined.A'].astype(np.float32)}
    if 'Vector.X' in d: r['v']=np.dstack([d['Vector.'+c] for c in 'XYZW']); 
    if 'Object Index.X' in d: r['i']=(d['Object Index.X']>.5).astype(np.float32)
    return r
DW,DH=512,288
SP,SN=(1,-1),(-1,1)    # signs of the motion pass: to the frame before, to the frame after (image axes, y down)
class Shot:
    def __init__(s,id):
        s.id=id; s.dir=f'{B}sc/{id}/ex/'; b=exr(s.dir+'bg.exr'); s.bg=np.ascontiguousarray(b['c']); s.bz=np.minimum(b['z'],1e3); s.bzc=np.ascontiguousarray(s.bz); s.lod=cv2.resize(s.bg,(DW,DH),interpolation=cv2.INTER_AREA); s.nf=len(json.load(open(f'{B}sc/{id}/d.json'))['F']); s.cache={}
        s.fr=sorted({int(os.path.basename(f)[1:5]) for f in glob.glob(s.dir+'m*.json')}); s.zref=float(np.median(s.bz))
    def files(s,tag,f):
        for fn in sorted(glob.glob(f'{s.dir}{tag}{f:04d}_*.json')): yield json.load(open(fn)),exr(fn[:-5]+'.exr')
    def place(s,b,w,h,W0,H0): x0=int(b[0]*W0+1e-4); y0=H0-int(b[1]*H0+1e-4)-h; return max(0,min(W0-w,x0)),max(0,min(H0-h,y0))
    def light(s,f):   # light and shadow that the moving parts put on the still set (small picture, drawn soft)
        if ('d',f) in s.cache: return s.cache['d',f]
        W0,H0=DW,DH; out=np.zeros((H0,W0,3),np.float32)
        for b,e in s.files('d',f):
            h,w=e['z'].shape; x0,y0=s.place(b,w,h,W0,H0); lo=s.lod[y0:y0+h,x0:x0+w]; m=e['i']; d=e['c']-lo; free=1-cv2.dilate(m,np.ones((3,3),np.uint8)); g=lambda a:cv2.GaussianBlur(a,(0,0),1.1); den=np.maximum(g(free),1e-3)[...,None]; D=g(d*free[...,None])/den
            th=.07*cv2.blur(lo,(5,5))+.004; D=np.sign(D)*np.maximum(0,np.abs(D)-th); D*=np.clip(cv2.GaussianBlur(free,(0,0),2.)*3,0,1)[...,None]
            wy=np.minimum(np.arange(h)+1 if y0>0 else np.full(h,99),np.arange(h)[::-1]+1 if y0+h<H0 else np.full(h,99)); wx=np.minimum(np.arange(w)+1 if x0>0 else np.full(w,99),np.arange(w)[::-1]+1 if x0+w<W0 else np.full(w,99)); D*=(np.clip(wy/7,0,1)[:,None]*np.clip(wx/7,0,1)[None])[...,None].astype(np.float32); out[y0:y0+h,x0:x0+w]=D
        s.cache['d',f]=out; return out
    def load(s,f):    # the moving parts, cut out exactly, with their motion and distance
        if f in s.cache: return s.cache[f]
        out=[]
        for b,e in s.files('m',f):
            h,w=e['z'].shape; x0,y0=s.place(b,w,h,1280,720); a=e['a']; 
            if a.max()<.01: continue
            z=e['z']; hit=((z<1e6)&(a>.02)).astype(np.float32); k3=lambda q:cv2.blur(q,(3,3)); q=np.maximum(k3(hit),1e-4); ring=hit==0
            v=e['v']*hit[...,None]; vb=np.dstack([k3(v[...,k])/q for k in range(4)]); z=np.where(hit>0,z,0).astype(np.float32); zb=k3(z)/q; v=np.where(ring[...,None],vb,v).astype(np.float32); z=np.where(ring,np.where(q>1e-3,zb,1e3),z).astype(np.float32)
            Ww,Hh=int(round(w*K)),int(round(h*K)); up=lambda A,i=cv2.INTER_LINEAR:np.ascontiguousarray(cv2.resize(A.astype(np.float32),(Ww,Hh),interpolation=i)); al=np.clip(up(a,cv2.INTER_CUBIC),0,1); c=np.maximum(0,up(e['c'],cv2.INTER_CUBIC))/np.maximum(al,.02)[...,None]; al[al<.02]=0
            out.append(dict(x=int(round(x0*K)),y=int(round(y0*K)),c=np.ascontiguousarray(c.astype(np.float32)),m=np.ascontiguousarray(al.astype(np.float32)),z=up(z,cv2.INTER_NEAREST),vp=np.ascontiguousarray(up(v[...,:2]*np.float32([SP[0]*K,SP[1]*K]))),vn=np.ascontiguousarray(up(v[...,2:]*np.float32([SN[0]*K,SN[1]*K])))))
        s.cache[f]=out
        for k in [k for k in s.cache if not isinstance(k,tuple) and k<f-7]: del s.cache[k]
        for k in [k for k in s.cache if isinstance(k,tuple) and k[1]<f-7]: del s.cache[k]
        return out
    def put(s,acc,wa,bx,key,k,gain): h,w=bx['m'].shape; L.splat(fp(bx['c']),fp(bx['m']),fp(bx[key]),fp(bx['z']),h,w,ctypes.c_float(k),ctypes.c_float(gain),ctypes.c_float(s.zref),fp(acc),fp(wa),H,W,bx['x'],bx['y'])
    def frame(s,t,blur=.22):
        a=max([f for f in s.fr if f<=t],default=s.fr[0]); b=min([f for f in s.fr if f>=t],default=s.fr[-1]); acc=np.zeros((H,W,5),np.float32); subs=[blur*(k/3) for k in range(-3,4)]; g=1/len(subs); w1=np.zeros((H,W),np.float32); w2=w1.copy()
        if a==b:
            D=s.light(a)
            for bx in s.load(a):
                for k in subs: s.put(acc,w1,bx,'vn' if k>0 else 'vp',abs(k),g)
        else:
            u=(t-a)/(b-a); D=s.light(a)*(1-u)+s.light(b)*u
            for f,ww,key,dist in ((a,w1,'vn',t-a),(b,w2,'vp',b-t)):
                sg=1 if key=='vn' else -1
                for bx in s.load(f):
                    for k in subs: s.put(acc,ww,bx,key,dist+sg*k,g)
        img=s.bg+cv2.resize(D,(W,H),interpolation=cv2.INTER_LINEAR); wa=np.maximum(w1,w2); np.maximum(img,s.bg*.12,out=img); o=np.empty((H,W),np.float32); L.occ(fp(acc),fp(s.bzc),fp(o),H*W); o=np.ascontiguousarray(cv2.GaussianBlur(o,(0,0),.75)); L.over(fp(img),fp(acc),fp(np.ascontiguousarray(wa)),fp(o),H*W); return img
