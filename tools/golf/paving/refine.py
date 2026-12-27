"""Puts every sidewalk on the pale line the aerial shows and measures how wide it is. packed.json, newwalks.json,
lanewalks.json and hand-walks.json -> walklines.json: { path, width, was } for each, `was` being its place in packed.json's list or -1.
A line moves only where a pale band as wide as a walk is seen beside it, darker ground on both its sides."""
import json, os, numpy as np, cv2
import city, tidy
ROADS = [r for r in city.M['roads'] if len(r['pts']) > 1]; SEG = np.array([[*a, *b, r['width'] / 2, i] for i, r in enumerate(ROADS) for a, b in zip(r['pts'], r['pts'][1:])], float)
PX = city.PX; FINE = 6; REACH = 2.2; BLOCK = 3.0   # samples a metre across, how far a line may move, metres averaged along it
O = np.arange(-int((REACH + 2) * FINE), int((REACH + 2) * FINE) + 1) / FINE
def sample(path):
    p = np.array(path, float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; n = max(2, int(round(c[-1] / BLOCK)) + 1); t = np.linspace(0, c[-1], n); q = np.c_[np.interp(t, c, p[:, 0]), np.interp(t, c, p[:, 1])]
    d = np.c_[np.interp(np.minimum(t + 1.5, c[-1]), c, p[:, 0]) - np.interp(np.maximum(t - 1.5, 0), c, p[:, 0]), np.interp(np.minimum(t + 1.5, c[-1]), c, p[:, 1]) - np.interp(np.maximum(t - 1.5, 0), c, p[:, 1])]; d /= np.hypot(*d.T)[:, None] + 1e-9
    return q, d, np.c_[-d[:, 1], d[:, 0]], c[-1]
def across(q, d, n):
    """Brightness across the line, one row a block, each the median of nine lines along it."""
    lo, hi = np.floor(q.min(0) - 6), np.ceil(q.max(0) + 6); w, h = ((hi - lo) * PX).astype(int); _, _, _, _, b = tidy.layers(lo[0], lo[1], w, h); out = []
    for k in np.linspace(-BLOCK, BLOCK, 9):
        P = q[:, None] + d[:, None] * k + n[:, None] * O[None, :, None]; m = ((P - lo) * PX - .5).astype(np.float32); out.append(cv2.remap(b, m[..., 0], m[..., 1], cv2.INTER_LINEAR, borderValue=0))
    return np.median(np.array(out), 0)
def ridge(B):
    """How much paler a 1.2 m band is than the darker... the paler of the two strips beside it, for each block and offset."""
    c = np.cumsum(np.c_[np.zeros(len(B)), B], 1); half = 3; band = np.full(B.shape, -99.); mean = lambda a, b: (c[:, b] - c[:, a]) / (b - a)
    for i in range(half + 6, B.shape[1] - half - 6): band[:, i] = mean(i - half, i + half + 1) - np.maximum(mean(i - 8, i - 5), mean(i + 6, i + 9))
    return np.clip(band, -30, 40)
def track(R):
    """The smoothest line along the ridge."""
    ok = np.abs(O) <= REACH; I = np.flatnonzero(ok); r = R[:, I] - 2.2 * np.abs(O[I]); step = np.abs(I[:, None] - I[None]) * 3.0; cost = r[0]; back = []
    for k in range(1, len(r)): m = cost[None] - step; b = m.argmax(1); back.append(b); cost = m[np.arange(len(I)), b] + r[k]
    j = [int(cost.argmax())]
    for b in back[::-1]: j.append(int(b[j[-1]]))
    return I[np.array(j[::-1])]
def width(B, at):
    import warnings; warnings.simplefilter('ignore', RuntimeWarning); P = np.array([row[i - 14:i + 15] if i >= 14 and i + 15 <= len(row) else np.full(29, np.nan) for row, i in zip(B, at)]); p = np.nanmedian(P, 0)
    if not np.isfinite(p).all(): return None
    top = p[12:17].mean(); out = 0
    for s in (-1, 1):
        side = p[14 + s * np.arange(4, 12)]; low = side[:6].min(); half = (top + low) / 2; k = 1
        while k < 13 and p[14 + s * k] > half: k += 1
        a, b = p[14 + s * (k - 1)], p[14 + s * k]; out += (k - 1 + (a - half) / max(a - b, 1e-6)) / FINE
        if top - low < 12: return None
    return out
def middle(path):
    p = np.array(path, float); c = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; return [float(np.interp(c[-1] / 2, c, p[:, k])) for k in (0, 1)]
def street(p):
    """How far a line keeps from the nearest road's edge, and that road."""
    m = p[len(p) // 2]; a, d = SEG[:, :2], SEG[:, 2:4] - SEG[:, :2]; e = []
    for q in p: t = np.clip(((q - a) * d).sum(1) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); v = np.hypot(*(q - a - d * t[:, None]).T) - SEG[:, 4]; k = int(v.argmin()); e.append((float(v[k]), int(SEG[k, 5])))
    e.sort(); v, k = e[len(e) // 2]; return round(v, 2), ROADS[k].get('name') or ROADS[k]['kind']
RUN, JOG = 27., .5
def level(p):
    """A sidewalk runs along its street. Where the line leaves the distance it keeps there over 27 m by more than half a metre, at an
    end or in a bump, it had slid onto a drive or a yard's own walk: it is put back. A lasting change of distance stays."""
    p = np.array(p, float)
    if len(p) < 4: return p
    d = np.gradient(p, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]; a, u = SEG[:, :2], SEG[:, 2:4] - SEG[:, :2]; l = np.hypot(*u.T) + 1e-9; F = np.full((len(p), len(ROADS)), np.nan); way = {}
    for k, q in enumerate(p):
        t = np.clip(((q - a) * u).sum(1) / l ** 2, 0, 1); e = q - a - u * t[:, None]; far = np.hypot(*e.T); ok = np.flatnonzero((far < SEG[:, 4] + 14) & (np.abs(u @ d[k]) / l > .8))
        for i in ok[np.argsort(-far[ok])]: j = int(SEG[i, 5]); F[k, j] = far[i]; way[k, j] = e[i] / max(far[i], 1e-6)
    n = np.isfinite(F).sum(0)
    if n.max() < max(3, .6 * len(p)): return p
    best = np.flatnonzero(n >= .9 * n.max()); j = int(best[np.nanmedian(F[:, best], 0).argmin()]); K = np.flatnonzero(np.isfinite(F[:, j])); f = F[K, j]; c = np.r_[0, np.hypot(*np.diff(p[K], axis=0).T).cumsum()]; out = p.copy()
    for x, k in enumerate(K):
        lo = min(c[x] - RUN / 2, c[-1] - RUN); hi = max(c[x] + RUN / 2, RUN); m = float(np.median(f[(c >= lo) & (c <= hi)]))
        if abs(f[x] - m) > JOG: out[k] = p[k] + way[k, j] * (m - f[x])
    return out
def main():
    D = json.load(open(city.W + '/packed.json')); hand = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hand-walks.json'))); no = np.array(hand['none']); L = [(s, i) for i, s in enumerate(D['sidewalks'])] + [(w, -1) for w in [w for w in hand['laid'] if isinstance(w, list)] + hand['seen']] + [(w['path'], -1) for f in ('lanewalks', 'newwalks') for w in json.load(open(f'{city.W}/{f}.json'))]; out = [None] * len(L); moved = []; ws = []
    for i in sorted(range(len(L)), key=lambda i: (L[i][0][0][0] // 256, L[i][0][0][1] // 256)):
        path, was = L[i]; q, d, n, length = sample(path); B = across(q, d, n); R = ridge(B); at = track(R); see = R[np.arange(len(at)), at]; seen = see > 7; o = np.where(seen, O[at], np.nan)
        if seen.mean() < .35 or len(q) < 3: p = level(q); jog = np.hypot(*(p - q).T).max() > JOG; out[i] = {'path': cv2.approxPolyDP(p[:, None].astype(np.float32), .12, False)[:, 0].astype(float).round(2).tolist() if jog else path, 'width': None, 'was': was, 'seen': round(float(seen.mean()), 2), 'pale': round(float(np.median(see)), 1), 'road': street(q)}; continue
        k = np.flatnonzero(seen); o = np.interp(np.arange(len(o)), k, O[at][k]); o = np.convolve(np.pad(o, 1, mode='edge'), [.25, .5, .25], 'valid'); p = level(q + n * o[:, None]); wd = width(B[seen], at[seen]); moved.append(float(np.median(np.abs(o)))); ws += [wd] if wd else []
        r = [[round(float(a), 2), round(float(b), 2)] for a, b in cv2.approxPolyDP(p[:, None].astype(np.float32), .12, False)[:, 0]]; out[i] = {'path': r, 'width': wd and round(float(wd), 2), 'was': was, 'seen': round(float(seen.mean()), 2), 'moved': round(moved[-1], 2), 'pale': round(float(np.median(see)), 1), 'road': street(p)}
    def on_lawn(w):
        p = np.array(w['path'], float); a, u = p[:-1], np.diff(p, axis=0); g = np.array(hand['lawn'])
        return w['road'][1] in hand['without'] and w['road'][0] < 9 or len(p) > 1 and min(np.hypot(*(q - a - u * np.clip(((q - a) * u).sum(1) / np.maximum((u ** 2).sum(1), 1e-9), 0, 1)[:, None]).T).min() for q in g) < 1.2
    lawn = [w for w in out if on_lawn(w)]; out = [w for w in out if not any(w is f for f in lawn)]; print('lawn, fence or railway:', len(lawn))
    out += [{**w, 'was': -1, 'seen': 1, 'pale': 0, 'road': street(np.array(w['path'], float))} for w in hand['laid'] + hand['unseen'] if isinstance(w, dict)]   # settled by eye, width and all
    # not a walk: settled by eye, or the pale shoulder of a highway
    false = [w for w in out if w['was'] >= 0 and (np.hypot(*(np.array(middle(L[w['was']][0])) - no).T).min() < 3 or w['road'][1].startswith(('MO ', 'US ')) and w['road'][0] < 4)]; out = [w for w in out if not any(w is f for f in false)]; print('no walk:', len(false))
    json.dump(out, open(city.W + '/walklines.json', 'w')); m = np.array(moved); w = np.array(ws); print(len(out), 'walks,', len(m), 'seen; moved over .3 m', int((m > .3).sum()), 'over .6', int((m > .6).sum()), 'over 1', int((m > 1).sum()), '; width', np.percentile(w, [5, 25, 50, 75, 95]).round(2), len(w))
if __name__ == '__main__': main()
