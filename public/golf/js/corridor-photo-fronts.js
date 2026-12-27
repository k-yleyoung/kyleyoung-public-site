// Locust Street commercial corridor, Liv 238 and the industrial park
// (Harvester, Industrial, International, McCormick, Brunswick, Stewart, Ryan),
// fitted to Chillicothe Street References. The first view listed for each
// building is the principal one, compared against a render from the same
// camera. Every fit keeps the measured footprint, roof parts, front, door and
// venue fields, and only adds industrialSite, style.source and
// fit.streetReference (the inferred south-workshops model is dropped).
//
// Each building is drawn as data for the Industrial Road site renderer
// (industrialSite with district 'street-view', see industrial-road.js):
// faces in world metres with y above the site floor, near/far groups and
// painted labels. rectShop() builds the walls, gables, roof planes, trim and
// open bays of the metal and block shops from a local plan grid; openings
// were located on each wall from the photo with the wall ends pinned to the
// columns where they appear (tools/along2.py in the evidence folder).
// finish() removes tree returns the photos show as lawn, poles, trucks or
// buildings, and adds the gravel, concrete and asphalt yards.
//
// Not fitted, with the reason:
// - Locust 2174-2180 row (813781062, 701122951, 934141412, 11333234,
//   430161160, 782667166, 691970257, 243711446, 776226163, 547011969,
//   396332311, 1036534371, 180556277, 332030351, 617705753): already drawn by
//   the locust-row facade renderer from the same photos (checked in 2175).
// - 451152013 (Locust opposite the fire station) and 104748739 (fire
//   station): bespoke walls in workshop-walls.js / washington-district.js
//   already match 1350 and 1352.
// - Industrial Road and Harvester sites with industrialSite renderers
//   (114964599, 639680210, 1058533416, 135454654, 259924903, 811173359 Graves
//   Menu Maker Foods, 508396856, 925491789, 774017207, 161131952, 1050648102,
//   202594097, 46805688, 576617392, 286681717, 616722624): modelled from the
//   1845-1849, 412-415, 524 and 1806-1812 views in industrial-road.js and
//   harvester-yards.js.
// - Secure Space Storage rows 663137639, 810000032 and the storage block
//   422035745: the workshop storage model already matches 414, 1842, 1815
//   and 822 (white roll-up doors, green jambs and roof).
// - 383339612, 149892152 (Stewart Avenue): the only views (0922-0925) date
//   from August 2013.
// - 818711154 Sonic: the service-venue renderer owns its door, canopy
//   (130922980) and lot; a site here would drop them. Brick walls and the red
//   canopy lamps (2064, 2066) are left as a proposal.
// - North Locust 737084055 (the two-storey brick block behind the bank) and
//   928716338: no view inside the 39 m camera guard (nearest 48 m and 52 m).
// - 823002658, the blue-roofed shop behind Anderson Monuments (1373, 1370):
//   seen only from 42 m and more.
// - 623253982, mapped as a house north of the mural block, is a lawn with
//   trees in 2172; it is on the Locust homes pass's list, so it is left there.
//
// A second round adds North Locust (Southern Bank and the two mural blocks),
// the Ryan Lane warehouse, Benskin's gambrel shed and the fourteen shops and
// offices the South Jameson/Waples pass left for this one (Waples, Leeper,
// 1st, Hickory and Gilbert Streets).
import { ShapeUtils, Vector2 } from 'three';
import { dairyStreet } from './locust-murals.js';
import { streetFitReach } from './neighborhood-photo-fits.js';

// ---------------------------------------------------------------------------
// Plan and elevation helpers for the site renderer. Plan points are [x, z]
// (x east, z south). An elevation runs a -> b with d out to the right of
// travel; u runs from the viewer's left while facing it from outside.
const UP = [0, 1, 0], DOWN = [0, -1, 0];
const neg = ([x, y, z]) => [-x, -y, -z];
function newell(pts) {
  let nx = 0, ny = 0, nz = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
  });
  return [nx, ny, nz];
}
const orient = (pts, n) => { const m = newell(pts); return m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? [...pts].reverse() : pts; };
const shoelace = (poly) => poly.reduce((s, [x, z], i) => { const [u, v] = poly[(i + 1) % poly.length]; return s + x * v - u * z; }, 0);
const outward = (poly) => (shoelace(poly) > 0 ? [...poly].reverse() : poly);

function frame(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
  return { L, a, b, t: [tx, 0, tz], n: [-tz, 0, tx], p: (u, y, d = 0) => [a[0] + tx * u - tz * d, y, a[1] + tz * u + tx * d] };
}

/** A local plan grid: origin, bearing of the +a axis (radians, 0 = east, toward south positive). */
function grid([ox, oz], angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return (a, b) => [ox + c * a - s * b, oz + s * a + c * b];
}

class Group {
  constructor(options = {}) { Object.assign(this, options); this.faces = []; this.labels = []; }
  face(pts, c, m = 'PLAIN', n) { this.faces.push([n ? orient(pts, n) : pts, c, m]); return this; }
  quad(f, u, y, w, h, d, c, m) {
    const { p } = f;
    return this.face([p(u, y, d), p(u + w, y, d), p(u + w, y + h, d), p(u, y + h, d)], c, m);
  }
  box(f, u, y, w, h, d, depth, c, m, { top = true, bottom = false, back = false, sides = true } = {}) {
    const { p, n, t } = f, e = d - depth;
    this.quad(f, u, y, w, h, d, c, m);
    if (sides) {
      this.face([p(u, y, e), p(u, y, d), p(u, y + h, d), p(u, y + h, e)], c, m, neg(t));
      this.face([p(u + w, y, d), p(u + w, y, e), p(u + w, y + h, e), p(u + w, y + h, d)], c, m, t);
    }
    if (top) this.face([p(u, y + h, d), p(u + w, y + h, d), p(u + w, y + h, e), p(u, y + h, e)], c, m, UP);
    if (bottom) this.face([p(u, y, e), p(u + w, y, e), p(u + w, y, d), p(u, y, d)], c, m, DOWN);
    if (back) this.face([p(u + w, y, e), p(u, y, e), p(u, y + h, e), p(u + w, y + h, e)], c, m, neg(n));
    return this;
  }
  /** Painted lettering on a quad of an elevation (no background). */
  label(f, u, y, w, h, d, text, ink, extra = {}) {
    const { p } = f;
    this.labels.push({ text, ink, ...extra, corners: [p(u, y, d), p(u + w, y, d), p(u + w, y + h, d), p(u, y + h, d)] });
    return this;
  }
  slab(poly, y, c, m = 'PLAIN', n = UP) {
    const shape = poly.map(([x, z]) => new Vector2(x, z));
    for (const tri of ShapeUtils.triangulateShape(shape, [])) this.face(tri.map((i) => [poly[i][0], y, poly[i][1]]), c, m, n);
    return this;
  }
  walls(poly, y0, y1, c, m) {
    const ring = outward(poly);
    ring.forEach((a, i) => { const f = frame(a, ring[(i + 1) % ring.length]); if (f.L > 0.05) this.quad(f, 0, y0, f.L, y1 - y0, 0, c, m); });
    return this;
  }
  prism(poly, y0, y1, c, m, { top = true, bottom = false, topColour = c, topMat = m } = {}) {
    this.walls(poly, y0, y1, c, m);
    if (top) this.slab(poly, y1, topColour, topMat);
    if (bottom) this.slab(poly, y0, c, m, DOWN);
    return this;
  }
  post(x, z, w, y0, y1, c, m = 'PLAIN', top = true) {
    const h = w / 2;
    return this.prism([[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]], y0, y1, c, m, { top });
  }
  /** Hipped band between an outer ring at y0 and a similar inner ring at y1 (same vertex count). */
  hipBand(outer, y0, inner, y1, c, m) {
    const o = outward(outer), i = outward(inner);
    o.forEach((a, k) => {
      const b = o[(k + 1) % o.length], ib = i[(k + 1) % i.length], ia = i[k];
      this.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [ib[0], y1, ib[1]], [ia[0], y1, ia[1]]], c, m, UP);
    });
    return this;
  }
  data() {
    const out = { faces: this.faces };
    if (this.labels.length) out.labels = this.labels;
    if (this.near) out.near = true;
    if (this.far) out.far = true;
    if (this.at) out.at = this.at;
    return out;
  }
}
const group = (options) => new Group(options);
const glass = (tint = 0.2) => [0, 0, tint];
const rectOn = (g, a0, b0, a1, b1) => [g(a0, b0), g(a1, b0), g(a1, b1), g(a0, b1)];

