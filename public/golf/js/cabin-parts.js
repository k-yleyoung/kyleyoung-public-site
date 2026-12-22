// What the driver sees of the cabin: pillars, roof lining, doors, dash, wheel and the driver's own hands. One mesh
// holds all the trim. Hands are part of it and are moved by its vertex shader, so they cost no extra draw.
// Model coordinates as in vehicle-cockpit.js: x right, y up, z back, metres.
import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const UP = [0, 1, 0], DOWN = [0, -1, 0], FRONT = [0, 0, 1];
const lerp = (a, b, t) => a + (b - a) * t;
export const HARD_RUBBER = [.029, .033, .038];
const GLASS_SHADE = [.110, .145, .177], MIRROR_SKY = [.19, .26, .35], DARK = [.012, .013, .015], SEAM = [.018, .019, .021];
const SCREEN = [.010, .014, .020];

/** aCabin.x: what a vertex is. aCabin.y: how far a hand's vertex turns with the wheel (1 at the rim, 0 at the elbow). */
export const CABIN_PART = Object.freeze({ TRIM: 0, SKIN: 1, SLEEVE: 2, LIT: 3, SOFT: 4 });

/** A smooth sheet through rows of points; `shade` is a colour or (row, column) => colour. */
export function sheet(m, rows, shade, want) {
  const at = (i, j) => rows[Math.max(0, Math.min(rows.length - 1, i))][Math.max(0, Math.min(rows[0].length - 1, j))];
  const normals = rows.map((r, i) => r.map((_, j) => {
    const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    const w = typeof want === 'function' ? want(i, j) : want, s = (n[0] * w[0] + n[1] * w[1] + n[2] * w[2] < 0 ? -1 : 1) / l;
    return [n[0] * s, n[1] * s, n[2] * s];
  }));
  for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[0].length; j++) {
    const a = rows[i - 1][j - 1], b = rows[i - 1][j], c = rows[i][j], d = rows[i][j - 1];
    const na = normals[i - 1][j - 1], nb = normals[i - 1][j], nc = normals[i][j], nd = normals[i][j - 1];
    const s = typeof shade === 'function' ? shade(i - 1, j - 1) : shade;
    const f = [na[0] + nc[0], na[1] + nc[1], na[2] + nc[2]];
    m.tri(a, b, c, s, f, na, nb, nc).tri(a, c, d, s, f, na, nc, nd);
  }
}

function fascia(m, x0, x1, y0, y1, z, shade) {
  m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], shade, FRONT);
}

