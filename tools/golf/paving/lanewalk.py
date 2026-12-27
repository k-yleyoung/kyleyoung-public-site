"""Traced "parking lanes" that are really a sidewalk behind a strip of grass. From the air the strip is a pixel or two wide
and the tracing took kerb, grass and walk for one band of paving. The profile across each lane tells them apart: a walk
is a pale line 1.6 to 4.4 m from the road with something darker before it and after it. Writes lanewalks.json for encode.mjs."""
import json, sys, numpy as np
import city
KINDS = {'residential', 'tertiary', 'secondary', 'unclassified'}
# Sides of streets where the photos show a walk the whole way: every narrow lane there is one. Name, side (-1 north or west).
WALKED = {('West Polk Street', -1)}   # photos 4895 and 5038
# Elsewhere the profile only proposes (car parks and kerbs look alike): the middles of the ones seen to be walks on the aerial.
SEEN = [[-132, 1039], [636, 240], [-10, 2042], [56, 1560], [28, 1255], [-512, 1850], [385, 1831], [-858, 1374], [-524, 1366], [-389, 1362], [-350, 1361], [-201, 1359], [-190, 1542], [349, 1749], [-302, 2156], [-97, 2150]]
D = json.load(open(city.W + '/packed.json')); R = [r for r in json.load(open(city.W + '/world.json'))['roads'] if len(r['pts']) > 1]
SEG = np.array([[*a, *b, r['width'] / 2, i] for i, r in enumerate(R) for a, b in zip(r['pts'], r['pts'][1:])])
def road_at(x, z):
    a, d = SEG[:, :2], SEG[:, 2:4] - SEG[:, :2]; t = np.clip(((x - a[:, 0]) * d[:, 0] + (z - a[:, 1]) * d[:, 1]) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1)
    p = a + d * t[:, None]; e = np.hypot(x - p[:, 0], z - p[:, 1]) - SEG[:, 4]; i = int(e.argmin()); return R[int(SEG[i, 5])], e[i], p[i]
def stations(p, step=1.0):
    p = np.array(p, float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; t = np.linspace(0, c[-1], max(2, int(c[-1] / step)))
    q = np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]; g = np.gradient(q, axis=0); g /= np.hypot(*g.T)[:, None] + 1e-9; return q, g, c[-1]
DS = np.arange(-2, 6.01, 1 / 3)
def profile(lane):
    q, g, L = stations(lane['inner']); m = q[len(q) // 2]; road, _, foot = road_at(*m); n = np.c_[-g[:, 1], g[:, 0]]
    s = 1 if n[len(q) // 2] @ (m - foot) > 0 else -1   # away from the road
    x0, z0 = np.floor(q.min(0) - 9); x1, z1 = np.ceil(q.max(0) + 9); rgb, _ = city.mosaic(x0, z0, x1, z1); H, W = rgb.shape[:2]; out = []
    for d in DS:
        p = q + n * s * d; out.append(rgb[np.clip(((p[:, 1] - z0) * 3).astype(int), 0, H - 1), np.clip(((p[:, 0] - x0) * 3).astype(int), 0, W - 1)].mean(1))
    away = (n * s)[len(q) // 2]; side = (-1 if away[1] < 0 else 1) if abs(away[1]) > abs(away[0]) else (-1 if away[0] < 0 else 1)
    return np.median(np.array(out, float), 1), q, n * s, L, road, side
def walk(b):
    road = np.median(b[(DS >= -1.7) & (DS <= -.3)]); best = None
    for i, d in enumerate(DS):
        if not 1.6 <= d <= 4.4 or b[i] < road + 14 or b[i] < b[max(0, i - 2):i + 3].max() - 1e-6: continue
        before, after = b[(DS >= .3) & (DS <= d - .6)].min(), b[(DS >= d + 1.2) & (DS <= d + 2.1)]
        if b[i] - before >= 10 and len(after) and b[i] - after.min() >= 12 and (best is None or b[i] > best[1]): best = (d, b[i])
    return best and best[0]
found = []
for k, lane in enumerate(D['lanes']):
    b, q, n, L, road, side = profile(lane); name = road['name']
    if road['kind'] not in KINDS or name.startswith('US ') or L < 8: continue
    inner, outer = np.array(lane['inner'], float), np.array(lane['outer'], float)
    d = walk(b)
    if d is None and (name, side) in WALKED: d = 3.0
    if d is None: continue
    p = (q + n * d); found.append({'lane': k, 'd': round(float(d), 2), 'name': name, 'side': side, 'length': round(float(L), 1), 'path': p[np.unique(np.r_[0, np.arange(0, len(p), 12), len(p) - 1])].round(1).tolist()})
# One walk across the drives that broke the lane into pieces.
runs = []
for f in found:
    for r in runs:
        if r['name'] != f['name'] or r['side'] != f['side']: continue
        for a, b in ((r['path'], f['path']), (f['path'], r['path']), (r['path'], f['path'][::-1]), (r['path'][::-1], f['path'])):
            u, v = np.array(a[-1]), np.array(b[0]); way = np.subtract(a[-1], a[-2]); gap = np.hypot(*(v - u))
            if gap < 10 and (gap < .5 or way @ (v - u) / (np.hypot(*way) * gap) > .97): r['path'] = a + b; r['lanes'] += [f['lane']]; break
        else: continue
        break
    else: runs.append({'name': f['name'], 'side': f['side'], 'lanes': [f['lane']], 'path': f['path']})
runs = [r for r in runs if (r['name'], r['side']) in WALKED or any(np.hypot(r['path'][len(r['path']) // 2][0] - x, r['path'][len(r['path']) // 2][1] - z) < 6 for x, z in SEEN)]
json.dump(runs, open(city.W + '/lanewalks.json', 'w'))
by = {}
for f in found: by[f['name']] = by.get(f['name'], 0) + f['length']
print(len(found), 'lanes are walks,', round(sum(by.values())), 'm, in', len(runs), 'runs;', ', '.join(f'{k} {v:.0f}' for k, v in sorted(by.items(), key=lambda t: -t[1])[:14]))
