"""Helpers: read the exported map (export.mjs) and mosaic any rectangle of aerial and surface codes at 3 px/m."""
import gzip, json, os
import numpy as np
from PIL import Image, ImageDraw
W=os.environ.get('PAVING_DIR','/tmp/paving')+'/before'
G=os.path.dirname(os.path.abspath(__file__))+'/../../../public/golf/data2/'
M=json.load(open(W+'/world.json')); PX=3
# The picture lies a little beside the road map (shift.py): a place in the game is looked up that much farther east and south.
_s=os.path.dirname(os.path.abspath(__file__))+'/shift.json'; SHIFT=json.load(open(_s)) if os.path.exists(_s) and not os.environ.get('PAVING_RAW') else {}
for t in M['tiles']:
    if t.get('photoZ') is None: t['photoZ']=t['row']*256-1900
    e,s=SHIFT.get(t['file'],(0,0)); t['photoX']-=e; t['photoZ']-=s
leaf_off=lambda t: t['file'].startswith(('downtown/','outer-south/'))
def tile_at(x,z): return min(M['tiles'],key=lambda t:max(t['x0']-x,x-t['x1'],0)+max(t['z0']-z,z-t['z1'],0))
def to_game(path):   # a line drawn on the picture
    out=[]
    for x,z in path: e,s=SHIFT.get(tile_at(x,z)['file'],(0,0)); out.append([round(x-e,2),round(z-s,2)])
    return out
def patch(t,a0,b0,n,m):
    """n by m pixels of a tile's picture from (a0, b0) on; past its edge the last pixels go on."""
    ph=tile_rgb(t); px,py=int(round((a0-t['photoX'])*PX)),int(round((b0-t['photoZ'])*PX))
    if px>=0 and py>=0 and px+n<=ph.shape[1] and py+m<=ph.shape[0]: return ph[py:py+m,px:px+n]
    return ph[np.clip(np.arange(py,py+m),0,ph.shape[0]-1)[:,None],np.clip(np.arange(px,px+n),0,ph.shape[1]-1)]
_im={}
def raster(f):   # the exports may lie compressed
    p=f'{W}/{f}'; return np.fromfile(p,np.uint8) if os.path.exists(p) else np.frombuffer(gzip.open(p+'.gz').read(),np.uint8)
def tile_rgb(t):
    f=t['file']
    if f not in _im:
        if len(_im)>60: _im.clear()
        im=Image.open(G+f).convert('RGB'); s=int(round(t['size']*PX)); 
        _im[f]=np.asarray(im if im.size==(s,s) else im.resize((s,s),Image.BILINEAR))
    return _im[f]
def mosaic(x0,z0,x1,z1):
    w,h=int(round((x1-x0)*PX)),int(round((z1-z0)*PX)); rgb=np.zeros((h,w,3),np.uint8); sf=np.full((h,w),255,np.uint8)
    for t in M['tiles']:
        a0,a1=max(x0,t['x0']),min(x1,t['x1']); b0,b1=max(z0,t['z0']),min(z1,t['z1'])
        if a1<=a0 or b1<=b0: continue
        dx,dy=int(round((a0-x0)*PX)),int(round((b0-z0)*PX)); n,m=int(round((a1-a0)*PX)),int(round((b1-b0)*PX))
        n=min(n,w-dx); m=min(m,h-dy)
        blk=patch(t,a0,b0,n,m); rgb[dy:dy+blk.shape[0],dx:dx+blk.shape[1]]=blk
        s=raster(t['raster']).reshape(t['h'],t['w']); sx,sy=int(round((a0-t['x0'])*PX)),int(round((b0-t['z0'])*PX))
        blk=s[sy:sy+m,sx:sx+n]; sf[dy:dy+blk.shape[0],dx:dx+blk.shape[1]]=blk
    return rgb,sf
def overlay(x0,z0,x1,z1,scale=1,extra=None,rows=False):
    rgb,sf=mosaic(x0,z0,x1,z1); a=rgb.astype(np.float32)
    for code,col,k in ((7,(60,140,255),.45),(8,(255,60,60),.35),(9,(255,255,0),.25)):
        m=sf==code; a[m]=a[m]*(1-k)+np.array(col)*k
    A=Image.fromarray(rgb); B=Image.fromarray(a.astype(np.uint8)); d=ImageDraw.Draw(B)
    P=lambda p:[((x-x0)*PX,(z-z0)*PX) for x,z in p]
    for b in M['buildings']:
        if any(x0<x<x1 and z0<z<z1 for x,z in b['poly']): d.line(P(b['poly']+b['poly'][:1]),fill=(255,255,0),width=1)
    t=np.array(M['trees']).reshape(-1,5); t=t[(t[:,0]>x0)&(t[:,0]<x1)&(t[:,1]>z0)&(t[:,1]<z1)]
    for x,z,*_ in t: d.ellipse([(x-x0)*PX-3,(z-z0)*PX-3,(x-x0)*PX+3,(z-z0)*PX+3],outline=(0,255,0))
    if extra: extra(d,P)
    for im in (A,B):
        g=ImageDraw.Draw(im); s=20 if x1-x0<200 else 50
        for x in range(int(x0//s*s)+s,int(x1),s): g.line([((x-x0)*PX,0),((x-x0)*PX,6)],fill=(255,255,255)); g.text(((x-x0)*PX+2,0),str(x),fill=(255,255,255))
        for z in range(int(z0//s*s)+s,int(z1),s): g.line([(0,(z-z0)*PX),(6,(z-z0)*PX)],fill=(255,255,255)); g.text((2,(z-z0)*PX+1),str(z),fill=(255,255,255))
    if scale!=1: A,B=[m.resize((int(m.width*scale),int(m.height*scale)),Image.LANCZOS) for m in (A,B)]
    return A,B
def side(A,B,out,q=85):
    s=Image.new('RGB',(A.width+B.width+6,A.height)); s.paste(A,(0,0)); s.paste(B,(A.width+6,0)); s.save(out,quality=q); print(out,s.size)
if __name__=='__main__':
    import sys; x0,z0,x1,z1=map(float,sys.argv[1:5]); side(*overlay(x0,z0,x1,z1,float(sys.argv[6]) if len(sys.argv)>6 else 1),sys.argv[5])
