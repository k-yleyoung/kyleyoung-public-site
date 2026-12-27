"""Sidewalks the paving maps miss: a pale line that keeps its distance from the street for a whole block. One pixel of a
1.3 m walk proves nothing in the summer picture, the median along a block does. Writes ridges.json: every block side with
its best line, the contrast there and how much of it is already laid; then newwalks.json: the ones that are sidewalks.
A walk has grass on both sides, a kerb or a road's shoulder has not. `sidewalk.py pick` only picks again."""
import json, sys, functools, numpy as np
import city
PX = 3; KINDS = {'residential', 'tertiary', 'secondary', 'unclassified', 'living_street'}
M = city.M; ROADS = [r for r in M['roads'] if len(r['pts']) > 1]; D = json.load(open(city.W + '/packed.json'))
SEG = np.array([[*a, *b, r['width'] / 2, i] for i, r in enumerate(ROADS) for a, b in zip(r['pts'], r['pts'][1:])], float)
T = M['tiles']; TB = np.array([[t['x0'], t['z0'], t['x1'], t['z1']] for t in T], float)
@functools.lru_cache(90)
def grey(i):
    t = T[i]; ph = city.tile_rgb(t).astype(np.float32); return ph.mean(2), ph[..., 1] - (ph[..., 0] + ph[..., 2]) / 2
@functools.lru_cache(90)
def surf(i): t = T[i]; return city.raster(t['raster']).reshape(t['h'], t['w'])
def look(x, z, want):
    """Brightness, greenness and surface code at arrays of points."""
    shape = x.shape; x, z = x.ravel(), z.ravel(); b = np.full(x.size, np.nan, np.float32); g = b.copy(); s = np.full(x.size, 255, np.uint8)
    for i in np.flatnonzero((TB[:, 0] < x.max()) & (TB[:, 2] > x.min()) & (TB[:, 1] < z.max()) & (TB[:, 3] > z.min())):
        t = T[i]; m = np.flatnonzero((x >= t['x0']) & (x < t['x1']) & (z >= t['z0']) & (z < t['z1']))
        if not len(m): continue
        top = t['photoZ'] if t.get('photoZ') is not None else t['row'] * 256 - 1900; B, G = grey(i)
        j, k = np.clip(((z[m] - top) * PX).astype(int), 0, B.shape[0] - 1), np.clip(((x[m] - t['photoX']) * PX).astype(int), 0, B.shape[1] - 1); b[m] = B[j, k]; g[m] = G[j, k]
        R = surf(i); s[m] = R[np.clip(((z[m] - t['z0']) * PX).astype(int), 0, R.shape[0] - 1), np.clip(((x[m] - t['x0']) * PX).astype(int), 0, R.shape[1] - 1)]
    return b.reshape(shape), g.reshape(shape), s.reshape(shape)
def to_roads(p, name, me):
    """Distance past the edge of the nearest other street, for each point."""
    keep = [k for k in range(len(SEG)) if int(SEG[k, 5]) != me and ROADS[int(SEG[k, 5])].get('name') != name and ROADS[int(SEG[k, 5])]['kind'] != 'service']
    lo, hi = p.min(0) - 20, p.max(0) + 20; q = SEG[keep]; q = q[(np.minimum(q[:, 0], q[:, 2]) < hi[0]) & (np.maximum(q[:, 0], q[:, 2]) > lo[0]) & (np.minimum(q[:, 1], q[:, 3]) < hi[1]) & (np.maximum(q[:, 1], q[:, 3]) > lo[1])]
    if not len(q): return np.full(len(p), 99.)
    a, d = q[:, :2], q[:, 2:4] - q[:, :2]; t = np.clip(((p[:, None] - a) * d).sum(2) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); return (np.hypot(*np.moveaxis(p[:, None] - a - d * t[..., None], 2, 0)) - q[:, 4]).min(1)
LAID = [np.array(s, float) for s in D['sidewalks']]; LB = np.array([[*s.min(0), *s.max(0)] for s in LAID])
def laid(p):
    out = np.full(len(p), 99.); lo, hi = p.min(0) - 3, p.max(0) + 3
    for i in np.flatnonzero((LB[:, 0] < hi[0]) & (LB[:, 2] > lo[0]) & (LB[:, 1] < hi[1]) & (LB[:, 3] > lo[1])):
        for a, b in zip(LAID[i], LAID[i][1:]):
            d = b - a; t = np.clip(((p - a) @ d) / max(d @ d, 1e-9), 0, 1); out = np.minimum(out, np.hypot(*(p - a - d * t[:, None]).T))
    return out
