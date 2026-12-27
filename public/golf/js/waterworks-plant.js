// The city water plant's outdoor equipment on Waterworks Road, which the map lacks: two grey steel towers on a concrete base with a
// fat riser pipe, and twin white silos with a lift, ladders and a lying tank on a pad of their own.
// Measured in 5569 (May 2026) by sight lines from the camera to the pads' feet, checked against the NAIP 2024 orthophoto.
// Heights are metres above the yard, which is level there (222.9). Drawn and made solid through the water plant building's row.
import { group, frame } from './north-washington-fronts.js';

const AT = [-466, 2756], concrete = '#b3ab9a', white = '#e8e5db', ivory = '#ddd7c8', grey = '#bab8af', iron = '#747674', rail = '#c3c0b6', dark = '#2d2b29';
const r2 = n => +n.toFixed(3);
/** Plan points in a turned frame: i along the first direction, j along the second. */
const plan = ([x, z], [ax, az], [bx, bz]) => (i, j) => [r2(x + i * ax + j * bx), r2(z + i * az + j * bz)];
const block = (P, i0, i1, j0, j1) => [P(i0, j0), P(i1, j0), P(i1, j1), P(i0, j1)];
const ring = ([x, z], r, n, turn = 0) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(turn + 2 * Math.PI * k / n), z + r * Math.sin(turn + 2 * Math.PI * k / n)]);
/** A round pipe or tank between two points [x, y, z], capped at both ends. */
function tube(g, a, b, r, colour, n = 10, caps = colour) {
  const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), t = d.map(v => v / l), flat = Math.hypot(t[0], t[2]) || 1;
  const s = flat > .02 && Math.abs(t[1]) < .98 ? [-t[2] / flat, 0, t[0] / flat] : [1, 0, 0];
  const w = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
  const out = k => { const q = 2 * Math.PI * k / n; return [0, 1, 2].map(i => s[i] * Math.cos(q) + w[i] * Math.sin(q)); };
  const at = (p, k) => out(k).map((v, i) => p[i] + v * r);
  for (let k = 0; k < n; k++) g.face([at(a, k), at(b, k), at(b, k + 1), at(a, k + 1)], colour, 'PLAIN', out(k + .5));
  if (caps) for (const [p, m] of [[a, -1], [b, 1]]) g.face(Array.from({ length: n }, (_, k) => at(p, k)), caps, 'PLAIN', t.map(v => v * m));
}
/** Handrail along plan points: posts every couple of metres and two bars. */
function handrail(g, points, y, colour = rail, high = 1.05) {
  for (let k = 1; k < points.length; k++) {
    const f = frame(points[k - 1], points[k]), n = Math.max(1, Math.round(f.L / 1.8));
    for (let i = k > 1 ? 1 : 0; i <= n; i++) g.box(f, i * f.L / n - .02, y, .05, high, .02, .05, colour, 'PLAIN', { back: true });
    for (const h of [high * .5, high]) g.box(f, 0, y + h - .04, f.L, .045, .015, .04, colour, 'PLAIN', { back: true, bottom: true });
  }
}
/** A ladder on a wall frame between u and u + w. */
function ladder(g, f, u, w, y0, y1, d, colour) {
  for (const s of [u, u + w]) g.box(f, s - .025, y0, .05, y1 - y0, d, .05, colour, 'PLAIN', { back: true });
  for (let y = y0 + .3; y < y1; y += .4) g.quad(f, u, y, w, .035, d - .01, colour);
}

// The towers' base: its corner nearest the road, then i away from the road and j north.
const T = plan([-463, 2764.4], [-.978, .21], [-.21, -.978]), base = .97;
const BASE = block(T, 0, 7.4, 0, 8.6), ONE = block(T, .5, 4.9, .8, 3.5), TWO = block(T, .55, 4.9, 4.3, 7), RISER = T(-.36, 6.77);
// The silos' pad and centres; each silo's own frame faces the camera's side of the yard.
const PAD = [[-461.85, 2749.23], [-466, 2740.55], [-471.9, 2741.7], [-470.4, 2752.1], [-464.9, 2752.74], [-462.71, 2751.45]], deck = .8;
const SILOS = [{ c: [-464.23, 2750.05], top: 9.96, n: [.8824, .4705] }, { c: [-466.87, 2745.41], top: 11.45, n: [.8508, .5255] }].map(s => ({ ...s, P: plan(s.c, [s.n[1], -s.n[0]], s.n) }));
const R = 1.64, LIFT = block(plan([-465.85, 2747.35], [.277, .961], [-.961, .277]), -.54, .54, -.54, .54);
const TANK = [[-466.5, 2741.45], [-470.3, 2742.9]];

