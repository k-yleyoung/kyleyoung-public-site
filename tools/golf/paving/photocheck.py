"""Asks the street photos whether a traced piece is grass. Each piece of packed.json is laid over with points, the points
are projected into every photo within 24 m (with the ground's height, heights.bin, and only where no building stands in
between), and the share of clearly green ones is taken. Writes photocheck.json: "drop", the middles
of the parking lanes encode.mjs leaves out, and "pieces", every piece with its share. A lot, a drive or a walk is not left out
for it: behind a hedge or over a bank a real drive looks green too. Those with a high share are for looking at, and what is
lawn goes into DROP in hand.mjs. Hand rows are never judged: they were matched to a photo already.
    PHOTO_INDEX=<photo-index.json> PAVING_DIR=<work folder> python3 photocheck.py [judge]      judge: only the rule again
"""
import json, math, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, cv2
from PIL import Image
import city
CAM, REACH, GREEN = 2.5, 24, .05            # camera height, how far a photo is believed, excess green of a blade of grass
LANE, LOOK = .3, .8                         # share of green points from which a lane is verge, and any other piece is worth a look
HOMES = ('house', 'garage', 'carport', 'shed')
# The photos' positions lie .8 m too far west and .6 m too far north of the aerial: 503 walks seen clearly in both, the same in
# every part of town, for old and new pictures alike (quartiles .2 m either way). Paving follows the aerial, so the cameras move.
FRAME = (.8, .6)
def photos(index):
    out = []
    for n, p in json.load(open(index)).items():
        if p.get('x') is None or p.get('heading') is None or abs(p.get('pitch') or 0) > 12: continue
        out.append(dict(n=n, x=p['x'] + FRAME[0], z=p['z'] + FRAME[1], h=math.radians(p['heading']), fov=p.get('fov') or 60, pitch=p.get('pitch') or 0, vw=p.get('vw') or 2960, vh=p.get('vh') or 1418, path=p['path'], crop=p.get('crop')))
    return out
