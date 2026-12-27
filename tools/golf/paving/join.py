"""A sidewalk that stops under a tree and goes on in the same line farther along is one sidewalk: the gap is laid too, unless
the aerial shows lawn there or a street runs through. Reads and rewrites walklines.json (refine.py) and looks at the walks of
the other surveys (kerbside.json) as well; adds { path, width, joined: metres }."""
import json, os, numpy as np
import city, refine, tidy
FAR, NEAR = 120, 8   # metres: the longest gap, and the longest that needs no look at the aerial (a drive, a front walk)
OPEN = np.array(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hand-walks.json')))['open'])
T = np.array(city.M['trees'], float).reshape(-1, 5); TREES = T[:, :2]; CROWN = T[:, 3]
def outward(p):
    """The end of a line and the way it runs there, over its last 8 m."""
    p = np.array(p, float); c = np.r_[0, np.hypot(*np.diff(p[::-1], axis=0).T).cumsum()]; t = min(8, c[-1]); q = [np.interp(t, c, p[::-1, k]) for k in (0, 1)]; d = p[-1] - q; return p[-1], d / (np.hypot(*d) or 1)
def lawn(path):
    """Share of the gap where the aerial shows open lawn: no pale line, no crown over it, no shade."""
    q, d, n, L = refine.sample(path); B = refine.across(q, d, n); R = refine.ridge(B); mid = np.abs(refine.O) <= .8; seen = R[:, mid].max(1) > 6
    near = np.hypot(q[:, None, 0] - TREES[None, :, 0], q[:, None, 1] - TREES[None, :, 1]) if len(q) < 60 else None
    hidden = (near < CROWN[None] + 2).any(1) if near is not None else np.array([(np.hypot(*(TREES - a).T) < CROWN + 2).any() for a in q]); dark = np.median(B[:, mid], 1) < 85
    return float((~seen & ~hidden & ~dark).mean()), float(seen.mean())
def cross(a, b): return float(a[0] * b[1] - a[1] * b[0])
def laid(a, b, segs):
    """Share of the gap where another walk lies already."""
    n = max(2, int(np.hypot(*(b - a)))); p = a + (b - a) * ((np.arange(n) + .5) / n)[:, None]; u, d = segs[:, :2], segs[:, 2:] - segs[:, :2]; hit = 0
    lo, hi = np.floor(np.minimum(a, b) - 2), np.ceil(np.maximum(a, b) + 2); s, *_ = tidy.layers(lo[0], lo[1], *((hi - lo) * city.PX).astype(int))
    for q in p: t = np.clip(((q - u) * d).sum(1) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); hit += np.hypot(*(q - u - d * t[:, None]).T).min() < 1 or s[int((q[1] - lo[1]) * city.PX), int((q[0] - lo[0]) * city.PX)] == 7
    return hit / n
def street_between(a, b):
    n = max(2, int(np.hypot(*(b - a)) * 2)); p = a + (b - a) * np.linspace(0, 1, n)[:, None]; S = refine.SEG; u, d = S[:, :2], S[:, 2:4] - S[:, :2]
    for q in p:
        t = np.clip(((q - u) * d).sum(1) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); e = np.hypot(*(q - u - d * t[:, None]).T) - S[:, 4]; k = np.flatnonzero(e < -.3)
        if any(refine.ROADS[int(S[i, 5])]['kind'] != 'service' for i in k): return True
    return False
def main():
    walks = [w for w in json.load(open(city.W + '/walklines.json')) if not w.get('joined')]; other = json.load(open(city.W + '/kerbside.json'))['mapped']; lines = [w['path'] for w in walks] + other; ends = []
    for i, p in enumerate(lines):
        if len(p) > 1: ends += [(i, *outward(p)), (i, *outward(p[::-1]))]
    P = np.array([e[1] for e in ends]); found = []; no = dict(hand=0, street=0, laid=0, lawn=0); segs = np.array([[*a, *b] for p in lines for a, b in zip(p, p[1:])], float)
    for k, (i, a, u) in enumerate(ends):
        best = None
        for m in np.flatnonzero(np.hypot(*(P - a).T) < FAR):
            j, b, v = ends[m]; g = np.hypot(*(b - a))
            if j == i or g < .4: continue
            w = (b - a) / g; side = abs(cross(u, b - a))
            if w @ u < .5 or side > max(.6, .03 * g) or abs(cross(v, a - b)) > max(.6, .03 * g) or w @ v > -.5: continue
            if best is None or g < best[0]: best = (g, m)
        if best: found.append((k, best[1], best[0]))
    pairs = {tuple(sorted(f[:2])): f[2] for f in found}; out = []
    for (k, m), g in sorted(pairs.items(), key=lambda e: e[1]):
        i, a, _ = ends[k]; j, b, _ = ends[m]
        if i >= len(walks) and j >= len(walks): continue   # both another survey's: theirs to join
        if np.hypot(*(OPEN - (a + b) / 2).T).min() < 3: no['hand'] += 1; continue
        if street_between(a, b): no['street'] += 1; continue
        if laid(a, b, segs) > .5: no['laid'] += 1; continue
        path = [a.round(2).tolist(), b.round(2).tolist()]; open_, seen = lawn(path) if g > NEAR else (0, 1)
        if open_ > .25: no['lawn'] += 1; continue
        ws = [walks[x]['width'] for x in (i, j) if x < len(walks) and walks[x]['width']]; out.append({'path': path, 'width': round(float(np.mean(ws)), 2) if ws else None, 'was': -1, 'seen': round(seen, 2), 'joined': round(float(g), 1)}); segs = np.r_[segs, [[*a, *b]]]
    json.dump(walks + out, open(city.W + '/walklines.json', 'w')); L = np.array([w['joined'] for w in out]); print(len(out), 'gaps laid,', round(L.sum()), 'm;', 'up to 8 m', int((L <= 8).sum()), 'to 30 m', int(((L > 8) & (L <= 30)).sum()), 'longer', int((L > 30).sum()), '; left open:', no)
if __name__ == '__main__': main()
