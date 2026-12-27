"""Parking lanes that were only the shade or the crown of a tree. A lane the aerial shows as neither paved nor lit is
believed where it runs along a shop, a school or a church, whose own shadow hides it, and nowhere else. Writes shade.json:
the middles of the lanes that encode.mjs leaves out."""
import json, numpy as np
import city, tidy
HOMES = ('house', 'garage', 'carport', 'shed')
SEEN = [[-134.7, 1719.7], [397.8, 1649.2], [258.9, 1844.4], [156.8, 2668.8], [325.1, 1554.5]]   # lanes in the shadow of a shop the map calls a house, seen to be paved
def walls():
    out = []
    for b in city.M['buildings']:
        if b.get('kind') in HOMES: continue
        p = np.array(b['poly'], float); out.append((p.min(0) - 6, p.max(0) + 6, p, np.roll(p, -1, 0)))
    return out
def near(q, W):
    best = 99.
    for lo, hi, a, b in W:
        if (q < lo).any() or (q > hi).any(): continue
        d = b - a; t = np.clip(((q - a) * d).sum(1) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); best = min(best, float(np.hypot(*(q - a - d * t[:, None]).T).min()))
    return best
def main():
    W = walls(); out = []; seen = []
    for n, r in enumerate(json.load(open(city.W + '/packed.json'))['lanes']):
        a, b = np.array(r['inner'], float), np.array(r['outer'], float); poly = np.r_[a, b[::-1]]; x0, z0 = np.floor(poly.min(0) - 1); x1, z1 = np.ceil(poly.max(0) + 1); w, h = int((x1 - x0) * 3), int((z1 - z0) * 3)
        s, P, B, g, _ = tidy.layers(x0, z0, w, h); m = tidy.fill(np.zeros((h, w), np.uint8), [poly], x0, z0) > 0; m &= (s != 8) & (s != 9)
        if m.sum() < 9 or np.median(P[m]) >= 110: continue
        c = np.r_[0, np.hypot(*np.diff(b, axis=0).T).cumsum()]; t = np.linspace(0, c[-1], max(4, int(c[-1]))); wall = np.mean([near(np.array(q), W) < 3 for q in zip(np.interp(t, c, b[:, 0]), np.interp(t, c, b[:, 1]))])
        k = len(a) // 2; mid = poly.mean(0); (seen if wall >= .4 or any(np.hypot(mid[0] - x, mid[1] - z) < 2 for x, z in SEEN) else out).append({'n': n, 'at': ((a[k] + b[min(k, len(b) - 1)]) / 2).round(2).tolist(), 'wall': round(float(wall), 2), 'm2': round(float(m.sum() / 9))})
    json.dump({'drop': out, 'keep': seen}, open(city.W + '/shade.json', 'w')); print(len(out), 'lanes were shade,', sum(o['m2'] for o in out), 'm2;', len(seen), 'stay along a wall')
if __name__ == '__main__': main()
