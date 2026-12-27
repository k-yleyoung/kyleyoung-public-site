// A sidewalk runs on through front walks and drives, and up to both edges of an alley. The tracing stops at whatever paving
// lay there, a metre before it; where that was a walk that moved since, or was laid a little to the side, lawn showed between.
import { readFileSync } from 'node:fs';
const FAR = 9, ASIDE = .9; // metres: the longest break that needs no look at the aerial; how far out of line the ends may lie
const HAND = JSON.parse(readFileSync(new URL('./hand-walks.json', import.meta.url))), OPEN = [...HAND.open, ...HAND.lawn, ...HAND.none]; // looked at: lawn
const inside = (x, z, ring) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) odd = !odd; } return odd; };
const edge = ([x, z], road) => Math.min(...road.pts.slice(1).map((b, i) => { const a = road.pts[i], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t) - road.width / 2; }));
/** The end of a line, and the way it runs there over its last metres. */
function outward(path) {
  const [x, z] = path.at(-1); let i = path.length - 2;
  while (i > 0 && Math.hypot(x - path[i][0], z - path[i][1]) < 4) i--;
  const l = Math.hypot(x - path[i][0], z - path[i][1]) || 1; return { at: [x, z], dir: [(x - path[i][0]) / l, (z - path[i][1]) / l] };
}
/** Carries the ends of `sidewalks` ({ path }) on to each other, in place. */
export function runThrough(sidewalks, { roads, buildings }) {
  const ends = sidewalks.flatMap((r, i) => [{ i, last: true, ...outward(r.path) }, { i, last: false, ...outward(r.path.slice().reverse()) }]), pairs = [], used = new Set(), n = { joined: 0, alley: 0, street: 0, open: 0, wall: 0 }; let metres = 0;
  ends.forEach((a, k) => { for (let m = k + 1; m < ends.length; m++) { const b = ends[m], x = b.at[0] - a.at[0], z = b.at[1] - a.at[1]; if (b.i === a.i || Math.abs(x) > FAR || Math.abs(z) > FAR) continue; const g = Math.hypot(x, z); if (g < .1 || g > FAR) continue;
    const u = [x / g, z / g], along = a.dir[0] * u[0] + a.dir[1] * u[1], back = b.dir[0] * u[0] + b.dir[1] * u[1]; if (along < .8 || back > -.8 || Math.abs(a.dir[0] * z - a.dir[1] * x) > ASIDE || Math.abs(b.dir[0] * z - b.dir[1] * x) > ASIDE) continue; pairs.push({ a, b, g, u }); } });
  const streets = roads.filter(r => r.pts.length > 1).map(r => ({ r, box: [Math.min(...r.pts.map(p => p[0])), Math.min(...r.pts.map(p => p[1])), Math.max(...r.pts.map(p => p[0])), Math.max(...r.pts.map(p => p[1]))] }));
  const carry = ({ i, last }, p) => { const { path } = sidewalks[i]; if (last) path.push(p); else path.unshift(p); };
  for (const { a, b, g, u } of pairs.sort((p, q) => p.g - q.g)) {
    if (used.has(a) || used.has(b)) continue;
    const point = s => [a.at[0] + u[0] * s, a.at[1] + u[1] * s], steps = Array.from({ length: Math.ceil(g / .1) + 1 }, (_, q) => Math.min(g, q * .1)), mid = point(g / 2);
    if (OPEN.some(([x, z]) => Math.hypot(x - mid[0], z - mid[1]) < 3)) { n.open++; continue; }
    const near = box => box[0] < mid[0] + 20 && box[2] > mid[0] - 20 && box[1] < mid[1] + 20 && box[3] > mid[1] - 20;
    const crossed = streets.filter(({ box, r }) => near(box) && steps.some(s => edge(point(s), r) < 0)).map(({ r }) => r);
    if (crossed.some(r => r.kind !== 'service')) { n.street++; continue; }
    if (steps.some(s => buildings.some(q => Math.abs(q.poly[0][0] - mid[0]) < 90 && Math.abs(q.poly[0][1] - mid[1]) < 90 && inside(...point(s), q.poly)))) { n.wall++; continue; }
    used.add(a); used.add(b);
    if (!crossed.length) { carry(a, b.at); n.joined++; metres += g; continue; }
    const on = s => crossed.some(r => edge(point(s), r) < .02), first = steps.findIndex(on), last = steps.findLastIndex(on); n.alley++;
    if (first > 1) { carry(a, point(steps[first - 1])); metres += steps[first - 1]; }
    if (last < steps.length - 2) { carry(b, point(steps[last + 1])); metres += g - steps[last + 1]; }
  }
  return { ...n, metres: Math.round(metres) };
}
