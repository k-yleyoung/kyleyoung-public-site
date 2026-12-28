"""Adds finds of fronts.py that the eye has confirmed on their sheet to photo-fronts.mjs.
usage: python3 pickfronts.py <finds.json> "w 1,8,11 d 9,17 t 40:0,85:-.5"      w walks, d drives, t drives of two wheel tracks
with the metres their middle lies to the right of the mark. Prints the rows for drive-tracks.js."""
import json, os, re, sys, numpy as np
H = os.path.dirname(os.path.abspath(__file__)) + '/photo-fronts.mjs'; F = json.load(open(sys.argv[1])); text = open(H).read()
old = [(m[1], *map(float, m.groups()[1:])) for m in re.finditer(r"\['(walk|drive)', \d+, \d+, [\d.]+, \[([-\d.]+), ([-\d.]+)\], \[([-\d.]+), ([-\d.]+)\]\]", text)]; mids = [(u, np.array([(a + c) / 2, (b + d) / 2])) for u, a, b, c, d in old]
new, words = [], sys.argv[2].split(); g = lambda p: f'[{p[0]:g}, {p[1]:g}]'
for kind, list_ in zip(words[::2], words[1::2]):
    for item in list_.split(','):
        k, _, aside = item.partition(':'); o = F[int(k)]; a, b = np.array(o['path'], float); l = np.hypot(*(b - a)); d = (b - a) / l; use = 'walk' if kind == 'w' else 'drive'
        if kind == 't': by = np.array([-d[1], d[0]]) * float(aside or 0); a, b = a + by, b + by
        w = np.clip(o['wide'], .9, 2.1) if use == 'walk' else 2.6 if kind == 't' else np.clip(o['wide'], 2.4, 6)
        if l < 1.2 or l > 28: print('length', k, round(l, 1)); continue
        if any(u == use and np.hypot(*((a + b) / 2 - q)) < 1.6 for u, q in mids): print('twice', k); continue
        a, b = a.round(1), b.round(1); mids.append((use, (a + b) / 2)); new.append(f"  ['{use}', {int(o['photo'])}, {o['house']}, {round(float(w), 1):g}, {g(a)}, {g(b)}],\n")
        if kind == 't': q = (a + d * min(5.2, l * .4)).round(1); print(f"track  [{int(o['photo'])}, {q[0]:g}, {q[1]:g}],")
assert text.endswith('];\n'); open(H + '.new', 'w').write(text[:-3] + ''.join(new) + '];\n'); os.replace(H + '.new', H); print(len(new), 'rows added to', len(old))