// ---------------------------------------------------------------------------
// Pizza Hut, Liv 238 at Washington (2067 principal, 2065, 2069). Red brick
// with tan panel infill and a cream EIFS band under a bronze standing-seam
// hip roof; the stepped upper "hut" roof carries the Pizza Hut mark on its
// south slope. The projecting middle bay has its own hipped roof and a grey
// steel service door. The dining room to the east has a ledgestone wainscot,
// bronze windows between wall sconces and the PIZZA  PASTA  WINGS band, with
// a black picket fence round the patio and its red picnic tables. The pole
// sign (Pizza Hut over WingStreet) stands by the Washington Street drive.
// Ground at the walls is ~1.15 m above the 2067 camera.
/** White brush lettering with a black edge, stretched to its board; `swoosh` draws the stroke under it. */
const brush = (swoosh = false, edge = '#17181a') => ({ drawLettering(c, W, H) {
  const h = swoosh ? H * .74 : H; c.font = `italic 900 ${h * .92}px "Trebuchet MS", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.save(); c.translate(W / 2, h * .52); c.scale(W * .92 / Math.max(1, c.measureText(this.text).width), 1); if (edge) { c.strokeStyle = edge; c.lineWidth = h * .3; c.strokeText(this.text, 0, 0); } c.fillStyle = '#ffffff'; c.fillText(this.text, 0, 0); c.restore();
  if (!swoosh) return;
  const line = () => { c.beginPath(); c.moveTo(W * .1, H * .93); c.quadraticCurveTo(W * .35, H * .74, W * .82, H * .8); c.quadraticCurveTo(W * .4, H * .86, W * .1, H * .93); c.closePath(); };
  line(); c.strokeStyle = edge; c.lineWidth = H * .13; c.stroke(); line(); c.fillStyle = '#ffffff'; c.fill();
} });

function pizzaHut() {
  const brick = '#955443', tan = '#c9bba4', eifs = '#e3cf9c', bronze = '#6f6152', roof = '#98928b';
  const fascia = '#4a3f35', stone = '#8b7763', door = '#7c8285', black = '#232426';
  const g = grid([172.665, 2954.585], -0.0281);
  const eave = 3.0, band = 2.25, hutBase = 5.0, hutTop = 7.2;
  const outline = [[-12.82, 6.77], [-12.83, -6.99], [-6.17, -6.99], [-6.18, -8.87], [2.13, -8.88], [2.12, -6.9],
    [12.85, -6.91], [12.86, 6.17], [2.18, 6.17], [2.19, 8.77], [-5.93, 8.77], [-5.94, 6.77]].map(([a, b]) => g(a, b));
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  // Lower hip over the main block, the stepped hut and its flat top.
  const lowerOut = rectOn(g, -13.3, -7.45, 13.3, 7.2), hutIn = rectOn(g, -10.1, -3.0, 10.1, 2.8);
  const hutTopIn = rectOn(g, -9.4, -2.3, 9.4, 2.1);
  shell.hipBand(lowerOut, eave, hutIn, hutBase, roof, 'METALROOF');
  shell.hipBand(hutIn, hutBase, hutTopIn, hutTop, roof, 'METALROOF');
  shell.slab(hutTopIn, hutTop, '#8f8a82', 'MEMBRANE');
  // Front bay: hipped roof whose ridge runs back into the main slope.
  const bayOut = rectOn(g, -6.4, 5.5, 2.65, 9.22);
  const ridgeBack = g(-1.875, 4.9), ridgeFront = g(-1.875, 7.35);
  const ry = 4.2;
  const P = ([x, z], y) => [x, y, z];
  const [fl, fr] = [g(-6.4, 9.22), g(2.65, 9.22)], [bl, br] = [g(-6.4, 5.5), g(2.65, 5.5)];
  shell.face([P(fl, eave), P(fr, eave), P(ridgeFront, ry)], roof, 'METALROOF', UP);
  shell.face([P(fr, eave), P(br, eave + 0.73), P(ridgeBack, ry), P(ridgeFront, ry)], roof, 'METALROOF', UP);
  shell.face([P(bl, eave + 0.73), P(fl, eave), P(ridgeFront, ry), P(ridgeBack, ry)], roof, 'METALROOF', UP);
  // Walk-in cooler on the north side under its own flat roof.
  near.prism(rectOn(g, -6.18, -8.88, 2.13, -6.99), eave - 0.25, eave - 0.05, fascia, 'PLAIN', { topColour: '#8f8a82', topMat: 'MEMBRANE' });
  // Far: plain brick shell under the same roof.
  far.walls(outline, -0.7, eave, brick, 'BRICK');
  // Near walls: brick to the band everywhere, then cream EIFS to the eave
  // and a bronze fascia.
  near.walls(outline, -0.7, band, brick, 'BRICK').walls(outline, band, eave, eifs, 'STUCCO');
  const fasciaRing = [...rectOn(g, -13.3, -7.45, 13.3, 7.2)];
  near.walls(fasciaRing, eave - 0.28, eave + 0.02, fascia, 'PLAIN');
  near.slab(fasciaRing, eave - 0.28, '#d9d0bd', 'PLAIN', DOWN);
  near.walls(bayOut, eave - 0.28, eave + 0.02, fascia, 'PLAIN');
  near.slab(bayOut, eave - 0.28, '#d9d0bd', 'PLAIN', DOWN);
  // South elevations, west to east (u from the viewer's left).
  const west = frame(g(-12.82, 6.77), g(-5.94, 6.77));
  near.quad(west, 1.9, -0.1, 4.98, band + 0.1, 0.015, tan, 'METAL');
  near.quad(west, 0, band - 0.06, west.L, 0.08, 0.02, '#d8c9a8');
  const bay = frame(g(-5.93, 8.77), g(2.19, 8.77));
  near.box(bay, 6.55, 0, 1.0, 2.12, 0.04, 0.04, door, 'DOOR', { top: false });
  near.quad(bay, 6.95, 1.55, 0.18, 0.2, 0.05, '#2f3336');
  near.box(bay, 6.1, -0.12, 1.9, 0.14, 0.9, 0.9, '#bdb7ab', 'CONCRETE');
  near.quad(bay, 0, band - 0.06, bay.L, 0.08, 0.02, '#d8c9a8');
  // West end (2065): brick corner piers, tan panel infill with a steel
  // service door and the gas meter.
  const westEnd = frame(g(-12.83, -6.99), g(-12.82, 6.77));
  near.quad(westEnd, 2.4, -0.1, 8.6, band + 0.1, 0.015, tan, 'METAL');
  near.quad(westEnd, 0, band - 0.06, westEnd.L, 0.08, 0.02, '#d8c9a8');
  near.box(westEnd, 3.0, 0, 0.95, 2.1, 0.04, 0.04, '#c4b79a', 'DOOR', { top: false });
  near.box(westEnd, 7.6, 0.6, 0.35, 0.5, 0.18, 0.16, '#8d918f', 'METAL');
  // Dining room: stone wainscot, five bronze windows with sconces, the
  // lettering band. The game's entry door replaces the third window.
  const dine = frame(g(2.18, 6.17), g(12.86, 6.17));
  near.quad(dine, 0, -0.1, 8.5, 0.98, 0.03, stone, 'STONE');
  near.quad(dine, 0, 0.88, 8.5, 1.35, 0.012, tan, 'STUCCO');
  const doorU = 5.5;
  for (const u of [0.95, 3.05, 5.5, 7.6]) {
    if (u === doorU) {
      near.box(dine, u - 0.55, 0, 1.1, 2.2, 0.05, 0.05, bronze, 'PLAIN', { top: false });
      near.quad(dine, u - 0.48, 0.05, 0.96, 2.08, 0.06, glass(0.3), 'GLASS');
      continue;
    }
    near.box(dine, u - 0.55, 0.95, 1.1, 1.25, 0.05, 0.05, bronze, 'PLAIN', { top: false });
    near.quad(dine, u - 0.48, 1.0, 0.96, 1.15, 0.06, glass(0.22), 'GLASS');
  }
  for (const u of [2.0, 4.25, 6.55]) near.box(dine, u - 0.08, 1.55, 0.16, 0.42, 0.14, 0.12, '#3b3631', 'PLAIN');
  near.quad(dine, 0, band - 0.02, 8.5, 0.4, 0.03, '#cd9a5e').quad(dine, 0.9, band + .36, 6.6, .03, .05, '#d0553a');
  for (const [u, w, text] of [[1.25, 1.3, 'PIZZA'], [3.2, 1.35, 'PASTA'], [4.95, 1.75, 'WINGS']]) near.label(dine, u, band + .02, w, .33, .045, text, '#cf7a35', { drawLettering(c, W, H) {
    c.font = `900 ${H * .98}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.save(); c.translate(W / 2, H * .53); c.scale(W * .95 / Math.max(1, c.measureText(text).width), 1);
    c.strokeStyle = '#4b3420'; c.lineWidth = H * .2; c.strokeText(text, 0, 0); c.fillStyle = '#cf7a35'; c.fillText(text, 0, 0); c.restore();
  } });
  // Rooftop unit and vent on the hut top; the Pizza Hut mark on the south slope.
  near.prism(rectOn(g, -2.6, -1.4, 0.3, 0.4), hutTop, hutTop + 0.9, '#a9aba6', 'METAL');
  near.post(...g(-3.5, -0.5), 0.12, hutTop, hutTop + 1.8, '#d9d9d4');
  const slope = (hutBase - hutTop) / (2.8 - 2.1);
  const onHut = (a, y) => { const b = 2.8 + (y - hutBase) / slope + 0.06; return P(g(a, b), y); };
  const markY0 = 5.85, markY1 = 7.05;
  near.labels.push({ text: 'Pizza Hut', ink: '#ffffff', ...brush(true),
    corners: [onHut(1.75, markY0 - 0.2), onHut(6.55, markY0 - 0.2), onHut(6.55, markY1 - 0.02), onHut(1.75, markY1 - 0.02)].map(([x, y, z]) => [x, y + 0.01, z]) });
  // Patio: concrete pad, black picket fence on three sides, picnic tables.
  const patio = near;
  const pad = rectOn(g, 2.25, 6.2, 14.6, 13.2);
  patio.slab(pad, 0.02, '#b8b2a6', 'CONCRETE');
  const fenceRun = [g(2.25, 6.2), g(2.25, 13.2), g(14.6, 13.2), g(14.6, 6.25)];
  for (let i = 0; i < fenceRun.length - 1; i++) {
    const f = frame(fenceRun[i], fenceRun[i + 1]);
    const h = 1.6;
    for (const y of [0.12, h - 0.1]) patio.quad(f, 0, y, f.L, 0.05, 0, black, 'METAL');
    const posts = Math.max(1, Math.round(f.L / 2.4));
    for (let k = 0; k <= posts; k++) patio.post(...f.p(k * f.L / posts, 0, 0).filter((_, j) => j !== 1), 0.07, -0.05, h + 0.12, black, 'METAL');
    const pickets = Math.round(f.L / 0.32);
    for (let k = 1; k < pickets; k++) patio.quad(f, k * f.L / pickets - 0.012, 0.12, 0.024, h - 0.17, 0, black, 'METAL');
  }
  for (const [a, b] of [[4.8, 8.4], [8.6, 8.4], [12.2, 8.6], [6.4, 11.2], [10.6, 11.3]]) {
    const top = rectOn(g, a - 0.95, b - 0.38, a + 0.95, b + 0.38), seatA = rectOn(g, a - 0.95, b - 0.78, a + 0.95, b - 0.55);
    const seatB = rectOn(g, a - 0.95, b + 0.55, a + 0.95, b + 0.78);
    const worn = { topColour: '#d3bcb5' }; // red rims, tops bleached by the sun
    patio.prism(top, 0.7, 0.76, '#b23a3a', 'PLAIN', worn);
    patio.prism(seatA, 0.42, 0.47, '#b23a3a', 'PLAIN', worn).prism(seatB, 0.42, 0.47, '#b23a3a', 'PLAIN', worn);
    for (const s of [-0.7, 0.7]) patio.prism(rectOn(g, a + s - 0.03, b - 0.75, a + s + 0.03, b + 0.75), 0, 0.42, black, 'METAL', { top: false });
  }
  // Lot light inside the patio fence: square bronze pole, shoebox head.
  const lamp = g(5.6, 10.6);
  near.post(lamp[0], lamp[1], 0.16, 0, 7.0, '#4a4038', 'METAL');
  near.prism(rectOn(g, 5.1, 10.42, 6.1, 10.78), 7.0, 7.22, '#5a5047', 'METAL', { bottom: true });
  // Pole sign, double-faced cabinet facing about south.
  const pole = group({ near: true, at: [190.4, 2954.0] });
  const foot = 9.95; // 2067: 4.2 m of board, the yellow foot arched under the name
  pole.post(190.4, 2954.0, 0.5, -0.3, foot, '#2a2c2e', 'METAL');
  const face = frame([188.7, 2953.55], [192.1, 2954.45]), back = frame([192.1, 2954.45], [188.7, 2953.55]);
  pole.box(face, 0, foot, face.L, 4.2, 0.3, 0.6, '#1d1f22', 'PLAIN', { bottom: true, back: true });
  for (const f of [face, back]) {
    const d = 0.31, m = f.L / 2, at = (u, y) => f.p(m + u, foot + y, d), w = m - .14;
    pole.face([at(-w, .13), at(w, .13), at(w, 1.5), at(w * .5, 1.78), at(0, 1.88), at(-w * .5, 1.78), at(-w, 1.5)], '#f2c15a', 'PLAIN', f.n);
    pole.label(f, m - 1.18, foot + .48, 2.36, .56, d + 0.01, 'WingStreet', '#33261a', { drawLettering(c, W, H) { c.font = `600 ${H * .86}px "Trebuchet MS", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#33261a'; c.save(); c.translate(W / 2, H * .5); c.scale(W * .97 / Math.max(1, c.measureText(this.text).width), 1); c.fillText(this.text, 0, 0); c.restore(); } });
    for (const s of [-1, 1]) pole.face([f.p(m + s * .04, foot + 1.12, d + .012), f.p(m + s * .3, foot + 1.68, d + .012), f.p(m + s * .13, foot + 1.72, d + .012), f.p(m, foot + 1.35, d + .012)], '#b8352c', 'PLAIN', f.n);
    pole.label(f, m - 1.05, foot + 2.62, 2.25, .72, d + 0.01, 'Pizza', '#ffffff', brush(false, null)).label(f, m - .7, foot + 2.02, 1.5, .68, d + 0.01, 'Hut', '#ffffff', brush(false, null));
    pole.face([at(-1.12, 3.22), at(-.2, 3.36), at(1.12, 3.26), at(.62, 3.5), at(.42, 3.88), at(-.24, 3.86), at(-.44, 3.52)], '#c33a35', 'PLAIN', f.n);
  }
  return { floorAt: [180.4, 2961.3], step: 0.1, groups: [shell.data(), far.data(), near.data(), pole.data()] };
}

// ---------------------------------------------------------------------------
// Bank Midwest, Liv 238 east of Washington (2070 principal, 2071). Dark red
// variegated brick under a brown-grey shingled mansard with a flat top
// (the 3DEP roof is level at 4.2 m), tall narrow black windows, a recessed
// west entry under a small mansard portico, rooftop units (YORK) and a
// basement areaway on the falling east side. The roof covers the north-east
// notch as the drive-up lane. Flagpole on the west lawn.
function bankMidwest() {
  const brick = '#7f4032', shingle = '#958b7e', black = '#1e1f21', trim = '#d9d4c8', concrete = '#bdb8ad';
  const g = grid([261.45, 2935.875], -0.0215);
  const eave = 2.7, top = 3.95;
  const outline = [[-7.64, 22.77], [-7.68, 6.16], [-6.08, 6.2], [-6.08, -12.71], [-7.48, -12.74], [-7.56, -22.94],
    [1.84, -22.94], [1.86, -14.44], [7.56, -14.42], [7.56, 22.79]].map(([a, b]) => g(a, b));
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  const roofOut = rectOn(g, -7.98, -23.26, 7.88, 23.11), roofIn = rectOn(g, -6.4, -21.7, 6.3, 21.55);
  shell.hipBand(roofOut, eave, roofIn, top, shingle, 'SHINGLE');
  shell.slab(roofIn, top, '#8d8a84', 'MEMBRANE');
  shell.walls(roofOut, eave - 0.22, eave, '#4f4a44', 'PLAIN');
  shell.slab(roofOut, eave - 0.22, '#c9c3b6', 'PLAIN', DOWN);
  far.walls(outline, -2.0, eave, brick, 'BRICK');
  near.walls(outline, -2.0, eave, brick, 'VARIEGATED_BRICK');
  // Rooftop units: the YORK package unit near the south end and two more north.
  near.prism(rectOn(g, -1.2, 13.0, 1.4, 15.2), top, top + 1.05, '#c7c8c3', 'METAL');
  near.prism(rectOn(g, -3.0, -6.0, -1.2, -4.4), top, top + 0.8, '#c7c8c3', 'METAL');
  near.prism(rectOn(g, 2.0, -16.0, 3.6, -14.6), top, top + 0.7, '#c7c8c3', 'METAL');
  const tall = (f, u, w = 1.05, y = 0.1, h = 2.25) => {
    near.box(f, u - w / 2, y, w, h, 0.05, 0.05, black, 'PLAIN', { top: false });
    near.quad(f, u - w / 2 + 0.06, y + 0.06, w - 0.12, h - 0.12, 0.06, glass(0.16), 'GLASS');
  };
  // South face, two tall windows and white downspouts at the corners; west
  // face, three (columns located in 2070 and 2071).
  const south = frame(g(-7.64, 22.77), g(7.56, 22.79));
  tall(south, 5.0, 1.1); tall(south, 10.75, 1.15);
  for (const u of [0.3, 14.75]) near.box(south, u, -1.8, 0.1, eave - 0.1 + 1.8, 0.1, 0.1, '#e9e8e2', 'PLAIN');
  const west = frame(g(-7.68, 6.16), g(-7.64, 22.77));
  tall(west, 2.25, 1.15); tall(west, 8.95, 1.1); tall(west, 12.95, 1.05);
  // Recessed entry: glazed double door, Bank Midwest letters on the fascia
  // band, and the projecting portico with its own mansard.
  const recess = frame(g(-6.08, -12.71), g(-6.08, 6.2));
  near.box(recess, 8.2, 0, 2.2, 2.3, 0.05, 0.05, '#2b2d30', 'PLAIN', { top: false });
  near.quad(recess, 8.3, 0.05, 2.0, 2.15, 0.06, glass(0.3), 'GLASS');
  tall(recess, 4.5); tall(recess, 13.6);
  near.quad(recess, 6.4, 2.0, 5.8, 0.42, 0.04, '#1d3f7a');
  near.label(recess, 6.5, 2.02, 5.6, 0.38, 0.05, 'Bank Midwest', '#ffffff');
  const portico = rectOn(g, -11.3, -6.9, -6.08, -1.7), porticoIn = rectOn(g, -10.4, -6.0, -6.5, -2.6);
  near.hipBand(portico, eave - 0.3, porticoIn, eave + 0.55, shingle, 'SHINGLE');
  near.slab(porticoIn, eave + 0.55, '#8d8a84', 'MEMBRANE');
  near.walls(portico, eave - 0.55, eave - 0.3, trim, 'PLAIN');
  near.slab(portico, eave - 0.55, '#e7e3da', 'PLAIN', DOWN);
  for (const [a, b] of [[-11.0, -6.6], [-11.0, -2.0]]) near.post(...g(a, b), 0.3, -0.3, eave - 0.55, trim, 'STUCCO');
  // Drive-up lane in the north-east notch: corner columns, teller window.
  for (const [a, b] of [[7.3, -22.7], [7.3, -18.6]]) near.post(...g(a, b), 0.45, -0.6, eave - 0.22, brick, 'BRICK');
  const notch = frame(g(1.84, -22.94), g(1.86, -14.44));
  near.box(notch, 3.6, 0.9, 1.6, 1.2, 0.08, 0.08, '#55585a', 'PLAIN');
  near.quad(notch, 3.7, 1.0, 1.4, 1.0, 0.09, glass(0.24), 'GLASS');
  // East face (2071): a three-light window over the basement areaway, a
  // service door further north. The areaway's low outer wall runs along the
  // face; its north retaining wall steps down east across the lawn, with a
  // red handrail. (The terrain cannot be cut, so the well itself is not drawn.)
  const east = frame(g(7.56, 22.79), g(7.56, -14.42));
  near.box(east, 8.85, 0.3, 2.7, 1.85, 0.05, 0.05, black, 'PLAIN', { top: false });
  for (let i = 0; i < 3; i++) near.quad(east, 8.91 + i * 0.87, 0.36, 0.81, 1.73, 0.06, glass(0.18), 'GLASS');
  near.box(east, 21.4, 0, 0.95, 2.1, 0.04, 0.04, '#5e5248', 'DOOR', { top: false });
  near.prism(rectOn(g, 10.0, 7.95, 10.25, 15.6), -1.9, -0.55, concrete, 'CONCRETE');
  near.prism(rectOn(g, 7.56, 15.35, 10.25, 15.6), -1.9, -0.6, concrete, 'CONCRETE');
  const ret = [g(7.56, 8.3), g(16.5, 8.3)], [r0, r1] = ret;
  const retWall = (o) => { const [x0, z0] = r0, [x1, z1] = r1; return [[x0, -1.9, z0 - o], [x1, -1.9, z1 - o], [x1, -0.95, z1 - o], [x0, -0.2, z0 - o]]; };
  near.face(retWall(0), concrete, 'CONCRETE', [0, 0, 1]);
  near.face(retWall(0.25), concrete, 'CONCRETE', [0, 0, -1]);
  near.face([[r0[0], -0.2, r0[1]], [r1[0], -0.95, r1[1]], [r1[0], -0.95, r1[1] - 0.25], [r0[0], -0.2, r0[1] - 0.25]], concrete, 'CONCRETE', UP);
  const railTop = (a) => -0.2 - 0.75 * (a - 7.56) / 8.94 + 0.9;
  for (const a of [8.4, 10.6]) near.post(...g(a, 8.18), 0.05, railTop(a) - 0.95, railTop(a), '#a5392f', 'METAL');
  const [ra, rb] = [g(8.4, 8.18), g(10.6, 8.18)];
  near.face([[ra[0], railTop(8.4) - 0.06, ra[1]], [rb[0], railTop(10.6) - 0.06, rb[1]], [rb[0], railTop(10.6), rb[1]], [ra[0], railTop(8.4), ra[1]]], '#a5392f', 'METAL');
  // Flagpole on the west lawn.
  const flag = group({ near: true, at: g(-15.2, 9.5) });
  const fp = g(-15.2, 9.5);
  flag.post(fp[0], fp[1], 0.1, -0.2, 9.0, '#d4d6d6', 'METAL');
  const cloth = frame([fp[0] + 0.06, fp[1]], [fp[0] + 1.9, fp[1] + 0.15]);
  for (let i = 0; i < 5; i++) flag.quad(cloth, 0, 7.75 + i * 0.23, cloth.L, 0.23, 0, i % 2 ? '#efefe9' : '#b8323a');
  flag.quad(cloth, 0, 8.35, 0.8, 0.55, 0.01, '#2b3a67');
  // The floor sits a little below the DEM at the north end: the photos show
  // the south windows starting just above the lawn.
  return { floorAt: [261.4, 2935.8], step: -0.35, groups: [shell.data(), far.data(), near.data(), flag.data()] };
}

// ---------------------------------------------------------------------------
// Rectangular metal and block shops on a local grid g(a, b) spanning
// a0..a1 x b0..b1. Faces n (b0), s (b1), w (a0), e (a1) are frames with u
// from the viewer's left. Open bays are holes [u0, u1, y0, y1] cut from the
// near wall of that face; the far wall stays whole.
function holed(grp, f, y0, y1, holes, c, m) {
  let u = 0;
  for (const [h0, h1, hy0, hy1] of [...holes].sort((x, y) => x[0] - y[0])) {
    if (h0 > u) grp.quad(f, u, y0, h0 - u, y1 - y0, 0, c, m);
    if (hy0 > y0) grp.quad(f, h0, y0, h1 - h0, hy0 - y0, 0, c, m);
    if (hy1 < y1) grp.quad(f, h0, hy1, h1 - h0, y1 - hy1, 0, c, m);
    u = h1;
  }
  if (u < f.L) grp.quad(f, u, y0, f.L - u, y1 - y0, 0, c, m);
}

/** An open bay: dark interior box behind a hole in the wall. */
function bayRecess(grp, f, u, w, h, depth = 4, c = '#2b2926', side = '#4a4741') {
  const { p } = f, e = -depth;
  grp.face([p(u + w, 0, e), p(u, 0, e), p(u, h, e), p(u + w, h, e)], c);
  grp.face([p(u, 0, 0), p(u, 0, e), p(u, h, e), p(u, h, 0)], side);
  grp.face([p(u + w, 0, e), p(u + w, 0, 0), p(u + w, h, 0), p(u + w, h, e)], side);
  grp.face([p(u, h, 0), p(u + w, h, 0), p(u + w, h, e), p(u, h, e)], '#3a3833');
  grp.face([p(u, 0.03, 0), p(u + w, 0.03, 0), p(u + w, 0.03, e), p(u, 0.03, e)], '#77736b', 'CONCRETE');
}
const windowOn = (grp, f, u, y, w, h, frameColour = '#222324', tint = 0.18) => {
  grp.box(f, u, y, w, h, 0.05, 0.05, frameColour, 'PLAIN', { top: false });
  grp.quad(f, u + 0.06, y + 0.06, w - 0.12, h - 0.12, 0.06, glass(tint), 'GLASS');
};
const doorOn = (grp, f, u, w, h, c, m = 'DOOR') => grp.box(f, u, 0, w, h, 0.045, 0.045, c, m, { top: false });
const rollUpOn = (grp, f, u, w, h, c = '#ecece6', jamb = null) => {
  if (jamb) grp.box(f, u - 0.12, 0, w + 0.24, h + 0.15, 0.03, 0.03, jamb, 'PLAIN');
  grp.quad(f, u, 0, w, h, 0.05, c, 'ROLL_UP');
};

function rectShop(g, [a0, b0, a1, b1], o) {
  const { eave, wall, wallMat = 'METAL', roofColour, roofMat = 'METALROOF', trim, ov = 0.3, holes = {} } = o;
  const roof = o.roof ?? { type: 'flat' }, y0 = o.below ?? -1.5;
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  const faces = {
    n: frame(g(a1, b0), g(a0, b0)), s: frame(g(a0, b1), g(a1, b1)),
    w: frame(g(a0, b0), g(a0, b1)), e: frame(g(a1, b1), g(a1, b0)),
  };
  const top = roof.top ?? eave, gable = roof.type === 'gable', alongA = roof.along === 'a';
  // Ridge position across the span (roof.at, default the middle); heights
  // are linear in plan so the overhang simply extends each slope. eave0 and
  // eave1 give the eave on the low (a0/b0) and high side when they differ.
  const at = roof.at ?? (alongA ? (b0 + b1) / 2 : (a0 + a1) / 2);
  const e0 = roof.eave0 ?? eave, e1 = roof.eave1 ?? eave;
  const yAt = (a, b) => {
    if (gable) {
      const [x, lo, hi] = alongA ? [b, b0, b1] : [a, a0, a1];
      return x <= at ? e0 + (top - e0) * (x - lo) / (at - lo) : e1 + (top - e1) * (hi - x) / (hi - at);
    }
    if (roof.type === 'shed') {
      const t = { n: (b1 - b) / (b1 - b0), s: (b - b0) / (b1 - b0), w: (a1 - a) / (a1 - a0), e: (a - a0) / (a1 - a0) }[roof.high];
      return eave + (top - eave) * t;
    }
    return eave;
  };
  const corners = { n: [[a1, b0], [a0, b0]], s: [[a0, b1], [a1, b1]], w: [[a0, b0], [a0, b1]], e: [[a1, b1], [a1, b0]] };
  for (const [k, f] of Object.entries(faces)) {
    const [[pa, pb], [qa, qb]] = corners[k];
    const h0 = yAt(pa, pb), h1 = yAt(qa, qb), base = Math.min(h0, h1);
    const apex = gable && (alongA === (k === 'w' || k === 'e'));
    const apexU = { n: a1 - at, s: at - a0, w: at - b0, e: b1 - at }[k];
    far.quad(f, 0, y0, f.L, base - y0, 0, wall, wallMat);
    holed(near, f, y0, base, holes[k] ?? [], wall, wallMat);
    const cap = apex ? [f.p(0, base), f.p(f.L, base), ...(h1 > base + 0.01 ? [f.p(f.L, h1)] : []), f.p(apexU, top),
      ...(h0 > base + 0.01 ? [f.p(0, h0)] : [])]
      : Math.abs(h0 - h1) > 0.01 ? [f.p(0, base), f.p(f.L, base), f.p(f.L, h1), f.p(0, h0)] : null;
    if (cap) { const gc = o.gableColour ?? wall, gm = o.gableMat ?? wallMat; far.face(cap, gc, gm); near.face(cap, gc, gm); }
    if (trim) {
      near.box(f, -0.06, y0, 0.16, h0 - y0, 0.04, 0.1, trim);
      near.box(f, f.L - 0.1, y0, 0.16, h1 - y0, 0.04, 0.1, trim);
    }
  }
  // Roof planes with overhang.
  const A0 = a0 - ov, A1 = a1 + ov, B0 = b0 - ov, B1 = b1 + ov;
  const rp = (a, b, y) => { const [x, z] = g(a, b); return [x, y, z]; };
  const plane = (pts) => shell.face(pts.map(([a, b]) => rp(a, b, yAt(a, b))), roofColour, roofMat, UP);
  if (gable && alongA) { plane([[A0, B0], [A1, B0], [A1, at], [A0, at]]); plane([[A0, at], [A1, at], [A1, B1], [A0, B1]]); }
  else if (gable) { plane([[A0, B0], [at, B0], [at, B1], [A0, B1]]); plane([[at, B0], [A1, B0], [A1, B1], [at, B1]]); }
  else plane([[A0, B0], [A1, B0], [A1, B1], [A0, B1]]);
  // Fascia and rake trim round the roof edge.
  const edgeColour = o.fascia ?? trim ?? wall;
  const ring = [[A0, B0], [A1, B0], [A1, B1], [A0, B1]];
  const mids = gable ? (alongA ? [[1, [A1, at]], [3, [A0, at]]] : [[0, [at, B0]], [2, [at, B1]]]) : [];
  const edge = [];
  ring.forEach((pt, i) => { edge.push(pt); const m = mids.find(([j]) => j === i); if (m) edge.push(m[1]); });
  edge.forEach((pt, i) => {
    const q = edge[(i + 1) % edge.length], ya = yAt(...pt), yb = yAt(...q);
    const rake = Math.abs(ya - yb) > 0.05 && o.rake;
    near.face([rp(...pt, ya - 0.22), rp(...q, yb - 0.22), rp(...q, yb + 0.02), rp(...pt, ya + 0.02)], rake || edgeColour, 'PLAIN');
  });
  return { shell, far, near, faces, yAt, g };
}

// S&B Hinnen, Brunswick Street (1869 principal). Tan ribbed steel with dark
// bronze trim; two open bays of about 7.5 m, the office end with a window,
// a dark door, the S&B HINNEN lettering and a cedar-post lean-to with a
// brown steel roof that runs a little past the south corner. Bollards at the
// bay jambs, gravel apron.
function hinnenShop() {
  const g = grid([830.1, 2834.0], -0.0053);
  const tan = '#cbb990', bronze = '#4f4236';
  const shop = rectShop(g, [0, 0, 18.83, 27.9], {
    eave: 5.0, wall: tan, roofColour: '#b4b2aa', trim: bronze, fascia: bronze,
    roof: { type: 'gable', along: 'b', top: 5.5 },
    holes: { w: [[1.7, 9.2, 0, 4.08], [9.9, 17.1, 0, 4.05]] },
  });
  const { near, faces: { w } } = shop;
  bayRecess(near, w, 1.7, 7.5, 4.08, 6, '#6b604f', '#8a7c63'); bayRecess(near, w, 9.9, 7.2, 4.05, 6, '#5e5446', '#8a7c63');
  for (const u of [0.85, 9.45, 17.55, 26.7]) near.box(w, u, 0, 0.24, 5.0, 0.04, 0.04, bronze);
  for (const u of [1.3, 9.2, 9.8, 17.2]) near.post(...w.p(u, 0, 0.45).filter((_, i) => i !== 1), 0.16, 0, 1.2, '#1f1f1f', 'METAL');
  windowOn(near, w, 19.15, 1.07, 1.55, 1.4, '#1c1c1c');
  doorOn(near, w, 22.66, 1.0, 2.35, '#2c2724');
  near.quad(w, 22.3, 2.45, 1.75, 0.35, 0.05, '#1e1b19');
  near.label(w, 24.25, 2.05, 2.0, 0.62, 0.03, 'S&B', '#24201d');
  near.label(w, 24.0, 1.6, 2.5, 0.36, 0.03, 'HINNEN', '#24201d');
  near.box(w, 18.05, 4.55, 0.3, 0.22, 0.12, 0.12, '#55524c');
  // Lean-to on cedar posts, 2.6 m deep, from 18.3 m to 0.9 m past the corner.
  const d = 2.6, u0 = 18.3, u1 = 28.8;
  for (const u of [18.9, 22.0, 25.7, 28.6]) near.post(...w.p(u, 0, d - 0.15).filter((_, i) => i !== 1), 0.2, 0, 3.35, '#8b6643', 'WOOD');
  near.face([w.p(u0, 3.7, 0), w.p(u1, 3.7, 0), w.p(u1, 3.3, d + 0.1), w.p(u0, 3.3, d + 0.1)], '#5d4637', 'METALROOF', UP);
  near.face([w.p(u0, 3.12, d + 0.1), w.p(u1, 3.12, d + 0.1), w.p(u1, 3.32, d + 0.1), w.p(u0, 3.32, d + 0.1)], '#4f3d31', 'PLAIN');
  near.face([w.p(u0, 3.3, d - 0.15), w.p(u1, 3.3, d - 0.15), w.p(u1, 3.1, d - 0.15), w.p(u0, 3.1, d - 0.15)], '#8b6643', 'WOOD');
  // White portable garage north of the shop (left in 1869, not in the
  // footprint data): grey roof, dark corner trim, about 5.8 x 4.5 m.
  const shed = rectShop(grid([830.4, 2826.0], -0.0053), [0, 0, 4.5, 5.8], {
    eave: 2.75, wall: '#ecebe6', roofColour: '#9fa19f', trim: '#3c3d3d', fascia: '#e4e4e0', ov: 0.2,
    roof: { type: 'gable', along: 'b', top: 3.2 }, below: -0.5,
  });
  return { floorAt: [830.15, 2848], step: 0.12,
    groups: [shop.shell.data(), shop.far.data(), near.data(), shed.shell.data(), shed.far.data(), shed.near.data()] };
}

// Chain-link fence: galvanised posts every ~3 m with a top rail, a bottom
// tension wire and the barbed-wire arms (the mesh itself reads as nothing at
// game distances). pts are plan points along the run.
function chainLink(grp, pts, h = 1.8, spacing = 3.05) {
  const zinc = '#a9aeab';
  for (let i = 0; i + 1 < pts.length; i++) {
    const f = frame(pts[i], pts[i + 1]), n = Math.max(1, Math.round(f.L / spacing));
    for (let k = 0; k <= n; k++) {
      if (k === 0 && i > 0) continue;
      const [x, , z] = f.p(f.L * k / n, 0, 0);
      grp.post(x, z, 0.07, 0, h, zinc, 'METAL');
      grp.face([f.p(f.L * k / n, h, 0), f.p(f.L * k / n, h + 0.45, -0.32), f.p(f.L * k / n + 0.04, h + 0.45, -0.32), f.p(f.L * k / n + 0.04, h, 0)], zinc, 'METAL');
    }
    grp.box(f, 0, h - 0.05, f.L, 0.05, 0.025, 0.05, zinc, 'METAL', { sides: false });
    grp.quad(f, 0, 0.08, f.L, 0.02, 0, zinc, 'METAL');
    for (const y of [h + 0.15, h + 0.3]) grp.quad(f, 0, y, f.L, 0.015, -0.11 - (y - h) * 0.5, '#8d918f', 'METAL');
  }
}

// Elite Storage office block, Liv 238 (1858 principal, 1860). Tan ribbed
// steel under a low gable, three white roll-up doors between tan jamb
// trims on the south gable, and the white ELITE STORAGE sign with its lamp.
// The yard is gravel behind a galvanised chain-link fence along Liv 238.
function eliteStorage() {
  const g = grid([867.9, 2910.1], -0.0104);
  const tan = '#d5ba8f', jamb = '#b08c5f', white = '#dfe1de';
  const shop = rectShop(g, [0, 0, 9.62, 36.8], {
    eave: 2.9, wall: tan, roofColour: '#c2b291', trim: jamb, fascia: '#c9ab7c',
    roof: { type: 'gable', along: 'b', top: 3.45 },
  });
  const { near, faces: { s } } = shop;
  for (const [u0, u1] of [[0.36, 2.8], [3.08, 5.82], [6.11, 9.17]]) rollUpOn(near, s, u0, u1 - u0, 2.46, white);
  for (const [u0, u1] of [[0.0, 0.36], [2.8, 3.08], [5.82, 6.11], [9.17, 9.62]]) near.box(s, u0, 0, u1 - u0, 2.6, 0.06, 0.06, jamb);
  near.box(s, 0, 2.46, 9.62, 0.14, 0.06, 0.06, jamb);
  near.box(s, 3.12, 2.62, 2.6, 0.84, 0.1, 0.04, '#f3f3ef');
  near.label(s, 3.55, 3.07, 1.2, 0.3, 0.11, 'ELITE', '#3557a0');
  near.label(s, 3.55, 2.72, 1.3, 0.25, 0.11, 'STORAGE', '#a8404f');
  near.label(s, 4.9, 2.72, 0.75, 0.6, 0.11, '(660) 333-7330', '#b03a3a');
  near.quad(s, 3.22, 2.7, 0.24, 0.68, 0.11, '#3557a0');
  near.box(s, 4.32, 3.46, 0.2, 0.14, 0.3, 0.3, '#6c6c68');
  const fence = group({ near: true });
  chainLink(fence, [[846.0, 2953.4], [882.6, 2953.0]]);
  return { floorAt: [873.0, 2928.0], step: 0.05, groups: [shop.shell.data(), shop.far.data(), near.data(), fence.data()] };
}

// The rest of the Elite Storage yard (1860, 1858): rows the footprint data
// lists as houses. Ribbed steel, brown fascia, low gables, white roll-up
// doors between narrow posts on the faces the photos show.
function storageRow(origin, angle, size, { wall, doorFace, doors = 0, doorW = 3.0, doorH = 2.3, post = '#e8e8e4', eave = 2.6, along }) {
  const g = grid(origin, angle);
  const row = rectShop(g, [0, 0, ...size], {
    eave, wall, roofColour: '#b8b6ae', trim: '#5c3b2e', fascia: '#5c3b2e', ov: 0.25,
    roof: { type: 'gable', along, top: eave + 0.35 }, below: -0.8,
  });
  if (doors) {
    const f = row.faces[doorFace], pitch = f.L / doors;
    for (let i = 0; i < doors; i++) {
      const u = i * pitch + (pitch - doorW) / 2;
      rollUpOn(row.near, f, u, doorW, doorH, '#e4e6e3');
      row.near.box(f, i * pitch - 0.12, 0, 0.24, eave, 0.05, 0.05, post);
    }
    row.near.box(f, 0, doorH, f.L, 0.14, 0.05, 0.05, post);
  }
  return row;
}
const rowSite = (floorAt, row) => () => { const r = row(); return { floorAt, step: 0.05, groups: [r.shell.data(), r.far.data(), r.near.data()] }; };
const eliteWest = () => storageRow([857.35, 2910.3], 0, [4.9, 36.6], { wall: '#eeeeea', doorFace: 'e', doors: 10, along: 'b' });
const eliteSouth = () => storageRow([887.5, 2928.1], -0.01887, [37.1, 9.6], { wall: '#e9e4d6', doorFace: 's', doors: 10, along: 'a' });
const eliteFront = () => storageRow([890.93, 2944.04], -0.02826, [33.97, 4.91], { wall: '#d2c6a7', along: 'a', eave: 2.7 });

// Brunswick Street warehouse (1817 principal, 1838). A 60 m galvanised
// corrugated shed, weathered blue-grey with rust streaks, under a pale
// roof whose ridge sits 12.1 m in from the west wall (3DEP ridge line);
// two patched door panels near the south end and translucent roof lights.
function brunswickWarehouse() {
  const g = grid([827.1, 3375.8], 0.02547);
  const shed = rectShop(g, [0, 0, 15.71, 60.22], {
    eave: 3.84, wall: '#9ba6ab', roofColour: '#d6d7d2', fascia: '#c9cbc7', ov: 0.35,
    roof: { type: 'gable', along: 'b', top: 6.44, at: 12.12 },
  });
  const { near, faces: { w }, yAt } = shed;
  near.quad(w, 47.0, 0, 1.15, 2.6, 0.02, '#a0aaae', 'METAL');
  near.quad(w, 49.65, 0, 1.1, 2.6, 0.02, '#a2abae', 'METAL');
  near.quad(w, 0, -0.4, w.L, 0.5, 0.02, '#8b8a80', 'METAL');
  for (const b of [12, 31, 50]) {
    const pts = [[3.6, b], [4.6, b], [4.6, b + 3], [3.6, b + 3]].map(([a, c]) => { const [x, z] = g(a, c); return [x, yAt(a, c) + 0.03, z]; });
    near.face(pts, '#eef0e8', 'PLAIN', UP);
  }
  return { floorAt: [826.3, 3406.0], step: 0, groups: [shed.shell.data(), shed.far.data(), near.data()] };
}

// Shop at Brunswick and McCormick (1818 principal, 1838, 0664, 0667). The south
// part is pale-green ribbed steel whose ridge runs east-west close to its south
// wall (laser scan), so the roof falls away in one long slope to the north: a
// louvre, a boarded white door with a small light and an open bay to the east,
// a window, an open overhead bay and an air conditioner to the south. The north
// part is a taller galvanised wing with its gable to the street and a wide open
// bay with the white door rolled up.
function brunswickGreenShop() {
  const g = grid([785.2, 3401.3], -0.0105), GREEN = '#b8c3a1';
  const wing = rectShop(g, [0, 0, 19.05, 17.2], {
    eave: 3.9, wall: '#b3b8b9', roofColour: '#9a6a4b', fascia: '#aeb3b4', ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 5.2, at: 9.2 },
    holes: { e: [[6.0, 12.8, 0, 3.7]] },
  });
  const green = rectShop(g, [0, 17.25, 19.05, 38.57], {
    eave: 3.9, wall: GREEN, roofColour: '#a2714f', fascia: '#e3e4dd', ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 5.0, at: 30.7, eave0: 2.9, eave1: 3.95 },
    holes: { e: [[15.55, 18.7, 0, 3.1]], s: [[7.7, 11.4, 0, 3.4]] },
  });
  const we = wing.faces.e, ge = green.faces.e, gs = green.faces.s, gw = green.faces.w;
  bayRecess(wing.near, we, 6.0, 6.8, 3.7, 8, '#3b3732', '#6f706c');
  wing.near.quad(we, 6.0, 3.2, 6.8, 0.5, -0.15, '#e7e6df', 'ROLL_UP');
  bayRecess(green.near, ge, 15.55, 3.15, 3.1, 6, '#2f2c28', '#66695a');
  green.near.box(ge, 6.0, 3.15, 1.05, 0.85, 0.05, 0.05, '#8d7a62', 'LOUVER');
  green.near.box(ge, 8.74, 0, 3.22, 2.5, 0.04, 0.04, '#e9e5dc', 'PLAIN', { top: true });
  green.near.quad(ge, 9.7, 1.95, 0.9, 0.45, 0.05, '#4b4a47');
  green.near.box(ge, 7.25, 2.55, 0.55, 0.65, 0.45, 0.03, '#efefe8');
  // South wall: the open bay with its door rolled up under the head, two windows, the rusty stack and the cooler.
  bayRecess(green.near, gs, 7.7, 3.7, 3.4, 5, '#2f2c28', '#66695a');
  green.near.quad(gs, 7.7, 3.05, 3.7, 0.35, -0.12, '#d9d8cf', 'ROLL_UP');
  windowOn(green.near, gs, 2.83, 1.25, 1.0, 0.85, '#8a8577', 0.2);
  windowOn(green.near, gs, 12.9, 1.25, 1.0, 0.95, '#8a8577', 0.2);
  windowOn(green.near, gw, 12.7, 2.6, 1.3, 0.9, '#8a8577', 0.2);
  green.near.box(gs, 7.15, 0, 0.22, 4.7, 0.3, 0.22, '#6b4c3a', 'METAL');
  green.near.box(gs, 17.3, 1.4, 1.1, 0.65, 0.7, 0.7, '#dfe0da', 'METAL', { bottom: true });
  for (const [a, b, h] of [[17.6, 27.5, 5.5], [14.5, 21.5, 4.7], [12, 20.2, 4.6]]) {
    const [x, z] = g(a, b); green.near.post(x, z, 0.12, 3, h, '#5d5650', 'METAL');
  }
  return { floorAt: [804.4, 3420.0], step: 0.05,
    groups: [wing.shell.data(), wing.far.data(), wing.near.data(), green.shell.data(), green.far.data(), green.near.data()] };
}

// McCormick Street block shop (1820 principal, 1819, 665). Painted
// blue-grey CMU with a white coping and white downspouts; the west gable
// has two white sectional doors, a steel door and two block piers standing
// through the roof, with dark vertical steel in the gable. The ridge sits
// north of centre (3DEP and 1820). Concrete apron at the doors.
function mccormickBlockShop() {
  const g = grid([775.5, 3463.9], -0.01128);
  const shop = rectShop(g, [0, 0, 26.6, 22.2], {
    eave: 3.8, wall: '#66707f', wallMat: 'BLOCK', roofColour: '#8e949a', fascia: '#e9e7e0', ov: 0.1,
    roof: { type: 'gable', along: 'a', top: 5.6, at: 6.6 }, gableColour: '#565e69', gableMat: 'METAL', rake: '#4c535c',
  });
  const { near, faces: { w, n }, yAt } = shop;
  const sectional = (u, wd, h) => {
    near.box(w, u - 0.1, 0, wd + 0.2, h + 0.1, 0.03, 0.03, '#e6e6e2');
    near.quad(w, u, 0, wd, h, 0.05, '#f1f1ee', 'SECTIONAL_GARAGE');
  };
  sectional(1.0, 3.7, 3.4); sectional(7.6, 3.7, 3.4);
  doorOn(near, w, 13.3, 1.0, 2.15, '#3d4046');
  near.quad(w, 13.6, 1.45, 0.35, 0.4, 0.05, glass(0.3), 'GLASS');
  for (const [u, wd, top] of [[6.1, 1.0, 6.2], [15.6, 0.95, 5.4]]) {
    near.box(w, u, -0.5, wd, top + 0.5, 0.55, 0.55, '#626b79', 'BLOCK');
    near.box(w, u - 0.04, top, wd + 0.08, 0.08, 0.59, 0.63, '#d9d8d2');
  }
  for (const u of [14.2, 26.4]) near.box(n, u, -0.6, 0.12, 3.75, 0.12, 0.1, '#eeeeea');
  near.box(n, 4.8, 2.9, 0.2, 0.12, 0.12, 0.1, '#9a9a96');
  const [sx, sz] = g(12.1, 1.6);
  near.post(sx, sz, 0.32, yAt(12.1, 1.6) - 0.2, 6.0, '#7c8288', 'METAL');
  near.post(sx, sz, 0.46, 6.0, 6.15, '#9aa0a4', 'METAL');
  return { floorAt: [775.5, 3463.9], step: 0.1, groups: [shop.shell.data(), shop.far.data(), near.data()] };
}

// McCormick Street shop with the west canopy (1824 principal). White
// ribbed steel over a grey wainscot under a low gable; on the north gable a
// large flush overhead door, a steel door under a small hood, a narrow
// window and the company plaque. The west third of the footprint is a
// rust-red steel canopy with a white roof over a concrete slab.
function mccormickCanopyShop() {
  const g = grid([697.7, 3479.7], -0.0205);
  const white = '#e8e9e5', rust = '#7b3b28';
  const shop = rectShop(g, [7.0, -0.15, 24.41, 33.45], {
    eave: 3.9, wall: white, roofColour: '#d4d5d1', trim: '#5c6166', fascia: '#5c6166', ov: 0.25,
    roof: { type: 'gable', along: 'b', top: 5.6 },
  });
  const { near, faces: { n, w } } = shop;
  for (const f of [n, w]) near.quad(f, 0, -0.6, f.L, 1.6, 0.02, '#7b7f83', 'METAL');
  near.box(n, 8.2, 0, 6.2, 4.5, 0.05, 0.05, '#5c6166');
  near.quad(n, 8.3, 0, 6.0, 4.4, 0.06, '#f0f0ec', 'GARAGE');
  for (let i = 0; i < 4; i++) near.quad(n, 9.8 + i * 0.9, 1.9, 0.5, 0.12, 0.07, '#3d3f42');
  doorOn(near, n, 3.35, 0.95, 2.15, '#c9cbc8');
  near.face([n.p(3.0, 2.55, 0.02), n.p(4.75, 2.55, 0.02), n.p(4.75, 2.3, 0.8), n.p(3.0, 2.3, 0.8)], '#6b5446', 'METALROOF', UP);
  windowOn(near, n, 1.55, 0.6, 0.45, 1.9, '#5c6166');
  near.box(n, 5.7, 2.95, 1.0, 0.6, 0.04, 0.03, '#f2f2ee');
  near.label(n, 5.75, 3.05, 0.9, 0.4, 0.05, 'MIDWEST', '#24427a');
  doorOn(near, w, 1.4, 0.95, 2.15, '#c9cbc8');
  near.quad(w, 6.0, 0, 3.0, 3.4, 0.05, '#ecece8', 'METAL');
  // Canopy: posts on the outer line and along the wall, rust beams, white deck.
  const canopy = group({ near: true }), canopyFar = group({ far: true });
  const outer = [0.25, 6.3, 12.3, 18.3, 24.3];
  for (const b of outer) { canopy.post(...g(0.25, b), 0.25, 0, 4.3, rust, 'METAL'); canopy.post(...g(6.8, b), 0.22, 0, 4.3, rust, 'METAL'); }
  const rail = (a0, b0, a1, b1) => {
    const f = frame(g(a0, b0), g(a1, b1));
    canopy.box(f, 0, 4.25, f.L, 0.38, 0.12, 0.24, rust, 'METAL', { bottom: true });
  };
  rail(0.25, 0.1, 0.25, 24.45); rail(0.1, 0.25, 7.0, 0.25); rail(0.1, 24.3, 7.0, 24.3);
  for (const b of outer.slice(1, -1)) rail(0.25, b, 6.9, b);
  canopy.slab(rectOn(g, -0.1, -0.1, 7.0, 24.55), 4.66, '#e2e3df', 'METALROOF', UP);
  canopy.slab(rectOn(g, -0.1, -0.1, 7.0, 24.55), 4.63, '#d8d8d3', 'METALROOF', DOWN);
  canopy.walls(rectOn(g, -0.1, -0.1, 7.0, 24.55), 4.5, 4.7, '#ebeae5', 'PLAIN');
  canopyFar.slab(rectOn(g, -0.1, -0.1, 7.0, 24.55), 4.66, '#e2e3df', 'METALROOF', UP);
  canopyFar.walls(rectOn(g, -0.1, -0.1, 7.0, 24.55), 4.3, 4.7, '#7b3b28', 'PLAIN');
  return { floorAt: [713.5, 3479.4], step: 0.05, groups: [shop.shell.data(), shop.far.data(), near.data(), canopy.data(), canopyFar.data()] };
}

// McCormick Street blue shop (1828 principal, 1831). Bright blue ribbed
// steel with white trim under a white gable running east-west; a porch
// with a white steel roof on cedar posts across the east end of the street
// face, two white overhead doors and a man door to the west. The photo puts
// the east gable a few metres beyond the footprint; the porch is drawn to
// the photo, the walls to the footprint.
function mccormickBlueShop() {
  const g = grid([606.3, 3485.9], -0.0048);
  const shop = rectShop(g, [0, 0, 20.81, 18.45], {
    eave: 3.51, wall: '#35559f', roofColour: '#ebecea', trim: '#f1f1ee', fascia: '#f1f1ee', ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 5.31 },
  });
  const { near, faces: { n } } = shop;
  const overhead = (u, w) => { near.box(n, u - 0.1, 0, w + 0.2, 2.9, 0.03, 0.03, '#f1f1ee'); near.quad(n, u, 0, w, 2.8, 0.05, '#f2f2ef', 'SECTIONAL_GARAGE'); };
  overhead(5.8, 3.6); overhead(16.2, 3.6);
  doorOn(near, n, 14.3, 0.9, 2.1, '#f0f0ec');
  doorOn(near, n, 3.4, 0.95, 2.1, '#f0f0ec');
  windowOn(near, n, 1.2, 0.9, 1.3, 1.2, '#f0f0ec');
  // Porch: 3 m deep, white steel roof falling to the street, cedar posts.
  const u0 = -1.5, u1 = 9.0, d = 3.0;
  for (const u of [u0 + 0.2, 2.4, 5.6, u1 - 0.2]) near.post(...n.p(u, 0, d - 0.15).filter((_, i) => i !== 1), 0.2, 0, 2.7, '#a26e3f', 'WOOD');
  near.face([n.p(u0, 3.1, 0), n.p(u1, 3.1, 0), n.p(u1, 2.75, d + 0.2), n.p(u0, 2.75, d + 0.2)], '#eeeeeb', 'METALROOF', UP);
  near.face([n.p(u0, 2.55, d + 0.2), n.p(u1, 2.55, d + 0.2), n.p(u1, 2.75, d + 0.2), n.p(u0, 2.75, d + 0.2)], '#f1f1ee');
  near.face([n.p(u0, 2.75, d + 0.2), n.p(u0, 3.1, 0), n.p(u0, 2.55, 0), n.p(u0, 2.55, d + 0.2)], '#f1f1ee');
  near.slab([n.p(u0, 0, 0), n.p(u1, 0, 0), n.p(u1, 0, d + 0.2), n.p(u0, 0, d + 0.2)].map(([x, , z]) => [x, z]), 0.08, '#bdb8ad', 'CONCRETE');
  return { floorAt: [616.7, 3495.0], step: 0.05, groups: [shop.shell.data(), shop.far.data(), near.data()] };
}

// McCormick Street tan shop (1831 principal, 1828). Pale tan ribbed steel
// with red-brown trim and red-brown steel in the north gable, a tan roof
// running north-south; a dark window, a light man door and a pair of
// red-brown doors toward the west corner of the gable.
function mccormickTanShop() {
  const g = grid([580.3, 3485.9], -0.0192);
  const brown = '#8c4c3b';
  const shop = rectShop(g, [0, 0, 15.6, 22.9], {
    eave: 4.19, wall: '#d9ccb1', roofColour: '#c4ad88', trim: brown, fascia: brown, ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 6.69 }, gableColour: brown, below: -2.0,
  });
  const { near, faces: { n } } = shop;
  windowOn(near, n, 10.5, 1.0, 0.9, 1.1, '#3e2a24');
  doorOn(near, n, 12.5, 0.9, 2.2, '#e9e2d1');
  doorOn(near, n, 13.6, 0.75, 2.3, brown);
  doorOn(near, n, 14.45, 0.75, 2.3, brown);
  return { floorAt: [596.0, 3497.0], step: 0.05, groups: [shop.shell.data(), shop.far.data(), near.data()] };
}

// CPS Kitchen & Bath, Harvester Road (1850 from the north-east, 5810 from the
// south-east). One long flat-roofed red-brick block with a sage-grey ribbed
// steel band along the street side only; its short ends are brick to a thin
// white coping, with a tall dark dock at the north and a glazed entry in cream
// pilasters at the south. In front, a low brick wing under a tan steel gable
// with the CPS letters, white panels between brick piers, and a small cream
// piece under its own low slope on its north side. Square brick chimney.
function cpsKitchenBath() {
  const g = grid([890.9, 3240.4], 0);
  const brick = '#94483a', sage = '#a9a994', tan = '#b9ab97', cream = '#dcd8ca', dark = '#26282b';
  const main = rectShop(g, [0, 0, 12.8, 43.0], {
    eave: 4.5, wall: brick, wallMat: 'BRICK', roofColour: '#c9c4b8', roofMat: 'MEMBRANE', fascia: '#e4e4df', ov: 0.06,
  });
  const { e: me, n: mn, s: ms } = main.faces;
  main.near.quad(me, 0, 3.35, me.L, 1.13, 0.06, sage, 'METAL'); main.far.quad(me, 0, 3.35, me.L, 1.15, 0.06, sage, 'METAL');
  main.near.box(mn, 7.2, 0, 3.2, 3.6, 0.06, 0.06, '#1c1c1e'); main.near.quad(mn, 7.4, 0, 2.8, 3.45, 0.07, dark);
  // South entry: dark glass to 3.6 m between cream pilasters.
  main.near.box(ms, 4.0, 0, 5.1, 3.75, 0.08, 0.08, cream); main.near.quad(ms, 4.75, 0.05, 3.5, 3.5, 0.09, '#1f2123');
  for (const [u, w, y, h] of [[4.85, 1.05, 2.35, 1.1], [5.98, 1.05, 2.35, 1.1], [7.1, 1.05, 2.35, 1.1], [4.85, 1.05, 0.15, 2.1], [5.98, 1.05, 0.15, 2.1], [7.1, 1.05, 0.15, 2.1]]) main.near.quad(ms, u, y, w, h, 0.1, glass(0.4), 'GLASS');
  const wing = rectShop(g, [12.8, 14.7, 17.9, 28.3], {
    eave: 3.25, wall: brick, wallMat: 'BRICK', roofColour: tan, roofMat: 'METALROOF', fascia: '#d9d8cd', ov: 0.4,
    roof: { type: 'gable', along: 'a', top: 5.1 }, gableColour: cream, gableMat: 'SIDING',
  });
  const we = wing.faces.e, ws = wing.faces.s;
  wing.near.quad(we, 0, 3.0, we.L, 0.32, 0.05, sage, 'METAL');
  wing.near.box(we, 2.2, 0.55, 3.05, 1.95, 0.05, 0.05, '#eef0ee'); wing.near.quad(we, 6.35, 0.05, 1.1, 2.2, 0.04, '#5a4a42'); wing.near.quad(we, 6.47, 0.55, 0.86, 1.6, 0.05, glass(0.45), 'GLASS');
  wing.near.quad(we, 6.35, 2.25, 1.1, 0.72, 0.04, cream);
  wing.near.quad(we, 8.05, 0.45, 4.95, 2.55, 0.04, cream); wing.near.quad(we, 8.15, 0.95, 1.75, 1.2, 0.05, dark); wing.near.quad(we, 8.22, 1.02, 0.78, 1.06, 0.06, glass(0.4), 'GLASS'); wing.near.quad(we, 9.05, 1.02, 0.78, 1.06, 0.06, glass(0.45), 'GLASS');
  wing.near.label(we, 10.35, 2.25, 2.0, 0.42, 0.06, 'KITCHEN', '#262628').label(we, 10.45, 1.8, 1.8, 0.36, 0.06, '& BATH', '#262628').label(we, 10.15, 1.3, 2.5, 0.42, 0.06, 'SHOWROOM', '#262628');
  wing.near.label(we, 5.95, 3.62, 1.7, 0.72, 0.06, 'CPS', '#232325');
  for (const y of [3.78, 3.95, 4.12]) { wing.near.quad(we, 4.95 + (y > 4 ? 0.3 : y > 3.9 ? 0 : 0.2), y, 0.75, 0.035, 0.06, '#232325'); wing.near.quad(we, 7.85, y, 0.75 - (y > 4 ? 0.2 : 0), 0.035, 0.06, '#232325'); }
  windowOn(wing.near, ws, 1.1, 1.0, 1.0, 1.2, '#e8e6de'); wing.near.box(ws, 3.0, 0.92, 1.85, 0.1, 0.08, 0.08, '#d8d4c8'); wing.near.quad(ws, 3.05, 1.02, 1.75, 1.15, 0.04, dark); wing.near.quad(ws, 3.12, 1.09, 1.61, 1.01, 0.05, glass(0.45), 'GLASS');
  wing.near.box(ws, 4.9, 0, 0.12, 3.1, 0.12, 0.1, '#d8cfbf'); wing.near.box(wing.faces.n, 0.55, 0, 0.12, 3.1, 0.12, 0.1, '#d8cfbf');
  // The cream piece north of the wing, its steel roof falling to the lawn.
  const annex = rectShop(g, [12.8, 12.3, 15.9, 14.7], {
    eave: 3.0, wall: cream, wallMat: 'SIDING', roofColour: tan, roofMat: 'METALROOF', fascia: '#d9d8cd', ov: 0.2, roof: { type: 'shed', high: 'w', top: 3.55 },
  });
  const an = annex.faces.n, ae = annex.faces.e;
  annex.near.quad(an, 0, 0, an.L, 0.75, 0.04, sage, 'METAL').quad(ae, 0, 0, ae.L, 0.75, 0.04, sage, 'METAL');
  annex.near.box(an, 0.75, 0.8, 1.35, 2.1, 0.05, 0.05, '#35393f').quad(an, 0.82, 0.87, 1.21, 1.96, 0.06, '#f0f1ef').label(an, 0.98, 1.35, 0.9, 0.34, 0.07, 'CPS', '#2b3340').label(an, 0.92, 1.92, 1.0, 0.18, 0.07, 'KITCHEN & BATH', '#2b3340');
  annex.near.quad(ae, 0.55, 1.2, 0.95, 1.2, 0.04, dark).quad(ae, 0.62, 1.27, 0.81, 1.06, 0.05, glass(0.45), 'GLASS').box(ae, 1.55, 0.1, 0.8, 1.1, 0.75, 0.7, '#dcddd8', 'METAL');
  const extra = group();
  const [cx, cz] = g(7.6, 15.2);
  extra.post(cx, cz, 0.95, 4.0, 10.4, brick, 'BRICK');
  extra.post(cx, cz, 1.05, 10.4, 10.55, '#8e8a82', 'CONCRETE');
  const flag = group({ near: true, at: [915.5, 3262.0] });
  flag.post(915.5, 3262.0, 0.1, -0.2, 8.5, '#d4d6d6', 'METAL');
  const cloth = frame([915.56, 3262.0], [915.7, 3263.8]);
  for (let i = 0; i < 5; i++) flag.quad(cloth, 0, 7.3 + i * 0.22, cloth.L, 0.22, 0, i % 2 ? '#efefe9' : '#b8323a');
  flag.quad(cloth, 0, 7.85, 0.75, 0.55, 0.01, '#2b3a67');
  return { floorAt: [897.0, 3262.0], step: 0.05, groups: [main.shell.data(), main.far.data(), main.near.data(),
    wing.shell.data(), wing.far.data(), wing.near.data(), annex.shell.data(), annex.far.data(), annex.near.data(), extra.data(), flag.data()] };
}

// ---------------------------------------------------------------------------
// Second round: North Locust and the South Jameson/Waples shops. Shared
// small helpers for posts, overhead doors, sign boards and disks.
const fpost = (grp, f, u, d, w, y0, y1, c, m = 'PLAIN') => { const [x, , z] = f.p(u, 0, d); grp.post(x, z, w, y0, y1, c, m); };
const overheadOn = (grp, f, u, w, h, c = '#f2f2ef', jamb = null, m = 'SECTIONAL_GARAGE', jw = 0.12) => {
  if (jamb) grp.box(f, u - jw, 0, w + 2 * jw, h + jw, 0.03, 0.03, jamb, 'PLAIN', { top: false });
  grp.quad(f, u, 0, w, h, 0.05, c, m);
};
/** A sign board standing proud of a wall, with one label per line. */
function boardOn(grp, f, u, y, w, h, bg, lines = [], ink = '#1d1d1d', d = 0.12, edge = null) {
  if (edge) grp.box(f, u - 0.06, y - 0.06, w + 0.12, h + 0.12, d - 0.02, 0.04, edge, 'PLAIN');
  grp.box(f, u, y, w, h, d, 0.08, bg, 'PLAIN');
  const lh = h / Math.max(1, lines.length);
  lines.forEach((t, i) => { if (t) grp.label(f, u + w * 0.06, y + h - lh * (i + 1) + lh * 0.12, w * 0.88, lh * 0.76, d + 0.01, t, ink); });
}
const disk = (grp, f, cu, cy, r, c, d = 0.05, n = 14) =>
  grp.face(Array.from({ length: n }, (_, i) => f.p(cu + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n), d)), c, 'PLAIN', f.n);
const site = (floorAt, ...shops) => ({ floorAt, step: 0.05,
  groups: shops.flatMap((s) => (s instanceof Group ? [s.data()] : [s.shell.data(), s.far.data(), s.near.data()])) });

// Ryan Lane warehouse 702570775 (324 principal, 323). White ribbed steel
// with red-brown corner and rake trim, a centred gable of about 4.5 m rise to
// the north, the service conduit and meter in the middle of the gable.
function ryanWarehouse() {
  const g = grid([590.73, 2986.37], -0.0094);
  const red = '#93362b';
  const shop = rectShop(g, [0, 0, 27.79, 55.14], {
    eave: 5.0, wall: '#eeefef', roofColour: '#e1e3e2', trim: red, fascia: red, rake: red, ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 9.5 }, below: -1.0,
  });
  const { near, faces: { n } } = shop;
  near.box(n, 13.55, 0.4, 0.07, 7.1, 0.06, 0.05, '#c9cbcb');
  near.box(n, 13.4, 1.25, 0.36, 0.5, 0.1, 0.08, '#b4b7b6');
  return site([604.5, 2983.0], shop);
}

// Waples Street tan shop 286015027 (1377 principal, 1374). Tan ribbed steel
// under a white roof, white corner trim; along the lot side a two-pane
// window, a small window with a sign behind it, a downspout feeding a pipe
// along the foot of the wall, and two more windows toward the west corner.
function waplesTanShop() {
  const g = grid([48.2, 2699.74], -0.0103);
  const white = '#f1efe8';
  const shop = rectShop(g, [0, 0, 19.41, 14.42], {
    eave: 4.0, wall: '#cdb98f', roofColour: '#e6e7e3', trim: white, fascia: white, ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 6.5, at: 8.9 }, below: -2.0,
  });
  const { near, faces: { n } } = shop;
  windowOn(near, n, 0.84, 1.0, 1.49, 1.0, white, 0.25);
  windowOn(near, n, 3.4, 1.15, 0.86, 0.85, white, 0.3);
  near.quad(n, 3.62, 1.3, 0.42, 0.5, 0.07, '#5c6f8f');
  windowOn(near, n, 10.66, 1.0, 1.62, 1.0, white, 0.25);
  windowOn(near, n, 17.21, 1.0, 1.54, 0.95, white, 0.25);
  near.box(n, 0.3, 3.35, 0.2, 0.2, 0.18, 0.15, '#3a3a38');
  near.box(n, 10.02, 0.15, 0.12, 3.8, 0.1, 0.1, white);
  near.box(n, 10.02, 0.08, 6.9, 0.12, 0.12, 0.12, white);
  // East gable toward Graves Street (1374, u from the south): two white
  // overhead doors, the man door, a small window and a lamp between doors.
  const { e } = shop.faces;
  overheadOn(near, e, 1.73, 3.11, 2.6, '#f4f3ee', white);
  overheadOn(near, e, 5.93, 3.33, 3.1, '#f4f3ee', white);
  doorOn(near, e, 9.91, 0.92, 2.1, '#efe9dc');
  windowOn(near, e, 11.89, 1.0, 1.36, 0.7, white, 0.3);
  near.box(e, 5.3, 3.25, 0.22, 0.26, 0.18, 0.16, '#3a3a38');
  near.box(e, 11.1, 0.0, 1.1, 1.1, 1.1, 1.0, '#e9e6da', 'PLAIN', { back: true });
  return site([58.0, 2696.5], shop);
}

// Johnston Rental Center and Johnston Auto Body, Waples Street 563552874
// (2082 principal). Dark brown-red brick; the taller north block carries the
// orange STIHL board, the STIHL window, the auto body board, a filled-in
// opening, a door with a transom and a curtained window, with four narrow
// windows and a chimney on the north end. The lower south block has the
// JOHNSTON RENTAL CENTER board over two shop windows, a door under a small
// brown gable hood, an open overhead door and a dark doorway.
function johnstonRental() {
  const g = grid([148.96, 2673.15], -0.0174);
  const brickN = '#6e2f26', brickS = '#7d3529';
  const north = rectShop(g, [0, 0, 13.2, 17.74], {
    eave: 4.9, wall: brickN, wallMat: 'BRICK', roofColour: '#8d8b86', roofMat: 'MEMBRANE', fascia: '#a19d95', ov: 0.05,
  });
  const south = rectShop(g, [0, 17.74, 13.2, 48.04], {
    eave: 4.4, wall: brickS, wallMat: 'BRICK', roofColour: '#8d8b86', roofMat: 'MEMBRANE', fascia: '#a19d95', ov: 0.05,
    holes: { e: [[6.17, 8.75, 0, 2.3], [15.81, 18.77, 0, 3.0]] },
  });
  const ne = north.faces.e, se = south.faces.e, nn = north.faces.n, near = north.near, sn = south.near;
  // South block (u from the south corner).
  bayRecess(sn, se, 6.17, 2.58, 2.3, 4, '#2a2622', '#4b3a31');
  bayRecess(sn, se, 15.81, 2.96, 3.0, 6, '#3a342e', '#5a4b40');
  windowOn(sn, se, 20.78, 0.45, 3.9, 2.0, '#2f2c2a', 0.3);
  windowOn(sn, se, 25.75, 0.45, 4.08, 2.0, '#2f2c2a', 0.3);
  boardOn(sn, se, 20.14, 2.55, 11.9, 0.95, '#f3f1ea', ['JOHNSTON RENTAL CENTER'], '#262423', 0.14);
  sn.box(se, 20.14, 2.55, 1.35, 0.95, 0.15, 0.02, '#d9641f');
  sn.label(se, 20.2, 2.7, 1.2, 0.65, 0.16, 'JRC', '#f6efe4');
  // North block (u = distance from the south corner - 30.3).
  doorOn(near, ne, 1.41, 1.0, 2.15, '#e7e1d3');
  const hood = (u0, u1, y, d) => {
    const m = (u0 + u1) / 2;
    near.face([ne.p(u0, y, 0), ne.p(m, y + 0.55, 0), ne.p(m, y + 0.55, d), ne.p(u0, y, d)], '#7b4b34', 'METALROOF', UP);
    near.face([ne.p(m, y + 0.55, 0), ne.p(u1, y, 0), ne.p(u1, y, d), ne.p(m, y + 0.55, d)], '#7b4b34', 'METALROOF', UP);
    near.face([ne.p(u0, y, d), ne.p(m, y + 0.55, d), ne.p(u1, y, d)], '#e8e2d4', 'PLAIN', ne.n);
  };
  hood(-0.04, 3.48, 2.45, 0.9);
  windowOn(near, ne, 6.44, 0.5, 3.78, 1.85, '#2b2a29', 0.3);
  near.label(ne, 6.9, 1.0, 2.3, 0.6, 0.07, 'STIHL', '#e2541c');
  boardOn(near, ne, 6.89, 2.6, 2.47, 1.15, '#e05a1e', ['STIHL'], '#ffffff', 0.12);
  boardOn(near, ne, 10.46, 2.6, 1.25, 0.9, '#f2f1ec', ['JOHNSTON', 'AUTO BODY', '& USED CARS'], '#222222', 0.1);
  near.quad(ne, 11.71, 0, 1.84, 2.4, 0.03, '#8d4a3a', 'BRICK');
  doorOn(near, ne, 13.55, 0.8, 2.1, '#cbb995');
  near.quad(ne, 13.55, 2.2, 0.8, 0.45, 0.05, glass(0.3), 'GLASS');
  windowOn(near, ne, 14.91, 0.4, 2.0, 2.0, '#efeee8', 0.55);
  // North end (u from the east corner): high steel sash windows, two of
  // them short, and the buff chimney at the west corner.
  for (const [u0, u1, h] of [[1.42, 2.3, 1.65], [3.65, 4.51, 1.65], [6.38, 6.76, 1.0], [7.26, 7.65, 1.0], [9.2, 9.89, 1.6]]) {
    windowOn(near, nn, u0, 1.6, u1 - u0, h, '#e4e2dc', 0.35);
  }
  const chimney = group();
  const [cx, cz] = g(1.0, 0.45);
  chimney.post(cx, cz, 0.9, 4.0, 5.9, '#c9b49a', 'BRICK');
  return site([166.0, 2697.0], north, south, chimney);
}

// White steel shop with blue trim on the Waples lot, 599307525 (1379
// principal, 1375). An east-west main block with a south wing whose gable
// faces the street; the wing's sliding doors stand open on a dark,
// timber-framed bay over a concrete apron.
function waplesBlueTrimShop() {
  const g = grid([49.56, 2646.98], 0.0215);
  const white = '#eef0ee', blue = '#4a6fa0';
  const main = rectShop(g, [0, 0, 15.38, 11.4], {
    eave: 3.3, wall: white, roofColour: '#dfe3e6', trim: blue, fascia: blue, ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 4.73 }, below: -2.5,
  });
  const wing = rectShop(g, [0.02, 5.7, 10.06, 14.85], {
    eave: 3.3, wall: white, roofColour: '#dfe3e6', trim: blue, fascia: blue, ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 4.73, at: 5.12 }, below: -2.5,
    holes: { s: [[2.79, 7.35, 0, 3.05]] },
  });
  const { near, faces: { s } } = wing;
  bayRecess(near, s, 2.79, 4.56, 3.05, 3.3, '#4d3b2d', '#6b5442');
  for (const [u0, u1] of [[0.25, 2.7], [7.35, 9.8]]) {
    near.box(s, u0, 0.05, u1 - u0, 3.0, 0.09, 0.06, white, 'METAL');
    near.box(s, u0 - 0.05, 3.0, u1 - u0 + 0.1, 0.12, 0.12, 0.12, blue);
  }
  near.box(s, 2.7, 3.05, 4.65, 0.18, 0.08, 0.08, blue);
  near.slab([s.p(2.4, 0, 0), s.p(7.7, 0, 0), s.p(7.7, 0, 2.4), s.p(2.4, 0, 2.4)].map(([x, , z]) => [x, z]), 0.06, '#c8c4ba', 'CONCRETE');
  return site([55.0, 2665.0], main, wing);
}

// Anderson Monuments, Waples Street 880051900 (1375 principal for the south
// gable, 1373 for the east front). White steel with blue corner trim; the
// long showroom has shop windows and glass doors over a red ledgestone
// wainscot, the taller north end an open bay and the family-owned board; the
// south gable carries the ANDERSON MONUMENTS board. Headstones stand on the
// lawn and the red-lettered pole sign is at the south-east corner.
function andersonMonuments() {
  const g = grid([73.34, 2631.55], -0.0245);
  const white = '#eceeee', blue = '#3d5f9e', stone = '#8e5b4b';
  const north = rectShop(g, [0, 0, 10.6, 11.78], {
    eave: 4.0, wall: white, roofColour: '#e8eaea', trim: blue, fascia: '#f4f4f2', ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 5.9 }, below: -1.5, holes: { e: [[5.86, 11.2, 0, 3.2]] },
  });
  const south = rectShop(g, [0, 11.78, 10.6, 29.7], {
    eave: 3.0, wall: white, roofColour: '#e8eaea', trim: blue, fascia: '#f4f4f2', ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 4.9 }, below: -1.5,
  });
  const se = south.faces.e, ss = south.faces.s, ne = north.faces.e, sn = south.near, nn = north.near;
  for (const [u0, u1] of [[2.4, 7.4], [9.75, 17.85]]) sn.box(se, u0, 0, u1 - u0, 0.85, 0.08, 0.08, stone, 'STONE');
  windowOn(sn, se, 2.51, 0.9, 4.81, 1.35, '#2f3132', 0.22);
  windowOn(sn, se, 10.09, 0.9, 4.93, 1.35, '#2f3132', 0.22);
  sn.box(se, 7.43, 0, 2.3, 2.35, 0.06, 0.06, '#2f3132', 'PLAIN', { top: false });
  sn.quad(se, 7.53, 0.05, 1.0, 2.2, 0.07, glass(0.25), 'GLASS');
  sn.quad(se, 8.63, 0.05, 1.0, 2.2, 0.07, glass(0.25), 'GLASS');
  bayRecess(nn, ne, 5.86, 5.34, 3.2, 6, '#3a3631', '#5d554c');
  boardOn(nn, ne, 1.94, 2.35, 1.97, 0.95, '#f6f6f3', ['FAMILY OWNED', 'Anderson', 'Monuments'], '#2a2a2a', 0.08, '#2b2b2b');
  boardOn(sn, ss, 6.92, 1.6, 1.89, 1.05, '#f7f7f4', ['ANDERSON', 'MONUMENTS', 'FAMILY OWNED & OPERATED', '646-5110'], '#2a2a2a', 0.08, '#383838');
  sn.box(ss, 5.5, 2.85, 0.22, 0.28, 0.2, 0.18, '#4a4a48');
  sn.box(ss, 4.85, 0.9, 0.4, 0.55, 0.15, 0.13, '#9a9c9b');
  sn.box(ss, 5.75, 1.05, 0.3, 0.4, 0.15, 0.13, '#9a9c9b');
  // Headstones on the lawn east of the showroom: two staggered rows.
  const stones = group({ near: true });
  const tints = ['#8d8d8c', '#2c2c2e', '#8a4a42', '#a5a6a4', '#3f3f42'];
  for (let i = 0; i < 12; i++) {
    const u = 0.9 + i * 1.45, d = i % 2 ? 4.4 : 6.6, h = 0.6 + (i % 3) * 0.12;
    stones.box(se, u, 0, 0.95, h, d, 0.25, tints[i % tints.length], 'STONE', { back: true });
  }
  // Pole sign: red lettering on white, both faces, on a brown post.
  const post = '#6b4a36';
  stones.post(84.45, 2662.6, 0.28, 0, 3.35, post, 'WOOD');
  const front = frame([84.45, 2664.3], [84.45, 2660.9]), back = frame([84.45, 2660.9], [84.45, 2664.3]);
  stones.box(front, 0, 3.3, 3.4, 1.4, 0.13, 0.26, '#f4f2ee', 'PLAIN', { back: true, bottom: true });
  for (const f of [front, back]) {
    stones.label(f, 0.3, 4.05, 2.8, 0.52, 0.14, 'Anderson', '#b0302c');
    stones.label(f, 0.3, 3.45, 2.8, 0.52, 0.14, 'Monuments', '#b0302c');
  }
  return site([86.5, 2646.0], north, south, stones);
}

// Green-trimmed steel shop east of Anderson, 708492164 (1373 principal, 2084).
// White ribbed panels with a full-height green band near the west corner, a
// grey-green hexagon emblem under the apex and a tall white flue pipe; green
// rakes and corner trim.
function waplesGreenTrimShop() {
  const g = grid([107.10, 2625.62], -0.047);
  const green = '#6f9a7d';
  const shop = rectShop(g, [0, 0, 12.19, 24.4], {
    eave: 3.0, wall: '#eceeec', roofColour: '#dfe3df', trim: green, fascia: green, rake: green, ov: 0.25,
    roof: { type: 'gable', along: 'b', top: 4.4, at: 5.86 }, below: -1.5,
  });
  const { near, far, faces: { s, e } } = shop;
  // East side (2084): a porch roof with the shop's board, five overhead doors, the fourth taller under its own roof step.
  for (const [u, w, h] of [[5.2, 2.85, 2.3], [8.75, 2.75, 2.3], [12.05, 2.55, 2.3], [15.6, 2.3, 2.95], [20.0, 2.4, 2.3]]) { overheadOn(near, e, u, w, h, '#f4f4f1', '#cfd3cf'); far.quad(e, u, 0, w, h, 0.03, '#dfe1de'); for (let i = 0; i < 3; i++) near.quad(e, u + w * (0.18 + i * 0.27), 1.45, 0.3, 0.12, 0.09, '#3a4144'); }
  near.box(e, 0.2, 2.35, 5.0, 0.12, 1.9, 1.9, '#c9ccc8', 'METALROOF', { bottom: true }); for (const u of [0.35, 5.0]) near.box(e, u, -0.4, 0.09, 2.8, 1.82, 0.09, '#b9bdb9', 'METAL');
  near.box(e, 1.0, 2.5, 3.4, 0.62, 1.75, 0.06, '#f1efe8', 'PLAIN', { back: true }); near.label(e, 1.1, 2.83, 3.2, 0.24, 1.765, 'JOHNSTON AUTO BODY', '#b5423a').label(e, 1.5, 2.6, 2.4, 0.2, 1.765, '& USED CARS', '#b5423a');
  doorOn(near, e, 1.6, 0.95, 2.05, '#dfe2df'); windowOn(near, s, 10.4, 0.8, 1.05, 0.95, '#dfe2df', 0.2);
  near.quad(s, 1.07, -0.3, 0.95, 3.3, 0.03, green, 'METAL');
  disk(near, s, 5.93, 3.55, 0.3, '#9fb2a6', 0.04, 6);
  near.box(s, 6.75, 0.3, 0.16, 4.9, 0.25, 0.16, '#f0f1ee');
  return site([114.0, 2652.0], shop);
}

// Brick office on Leeper Street, 465785066 (1365 principal). Red brick under
// a grey shingle roof; narrow windows and glass doors along the parking lot.
// The ground falls to the north, where the gable is grey siding over a
// walk-out garage door, with a railed deck under a dark steel awning.
function leeperBrickOffice() {
  const g = grid([119.31, 2576.4], -0.0057);
  const grey = '#7c7d79', white = '#f0efe9';
  const shop = rectShop(g, [0, 0, 15.91, 29.7], {
    eave: 3.6, wall: '#70392d', wallMat: 'BRICK', roofColour: '#b3b4b3', roofMat: 'SHINGLE', fascia: white, ov: 0.35,
    roof: { type: 'gable', along: 'b', top: 6.3 }, gableColour: grey, gableMat: 'SIDING', below: -3.6,
  });
  const { near, far, faces: { e, n, w, s } } = shop;
  near.quad(n, -0.02, -3.6, n.L + 0.04, 7.2, 0.02, grey, 'SIDING');
  // West and south walls (1369, 2084): charcoal ribbed steel over a concrete base, narrow white sashes with vents under them.
  const coal = '#514844';
  for (const f of [w, s]) { near.quad(f, 0, -0.35, f.L, 3.95, 0.025, coal, 'METAL').quad(f, 0, -3.6, f.L, 3.25, 0.03, '#aaa59b', 'CONCRETE'); far.quad(f, 0, -0.35, f.L, 3.95, 0.025, coal, 'METAL'); }
  for (const u of [6.9, 10.3, 13.4, 16.7, 20.4, 24.2]) windowOn(near, w, u, 0.85, 0.85, 1.95, white, 0.2);
  for (const u of [5.6, 7.9, 9.4, 11.9, 13.8, 15.4, 18.2, 21.8]) near.box(w, u, 0.1, 1.05, 0.62, 0.05, 0.05, '#dfe0dc', 'LOUVER');
  for (const [u, y] of [[1.9, -1.4], [4.0, -0.75], [5.9, -0.75]]) near.box(w, u, y, 0.95, 0.95, 0.95, 0.8, '#9b9a90', 'METAL');
  near.face([s.p(-0.2, 3.55, 0.05), s.p(s.L + 0.2, 3.55, 0.05), s.p(s.L / 2, 6.25, 0.05)], '#eceeed', 'SIDING', s.n);
  for (const u of [3.2, 9.6]) doorOn(near, s, u, 1.0, 2.1, '#efefec'); windowOn(near, s, 6.7, 0.95, 0.75, 1.35, white, 0.2);
  near.slab([s.p(-0.4, 0, 0), s.p(11.6, 0, 0), s.p(11.6, 0, 1.6), s.p(-0.4, 0, 1.6)].map(([x, , z]) => [x, z]), -0.05, '#6a4a36', 'WOOD').quad(s, -0.4, 0.05, 12, 0.85, 1.6, '#6a4234', 'LATTICE').box(s, -0.4, 0.88, 12, 0.08, 1.64, 0.08, '#6a4234', 'WOOD').quad(s, -0.4, -1.2, 12, 1.2, 1.55, '#54433a', 'WOOD');
  for (const u of [1.75, 6.05, 9.7, 14.05, 19.0, 23.05, 27.9]) windowOn(near, e, u, 0.9, 0.5, 1.3, '#efeee8', 0.25);
  windowOn(near, e, 16.1, 1.4, 0.6, 0.6, '#efeee8', 0.25);
  for (const [u, w] of [[20.42, 0.82], [25.98, 0.65]]) {
    near.box(e, u, 0, w, 2.2, 0.05, 0.05, white, 'PLAIN', { top: false });
    near.quad(e, u + 0.08, 0.08, w - 0.16, 2.04, 0.06, glass(0.3), 'GLASS');
  }
  for (const u of [0.25, 29.45]) near.box(e, u, -0.2, 0.1, 3.7, 0.12, 0.1, white);
  // North deck at the main floor, awning, garage door below (u from the east).
  near.box(n, 0.86, -3.5, 1.99, 2.25, 0.04, 0.04, '#dcdcd6', 'PLAIN', { top: false });
  near.quad(n, 0.98, -3.5, 1.75, 2.1, 0.06, '#efefea', 'SECTIONAL_GARAGE');
  near.slab([n.p(0.17, 0, 0), n.p(11.96, 0, 0), n.p(11.96, 0, 3.0), n.p(0.17, 0, 3.0)].map(([x, , z]) => [x, z]), -0.05, '#7a5a44', 'WOOD');
  for (const u of [0.3, 4.2, 8.1, 11.85]) fpost(near, n, u, 2.9, 0.16, -3.6, 1.0, '#6a4a36', 'WOOD');
  near.box(n, 0.17, 0.85, 11.79, 0.1, 3.0, 0.08, '#6a4a36', 'WOOD');
  near.quad(n, 0.17, 0.05, 11.79, 0.8, 2.94, '#7d5c46', 'LATTICE');
  near.face([n.p(0.17, 3.2, 0), n.p(11.96, 3.2, 0), n.p(11.96, 2.55, 3.1), n.p(0.17, 2.55, 3.1)], '#4f5357', 'METALROOF', UP);
  near.face([n.p(0.17, 3.17, 0), n.p(11.96, 3.17, 0), n.p(11.96, 2.52, 3.1), n.p(0.17, 2.52, 3.1)], '#3f4246', 'METAL', DOWN);
  near.box(n, 0.17, 2.3, 11.79, 0.25, 3.15, 0.08, '#3f4246');
  return site([138.0, 2591.0], shop);
}

// Cuts & Bolts Fabrics, Leeper Street at US 65, 751337852 (1367 principal).
// Mauve-grey lap siding over a painted blue-grey block base, grey shingle
// gable roof, white trim and a white false front on the US 65 end; a
// billboard stands over the back of the roof on braced posts.
function cutsAndBolts() {
  const g = grid([153.19, 2541.13], -0.0157);
  const siding = '#7b7584', white = '#f0f0ec';
  const shop = rectShop(g, [0, 0, 12.44, 10.84], {
    eave: 4.5, wall: siding, wallMat: 'SIDING', roofColour: '#a6a7a3', roofMat: 'SHINGLE', trim: white, fascia: white, ov: 0.35,
    roof: { type: 'gable', along: 'a', top: 6.9 }, below: -2.0,
  });
  const { near, faces: { s, w, e } } = shop;
  for (const f of [s, w]) near.quad(f, 0, -2.0, f.L, 3.5, 0.03, '#8995a6', 'BLOCK');
  windowOn(near, s, 10.3, 2.4, 1.6, 1.15, white, 0.3);
  windowOn(near, s, 4.34, 0.75, 1.04, 0.8, white, 0.15);
  for (const u of [0.45, 5.85]) near.box(s, u, -1.9, 0.12, 6.3, 0.12, 0.1, '#8c8f93');
  // False front on the east end, pointed in the middle.
  const ff = group(), posts = group({ near: true }), m = e.L / 2;
  const outline = (d) => [e.p(-0.2, 4.2, d), e.p(e.L + 0.2, 4.2, d), e.p(e.L + 0.2, 6.0, d), e.p(m, 7.3, d), e.p(-0.2, 6.0, d)];
  ff.face(outline(0.32), white, 'PLAIN', e.n);
  ff.face(outline(0.02), white, 'PLAIN', neg(e.n));
  const o = outline(0.32), i2 = outline(0.02), c = e.p(m, 5.9, 0.17);
  for (let k = 1; k < 5; k++) {
    const q = (k + 1) % 5, mid = [0, 1, 2].map((j) => (o[k][j] + o[q][j]) / 2 - c[j]);
    ff.face([o[k], o[q], i2[q], i2[k]], white, 'PLAIN', mid);
  }
  // Billboard on the ridge: weathered grey-brown steel back with its grid to
  // the street, rust braces down the south slope, the printed face north.
  const bb = frame([166.1, 2543.4], [158.5, 2543.4]);
  ff.box(bb, 0, 7.9, 7.6, 3.5, 0, 0.35, '#a49684', 'METAL', { back: true, bottom: true });
  ff.quad(bb, 0.1, 8.0, 7.4, 3.3, 0.01, '#34465f');
  for (const y of [8.75, 9.65, 10.55]) {
    posts.face([[158.6, y, 2543.79], [166.0, y, 2543.79], [166.0, y + 0.1, 2543.79], [158.6, y + 0.1, 2543.79]], '#6f655a', 'METAL', [0, 0, 1]);
  }
  for (const u of [1.3, 3.8, 6.3]) fpost(posts, bb, u, -0.6, 0.25, 4.6, 7.95, '#6d655d', 'METAL');
  for (const u of [0.9, 2.9, 4.7, 6.7]) {
    const [x] = bb.p(u, 0), w = 0.05;
    posts.face([[x - w, 8.3, 2543.8], [x + w, 8.3, 2543.8], [x + w, 5.75, 2549.1], [x - w, 5.75, 2549.1]], '#8a4f35', 'METAL', [0, 5.3, 2.55]);
  }
  // Concrete ramp with a pipe rail along the US 65 end, from the south-east
  // corner toward the street.
  const P = (a, y, b) => { const [x, z] = g(a, b); return [x, y, z]; };
  const conc = '#b9b4aa', rail = '#8e9396';
  posts.face([P(12.5, 0, 8.5), P(12.5, 1.0, 8.5), P(12.5, 0, 15.5)], conc, 'CONCRETE', [-1, 0, 0]);
  posts.face([P(14.0, 0, 8.5), P(14.0, 1.0, 8.5), P(14.0, 0, 15.5)], conc, 'CONCRETE', [1, 0, 0]);
  posts.face([P(12.5, 1.0, 8.5), P(14.0, 1.0, 8.5), P(14.0, 0, 15.5), P(12.5, 0, 15.5)], conc, 'CONCRETE', UP);
  for (const [b, y] of [[9.5, 0.86], [12.4, 0.44], [15.0, 0.07]]) { const [x, z] = g(12.6, b); posts.post(x, z, 0.06, y, y + 0.95, rail, 'METAL'); }
  for (const dy of [0.5, 0.95]) {
    posts.face([P(12.6, 1.0 + dy - 0.03, 8.5), P(12.6, 1.0 + dy + 0.03, 8.5), P(12.6, dy + 0.03, 15.5), P(12.6, dy - 0.03, 15.5)], rail, 'METAL', [-1, 0, 0]);
  }
  return site([159.0, 2555.0], shop, ff, posts);
}

// Benskin Motors & Advertising, 1st Street at Washington, 780767946 (1299
// principal, 1297). The low office wing has the red SIGNS diamond, a window
// and a glass door on its east gable and the OFFICE and BENSKIN panels on
// its north side, with the BENSKIN MOTORS board on posts over its roof. The
// taller white shop behind has a pair of overhead doors on 1st Street, an
// overhead door and a lean-to with a side door at the west end.
function benskinMotors() {
  const g = grid([102.08, 2354.09], -0.0055);
  const white = '#eeeeec', dark = '#565b5e';
  const main = rectShop(g, [0, 0, 14.54, 17.07], {
    eave: 4.6, wall: white, roofColour: '#c9ccca', trim: '#dcdedd', fascia: '#e2e4e3', ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 7.4, at: 6.6 }, below: -3.5,
  });
  const wing = rectShop(g, [14.56, 3.27, 28.46, 10.6], {
    eave: 3.4, wall: white, roofColour: '#c9ccca', trim: dark, fascia: '#e2e4e3', ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 4.3 }, below: -3.5,
  });
  const lean = rectShop(g, [-2.86, 2.58, 0, 6.3], {
    eave: 2.3, wall: white, roofColour: '#c9ccca', trim: dark, fascia: dark, ov: 0.2,
    roof: { type: 'shed', high: 'e', top: 2.8 }, below: -1.0,
  });
  const mn = main.faces.n, mw = main.faces.w, we = wing.faces.e, wn = wing.faces.n;
  overheadOn(main.near, mn, 6.42, 2.55, 3.4, '#f1f1ee', '#d9dbda');
  overheadOn(main.near, mn, 9.08, 2.77, 3.4, '#f1f1ee', '#d9dbda');
  main.near.box(mn, 9.15, 3.75, 0.25, 0.3, 0.2, 0.18, '#2f3133');
  overheadOn(main.near, mw, 12.9, 3.6, 3.3, '#efefec', '#d9dbda');
  main.near.box(mw, 11.9, 2.55, 0.72, 0.45, 0.55, 0.5, '#d8d9d6', 'PLAIN', { bottom: true });
  main.near.box(mw, 11.85, 2.48, 0.82, 0.07, 0.6, 0.6, '#8a8c8c');
  doorOn(lean.near, lean.faces.n, 1.78, 0.9, 2.05, '#f1f1ee');
  // Wing east gable: SIGNS diamond, window and door (u from the south).
  const dm = (r, c, d) => wing.near.face([we.p(3.72, 3.3 - r, d), we.p(3.72 + r, 3.3, d), we.p(3.72, 3.3 + r, d), we.p(3.72 - r, 3.3, d)], c, 'PLAIN', we.n);
  dm(0.72, '#b8312c', 0.05); dm(0.62, '#f6f3ec', 0.06);
  wing.near.label(we, 3.22, 3.1, 1.0, 0.42, 0.07, 'Signs', '#b8312c');
  windowOn(wing.near, we, 3.08, 1.3, 1.5, 1.05, '#f4f4f1', 0.25);
  doorOn(wing.near, we, 5.24, 0.9, 2.2, '#f4f4f1');
  wing.near.quad(we, 5.39, 1.1, 0.6, 0.95, 0.06, glass(0.3), 'GLASS');
  boardOn(wing.near, wn, 0.24, 2.05, 0.76, 0.32, '#f6f4ef', ['OFFICE'], '#b8312c', 0.04);
  boardOn(wing.near, wn, 6.11, 1.55, 1.04, 1.15, '#f6f4ef', ['BENSKIN', 'MOTORS', '& ADV.'], '#222222', 0.04);
  wing.near.box(wn, 6.15, 2.9, 0.25, 0.3, 0.2, 0.18, '#2f3133');
  // Roof board on two posts, facing Washington Street.
  const sign = group({ near: true }), bf = frame([128.4, 2361.95], [126.2, 2360.05]);
  for (const u of [0.5, 2.4]) fpost(sign, bf, u, -0.12, 0.14, 3.4, 4.4, '#3a3a3a', 'METAL');
  sign.box(bf, 0, 4.35, 2.9, 1.5, 0.06, 0.2, '#1e1e1e', 'PLAIN', { back: true, bottom: true });
  sign.quad(bf, 0.1, 4.45, 2.7, 1.3, 0.07, '#f3f0e6');
  sign.label(bf, 0.25, 5.3, 2.4, 0.42, 0.08, 'BENSKIN', '#1e1e1e');
  sign.label(bf, 0.35, 4.9, 2.2, 0.38, 0.08, 'MOTORS', '#1e1e1e');
  sign.label(bf, 0.35, 4.55, 2.2, 0.28, 0.08, '& ADVERTISING', '#1e1e1e');
  return site([120.0, 2351.0], main, wing, lean, sign);
}

// Joe Neptune, Missouri Farm Bureau Insurance, 1st Street, 8909734 (1357
// principal). A tan-sided office under a dark shingle gable facing 1st
// Street, the west slope carried down over a white-railed porch along the
// west side; two windows in the street gable.
function farmBureauOffice() {
  const g = grid([185.84, 2309.02], -0.0307);
  const tan = '#c9bfa4', white = '#f3f2ee';
  const shop = rectShop(g, [0, 0, 11.41, 14.58], {
    eave: 3.4, wall: tan, wallMat: 'SIDING', roofColour: '#5c5853', roofMat: 'SHINGLE', fascia: white, trim: white, ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 6.7, at: 6.0, eave0: 2.75, eave1: 3.4 }, below: -1.0,
    holes: { w: [[0, 14.58, 0.45, 2.55]], s: [[0, 2.45, 0.45, 2.55]], n: [[8.96, 11.41, 0.45, 2.55]] },
  });
  const { near, faces: { s } } = shop;
  const porch = group({ near: true }), inner = frame(g(2.45, 0), g(2.45, 14.58));
  porch.quad(inner, 0, 0.45, inner.L, 2.1, 0, tan, 'SIDING');
  porch.slab(rectOn(g, 0, 0, 2.45, 14.58), 2.55, '#ecebe6', 'PLAIN', DOWN);
  porch.slab(rectOn(g, 0, 0, 2.45, 14.58), 0.45, '#b9b6ae', 'CONCRETE');
  for (const b of [0.2, 4.9, 9.7, 14.4]) { const [x, z] = g(0.15, b); porch.post(x, z, 0.16, 0.45, 2.55, white); }
  const [cx, cz] = g(2.3, 14.4); porch.post(cx, cz, 0.16, 0.45, 2.55, white);
  const wf = frame(g(0.1, 0), g(0.1, 14.58)), sf = frame(g(0, 14.48), g(2.45, 14.48));
  for (const f of [wf, sf]) for (const y of [0.55, 1.35]) porch.box(f, 0, y, f.L, 0.08, 0.05, 0.08, white);
  windowOn(near, s, 3.85, 1.0, 0.86, 1.4, white, 0.25);
  windowOn(near, s, 8.54, 1.0, 0.84, 1.4, white, 0.25);
  for (const f of [s, shop.faces.e, shop.faces.n]) near.quad(f, -0.02, -1.0, f.L + 0.04, 1.45, 0.025, '#aaa79f', 'CONCRETE');
  return site([191.5, 2326.0], shop, porch);
}

// Beemer Rentals, Hickory Street, 19943536 (1279 principal). White steel
// with brown corner and base trim; the BEEMER RENTALS board on the street
// side.
function beemerRentals() {
  const g = grid([-155.94, 2296.18], -0.018);
  const brown = '#8a4b3a';
  const shop = rectShop(g, [0, 0, 15.51, 7.78], {
    eave: 3.2, wall: '#f0f0ee', roofColour: '#9fa3a3', trim: brown, fascia: brown, rake: brown, ov: 0.25,
    roof: { type: 'gable', along: 'a', top: 4.4 }, below: -1.0,
  });
  const { near, faces: { n } } = shop;
  for (const f of Object.values(shop.faces)) near.box(f, -0.05, -0.2, f.L + 0.1, 0.25, 0.05, 0.05, brown);
  near.box(n, 0.5, 0.95, 3.2, 1.5, 0.06, 0.05, '#b4302c');
  near.box(n, 0.58, 1.03, 3.04, 1.34, 0.08, 0.02, '#232323');
  near.label(n, 0.7, 1.15, 0.9, 1.1, 0.1, 'BR', '#f2f2f2');
  near.label(n, 1.75, 1.75, 1.75, 0.45, 0.1, 'BEEMER', '#f2f2f2');
  near.label(n, 1.75, 1.3, 1.75, 0.42, 0.1, 'RENTALS', '#f2f2f2');
  near.label(n, 1.75, 1.08, 1.75, 0.2, 0.1, '660-707-2722', '#f2f2f2');
  return site([-148.0, 2294.0], shop);
}

// Red-and-white steel shop on Hickory Street, 682162580 (1231 principal,
// July 2023). White panels with red corner bands and red trim; a large white
// overhead door and a man door with the address plate in the east gable.
function hickoryRedShop() {
  const g = grid([-180.15, 2413.12], -0.0123);
  const red = '#8e2a26';
  const shop = rectShop(g, [0, 0, 27.57, 10.6], {
    eave: 4.5, wall: '#f1f0ec', roofColour: '#d8d9d6', trim: red, fascia: red, rake: red, ov: 0.3,
    roof: { type: 'gable', along: 'a', top: 5.9 }, below: -1.0,
  });
  const { near, faces: { e } } = shop;
  for (const [u0, u1] of [[1.11, 2.18], [9.52, 10.6]]) near.quad(e, u0, -1.0, u1 - u0, 5.5, 0.03, red, 'METAL');
  overheadOn(near, e, 3.62, 4.36, 3.6, '#f4f4f1', red);
  doorOn(near, e, 8.06, 1.0, 2.05, '#f4f4f1');
  near.box(e, 8.0, 2.05, 1.12, 0.06, 0.06, 0.06, red);
  boardOn(near, e, 8.12, 2.3, 0.85, 0.16, '#f6f6f2', ['HICKORY ST'], '#222222', 0.04);
  near.box(e, 5.9, 3.95, 0.22, 0.26, 0.18, 0.16, '#3d3d3b');
  return site([-150.0, 2418.0], shop);
}

// Livingston County Road & Bridge, Gilbert Street, 369819679 (1520
// principal). Mint ribbed steel with white door jambs, three white overhead
// doors on the yard side, the office door and window between them and the
// county board; white roof.
function roadAndBridge() {
  const g = grid([-354.54, 3535.49], -0.0065);
  const mint = '#a8cbb6', white = '#f2f3f1';
  const shop = rectShop(g, [0, 0, 13.79, 19.09], {
    eave: 4.0, wall: mint, roofColour: '#eef0ee', trim: white, fascia: white, ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 6.26 }, below: -1.0,
  });
  const { near, faces: { e } } = shop;
  for (const [u0, u1] of [[0.35, 3.68], [4.16, 9.46], [13.6, 18.76]]) overheadOn(near, e, u0, u1 - u0, 3.3, '#f4f5f3', white, 'SECTIONAL_GARAGE', 0.3);
  near.box(e, 0.05, 3.55, 9.7, 0.2, 0.06, 0.06, white);
  for (const u of [3.95, 9.6]) fpost(near, e, u, 0.35, 0.22, 0, 0.95, '#8b3a2e');
  windowOn(near, e, 10.06, 1.3, 1.34, 0.9, white, 0.25);
  doorOn(near, e, 12.25, 0.95, 2.1, white);
  near.quad(e, 12.4, 1.2, 0.65, 0.75, 0.06, glass(0.3), 'GLASS');
  boardOn(near, e, 11.15, 2.35, 1.7, 0.85, '#f7f7f4', ['LIVINGSTON', 'COUNTY', 'ROAD & BRIDGE'], '#20262b', 0.05);
  const flue = group(); const [fx, fz] = g(7.4, 9.2);
  flue.post(fx, fz, 0.18, 5.8, 7.1, '#55585a', 'METAL');
  return site([-336.0, 3545.0], shop, flue);
}

// Cream block office on Gilbert Street, 326133945 (1526 principal, 1524).
// Painted block under a brown shingle roof with red-brown trim; three
// windows under green-grey awnings on the west side, a window, a door and a
// louvre in the south gable.
function gilbertBlockOffice() {
  const g = grid([-304.24, 3700.37], 0.0365);
  const trim = '#6e4636';
  const shop = rectShop(g, [0, 0, 8.49, 11.14], {
    eave: 2.6, wall: '#e3dcc4', wallMat: 'BLOCK', roofColour: '#5e554c', roofMat: 'SHINGLE', fascia: trim, rake: trim, ov: 0.4,
    roof: { type: 'gable', along: 'b', top: 4.0 }, below: -1.0,
  });
  const { near, faces: { w, s } } = shop;
  for (const [u0, u1] of [[0.95, 2.45], [4.35, 5.85], [7.7, 9.1]]) {
    windowOn(near, w, u0, 0.9, u1 - u0, 1.0, '#e9e6dc', 0.2);
    near.face([w.p(u0 - 0.1, 2.15, 0), w.p(u1 + 0.1, 2.15, 0), w.p(u1 + 0.1, 1.85, 0.65), w.p(u0 - 0.1, 1.85, 0.65)], '#7d8a86', 'METAL', UP);
    near.face([w.p(u0 - 0.1, 1.85, 0.65), w.p(u1 + 0.1, 1.85, 0.65), w.p(u1 + 0.1, 1.6, 0.65), w.p(u0 - 0.1, 1.6, 0.65)], '#6f7c78', 'METAL', w.n);
  }
  windowOn(near, s, 0.87, 0.9, 0.93, 1.0, trim, 0.2);
  doorOn(near, s, 2.59, 0.86, 2.05, '#f2f0ea');
  near.box(s, 2.53, 0, 0.98, 2.12, 0.035, 0.035, trim, 'PLAIN', { top: false });
  near.quad(s, 3.85, 2.85, 0.6, 0.5, 0.05, '#cfc8b1', 'LOUVER');
  return site([-300.0, 3714.5], shop);
}

// White steel shop on Leeper Street, 216204258 (1370 principal). White ribbed
// panels, a wide garage door, a glazed door and a four-light window, and a
// pale blue-grey lower section with a door, a lamp and a window toward the
// north corner; one window over an air conditioner in the north gable.
function leeperWhiteShop() {
  const g = grid([69.87, 2586.51], -0.0154);
  const white = '#eceeee';
  const shop = rectShop(g, [0, 0, 11.66, 22.27], {
    eave: 3.33, wall: white, roofColour: '#e9ebea', trim: '#d9dcdc', fascia: '#f2f3f3', ov: 0.3,
    roof: { type: 'gable', along: 'b', top: 4.47 }, below: -1.0,
  });
  const { near, faces: { e, n } } = shop;
  near.quad(e, 16.83, -0.5, 4.76, 3.1, 0.02, '#b8c3d0', 'METAL');
  overheadOn(near, e, 4.5, 4.87, 2.3, '#f6f6f4', '#dfe2e2');
  doorOn(near, e, 10.09, 0.95, 2.1, '#f6f6f4');
  near.quad(e, 10.25, 1.2, 0.6, 0.75, 0.06, glass(0.3), 'GLASS');
  for (let i = 0; i < 4; i++) windowOn(near, e, 12.09 + i * 0.66, 1.05, 0.6, 0.8, '#f6f6f4', 0.25);
  doorOn(near, e, 17.54, 0.93, 2.15, '#f6f6f4');
  near.box(e, 18.5, 2.35, 0.2, 0.25, 0.15, 0.13, '#3a3a38');
  windowOn(near, e, 19.03, 0.9, 0.78, 1.1, '#f6f6f4', 0.25);
  windowOn(near, n, 2.3, 1.15, 0.62, 1.05, '#f6f6f4', 0.25);
  near.box(n, 2.25, 0.35, 0.72, 0.5, 0.45, 0.45, '#b9bcbc');
  return site([84.0, 2597.0], shop);
}

// North Locust, 994151741 (2172 principal). The Edge-Mar Dairy mural covers
// the north wall over the pocket park, under four gooseneck lamps; it is
// painted by locust-murals.js: grey storefronts, brick fronts, dark trees, a
// blue-grey sky and the white dairy truck. The Locust front has a grey shingle mansard with a shingled cheek
// over wood-grain panels, a narrow window and the shop window, between brick
// piers.
function locustMuralBlock() {
  const g = grid([255.92, 1763.49], 0.0048);
  const shop = rectShop(g, [0, 0, 33.45, 6.65], {
    eave: 5.6, wall: '#cfd0c8', wallMat: 'STUCCO', roofColour: '#8e8c86', roofMat: 'MEMBRANE', fascia: '#bdbcb5', ov: 0.05,
  });
  const { near, far, faces: { n, w } } = shop, tu = (u) => n.L - u;
  // The whole wall is one painting: Locust Street with the Edge-Mar Dairy truck.
  far.quad(n, 4, .9, 11, 4.4, .02, '#56634f', 'STUCCO'); far.quad(n, 15, 1.4, 11, 3.9, .02, '#4d5a48', 'STUCCO'); far.quad(n, n.L - 5, .3, 4.4, 5.1, .02, '#b9bdbd', 'STUCCO');
  near.label(n, 0.05, -0.1, n.L - 0.55, 5.65, 0.03, 'Edge-Mar Dairy mural', '#ffffff', { mural: true, drawLettering: dairyStreet });
  near.box(n, n.L - 0.5, 0, 0.5, 6.05, 0.06, 0.06, '#f2f1ec');
  for (const u of [7.0, 14.4, 22.5, 29.5]) {
    near.box(n, tu(u) - 0.04, 5.75, 0.08, 0.08, 1.25, 1.25, '#3b3d3f');
    near.box(n, tu(u) - 0.15, 5.6, 0.3, 0.25, 1.4, 0.3, '#2d2f31');
  }
  // Locust front (u from the north corner).
  near.quad(w, 0.21, 0, 6.3, 3.0, 0.02, '#8f8474', 'WOOD');
  for (const [u0, u1] of [[0, 0.21], [6.51, 6.65]]) near.quad(w, u0, 0, u1 - u0, 3.0, 0.03, '#a04a38', 'BRICK');
  windowOn(near, w, 0.82, 0.95, 0.75, 1.25, '#2a2a2a', 0.45);
  windowOn(near, w, 2.93, 1.0, 2.26, 1.25, '#2f2d2b', 0.45);
  near.label(w, 3.85, 1.35, 0.42, 0.55, 0.07, 'Edge', '#6f7a4d');
  const pr = 1.35, y0 = 3.0, y1 = 5.6;
  near.face([w.p(0, y0, pr), w.p(6.65, y0, pr), w.p(6.65, y1, 0), w.p(0, y1, 0)], '#8f877b', 'SHINGLE', UP);
  near.face([w.p(0, y0, pr), w.p(0, y1, 0), w.p(0, y0, 0)], '#8a8276', 'SHINGLE', neg(w.t));
  near.box(w, 0, y0 - 0.22, 6.65, 0.25, pr + 0.05, 0.1, '#8b8a86', 'PLAIN', { bottom: true });
  near.slab([w.p(0, 0, 0), w.p(6.65, 0, 0), w.p(6.65, 0, pr), w.p(0, 0, pr)].map(([x, , z]) => [x, z]), y0 - 0.22, '#9c9a94', 'PLAIN', DOWN);
  return site([250.5, 1766.8], shop);
}

// North Locust, 206093483 (2172 principal, 2170). Red brick with a white
// stucco Locust front of two piers with high dark windows either side of a
// recessed entry under a flat grey canopy, brick parapet over it; the south
// wall facing the bank carries a sepia shop-interior mural.
function locustCanopyBlock() {
  const g = grid([255.9, 1770.14], 0.0051);
  const brick = '#9d4636', white = '#efede6';
  const shop = rectShop(g, [0, 0, 33.42, 7.43], {
    eave: 6.0, wall: brick, wallMat: 'BRICK', roofColour: '#8e8c86', roofMat: 'MEMBRANE', fascia: '#b9b8b2', ov: 0.08,
    holes: { w: [[1.77, 3.99, 0, 3.66]] },
  });
  const { near, faces: { w, s } } = shop;
  bayRecess(near, w, 1.77, 2.22, 3.66, 1.5, white, white);
  doorOn(near, frame(w.p(1.77, 0, -1.5).filter((_, i) => i !== 1), w.p(3.99, 0, -1.5).filter((_, i) => i !== 1)), 0.6, 1.0, 2.15, '#3a3a38');
  for (const [u0, u1] of [[0.28, 1.77], [3.99, 6.18]]) near.box(w, u0, 0.35, u1 - u0, 3.31, 0.1, 0.1, white, 'STUCCO', { top: true });
  near.quad(w, 0.28, 0, 5.9, 0.35, 0.11, brick, 'BRICK');
  windowOn(near, w, 0.32, 2.1, 1.21, 0.85, '#2a2a2a', 0.12);
  windowOn(near, w, 4.21, 2.1, 1.21, 0.85, '#2a2a2a', 0.12);
  near.box(w, 1.65, 3.66, 5.78, 0.54, 1.25, 1.25, '#5b5e60', 'PLAIN', { bottom: true });
  near.box(w, -0.05, 5.9, w.L + 0.1, 0.12, 0.08, 0.2, '#b9b8b2');
  // Sepia mural on the visible west end of the south wall.
  near.quad(s, 0.05, 0.3, 6.15, 5.3, 0.02, '#bfa88a', 'STUCCO');
  near.quad(s, 0.4, 0.4, 1.8, 3.1, 0.03, '#8c6e55'); near.quad(s, 2.4, 1.0, 3.7, 2.9, 0.03, '#a58d73');
  near.quad(s, 0.05, 4.4, 6.15, 1.1, 0.03, '#d8c9b1');
  return site([250.5, 1774.0], shop);
}

// Southern Bank, North Locust, 357559889 (2170 principal). White painted
// walls; the drive-through canopy runs east-west along the south with a deep
// white fascia, the round blue tree emblem on its Locust end and over the
// lanes, square white columns and the tube stations on their islands. The
// bank's Locust side under the canopy has the blue Southern Bank board over
// the teller window.
function southernBank() {
  const g = grid([257.05, 1791.83], 0);
  const white = '#f2f2ee', blue = '#1f5fae';
  const flat = { wall: white, wallMat: 'STUCCO', roofColour: '#9a9894', roofMat: 'MEMBRANE', fascia: '#e2e2dd', ov: 0.05 };
  const stem = rectShop(g, [9.69, -10.32, 15.95, 0], { ...flat, eave: 4.4 });
  const bar = rectShop(g, [5.09, -14.18, 28.17, -10.15], { ...flat, eave: 4.7 });
  const sw = stem.faces.w;
  boardOn(stem.near, sw, 1.5, 2.3, 2.8, 0.6, '#2f6aa8', ['Southern BANK'], '#ffffff', 0.06);
  windowOn(stem.near, sw, 2.6, 1.0, 1.9, 1.15, '#3a3d40', 0.3);
  bar.near.box(bar.faces.w, 0.55, 3.4, 0.22, 0.3, 0.2, 0.18, '#3a3a38');
  // Canopy: deck, fascia, soffit, columns.
  const can = group({ near: true }), cf = group({ far: true }), A = 26.0, B = 6.41, y0 = 3.0, y1 = 4.75;
  const ring = rectOn(g, 0, 0, A, B);
  can.walls(ring, y0, y1, white, 'STUCCO'); cf.walls(ring, y0, y1, white, 'STUCCO');
  can.slab(ring, y1, '#9a9894', 'MEMBRANE'); cf.slab(ring, y1, '#9a9894', 'MEMBRANE');
  can.slab(ring, y0, '#e6e6e1', 'PLAIN', DOWN);
  for (const a of [0.45, 9.6, 16.7, 24.0]) for (const b of [0.6, 5.81]) { const [x, z] = g(a, b); can.post(x, z, 0.7, 0, y0, white, 'STUCCO', false); }
  const west = frame(g(0, 0), g(0, B)), south = frame(g(0, B), g(A, B));
  for (const [f, cu, r] of [[west, B / 2, 0.8], [south, 12.75, 0.68]]) {
    disk(can, f, cu, (y0 + y1) / 2, r, blue, 0.03, 16); disk(can, f, cu, (y0 + y1) / 2, r * 0.8, '#f7f7f4', 0.04, 16);
    can.quad(f, cu - 0.05, (y0 + y1) / 2 - r * 0.55, 0.1, r * 0.75, 0.05, blue);
    disk(can, f, cu, (y0 + y1) / 2 + r * 0.25, r * 0.32, blue, 0.05, 10);
  }
  for (const a of [10.9, 14.35, 17.7, 20.9]) {
    const [x, z] = g(a, 3.2);
    can.post(x, z, 0.5, 0, 1.4, '#c9cbcc', 'METAL'); can.post(x + 0.4, z, 0.12, 0, 2.1, blue, 'PLAIN');
  }
  return site([262.0, 1800.0], stem, bar, can, cf);
}


// Benskin's white steel gambrel shed north of the shop, 694505938 (1297
// principal). Low ribbed walls under a flared, nearly upright lower roof and
// a shallow upper roof, the gambrel ends north and south with a louvre in
// the north end, dark grey corner trim.
function benskinGambrelShed() {
  const g = grid([99.09, 2345.16], -0.0078), A = 6.43, B = 8.0;
  const white = '#e8eaeb', dark = '#4a4e53', top = '#c9ccce';
  const shell = group({ near: true }), near = group({ near: true }), far = group({ far: true });
  const P = (a, y, b) => { const [x, z] = g(a, b); return [x, y, z]; };
  const o = 0.3, k = 0.15, y0 = 2.5, y1 = 5.3, y2 = 6.8, m = A / 2;
  const west = neg([...P(1, 0, 0)].map((v, i) => v - P(0, 0, 0)[i]));
  const south = [...P(0, 0, 1)].map((v, i) => v - P(0, 0, 0)[i]);
  shell.walls(rectOn(g, 0, 0, A, B), -0.6, y0, white, 'METAL');
  shell.slab(rectOn(g, -o, -o, A + o, B + o), y0, white, 'METAL', DOWN);
  for (const [s0, s1, sign] of [[-o, -k, 1], [A + o, A + k, -1]]) {
    const n = sign > 0 ? west : neg(west);
    shell.face([P(s0, y0, -o), P(s0, y0, B + o), P(s1, y1, B + o), P(s1, y1, -o)], white, 'METAL', [n[0], 0.15, n[2]]);
    shell.face([P(s1, y1, -o), P(s1, y1, B + o), P(m, y2, B + o), P(m, y2, -o)], top, 'METALROOF', UP);
  }
  for (const [b, n] of [[-o, neg(south)], [B + o, south]]) {
    shell.face([P(-o, y0, b), P(A + o, y0, b), P(A + k, y1, b), P(m, y2, b), P(-k, y1, b)], white, 'METAL', n);
  }
  far.faces = [...shell.faces];
  // Corner trim and the louvre.
  const fN = frame(g(A, 0), g(0, 0)), fW = frame(g(0, 0), g(0, B));
  for (const f of [fN, fW]) for (const u of [-0.04, f.L - 0.08]) near.box(f, u, -0.3, 0.12, y0 - 0.25 + 0.3, 0.03, 0.03, dark);
  near.box(fW, -o, y0 - 0.12, B + 2 * o, 0.14, o + 0.02, o, dark, 'PLAIN', { bottom: true });
  near.quad(frame(g(A + o, -o), g(-o, -o)), A * 0.62, 5.25, 0.42, 0.6, 0.02, '#d6d8d8', 'LOUVER');
  return site([102.3, 2349.1], shell, near, far);
}

// ---------------------------------------------------------------------------
// Third round: big-lot commercial buildings seen across their parking lots
// (streetReference.maxDistance where the camera stands beyond 39 m), with the
// lot furniture the photos show: light poles, pole signs, dumpsters and cart
// corrals. Vehicles and generic props carry no branding.

/** A roof plane over a plan polygon in grid coordinates, y linear in a and b. */
function roofPoly(grp, g, pts, yAt, c, m = 'METALROOF') {
  const tris = ShapeUtils.triangulateShape(pts.map(([a, b]) => new Vector2(a, b)), []);
  for (const t of tris) grp.face(t.map((i) => { const [a, b] = pts[i]; const [x, z] = g(a, b); return [x, yAt(a, b), z]; }), c, m, UP);
}
/** A vertical wall polygon on frame f from [u, y] points. */
const wallPoly = (grp, f, pts, c, m = 'PLAIN', d = 0) => grp.face(pts.map(([u, y]) => f.p(u, y, d)), c, m, f.n);
/** Free-standing board on frame f (u..u+w at depth d, t thick); both = lettered on the back too. */
function freeBoard(grp, f, u, y, w, h, d, bg, lines = [], ink = '#1d1d1d', { edge = null, both = false, t = 0.12 } = {}) {
  if (edge) grp.box(f, u - 0.07, y - 0.07, w + 0.14, h + 0.14, d - 0.01, t - 0.02, edge, 'PLAIN', { bottom: true, back: true });
  grp.box(f, u, y, w, h, d, t, bg, 'PLAIN', { bottom: true, back: true });
  const r = frame(f.b, f.a), ru = f.L - u - w, lh = h / Math.max(1, lines.length);
  lines.forEach((s, i) => {
    if (!s) return;
    const ly = y + h - lh * (i + 1) + lh * 0.14;
    grp.label(f, u + w * 0.06, ly, w * 0.88, lh * 0.72, d + 0.012, s, ink);
    if (both) grp.label(r, ru + w * 0.06, ly, w * 0.88, lh * 0.72, t - d + 0.012, s, ink);
  });
}
/** Steel light pole with a mast arm and a flat LED head, standing at plan x, z. */
function lightPole(grp, [x, z], h, dir, { arm = 1.6, c = '#4b4d4f', head = '#2d2e30', base = 0.5 } = {}) {
  grp.post(x, z, 0.5, -0.4, base, '#a9a59c', 'CONCRETE');
  grp.post(x, z, 0.16, base, h, c, 'METAL');
  const f = frame([x, z], [x + Math.cos(dir), z + Math.sin(dir)]);
  grp.box(f, 0, h - 0.18, arm, 0.1, 0.05, 0.1, c, 'METAL', { bottom: true, back: true });
  grp.box(f, arm - 0.2, h - 0.3, 0.75, 0.14, 0.2, 0.4, head, 'METAL', { bottom: false, back: true });
  grp.face([f.p(arm - 0.15, h - 0.305, 0.15), f.p(arm + 0.5, h - 0.305, 0.15), f.p(arm + 0.5, h - 0.305, -0.15), f.p(arm - 0.15, h - 0.305, -0.15)], '#f3eedc', 'STREET_LAMP', DOWN);
}
/** A front-load dumpster (unbranded) with its long side on frame f at u, d out. */
function dumpster(grp, f, u, d, { w = 1.85, depth = 1.15, h = 1.2, c = '#4a3d33', lid = '#2f2c2a' } = {}) {
  grp.box(f, u, 0, w, h, d, depth, c, 'METAL', { back: true });
  const p = (a, y, e) => f.p(u + a, y, d - e);
  grp.face([p(-0.02, h, -0.02), p(w + 0.02, h, -0.02), p(w + 0.02, h + 0.18, depth + 0.02), p(-0.02, h + 0.18, depth + 0.02)], lid, 'PLAIN', UP);
}
/** A wheeled refuse cart (generic) at frame f, u, d. */
function cart(grp, f, u, d, c = '#3b6b3c') {
  grp.box(f, u, 0.05, 0.6, 1.0, d, 0.7, c, 'PLAIN', { back: true });
  grp.box(f, u - 0.02, 1.05, 0.64, 0.05, d + 0.04, 0.78, c, 'PLAIN', { back: true });
}
/** Painted parking stripes: n lines of length len starting at grid (a, b), spaced along a. */
const stripeRows = (g, a, b, n, step, len, { w = 0.12, along = 'b' } = {}) => Array.from({ length: n }, (_, i) => {
  const s = a + i * step;
  const poly = along === 'b' ? [g(s - w / 2, b), g(s + w / 2, b), g(s + w / 2, b + len), g(s - w / 2, b + len)]
    : [g(b, s - w / 2), g(b + len, s - w / 2), g(b + len, s + w / 2), g(b, s + w / 2)];
  return { poly: poly.map((p) => p.map((v) => +v.toFixed(2))), material: 'stall-paint' };
});

// Strip mall at Washington and Waples, 46801552 (2080 principal, 2083, 754).
// An H-roofed row under white standing-seam steel. The south wing gables to
// Washington: a cream front (Culligan, the door with its number board, a
// second dark shopfront) with white vinyl in the gable under a red dome
// awning; its south wall is pale pink ribbed steel. The brick middle (white
// overhead door, glass door, the long RACK N ROLL window, a second door and
// window) has a higher eave than the cream wing, and the north block runs
// the full width of the lot: a brick gable with the FACTORY CONNECTION board
// to Washington, two white-framed shopfronts and a glass door on the north
// face, a rooftop board on the north slope and a hipped brick west end with
// grey block on its yard side. A low pink-and-white steel annex with a west overhead door stands in
// the south-west notch the footprint leaves open (2083). Concrete apron and a
// yellow-edged walk to Washington; dumpsters and a cart on the gravel yard.
// Heights are from 2080, 2083 and 754 (the eaves sit about 1 m under the
// 3DEP hip fit, whose ridge also reads high).
function waplesStripMall() {
  const g = grid([156.27, 2605.59], -0.0167);
  // The south wing is 13.3 m deep with its ridge 7.4 m from Waples (2080
  // apex); the cream front stops at the brick pilaster 11.3 m along.
  const W = 20.36, ac = W / 2, B = 50.66, bN = 13.74, bS = 37.36, bR = 43.26, bC = 39.35, A0 = -14.88, ov = 0.3;
  const eM = 3.6, rM = 5.85, eS = 2.95, rN = 6.35, kN = 6.87, y0 = -1.0;
  const brick = '#965340', pink = '#dccbc8', cream = '#ddd4c1', vinyl = '#efeee8', white = '#f3f2ee', roofC = '#e8e8e3';
  const block = '#8e8c87', dark = '#1e1f21';
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  const slopeN = (rN - eM) / kN, slopeM = (rM - eM) / ac, slopeS = (rM - eS) / (bR - bS), slopeSS = (rM - eS) / (B - bR);
  const yN = (a, b) => eM + slopeN * b, yS = (a, b) => eM + slopeN * (bN - b), yH = (a) => eM + slopeN * (a - A0);
  const yME = (a) => eM + slopeM * (W - a), yMW = (a) => eM + slopeM * a;
  const ySN = (a, b) => eS + slopeS * (b - bS), ySS = (a, b) => eS + slopeSS * (B - b);
  const vN = bN - (rM - eM) / slopeN, vS = bS + (eM - eS) / slopeS, rW = A0 + kN;
  // Roof: north block (hipped west end, east gable), middle (ridge north-south
  // between the two cross ridges, valleys into both) and the south wing.
  roofPoly(shell, g, [[A0 - ov, -ov], [W + ov, -ov], [W + ov, kN], [rW, kN]], yN, roofC);
  roofPoly(shell, g, [[rW, kN], [W + ov, kN], [W + ov, bN], [W, bN], [ac, vN], [0, bN], [0, bN + ov], [A0 - ov, bN + ov]], yS, roofC);
  roofPoly(shell, g, [[A0 - ov, -ov], [rW, kN], [A0 - ov, bN + ov]], yH, roofC);
  roofPoly(shell, g, [[W, bN], [W + ov, bN], [W + ov, vS], [W, vS], [ac, bR], [ac, vN]], yME, roofC);
  roofPoly(shell, g, [[0, bN + ov], [0, bN], [ac, vN], [ac, bR], [0, vS], [-ov, vS], [-ov, bN + ov]], yMW, roofC);
  roofPoly(shell, g, [[-ov, bR], [W + ov, bR], [W + ov, B + ov], [-ov, B + ov]], ySS, roofC);
  roofPoly(shell, g, [[W, vS], [W + ov, vS], [W + ov, bR], [ac, bR]], ySN, roofC);
  roofPoly(shell, g, [[0, vS], [ac, bR], [-ov, bR], [-ov, vS]], ySN, roofC);
  // Walls. Frames: n east->west along b=0, e south->north (u = B - b),
  // w north->south (u = b), s west->east (u = a).
  const n = frame(g(W, 0), g(A0, 0)), e = frame(g(W, B), g(W, 0)), w = frame(g(0, 0), g(0, B));
  const s = frame(g(0, B), g(W, B)), wW = frame(g(A0, 0), g(A0, bN)), sW = frame(g(A0, bN), g(0, bN));
  for (const grp of [far, near]) {
    grp.quad(n, 0, y0, n.L, eM - y0, 0, brick, 'BRICK');
    grp.quad(wW, 0, y0, wW.L, eM - y0, 0, brick, 'BRICK');
    grp.quad(sW, 0, y0, sW.L, eM - y0, 0, block, 'BLOCK');
    wallPoly(grp, e, [[B - bN, y0], [B, y0], [B, eM], [B - kN, rN], [B - bN, eM]], brick, 'BRICK');
    grp.quad(e, B - bC, y0, bC - bN, eM - y0, 0.03, brick, 'BRICK');
    grp.quad(e, 0, y0, B - bC, eS - y0, 0, cream, 'STUCCO');
    wallPoly(grp, e, [[0, eS], [B - bS, eS], [B - bR, rM]], vinyl, 'SIDING', 0.02);
    grp.quad(w, bN, y0, bS - bN, eM - y0, 0, pink, 'METAL');
    if (grp === near) wallPoly(grp, w, [[bS, eS], [vS, eM], [bS, eM]], pink, 'METAL', -0.02);
    grp.quad(w, bS, y0, B - bS, eS - y0, 0, pink, 'METAL');
    wallPoly(grp, w, [[bS, eS], [B, eS], [bR, rM]], vinyl, 'SIDING', 0.02);
    grp.quad(s, 0, y0, W, eS - y0, 0, pink, 'METAL');
  }
  // South-west annex: pink steel with a white west bay, low gable east-west.
  const aW = -9.22, aN = 41.5, aR = (aN + B) / 2, aTop = 4.0;
  const yA = (a, b) => aTop - (aTop - eS) * Math.abs(b - aR) / (aR - aN);
  roofPoly(shell, g, [[aW - ov, aN - ov], [0, aN - ov], [0, aR], [aW - ov, aR]], yA, roofC);
  roofPoly(shell, g, [[aW - ov, aR], [0, aR], [0, B + ov], [aW - ov, B + ov]], yA, roofC);
  const an = frame(g(0, aN), g(aW, aN)), aw = frame(g(aW, aN), g(aW, B)), as = frame(g(aW, B), g(0, B));
  for (const grp of [far, near]) {
    grp.quad(an, 0, y0, an.L, eS - y0, 0, pink, 'METAL');
    wallPoly(grp, aw, [[0, y0], [aw.L, y0], [aw.L, eS], [aR - aN, aTop], [0, eS]], white, 'METAL');
    if (grp === far) grp.quad(as, 0, y0, as.L, eS - y0, 0, pink, 'METAL');
    else { grp.quad(as, 0, y0, 2.0, eS - y0, 0, white, 'METAL'); grp.quad(as, 2.0, y0, as.L - 2.0, eS - y0, 0, pink, 'METAL'); }
  }
  // The annex stands on the yard, about 0.45 m under the shop floor.
  near.box(aw, 4.38, -0.45, 2.94, 2.65, 0.03, 0.03, white, 'PLAIN', { top: false });
  near.quad(aw, 4.5, -0.45, 2.7, 2.53, 0.05, '#f4f4f0', 'SECTIONAL_GARAGE');
  // Trim: white fascia on the eaves, rake boards on the gables, corners.
  const fasc = (f, u, len, y, depth = ov) => near.box(f, u, y - 0.2, len, 0.22, depth + 0.02, 0.06, white, 'PLAIN', { bottom: true });
  fasc(n, -ov, n.L + 2 * ov, eM - slopeN * ov);
  fasc(e, B - vS, vS - bN, eM - slopeM * ov);
  fasc(w, bN, vS - bN, eM - slopeM * ov);
  fasc(s, -ov, W + 2 * ov, eS - slopeSS * ov);
  fasc(as, -ov, as.L + ov, eS - ov * (aTop - eS) / (aR - aN));
  const rake = (f, u0, y0r, u1, y1r, d = ov) => near.face([f.p(u0, y0r - 0.22, d), f.p(u1, y1r - 0.22, d), f.p(u1, y1r + 0.03, d), f.p(u0, y0r + 0.03, d)], white, 'PLAIN', f.n);
  rake(e, B - bN - ov * 0, eM, B - kN, rN); rake(e, B - kN, rN, B + ov, eM - slopeN * ov);
  rake(e, -ov, eS - slopeSS * ov, B - bR, rM); rake(e, B - bR, rM, B - vS, eM);
  rake(w, vS, eM, bR, rM); rake(w, bR, rM, B + ov, eS - slopeSS * ov);
  rake(aw, -ov, eS - ov * (aTop - eS) / (aR - aN), aR - aN, aTop); rake(aw, aR - aN, aTop, aw.L + ov, eS - ov * (aTop - eS) / (aR - aN));
  for (const [f, u, h] of [[e, 0, eS], [e, B - bN, eM], [s, W - 0.08, eS]]) near.box(f, u - 0.04, y0, 0.1, h - y0, 0.05, 0.05, white);
  // Downspouts at the wing junctions and the south-west corner.
  for (const [f, u, h] of [[e, B - bC + 0.15, eM], [e, B - bN - 0.25, eM], [s, 0.25, eS]]) near.box(f, u, y0, 0.1, h - y0 - 0.15, 0.12, 0.08, white);
  // Cream front: Culligan window, numbered door, the second dark shopfront,
  // the red dome awning on the gable.
  windowOn(near, e, 1.24, 0.9, 2.36, 1.2, '#2c2d30', 0.3);
  near.quad(e, 1.3, 0.96, 2.24, 1.08, 0.065, '#2f59a6');
  near.label(e, 1.45, 1.2, 1.95, 0.55, 0.075, 'Culligan', '#f4f6fb');
  doorOn(near, e, 5.0, 0.81, 2.1, dark);
  near.quad(e, 5.08, 1.15, 0.65, 0.85, 0.05, glass(0.42), 'GLASS');
  windowOn(near, e, 7.37, 0.9, 2.49, 1.2, '#2c2d30', 0.4);
  near.quad(e, 7.45, 0.98, 2.33, 1.04, 0.062, '#1b1b1d');
  {
    const u0 = 4.4, u1 = 7.2, yb = eS - 0.05, yt = eS + 1.1, out = 0.85;
    near.face([e.p(u0, yb, out), e.p(u1, yb, out), e.p(u1, yt, 0.05), e.p(u0, yt, 0.05)], '#c42a2b', 'PLAIN', [e.n[0], 1.3, e.n[2]]);
    near.face([e.p(u0, yb, 0.05), e.p(u0, yb, out), e.p(u0, yt, 0.05)], '#b02527', 'PLAIN', neg(e.t));
    near.face([e.p(u1, yb, out), e.p(u1, yb, 0.05), e.p(u1, yt, 0.05)], '#b02527', 'PLAIN', e.t);
    near.face([e.p(u0, yb, 0.05), e.p(u1, yb, 0.05), e.p(u1, yb, out), e.p(u0, yb, out)], '#8e2224', 'PLAIN', DOWN);
  }
  // Brick middle: overhead door, glass door, the long window with its
  // coloured lettering, a second door and window.
  overheadOn(near, e, 11.91, 2.99, 2.35, '#efefea', white);
  doorOn(near, e, 15.59, 0.93, 2.1, white);
  near.quad(e, 15.67, 0.15, 0.77, 1.85, 0.05, glass(0.35), 'GLASS');
  windowOn(near, e, 17.38, 0.6, 12.61, 1.8, white, 0.22);
  for (let i = 1; i < 10; i++) near.box(e, 17.38 + i * 1.261 - 0.04, 0.6, 0.08, 1.8, 0.07, 0.02, white);
  near.label(e, 17.7, 1.45, 3.2, 0.75, 0.075, 'RACK', '#2a5bb8');
  near.label(e, 21.3, 1.45, 1.0, 0.75, 0.075, 'N', '#d8372e');
  near.label(e, 22.6, 1.45, 3.4, 0.75, 0.075, 'ROLL', '#e3b322');
  doorOn(near, e, 30.56, 0.92, 2.1, white);
  near.quad(e, 30.64, 0.15, 0.76, 1.85, 0.05, glass(0.35), 'GLASS');
  windowOn(near, e, 32.3, 0.6, 3.05, 1.75, white, 0.22);
  // North block on Washington: shopfront and the FACTORY CONNECTION board.
  windowOn(near, e, 40.11, 0.5, 5.14, 2.0, white, 0.24);
  for (const u of [41.4, 42.68, 43.96]) near.box(e, u, 0.5, 0.08, 2.0, 0.07, 0.02, white);
  boardOn(near, e, 41.3, 3.17, 4.0, 1.6, '#24409a', ['FACTORY', 'CONNECTION'], '#f3f3f3', 0.14, '#d9d9d6');
  // North face (u from the east corner): two white-framed shopfronts under
  // a white head band, a glass door, the sale banner.
  for (const [u0, u1] of [[5.93, 13.84], [22.32, 30.46]]) {
    near.box(n, u0 - 0.1, 2.35, u1 - u0 + 0.2, 0.45, 0.06, 0.04, white);
    windowOn(near, n, u0, 0.5, u1 - u0, 1.85, white, 0.25);
    const k = Math.round((u1 - u0) / 1.3);
    for (let i = 1; i < k; i++) near.box(n, u0 + (i * (u1 - u0)) / k - 0.04, 0.5, 0.08, 1.85, 0.07, 0.02, white);
  }
  doorOn(near, n, 17.13, 1.7, 2.2, white);
  near.quad(n, 17.21, 0.1, 0.72, 2.0, 0.05, glass(0.35), 'GLASS');
  near.quad(n, 17.99, 0.1, 0.76, 2.0, 0.05, glass(0.35), 'GLASS');
  near.quad(n, 2.84, 0.95, 2.36, 0.85, 0.03, '#f2f4f8');
  near.label(n, 2.95, 1.05, 2.14, 0.3, 0.04, 'LIQUIDATION SALE', '#2d4b9a');
  // Rooftop board on the north slope near the east gable.
  {
    const f = frame(g(20.0, 1.3), g(14.6, 1.3)), yb = 4.95;
    for (const u of [0.5, f.L - 0.5]) { const [x, , z] = f.p(u, 0, -0.08); near.post(x, z, 0.1, yN(0, 1.3) - 0.1, yb, '#55575a', 'METAL'); }
    freeBoard(near, f, 0, yb, f.L, 1.2, 0, '#24409a', ['FACTORY CONNECTION'], '#f3f3f3', { edge: '#e6e6e2' });
  }
  // West block: door under a small white awning on the yard side.
  doorOn(near, sW, 9.3, 0.92, 2.1, '#c9c7c0');
  near.box(sW, 8.3, 2.45, 3.2, 0.1, 0.9, 0.9, white, 'PLAIN', { bottom: true });
  // South wall: windows, the side door under its small white hood, the
  // Culligan board at the corner.
  windowOn(near, s, 5.2, 1.3, 0.46, 0.65, white, 0.3);
  windowOn(near, s, 6.29, 0.9, 0.69, 1.25, white, 0.3);
  doorOn(near, s, 10.7, 0.92, 2.05, white);
  near.box(s, 10.11, 2.2, 2.56, 0.08, 0.75, 0.75, white, 'PLAIN', { bottom: true });
  windowOn(near, s, 13.0, 1.2, 0.55, 0.8, white, 0.3);
  near.box(s, 9.0, 2.45, 0.2, 0.2, 0.18, 0.15, '#3a3a38');
  boardOn(near, s, 16.68, 1.2, 3.2, 1.0, '#f2f3f4', ['Culligan'], '#3a6fc0', 0.05);
  // Lot poles along the front walk; the billiards board hangs from the first.
  const lamp = (sAt) => { const [x, z] = e.p(sAt, 0, 1.0).filter((_, i) => i !== 1); lightPole(near, [x, z], 5.8, Math.atan2(e.n[2], e.n[0]), { arm: 1.4 }); };
  lamp(25.0); lamp(39.0);
  freeBoard(near, e, 25.2, 3.55, 2.6, 1.35, 1.06, '#f6f4ef', ['BILLIARDS', 'BOARD & CARD GAMES', 'COFFEE BAR AND MORE'], '#c8282b', { edge: '#c8282b', both: true });
  near.box(e, 25.1, 4.9, 2.8, 0.08, 1.04, 0.08, '#4b4d4f', 'METAL', { bottom: true, back: true });
  // Yard: two dumpsters and a green cart north-west of the annex.
  const yard = frame(g(-15.2, 41.3), g(-9.6, 41.3));
  dumpster(near, yard, 3.0, 0.2, { c: '#4a3a2e' });
  cart(near, yard, 2.1, 1.0);
  dumpster(near, frame(g(-15.0, 23.0), g(-15.0, 20.0)), 0.3, 0, { c: '#2b2b2b', lid: '#202020' });
  return site([177.0, 2605.0], shell, far, near);
}


/** A shrub mound: a squat octagonal prism on plan x, z. */
function shrub(grp, [x, z], r, h, c = '#3d5f2e') {
  const ring = Array.from({ length: 6 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 3), z + r * Math.sin((i * Math.PI) / 3)]);
  grp.walls(ring, 0, h * 0.55, c, 'LEAF');
  grp.hipBand(ring, h * 0.55, ring.map(([px, pz]) => [x + (px - x) * 0.45, z + (pz - z) * 0.45]), h, c, 'LEAF');
  grp.slab(ring.map(([px, pz]) => [x + (px - x) * 0.45, z + (pz - z) * 0.45]), h, c, 'LEAF');
}
/** A tractor tyre lying flat (gym equipment), plan centre x, z. */
function tyre(grp, [x, z], r = 0.8, h = 0.45, y = 0) {
  const ring = Array.from({ length: 8 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 4 + 0.3), z + r * Math.sin((i * Math.PI) / 4 + 0.3)]);
  grp.walls(ring, y, y + h, '#1e1e1f', 'PLAIN');
  grp.slab(ring, y + h, '#262627', 'PLAIN');
  grp.slab(ring.map(([px, pz]) => [x + (px - x) * 0.5, z + (pz - z) * 0.5]), y + h + 0.01, '#121212', 'PLAIN');
}

// Anytime Fitness, Business 36 (1804 principal, 336). The camera stands on
// the highway embankment 41 m north, level with the roof; it sees the
// service side: tan panels above a brown base band, three tan steel doors,
// the meter bank, four brown-framed sign bands (the first lettered ANYTIME
// FITNESS), downspouts, wall packs and six rooftop units. Concrete lot with
// tractor tyres and a utility trailer at the east end, a rock island at the
// north-west corner and a two-headed lot light to the west.
function anytimeFitness() {
  const g = grid([673.81, 3812.76], -0.0331);
  const tan = '#d6ccb0', brown = '#6b4a36', frameC = '#6e3d2b', coping = '#e6e4de';
  const shop = rectShop(g, [0, 0, 28.39, 19.51], {
    eave: 5.4, wall: tan, wallMat: 'STUCCO', roofColour: '#d4d3ce', roofMat: 'MEMBRANE', fascia: coping, ov: 0.06, below: -1.0,
  });
  const { near, faces: { n, e, s, w } } = shop;
  for (const f of [n, e, s, w]) near.box(f, -0.03, -1.0, f.L + 0.06, 1.92, 0.035, 0.04, brown, 'PLAIN');
  // North face, u from the east corner.
  for (const [u0, u1] of [[0.62, 5.82], [6.98, 12.3], [13.58, 19.02], [20.24, 27.66]]) {
    near.box(n, u0, 2.83, u1 - u0, 0.93, 0.05, 0.05, frameC);
    near.quad(n, u0 + 0.1, 2.93, u1 - u0 - 0.2, 0.73, 0.055, '#ebe9e3');
  }
  near.label(n, 1.5, 3.0, 3.3, 0.56, 0.06, 'ANYTIME FITNESS', '#2a2b31');
  for (const [u0, u1] of [[0.51, 1.44], [2.83, 3.78], [23.68, 24.71]]) {
    near.box(n, u0 - 0.06, 0, u1 - u0 + 0.12, 2.12, 0.03, 0.03, '#bca679', 'PLAIN', { top: false });
    doorOn(near, n, u0, u1 - u0, 2.05, '#c9b48b');
  }
  near.box(n, 6.34, 0.95, 1.91, 1.6, 0.28, 0.25, '#a9aaa6', 'METAL');
  for (const u of [6.5, 6.95, 7.4, 7.85]) near.box(n, u, 1.6, 0.32, 0.5, 0.33, 0.05, '#c4c5c1');
  near.box(n, 9.0, 1.2, 0.6, 0.5, 0.15, 0.12, '#b7b8b4');
  for (const u of [8.34, 14.1, 20.15]) near.box(n, u - 0.05, 0.92, 0.11, 4.3, 0.12, 0.1, '#cdc3a6');
  for (const u of [6.4, 19.57]) near.box(n, u, 3.85, 0.32, 0.26, 0.22, 0.2, '#3a3a38');
  near.box(n, 24.1, 0.0, 0.55, 0.85, 0.55, 0.5, '#d0cfc8');
  // Rooftop units set back from the north parapet (u from the east).
  const rf = frame(g(28.39, 1.6), g(0, 1.6));
  for (const [u0, u1, h] of [[2.44, 4.29, 1.25], [8.25, 10.11, 1.25], [14.07, 16.14, 1.25], [17.17, 18.6, 1.0], [21.61, 23.28, 1.15]]) {
    near.box(rf, u0, 5.3, u1 - u0, h, 0, 1.3, '#bdbbb3', 'METAL', { back: true });
    near.box(rf, u0 + 0.15, 5.3 + h, u1 - u0 - 0.3, 0.06, -0.2, 0.8, '#9c9a93', 'METAL');
  }
  near.box(rf, 19.95, 5.3, 0.88, 1.5, 0, 0.9, '#efeeea', 'METAL', { back: true });
  // Lot: tyres and a caged trailer at the east end, the rock island, the light.
  const lot = group({ near: true });
  for (const p of [[711.4, 3819.3], [713.2, 3821.9], [714.8, 3824.6], [712.1, 3826.7], [716.0, 3828.3]]) tyre(lot, p);
  const tr = frame([705.2, 3818.8], [705.2, 3822.4]);
  lot.box(tr, 0, 0.45, tr.L, 0.12, 0.8, 1.8, '#3b3d3f', 'METAL', { back: true, bottom: true });
  lot.box(tr, 0, 0.57, tr.L, 1.05, 0.8, 1.8, '#5a5d60', 'LATTICE', { back: true, top: false });
  for (const u of [0.9, 2.7]) lot.box(tr, u - 0.3, 0, 0.6, 0.6, 1.0, 2.2, '#1c1c1c', 'PLAIN', { back: true });
  lightPole(lot, [654.3, 3809.2], 6.6, 0, { arm: 1.1 });
  lightPole(lot, [654.3, 3809.2], 6.6, Math.PI, { arm: 1.1 });
  return site([688.0, 3812.0], shop, lot);
}

// Applebee's, Business 36 (1802 principal, 1800, 291). Burnt-orange EIFS
// between tan corner towers with brown bands, a tan cornice, the red
// entry tower with the open gabled frame over its top, the apple and the
// Applebee's lettering, six navy canvas awnings over windows with the apple
// decals, a dark entry canopy on red piers with lanterns and stone bases,
// stone wainscot, small square-paned windows in the towers and a lower wing
// to the west. The asphalt lot around the drive loop: painted stalls, the
// two accessible bays by the door, shrub islands and tall lot lights.
function applebees() {
  const g = grid([541.19, 3817.87], -0.0233);
  const orange = '#d8854c', tan = '#dcc08b', band = '#8a5a3c', red = '#b3402b', navy = '#242d58', stone = '#74685a';
  const L = 18.49, D = 17.08;
  const shop = rectShop(g, [0, 0, L, D], {
    eave: 5.7, wall: orange, wallMat: 'STUCCO', roofColour: '#8d918c', roofMat: 'MEMBRANE', fascia: tan, ov: 0.12, below: -1.0,
  });
  const { near, shell, far, faces: { n, e, s, w } } = shop;
  for (const f of [n, e, s, w]) {
    near.box(f, -0.04, 5.25, f.L + 0.08, 0.36, 0.1, 0.1, tan, 'STUCCO', { bottom: true });
    near.box(f, -0.04, -1.0, f.L + 0.08, 1.9, 0.07, 0.07, stone, 'STONE');
  }
  // Corner towers (u from the east end of the front).
  for (const [u0, u1] of [[0, 1.56], [16.78, L]]) {
    near.box(n, u0 - 0.12, -1.0, u1 - u0 + 0.24, 7.1, 0.25, 0.35, tan, 'STUCCO');
    near.box(n, u0 - 0.16, 3.85, u1 - u0 + 0.32, 0.22, 0.29, 0.4, band, 'PLAIN', { bottom: true });
    near.box(n, u0 - 0.18, 5.95, u1 - u0 + 0.36, 0.18, 0.3, 0.42, band, 'PLAIN', { bottom: true });
  }
  for (const [u0, u1] of [[0.42, 1.03], [17.27, 17.85]]) {
    windowOn(near, n, u0, 0.95, u1 - u0, 1.6, '#5b4636', 0.3);
    near.box(n, u0, 1.73, u1 - u0, 0.05, 0.31, 0.02, '#5b4636');
  }
  // Windows under the six awnings.
  for (const [u0, u1] of [[2.23, 3.43], [3.67, 4.89], [5.08, 6.29], [12.14, 13.31], [13.61, 14.77], [15.07, 16.23]]) {
    windowOn(near, n, u0, 0.9, u1 - u0, 1.55, '#3a2f29', 0.28);
    // The awning's front hem is an apple, white on two and red on the third of each group (1802).
    const ripe = u0 === 15.07 || u0 === 5.08, um = (u0 + u1) / 2, apple = (k, d, c) => near.face([[-.6, 0], [.6, 0], [.6, .28], [.44, .46], [.16, .5], [0, .42], [-.16, .5], [-.44, .46], [-.6, .28]].map(([a, b]) => n.p(um + a * k, 2.27 + b * k, d)), c, 'FABRIC', n.n);
    apple(1, .53, '#f1efea'); if (ripe) apple(.88, .54, '#a8323a'); else for (const s of [-1, 1]) near.face([[.1, .4], [.4, .37], [.5, .2], [.44, .2], [.36, .31], [.1, .34]].map(([a, b]) => n.p(um + a * s, 2.27 + b, .54)), '#5a6386', 'PLAIN', n.n);
    near.face([[.02, .48], [.24, .52], [.46, .86], [.16, .76]].map(([a, b]) => n.p(um + a, 2.27 + b, .53)), ripe ? '#7fae45' : '#dfe2ea', 'FABRIC', n.n);
    const yb = 2.5, yt = 4.73, out = 0.5;
    near.face([n.p(u0, yb, out), n.p(u1, yb, out), n.p(u1, yt, 0.06), n.p(u0, yt, 0.06)], navy, 'PLAIN', [n.n[0], 0.25, n.n[2]]);
    near.face([n.p(u0, yb, 0.06), n.p(u0, yb, out), n.p(u0, yt, 0.06)], navy, 'PLAIN', neg(n.t));
    near.face([n.p(u1, yb, out), n.p(u1, yb, 0.06), n.p(u1, yt, 0.06)], navy, 'PLAIN', n.t);
  }
  // Red entry tower and its open gabled frame.
  near.box(n, 7.46, -1.0, 3.77, 6.73, 0.35, 0.4, red, 'STUCCO');
  for (const u of [7.46, 10.88]) near.box(n, u, 5.73, 0.35, 0.8, 0.35, 0.4, red, 'STUCCO');
  {
    const u0 = 6.57, u1 = 12.12, um = (u0 + u1) / 2, ye = 6.5, yr = 7.16, d0 = 0.75, d1 = -0.4;
    const top = (u) => ye + (yr - ye) * (1 - Math.abs(u - um) / (um - u0));
    for (const [a, b] of [[u0, um], [um, u1]]) {
      near.face([n.p(a, top(a), d0), n.p(b, top(b), d0), n.p(b, top(b), d1), n.p(a, top(a), d1)], '#655a4e', 'PLAIN', UP);
      near.face([n.p(a, top(a) - 0.12, d0), n.p(b, top(b) - 0.12, d0), n.p(b, top(b), d0), n.p(a, top(a), d0)], '#5c5348', 'PLAIN', n.n);
      near.face([n.p(a, top(a) - 0.4, d0 - .04), n.p(b, top(b) - 0.4, d0 - .04), n.p(b, top(b) - .12, d0 - .04), n.p(a, top(a) - .12, d0 - .04)], '#a23c2a', 'PLAIN', n.n);
    }
  }
  disk(near, n, 8.66, 5.06, 0.4, '#d9d5dc', 0.355); disk(near, n, 8.66, 5.06, 0.34, '#8c2440', 0.36);
  near.face([[8.62, 5.42], [8.8, 5.44], [9, 5.68], [8.74, 5.62]].map(([u, y]) => n.p(u, y, .36)), '#e9e8ea', 'PLAIN', n.n);
  near.label(n, 7.78, 4.18, 3.14, 0.86, 0.37, "Applebee's", '#f3f2f4', { drawLettering(c, W, H) {
    c.font = `700 ${H * .86}px Georgia, 'Times New Roman', serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(W / 2, H * .48); c.scale(W * .97 / Math.max(1, c.measureText(this.text).width), 1);
    c.strokeStyle = '#4c3a52'; c.lineWidth = H * .1; c.lineJoin = 'round'; c.strokeText(this.text, 0, 0); c.fillStyle = '#f3f2f4'; c.fillText(this.text, 0, 0); c.restore();
  } });
  // Entry: canopy on red piers with lanterns and stone bases, glass doors.
  near.box(n, 7.01, 3.0, 4.67, 0.18, 1.25, 1.3, '#4a4744', 'PLAIN', { bottom: true });
  for (const u of [7.46, 10.5]) {
    near.box(n, u, 0, 0.73, 3.0, 0.75, 0.4, red, 'STUCCO');
    near.box(n, u - 0.05, 0, 0.83, 1.05, 0.8, 0.5, stone, 'STONE');
    near.box(n, u + 0.22, 1.85, 0.3, 0.42, 0.88, 0.12, '#2a2622');
    near.quad(n, u + 0.26, 1.9, 0.22, 0.32, 0.885, '#f0d79a', 'PORCH_LAMP');
  }
  near.box(n, 8.43, 0, 1.77, 2.4, 0.4, 0.05, '#3a2f29', 'PLAIN', { top: false });
  near.quad(n, 8.52, 0.12, 0.76, 2.18, 0.405, glass(0.32), 'GLASS');
  near.quad(n, 9.35, 0.12, 0.76, 2.18, 0.405, glass(0.32), 'GLASS');
  far.quad(n, 7.46, 0, 3.77, 5.73, 0.36, red, 'STUCCO');
  // Lower wing to the west (1802 right of the facade).
  const wing = rectShop(g, [-5.7, 1.6, 0, D - 1.2], { eave: 3.2, wall: orange, wallMat: 'STUCCO', roofColour: '#8d918c', roofMat: 'MEMBRANE', fascia: tan, ov: 0.08, below: -1.0 });
  // Lot: shrub islands at the ends of the front row, lights, the bollard
  // signs of the accessible bays (generic blue boards).
  const lot = group({ near: true });
  for (const p of [[564.6, 3810.0], [566.3, 3810.6], [568.2, 3810.1], [569.6, 3811.2], [532.1, 3810.4], [534.0, 3810.9], [535.9, 3810.2]]) shrub(lot, p, 0.55, 0.85);
  lightPole(lot, [567.8, 3801.6], 10.5, Math.PI / 2, { arm: 1.2 });
  lightPole(lot, [534.6, 3799.6], 10.5, Math.PI / 2, { arm: 1.2 });
  lightPole(lot, [515.5, 3821.5], 10.5, 0, { arm: 1.2 });
  for (const x of [546.9, 554.9]) {
    lot.post(x, 3812.9, 0.07, 0, 2.2, '#8e9294', 'METAL');
    const f = frame([x + 0.25, 3812.85], [x - 0.25, 3812.85]);
    freeBoard(lot, f, 0, 1.75, 0.5, 0.45, 0.06, '#2a63b7', [], '#ffffff', { t: 0.02 });
  }
  return site([550.5, 3817.6], shop, wing, lot);
}

