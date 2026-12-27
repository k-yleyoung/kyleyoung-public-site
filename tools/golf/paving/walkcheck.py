"""Asks the street photos about every sidewalk of walklines.json: how much of it is green, and whether a walk lies beside it.
usage: PAVING_DIR=<folder> PHOTO_INDEX=<photo-index.json> python3 walkcheck.py [least share, .5]
Each line: share of green on the line (it may lie .4 m to either side), its number, street, middle, the photos, and the band free of
green with grass on both its sides, if there is one: how far it lies along the normal, and how wide it is. Proposes only; what was
looked at and found false goes into hand-walks.json ("lawn"), the walk beside it into "laid"."""
import json, os, sys, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import city, refine, photocheck as pc
SHIFT = np.arange(-6, 6.01, .2); MID = len(SHIFT) // 2
def main():
    walks = json.load(open(city.W + '/walklines.json')); photos = pc.photos(os.environ['PHOTO_INDEX']); X, N, own = [], [], []
    for i, w in enumerate(walks):
        p = np.array(w['path'], float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; t = np.arange(.5, c[-1], 1.)
        if len(t) < 2: continue
        q = np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]; d = np.gradient(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]; X.append(q); N.append(np.c_[-d[:, 1], d[:, 0]]); own.append(np.full(len(q), i))
    X, N, own = map(np.concatenate, (X, N, own)); seen = [[] for _ in walks]
    def one(p):
        k = np.flatnonzero(np.hypot(*(X - [p['x'], p['z']]).T) < 20)
        if len(k) < 4: return []
        im = Image.open(p['path']); w, h = im.size; U, V, A = pc.project(p, X[k]); k = k[(A > 2.2) & (U > w * .03) & (U < w * .97) & (V > 0) & (V < h - 6)]
        if len(k): k = k[~pc.hidden(p, X[k])]
        if len(k) < 4: return []
        a = cv2.blur(np.asarray(im.convert('RGB')).astype(np.float32), (3, 3)); G = np.full((len(k), len(SHIFT)), np.nan)
        for j, s in enumerate(SHIFT):
            U, V, A = pc.project(p, X[k] + N[k] * s); ok = (A > 1) & (U >= 0) & (U < w) & (V >= 0) & (V < h); c = a[V[ok].astype(int), U[ok].astype(int)]; G[ok, j] = (2 * c[:, 1] - c[:, 0] - c[:, 2]) / (c.sum(1) + 1) > .05
        return [(int(i), p['n'], G[own[k] == i]) for i in np.unique(own[k]) if (own[k] == i).sum() >= 4]
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(one, photos):
            for i, n, G in r: seen[i].append((n, G))
    import warnings; warnings.simplefilter('ignore', RuntimeWarning); least = float(sys.argv[1]) if len(sys.argv) > 1 else .5; rows = []
    for i, s in enumerate(seen):
        if not s: continue
        m = np.nanmean(np.concatenate([g for _, g in s]), 0); green = float(np.nanmin(m[MID - 2:MID + 3])); bands = []; k = 0
        while k < len(m):
            if m[k] < .4:
                e = k
                while e + 1 < len(m) and m[e + 1] < .4: e += 1
                if k > 0 and e < len(m) - 1 and np.nanmax(m[max(0, k - 3):k]) > .55 and np.nanmax(m[e + 1:e + 4]) > .55 and e - k <= 11: bands.append((round(float(SHIFT[k:e + 1].mean()), 1), round((e - k + 1) * .2, 1)))
                k = e
            k += 1
        q = X[own == i]; rows.append((round(green, 2), i, walks[i].get('road', [0, 'joined'])[1], q[len(q) // 2].round(1).tolist(), [n for n, _ in s][:5], bands, N[own == i].mean(0).round(1).tolist()))
    rows.sort(reverse=True); print(len(walks), 'walks,', len(rows), 'seen; green share', np.histogram([r[0] for r in rows], [0, .1, .3, .5, .7, .9, 1.01])[0].tolist())
    for r in rows:
        if r[0] >= least: print(*r)
if __name__ == '__main__': main()
