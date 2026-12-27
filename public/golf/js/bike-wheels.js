// Motorcycle and bicycle wheels in the cars' wheel material (car-wheel.js). Written in metres from the axle, then
// brought to the shared scale: tyre radius 1 and tyre width 1, the axle along x. A bike's parts carry CYCLE on top of
// their part number, so the shader gives them a round tyre's tread and leaves out a car rim's brake dust.
import * as THREE from 'three';
import { BIKES } from './bike-designs.js';
import { CYCLE, WHEEL_PART } from './car-wheel.js';
import { Mesher } from './vehicles-view.js';
import { Kit } from './bike-kit.js';

const TAU = Math.PI * 2;
const RUBBER = { f: 0, c: [.02, .02, .022] }, CHROME = { f: 0, c: [.58, .59, .61] }, ALLOY = { f: 0, c: [.4, .41, .42] }, DARK = { f: 0, c: [.05, .052, .055] }, ROTOR = { f: 0, c: [.3, .3, .3] }, SPROCKET = { f: 0, c: [.24, .245, .255] };

/**
 * rim: [radius, width] in metres; spokes: how many wires, or blades: cast spokes in pairs; white: a white side wall; hub: [flange radius, half width]; disc: brake radius with the
 * side(s) it is on; knobs: rows of blocks round the tyre; sprocket: chain ring radius on the left, belt on a cruiser.
 */
export const BIKE_WHEELS = Object.freeze({
  'bike-laced-front': { of: ['cruiser', 'front'], rim: [.232, .1], spokes: 40, hub: [.042, .045], disc: [.15, [-1, 1]], metal: CHROME },
  'bike-laced-rear': { of: ['cruiser', 'rear'], rim: [.222, .14], spokes: 40, hub: [.05, .055], disc: [.146, [1]], sprocket: [.105, -.085], metal: CHROME },
  'bike-knob-front': { of: ['dirtbike', 'front'], rim: [.276, .05], spokes: 36, hub: [.026, .036], disc: [.128, [-1]], metal: DARK, knobs: 22 },
  'bike-knob-rear': { of: ['dirtbike', 'rear'], rim: [.242, .066], spokes: 32, hub: [.036, .042], disc: [.12, [1]], sprocket: [.124, -.082], metal: DARK, knobs: 20 },
  'bike-cast-front': { of: ['sportbike', 'front'], rim: [.217, .089], blades: 6, hub: [.034, .045], disc: [.155, [-1, 1]], metal: DARK },
  'bike-cast-rear': { of: ['sportbike', 'rear'], rim: [.217, .14], blades: 6, hub: [.045, .06], disc: [.11, [1]], sprocket: [.105, -.095], metal: DARK },
  'bike-wire-front': { of: ['standard', 'front'], rim: [.232, .056], spokes: 36, hub: [.075, .05], disc: [.13, []], metal: CHROME },
  'bike-wire-rear': { of: ['standard', 'rear'], rim: [.232, .062], spokes: 36, hub: [.08, .055], disc: [.13, []], sprocket: [.088, -.07], metal: CHROME },
  'bicycle-trail': { of: ['mountainbike', 'front'], rim: [.312, .032], spokes: 28, hub: [.026, .034], disc: [.08, [-1]], metal: DARK, knobs: 34 },
  'bicycle-balloon': { of: ['bicycle', 'front'], rim: [.28, .034], spokes: 36, hub: [.022, .034], disc: [.08, []], metal: CHROME, white: true },
});