// ---------------------------------------------------------------------------
const SITES = new Map();
// maxDistance (big lots only, at most 75 m) lets a camera across a parking
// lot or a highway carry the fit; see streetFitReach.
function siteSurvey(id, street, camera, views, build, model, maxDistance) {
  SITES.set(id, { street, camera, views, build, model, ...(maxDistance ? { maxDistance } : {}) });
}
siteSurvey(917774644, 'Liv 238', [174.9, 2974.7], [2067, 2065, 2069], pizzaHut, 'pizza-hut');
siteSurvey(277890408, 'Liv 238', [242.0, 2974.1], [2070, 2071], bankMidwest, 'bank-midwest');
siteSurvey(82694412, 'Brunswick Street', [807.0, 2847.1], [1869], hinnenShop, 'metal-shop');
siteSurvey(953610057, 'Liv 238', [875.4, 2964.0], [1858, 1860], eliteStorage, 'storage-office');
siteSurvey(121910722, 'Brunswick Street', [815.5, 3428.1], [1817, 1838], brunswickWarehouse, 'warehouse');
siteSurvey(666868894, 'Brunswick Street', [815.5, 3428.1], [1818, 1838, 667, 664], brunswickGreenShop, 'metal-shop');
siteSurvey(264701126, 'McCormick Street', [756.1, 3458.8], [1820, 1819, 665], mccormickBlockShop, 'block-shop');
siteSurvey(515083311, 'McCormick Street', [695.4, 3459.1], [1824], mccormickCanopyShop, 'metal-shop');
siteSurvey(214225917, 'McCormick Street', [634.5, 3459.4], [1828, 1831], mccormickBlueShop, 'metal-shop');
siteSurvey(529816449, 'McCormick Street', [572.9, 3459.9], [1831, 1828], mccormickTanShop, 'metal-shop');
siteSurvey(402009066, 'Harvester Road', [927.1, 3235.9], [1850, 5810], cpsKitchenBath, 'showroom');
siteSurvey(840005546, 'Liv 238', [875.4, 2964.0], [1860, 1858], rowSite([859.8, 2928.6], eliteWest), 'storage-row');
siteSurvey(553133720, 'Liv 238', [875.4, 2964.0], [1860], rowSite([906.1, 2932.6], eliteSouth), 'storage-row');
siteSurvey(680973619, 'Liv 238', [875.4, 2964.0], [1860], rowSite([908.0, 2946.0], eliteFront), 'storage-row');
siteSurvey(702570775, 'Ryan Lane', [604.05, 2964.78], [324, 323], ryanWarehouse, 'warehouse');
siteSurvey(286015027, 'Waples Street', [63.36, 2672.33], [1377, 1374], waplesTanShop, 'metal-shop');
siteSurvey(563552874, 'Waples Street', [173.59, 2664.51], [2082], johnstonRental, 'rental-store');
siteSurvey(599307525, 'Waples Street', [63.36, 2672.33], [1379, 1375], waplesBlueTrimShop, 'metal-shop');
siteSurvey(880051900, 'Waples Street', [84.92, 2672.73], [1375, 1373], andersonMonuments, 'showroom');
siteSurvey(708492164, 'Waples Street', [112.9, 2664.36], [1373, 2084], waplesGreenTrimShop, 'metal-shop');
siteSurvey(465785066, 'Leeper Street', [155.16, 2564.65], [1365], leeperBrickOffice, 'office');
siteSurvey(751337852, 'Leeper Street', [155.16, 2564.65], [1367], cutsAndBolts, 'shop');
siteSurvey(780767946, '1st Street', [148.5, 2339.4], [1299, 1297], benskinMotors, 'metal-shop');
siteSurvey(694505938, '1st Street', [88.95, 2339.97], [1297], benskinGambrelShed, 'shed');
siteSurvey(8909734, '1st Street', [185.9, 2338.38], [1357], farmBureauOffice, 'office');
siteSurvey(19943536, 'Hickory Street', [-132.41, 2278.64], [1279], beemerRentals, 'metal-shop');
siteSurvey(682162580, 'Hickory Street', [-131.09, 2407.73], [1231], hickoryRedShop, 'metal-shop');
siteSurvey(369819679, 'Gilbert Street', [-318.2, 3546.35], [1520], roadAndBridge, 'county-garage');
siteSurvey(326133945, 'Gilbert Street', [-319.22, 3719.5], [1526, 1524], gilbertBlockOffice, 'office');
siteSurvey(216204258, 'Leeper Street', [95.03, 2575.11], [1370], leeperWhiteShop, 'metal-shop');
siteSurvey(994151741, 'Locust Street', [243.81, 1755.56], [2172], locustMuralBlock, 'storefront');
siteSurvey(206093483, 'Locust Street', [243.81, 1755.56], [2172, 2170], locustCanopyBlock, 'storefront');
siteSurvey(357559889, 'Locust Street', [243.11, 1814.5], [2170], southernBank, 'bank');
// Third round: big lots (see streetFitReach for maxDistance).
siteSurvey(46801552, 'North Washington Street', [197.39, 2662.6], [2080, 2083, 754, 755, 1365], waplesStripMall, 'strip-mall');
siteSurvey(613099366, 'Business 36', [697.95, 3771.67], [1804, 336], anytimeFitness, 'fitness', 45);
siteSurvey(234482600, 'Business 36', [549.0, 3775.48], [1802, 1800, 291], applebees, 'restaurant', 48);