_high = None
def ground(q):
    """Height of the ground at points, metres, between the middles of the 2 m cells of heights.bin."""
    global _high
    if _high is None: _high = np.fromfile(city.W + '/heights.bin', np.int16).reshape(3840, 4224)
    u, v = np.clip((q[:, 0] + 2752) / 2 - .5, 0, 4222.99), np.clip((q[:, 1] + 2924) / 2 - .5, 0, 3838.99); i, j = u.astype(int), v.astype(int); a, b, H = u - i, v - j, _high
    return ((H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b) / 100
def project(p, q):
    """Pixel and distance along the view of ground points; the photo's angle is the vertical one of the whole view."""
    q = np.asarray(q, float); dx, dz, s, c = q[:, 0] - p['x'], q[:, 1] - p['z'], math.sin(p['h']), math.cos(p['h']); a, r = dx * s - dz * c, dx * c + dz * s
    f = p['vh'] / 2 / math.tan(math.radians(p['fov'] / 2)); x0, y0 = (p['crop']['x'], p['crop']['y']) if p['crop'] else (0, 0); a = np.where(a < .5, np.nan, a); eye = CAM + ground(np.array([[p['x'], p['z']]]))[0]
    return p['vw'] / 2 + f * r / a - x0, p['vh'] / 2 + f * (eye - ground(q)) / a + f * math.tan(math.radians(p['pitch'])) - y0, a
WALLS = {}
for b in city.M['buildings']:
    q = np.array(b['poly'], float); e = np.c_[q, np.roll(q, -1, 0)]; c = q.mean(0)
    for i in range(int((q[:, 0].min() - REACH) // 32), int((q[:, 0].max() + REACH) // 32) + 1):
        for j in range(int((q[:, 1].min() - REACH) // 32), int((q[:, 1].max() + REACH) // 32) + 1): WALLS.setdefault((i, j), []).append(e)
def hidden(p, q):
    """Whether a wall stands between the camera and each point."""
    near = WALLS.get((int(p['x'] // 32), int(p['z'] // 32)))
    if not near: return np.zeros(len(q), bool)
    e = np.concatenate(near); o = np.array([p['x'], p['z']]); d = q - o; a, w = e[:, :2] - o, e[:, 2:] - e[:, :2]
    den = d[:, :1] * w[None, :, 1] - d[:, 1:] * w[None, :, 0]; den = np.where(np.abs(den) < 1e-9, 1e-9, den)
    t = (a[None, :, 0] * w[None, :, 1] - a[None, :, 1] * w[None, :, 0]) / den; u = (a[None, :, 0] * d[:, 1:] - a[None, :, 1] * d[:, :1]) / den
    return ((t > 0) & (t < .98) & (u >= 0) & (u <= 1)).any(1)
def strip(path, widths):
    p = np.array(path, float); w = np.broadcast_to(np.array(widths, float), len(p))[:, None] / 2; t = np.gradient(p, axis=0); n = np.c_[-t[:, 1], t[:, 0]] / np.maximum(np.hypot(*t.T), 1e-9)[:, None]
    return np.r_[p + n * w, (p - n * w)[::-1]]
def pieces():
    """Every traced piece of packed.json: its table, its outline and a middle point that encode.mjs can find it by."""
    D = json.load(open(city.W + '/packed.json')); shade = [s['at'] for s in json.load(open(city.W + '/shade.json'))['drop']]; out = []
    for r in D['rows']:
        if r['m2'] > 0: out.append(dict(k='rows', mat=r['mat'], shade=r['shade'], ring=np.array(r['poly'], float), at=r['poly'][0]))
    for r in D['lanes']:
        a, b = r['inner'], r['outer']; k = len(a) // 2; at = ((np.array(a[k]) + b[min(k, len(b) - 1)]) / 2).tolist()
        if not any(math.hypot(at[0] - x, at[1] - z) < .1 for x, z in shade): out.append(dict(k='lanes', mat=r['mat'], shade=r['shade'], ring=np.array(a + b[::-1], float), at=at))
    for k in ('drives', 'walks'):
        for r in D[k]:
            if 'id' in r and not r.get('likely'): out.append(dict(k=k, mat=r.get('mat', 'concrete'), shade=r.get('shade', 1), ring=strip(r['path'], r['widths']), at=r['path'][0]))
    return out
def lattice(ring):
    a, b = ring.min(0), ring.max(0); step = max(.5, ((b - a).prod() / 160) ** .5); X, Z = np.meshgrid(np.arange(a[0] + step / 2, b[0], step), np.arange(a[1] + step / 2, b[1], step)); c = np.c_[X.ravel(), Z.ravel()]
    f = ring.astype(np.float32).reshape(-1, 1, 2); return c[[cv2.pointPolygonTest(f, (float(x), float(z)), True) > .25 for x, z in c]] if len(c) else c.reshape(0, 2)
def look(L, index):
    """For every piece the photos that show it: number, points, share of green ones, middle distance."""
    grids = [lattice(l['ring']) for l in L]; own = np.concatenate([np.full(len(g), i) for i, g in enumerate(grids)]); pts = np.concatenate(grids); cell = {}
    for k, (x, z) in enumerate(pts): cell.setdefault((int(x // 16), int(z // 16)), []).append(k)
    def one(p):
        i, j = int(p['x'] // 16), int(p['z'] // 16); idx = np.array([k for a in range(i - 2, i + 3) for b in range(j - 2, j + 3) for k in cell.get((a, b), ())], int)
        if not len(idx): return []
        im = Image.open(p['path']); w, h = im.size; U, V, A = project(p, pts[idx]); d = np.hypot(*(pts[idx] - [p['x'], p['z']]).T); ok = (A > 1.5) & (d < REACH) & (U > 4) & (U < w - 4) & (V > 0) & (V < h - 4)
        if ok.sum() < 6: return []
        ok[ok] = ~hidden(p, pts[idx][ok])
        if ok.sum() < 6: return []
        im.draft('RGB', (w // 2, h // 2)); a = np.asarray(im.convert('RGB')).astype(np.float32); f = a.shape[1] / w; a = cv2.blur(a, (5, 3)); c = a[(V[ok] * f).astype(int).clip(0, a.shape[0] - 1), (U[ok] * f).astype(int).clip(0, a.shape[1] - 1)]
        g = (2 * c[:, 1] - c[:, 0] - c[:, 2]) / (c.sum(1) + 1); o = own[idx][ok]
        return [(int(r), p['n'], int((o == r).sum()), round(float((g[o == r] > GREEN).mean()), 2), round(float(np.median(d[ok][o == r])), 1)) for r in np.unique(o) if (o == r).sum() >= 6]
    seen = [[] for _ in L]
    with ThreadPoolExecutor(5) as e:
        for found in e.map(one, photos(index)):
            for r in found: seen[r[0]].append(r[1:])
    return seen
def share(seen):
    """One share of green for a piece, near photos and many points counting most."""
    if not seen: return None
    w = np.array([min(n, 40) / (4 + d) for _, n, _, d in seen]); return float((w * [s[2] for s in seen]).sum() / w.sum())
def wall(at):
    """Whether the building nearest to a point is a home."""
    best = (70., True)
    for b in city.M['buildings']:
        q = np.array(b['poly'], float); c = q.mean(0)
        if abs(c[0] - at[0]) > 70 or abs(c[1] - at[1]) > 70: continue
        d = np.roll(q, -1, 0) - q; t = np.clip(((at - q) * d).sum(1) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); best = min(best, (float(np.hypot(*(at - q - d * t[:, None]).T).min()), b.get('kind') in HOMES))
    return best[1]
def verdict(l, green):
    """Why a lane is left out, or None. On 22 December 2026 the photos showed 289 lanes. Verge were 83 in 100 dark asphalt ones, and
    beside a home 51 in 100 light asphalt and 60 in 100 dark concrete ones: such a lane is not believed without a photo.
    Beside a home 27 in 100 light concrete ones were verge, beside a shop 42, 32 and 14 in 100: those stay."""
    if l['k'] != 'lanes': return None
    if green is not None: return 'photo' if green >= LANE else None
    dark, asphalt = l['shade'] < 2, l['mat'] == 'asphalt'; return 'unlikely' if dark and asphalt or (dark or asphalt) and wall(np.array(l['at'])) else None
def main():
    L = pieces(); f = city.W + '/photoseen.json'; seen = json.load(open(f)) if 'judge' in sys.argv else look(L, os.environ['PHOTO_INDEX'])
    if len(seen) != len(L): sys.exit('photoseen.json is of another packed.json')
    json.dump(seen, open(f, 'w')); drop, all_ = [], []
    for l, s in zip(L, seen):
        g = share(s); why = verdict(l, g); all_.append({'k': l['k'], 'at': np.round(l['at'], 2).tolist(), 'green': g and round(g, 2), 'photos': [q[0] for q in s]})
        if why: drop.append({**all_[-1], 'at': list(map(float, l['at'])), 'why': why})
    json.dump({'drop': drop, 'pieces': all_}, open(city.W + '/photocheck.json', 'w'))
    for k in ('rows', 'lanes', 'drives', 'walks'): n = [a for a in all_ if a['k'] == k]; print(k, len(n), 'seen in a photo', sum(a['green'] is not None for a in n), *(('left out', {w: sum(d['why'] == w for d in drop) for w in ('photo', 'unlikely')}) if k == 'lanes' else ('to look at', sum((a['green'] or 0) >= LOOK for a in n))))
if __name__ == '__main__': main()
