"""Where the drives that lie "on some evidence" really are. likely.mjs puts them beside a house on the blurred paving map; a third
lay a metre or two beside the real drive, on a front walk or on lawn. For each one this asks the street photos (how green is the
ground, at every distance to the side) and then the aerial (a band that differs from the lawn on both its sides).
packed.json -> settled.json: { house: { what: "drive" | "walk" | "none", path, width, by } }, read by likely.mjs when pack.mjs runs again.
usage: PHOTO_INDEX=<photo-index.json> PAVING_DIR=<folder> python3 settle.py"""
import json, os, warnings, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import city, photocheck as pc
STEP = .2; O = np.arange(-7, 7.01, STEP); FAR = 4.6   # metres to the side that are looked at; how far a drive may move
warnings.simplefilter('ignore', RuntimeWarning)
def bands(low):
    """Runs of true with something else on both sides: (first, last)."""
    out, k = [], 0
    while k < len(low):
        if low[k]:
            e = k
            while e + 1 < len(low) and low[e + 1]: e += 1
            if k > 0 and e < len(low) - 1: out.append((k, e))
            k = e
        k += 1
    return out
def pick(low, widest=7.5):
    """The band nearest to where the drive lies now: (its middle, its width)."""
    b = [((O[k] + O[e]) / 2, (e - k + 1) * STEP) for k, e in bands(low)]; b = [v for v in b if .9 <= v[1] <= widest and abs(v[0]) - v[1] / 2 < FAR - 1.4]
    drives = [v for v in b if v[1] >= 1.9]; return min(drives or b, key=lambda v: abs(v[0])) if b else None
def frame(path):
    a, b = np.array(path[0], float), np.array(path[-1], float); l = np.hypot(*(b - a)); d = (b - a) / l; return a, d, np.array([-d[1], d[0]]), l
def WALL(p): return any(cv2.pointPolygonTest(q, (float(p[0]), float(p[1])), False) >= 0 for q, c in HOUSES if np.hypot(*(c - p)) < 40)
HOUSES = [(np.array(b['poly'], np.float32), np.mean(b['poly'], 0)) for b in city.M['buildings']]
def main():
    D = json.load(open(city.W + '/packed.json')); L = [d for d in D['drives'] if d.get('some')]; F = [frame(d['path']) for d in L]; photos = pc.photos(os.environ['PHOTO_INDEX']); XY = np.array([[p['x'], p['z']] for p in photos]); green = [[] for _ in L]; jobs = {}
    for i, (a, d, n, l) in enumerate(F):
        for m in np.flatnonzero(np.hypot(*(XY - a - d * l / 2).T) < 30): jobs.setdefault(int(m), []).append(i)
    def one(m):
        p = photos[m]; im = Image.open(p['path']); w, h = im.size; a_ = cv2.blur(np.asarray(im.convert('RGB')).astype(np.float32), (3, 3)); out = []
        for i in jobs[m]:
            a, d, n, l = F[i]; s = np.arange(.8, min(l, 14) - .3, .7); q = a + d * s[:, None]; G = np.full((len(s), len(O)), np.nan); hid = pc.hidden(p, q)
            for j, o in enumerate(O):
                U, V, A = pc.project(p, q + n * o); ok = np.isfinite(U) & (A > 2) & (A < 26) & (U > 2) & (U < w - 3) & (V > 2) & (V < h - 3) & ~hid; c = a_[V[ok].astype(int), U[ok].astype(int)]; G[ok, j] = (2 * c[:, 1] - c[:, 0] - c[:, 2]) / (c.sum(1) + 1) > .05
            if np.isfinite(G[:, np.abs(O) < 2]).mean() > .5 and len(s) >= 4: out.append((i, p['n'], G))
        return out
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(one, jobs):
            for i, n, G in r: green[i].append((n, G))
    done = {}; count = {}
    for i, d in enumerate(L):
        a, u, n, l = F[i]; got = None; by = None; mid = np.abs(O) <= 1
        if green[i]:
            g = np.nanmean(np.concatenate([x[1] for x in green[i]]), 0); g = np.convolve(np.pad(np.nan_to_num(g, nan=1), 1, mode='edge'), [.25, .5, .25], 'valid'); got = pick(g < .42); by = 'photo ' + green[i][0][0]
            if not got and g[mid].mean() < .5: got = (0., 2.8); by += ', no edge'
        s = np.arange(1., l - .5, .4); lo = np.floor(np.minimum(a, a + u * l) - 9); hi = np.ceil(np.maximum(a, a + u * l) + 9); rgb, sf = city.mosaic(*lo, *hi); q = ((a + u * s[:, None])[:, None] + n * O[None, :, None] - lo) * city.PX - .5; m = q.astype(np.float32); row = np.median(cv2.remap(rgb.astype(np.float32), m[..., 0], m[..., 1], cv2.INTER_LINEAR), 0)
        hard = np.isin(cv2.remap(sf, m[..., 0], m[..., 1], cv2.INTER_NEAREST), (7, 8, 9)).mean(0) > .4; lawn = ~hard & (np.abs(O) > 1.2); air = None
        if lawn.sum() > 12:
            tone = row - np.median(row[lawn], 0); light = tone.sum(1) / 3; warm = np.abs((row[:, 0] - row[:, 2]) / (row.sum(1) + 1) - np.median((row[lawn, 0] - row[lawn, 2]) / (row[lawn].sum(1) + 1))); top = np.max(light[np.abs(O) < FAR]); air = pick((light > max(12, top * .5)) & ~hard) if top > 18 else None
        what = got or (air if not green[i] else None); by = by if got else 'aerial' if what else 'photo ' + green[i][0][0] + ' sees lawn' if green[i] else 'nothing'
        if got and air and abs(got[0] - air[0]) < 1.2 and air[1] < 6 and (air[1] >= 1.9) == (got[1] >= 1.9): what = air; by += ' and aerial'   # the photo says that there is one, the aerial where exactly
        # a narrow band is a front walk only straight at the wall; beside the house it is half a drive, the rest in shade or under a car
        if what and what[1] < 1.9 and not (WALL(a + n * what[0] + u * (l + 1)) and (not green[i] or 'aerial' in by)): what = (what[0], 2.5) if not green[i] or 'aerial' in by or abs(what[0]) < 1.5 else None
        kind = 'none' if not what and green[i] else 'keep' if not what else 'walk' if what[1] < 1.9 else 'drive'; count[kind + ', ' + by.split(' ')[0]] = count.get(kind + ', ' + by.split(' ')[0], 0) + 1
        if kind == 'keep': continue
        done[d['id']] = dict(what=kind, by=by, was=[d['path'][0], d['path'][-1]], **({'path': [(np.array(p) + n * what[0]).round(2).tolist() for p in (d['path'][0], d['path'][-1])], 'width': round(float(min(what[1], 6)), 2)} if what else {}))
    json.dump(done, open(city.W + '/settled.json', 'w')); mv = [abs(np.hypot(*(np.array(v['path'][0]) - v['was'][0]))) for v in done.values() if 'path' in v]; print(len(L), 'drives on some evidence:', count, '; moved', np.percentile(mv, [25, 50, 75, 95]).round(2).tolist())
if __name__ == '__main__': main()
