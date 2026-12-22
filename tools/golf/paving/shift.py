"""How far the aerial lies from the road map, tile by tile, and the same rasters moved onto the map.
  shift.py measure   the two edges between grass and road, every 10 m of straight street, against the road map -> shift.json
                     beside this file: { tile file: [east, south] } in metres, picture minus map. Streets that lie over 2 m
                     off are the map's own errors and do not count; each street counts once.
  shift.py rasters   moves the paving and brightness rasters of classify*.py and lum.py (kept as they were in raw/)
city.py, tidy.py and sidewalk.py read the pictures through the same table, and hand.mjs and refine.py move what was drawn on
the picture by hand."""
import os, sys
os.environ['PAVING_RAW'] = '1'
import collections, gzip, json, numpy as np, city
M = city.M; PX = city.PX; HERE = os.path.dirname(os.path.abspath(__file__)); W = city.W
STREETS = {'residential', 'tertiary', 'secondary', 'primary', 'trunk', 'unclassified'}

def places():
    """[axis, x, z, shift, street] wherever grass meets the road on both sides."""
    out = []
    for r in M['roads']:
        if r['kind'] not in STREETS: continue
        p = np.array(r['pts'], float); h = r['width'] / 2; off = np.arange(-h - 10, h + 10.01, 1 / 3)
        for a, b in zip(p[:-1], p[1:]):
            l = np.hypot(*(b - a))
            if l < 16: continue
            u = (b - a) / l; ax = 0 if abs(u[1]) > .985 else 1 if abs(u[0]) > .985 else None
            if ax is None: continue
            n = np.eye(2)[ax]
            for s in np.arange(5, l - 5, 10):
                c = a + u * s; q = (c + u * np.arange(-5, 5.01, .5)[:, None])[:, None] + n * off[None, :, None]
                x0, z0 = np.floor(q.reshape(-1, 2).min(0)) - 1; x1, z1 = np.ceil(q.reshape(-1, 2).max(0)) + 2
                rgb, _ = city.mosaic(x0, z0, x1, z1); i = np.clip(((q[..., 0] - x0) * PX).astype(int), 0, rgb.shape[1] - 1); j = np.clip(((q[..., 1] - z0) * PX).astype(int), 0, rgb.shape[0] - 1)
                v = rgb[j, i].astype(float); g = np.median(2 * v[..., 1] - v[..., 0] - v[..., 2], 0); lum = np.median(v.sum(-1) / 3, 0); near = np.abs(off) < h + 4
                lo = np.percentile(g[near], 12); top = min(np.percentile(g[off < 0], 85), np.percentile(g[off > 0], 85))
                if top - lo < 14 or np.percentile(lum[near], 25) < 60: continue   # no grass on one side, or a tree over the road
                low = np.r_[False, g < (lo + top) / 2, False]; d = np.flatnonzero(np.diff(low.astype(int))); runs = [(k, m) for k, m in zip(d[::2], d[1::2]) if k > 0 and m < len(off) and .7 * r['width'] < (m - k) / 3 < 1.3 * r['width']]
                if len(runs) == 1: k, m = runs[0]; out.append((ax, float(c[0]), float(c[1]), float((off[k] + off[m - 1]) / 2), r.get('name') or str(r['id'])))
    return out

def measure():
    keep = W + '/places.json'; P = json.load(open(keep)) if os.path.exists(keep) else places(); json.dump(P, open(keep, 'w')); by = collections.defaultdict(list)
    for ax, x, z, s, name in P: by[(ax, name, int(z // 400) if ax == 0 else int(x // 400))].append((x, z, s))
    S = [(k[0], *np.median(np.array(v), 0), len(v)) for k, v in by.items() if len(v) >= 3]; S = np.array([s for s in S if abs(s[3]) < 2]); table = {}; print(len(P), 'places,', len(S), 'stretches of street')
    summer = np.array([not city.leaf_off(city.tile_at(x, z)) for x, z in S[:, 1:3]])
    for t in M['tiles']:
        c = np.array([(t['x0'] + t['x1']) / 2, (t['z0'] + t['z1']) / 2]); off = city.leaf_off(t); m = []
        for ax in (0, 1):
            q = S[(S[:, 0] == ax) & (summer != off)]; d = np.hypot(q[:, 1] - c[0], q[:, 2] - c[1]); w = np.exp(-(d / 700) ** 2) * np.sqrt(np.minimum(q[:, 4], 16))
            if w.sum() < 1.5: w = np.sqrt(np.minimum(q[:, 4], 16)) / (d + 300) ** 2
            o = np.argsort(q[:, 3]); cum = (np.cumsum(w[o]) - w[o] / 2) / w.sum(); m.append(round(float(np.interp(np.linspace(.3, .7, 9), cum, q[o, 3]).mean()), 2))   # the middle two fifths, the nearest streets counting most
        table[t['file']] = m
    json.dump(table, open(HERE + '/shift.json', 'w'), indent=0); a = np.array(list(table.values())); print(len(table), 'tiles; east', np.percentile(a[:, 0], [0, 25, 50, 75, 100]), 'south', np.percentile(a[:, 1], [0, 25, 50, 75, 100]))

def rasters():
    table = json.load(open(HERE + '/shift.json')); os.makedirs(W + '/raw', exist_ok=True); T = M['tiles']
    def raw(kind, t):
        f = kind + t['raster'][1:]; keep = f'{W}/raw/{f}.gz'
        if not os.path.exists(keep): open(keep, 'wb').write(gzip.compress(city.raster(f).tobytes(), 4))
        return np.frombuffer(gzip.open(keep).read(), np.uint8).reshape(t['h'], t['w'])
    for kind in 'plw':
        for t in T: raw(kind, t)
        for t in T:
            sx, sz = table[t['file']]; dx, dz = round(sx * PX), round(sz * PX); out = raw(kind, t).copy(); x0, z0 = t['x0'] + dx / PX, t['z0'] + dz / PX   # where this tile's ground lies on the picture
            if dx or dz:
                for u in T:
                    a0, a1, b0, b1 = max(x0, u['x0']), min(x0 + t['w'] / PX, u['x1']), max(z0, u['z0']), min(z0 + t['h'] / PX, u['z1'])
                    if a1 - a0 < .2 or b1 - b0 < .2 or city.leaf_off(u) != city.leaf_off(t): continue
                    i, j, k, l = (int(round(v * PX)) for v in (a0 - x0, b0 - z0, a0 - u['x0'], b0 - u['z0'])); n, m = min(int(round((a1 - a0) * PX)), t['w'] - i, u['w'] - k), min(int(round((b1 - b0) * PX)), t['h'] - j, u['h'] - l); out[j:j + m, i:i + n] = raw(kind, u)[l:l + m, k:k + n]
            f = f"{W}/{kind}{t['raster'][1:]}"
            if os.path.exists(f): os.unlink(f)
            open(f + '.gz', 'wb').write(gzip.compress(out.tobytes(), 4))
    print('moved', len(T), 'tiles')
if __name__ == '__main__': {'measure': measure, 'rasters': rasters}[sys.argv[1]]()
