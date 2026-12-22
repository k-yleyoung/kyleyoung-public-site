import sys,pickle; from city import *; from classify2 import *
m=pickle.load(open(W+'/model2.pkl','rb')); k,n=int(sys.argv[1]),int(sys.argv[2])
for i,t in enumerate([t for t in M['tiles'] if family(t)=='off']):
    if i%n==k: (prob(m,feats2(mosaic(t['x0'],t['z0'],t['x1'],t['z1'])[0]))*255).astype(np.uint8).tofile(W+'/p'+t['raster'][1:])
