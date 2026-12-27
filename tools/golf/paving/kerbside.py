"""The walks other surveys placed from photos, as lines: they stay, tidy.py cuts the lots back beside them and join.py joins
a traced walk to them. Writes kerbside.json: { mapped }. The slabs the street kit used to lay 1.05 m past the kerb of every
street the road map gives a sidewalk are gone from the game (paving-survey.js, clearKerbsideWalks); 87 stretches were checked
on street photos, the ones beside schools no photo or aerial settles stand in hand-walks.json."""
import json, numpy as np
import city
W = [np.array(w, float) for w in city.M['walks']]; W = [np.roll(w, -1, 0) if np.hypot(*(w[1] - w[0])) > np.hypot(*(w[2] - w[1])) else w for w in W]   # corners 0 and 1 across the walk
runs = []
for w in W:
    c, wide = w.mean(0), float(np.hypot(*(w[1] - w[0])))
    if runs and np.hypot(*(c - runs[-1]['p'][-1])) < 3.5 and abs(wide - runs[-1]['w']) < .4: runs[-1]['p'].append(c)
    else: runs.append({'p': [c], 'w': wide})
def ends(p):
    """A run's middles, carried on half a slab at each end."""
    p = np.array(p); return np.r_[[p[0] - (p[1] - p[0]) / 2], p, [p[-1] + (p[-1] - p[-2]) / 2]].round(2).tolist()
mapped = [ends(r['p']) for r in runs if len(r['p']) > 1]
long = [s.round(2).tolist() for s in (np.array([(w[0] + w[1]) / 2, (w[2] + w[3]) / 2]) for w in W) if np.hypot(*(s[1] - s[0])) > 5]   # drawn as one slab a stretch
json.dump({'mapped': mapped + long}, open(city.W + '/kerbside.json', 'w')); print(len(mapped), '+', len(long), 'walks of other surveys')