DS = np.arange(0, 11.01, 1 / 3)
def block(q, n, half):
    """The line along one side of a block: offset past the road's edge, contrast, share of stations that show it."""
    P = q[None] + n[None] * (half + DS)[:, None, None]; b, g, s = look(P[..., 0], P[..., 1], None); b[(s == 9)] = np.nan
    c = np.full(b.shape, np.nan, np.float32); f = 4   # 1.33 m to each side is grass
    mid = (b[f - 1:-f - 1] + b[f:-f] + b[f + 1:-f + 1]) / 3; c[f:-f] = mid - np.fmax(b[:-2 * f], b[2 * f:]); green = np.full(b.shape, np.nan, np.float32); green[f:-f] = (g[:-2 * f] + g[2 * f:]) / 2 - g[f:-f]
    c = np.clip(c, -25, 25); ok = np.isfinite(c); score = np.where(ok.sum(1) > .5 * c.shape[1], np.nansum(c, 1) / np.maximum(ok.sum(1), 1), -99); k = f + int(score[f:-f].argmax())
    # let the line drift a little along the block
    L = c.shape[1]; w = 12; path = np.full(L, k)
    C = np.nan_to_num(c, nan=-3.); cs = np.cumsum(np.c_[np.zeros(len(C)), C], 1)
    for i in range(L):
        a, e = max(0, i - w), min(L, i + w + 1); lo, hi = max(f, k - 3), min(len(DS) - f, k + 4); path[i] = lo + int(((cs[lo:hi, e] - cs[lo:hi, a]) / (e - a)).argmax())
    at = c[path, np.arange(L)]; return DS[path], float(np.nanmean(at)) if np.isfinite(at).any() else -99, float(np.nanmean(at > 5)), float(np.nanmedian(green[path, np.arange(L)])), s[path, np.arange(L)], float(score[k])
# Lines that pass every test and are something else (mown stripes, tracks, a wall's foot) or cannot be told under trees.
NOT_WALKS = [[-554, 3452], [927, 1258], [1246, 1748], [351, 2194], [102, 2715], [767, 1577], [1296, -1456], [256, 2056], [840, 2666], [1353, 3002], [1354, 3054], [410, 1634], [278, 2161]]
def sides(r):
    """How much greener than the road the ground is on the street's side of the line and on the far side."""
    p = np.array(r['line'], float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; t = np.arange(0, c[-1], 1.); q = np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]
    g = np.gradient(q, axis=0); g /= np.hypot(*g.T)[:, None] + 1e-9; n = np.c_[-g[:, 1], g[:, 0]] * r['side']
    def green(*ds): P = np.concatenate([q + n * d for d in ds]); return float(np.nanmedian(look(P[:, 0], P[:, 1], None)[1]))
    road = green(-r['d'] - .8, -r['d'] - 1.4, -r['d'] - 2); return green(-1.4, -1.1) - road, green(1.4, 1.1) - road
def pick():
    new = []
    for r in json.load(open(city.W + '/ridges.json')):
        if r['laid'] >= .2 or r['mapped'] >= .2 or r['share'] <= .6 or r['d'] < 2.4 or r['name'].startswith(('US ', 'MO ', 'Liv ')): continue
        m = r['line'][len(r['line']) // 2]
        if min(sides(r)) > 1 and not any(np.hypot(m[0] - x, m[1] - z) < 8 for x, z in NOT_WALKS): new.append({'name': r['name'], 'side': r['side'], 'path': r['line']})
    json.dump(new, open(city.W + '/newwalks.json', 'w')); print(len(new), 'new sidewalks,', round(sum(np.hypot(*np.diff(np.array(w['path']), axis=0).T).sum() for w in new)), 'm')
if __name__ == '__main__':
    if sys.argv[1:] == ['pick']: pick(); sys.exit()
    out = []; order = sorted(range(len(ROADS)), key=lambda i: (int(ROADS[i]['pts'][0][0] // 256), int(ROADS[i]['pts'][0][1] // 256)))
    for ri in order:
        r = ROADS[ri]
        if r['kind'] not in KINDS or not r.get('name') or r.get('bridge') or r['width'] > 13: continue
        p = np.array(r['pts'], float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]
        if c[-1] < 24: continue
        t = np.arange(0, c[-1], 1.); q = np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]; g = np.gradient(q, axis=0); g /= np.hypot(*g.T)[:, None] + 1e-9; n = np.c_[-g[:, 1], g[:, 0]]; open_ = to_roads(q, r['name'], ri) > 1.5; i = 0
        while i < len(q):
            if not open_[i]: i += 1; continue
            j = i
            while j < len(q) and open_[j]: j += 1
            if j - i >= 24:
                for side in (-1, 1):
                    d, mean, share, green, s, flat = block(q[i:j], n[i:j] * side, r['width'] / 2)
                    line = q[i:j] + n[i:j] * side * (r['width'] / 2 + d)[:, None]; near = laid(line)
                    out.append({'name': r['name'], 'road': ri, 'side': side, 'n': j - i, 'd': round(float(np.median(d)), 2), 'mean': round(mean, 2), 'flat': round(flat, 2), 'share': round(share, 3), 'green': round(green, 2), 'mapped': round(float((s == 7).mean()), 2), 'laid': round(float((near < 1.6).mean()), 2), 'line': line[np.unique(np.r_[np.arange(0, j - i, 6), j - i - 1])].round(1).tolist()})
            i = j
    json.dump(out, open(city.W + '/ridges.json', 'w')); print(len(out), 'block sides,', sum(o['n'] for o in out), 'm'); pick()
