#!/usr/bin/env python3
"""Reads garages from the driveways in the aerial tiles, for the houses no photo shows.

Step 2 of the DRIVES table in public/golf/js/neighbour-style.js (driveway-frames.mjs is step 1 and has the commands).
Needs numpy and Pillow. Three small nets learn from the photo-matched houses: which column of the front yard is a
drive that ends at a garage door, whether the front has a door at all, and whether a drive beside the house ends at a
door in its side wall. All figures printed are five-fold cross-validated. The same input gives the same table.

Front garages go into the table as the nets see them. Side garages are only proposed (--sheet draws them): fewer than half
of the proposals hold up, so the table takes only those in REVIEWED, where a drive visibly ends against the side wall.
"""
import argparse, json, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
MODULE = ROOT / 'public/golf/js/neighbour-style.js'
STEP = .4      # metres between the columns looked at
ROWS = 24      # samples from the wall to the road
# Side garages confirmed by eye on the aerial, as seen from the street (21 December 2026).
REVIEWED = {140: 'R', 306: 'L', 761: 'R', 56: 'L', 248: 'L', 199790608: 'L', 72666054: 'R', 71505583: 'R', 225252113: 'R', 77063282: 'R',
            74519620: 'R', 79234056: 'L', 1954144631: 'R', 135647130: 'R', 75556610: 'L', 2457154765: 'R'}