/** Pillars, roof lining, visors, doors and door mirrors. Returns the driver's mirror glass. */
export function windshieldAndDoors(m, spec, theme) {
  const [baseZ, baseY, roofZ, roofY, halfW, roofW] = spec.glass;
  const [eyeX, eyeY, eyeZ] = spec.eye;
  const trim = theme.vinyl, insert = theme.lower, back = eyeZ + .44;
  const lining = spec.open ? trim : [insert[0] * .5 + .13, insert[1] * .5 + .128, insert[2] * .5 + .122];
  let driverGlass;
  // Header and roof lining: down from the glass edge, back over the seats and rolled into the side rails.
  const xs = [-1.03, -1, -.72, -.25, .25, .72, 1, 1.03];
  const depth = spec.open ? [[.012, .004], [-.022, .022], [-.004, .06]] : [[.012, 0], [-.012, .03], [.022, .15], [.05, back - roofZ]];
  sheet(m, depth.map(([y, z]) => xs.map((u) => [u * roofW, roofY + y - (Math.abs(u) > 1 ? .03 : 0) + (spec.open ? 0 : .018 * (1 - u * u)), roofZ + z + (Math.abs(u) > 1 ? .02 : 0)])),
    (i) => (i ? lining : trim), DOWN);
  for (const side of [-1, 1]) {
    const lower = [side * halfW, baseY + .017, baseZ], upper = [side * roofW, roofY, roofZ];
    // The windscreen pillar, a broad curved panel from the glass edge round to the door seal.
    const wide = (spec.wideWheel ? 1.25 : 1) * (spec.open ? .72 : 1);
    sheet(m, [0, .3, .65, 1].map((t) => {
      const p = [0, 1, 2].map((k) => lerp(lower[k], upper[k], t)), w = wide * lerp(1.35, .95, Math.min(1, t * 1.6)), sag = .014 * Math.sin(Math.PI * t);
      return [[-.004, -.006], [-.02, .012], [-.014, .052], [.016, .08]].map(([x, z]) => [p[0] + side * x * w, p[1] + sag, p[2] + z * w]);
    }), trim, [-side, 0, 1]);
    if (!spec.open) {
      // Seat belt pillar behind the driver's shoulder.
      sheet(m, [[eyeY - .33, 1.06], [roofY + .02, 1]].map(([y, k]) => [[0, -.1], [-.03, -.05], [-.03, .06]].map(([x, z]) => [side * ((y > eyeY ? roofW : halfW) * k + x), y, back + z])), lining, [-side, 0, -1]);
    }
    // Door: a rolled sill, a padded panel, the armrest standing out of it and the pocket below.
    const beltY = eyeY - .323, line = [[halfW - .03, baseY + .024, baseZ + .1, 0], [halfW + .004, beltY + .012, eyeZ - .5, .75], [halfW + .02, beltY + .004, eyeZ - .1, 1], [halfW + .03, beltY, back, 1]];
    const door = [[.045, -.004, 0], [.012, .014, 0], [-.026, .006, 0], [-.046, -.05, 0], [-.05, -.15, 0], [-.05, -.17, .062], [-.05, -.2, .07], [-.05, -.235, .01], [-.05, -.46, 0]];
    sheet(m, line.map(([x, y, z, arm]) => door.map(([dx, dy, a]) => [side * (x + dx - a * arm), y + dy, z])),
      (i, j) => (j < 3 ? trim : j === 3 ? insert : j < 7 ? trim : insert), (i, j) => (j < 3 || j === 5 ? UP : [-side, .2, 0]));
    const face = halfW - .034;
    m.quad([side * (face - .014), beltY - .058, eyeZ - .47], [side * (face + .002), beltY - .062, eyeZ + .1], [side * (face - .001), beltY - .072, eyeZ + .1], [side * (face - .017), beltY - .068, eyeZ - .47], theme.accent, [-side, 0, 0]);
    // Door handle and its cup, window switches on the armrest.
    m.quad([side * (face - .022), beltY - .124, eyeZ - .38], [side * (face - .022), beltY - .124, eyeZ - .28], [side * (face - .022), beltY - .088, eyeZ - .28], [side * (face - .022), beltY - .088, eyeZ - .38], DARK, [-side, 0, 0]);
    m.box(.012, .014, .078, side * (face - .024), beltY - .1, eyeZ - .33, theme.accent);
    m.quad([side * (face - .024), beltY - .155, eyeZ - .36], [side * (face - .062), beltY - .156, eyeZ - .36], [side * (face - .066), beltY - .156, eyeZ - .22], [side * (face - .026), beltY - .155, eyeZ - .22], DARK, UP);

    // A shaded glass face remains until there is a fresh image from the driver-side camera.
    const mx = side * (halfW + (spec.wideWheel ? .19 : .057));
    const my = eyeY + (spec.wideWheel ? .038 : -.248), mz = baseZ + (spec.wideWheel ? .34 : .25); // clear of the pillar, seen from the seat
    const halfHeight = spec.wideWheel ? .117 : .049;
    const halfWidth = spec.wideWheel ? .091 : .108;
    m.beam([side * halfW, baseY + .062, mz - .034], [mx, my - halfHeight * .52, mz], .016, .020, trim, 4);
    const corner = [[1, -.72], [1, .72], [.86, 1], [-.86, 1], [-1, .72], [-1, -.72], [-.86, -1], [.86, -1], [1, -.72]];
    const loop = (k, z) => corner.map(([u, v]) => [mx + u * halfWidth * k, my + v * halfHeight * k, mz + z]);
    sheet(m, [loop(1.12, .034), loop(1.16, .012), loop(.75, -.05)], HARD_RUBBER, (i, j) => [corner[j][0], corner[j][1], 0]);
    fascia(m, mx - halfWidth * 1.1, mx + halfWidth * 1.1, my - halfHeight * 1.1, my + halfHeight * 1.1, mz + .029, HARD_RUBBER);
    fascia(m, mx - halfWidth, mx + halfWidth, my - halfHeight, my + halfHeight, mz + .031, GLASS_SHADE);
    fascia(m, mx - halfWidth, mx + halfWidth, my + halfHeight * .2, my + halfHeight, mz + .033, MIRROR_SKY);
    if (side < 0) driverGlass = { center: [mx, my, mz + .037], width: 2 * halfWidth - .007, height: 2 * halfHeight - .006 };
  }
  if (!spec.open) for (const x of [eyeX - .01, halfW * .52]) {
    // Sun visors folded up against the lining.
    const w = .16, y = roofY - .004, z = roofZ + .035;
    sheet(m, [[0, .006, 0], [-.006, -.012, .012], [-.006, .004, .13], [0, .026, .142]].map(([dx, dy, dz]) => [-1, 1].map((u) => [x + u * (w + dx), y + dy, z + dz])), [lining[0] * .82, lining[1] * .82, lining[2] * .82], DOWN);
  }
  return driverGlass;
}