function towers() {
  const g = group({ at: AT }), near = group({ near: true, at: AT });
  g.prism(BASE, -.3, base, concrete, 'CONCRETE').prism(ONE, base, 6.95, grey, 'METAL').prism(TWO, base, 7.25, '#bdb5a4', 'METAL');
  tube(g, [RISER[0], -.2, RISER[1]], [RISER[0], 7.5, RISER[1]], .31, '#b0afa8', 10);
  // Tower one: a grid of angle iron on its road face, a ladder on its south face that loops over the roof, two vents.
  const face = frame(T(.5, .8), T(.5, 3.5)), south = frame(T(4.9, .8), T(.5, .8)), L = face.L, rung = 2.05;
  for (const u of [0, L / 2 - .04, L - .08]) near.box(face, u, base, .08, 5.98, .05, .05, iron);
  for (const y of [base, 2.56, 3.97, 5.38, 6.87]) near.box(face, 0, y, L, .08, .06, .06, iron, 'PLAIN', { bottom: true });
  ladder(near, south, rung, .5, base, 7, .16, iron);
  for (const u of [rung, rung + .5]) for (const [a, b] of [[[7, .16], [7.9, .1]], [[7.9, .1], [8.1, -.3]], [[8.1, -.3], [7.8, -.8]], [[7.8, -.8], [6.95, -.85]]]) tube(near, south.p(u, ...a), south.p(u, ...b), .025, iron, 3, null);
  for (const [i, j, w, y, c] of [[3.1, 1.5, .5, 7.7, '#77786f'], [3.6, 3.1, .55, 7.75, '#9a9c99']]) { const [x, z] = T(i, j); near.post(x, z, w * .75, 6.95, y - .4, c, 'METAL').post(x, z, w, y - .4, y, c, 'METAL'); }
  // Tower two: stiffening bands, a pale one near the top, rust below it at the corner and the dark gap under its road face.
  const two = [frame(T(.55, 4.3), T(.55, 7)), frame(T(4.9, 4.3), T(.55, 4.3))];
  for (const f of two) { for (const y of [2.8, 4.24, 5.72]) near.box(f, 0, y, f.L, .12, .05, .05, '#827d70', 'PLAIN', { bottom: true }); near.quad(f, 0, 6.5, f.L, .16, .02, '#d2c9b8'); }
  near.quad(two[1], two[1].L - 1.1, 4.95, .3, 1.5, .03, '#a4623c').quad(two[0], .45, base, 2.1, .42, .015, '#1f1e1c');
  // The riser: a sleeve at its foot, a white elbow, and the red run to the stub on tower two's roof.
  const [sx, sz] = T(1.3, 4.6), [x, z] = RISER, along = k => [x + (sx - x) * k, 7.68, z + (sz - z) * k];
  near.post(sx, sz, .66, 7.25, 7.85, '#a7a194', 'METAL').post(sx, sz, .74, 7.85, 8.05, '#4b4a46', 'METAL');
  tube(near, [x, -.2, z], [x, 1.83, z], .36, ivory, 12); tube(near, [x, 7.3, z], [x, 7.75, z], .36, '#f0eee8', 12); tube(near, along(-.12), along(.12), .36, '#f0eee8', 12); tube(near, along(.1), along(.56), .27, '#b9b4a9', 10); tube(near, along(.56), along(.92), .28, '#a3402f', 10);
  handrail(near, [T(5.1, .1), T(7.3, .1), T(7.3, 8.5)], base, '#d5cfc0');
  return [g.data(), near.data()];
}

