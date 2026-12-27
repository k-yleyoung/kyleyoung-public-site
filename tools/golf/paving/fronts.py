"""The ground between the street and every house, laid flat from the best street photo (.1 m a pixel; left to right along the
street, the street at the bottom), beside what the game has there. Finds front walks and drives that a photo shows and the
game lacks, and pieces of the game that lie on lawn in the photo.
usage: PHOTO_INDEX=<photo-index.json> PAVING_DIR=<folder> python3 fronts.py <pieces.json> <out> <x> <z> <r0> <r1>
writes <out>.json { house, use, path from the street, wide, photo, score, ... } and <out>.npz with the patches"""
import json, os, sys, warnings, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import photocheck as pc, city
warnings.simplefilter('ignore', RuntimeWarning)
S, SIDE, DEEP = .1, 5, 22          # metres a pixel, beside the house, deepest front yard
NOT = {'service', 'track', 'trunk', 'trunk_link', 'primary_link'}
W = json.load(open(os.path.dirname(city.W) + '/after/world.json')); ROADS = [(np.array(r['pts'], float), r['width'], r['name']) for r in W['roads'] if r['kind'] not in NOT]
SEG = np.concatenate([np.c_[p[:-1], p[1:], np.full((len(p) - 1, 2), (w, i))] for i, (p, w, n) in enumerate(ROADS)])
def streets(c):
    """The one or two streets a house stands on: nearest point, direction, half width."""
    a, d = SEG[:, :2], SEG[:, 2:4] - SEG[:, :2]; t = np.clip(((c - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1); q = a + d * t[:, None]; far = np.hypot(*(c - q).T); out = []
    for k in np.argsort(far)[:12]:
        if far[k] > 45: break
        u = d[k] / (np.hypot(*d[k]) or 1)
        if all(abs(u @ o[1]) < .7 for o in out): out.append((q[k], u, SEG[k, 4] / 2, far[k]))
    return out[:2]
def frame(b, street):
    """The patch: the point at the kerb, along the street, towards the house, half its width and its depth."""
    q, u, half, _ = street; p = np.array(b['poly'], float); n = np.array([-u[1], u[0]])
    if (p.mean(0) - q) @ n < 0: n = -n
    if u[0] * n[1] - u[1] * n[0] > 0: u = -u          # seen from the street: left is left
    x, y = (p - q) @ u, (p - q) @ n; wall = y.min(); front = x[y < wall + 3]
    return dict(o=q + n * half + u * (x.min() + x.max()) / 2, u=u, n=n, w=(x.max() - x.min()) / 2 + SIDE, d=wall - half, house=((x.min() - x.max()) / 2, (x.max() - x.min()) / 2))
def cells(f):
    x = np.arange(-f['w'], f['w'], S); y = np.arange(0, f['d'] + 1, S); X, Y = np.meshgrid(x, y); return x, y, f['o'] + X[..., None] * f['u'] + Y[..., None] * f['n']
def drawn(f, x, y, rings):
    m = np.zeros((len(y), len(x)), np.uint8); at = lambda r: (np.c_[(r - f['o']) @ f['u'] + f['w'], (r - f['o']) @ f['n']] / S * 16).astype(np.int32)
    for r in rings: cv2.fillPoly(m, [at(r)], 1, shift=4)
    return m
def runs(mask):
    e = np.flatnonzero(np.diff(np.r_[0, mask.astype(int), 0])); return list(zip(e[::2], e[1::2]))
def main():
    pieces, out, X0, Z0, r0, r1 = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7]); photos = pc.photos(os.environ['PHOTO_INDEX']); XY = np.array([[p['x'], p['z']] for p in photos])
    rings = [np.array(r['poly'], float) for r in W['rows']] + [pc.strip(p['path'], p['widths']) for p in json.load(open(pieces)) if len(p['path']) > 1]; mid = np.array([r.mean(0) for r in rings]); size = np.array([np.hypot(*(r - m).T).max() for r, m in zip(rings, mid)])
    jobs = {}; F = []
    for b in W['buildings']:
        if b['kind'] != 'house': continue
        c = np.array(b['poly'], float).mean(0); far = np.hypot(c[0] - X0, c[1] - Z0)
        if not r0 <= far < r1: continue
        for s in streets(c):
            f = frame(b, s)
            if not 3 < f['d'] < DEEP: continue
            i = len(F); F.append((b, f)); target = f['o'] + f['n'] * f['d'] * .6; d = np.hypot(*(XY - target).T)
            for m in np.argsort(d)[:10]:
                if d[m] < 28: jobs.setdefault(int(m), []).append(i)
    best = {}
    def one(m):
        p = photos[m]; im = None; got = []
        for i in jobs[m]:
            x, y, G = cells(F[i][1]); coarse = G[::8, ::8].reshape(-1, 2); U, V, A = pc.project(p, coarse); ok = np.isfinite(U) & (A > 2.5) & (A < 26) & (U > 2) & (U < p['vw'] - 3) & (V > 2) & (V < p['vh'] - 3)
            if ok.mean() < .3: continue
            ok[ok] &= ~pc.hidden(p, coarse[ok]); v = (ok / np.maximum(A, 5) * 8).sum() / len(ok)
            if v > .2: got.append((i, m, v))
        return got
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(one, jobs):
            for i, m, v in r: best.setdefault(i, []).append((v, m))
    by = {}
    for i, l in best.items(): by.setdefault(max(l)[1], []).append(i)
    found, patch = [], {}
    def lay(m):
        p = photos[m]; res = []
        try: im = np.asarray(Image.open(p['path']).convert('RGB'))
        except OSError: return res
        im = cv2.blur(im, (3, 3)); h, w = im.shape[:2]
        for i in by[m]:
            x, y, G = cells(F[i][1]); g = G.reshape(-1, 2); U, V, A = pc.project(p, g); ok = np.isfinite(U) & (A > 2) & (A < 28) & (U > 2) & (U < w - 3) & (V > 2) & (V < h - 3); co = np.zeros(len(g), bool)
            block = G[2::5, 2::5]; hid = pc.hidden(p, block.reshape(-1, 2)).reshape(block.shape[:2]); hid = cv2.resize(hid.astype(np.uint8), (len(x), len(y)), interpolation=cv2.INTER_NEAREST).ravel() > 0; ok &= ~hid
            a = np.zeros((len(g), 3), np.uint8); a[ok] = im[V[ok].astype(int), U[ok].astype(int)]; res.append((i, a.reshape(len(y), len(x), 3), ok.reshape(len(y), len(x))))
        return res
    with ThreadPoolExecutor(4) as pool: laid = [r for l in pool.map(lay, by) for r in l]
    for i, a, ok in laid:
        b, f = F[i]; x, y, _ = cells(f); near = np.hypot(*(mid - f['o']).T) < size + f['w'] + f['d']; have = drawn(f, x, y, [r for r, k in zip(rings, near) if k]) > 0
        c = a.astype(np.float32); green = (2 * c[..., 1] - c[..., 0] - c[..., 2]) / (c.sum(-1) + 1) > .05; dark = c.sum(-1) < 150; G = np.where(ok & ~dark, green, np.nan); patch[str(i)] = (a, have)
        lo_y = min(4.5, f['d'] * .45); zone = (y > lo_y) & (y < f['d'] - .4); Y = y[zone]; g = G[zone]; H = have[zone]; best_u = []
        if len(Y) < 12: continue
        for slant in np.arange(-.3, .31, .1):                                     # metres aside for each metre towards the house
            shift = np.round(slant * (Y - Y.mean()) / S).astype(int); idx = np.arange(len(x))[None] + shift[:, None]; bad = (idx < 0) | (idx >= len(x)); idx = np.clip(idx, 0, len(x) - 1)
            sg = np.where(bad, np.nan, np.take_along_axis(g, idx, 1)); sh = np.take_along_axis(H, idx, 1) & ~bad; seen = np.isfinite(sg).mean(0) > .5; col = np.where(seen, np.nanmean(sg, 0), np.nan)
            for s0, e0 in runs(np.nan_to_num(col, nan=1) < .45):
                wide = (e0 - s0) * S; l, r = col[max(0, s0 - 9):max(0, s0 - 2)], col[e0 + 2:e0 + 9]
                if not .5 <= wide < 6.5 or len(l) < 4 or len(r) < 4 or np.isnan(np.nanmean(l) + np.nanmean(r)): continue
                v = min(np.nanmean(l), np.nanmean(r)) - np.nanmean(col[s0:e0])
                if v > .3: best_u.append((float(v), (s0 + e0) / 2 * S - f['w'], wide, float(slant), float(sh[:, s0:e0].mean())))
        taken = []
        for v, m, wide, slant, had in sorted(best_u, reverse=True):
            if any(abs(m - t) < 1.5 for t in taken): continue
            taken.append(m)
            if had > .35: continue
            at = lambda q: f['o'] + f['u'] * (m + slant * (q - Y.mean())) + f['n'] * q                # the line of the walk
            strip = lambda q: G[int(round(q / S))][max(0, int((m + slant * (q - Y.mean()) + f['w'] - .3) / S)):int((m + slant * (q - Y.mean()) + f['w'] + .3) / S) + 1]
            front = [strip(q) for q in np.arange(.4, lo_y, S)]; front = np.concatenate(front) if front else np.zeros(0); walk = have[:, int(np.clip((m + f['w']) / S, 0, len(x) - 1))]; rows = np.flatnonzero(walk[:int(lo_y / S) + 12])
            kerb = bool(len(front) and np.isfinite(front).mean() > .4 and np.nanmean(front) < .35); start = 0. if kerb else float(y[rows[-1]]) if len(rows) else 1.
            q = np.array(b['poly'], float); e = np.roll(q, -1, 0) - q; p0, d0 = at(0.), f['u'] * slant + f['n']; den = d0[0] * e[:, 1] - d0[1] * e[:, 0]; w0 = q - p0
            with np.errstate(all='ignore'): t = (w0[:, 0] * e[:, 1] - w0[:, 1] * e[:, 0]) / den; k = (w0[:, 0] * d0[1] - w0[:, 1] * d0[0]) / den
            hit = t[(k >= 0) & (k <= 1) & (t > 1)]; end = float(hit.min()) if len(hit) else f['d'] + 8
            found.append(dict(i=i, house=b['id'], use='walk' if wide < 2.1 else 'drive', score=round(v, 2), u=round(float(m), 2), wide=round(wide, 1), slant=round(slant, 1), deep=round(f['d'], 1), kerb=kerb, wall=bool(len(hit)), path=[[round(float(c), 2) for c in at(q_)] for q_ in (start, end)], photo=photos[max(best[i])[1]]['n'], had=round(had, 2), far=round(float(np.hypot(f['o'][0] - X0, f['o'][1] - Z0)))))
    found.sort(key=lambda o: o['far']); json.dump(found, open(out + '.json', 'w')); keep = {str(o['i']) for o in found}
    np.savez_compressed(out + '.npz', **{f'{k}{q}': v for k, two in patch.items() if k in keep for q, v in zip('ab', two)})
    print(len(F), 'fronts', len(laid), 'seen;', {u: sum(o['use'] == u for o in found) for u in ('walk', 'drive')}, 'missing in the game')
if __name__ == '__main__': main()