/** A hood over the instruments, open towards the driver, in the panel's own tilted frame. */
function instrumentSurround(m, w, h, [x, y, z], theme) {
  const shell = new Mesher();
  const arch = [[-.60, -.72], [-.585, .2], [-.46, .57], [0, .67], [.46, .57], [.585, .2], [.60, -.72]];
  const row = (k, d, drop = 0) => arch.map(([u, v]) => [u * w * k, v * h * k - drop, d]);
  const out = (j) => { const [u, v] = arch[j]; return [u, Math.max(0, v), 0]; };
  sheet(shell, [row(.92, -.004), row(1, .036), row(1.045, .042)], (i) => (i ? theme.vinyl : DARK), (i, j) => { const n = out(j); return i === 0 ? [-n[0], -n[1], .3] : [0, 0, 1]; });
  sheet(shell, [row(1.045, .042), row(1.08, .02), row(1.08, -.17, .03)], theme.vinyl, (i, j) => { const n = out(j); return [n[0], n[1] + .05, 0]; });
  for (let j = 1; j < arch.length - 2; j++) shell.tri([-w * .55, -h * .5, -.006], ...[j, j + 1].map((k) => [arch[k][0] * w * .95, arch[k][1] * h * .95, -.006]), DARK, FRONT);
  shell.quad([-w * .6, -h * .49, .004], [w * .6, -h * .49, .004], [w * .6, -h * .95, .06], [-w * .6, -h * .95, .06], theme.vinyl, FRONT);
  m.geometry(shell.build(), null, M(x, y, z, -.20));
}

