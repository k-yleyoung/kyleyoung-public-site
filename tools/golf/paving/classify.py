"""Paved or not, for every aerial pixel near buildings. Two nets (leaf-on and leaf-off flights) learn from the mapped roads
(paved) and open ground (not paved), and drop samples they disagree with over three rounds, because the map lacks lots."""
import sys, numpy as np, cv2
from city import *
def box(a,k):
    return cv2.blur(a,(2*k+1,2*k+1),borderType=cv2.BORDER_REPLICATE)
def feats(rgb):
    a=rgb.astype(np.float64); ch=[]
    base=[a[...,i] for i in range(3)]; lum=sum(base)/3
    for k in (1,4):
        r,g,b=[box(c,k) for c in base]; s=r+g+b+3
        ch+=[(r-g)/s*30,(g-b)/s*30,np.log(s/3)]
    m=[box(c,30) for c in base]; s=sum(m)+3; far=[(m[0]-m[1])/s*30,(m[1]-m[2])/s*30,np.log(s/3)]
    ch+=[ch[i]-far[i] for i in range(3)]
    for k in (2,7): v=box(lum**2,k)-box(lum,k)**2; ch.append(np.log(np.sqrt(np.maximum(v,0))+1))
    return np.stack(ch,-1).astype(np.float32)
def erode(m,k): return box(m.astype(np.float64),k)>.999
def dilate(m,k): return box(m.astype(np.float64),k)>1e-9
def fit(X,y,w,hidden=24,steps=2500,batch=8192,seed=0):
    mu,sd=X.mean(0),X.std(0)+1e-6; Z=np.clip((X-mu)/sd,-5,5); r=np.random.default_rng(seed)
    P=[r.normal(0,.3,(Z.shape[1],hidden)),np.zeros(hidden),r.normal(0,.2,(hidden,hidden)),np.zeros(hidden),r.normal(0,.3,hidden),np.array(0.)]
    m=[np.zeros_like(p) for p in P]; v=[np.zeros_like(p) for p in P]
    for t in range(1,steps+1):
        i=r.integers(0,len(Z),batch); z=Z[i]
        A=np.tanh(z@P[0]+P[1]); B=np.tanh(A@P[2]+P[3]); q=1/(1+np.exp(-(B@P[4]+P[5])))
        g=(q-y[i])*w[i]/batch; dB=(g[:,None]*P[4])*(1-B*B); dA=(dB@P[2].T)*(1-A*A)
        for k,gr in enumerate([z.T@dA+1e-5*P[0],dA.sum(0),A.T@dB+1e-5*P[2],dB.sum(0),B.T@g,g.sum()]):
            m[k]=.9*m[k]+.1*gr; v[k]=.999*v[k]+.001*gr*gr; P[k]=P[k]-.004*(m[k]/(1-.9**t))/(np.sqrt(v[k]/(1-.999**t))+1e-8)
    return mu,sd,P
def prob(M,X):
    mu,sd,P=M; Z=np.clip((X-mu)/sd,-5,5); return 1/(1+np.exp(-(np.tanh(np.tanh(Z@P[0]+P[1])@P[2]+P[3])@P[4]+P[5])))
def family(t): return 'off' if t['file'].startswith(('downtown/','outer-south/')) else 'on'
def spread(job,tiles,n=4):
    """One picture tile after the other, over n processes."""
    from multiprocessing import get_context
    with get_context('spawn').Pool(n) as pool:
        for i,_ in enumerate(pool.imap_unordered(job,tiles,4)):
            if i%200==199: print(i+1,'of',len(tiles),flush=True)
def one(t):
    import pickle; global MODEL
    if 'MODEL' not in globals(): MODEL=pickle.load(open(W+'/model.pkl','rb'))
    (prob(MODEL[family(t)],feats(mosaic(t['x0'],t['z0'],t['x1'],t['z1'])[0]))*255).astype(np.uint8).tofile(W+'/p'+t['raster'][1:])
if __name__=='__main__':
    rng=np.random.default_rng(1); data={'on':[]}   # the leaf-off flight has its own net: classify2.py
    for t in M['tiles']:
        if family(t)=='off': continue
        rgb,sf=mosaic(t['x0'],t['z0'],t['x1'],t['z1'])
        if min(sf.shape)<70: continue
        F=feats(rgb); road=erode(sf==8,3); hard=(sf==7)|(sf==8)|(sf==9); rough=(sf==0)&~dilate(hard,8)
        dark=rgb.sum(-1)<110
        for m,lab,n in ((road&~dark,1,700),(rough,0,900)):
            idx=np.flatnonzero(m)
            if len(idx)>200: j=rng.choice(idx,min(n,len(idx))); data[family(t)].append((F.reshape(-1,F.shape[-1])[j],np.full(len(j),lab)))
    out={}
    for k,rows in data.items():
        X=np.concatenate([r[0] for r in rows]); y=np.concatenate([r[1] for r in rows]).astype(float); w=np.ones(len(y)); w[y==1]*= (y==0).sum()/max(1,(y==1).sum())
        for rnd in range(3):
            model=fit(X,y,w); p=prob(model,X); bad=((y==0)&(p>.6))|((y==1)&(p<.2))
            print(k,rnd,len(y),'neg called paved',((y==0)&(p>.5)).sum()/(y==0).sum(),'pos missed',((y==1)&(p<.5)).sum()/(y==1).sum()); w=np.where(bad,0,1.); w[y==1]*=(w[y==0].sum())/max(1,w[y==1].sum())
        out[k]=model
    import pickle; pickle.dump(out,open(W+'/model.pkl','wb'))
    spread(one,[t for t in M['tiles'] if family(t)=='on'])
