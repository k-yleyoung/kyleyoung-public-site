"""Paved share of the ground within 12 m of buildings: aerial against the game, before and after the survey. Only ground the aerial shows: no shadow, and leaf-off tiles."""
import json, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
B=os.environ.get('PAVING_DIR','/tmp/paving')+'/'; A=json.load(open(B+'before/world.json')); N=json.load(open(B+'after/world.json')); R=36
HOME={'house','garage','shed','carport'}; G={}
def add(k,m,p,s0,s1):
    n=int(m.sum()); 
    if not n: return
    g=G.setdefault(k,np.zeros(8)); q=p[m]; a=s0[m]; b=s1[m]; g+= [n,q.sum(),a.sum(),b.sum(),(q&a).sum(),(q&b).sum(),(b&~a).sum(),(b&~a&q).sum()]
for t,u in zip(A['tiles'],N['tiles']):
    off=t['file'].startswith(('downtown/','outer-south/')); w,h=t['w'],t['h']; rd=lambda d,k:np.fromfile(f"{B}before/{k}{t['raster'][1:]}",np.uint8).reshape(h,w)
    l=rd('w','l'); wm=rd('w','w').astype(int)-100; p=rd('w','p')>127; 
    if off: p|=(l<=120)&(((l>=84)&(wm<=-14))|((l>=70)&(wm<=-19)))
    s0=rd('w','s'); s1=np.fromfile(f"{B}after/{u['raster']}",np.uint8).reshape(h,w); g0=(s0==7)|(s0==8); g1=(s1==7)|(s1==8); lit=l>78
    im={True:Image.new('L',(w+2*R,h+2*R),0),False:Image.new('L',(w+2*R,h+2*R),0)}; hit=0
    for b in A['buildings']:
        q=[((x-t['x0'])*3+R,(z-t['z0'])*3+R) for x,z in b['poly']]
        if all(x<0 or x>w+2*R or z<0 or z>h+2*R for x,z in q): continue
        hit=1; ImageDraw.Draw(im[b['kind'] in HOME]).polygon(q,fill=255)
    if not hit: continue
    near={k:np.asarray(v.filter(ImageFilter.BoxBlur(R)))[R:-R,R:-R]>0 for k,v in im.items()}; solid=(np.asarray(im[True])[R:-R,R:-R]>0)|(np.asarray(im[False])[R:-R,R:-R]>0)
    X=t['x0']+(np.arange(w)+.5)/3; Z=(t['z0']+(np.arange(h)+.5)/3)[:,None]; core=(X>-30)&(X<420)&(Z>1500)&(Z<2060)
    ok=lit&~solid&(s0!=6); biz=near[False]&ok; home=near[True]&~near[False]&ok; tag='leaf-off' if off else 'leaf-on'
    add(tag+' downtown core',biz&core,p,g0,g1); add(tag+' other business, church, school',biz&~core,p,g0,g1); add(tag+' houses',home&~core,p,g0,g1)
for k,(n,q,a,b,qa,qb,new,ok) in sorted(G.items()): print(f"{k:42s} {n/9:9.0f} m2  aerial {q/n:.1%}  game before {a/n:.1%} after {b/n:.1%} | aerial paving the game has: {qa/q:.1%} -> {qb/q:.1%} | new paving the aerial confirms {ok/max(new,1):.1%}")