/** The dash from the windscreen to the driver's knees, with vents, screen, climate panel and console. Returns where the lit parts start and end. */
export function dashboard(m, spec, theme, panelSize, panelPoint) {
  const [baseZ, baseY, , , halfW] = spec.glass;
  const [eyeX, eyeY, eyeZ] = spec.eye;
  const backZ = eyeZ - .565, crestY = eyeY - .272;
  const dash = theme.vinyl, insert = theme.lower, chrome = theme.accent;
  const crest = (x) => crestY - Math.max(0, x - eyeX - .10) * .052;
  const xs = [-halfW + .012, -halfW + .12, eyeX + .12, eyeX + .3, eyeX + .56, halfW - .13, halfW - .012];
  const bend = (x) => .035 * (x / halfW) ** 2;
  // [height below the crest, depth from the crest]: pad, recess with the trim strip, lower pad, knee roll.
  const line = [[0, -.07], [-.008, -.018], [-.034, .004], [-.058, -.01], [-.1, -.008], [-.106, .008], [-.18, .002], [-.27, -.05]];
  const rows = [[.04, null], ...line].map(([dy, dz]) => xs.map((x) => (dz === null ? [x, baseY + dy, baseZ - .02] : [x, crest(x) + dy, backZ + .015 + dz + bend(x)])));
  sheet(m, rows, (i) => (i < 3 ? dash : i === 3 ? DARK : i === 4 ? chrome : i === 5 ? DARK : insert), (i) => (i < 3 ? UP : FRONT));
  // The seam of the airbag lid and a stitched line along the pad.
  for (const [a, b] of [[halfW * .28, halfW - .14]]) for (const t of [.35, .8]) {
    const y = (x) => lerp(baseY + .04, crest(x), t) + .0025, z = lerp(baseZ - .02, backZ - .055, t);
    m.quad([a, y(a), z], [b, y(b), z], [b, y(b), z + .004], [a, y(a), z + .004], SEAM, UP);
  }
  instrumentSurround(m, ...panelSize, panelPoint, theme);
  m.box(.075, .14, .15, eyeX, eyeY - .416, eyeZ - .573, dash, -.16);
  const consoleX = eyeX + .431;
  for (const ventX of [-halfW + .105, consoleX - .062, consoleX + .062, halfW - .115]) {
    const y = crest(ventX) - .082, z = backZ + .014 + bend(ventX), w = .056;
    fascia(m, ventX - w, ventX + w, y - .03, y + .03, z, chrome);
    fascia(m, ventX - w + .004, ventX + w - .004, y - .026, y + .026, z + .0015, DARK);
    for (const j of [-1, 0, 1]) m.quad([ventX - w + .006, y + j * .015 - .003, z + .01], [ventX + w - .006, y + j * .015 - .003, z + .01], [ventX + w - .006, y + j * .015 + .003, z + .002], [ventX - w + .006, y + j * .015 + .003, z + .002], [.05, .052, .056], [0, .6, 1]);
  }
  // Centre stack: a pad down to the console, the climate row and two dials.
  const stackZ = backZ + .032;
  sheet(m, [[-.112, -.01], [-.13, .012], [-.27, .004], [-.33, .03], [-.36, .2]].map(([dy, dz]) => [-1, -.86, .86, 1].map((u) => [consoleX + u * .125, crest(consoleX) + dy, stackZ + dz - (Math.abs(u) === 1 ? .03 : 0)])), (i) => (i < 3 ? dash : insert), (i) => (i < 3 ? FRONT : UP));
  const rowY = crest(consoleX) - .195;
  for (const s of [-1, 1]) {
    const c = [consoleX + s * .082, rowY, stackZ + .024], ring = (r, z) => Array.from({ length: 9 }, (_, k) => [c[0] + r * Math.cos(k * Math.PI / 4), c[1] + r * Math.sin(k * Math.PI / 4), c[2] + z]);
    sheet(m, [ring(.024, -.014), ring(.021, .006), ring(.0001, .008)], (i) => (i ? HARD_RUBBER : chrome), (i, j) => (i > 1 ? FRONT : [Math.cos(j * Math.PI / 4), Math.sin(j * Math.PI / 4), .4]));
  }
  for (const i of [-1, 0, 1]) fascia(m, consoleX + i * .034 - .015, consoleX + i * .034 + .015, rowY - .011, rowY + .011, stackZ + .012, DARK);
  // Console, cup holders and the selector.
  const top = eyeY - .562;
  sheet(m, [[-.13, -.09], [-.115, 0], [-.09, .012], [.09, .012], [.115, 0], [.13, -.09]].map(([x, y]) => [-.36, -.02, .3].map((z) => [consoleX + x, top + y + (z > 0 ? .03 : 0), eyeZ + z])), insert, UP);
  m.beam([consoleX, top, eyeZ - .2], [consoleX, top + .085, eyeZ - .17], .010, .014, chrome, 4);
  m.box(.046, .034, .07, consoleX, top + .1, eyeZ - .168, HARD_RUBBER);
}

/** The centre screen: a tablet above the stack. Its picture shines by its own light. Returns nothing; add as LIT. */
export function centreScreen(m, spec) {
  const [eyeX, eyeY, eyeZ] = spec.eye, x = eyeX + .431, y = eyeY - .292, z = eyeZ - .533, w = .108, h = .05, tilt = .1;
  const p = (u, v, d = 0) => [x + u * w, y + v * h, z - v * h * tilt + d];
  const panel = (u0, u1, v0, v1, shade, d) => m.quad(p(u0, v0, d), p(u1, v0, d), p(u1, v1, d), p(u0, v1, d), shade, FRONT);
  panel(-.96, .96, -.93, .93, SCREEN, .0035);
  // A plain map: land, two streets and the route, then a column of controls.
  panel(-.92, .42, -.86, .86, [.022, .034, .032], .004);
  panel(-.92, .42, -.2, -.1, [.075, .085, .09], .0045);
  panel(-.42, -.34, -.86, .86, [.075, .085, .09], .0045);
  panel(-.42, -.34, -.86, -.1, [.03, .19, .42], .005);
  panel(-.42, .42, -.19, -.11, [.03, .19, .42], .005);
  for (const [v, shade] of [[.55, [.12, .07, .03]], [0, [.05, .06, .07]], [-.55, [.03, .09, .07]]]) panel(.5, .9, v - .2, v + .2, shade, .004);
}
/** Its case, in the trim. */
export function screenCase(m, spec) {
  const [eyeX, eyeY, eyeZ] = spec.eye;
  m.box(.224, .108, .012, eyeX + .431, eyeY - .292, eyeZ - .54, DARK, -.1);
}

