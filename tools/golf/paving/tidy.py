"""Between pick.mjs and pack.mjs: gives the traced lots the outline a surveyor would draw. keep.json -> tidy.json.
Parked cars and their shadows leave notches in a lot's edge: a notch is filled, along the lot's own directions, unless
grass is seen in it. The other way round the tracing runs over the narrow strip of grass beside a sidewalk: there it is
cut back, on whichever side of the walk the ground is darker and greener than the concrete."""
import json, math, sys, functools, numpy as np, cv2
import city
PX = city.PX; W = city.W; T = city.M['tiles']
city.raster = functools.lru_cache(200)(city.raster)
load = lambda f, d=None: json.load(open(f'{W}/{f}.json'))
def layers(x0, z0, w, h):
    """Surface codes, paving share, brightness and greenness of a rectangle, w by h pixels."""
    s = np.full((h, w), 255, np.uint8); p = np.zeros((h, w), np.uint8); l = np.zeros((h, w), np.uint8); g = np.zeros((h, w), np.float32); b = g.copy(); x1, z1 = x0 + w / PX, z0 + h / PX
    for t in T:
        a0, a1, b0, b1 = max(x0, t['x0']), min(x1, t['x1']), max(z0, t['z0']), min(z1, t['z1'])
        if a1 <= a0 or b1 <= b0: continue
        dx, dy, n, m = (int(round(v * PX)) for v in (a0 - x0, b0 - z0, a1 - a0, b1 - b0)); n, m = min(n, w - dx), min(m, h - dy)
        sx, sy = int(round((a0 - t['x0']) * PX)), int(round((b0 - t['z0']) * PX))
        for o, k in ((s, 's'), (p, 'p'), (l, 'l')):
            q = city.raster(k + t['raster'][1:]).reshape(t['h'], t['w'])[sy:sy + m, sx:sx + n]; o[dy:dy + q.shape[0], dx:dx + q.shape[1]] = q
        top = t['photoZ'] if t.get('photoZ') is not None else t['row'] * 256 - 1900; px, py = int(round((a0 - t['photoX']) * PX)), int(round((b0 - top) * PX))
        q = city.tile_rgb(t)[py:py + m, px:px + n].astype(np.float32); g[dy:dy + q.shape[0], dx:dx + q.shape[1]] = q[..., 1] - (q[..., 0] + q[..., 2]) / 2; b[dy:dy + q.shape[0], dx:dx + q.shape[1]] = q.mean(2)
    return s, p, l, g, b
def fill(m, polys, x0, z0, v=1):
    for q in polys: cv2.fillPoly(m, [np.round((np.array(q, float) - [x0, z0]) * PX * 16 - 8).astype(np.int32)], v, shift=4)
    return m
class Near:
    """Shapes by the 32 m cell their box touches."""
    def __init__(self, polys):
        self.p = [p for p in polys if len(p) > 1]; self.b = np.array([[*np.min(p, 0), *np.max(p, 0)] for p in self.p], float)
    def __call__(self, x0, z0, x1, z1): b = self.b; return [self.p[i] for i in np.flatnonzero((b[:, 0] < x1) & (b[:, 2] > x0) & (b[:, 1] < z1) & (b[:, 3] > z0))]
def strip(path, widths):
    p = np.array(path, float); g = np.gradient(p, axis=0); g /= np.hypot(*g.T)[:, None] + 1e-9; n = np.c_[-g[:, 1], g[:, 0]] * (np.array(widths)[:, None] / 2); return np.r_[p + n, (p - n)[::-1]].tolist()
def line(length, angle):
    r = max(1, int(round(length * PX / 2))); k = np.zeros((2 * r + 1, 2 * r + 1), np.uint8); a, b = r * math.cos(angle), r * math.sin(angle); cv2.line(k, (int(round(r - a)), int(round(r - b))), (int(round(r + a)), int(round(r + b))), 1); return k
def axis(poly):
    p = np.array(poly, float); d = np.roll(p, -1, 0) - p; l = np.hypot(*d.T); a = np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 90; best = max(range(90), key=lambda k: (l * (np.abs((a - k + 45) % 90 - 45) < 3)).sum()); near = np.abs((a - best + 45) % 90 - 45) < 3
    return math.radians(best + ((((a - best + 45) % 90 - 45) * l)[near].sum() / max(l[near].sum(), 1e-9)))
