"""Which drives are two wheel tracks with grass between: every drive is looked at in the street photos, laid flat on the ground
(6 m across, .1 m a pixel). pieces.json (twins.mjs) -> tracks.json: { i, house, path, score, photo, shift, gap, from }, best first.
usage: PHOTO_INDEX=<photo-index.json> PAVING_DIR=<folder> python3 tracks.py <pieces.json> <tracks.json>"""
import json, os, sys, warnings, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import photocheck as pc
warnings.simplefilter('ignore', RuntimeWarning)
O = np.round(np.arange(-3.2, 3.21, .1), 2); STEP = .25; WIN = 14   # rows of 3.5 m
def along(path):
    p = np.array(path, float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; s = np.arange(.3, min(c[-1], 22), STEP); at = lambda t: np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]
    d = at(np.minimum(s + 1, c[-1])) - at(np.maximum(s - 1, 0)); d /= np.hypot(*d.T)[:, None] + 1e-9; return s, at(s), np.c_[-d[:, 1], d[:, 0]]
def flat(p, im, q, n):
    """The photo laid flat: colour for every row and offset, nan where it does not see the ground."""
    h, w = im.shape[:2]; out = np.full((len(q), len(O), 3), np.nan, np.float32); G = (q[:, None] + n[:, None] * O[None, :, None]).reshape(-1, 2); U, V, A = pc.project(p, G)
    ok = np.isfinite(U) & (A > 2) & (A < 24) & (U > 2) & (U < w - 3) & (V > 2) & (V < h - 3); ok[ok] &= ~pc.hidden(p, G[ok]); f = out.reshape(-1, 3); f[ok] = im[V[ok].astype(int), U[ok].astype(int)]; return out
def score(a):
    g = (2 * a[..., 1] - a[..., 0] - a[..., 2]) / (a.sum(-1) + 1); green = np.where(np.isfinite(g), g > .05, np.nan).astype(np.float32); best = (0, 0, 0, 0)
    for k in range(0, max(1, len(a) - WIN + 1), 3):
        r = green[k:k + WIN]; seen = np.isfinite(r).mean(0); m = np.nanmean(r, 0); m[seen < .6] = np.nan
        if len(r) < 10: continue
        for c in np.arange(-1.6, 1.61, .1):
            for h in (.65, .75, .85, .95):
                band = lambda x, half: m[np.abs(O - c - x) <= half + 1e-6]; mid = band(0, .15); l, r_ = band(-h, .2), band(h, .2); lo, ro = band(-h - .75, .2), band(h + .75, .2)
                if any(len(b) < 2 or not np.isfinite(b).all() for b in (mid, l, r_)): continue
                outer = [b.mean() for b in (lo, ro) if len(b) and np.isfinite(b).all()]
                if not outer: continue
                v = min(mid.mean(), max(outer)) - max(l.mean(), r_.mean())
                if v > best[0]: best = (float(v), round(float(c), 1), h, k * STEP + .3)
    return best
def main():
    L = [p for p in json.load(open(sys.argv[1])) if p['use'] == 'drive']; F = [along(p['path']) for p in L]; photos = pc.photos(os.environ['PHOTO_INDEX']); XY = np.array([[p['x'], p['z']] for p in photos]); jobs = {}
    for i, (s, q, n) in enumerate(F):
        if len(s) < 14: continue
        d = np.hypot(*(XY - q[min(len(q) - 1, 20)]).T)
        for m in np.argsort(d)[:14]:
            if d[m] < 26: jobs.setdefault(int(m), []).append(i)
    best = {}
    def one(m):
        p = photos[m]; im = None; out = []
        for i in jobs[m]:
            s, q, n = F[i]; U, V, A = pc.project(p, q); 
            if (np.isfinite(U) & (U > 0) & (U < p['vw']) & (A > 2) & (A < 24)).sum() < 12: continue
            if im is None: im = np.asarray(Image.open(p['path']).convert('RGB')).astype(np.float32); im = cv2.blur(im, (3, 3))
            a = flat(p, im, q, n)
            if np.isfinite(a[..., 0]).mean() < .2: continue
            out.append((i, p['n'], score(a), a.astype(np.float32)))
        return out
    seen = set(); patch = {}
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(one, jobs):
            for i, n, v, a in r:
                seen.add(i)
                if v[0] > best.get(i, (0,))[0]: best[i] = (*v, n); patch[i] = a
    out = [dict(i=i, house=L[i]['house'], source=L[i]['source'], material=L[i]['material'], path=L[i]['path'], widths=L[i]['widths'], score=round(b[0], 3), shift=b[1], gap=b[2], start=round(b[3], 2), photo=b[4]) for i, b in sorted(best.items(), key=lambda e: -e[1][0])]
    json.dump(out, open(sys.argv[2], 'w')); np.savez_compressed(sys.argv[2].replace('.json', '.npz'), **{str(o['i']): np.nan_to_num(patch[o['i']]).astype(np.uint8) for o in out[:240]}); v = np.array([o['score'] for o in out])
    print(len(L), 'drives', len(seen), 'seen in a photo; score over .5:', int((v > .5).sum()), 'over .3:', int((v > .3).sum()), 'over .2:', int((v > .2).sum()))
if __name__ == '__main__': main()