/** The hood seen over the dash: crowned, falling away to the nose, with a raised centre panel. */
export function bonnet(spec) {
  const [baseZ, baseY, , , halfW] = spec.glass, nose = -spec.ref[0] / 2 + .031;
  const rows = [
    [baseZ + .007, baseY - .045, halfW * .985], [baseZ + (nose - baseZ) * .45, lerp(baseY - .04, spec.hood, .2), halfW * 1.02],
    [nose + .16, spec.hood + .012, halfW * .92], [nose, spec.hood - .06, halfW * .82],
  ].map(([z, y, w]) => [[-1, -.05], [-.82, .004], [-.6, .022], [-.52, .034], [0, .046], [.52, .034], [.6, .022], [.82, .004], [1, -.05]].map(([u, dy]) => [u * w, y + dy, z]));
  const m = new Mesher();
  sheet(m, rows, [1, 1, 1], UP);
  const g = m.build(), part = new Float32Array(g.attributes.position.count * 2);
  for (let i = 0; i < part.length; i += 2) part[i] = CABIN_PART.SOFT; // paint has no grain
  g.setAttribute('aCabin', new THREE.BufferAttribute(part, 2));
  return g;
}

export const wheelRadius = (spec) => (spec.wideWheel ? .2 : .176);

/** Rim, three spokes with switch pods and the airbag pad, turning as one. */
export function steeringWheel(spec, theme) {
  const m = new Mesher(), radius = wheelRadius(spec), tau = Math.PI * 2;
  m.geometry(new THREE.TorusGeometry(radius, .0155, 5, 24), HARD_RUBBER);
  for (const [angle, w0, w1] of [[0, .036, .021], [Math.PI, .036, .021], [-Math.PI / 2, .03, .019]]) {
    const c = Math.cos(angle), s = Math.sin(angle), p = (r, o, z) => [c * r - s * o, s * r + c * o, z];
    sheet(m, [[.05, w0, .014], [(radius + .05) / 2, w1 * 1.15, .006], [radius - .006, w1, .004]].map(([r, w, z]) => [[-1, -.012], [-.8, 0], [.8, 0], [1, -.012]].map(([u, d]) => p(r, u * w, z + d))), theme.vinyl, FRONT);
    if (angle !== -Math.PI / 2) {
      m.quad(p(.074, -.017, .019), p(.122, -.013, .0125), p(.122, .013, .0125), p(.074, .017, .019), DARK, FRONT);
      m.quad(p(.09, -.003, .0185), p(.108, -.003, .016), p(.108, .003, .016), p(.09, .003, .0185), [.3, .32, .34], FRONT);
    }
  }
  const pad = (k, z) => Array.from({ length: 11 }, (_, i) => { const a = i * tau / 10, r = 1 / (Math.abs(Math.cos(a)) ** 3.4 + Math.abs(Math.sin(a)) ** 3.4) ** (1 / 3.4); return [Math.cos(a) * r * .072 * k, Math.sin(a) * r * .058 * k - .004, z]; });
  sheet(m, [pad(1, .004), pad(.92, .027), pad(.0001, .036)], theme.vinyl, (i, j) => [Math.cos(j * tau / 10) * (i < 2 ? 1 : 0), Math.sin(j * tau / 10) * (i < 2 ? 1 : 0), i < 1 ? 0 : 1]);
  const ring = (k, z) => Array.from({ length: 9 }, (_, i) => [Math.cos(i * Math.PI / 4) * .016 * k, Math.sin(i * Math.PI / 4) * .011 * k - .002, z]);
  sheet(m, [ring(1, .0365), ring(.7, .0385)], theme.accent, FRONT);
  return m.build();
}

/**
 * A hand on the rim and its forearm, in the wheel's own frame (x right, y up, z to the driver). `side` -1 is the left.
 * Calls part(kind, weight) after each piece: a number, or weight(x, y, z), says how far a vertex follows the wheel.
 */
