"""Second pass for the leaf-off flight: local features only, hand labels first, mapped roads and far lawn as weak labels."""
import pickle, sys
from city import *; from classify import box,fit,prob,erode,dilate,family
from labels import PAVED,GRASS
def feats2(rgb):
    a=rgb.astype(np.float64); ch=[]; B=[a[...,i] for i in range(3)]
    def tone(k):
        r,g,b=[(box(c,k) if k else c) for c in B]; s=r+g+b+3; return [(r-g)/s*30,(g-b)/s*30,np.log(s/3)]
    t1=tone(1); t3=tone(3); t12=tone(12); ch+=tone(0)+t1+t3+[t1[i]-t12[i] for i in range(3)]
    lum=sum(B)/3
    for k in (1,3,8): ch.append(np.log(np.sqrt(np.maximum(box(lum**2,k)-box(lum,k)**2,0))+1))
    return np.stack(ch,-1).astype(np.float32)
if __name__=='__main__':
    rng=np.random.default_rng(2); X=[];Y=[];Q=[]
    for lab,rects in ((1,PAVED),(0,GRASS)):
        for x0,z0,x1,z1 in rects:
            F=feats2(mosaic(x0-10,z0-10,x1+10,z1+10)[0])[30:-30,30:-30].reshape(-1,15); j=rng.permutation(len(F))[:600]
            X.append(F[j]);Y.append(np.full(len(j),lab));Q.append(np.full(len(j),6.*min(1,250/len(j)*1.5)))
    print('hand',sum(map(len,X)))
    for t in M['tiles']:
        if family(t)!='off' or min(t['w'],t['h'])<70: continue
        rgb,sf=mosaic(t['x0'],t['z0'],t['x1'],t['z1']); F=feats2(rgb); road=erode(sf==8,3)&(rgb.sum(-1)>230); rough=(sf==0)&~dilate((sf>=7),24)
        for m,lab,n in ((road,1,250),(rough,0,350)):
            i=np.flatnonzero(m)
            if len(i)>200: j=rng.choice(i,min(n,len(i))); X.append(F.reshape(-1,15)[j]);Y.append(np.full(len(j),lab));Q.append(np.full(len(j),.5))
    X=np.concatenate(X);y=np.concatenate(Y).astype(float);w=np.concatenate(Q); hand=w>.5; w0=w.copy()
    for rnd in range(3):
        m=fit(X,y,w,hidden=28,steps=2200); p=prob(m,X); print(rnd,'hand right',(((p>.5)==(y>.5))[hand]).mean(),'weak neg paved',(p[(y==0)&~hand]>.5).mean(),'road missed',(p[(y==1)&~hand]<.5).mean(),flush=True)
        w=np.where(~hand&(((y==0)&(p>.55))|((y==1)&(p<.25))),0,w0)
    pickle.dump(m,open(W+'/model2.pkl','wb'))
