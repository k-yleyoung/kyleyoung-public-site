// Drives and walks for the houses whose own no picture shows: where the ground leaves room, on the best evidence there is,
// until as many houses have one as in the street photos.
import { existsSync, readFileSync } from 'node:fs';
import { M, W, median, resample, TOWN, leafOff, tileAt } from './base.mjs';
import { inside, nearestBuilding, buildingAt, P, L, S } from './geo.mjs';
import { strip } from './strip.mjs';
const SHOWN = .62; // from here on the picture itself shows the drive; weaker ones lay on lawn in half of a sample
export const DRIVE_SHARE = +(process.env.SHARE ?? .68);
const WALK_SHARE = .27; // of the photographed houses, 767 of 2,803 have a front walk
/**
 * How much of a walk shows on the aerial as a line paler than the lawn on both sides, and how much lies in the dark. Half of
 * it does for 16 to 29 % of the 790 walks photos prove, for 2 to 5 % of the houses whose photo shows none, and as many
 * lines on open lawn: good for an order, not for a yes or no.
 */
export function paleLine(path) {
  let n = 0, seen = 0, dim = 0;
  for (const p of resample(path, .4)) {
    const at = d => L(p.x - p.tz * d, p.z + p.tx * d), mid = Math.max(at(-.35), at(0), at(.35)), side = Math.max(Math.min(at(-1.3), at(-1.8)), Math.min(at(1.3), at(1.8)));
    n++; if (mid < 88) dim++; else if (mid > side + 9) seen++;
  }
  return { seen: seen / n, dim: dim / n };
}
const hash = id => { const n = Math.imul(id ^ 0x5f356495, 0x9e3779b1); return ((Math.imul(n ^ (n >>> 15), 0x85ebca6b) >>> 8) & 4095) / 4096; };
export function likely(out, { clearStrip, per, tick, shadeC, taken, walked }) {
  const used = new Map(), K = (x, z) => Math.floor(x / 12) * 100003 + Math.floor(z / 12);
  const put = poly => { const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]); for (let i = Math.floor(Math.min(...xs) / 12); i <= Math.floor(Math.max(...xs) / 12); i++) for (let j = Math.floor(Math.min(...zs) / 12); j <= Math.floor(Math.max(...zs) / 12); j++) { const k = i * 100003 + j; if (!used.has(k)) used.set(k, []); used.get(k).push(poly); } };
  const covered = (x, z) => S(x, z) === 7 || (used.get(K(x, z)) ?? []).some(p => inside(x, z, p));
  for (const r of out.rows) put(r.poly); for (const d of out.drives) put(strip(d.path, d.widths)); for (const w of out.walks) put(strip(w.path, w.widths));
  const share = path => { let n = 0, k = 0, ev = 0, dim = 0; for (const p of resample(path, .6)) { n++; if (covered(p.x, p.z)) k++; ev += P(p.x, p.z); if (L(p.x, p.z) < 88) dim++; } return { have: k / n, ev: ev / n, dim: dim / n }; };
  const yards = new Map(JSON.parse(readFileSync(`${W}/yards.json`)).map(y => [y.id, y]));
  const line = (g, w, to = .12) => { const u = [(g.out[0] - g.at[0]) / 10, (g.out[1] - g.at[1]) / 10]; return { path: [w, to].map(d => [g.at[0] + u[0] * d, g.at[1] + u[1] * d]), widths: [w === undefined ? 1 : g.width, g.width] }; };
  const roads = M.roads.filter(r => !r.bridge && (TOWN.has(r.kind) || r.kind === 'service')); const R = new Map(); roads.forEach(r => { for (const p of resample(r.pts, 2)) { const k = K(p.x, p.z); if (!R.has(k)) R.set(k, []); R.get(k).push([p, r]); } });
  const street = (x, z, main) => { let best = null, bd = 48; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (const [p, r] of R.get(K(x + i * 12, z + j * 12)) ?? []) { if (main && r.kind === 'service') continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = [p, r]; } } return best; };
  const houses = M.buildings.filter(b => b.kind === 'house' && !/apartment/i.test(b.name ?? '')), wants = []; let have = 0;
  const add = (b, c, ev, some) => { out.drives.push({ ...c, ...(some ? { some } : {}), id: b.id, mat: 'concrete', shade: 1, likely: ev < SHOWN, ev: +ev.toFixed(2) }); put(strip(c.path, c.widths)); taken.set(b.id, 1); have++; };
  for (const b of houses) { if (b.drives || taken.has(b.id)) { have++; continue; }
    const y = yards.get(b.id); if (y?.apron) { const c = line({ ...y.garage, width: y.apron.width }, y.apron.end); if (per(c.path) > 3 && c.widths[0] <= 13) { const s = share(c.path); if (s.have > .5) { have++; tick('apron already paved'); continue; } add(b, c, s.ev); tick('garage apron'); continue; } }
    if (y?.lane) { have++; tick('side garage lane, drawn with the house'); continue; }
    wants.push(b); }
  const options = [];
  for (const b of wants) { const cx = b.poly.reduce((a, p) => a + p[0], 0) / b.poly.length, cz = b.poly.reduce((a, p) => a + p[1], 0) / b.poly.length; let best = null, paved = false;
    for (const main of [true, false]) { const hit = street(cx, cz, main); if (!hit) continue; const [p, r] = hit, half = r.width / 2, T = [p.tx, p.tz], sg = (cx - p.x) * -p.tz + (cz - p.z) * p.tx >= 0 ? 1 : -1, N = [-p.tz * sg, p.tx * sg]; const at = (s, d) => [p.x + T[0] * s + N[0] * d, p.z + T[1] * s + N[1] * d], sd = q => [(q[0] - p.x) * T[0] + (q[1] - p.z) * T[1], (q[0] - p.x) * N[0] + (q[1] - p.z) * N[1]];
      const e = b.poly.map(sd), s0 = Math.min(...e.map(q => q[0])), s1 = Math.max(...e.map(q => q[0])), d0 = Math.min(...e.map(q => q[1])), d1 = Math.max(...e.map(q => q[1])); if (d0 < half + 4) continue; const sheds = []; for (const s of [s0 - 3, s1 + 3]) for (const d of [d0 + 4, d1 + 4, d1 + 12]) { const n = nearestBuilding(...at(s, d), 6, q => ['garage', 'carport', 'shed'].includes(q.kind)); if (n && !sheds.includes(n.b)) sheds.push(n.b); }
      const tries = []; for (const g of sheds) { const q = g.poly.map(sd), a = Math.min(...q.map(v => v[0])), c = Math.max(...q.map(v => v[0])), f = Math.min(...q.map(v => v[1])); if (c - a < 9 && f > half + 5) tries.push([(a + c) / 2, f + .1, Math.min(4.6, Math.max(2.7, (c - a) * .62)), .25]); }
      for (let k = 0; k < 5; k++) for (const s of [s0 - 1.75 - k * .55, s1 + 1.75 + k * .55]) tries.push([s, Math.min(d0 + 5.5, d1), 2.8, -.03 * k]);
      // further out, or straight at the front, only where the picture shows a drive
      for (let k = 5; k < 18; k++) for (const s of [s0 - 1.75 - k * .55, s1 + 1.75 + k * .55]) tries.push([s, Math.min(d0 + 5.5, d1), 2.8, 0, SHOWN]);
      for (let s = s0 + 1.4; s < s1 - 1.3; s += .55) tries.push([s, d0 - .3, 2.8, 0, SHOWN]);
      for (const [s, end, w, bonus, least = 0] of tries) { if (end - half > 46 || end - half < 5) continue; const path = [at(s, half - .05), at(s, end)]; const m = share(path); if (m.ev < least) continue; if (m.have > .45) { const by = nearestBuilding(...at(s, end), 12)?.b; if (!by || by === b || by.kind !== 'house') paved = true; continue; } if (m.have > .2 && m.have * (end - half) > 2.5) continue; const [mx, mz] = at(s, half + 1.5); if (S(mx, mz) !== 0) continue; const c = clearStrip(path, [w, w], 2.4); if (!c || nearestBuilding(...c.path[0], 5)) continue; const near = nearestBuilding(...at(s, (d0 + end) / 2), 4); if (near && near.b !== b && near.b.kind === 'house' && near.d < 1.9) continue; const score = m.ev + bonus + (main ? .08 : 0); if (!best || score > best.score) best = { score, c, m, b, off: leafOff(tileAt(cx, cz) ?? { file: '' }) }; }
    }
    if (paved) { have++; tick('paved beside already'); continue; } if (best) options.push(best); else tick('no room for a drive'); }
  // the clearest first; a sunny open lawn in the leaf-off picture is not a drive
  const target = Math.round(houses.length * DRIVE_SHARE); options.sort((a, b) => b.score - a.score); let n = 0;
  const settled = existsSync(`${W}/settled.json`) ? JSON.parse(readFileSync(`${W}/settled.json`)) : {}; // settle.py: where the photos and the picture have it
  for (const o of options) { if (o.m.ev < SHOWN) continue; const s = settled[o.b.id]; let c = o.c;
    if (s?.what === 'none') { taken.set(o.b.id, 1); tick('no drive where one seemed to be'); continue; }
    if (s) c = clearStrip(s.path, [s.width, s.width], s.what === 'walk' ? .8 : 2.1); if (!c || share(c.path).have > .3) continue;
    if (s?.what === 'walk') { taken.set(o.b.id, 1); if (!o.b.walks && !walked.has(o.b.id)) { walked.add(o.b.id); out.walks.push({ ...c, id: o.b.id }); put(strip(c.path, c.widths)); tick('seeming drive is a front walk'); } continue; }
    add(o.b, c, o.m.ev, true); n++; tick(s ? 'drive settled by photo or picture' : 'drive on some evidence'); }
  const rest = options.filter(o => !taken.has(o.b.id) && !o.b.seen && !o.b.fit && // a photo of the house that shows no drive settles it
    !(o.off && o.m.ev < .12 && o.m.dim < .25)); rest.sort((a, b) => hash(a.b.id) - hash(b.b.id));
  for (const o of rest) { if (have >= target) break; if (share(o.c.path).have > .3) continue; add(o.b, o.c, o.m.ev); tick('likely drive'); }
  // Front walks: where a photo shows the house it decides, and the house has its walk already. For the others, the photos' share
  // of those with a clear way to the door, the palest lines first: the aerial shows only a quarter of the walks photos prove.
  const guesses = []; for (const b of houses) { if (b.walks || walked.has(b.id)) continue; const y = yards.get(b.id); if (!y?.walk) continue; if (b.seen || b.fit) { tick('walk no photo shows'); continue; }
    const c0 = line({ ...y.door, width: y.walk.width }, y.walk.end), s = share(c0.path); if (s.have > .5) { tick('walk already paved'); continue; } const c = clearStrip(c0.path, c0.widths, .8, .5); if (!c) { tick('likely walk blocked'); continue; }
    guesses.push({ ...c, id: b.id, pale: paleLine(c.path).seen }); }
  guesses.sort((a, b) => b.pale - a.pale || hash(a.id) - hash(b.id)); const walks = Math.round(guesses.length * WALK_SHARE); tick('house without a walk', guesses.length - walks);
  for (const { pale, ...c } of guesses.slice(0, walks)) out.walks.push({ ...c, likely: true });
  console.log('houses', houses.length, 'with a drive', have, (100 * have / houses.length).toFixed(1) + '%', 'likely walks', walks, 'options', options.length);
}
