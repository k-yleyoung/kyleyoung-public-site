"""After the town is exported anew (export.mjs numbers its tiles afresh): the paving, brightness and warmth rasters of an
earlier run, found by their tile's name; a tile that is new is classified with that run's nets.  carry.py <earlier folder>"""
import gzip, os, pickle, shutil, sys
from city import *; from classify import box, family, feats, prob; from classify2 import feats2
old = sys.argv[1]; was = {t['file']: t for t in json.load(open(old + '/world.json'))['tiles']}; same = lambda a, b: all(a[k] == b[k] for k in ('x0', 'z0', 'w', 'h')); new = []
for f in ('model.pkl', 'model2.pkl', 'rooftrees.json'): shutil.copy(f'{old}/{f}', W)
for t in M['tiles']:
    o = was.get(t['file']); n = t['raster'][1:]
    for k in 'plw':
        for f in (f'{W}/{k}{n}', f'{W}/{k}{n}.gz'):
            if os.path.exists(f): os.unlink(f)
    if o and same(o, t):
        for k in 'plw':
            a = f"{old}/{k}{o['raster'][1:]}"; gz = '' if os.path.exists(a) else '.gz'; shutil.copy(a + gz, f'{W}/{k}{n}{gz}')
        continue
    new.append(t['file']); rgb, _ = mosaic(t['x0'], t['z0'], t['x1'], t['z1']); a = rgb.astype(np.float64)
    p = prob(pickle.load(open(W + '/model2.pkl', 'rb')), feats2(rgb)) if family(t) == 'off' else prob(pickle.load(open(W + '/model.pkl', 'rb'))['on'], feats(rgb))
    for k, v in (('p', p * 255), ('l', box(a.mean(-1), 1).clip(0, 255)), ('w', (box(a[..., 0] - a[..., 2], 1) + 100).clip(0, 255))): v.astype(np.uint8).tofile(f'{W}/{k}{n}')
print(len(M['tiles']) - len(new), 'tiles carried over, classified:', new)