export function driverHand(m, spec, side, part) {
  const R = wheelRadius(spec), a = Math.PI / 2 - side * .98, rim = [Math.cos(a) * R, Math.sin(a) * R, 0];
  const out = [Math.cos(a), Math.sin(a), 0], along = [-Math.sin(a) * side, Math.cos(a) * side, 0]; // along the rim, upward
  const at = (o, l, z) => [rim[0] + out[0] * o + along[0] * l, rim[1] + out[1] * o + along[1] * l, z];
  const SKIN = [1, 1, 1], JOINT = [.86, .81, .79];
  // A tube along centres [point, half width, half thickness]. Its width always lies towards `along`, so it never twists.
  // With `seen`, only the side facing that way: nobody looks at a finger's underside.
  const sweep = (rings, shade, seg, seen) => {
    const frames = rings.map(([c], i) => {
      const p = rings[Math.max(0, i - 1)][0], q = rings[Math.min(rings.length - 1, i + 1)][0], t = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const lt = Math.hypot(...t), d = (along[0] * t[0] + along[1] * t[1] + along[2] * t[2]) / lt / lt;
      const u = [0, 1, 2].map((k) => along[k] - t[k] * d), lu = Math.hypot(...u);
      for (let k = 0; k < 3; k++) { u[k] /= lu; t[k] /= lt; }
      return [c, u, [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]];
    });
    const v0 = frames[0][2], from = seen ? (v0[0] * seen[0] + v0[1] * seen[1] + v0[2] * seen[2] < 0 ? Math.PI : 0) - .25 : 0, turn = seen ? Math.PI + .5 : Math.PI * 2;
    const ring = (i, a, x, y) => { const [, u, v] = frames[i], cu = Math.cos(a) * x, sv = Math.sin(a) * y; return [0, 1, 2].map((k) => u[k] * cu + v[k] * sv); };
    sheet(m, frames.map(([c], i) => Array.from({ length: seg + 1 }, (_, j) => ring(i, from + j / seg * turn, rings[i][1], rings[i][2]).map((q, k) => q + c[k]))), shade, (i, j) => ring(i, from + j / seg * turn, 1, 1));
  };
  // Four fingers from the knuckles over the outside of the rim and round behind it.
  for (let f = 0; f < 4; f++) {
    const l = -.031 + f * .0207, k = [.9, 1, 1.04, .98][f];
    sweep([[at(.028, l * .9, .022), .007 * k, .004], [at(.031, l, -.008), .0108 * k, .0125], [at(-.006 * k, l, -.026), .0094 * k, .0088]], (i) => (i ? SKIN : JOINT), f === 3 ? 6 : 3, f === 3 ? null : out);
  }
  // Thumb over the driver's side of the rim, pointing along it.
  sweep([[at(.008, -.032, .046), .0145, .0125], [at(-.004, -.008, .032), .0122, .0112], [at(-.010, .016, .025), .0108, .0095], [at(-.012, .037, .018), .005, .004]], SKIN, 3, FRONT);
  part(CABIN_PART.SKIN, 1);
  // The back of the hand, wrist and bare forearm in one, then the sleeve to the elbow.
  const wrist = [rim[0] + side * .012, rim[1] - .050, .092], elbow = [rim[0] + side * .085, rim[1] - .25, .37];
  const arm = [0, 1, 2].map((k) => elbow[k] - wrist[k]), long = arm[0] ** 2 + arm[1] ** 2 + arm[2] ** 2, down = (t) => wrist.map((w, k) => w + arm[k] * t);
  // The wrist goes round with the wheel, the elbow stays where it is.
  const weight = (x, y, z) => 1 - Math.min(1, Math.max(0, ((x - wrist[0]) * arm[0] + (y - wrist[1]) * arm[1] + (z - wrist[2]) * arm[2]) / long));
  sweep([[at(.031, 0, -.007), .036, .006], [at(.033, 0, .009), .0425, .0115], [at(.021, -.004, .034), .042, .0145], [at(.004, -.022, .060), .034, .018], [wrist, .0265, .02], [down(.4), .034, .029]], SKIN, 6);
  part(CABIN_PART.SKIN, weight);
  sweep([[down(.32), .031, .026], [down(.34), .04, .035], [elbow, .056, .052]], SKIN, 6);
  part(CABIN_PART.SLEEVE, weight);
}
