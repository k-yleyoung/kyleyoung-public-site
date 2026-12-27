"""How wide every traced drive really is. classify.py looks at 3 m around a pixel, so an edge of paving comes out up to a metre
too far into the lawn, and a drive that strips.mjs measured there up to twice as wide. Here the picture itself is asked: the
colour from the drive's middle to the grass on either side, and where it has changed by half. strips.json -> strips.json: path
moved to the true middle, widths as measured, the flare at the street kept; under 1.9 m it is a walk. Drives with paving,
shade or too little contrast beside them stay as they are."""
import json, numpy as np, cv2
import city
FINE = 8; HALF = 7.; O = np.arange(-int(HALF * FINE), int(HALF * FINE) + 1) / FINE; MID = np.abs(O) <= .5
def across(path):
    """Colours and surfaces across the drive, every half metre along it, without its two ends."""
    p = np.array(path, float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; t = np.arange(2.5, c[-1] - 1, .5)
    if len(t) < 4: return None
    at = lambda t: np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]; q, d = at(t), at(t + 1) - at(t - 1); d /= np.hypot(*d.T)[:, None] + 1e-9; n = np.c_[-d[:, 1], d[:, 0]]
    lo, hi = np.floor(q.min(0) - HALF - 2), np.ceil(q.max(0) + HALF + 2); rgb, surface = city.mosaic(*lo, *hi); m = (((q[:, None] + n[:, None] * O[None, :, None]) - lo) * city.PX - .5).astype(np.float32)
    return cv2.remap(rgb.astype(np.float32), m[..., 0], m[..., 1], cv2.INTER_LINEAR), cv2.remap(surface, m[..., 0], m[..., 1], cv2.INTER_NEAREST)
def measure(path, w):
    """(width, how far the middle lies along the normal) or None."""
    r = across(path); found = []
    if r is None: return None
    for k in range(0, len(r[0]), 4):
        row = np.median(r[0][max(0, k - 3):k + 4], 0); middle = np.median(row[MID], 0); ends = []
        for side in (-1, 1):
            beside = np.flatnonzero((O * side > w / 2 + .6) & (O * side < w / 2 + 2.6))
            if not len(beside) or np.isin(r[1][k][beside], (7, 8, 9)).mean() > .3: break
            grass = np.median(row[beside], 0); a = middle - grass; far = np.linalg.norm(a)
            if far < 22: break
            v = (row - grass) @ a / far ** 2; z = np.flatnonzero(O * side > 0)[::side]; b = np.flatnonzero(v[z] < .5)
            if not len(b): break
            ends.append(abs(float(O[z[b[0]]])))
        else: found.append((ends[0] + ends[1], (ends[1] - ends[0]) / 2))
    if len(found) < 4: return None
    f = np.array(found); spread = np.percentile(f[:, 0], [25, 75])
    return None if spread[1] - spread[0] > 1.2 else (float(np.median(f[:, 0])), float(np.median(f[:, 1])))
def main():
    f = city.W + '/strips.json'; Q = json.load(open(f)); assert not Q.get('measured'), 'strips.json is measured already'; keep, change = [], []; walks = 0
    for d in Q['drives']:
        w = float(np.median(d['widths'])); m = measure(d['path'], w); keep.append(d)
        if not m or abs(m[0] - w) < .25 and abs(m[1]) < .2 or abs(m[1]) > 1.6: continue
        p = np.array(d['path'], float); t = np.gradient(p, axis=0); n = np.c_[-t[:, 1], t[:, 0]] / np.maximum(np.hypot(*t.T), 1e-9)[:, None]
        d['path'] = (p + n * m[1]).round(3).tolist(); d['widths'] = [round(m[0] + min(2., max(0., v - w)), 2) for v in d['widths']]; change.append(m[0] - w)
        if m[0] < 1.9: keep.pop(); d['widths'] = [round(m[0], 2)] * len(p); Q['paths'].append(d); walks += 1
    c = np.array(change); Q['drives'] = keep; Q['measured'] = True; json.dump(Q, open(f, 'w'))
    print(len(keep) + walks, 'drives,', len(c), 'put right:', int((c < -1).sum()), 'were over 1 m too wide,', int((c > 1).sum()), 'over 1 m too narrow,', walks, 'are walks; change', np.percentile(c, [5, 25, 50, 75, 95]).round(2).tolist())
if __name__ == '__main__': main()