function silos() {
  const shell = group({ at: AT }), far = group({ far: true, at: AT }), near = group({ near: true, at: AT });
  shell.prism(PAD, -.3, deck, concrete, 'CONCRETE').prism(LIFT, deck, 13.5, white, 'METAL', { topColour: '#cfccc2' });
  for (const [g, n] of [[far, 8], [near, 16]]) {
    for (const s of SILOS) g.prism(ring(s.c, R, n), deck, s.top, white, 'PLAIN', { topColour: '#d8d5cb' });
    tube(g, [TANK[0][0], deck + 1.12, TANK[0][1]], [TANK[1][0], deck + 1.12, TANK[1][1]], .93, white, n);
  }
  // Plate seams round both drums, and a pale curb under each roof rail.
  for (const s of SILOS) {
    for (const y of [3.85, 5.8, 6.85, 8.1, ...(s.top > 10 ? [9.8] : [])]) near.walls(ring(s.c, R + .012, 16), y, y + .035, '#cbc7bb', 'PLAIN');
    const [cx, cz] = s.c, hoop = ring(s.c, R - .06, 10);
    for (const y of [s.top + .6, s.top + 1.3]) hoop.forEach((a, k) => { const b = hoop[(k + 1) % 10]; for (const f of [frame(a, b), frame(b, a)]) near.quad(f, 0, y, f.L, .05, .005, white); });
    hoop.forEach(([x, z], k) => { if (k % 2) near.post(x, z, .05, s.top, s.top + 1.34, white); });
    near.post(cx, cz, .5, s.top, s.top + .55, white);
  }
  // The rooms at the drums' feet with their dark doorways and white doors standing open.
  for (const [k, u0, u1, d0, leaf] of [[0, -R, .2, -1.45, -2.45], [1, -.75, R, .3, 1.16]]) {
    const { P } = SILOS[k], f = frame(P(u0, 1.3), P(u1, 1.3)), swing = frame(P(leaf, 1.34), P(leaf + .95, 1.34));
    near.prism(block(P, u0, u1, 0, 1.3), deck, 3.08, white, 'PLAIN'); near.quad(f, d0 - u0, deck + .02, .86, 2.2, .02, dark); near.box(swing, 0, deck + .05, .95, 2.2, .03, .05, '#f1efe8', 'PLAIN', { back: true });
  }
  // The front drum's filter box, its fill pipe with the cabinet at its foot, and the caged ladder between the drums.
  const [a, b] = SILOS, up = (P, u, d, y) => { const [x, z] = P(u, d); return [x, y, z]; };
  near.prism(block(a.P, -1.45, -.05, -.4, .7), a.top, 11.05, ivory, 'METAL').prism(block(a.P, -1.52, .02, -.47, .77), 11.05, 11.35, white, 'METAL', { bottom: true });
  tube(near, up(a.P, 1.14, 1.3, 2.1), up(a.P, 1.14, 1.3, 10.3), .07, white, 6); near.prism(block(a.P, .85, 1.6, .8, 1.5), deck, 2.2, ivory, 'METAL');
  const climb = frame(a.P(1.72, .55), a.P(2.02, .55)), cage = a.P(2.2, .55);
  ladder(near, climb, 0, .3, deck, 11.7, .05, '#aeb0ad');
  for (let y = 3.9; y < 10.8; y += 1.13) near.walls(ring(cage, .38, 8), y, y + .05, '#aeb0ad', 'PLAIN');
  for (const [x, z] of ring(cage, .38, 5)) near.post(x, z, .03, 3.9, 10.8, '#b6b8b4');
  // The rear drum's fill pipe, bent over its roof, and the dark caged ladder and landing behind it.
  tube(near, up(b.P, 1.55, .7, 3), up(b.P, 1.55, .7, 11.5), .08, white, 6);
  [[1.55, .7, 11.5], [1.3, .6, 12.1], [.6, .3, 12.4], [-.2, 0, 12.3], [-.6, -.2, 11.9]].forEach((p, k, all) => { if (k) tube(near, up(b.P, ...all[k - 1]), up(b.P, ...p), .08, white, 6, null); });
  const back = b.P(2, -.3), steel = '#56635f';
  for (const [y0, y1, r] of [[7.9, 12.4, .38], [5.6, 6.9, .62]]) { for (let y = y0; y < y1; y += r > .5 ? .6 : 1.1) near.walls(ring(back, r, 6), y, y + .05, steel, 'PLAIN'); for (const [x, z] of ring(back, r, 6)) near.post(x, z, .035, y0, y1, steel); }
  near.post(...back, .4, deck, 5.6, steel, 'PLAIN', false);
  // The lying tank's saddles, the rail round the pad, its steps, and the yellow guard post at the corner.
  for (const k of [.22, .78]) near.post(TANK[0][0] + (TANK[1][0] - TANK[0][0]) * k, TANK[0][1] + (TANK[1][1] - TANK[0][1]) * k, .7, deck, deck + .5, concrete, 'CONCRETE');
  handrail(near, [[-464.95, 2752.62], [-462.75, 2751.35], [-461.97, 2749.24], [-465.95, 2740.8]], deck);
  const steps = frame([-468.2, 2752.36], [-466.6, 2752.54]);
  for (let k = 0; k < 3; k++) near.box(steps, 0, -.2, steps.L, .8 - k * .2, .3 * (k + 1), .3 * (k + 1), concrete, 'CONCRETE');
  for (const u of [.02, steps.L - .06]) { near.box(steps, u, 0, .05, 1.1, .9, .05, rail, 'PLAIN', { back: true }); tube(near, steps.p(u, 1.08, .88), steps.p(u, deck + 1.05, 0), .025, rail, 4, null); }
  near.post(-461.2, 2749.6, .17, -.2, 1.05, '#e0962f');
  return [shell.data(), far.data(), near.data()];
}

/** Scan returns of the lift, the riser's elbow and the office roof that were taken for trees. */
export const plantCrowns = [[-465.5, 2747.5, 13.9081, 3, 0], [-467.5, 2760.5, 8.2751, 3, 0], [-473.5, 2766.5, 5.7693, 3.997, 0]];
export const plantDetails = () => [...towers(), ...silos()];
/** What a car or a player on foot runs into: both raised pads and the riser that stands in front of the first. */
export const plantSolids = id => [BASE, PAD, ring(RISER, .36, 6)].map(poly => ({ id, poly }));
