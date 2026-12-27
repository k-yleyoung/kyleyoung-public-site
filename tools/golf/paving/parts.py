"""Sidewalks sidewalk.py passes over because trees hide too much of the block: the same pale line, judged 24 m at a time.
Mown stripes, fences and the edges of lots look alike, so this only proposes: parts.json, to be looked at one by one; the
ones that are walks go into hand-walks.json under "seen". Run it after join.py. On 22 December 2026: 172 stretches in town, 80 walks."""
import json, numpy as np
import sidewalk as sw, city
def seg(L): return np.concatenate([np.c_[np.array(l,float)[:-1,:2],np.array(l,float)[1:,:2]] for l in L if len(l)>1])
HAVE=seg([w['path'] for w in json.load(open(city.W+'/walklines.json'))]+json.load(open(city.W+'/kerbside.json'))['mapped'])
def far(p):
    u,v=HAVE[:,:2],HAVE[:,2:]-HAVE[:,:2]; out=[]
    for a in p: t=np.clip(((a-u)*v).sum(1)/np.maximum((v**2).sum(1),1e-9),0,1); out.append(np.hypot(*(a-u-v*t[:,None]).T).min())
    return np.array(out)
WIN=24; res=[]
for r in json.load(open(city.W+'/ridges.json')):
    if not 2<=r['d']<=9 or r['name'].startswith(('US ','MO ','Liv ')): continue
    p=np.array(r['line'],float); c=np.r_[0,np.hypot(*np.diff(p,axis=0).T).cumsum()]; t=np.arange(0,c[-1],1.)
    if len(t)<WIN: continue
    q=np.c_[np.interp(t,c,p[:,0]),np.interp(t,c,p[:,1])]; g=np.gradient(q,axis=0); g/=np.hypot(*g.T)[:,None]+1e-9; n=np.c_[-g[:,1],g[:,0]]
    O=np.arange(-6,7)/3; P=q[None]+n[None]*O[:,None,None]; b,gr,s=sw.look(P[...,0],P[...,1],None); C=np.array([(b[k-1]+b[k]+b[k+1])/3-np.fmax(b[k-4],b[k+4]) for k in (4,5,6,7,8)]); C=np.nan_to_num(C,nan=-9)
    ker=np.ones(9)/9; C=np.array([np.convolve(np.pad(x,4,mode='edge'),ker,'valid') for x in C]); best=C.max(0); show=(best>6)&~np.isin(s[6],(7,8,9)); free=far(q)>1.8; ok=show&free
    w=np.convolve(np.pad(ok.astype(float),WIN//2,mode='constant'),np.ones(WIN)/WIN,'valid')[:len(ok)]; on=w>=.75; i=0
    while i<len(on):
        if not on[i]: i+=1; continue
        j=i
        while j<len(on) and on[j]: j+=1
        a,e=max(0,i-WIN//2+4),min(len(on)-1,j+WIN//2-4)
        while a<e and not ok[a]: a+=1
        while e>a and not ok[e]: e-=1
        if e-a>=22:
            k=np.r_[np.arange(a,e,6),e]; line=q[k].round(1).tolist(); g1=sw.sides({'line':line,'side':r['side'],'d':r['d']})
            res.append({'name':r['name'],'side':r['side'],'d':r['d'],'len':int(e-a),'share':round(float(ok[a:e+1].mean()),2),'mean':round(float(best[a:e+1].mean()),1),'green':[round(float(v),1) for v in g1],'line':line})
        i=j
json.dump(res,open(city.W+'/parts.json','w')); G=[r for r in res if min(r['green'])>1]
print(len(res),'stretches',sum(r['len'] for r in res),'m; green on both sides',len(G),sum(r['len'] for r in G),'m')
