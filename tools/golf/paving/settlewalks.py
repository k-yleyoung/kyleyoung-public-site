"""Front walks: where a street photo sees the ground, it decides. For every walk of packed.json and every distance to its side:
how green is the ground there? A narrow band without green is the walk, and the traced one is set onto it; green all across
means lawn, and it goes. Walks no photo sees are measured on the aerial with the same bands (`pale`), so that those lines can be
told apart that look like the walks the photos confirm. packed.json -> walkfix.json, read by encode.mjs.
usage: PHOTO_INDEX=<photo-index.json> PAVING_DIR=<folder> python3 settlewalks.py"""
import json, os, warnings, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import city, photocheck as pc
from settle import bands
STEP = .15; O = np.arange(-4.5, 4.51, STEP); CLEAR = (.65, 15); NEAR = 9.   # CLEAR: 9 of 10 walks the photos confirm show so much on the aerial; NEAR: pixels for .4 m
warnings.simplefilter('ignore', RuntimeWarning)
def points(path, every=.5):
    """Points along the walk with the direction to its side, the ends left out."""
    p = np.array(path, float); d = np.diff(p, axis=0); l = np.hypot(*d.T); s = np.r_[0, np.cumsum(l)]; at = np.arange(.6, max(s[-1] - .5, .7), every); k = np.clip(np.searchsorted(s, at) - 1, 0, len(l) - 1); u = d[k] / l[k][:, None]
    return p[k] + u * (at - s[k])[:, None], np.stack([-u[:, 1], u[:, 0]], 1)
def isclear(share, step): return share >= CLEAR[0] and step >= CLEAR[1] or share >= .9 and step >= 10   # faint, but along its whole length
def smooth(v): return np.convolve(np.pad(v, 1, mode='edge'), [.25, .5, .25], 'valid')
def pick(low, least=.6, widest=2.3, far=2.):
    b = [((O[k] + O[e]) / 2, (e - k + 1) * STEP) for k, e in bands(low)]; b = [v for v in b if least <= v[1] <= widest and abs(v[0]) <= far]; return min(b, key=lambda v: abs(v[0])) if b else None
def aerial(q, n):
    """How clearly the picture shows a band there, paler than the lawn on both sides: (share of the length, step in grey levels)."""
    lo = np.floor(q.min(0) - 6); hi = np.ceil(q.max(0) + 6); rgb, _ = city.mosaic(*lo, *hi); m = ((q[:, None] + n[:, None] * O[None, :, None] - lo) * city.PX - .5).astype(np.float32); v = cv2.remap(rgb.astype(np.float32), m[..., 0], m[..., 1], cv2.INTER_LINEAR).mean(2)
    mid = v[:, np.abs(O) <= .45].max(1); side = np.maximum(np.median(v[:, (O > 1) & (O < 2.4)], 1), np.median(v[:, (O < -1) & (O > -2.4)], 1)); return float((mid > side + 6).mean()), float(np.median(mid - side))