/** Close wheel for a style, unit sized. */
export function bikeWheelGeometry(style) {
  const S = BIKE_WHEELS[style], [kind, end] = S.of, [R, W] = BIKES[kind][end], m = new Mesher(), K = new Kit(m, 2), parts = [];
  const part = (n) => { while (parts.length < m.p.length / 3) parts.push(n + CYCLE); };
  const axis = [1, 0, 0], origin = [0, 0, 0], [rim, rimW] = S.rim, half = W / 2, crown = S.knobs ? .006 : 0;
  // A round tyre: crown, shoulders, widest point, down to the bead.
  const line = []; for (let i = -3; i <= 3; i++) { const a = i / 3 * 1.62; line.push([half * Math.sin(a) / Math.sin(1.62), R - crown - half * .98 * (1 - Math.cos(a)) * (S.knobs ? .8 : 1)]); }
  K.turn(RUBBER, origin, axis, [[-rimW * .42, rim], ...line, [rimW * .42, rim]], 26);
  if (S.white) for (const s of [-1, 1]) K.turn({ f: 0, c: [.62, .6, .55] }, [s * W * .012, 0, 0], [s, 0, 0], [[half * .93, R - half * 1.55], [half * 1.015, R - half * 1.2], [half * 1.0, R - half * .85]].reverse(), 26);
  if (S.knobs) for (let i = 0; i < S.knobs; i++) { // three blocks across, the shoulders between the middle ones
    const a = i / S.knobs * TAU, b = a + TAU / S.knobs / 2, put = (x, r, w, h, d, at, lean) => K.block(RUBBER, [w, h, d], [x, r * Math.cos(at), r * Math.sin(at)], [at, 0, lean], 0);
    put(0, R - .007, W * .3, .018, .03, a, 0);
    for (const s of [-1, 1]) put(s * W * .345, R - .022, W * .25, .02, .032, b, -s * .72);
  }
  part(WHEEL_PART.TYRE);
  // Rim, hub and wires.
  const w = rimW / 2;
  K.turn(S.metal, origin, axis, [[-w, rim + .008], [-w, rim - .004], [0, rim - .017], [w, rim - .004], [w, rim + .008]].reverse(), 26);
  const [flange, hw] = S.hub;
  K.turn(S.metal === DARK ? ALLOY : S.metal, origin, axis, [[-hw - .01, 0], [-hw - .008, flange * .7], [-hw, flange], [-hw + .012, flange * .6], [hw - .012, flange * .6], [hw, flange], [hw + .008, flange * .7], [hw + .01, 0]], 10);
  for (let i = 0; i < (S.blades ?? 0); i++) { // three pairs, drawn together at the hub
    const a = Math.floor(i / 2) / S.blades * 2 * TAU, s = i % 2 ? 1 : -1, b = a + s * .3, c = a + s * .42, r0 = flange * .9, r1 = rim - .012;
    K.pipe(S.metal, [[0, r0 * Math.cos(b), r0 * Math.sin(b)], [0, (r0 + r1) / 2 * Math.cos((b + c) / 2 - s * .04), (r0 + r1) / 2 * Math.sin((b + c) / 2 - s * .04)], [0, r1 * Math.cos(c), r1 * Math.sin(c)]], [.018, .0135, .017], { sides: 6, ends: false });
  }
  for (let i = 0; i < (S.spokes ?? 0); i++) {
    const side = i % 2 ? 1 : -1, lean = (i >> 1) % 2 ? 1 : -1, a = i / S.spokes * TAU, b = a + lean * .55, x = side * hw * .95;
    K.pipe(S.metal === DARK ? ALLOY : S.metal, [[x, flange * .93 * Math.cos(b), flange * .93 * Math.sin(b)], [side * w * .2, (rim - .014) * Math.cos(a), (rim - .014) * Math.sin(a)]], .0021, { sides: 3, ends: false });
  }
  part(WHEEL_PART.METAL);
  // Brake rotors on their carriers.
  for (const s of S.disc[1]) {
    const r = S.disc[0], x = s * (hw + .02);
    K.turn(ROTOR, [x, 0, 0], [s, 0, 0], [[-.0025, r], [.0025, r], [.0025, r * .72], [-.0025, r * .72], [-.0025, r]], 18);
    part(WHEEL_PART.METAL);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; K.block(ALLOY, [.004, r * .46, .016], [x, r * .52 * Math.cos(a), r * .52 * Math.sin(a)], [a, 0, 0], 0); }
    K.turn(ALLOY, [x, 0, 0], [s, 0, 0], [[-.006, r * .34], [.004, r * .34], [.004, 0]], 12);
    part(WHEEL_PART.METAL);
  }
  if (S.sprocket) {
    const [r, x] = S.sprocket;
    K.turn(SPROCKET, [x, 0, 0], [-1, 0, 0], [[-.004, r * 1.02], [.004, r * 1.02], [.004, r * .8], [-.004, r * .8], [-.004, r * 1.02]], 20);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; K.block(SPROCKET, [.006, r * .5, .02], [x, r * .6 * Math.cos(a), r * .6 * Math.sin(a)], [a, 0, 0], 0); }
    K.turn(SPROCKET, [x, 0, 0], [-1, 0, 0], [[-.03, r * .4], [.004, r * .4], [.004, 0]], 12);
    part(WHEEL_PART.METAL);
  }
  const g = m.build();
  g.scale(1 / W, 1 / R, 1 / R);
  // Metres round the tyre stay round when brought to scale; only the normals of leaning faces need their share back.
  g.setAttribute('aWheel', new THREE.Uint8BufferAttribute(new Uint8Array(parts), 1));
  return g;
}

/** The plain wheel every bike shares in the distance: a hoop, a hub and eight flat spokes seen from both sides. */
export function farBikeWheel() {
  const m = new Mesher(), n = 12, parts = [], at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
  const hoop = (r0, x0, r1, x1, shade, part) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, c = (a + b) / 2, dr = r1 - r0, dx = x1 - x0; m.quad(at(x0, r0, a), at(x1, r1, a), at(x1, r1, b), at(x0, r0, b), shade, [-dr, dx * Math.cos(c), dx * Math.sin(c)]); } while (parts.length < m.p.length / 3) parts.push(part); };
  hoop(.86, -.5, 1, 0, RUBBER.c, WHEEL_PART.TYRE + CYCLE); hoop(1, 0, .86, .5, RUBBER.c, WHEEL_PART.TYRE + CYCLE);
  hoop(.72, -.3, .86, -.5, DARK.c, WHEEL_PART.METAL + CYCLE); hoop(.86, .5, .72, .3, DARK.c, WHEEL_PART.METAL + CYCLE);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const a = i / 8 * TAU; m.tri(at(.1 * s, 0, 0), at(.1 * s, .75, a - .035), at(.1 * s, .75, a + .035), ALLOY.c, [s, 0, 0]); }
  while (parts.length < m.p.length / 3) parts.push(WHEEL_PART.METAL + CYCLE);
  const g = m.build();
  g.setAttribute('aWheel', new THREE.Uint8BufferAttribute(new Uint8Array(parts), 1));
  return g;
}
