"""Brightness and warmth of every tile."""
from city import *; from classify import box,family,spread
def light(t):
    rgb,_=mosaic(t['x0'],t['z0'],t['x1'],t['z1']); a=rgb.astype(np.float64); L=box(a.mean(-1),1); warm=box(a[...,0]-a[...,2],1)
    L.clip(0,255).astype(np.uint8).tofile(W+'/l'+t['raster'][1:]); (warm+100).clip(0,255).astype(np.uint8).tofile(W+'/w'+t['raster'][1:])
if __name__=='__main__': spread(light,M['tiles'])
