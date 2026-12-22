"""The street kit lays a sidewalk 1.05 m past the road's edge wherever the road map says "sidewalk", 10 km of it. The
aerial shows grass there almost everywhere: the real walks lie 2 to 7 m out, or there is none. Writes kerbside.json:
 former: the middles of those slabs, a list a run; paving-survey.js no longer lets the street kit lay them
 walks:  real walks beside those streets that the tracing missed, as seen on the aerial
 mapped: the walks other surveys placed from photos, which stay; tidy.py cuts the lots back beside them"""
import json, numpy as np
import city, refine
M = city.M; R = refine.ROADS; SEG = refine.SEG; W = [np.array(w, float) for w in M['walks']]; W = [np.roll(w, -1, 0) if np.hypot(*(w[1] - w[0])) > np.hypot(*(w[2] - w[1])) else w for w in W]   # corners 0 and 1 across the walk
# Middles of the lines beside a tagged street that were seen to be walks; the others are a highway's shoulder or gutter.
SEEN = [[234, 1026], [-133, 1127], [-273, 1167], [-184, 1166], [-133, 1206], [-707, 1211], [-41, 904], [234, 949], [-62, 1075], [258, -729], [507, 1222], [-41, 935]]
def edge(q):
    a, d = SEG[:, :2], SEG[:, 2:4] - SEG[:, :2]; t = np.clip(((q - a) * d).sum(1) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); v = np.hypot(*(q - a - d * t[:, None]).T) - SEG[:, 4]; k = int(v.argmin()); return float(v[k]), int(SEG[k, 5]), a[k] + d[k] * t[k]
def runs(items, gap):
    out = []
    for c, w, rid in items:
        if out and out[-1]['rid'] == rid and np.hypot(*(c - out[-1]['p'][-1])) < gap and abs(w - out[-1]['w']) < .4: out[-1]['p'].append(c)
        else: out.append({'p': [c], 'w': w, 'rid': rid})
    return out
def ends(r, slabs=None):
    """The run's middles, carried on half a slab at each end."""
    p = np.array(r['p'])
    if len(p) < 2: return None
    return np.r_[[p[0] - (p[1] - p[0]) / 2], p, [p[-1] + (p[-1] - p[-2]) / 2]].round(2).tolist()
tagged, other = [], []
for w in W:
    c = w.mean(0); v, k, _ = edge(c); (tagged if abs(v - 1.05) < .12 and R[k].get('sidewalk', 'none') != 'none' else other).append((c, float(np.hypot(*(w[1] - w[0]))), k))
former = runs(tagged, 9); walks = []; O = np.arange(-12, 61) / 6
for r in former:
    if len(r['p']) < 4: continue
    q, d, n, L = refine.sample([p.tolist() for p in r['p']]); _, _, foot = edge(q[len(q) // 2]); n = n * (1 if n[len(q) // 2] @ (q[len(q) // 2] - foot) > 0 else -1)
    keep = refine.O; refine.O = O; B = refine.across(q, d, n); refine.O = keep; score = np.nanmean(np.where(refine.ridge(B) > -30, np.clip(refine.ridge(B), -25, 25), np.nan), 0); k = int(np.nanargmax(score)); line = (q + n * O[k]).round(2); m = line[len(line) // 2]
    if score[k] > 5 and any(np.hypot(m[0] - x, m[1] - z) < 7 for x, z in SEEN): walks.append(line.tolist())
mapped = [e for e in map(ends, runs(other, 3.5 if len(other) else 9)) if e]; single = [[(w[0] + w[1]) / 2, (w[2] + w[3]) / 2] for w in W]
long = [np.array(s).round(2).tolist() for s, w in zip(single, W) if np.hypot(*(s[1] - s[0])) > 5]   # surveyed walks drawn as one slab a stretch
json.dump({'former': [e for e in map(ends, former) if e], 'walks': walks, 'mapped': mapped + long}, open(city.W + '/kerbside.json', 'w'))
print(len(former), 'tagged runs,', round(sum(np.hypot(*np.diff(np.array(r['p']), axis=0).T).sum() for r in former if len(r['p']) > 1)), 'm;', len(walks), 'real walks of', len(SEEN), '; mapped', len(mapped), '+', len(long))