def verges(walks, x0, z0, shape, g, b, concrete):
    """Grass beside the walks here, seen as ground darker and greener than the walk for some length. In a concrete lot plain
    darker ground will do: a strip a metre wide is too blurred to look green, and concrete it is not."""
    out = np.zeros(shape, np.uint8); h, w = shape; O = np.arange(-15, 16)
    for q in walks:
        p = np.array(q, float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]
        if c[-1] < 6: continue
        t = np.arange(0, c[-1], 1 / PX); s = np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]; d = np.gradient(s, axis=0); d /= np.hypot(*d.T)[:, None] + 1e-9; n = np.c_[-d[:, 1], d[:, 0]]
        P = s[None] + n[None] * (O / PX)[:, None, None]; j, i = ((P[..., 1] - z0) * PX).astype(int), ((P[..., 0] - x0) * PX).astype(int); ok = (i >= 0) & (j >= 0) & (i < w) & (j < h); i, j = np.clip(i, 0, w - 1), np.clip(j, 0, h - 1)
        mean = lambda v, k=25: cv2.blur(np.where(ok, v[j, i], 0).astype(np.float32), (k, 1)) / np.maximum(cv2.blur(ok.astype(np.float32), (k, 1)), 1e-3); B, G, here = mean(b), mean(g), mean(b, 5)   # a drive across the verge shows only close up
        mid = B[13:18].max(0); at = 13 + np.argmax(B[13:18], 0); green = G[at, np.arange(len(t))]
        for sg in (-1, 1):
            lawn = np.zeros((len(O), len(t)), bool); on = np.ones(len(t), bool)
            for r in range(2, 15):
                k = 15 + sg * r; seen = ((B[k] < mid - 7) & (G[k] > green + 1.2) | (B[k] < mid - 25) & concrete) & (here[k] < mid - (22 if concrete else 6)) & ok[k]
                if r <= 3: lawn[k] = seen; continue   # may still be the walk's own edge
                on &= seen; lawn[k] = on
            wide = lawn.sum(0) >= 2; run = cv2.morphologyEx(wide.astype(np.uint8)[None], cv2.MORPH_OPEN, np.ones((1, 24), np.uint8))[0] > 0; run = cv2.morphologyEx(run.astype(np.uint8)[None], cv2.MORPH_CLOSE, np.ones((1, 5), np.uint8))[0] > 0
            r, c_ = np.nonzero(lawn & run[None]); r2 = r[ok[r, c_]]; c2 = c_[ok[r, c_]]; out[j[r2, c2], i[r2, c2]] = 1
    return cv2.morphologyEx(out, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
def rings(m, x0, z0, least=9):
    """Outlines of a mask, holes with their owner."""
    k = 3; big = np.kron(m, np.ones((k, k), np.uint8)); cs, hi = cv2.findContours(big, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    if hi is None: return out
    to = lambda c, tol: ((cv2.approxPolyDP(c, tol * PX * k, True)[:, 0] + .5) / (PX * k) + [x0, z0]).round(2).tolist()
    for i, c in enumerate(cs):
        if hi[0][i][3] >= 0: continue
        holes = [cs[j] for j in range(len(cs)) if hi[0][j][3] == i]; area = (cv2.contourArea(c) - sum(cv2.contourArea(q) for q in holes)) / (PX * k) ** 2
        if area < least: continue
        q = to(c, .35)
        if len(q) > 2: out.append((area, q, [h for h in (to(c2, .35) for c2 in holes if cv2.contourArea(c2) / (PX * k) ** 2 > 1.4) if len(h) > 2]))
    return out
# Ground no lot may take in, though the aerial's tone says paved.
GRASS = [[[-219, 3545], [-205, 3545], [-205, 3676], [-218, 3676], [-218, 3619], [-219, 3619]]]   # the ditch full of dry cattails along a wall, photos 5431 and 5432
def main(only=None):
    lots = load('keep'); D = load('packed'); lines = load('walklines'); kerb = load('kerbside'); walks = Near([w['path'] for w in lines] + kerb['mapped']); mapped = Near(city.M['walks']); strips = Near([strip(w['path'], [(w['width'] or 1.35) + .15] * len(w['path'])) for w in lines]); was = Near([strip(s, [1.6] * len(s)) for s in D['sidewalks']]); hand = [r['poly'] for r in city.M['rows'] if r['material'] in ('asphalt', 'concrete', 'gravel')]
    around = Near([l['poly'] for l in lots] + hand + [l['inner'] + l['outer'][::-1] for l in D['lanes']] + [strip(d['path'], d['widths']) for d in D['drives']]); order = sorted(range(len(lots)), key=lambda i: (lots[i]['c'][0] // 256, lots[i]['c'][1] // 256)); out = {}; n = {'filled': 0, 'cut': 0, 'gone': 0}; sums = [0., 0.]
    for i in order:
        L = lots[i]; p = np.array(L['poly'], float)
        if only and not (only[0] < L['c'][0] < only[2] and only[1] < L['c'][1] < only[3]): continue
        x0, z0 = np.floor(p.min(0) - 6); x1, z1 = np.ceil(p.max(0) + 6); w, h = int((x1 - x0) * PX), int((z1 - z0) * PX); s, P, B, g, b = layers(x0, z0, w, h)
        A = fill(np.zeros((h, w), np.uint8), [L['poly']], x0, z0); fill(A, L['holes'], x0, z0, 0); A0 = A.copy()
        K = np.isin(s, (7, 8, 9)).astype(np.uint8); fill(K, mapped(x0, z0, x1, z1), x0, z0); fill(K, [q for q in around(x0, z0, x1, z1) if q is not L['poly']], x0, z0); grass = (P < 100) & (B > 78) & (g > (6 if L['off'] else 2));   # greener than concrete, which looks warmer with the leaves off
        a = axis(L['poly'])
        # the tracer left a walk open where it, or the street kit, thought it was; that ground belongs to the lot again, the walk is cut anew below
        old = fill(np.zeros((h, w), np.uint8), was(x0, z0, x1, z1), x0, z0); A[(old > 0) & (A == 0) & (K == 0) & ~grass & (cv2.dilate(A, np.ones((7, 7), np.uint8)) > 0)] = 1
        for length, base, most, share in ((3.4, A, 40, .45), (2.4, A | K, 30, .3)) + (() if L.get('home') else ((13., A, 110, .15),)):
            for turn in (0, math.pi / 2):
                k = line(length, a + turn); c = cv2.morphologyEx(base, cv2.MORPH_CLOSE, k, borderType=cv2.BORDER_CONSTANT, borderValue=0); new = ((c > 0) & (A == 0) & (K == 0)).astype(np.uint8); cnt, lab, st, _ = cv2.connectedComponentsWithStats(new, connectivity=4)
                for q in range(1, cnt):
                    if st[q, 4] < 6 or st[q, 4] > most * PX * PX: continue
                    m = lab == q
                    if grass[m].mean() < share and (cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8)) & A).any(): A[m] = 1
        sums[0] += (A > A0).sum() / 9; near = walks(x0, z0, x1, z1); cut = 0
        if near:
            v = verges(near, x0, z0, A.shape, g, b, L['cls'] == 2); hit = (v & A).sum() / 9
            if hit > 2.5: A[v > 0] = 0; cut = hit
            A[fill(np.zeros((h, w), np.uint8), strips(x0, z0, x1, z1), x0, z0) > 0] = 0
            if cut: A = cv2.morphologyEx(A, cv2.MORPH_OPEN, np.ones((4, 4), np.uint8))
        A[fill(np.zeros((h, w), np.uint8), [q for q in GRASS if np.min(q, 0)[0] < x1 and np.max(q, 0)[0] > x0 and np.min(q, 0)[1] < z1 and np.max(q, 0)[1] > z0], x0, z0) > 0] = 0
        sums[1] += cut; more = (A > A0).sum() / 9; less = (A < A0).sum() / 9
        if more < 1.5 and less < 1.5: out[i] = [L]; continue
        n['filled'] += more >= 1.5; n['cut'] += cut > 0; r = rings(A, x0, z0, 4 if near else 9); n['gone'] += not r
        out[i] = [{**L, 'poly': q, 'holes': hs, 'm2': round(ar), 'c0': L['c'], 'c': np.mean(q, 0).tolist(), 'tidied': True} for ar, q, hs in r]
    if only: return lots, out
    json.dump([q for i in range(len(lots)) for q in out[i]], open(W + '/tidy.json', 'w')); print(len(lots), 'lots,', n, 'filled %.0f m2, cut %.0f m2' % tuple(sums), 'points', sum(len(q['poly']) + sum(map(len, q['holes'])) for o in out.values() for q in o), 'before', sum(len(q['poly']) + sum(map(len, q['holes'])) for q in lots))
if __name__ == '__main__': main()
