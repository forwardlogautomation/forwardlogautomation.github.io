# original soft background track: warm pad, electric-piano plucks, bass and light percussion
import numpy as np,sys
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000; rng=np.random.default_rng(3); BPM=92; BEAT=60/BPM; BAR=4*BEAT
f=lambda n:440*2**((n-69)/12)
def lp(x,c,o=2): return sosfilt(butter(o,c,fs=SR,output='sos'),x)
def hp(x,c,o=2): return sosfilt(butter(o,c,btype='high',fs=SR,output='sos'),x)
def env(n,a,d,s,r):
    t=np.arange(n)/SR; L=n/SR; e=np.minimum(1,t/a)*(s+(1-s)*np.exp(-t/d)); return e*np.clip((L-t)/r,0,1)
def pad(n,dur,bright):
    N=int(dur*SR);t=np.arange(N)/SR;out=np.zeros((2,N))
    for k,(det,p) in enumerate([(-.07,.25),(0,.5),(.07,.75)]):
        ph=rng.random()*6.28; fr=f(n+det); w=sum(np.sin(2*np.pi*fr*h*t+ph*h)/h**1.7 for h in range(1,7)); out[0]+=w*(1-p);out[1]+=w*p
    return out*env(N,.9,3,.8,1.2)*.16
def keys(n,dur,v):
    N=int(dur*SR);t=np.arange(N)/SR;fr=f(n); m=np.sin(2*np.pi*fr*2*t)*np.exp(-t*5)*1.1*v; x=np.sin(2*np.pi*fr*t+m)+.25*np.sin(2*np.pi*fr*3*t)*np.exp(-t*9)
    e=np.minimum(1,t/.006)*np.exp(-t*2.1)*np.clip((dur-t)/.08,0,1); return x*e*v
def bass(n,dur):
    N=int(dur*SR);t=np.arange(N)/SR;fr=f(n); return (np.sin(2*np.pi*fr*t)+.3*np.sin(4*np.pi*fr*t))*np.minimum(1,t/.02)*np.exp(-t*.9)*np.clip((dur-t)/.1,0,1)*.5
def kick():
    N=int(.28*SR);t=np.arange(N)/SR; return np.sin(2*np.pi*(48*t+22*(1-np.exp(-t*28))/6))*np.exp(-t*13)*.7
def shaker(v):
    N=int(.09*SR);t=np.arange(N)/SR; return hp(rng.standard_normal(N),6500)*np.minimum(1,t/.012)*np.exp(-t*48)*.10*v
def clap():
    N=int(.22*SR);t=np.arange(N)/SR; x=hp(lp(rng.standard_normal(N),5200),1100); return x*np.exp(-t*24)*.16
CH=[(50,[57,62,66,69,76]),(55,[59,62,67,71,74]),(47,[59,62,66,69,74]),(45,[57,61,64,69,71]),(50,[57,62,66,69,73]),(43,[59,62,67,69,74]),(52,[59,64,67,71,74]),(45,[57,62,64,69,73])]
PAT=[[(0,0),(.75,2),(1.5,3),(2.5,1),(3.25,4)],[(0,1),(1,3),(1.75,4),(2.5,2),(3.5,3)],[(0,0),(.5,2),(1.5,4),(2.25,3),(3,1)],[(0,2),(.75,3),(2,4),(2.75,1),(3.5,2)]]
def track(length):
    N=int((length+4)*SR);L=np.zeros((2,N)); K=np.zeros((2,N)); D=np.zeros((2,N))
    def add(B,x,t,pan=.5):
        i=max(0,int(t*SR))
        if i>=N: return
        x=np.atleast_2d(x); x=np.vstack([x*(1-pan)*1.4,x*pan*1.4]) if x.shape[0]==1 else x; n=min(x.shape[1],N-i); B[:,i:i+n]+=x[:,:n]
    bars=int(np.ceil(length/BAR))+1
    for b in range(bars):
        t=b*BAR; root,ch=CH[b%8]; left=length-t; full=2<=b and left>2.2*BAR; breakb=b%16 in(14,15)
        for n in ch[:4]: add(L,pad(n,BAR+1.1,1),t)
        if left<BAR*.6: continue
        for bt,i in PAT[(b*3+b//4)%4]:
            add(K,keys(ch[i]+(12 if (b//8)%2 and i<3 else 0),1.6,.30+.08*rng.random()),t+bt*BEAT+rng.normal(0,.004),.3+.4*rng.random())
        if b>=1: add(D,bass(root-12 if root>47 else root,BEAT*2.4),t); add(D,bass(root-12 if root>47 else root,BEAT*1.3),t+2.5*BEAT)
        if full and not breakb:
            for q in (0,2): add(D,kick(),t+q*BEAT)
            for q in (1,3): add(D,clap(),t+q*BEAT,.55)
            for q in range(8): add(D,shaker(1 if q%2 else .55),t+q*BEAT/2,.62)
    ir=rng.standard_normal((2,int(2.2*SR)))*np.exp(-np.arange(int(2.2*SR))/SR*3.0); ir=np.array([lp(hp(c,300),5200) for c in ir]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
    dl=int(.75*BEAT*SR); E=K.copy(); E[:,dl:]+=.28*K[::-1][:,:-dl]; E[:,2*dl:]+=.12*K[:,:-2*dl]
    wet=np.array([fftconvolve((E+.5*L)[c],ir[c])[:N] for c in (0,1)])
    x=np.array([lp(c,2600,1) for c in L])*.9+E*.8+D*.75+wet*.22
    x=x[:,:int(length*SR)]; n=x.shape[1]; t=np.arange(n)/SR; x*=np.minimum(1,t/1.0)*np.clip((length-t)/2.6,0,1)**1.3
    return np.tanh(x/np.abs(x).max()*1.15)*.7
if __name__=='__main__':
    import soundfile as sf
    sf.write(sys.argv[2],track(float(sys.argv[1])).T,SR)