def main():
    D = json.load(open(city.W + '/packed.json')); L = D['walks']; Q = [points(w['path']) for w in L]; photos = pc.photos(os.environ['PHOTO_INDEX']); XY = np.array([[p['x'], p['z']] for p in photos]); jobs = {}; seen = [[] for _ in L]
    for i, (q, n) in enumerate(Q):
        for m in np.flatnonzero(np.hypot(*(XY - q.mean(0)).T) < 26): jobs.setdefault(int(m), []).append(i)
    def one(m):
        p = photos[m]; im = Image.open(p['path']); w, h = im.size; a_ = cv2.blur(np.asarray(im.convert('RGB')).astype(np.float32), (3, 3)); out = []
        for i in jobs[m]:
            q, n = Q[i]; hid = pc.hidden(p, q); G = np.full((len(q), len(O)), np.nan)
            for j, o in enumerate(O):
                U, V, A = pc.project(p, q + n * o); ok = np.isfinite(U) & (A > 2) & (A < 20) & (U > 2) & (U < w - 3) & (V > 2) & (V < h - 3) & ~hid; c = a_[V[ok].astype(int), U[ok].astype(int)]; G[ok, j] = (2 * c[:, 1] - c[:, 0] - c[:, 2]) / (c.sum(1) + 1) > .05
            got = np.isfinite(G[:, np.abs(O) < 1.8]).mean(1) > .8
            # a pixel must be finer than the walk: how far apart .4 m to the side lands in the picture
            a, b = pc.project(p, q), pc.project(p, q + n * .4); px = np.hypot(a[0] - b[0], a[1] - b[1]); fine = px > 3.5; G[~(got & fine)] = np.nan
            if (got & fine).sum() >= max(3, len(q) * .35): out.append((i, p['n'], G, float(np.median(px[got & fine]))))
        return out
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(one, jobs):
            for i, n, G, px in r: seen[i].append((n, G, px))
    out = []
    for i, w in enumerate(L):
        q, n = Q[i]; share, step = aerial(q, n); r = dict(i=i, at=w['path'][0], id=w.get('id'), hand=bool(w.get('hand')), likely=bool(w.get('likely')), pale=round(share, 2), step=round(step, 1), what='unseen')
        if seen[i]:
            best = max(seen[i], key=lambda s: np.isfinite(s[1][:, len(O) // 2]).sum()); votes = []
            for num, G, _ in seen[i]: g = smooth(np.nan_to_num(np.nanmean(G, 0), nan=1)); votes.append((num, pick(g < .45), float(np.nanmean(G[:, np.abs(O) <= .5])), int(np.isfinite(G[:, len(O) // 2]).sum())))
            hit = [v for v in votes if v[1]]; r['green'] = round(float(np.average([v[2] for v in votes], weights=[v[3] for v in votes])), 2); r['photo'] = best[0]; r['near'] = round(max(s[2] for s in seen[i]), 1)
            if hit: v = max(hit, key=lambda v: v[3]); r.update(what='walk', photo=v[0], off=round(float(v[1][0]), 2), width=round(float(v[1][1]), 2))
            elif r['green'] > .6: r['what'] = 'lawn'
            else: r['what'] = 'unclear'
        # what to do with it: a clear line on the aerial yields only to a photo from close by, a weak one to any, and one that neither shows goes
        clear = isclear(share, step); r['do'] = 'keep'
        if r['what'] == 'walk' and not clear and abs(r['off']) > .25:
            there = aerial(q + n * r['off'], n); r['do'] = 'move' if abs(r['off']) <= .9 or isclear(*there) else 'out'
        elif r['what'] == 'lawn' and not (clear and (r['near'] < NEAR or r['green'] < .75)): r['do'] = 'out'
        elif r['what'] == 'unclear' and not clear and r['green'] >= .45: r['do'] = 'out'
        elif r['what'] == 'unseen' and not clear and not r['likely']: r['do'] = 'out'
        if r['do'] == 'move': p = np.array(w['path'], float); t = np.gradient(p, axis=0); t /= np.hypot(*t.T)[:, None]; r['path'] = (p + np.stack([-t[:, 1], t[:, 0]], 1) * r['off']).round(2).tolist()
        out.append(r)
    json.dump(out, open(city.W + '/walkfix.json', 'w')); import collections; print(len(L), 'front walks:', dict(collections.Counter((r['what'], r['do']) for r in out)))
    for k in ('walk', 'lawn', 'unclear', 'unseen'): s = [r for r in out if r['what'] == k]; print(k, len(s), 'pale share', np.percentile([r['pale'] for r in s], [10, 25, 50, 75, 90]).round(2).tolist(), 'step', np.percentile([r['step'] for r in s], [10, 25, 50, 75, 90]).round(1).tolist()) if s else None
if __name__ == '__main__': main()