const builtSites = new Map();
function siteFor(id) {
  if (!builtSites.has(id)) {
    const s = SITES.get(id);
    builtSites.set(id, { district: 'street-view', model: s.model, ...s.build() });
  }
  return builtSites.get(id);
}

const streetRef = (s) => ({ street: s.street, camera: s.camera, views: s.views,
  ...(s.maxDistance ? { maxDistance: s.maxDistance } : {}) });
const inReach = (b, s) => b.poly?.some(([a, c]) => Math.hypot(a - s.camera[0], c - s.camera[1]) < streetFitReach(b, s));

export const CORRIDOR_SITES = [...SITES.keys()];
export const corridorPhotoIds = [...CORRIDOR_SITES];

export function corridorPhotoFit(b) {
  if (!b || b.fit?.streetReference || b.style?.source === 'seen') return b;
  const s = SITES.get(b.id);
  if (s) {
    if (b.industrialSite || !Array.isArray(b.poly) || !inReach(b, s)) return b;
    // The inferred workshop model (generic roll-up bays) is replaced by the
    // surveyed site, so it is dropped rather than left to contradict it.
    const { workshop, ...rest } = b;
    return {
      ...rest,
      industrialSite: siteFor(b.id),
      style: { ...b.style, source: 'seen' },
      fit: { ...b.fit, streetReference: streetRef(s) },
    };
  }
  return b;
}

