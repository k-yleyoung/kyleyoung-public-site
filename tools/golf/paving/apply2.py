"""The leaf-off tiles with the second net (classify2.py)."""
import pickle; from city import *; from classify import spread; from classify2 import *
def one2(t):
    global MODEL2
    if 'MODEL2' not in globals(): MODEL2=pickle.load(open(W+'/model2.pkl','rb'))
    (prob(MODEL2,feats2(mosaic(t['x0'],t['z0'],t['x1'],t['z1'])[0]))*255).astype(np.uint8).tofile(W+'/p'+t['raster'][1:])
if __name__=='__main__': spread(one2,[t for t in M['tiles'] if family(t)=='off'])