class Aerial:
    """Colours of the aerial tiles at world positions; earlier tiles win where they overlap."""
    def __init__(self, tiles):
        self.cells, self.images = {}, {}
        for t in tiles:
            for i in range(int(t['x0'] // 64), int((t['x1'] - 1e-6) // 64) + 1):
                for j in range(int(t['z0'] // 64), int((t['z1'] - 1e-6) // 64) + 1):
                    self.cells.setdefault((i, j), []).append(t)

    def image(self, t):
        if t['file'] not in self.images:
            self.images[t['file']] = np.asarray(Image.open(ROOT / 'public/golf/data2' / t['file']).convert('RGB'), np.float32)
        return self.images[t['file']]

    def __call__(self, x, z):
        out = np.full((x.size, 3), np.nan, np.float32)
        x, z, shape, done = x.ravel(), z.ravel(), x.shape, np.zeros(x.size, bool)
        for cell in sorted({(int(a), int(b)) for a, b in zip(x // 64, z // 64)}):
            for t in self.cells.get(cell, []):
                m = ~done & (x >= t['x0']) & (x < t['x1']) & (z >= t['z0']) & (z < t['z1'])
                if not m.any():
                    continue
                a = self.image(t)
                top = t['photoZ'] if t.get('photoZ') is not None else t['row'] * 256 - 1900
                px = ((x[m] - t['photoX']) / t['size'] * a.shape[1]).astype(int).clip(0, a.shape[1] - 1)
                py = ((z[m] - top) / t['size'] * a.shape[0]).astype(int).clip(0, a.shape[0] - 1)
                out[m] = a[py, px]
                done |= m
        return out.reshape(shape + (3,))


def tones(a, ref=None):
    """Red-green, green-blue and log lightness, less the yard's own medians: haze and exposure drop out."""
    s = a.sum(-1) + 1
    t = np.stack([(a[..., 0] - a[..., 1]) / s * 10, (a[..., 1] - a[..., 2]) / s * 10, np.log(s / 3)], -1)
    ref = np.median(t.reshape(-1, 3), 0) if ref is None else ref
    return t - ref, ref


def at(h, U, V):
    return U * h['r'][0] + V * h['f'][0], U * h['r'][1] + V * h['f'][1]


def columns(h, photo):
    """A description of every column of the front yard, from the wall (or the front line beside it) to the road."""
    if h['road'] is None or not 4 <= h['road'] <= 42:
        return None
    u = np.arange(h['u0'] - 6, h['u1'] + 6.01, STEP)
    wall = np.full(u.shape, np.nan)
    poly = np.array(h['poly'])
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        if abs(b[0] - a[0]) < .05:
            continue
        m = (u >= min(a[0], b[0])) & (u <= max(a[0], b[0]))
        wall = np.where(m, np.fmax(wall, a[1] + (u - a[0]) / (b[0] - a[0]) * (b[1] - a[1])), wall)
    near = np.where(np.isnan(wall), h['v1'], wall) + 1
    far = np.maximum(h['v1'] + h['road'] - 1.2, near + 2)
    t = (np.arange(ROWS) + .5) / ROWS
    V = near + (far - near) * t[:, None]
    a = photo(*at(h, np.broadcast_to(u, V.shape), V))
    if np.isnan(a).mean() > .05:
        return None
    T, ref = tones(np.nan_to_num(a))
    k = max(1, round(1.2 / STEP))
    kernel = np.ones(2 * k + 1) / (2 * k + 1)
    smooth = lambda x: np.apply_along_axis(lambda y: np.convolve(np.pad(y, k, mode='edge'), kernel, 'valid'), 1, x)
    rg, gb, light = (smooth(T[..., i]) for i in range(3))
    def summary(x):
        q = np.sort(x, 0)
        return [x.mean(0), q[int(ROWS * .2)], q[ROWS // 2], x[:8].mean(0), x[-8:].mean(0)]
    D = np.array(summary(rg) + summary(light) + [gb.mean(0)]).T
    off = round(4 / STEP)
    P = np.pad(D, ((off, off), (0, 0)), mode='edge')
    flank = np.maximum(P[:-2 * off], P[2 * off:])
    tail = [rg.std(0)[:, None], light.std(0)[:, None], np.full((len(u), 1), ref[0]), np.full((len(u), 1), ref[2])]
    return {'u': u, 'x': np.concatenate([D, D - flank, *tail], 1), 'ref': ref, 'near': near, 'far': far}


def fit(A, y, w, l=1e-2, hidden=16, steps=1500):
    """A one-layer net trained with Adam from a fixed start."""
    mean, sd = A.mean(0), A.std(0) + 1e-6
    Z, r = np.clip((A - mean) / sd, -4, 4), np.random.default_rng(0)
    P = [r.normal(0, .3, (Z.shape[1], hidden)), np.zeros(hidden), r.normal(0, .3, hidden), np.array(0.)]
    m, v = [np.zeros_like(p) for p in P], [np.zeros_like(p) for p in P]
    for t in range(1, steps + 1):
        H = np.tanh(Z @ P[0] + P[1])
        g = (1 / (1 + np.exp(-(H @ P[2] + P[3]))) - y) * w / w.sum()
        d = (g[:, None] * P[2]) * (1 - H * H)
        for k, gr in enumerate([Z.T @ d + l * P[0] * .1, d.sum(0), H.T @ g + l * P[2] * .1, g.sum()]):
            m[k], v[k] = .9 * m[k] + .1 * gr, .999 * v[k] + .001 * gr * gr
            P[k] = P[k] - .01 * (m[k] / (1 - .9 ** t)) / (np.sqrt(v[k] / (1 - .999 ** t)) + 1e-8)
    return mean, sd, P


def predict(model, A):
    mean, sd, P = model
    return 1 / (1 + np.exp(-(np.tanh(np.clip((A - mean) / sd, -4, 4) @ P[0] + P[1]) @ P[2] + P[3])))


def logit(p):
    return np.log((p + .02) / (1.02 - p))


def beside(h, c, p, s, photo, sheds):
    """Whether the ground along one side wall (s: -1 left, 1 right) is paved like the drive, and what stands behind."""
    u, edge = c['u'], h['u0'] if s < 0 else h['u1']
    outside = (u < edge - .6) if s < 0 else (u > edge + .6)
    best = np.flatnonzero(outside)[p[outside].argmax()]
    t = (np.arange(ROWS) + .5) / ROWS
    drive, _ = tones(np.nan_to_num(photo(*at(h, np.full(ROWS, u[best]), c['near'][best] + (c['far'][best] - c['near'][best]) * t))), c['ref'])
    paved, depth = np.median(drive, 0), h['v1'] - h['v0']
    scale = np.array([.35, .35, .3])
    def share(d0, d1, v0, v1):
        U, V = np.meshgrid(edge + s * np.arange(d0, d1, STEP), np.arange(v0, v1, STEP))
        T, _ = tones(np.nan_to_num(photo(*at(h, U, V))), c['ref'])
        return float((np.linalg.norm((T - paved) / scale, axis=-1) < np.linalg.norm(T / scale, axis=-1)).mean())
    front, back = share(1, 6.5, h['v1'] - depth * .5, h['v1']), share(1, 6.5, h['v0'], h['v1'] - depth * .5)
    behind = share(-4, 5, h['v0'] - 10, h['v0'] - 1)
    q = sheds - (edge * np.array(h['r']) + h['v0'] * np.array(h['f']))
    du, dv = (q @ h['r']) * s, q @ h['f']
    shed = float(((du > -9) & (du < 11) & (dv > -28) & (dv < depth)).any())
    inside = p[(u > h['u0'] + .8) & (u < h['u1'] - .8)]
    return [logit(p[best]), logit(inside.max() if inside.size else 0), abs(u[best] - edge), front, back, front - behind, behind, shed,
            float(np.linalg.norm(paved / scale)), h['u1'] - h['u0'], depth, h['road']]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('frames'); ap.add_argument('--write', action='store_true', help='replace DRIVES in neighbour-style.js')
    ap.add_argument('--sheet', help='draw the proposed side garages to this image'); args = ap.parse_args()
    data = json.loads(Path(args.frames).read_text())
    photo, sheds = Aerial(data['tiles']), np.array(data['sheds'])
    H = {h['id']: h for h in data['houses']}
    C = {i: c for i, h in H.items() if (c := columns(h, photo))}
    known = [i for i in C if H[i]['garage']]
    fold = {i: k % 5 for k, i in enumerate(np.random.default_rng(1).permutation(known))}
    face = lambda i: H[i]['garage']['face']

    def crossed(rows, train, X):
        """Probabilities for rows(i) of every house; a matched house is never judged by a net that saw it."""
        out, whole = {}, train(known)
        for k in range(5):
            model = train([i for i in known if fold[i] != k])
            out.update({i: predict(model, X(i)) for i in known if fold[i] == k})
        out.update({i: predict(whole, X(i)) for i in C if i not in out})
        return out

    # 1: columns that are a drive ending at a front garage door.
    def door_columns(ids):
        A, y, w = [], [], []
        for i in ids:
            if face(i) != 'front':
                continue
            h, g = H[i], H[i]['garage']
            d = abs(C[i]['u'] - (h['u0'] + g['u'] * (h['u1'] - h['u0'])))
            for m, label in ((d < np.clip(g['w'], 2.6, 7) / 2 - .6, 1), (d > np.clip(g['w'], 2.6, 7) / 2 + 1.5, 0)):
                A.append(C[i]['x'][m]); y.append(np.full(m.sum(), float(label))); w.append(np.full(m.sum(), 1 / max(1, m.sum())))
        return fit(np.concatenate(A), np.concatenate(y), np.concatenate(w))
    P = crossed(C, door_columns, lambda i: C[i]['x'])
    inside = lambda i: (C[i]['u'] >= H[i]['u0'] + .8) & (C[i]['u'] <= H[i]['u1'] - .8)
    place = lambda i: float((C[i]['u'][np.where(inside(i), P[i], -1).argmax()] - H[i]['u0']) / (H[i]['u1'] - H[i]['u0']))

    # 2: whether the front has a garage door at all.
    def whole(i):
        u, p, h, m = C[i]['u'], P[i], H[i], inside(i)
        a, l, r = p[m].max() if m.any() else 0, p[u < h['u0'] - 1].max(), p[u > h['u1'] + 1].max()
        w, d = h['u1'] - h['u0'], h['v1'] - h['v0']
        return np.array([logit(a), logit(l), logit(r), logit(max(l, r)), logit(a) - logit(max(l, r)), np.sort(p[m])[-6:].mean() if m.any() else 0,
                         w, d, w * d, h['road'], C[i]['ref'][0], C[i]['ref'][2]])
    W = {i: whole(i) for i in C}
    front_net = lambda ids: fit(np.array([W[i] for i in ids]), np.array([float(face(i) == 'front') for i in ids]), np.ones(len(ids)), 3e-2, 8, 1200)
    front = {i: float(q[0]) for i, q in crossed(C, front_net, lambda i: W[i][None]).items()}

    # 3: whether a drive beside the house ends at a door in that side wall, rather than at a garage behind.
    S = {i: np.array([beside(H[i], C[i], P[i], s, photo, sheds) for s in (-1, 1)]) for i in C}
    def side_net(ids):
        y = np.array([[float(face(i) == 'left'), float(face(i) == 'right')] for i in ids]).ravel()
        return fit(np.concatenate([S[i] for i in ids]), y, 1 + 5 * y, 3e-2, 8, 1200)
    side = crossed(C, side_net, lambda i: S[i])

    y = np.array([face(i) == 'front' for i in known]); q = np.array([front[i] for i in known])
    print(f'{len(H)} houses, {len(C)} with a clear front yard, {len(known)} of them photo-matched')
    print(f'front garage or not: {((q > .5) == y).mean():.1%} right (always "none": {1 - y.mean():.1%})')
    has = np.array([face(i) != 'none' for i in known]); blank = q <= .5
    print(f'no drive seen: {blank[has].mean():.0%} of homes with a garage, {blank[~has].mean():.0%} of those without, '
          f'so the odds of one there are {blank[has].mean() / blank[~has].mean():.2f} of the usual (UNPAVED in neighbour-style.js)')
    off = np.array([abs(place(i) - H[i]['garage']['u']) * (H[i]['u1'] - H[i]['u0']) for i in known if face(i) == 'front'])
    print(f'its place along the front: {(off < 2.5).mean():.1%} within 2.5 m')
    truth = np.array([[face(i) == 'left', face(i) == 'right'] for i in known]).ravel(); score = np.concatenate([side[i] for i in known])
    order = np.argsort(score); rank = np.empty(len(score)); rank[order] = np.arange(len(score))
    print(f'side garages: {truth.sum()} known, AUC {(rank[truth].mean() - (truth.sum() - 1) / 2) / (~truth).sum():.2f}')
    for cut in (.3, .4, .5, .6, .7, .8):
        m = score > cut
        print(f'   above {cut}: {m.sum():4d} called, {truth[m].mean() if m.any() else 0:.0%} right, {truth[m].sum() / truth.sum():.0%} of them found')
    if args.sheet:
        sheet(args.sheet, H, front, side, S, photo)
    table = encode(H, front, place, C)
    if args.write:
        rows = " +\n  ".join(f"'{table[k:k + 150]}'" for k in range(0, len(table), 150))
        fresh, n = re.subn(r"const DRIVES = '[^;]*;", lambda m: f'const DRIVES = {rows};', MODULE.read_text())
        assert n == 1, 'DRIVES not found in ' + str(MODULE)
        MODULE.write_text(fresh)


def spread(i):
    """0 to 1 from a house id."""
    x = (i * 0x9e3779b1) & 0xffffffff
    x ^= x >> 15
    x = (x * 0x85ebca6b) & 0xffffffff
    return (x ^ x >> 13) / 2 ** 32


def encode(H, front, place, C):
    """One letter a house, then its id less the one before in base 36. A-J: a front garage, by tenths from the left.
    K: the drive cannot be seen. L, M: a garage in the left or right wall. No entry: no garage."""
    def base36(n):
        digits = ''
        while True:
            digits, n = '0123456789abcdefghijklmnopqrstuvwxyz'[n % 36] + digits, n // 36
            if not n:
                return digits
    out, last, count = [], 0, {}
    for i in sorted(H):
        if H[i]['seen']:
            continue
        # Between .25 and .6 the call is open: as many houses get a garage as the odds say.
        if i in REVIEWED:
            letter = 'LM'['LR'.index(REVIEWED[i])]
        elif i not in front:
            letter = 'K'
        elif front[i] > .6 or .25 < front[i] and spread(i) < front[i]:
            letter = 'ABCDEFGHIJ'[int(np.clip(place(i) * 10, 0, 9))]
        else:
            continue
        kind = 'front' if letter < 'K' else 'hidden' if letter == 'K' else 'side'
        count[kind] = count.get(kind, 0) + 1
        out.append(letter + base36(i - last)); last = i
    print('table:', count, len(''.join(out)), 'characters')
    return ''.join(out)


def sheet(path, H, front, side, S, photo, size=250, across=8):
    """Draws the likely side garages, street at the bottom, for a look by eye."""
    rows = []
    for i, q in side.items():
        w, d = H[i]['u1'] - H[i]['u0'], H[i]['v1'] - H[i]['v0']
        for s in (0, 1):
            if not H[i]['seen'] and q[s] > .42 and front[i] < .45 and w > 8 and 80 < w * d < 620 and S[i][s][3:5].max() > .35:
                rows.append((float(q[s]), i, s))
    rows.sort(reverse=True)
    page = Image.new('RGB', (across * size, (len(rows) + across - 1) // across * (size + 14)))
    pen = ImageDraw.Draw(page)
    for k, (score, i, s) in enumerate(rows):
        h, left, top = H[i], k % across * size, k // across * (size + 14)
        mu, mv, g = (h['u0'] + h['u1']) / 2, (h['v0'] + h['v1']) / 2 + 2, np.linspace(-22, 22, size)
        page.paste(Image.fromarray(np.nan_to_num(photo(*at(h, *np.meshgrid(mu + g, mv + g)))).astype('uint8')), (left, top))
        ring = [(left + (u - mu + 22) / 44 * size, top + (v - mv + 22) / 44 * size) for u, v in h['poly']]
        pen.line(ring + ring[:1], fill=(255, 255, 0))
        pen.text((left + 2, top + size + 1), f"{i} {'LR'[s]} {score:.2f} {'reviewed ' + REVIEWED[i] if i in REVIEWED else ''}", fill=(255, 255, 255))
    page.save(path)
    print(len(rows), 'side garages proposed in', path)


if __name__ == '__main__':
    main()