// Tree returns that the photos show as open lawn, or that are utility poles
// read as crowns: [x, z, height, radius, kind].
export const CORRIDOR_TREE_EXCLUSIONS = [
  // S&B Hinnen (1869): the Brunswick power pole and the portable garage.
  [816.5, 2844.5, 10.234, 2, 0], [834.5, 2833.5, 5.4065, 2, 0],
  // Brunswick green shop (1818): a parked truck read as a crown.
  [805.5, 3422.5, 3.5445, 3.3626, 0],
  // McCormick canopy shop (1824): crowns on the slab and doors, the lot pole
  // and the parked trailers.
  [705.5, 3478.5, 4.9832, 1.5, 1], [713.5, 3478.5, 4.9654, 1.5, 1], [723.5, 3484.5, 4.4274, 3.755, 0],
  [697.5, 3494.5, 3.1996, 1.5, 0], [727.5, 3473.5, 8.2028, 2, 0], [682.5, 3489.5, 4.1158, 3, 0],
  [679.5, 3491.5, 3.793, 3.5, 0],
  // McCormick blue shop (1828): porch and door returns.
  [628.5, 3490.5, 5.2562, 2.5, 0], [617.5, 3484.5, 3.3186, 1.5, 0],
  // Bank Midwest lawns (2070, 2071): clear grass with low shrubs; 280.5 is
  // the Liv 238 power pole. (287.5, 2958.5) and (233.5, 2952.5) are also
  // absent from the photos but carry laser crown profiles, so they stay.
  [247.5, 2962.5, 10.5813, 3, 0],
  [247.5, 2972.5, 9.7206, 3.5, 0], [252.5, 2963.5, 8.0132, 2, 0], [266.5, 2959.5, 5.5915, 2, 0],
  [268.5, 2963.5, 7.3613, 3.5, 0], [272.5, 2963.5, 7.5416, 4, 0], [280.5, 2967.5, 13.9301, 2, 0],
  // North Locust: a crown on the walk in front of the canopy block (2172)
  // and two in the bank's drive-through lanes (2170).
  [253.5, 1770.5, 4.427, 1.5, 0], [274.5, 1789.5, 5.133, 2, 0], [284.5, 1794.5, 5.1943, 1.5, 0],
  // Tan Waples shop (1374, 1377): two returns at the door gable. The crown at
  // 84.5, 2679.5 in the open gravel lot is absent too but has a laser profile.
  [68.5, 2702.5, 4.521, 1.5, 0], [68.5, 2708.5, 6.0582, 1.5, 0],
  // Johnston Rental (2082): parked trucks and signs along the east front.
  [163.5, 2676.5, 4.6574, 2, 0], [163.5, 2685.5, 4.9845, 3, 0], [163.5, 2689.5, 4.9043, 3, 0],
  [163.5, 2695.5, 4.7172, 2, 0], [164.5, 2704.5, 4.9112, 1.5, 0], [164.5, 2712.5, 4.8673, 1.5, 0],
  // Cuts & Bolts (1367): the billboard, the false front and a car.
  [161.5, 2545.5, 5.1013, 3, 0], [166.5, 2548.5, 8.6412, 2, 0], [156.5, 2552.5, 6.7642, 2, 0],
  // Clear sky over 216204258 (1370) and the green-trimmed shop (1373, 1365);
  // 104.5, 2641.5 is the Waples power pole. The tall crowns at 89.5 and 85.5,
  // 2590.5 and at 104.5, 2613.5, 103.5, 2625.5 and 118.5, 2614.5 are absent
  // from the photos too but carry laser crown profiles, so they stay.
  [74.5, 2584.5, 3.8451, 1.5, 0], [108.5, 2617.5, 18.1751, 6.5, 0], [104.5, 2641.5, 6.5771, 1.5, 0],
  // Benskin (1299): the roof board read as a crown.
  [131.5, 2360.5, 5.7918, 3.5, 0],
  // Beemer Rentals (1279): a column against the street wall and a shrub-less corner.
  [-150.5, 2295.5, 19.6772, 2, 1], [-139.5, 2300.5, 4.3425, 3.5, 0],
  // Strip mall (2080): crowns on the front walk before the cream gable and
  // the north brick gable.
  [178.5, 2648.5, 6.2281, 2, 1], [178.5, 2613.5, 6.4812, 2.5, 0],
  // Applebee's (1802): a crown on the front walk and returns from the roof
  // edges. Anytime Fitness (1804): open concrete east of the building and a
  // return over the south wall.
  [550.5, 3816.5, 7.24, 2.5, 0], [547.5, 3835.5, 5.6467, 2.5, 0], [553.5, 3835.5, 5.9847, 2, 0],
  [560.5, 3835.5, 6.2484, 2, 0], [561.5, 3830.5, 5.8344, 2.5, 0], [560.5, 3825.5, 5.8322, 2.5, 0],
  [704.5, 3816.5, 6.7962, 2.5, 0], [705.5, 3828.5, 6.0748, 3, 0], [683.5, 3832.5, 7.2581, 4.1212, 0],
];

// Lots the photos show paved or gravelled where the base map has lawn.
export const CORRIDOR_PAVEMENT = [
  // S&B Hinnen gravel yard between Brunswick Street and the shop (1869).
  { poly: [[812.2, 2822.5], [830.0, 2822.5], [830.1, 2834.2], [830.3, 2868.0], [812.2, 2868.0]],
    material: 'gravel', colour: '#c9c0ae', driveable: true },
  // McCormick block shop: concrete apron at the west doors (1820).
  { poly: [[769.3, 3464.0], [775.5, 3463.9], [775.7, 3483.6], [769.5, 3483.7]], material: 'concrete', colour: '#c9c4b9', driveable: true },
  // Slab under the McCormick canopy and the apron to the street (1824).
  { poly: [[697.6, 3472.2], [722.0, 3471.7], [722.1, 3479.2], [704.7, 3479.5], [704.7, 3504.2], [697.9, 3504.3]], material: 'concrete', colour: '#c6c1b6', driveable: true },
  // Elite Storage chat yard inside the fence (1858, 1860).
  { poly: [[846.5, 2952.8], [882.4, 2952.4], [882.2, 2938.6], [925.2, 2938.2], [925.0, 2904.5], [846.0, 2905.0]],
    material: 'gravel', colour: '#d3cdbf', driveable: true },
  // Southern Bank: the drive-through lanes under the canopy and the lot to
  // the east, around the bank's own walls (2170).
  { poly: [[257.0, 1805.0], [257.0, 1791.95], [273.1, 1791.95], [273.1, 1781.8], [295.3, 1781.8], [295.3, 1805.0]],
    material: 'concrete', colour: '#cbc8c0', driveable: true },
  // Gravel lot north and east of the tan Waples shop (1377, 1374).
  { poly: [[56.5, 2678.0], [91.5, 2678.0], [91.5, 2716.0], [67.9, 2716.0], [67.7, 2699.4], [48.2, 2699.6], [51.5, 2691.0]],
    material: 'gravel', colour: '#cbc4b5', driveable: true },
  // Gravel in front of the blue-trimmed shop (1379, 1375) and the Anderson
  // apron: trucks before the gable, headstones on the slab (1375, 1373).
  { poly: [[49.2, 2662.2], [59.4, 2662.3], [64.9, 2662.0], [66.5, 2662.0], [66.5, 2669.8], [49.2, 2669.8]],
    material: 'gravel', colour: '#c9c2b4', driveable: true },
  { poly: [[73.3, 2661.4], [84.8, 2661.3], [84.8, 2631.4], [92.0, 2631.4], [92.0, 2669.8], [73.3, 2669.8]],
    material: 'concrete', colour: '#c8c4bb', driveable: true },
  // Johnston Rental's lot to Waples (2082).
  { poly: [[162.6, 2668.5], [178.0, 2668.5], [178.0, 2722.0], [163.1, 2722.0]], material: 'gravel', colour: '#bdb8ae', driveable: true },
  // Concrete lot between the strip and the brick office (1365, 755).
  { poly: [[135.6, 2575.5], [141.0, 2573.5], [146.0, 2570.0], [158.0, 2570.0], [158.0, 2605.0], [135.6, 2605.0]],
    material: 'concrete', colour: '#cdc9c0', driveable: true },
  // Gravel drive to the garage door of 216204258 (1370).
  { poly: [[81.95, 2590.4], [92.3, 2590.4], [92.3, 2596.6], [81.95, 2596.6]], material: 'gravel', colour: '#c4bdaf', driveable: true },
  // Cuts & Bolts parking off Leeper (1367).
  { poly: [[150.0, 2552.2], [166.0, 2552.0], [166.0, 2559.0], [150.0, 2559.0]], material: 'gravel', colour: '#bfb9ad', driveable: true },
  // Gravel aprons: Hickory red shop (1231), Road & Bridge yard (1520) and
  // the Gilbert office lot (1526).
  { poly: [[-152.4, 2411.5], [-136.0, 2411.5], [-136.0, 2424.5], [-152.3, 2424.5]], material: 'gravel', colour: '#cdc7ba', driveable: true },
  { poly: [[-340.5, 3528.0], [-316.5, 3528.0], [-316.5, 3562.0], [-340.5, 3562.0]], material: 'gravel', colour: '#cac4b7', driveable: true },
  { poly: [[-295.6, 3702.0], [-268.0, 3702.0], [-268.0, 3730.0], [-287.0, 3730.0], [-295.6, 3712.0]], material: 'gravel', colour: '#cfcabe', driveable: true },
  // Strip mall at Washington and Waples: the concrete lot from Leeper round
  // the Washington front to Waples (755, 2080), the walk with its yellow
  // painted edge along the front, and the gravel yard west of the annex (2083).
  { poly: [[158.0, 2570.0], [178.0, 2570.0], [188.5, 2580.0], [189.2, 2660.8], [157.2, 2660.8], [157.14, 2656.3], [177.55, 2655.95], [176.68, 2605.2], [158.0, 2605.5]],
    material: 'concrete', colour: '#cdc9c0', driveable: true },
  { poly: [[176.65, 2605.25], [178.25, 2605.22], [179.1, 2655.88], [177.5, 2655.91]], material: 'kerb', colour: '#c9c5bc' },
  { poly: [[178.25, 2605.22], [178.4, 2605.22], [179.25, 2655.88], [179.1, 2655.88]], material: 'kerb', colour: '#d6b43e' },
  { poly: [[140.3, 2619.7], [156.5, 2619.4], [156.9, 2647.0], [147.6, 2647.2], [147.8, 2660.8], [139.0, 2660.8]],
    material: 'gravel', colour: '#c8c1b2', driveable: true },
  // Applebee's lot round the drive loop (1802, 1800): asphalt inside the loop
  // and east and west of it, the front walk, shrub islands, painted stalls
  // and the two accessible bays by the door.
  { poly: [[530.8, 3807.7], [570.8, 3806.9], [571.6, 3843.0], [567.8, 3846.0], [532.3, 3847.3]], material: 'asphalt', colour: '#5f6063', holes: [[[535.3, 3819.3], [541.0, 3819.2], [541.0, 3813.0], [560.6, 3812.6], [560.9, 3835.3], [535.6, 3835.6]]], driveable: true },
  { poly: [[575.4, 3801.8], [594.9, 3801.3], [594.9, 3817.6], [575.4, 3818.2]], material: 'asphalt', colour: '#5f6063', driveable: true },
  { poly: [[575.5, 3822.9], [594.9, 3822.3], [595.0, 3845.0], [576.2, 3845.5]], material: 'asphalt', colour: '#5f6063', driveable: true },
  { poly: [[513.0, 3801.5], [526.2, 3801.5], [527.8, 3849.0], [513.0, 3849.0]], material: 'asphalt', colour: '#5f6063', driveable: true },
  { poly: [[541.0, 3813.0], [560.6, 3812.6], [560.7, 3817.0], [541.1, 3817.5]], material: 'kerb', colour: '#c4c0b6' },
  { poly: [[530.9, 3807.8], [537.5, 3807.7], [537.6, 3813.0], [531.0, 3813.1]], material: 'kerb', colour: '#6f5e4a' },
  { poly: [[563.5, 3807.2], [570.7, 3807.0], [570.8, 3812.6], [563.6, 3812.8]], material: 'kerb', colour: '#6f5e4a' },
  { poly: [[546.3, 3811.0], [548.6, 3810.95], [548.6, 3812.6], [546.3, 3812.65]], material: 'paint', colour: '#2b62b5' },
  { poly: [[552.9, 3810.85], [555.2, 3810.8], [555.2, 3812.45], [552.9, 3812.5]], material: 'paint', colour: '#2b62b5' },
  { poly: [[537.21, 3807.96], [537.33, 3807.96], [537.45, 3813.16], [537.33, 3813.16]], material: 'stall-paint' },
  { poly: [[540.1, 3807.89], [540.22, 3807.89], [540.34, 3813.09], [540.22, 3813.09]], material: 'stall-paint' },
  { poly: [[542.98, 3807.83], [543.1, 3807.82], [543.23, 3813.02], [543.11, 3813.02]], material: 'stall-paint' },
  { poly: [[545.87, 3807.76], [545.99, 3807.76], [546.11, 3812.95], [545.99, 3812.96]], material: 'stall-paint' },
  { poly: [[548.76, 3807.69], [548.88, 3807.69], [549.0, 3812.89], [548.88, 3812.89]], material: 'stall-paint' },
  { poly: [[551.65, 3807.62], [551.77, 3807.62], [551.89, 3812.82], [551.77, 3812.82]], material: 'stall-paint' },
  { poly: [[554.54, 3807.56], [554.66, 3807.55], [554.78, 3812.75], [554.66, 3812.75]], material: 'stall-paint' },
  { poly: [[557.43, 3807.49], [557.55, 3807.49], [557.67, 3812.68], [557.55, 3812.69]], material: 'stall-paint' },
  { poly: [[560.31, 3807.42], [560.43, 3807.42], [560.55, 3812.62], [560.43, 3812.62]], material: 'stall-paint' },
  { poly: [[563.2, 3807.35], [563.32, 3807.35], [563.44, 3812.55], [563.32, 3812.55]], material: 'stall-paint' },
  { poly: [[575.4, 3802.54], [580.8, 3802.54], [580.8, 3802.66], [575.4, 3802.66]], material: 'stall-paint' },
  { poly: [[575.4, 3805.29], [580.8, 3805.29], [580.8, 3805.41], [575.4, 3805.41]], material: 'stall-paint' },
  { poly: [[575.4, 3808.04], [580.8, 3808.04], [580.8, 3808.16], [575.4, 3808.16]], material: 'stall-paint' },
  { poly: [[575.4, 3810.79], [580.8, 3810.79], [580.8, 3810.91], [575.4, 3810.91]], material: 'stall-paint' },
  { poly: [[575.4, 3813.54], [580.8, 3813.54], [580.8, 3813.66], [575.4, 3813.66]], material: 'stall-paint' },
  { poly: [[575.4, 3816.29], [580.8, 3816.29], [580.8, 3816.41], [575.4, 3816.41]], material: 'stall-paint' },
  { poly: [[589.5, 3802.54], [594.9, 3802.54], [594.9, 3802.66], [589.5, 3802.66]], material: 'stall-paint' },
  { poly: [[589.5, 3805.29], [594.9, 3805.29], [594.9, 3805.41], [589.5, 3805.41]], material: 'stall-paint' },
  { poly: [[589.5, 3808.04], [594.9, 3808.04], [594.9, 3808.16], [589.5, 3808.16]], material: 'stall-paint' },
  { poly: [[589.5, 3810.79], [594.9, 3810.79], [594.9, 3810.91], [589.5, 3810.91]], material: 'stall-paint' },
  { poly: [[589.5, 3813.54], [594.9, 3813.54], [594.9, 3813.66], [589.5, 3813.66]], material: 'stall-paint' },
  { poly: [[589.5, 3816.29], [594.9, 3816.29], [594.9, 3816.41], [589.5, 3816.41]], material: 'stall-paint' },
  // Anytime Fitness: concrete inside the service drive (1804, 336) and the
  // rock island at the north-west corner.
  { poly: [[667.5, 3807.0], [672.9, 3803.8], [724.0, 3801.7], [726.5, 3862.8], [669.0, 3862.5]], material: 'concrete', colour: '#cbc7bd', holes: [[[673.81, 3812.76], [702.19, 3811.82], [702.84, 3831.33], [674.46, 3832.26]]], driveable: true },
  { poly: [[671.5, 3806.0], [676.5, 3805.8], [676.6, 3812.4], [671.7, 3812.6]], material: 'kerb', colour: '#a59b8a' },
];

export function finishCorridorFronts(course) {
  if (!course || course.corridorFrontsFinished) return course;
  const fitted = (course.buildings ?? []).some((b) => corridorPhotoIds.includes(b.id) && b.fit?.streetReference);
  if (!fitted) return course;
  course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...CORRIDOR_TREE_EXCLUSIONS];
  course.features = { ...course.features,
    surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...CORRIDOR_PAVEMENT.map((row) => ({ ...row }))] };
  course.corridorFrontsFinished = true;
  return course;
}

export const corridorFrontsPass = {
  name: 'Locust Street commercial corridor and the industrial park',
  fit(b) { return corridorPhotoFit(b); },
  finish(course) { finishCorridorFronts(course); },
};

// The site kit, shared with the other photo-fitted business modules.
export { bayRecess, frame, grid, group, rectShop, windowOn, doorOn, rollUpOn, overheadOn, boardOn, freeBoard, fpost, disk, site, glass, wallPoly, shrub };
