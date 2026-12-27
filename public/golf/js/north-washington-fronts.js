// North Washington Street businesses from Springhill to Clay, and Advance
// Auto Parts on the south corridor, fitted to Chillicothe Street References.
// The first view listed for each site is the principal one. Every fit keeps
// the measured footprint, roof parts, front, door and venue. The elevations
// go to the Industrial Road site renderer as data (industrialSite with
// district 'street-view'): faces in world metres, y above the site floor.
// Edges run so that d (the right-hand side of a -> b) faces out; u runs from
// the viewer's left while facing the wall.
import { ShapeUtils, Vector2 } from 'three';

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
/** Plan ring ordered so each edge's right-hand side is outside. */
const outward = (poly) => (shoelace(poly) > 0 ? [...poly].reverse() : poly);

/** An elevation along a -> b: p(u, y, d) with d out to the right of travel. */
export function frame(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
  return { L, a, b, t: [tx, 0, tz], n: [-tz, 0, tx], p: (u, y, d = 0) => [a[0] + tx * u - tz * d, y, a[1] + tz * u + tx * d] };
}
/** The elevation of one plan direction, starting at a point: heading in radians, 0 = east, pi/2 = south. */
const toward = (a, heading, L = 1) => frame(a, [a[0] + L * Math.cos(heading), a[1] + L * Math.sin(heading)]);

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
  /** A painted label; ink on the face behind it. */
  label(f, u, y, w, h, d, text, ink, extra = {}) {
    const { p } = f;
    this.labels.push({ text, ink, ...extra, corners: [p(u, y, d), p(u + w, y, d), p(u + w, y + h, d), p(u, y + h, d)] });
    return this;
  }
  /** Horizontal plan polygon at height y, facing up or down. */
  slab(poly, y, c, m = 'PLAIN', n = UP) {
    const shape = poly.map(([x, z]) => new Vector2(x, z));
    for (const tri of ShapeUtils.triangulateShape(shape, [])) this.face(tri.map((i) => [poly[i][0], y, poly[i][1]]), c, m, n);
    return this;
  }
  /** Outer walls of a plan ring between y0 and y1. */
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
  /** Square post or pole centred on a plan point. */
  post(x, z, w, y0, y1, c, m = 'PLAIN', top = true) {
    const h = w / 2;
    return this.prism([[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]], y0, y1, c, m, { top });
  }
  /** Plain coping strip along the top of each wall. */
  coping(poly, y, h, c, out = 0.06) {
    const ring = outward(poly);
    ring.forEach((a, i) => { const f = frame(a, ring[(i + 1) % ring.length]); if (f.L > 0.05) this.quad(f, -out, y - h, f.L + 2 * out, h, out, c); });
    return this;
  }
  /** One wall with openings [u, w, h] from the floor; bands [y, h, colour] run across the piers. */
  facade(f, y0, y1, c, m, openings = [], bands = [], from = 0, to = f.L) {
    let u = from;
    const pier = (a, b) => {
      if (b - a < 0.01) return;
      this.quad(f, a, y0, b - a, y1 - y0, 0, c, m);
      for (const [y, h, colour] of bands) this.quad(f, a, y, b - a, h, 0.012, colour, m);
    };
    for (const [ou, w, h] of [...openings].sort((a, b) => a[0] - b[0])) {
      pier(u, ou);
      this.quad(f, ou, h, w, y1 - h, 0, c, m);
      if (y0 < 0) this.quad(f, ou, y0, w, -y0, 0, c, m);
      u = ou + w;
    }
    pier(u, to);
    return this;
  }
  /** Recess behind an opening: jambs, ceiling and, unless null, a back wall. */
  bay(f, u, w, h, depth, c, m, { back = '#3b3e40', ceiling = '#8f918e' } = {}) {
    const { p, t } = f;
    this.face([p(u, -0.3, 0), p(u, -0.3, -depth), p(u, h, -depth), p(u, h, 0)], c, m, t);
    this.face([p(u + w, -0.3, -depth), p(u + w, -0.3, 0), p(u + w, h, 0), p(u + w, h, -depth)], c, m, neg(t));
    this.face([p(u, h, 0), p(u + w, h, 0), p(u + w, h, -depth), p(u, h, -depth)], ceiling, 'PLAIN', DOWN);
    if (back) this.quad(f, u, -0.3, w, h + 0.3, -depth, back, 'PLAIN');
    return this;
  }
  /** Hip roof over a plan rectangle, eaves at y0 and the ridge (or apex) at y1. */
  hip(x0, z0, x1, z1, y0, y1, c, m, soffit = null) {
    const r = Math.min(x1 - x0, z1 - z0) / 2, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
    const [a, b] = x1 - x0 >= z1 - z0 ? [[x0 + r, y1, zc], [x1 - r, y1, zc]] : [[xc, y1, z0 + r], [xc, y1, z1 - r]];
    const e = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    const alongX = x1 - x0 >= z1 - z0;
    this.face(alongX ? [e[0], e[1], b, a] : [e[0], e[1], a], c, m, [0, 1, -1]);
    this.face(alongX ? [e[2], e[3], a, b] : [e[2], e[3], b], c, m, [0, 1, 1]);
    this.face(alongX ? [e[3], e[0], a] : [e[3], e[0], a, b], c, m, [-1, 1, 0]);
    this.face(alongX ? [e[1], e[2], b] : [e[1], e[2], b, a], c, m, [1, 1, 0]);
    if (soffit) this.face(e, soffit, 'PLAIN', DOWN);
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
export const group = (options) => new Group(options);
/** Rectangle in plan: centre, half sizes along and across a heading. */
export function rect([x, z], along, across, heading = 0) {
  const c = Math.cos(heading), s = Math.sin(heading);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + c * along * i - s * across * j, z + s * along * i + c * across * j]);
}
/** Rounded plan rectangle between two corners. */
function rounded([x0, z0], [x1, z1], r, n = 3) {
  const pts = [];
  for (const [cx, cz, a0] of [[x1 - r, z0 + r, -Math.PI / 2], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, Math.PI / 2], [x0 + r, z0 + r, Math.PI]])
    for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return pts;
}
const glass = (tint = 0.2) => [0, 0, tint];

// ---------------------------------------------------------------------------
// Hy-Vee Gas, 1000 N Washington (857). Cream canopy with rounded corners and a
// grooved fascia carrying the red Hy-Vee mark, grey columns, three pump
// islands on red curbs; the Fast & Fresh kiosk behind it has split-face block
// walls, a smooth cream west end, a cream fascia band and two ice
// merchandisers. Price pylon at the north-east corner of the lot.
function hyVeeGas() {
  const cream = '#ebe5d5', block = '#b39c80', stucco = '#e3dccb', grey = '#8d9294', red = '#b8322b';
  const top = 4.15, under = 4.75, lid = 5.95;
  const kiosk = [[87.7, 1055.7], [104.3, 1055.8], [104.3, 1058.4], [104.7, 1058.4], [104.7, 1073.3], [105.2, 1073.3],
    [105.1, 1076.5], [88.2, 1076.4], [88.2, 1068.8], [83.9, 1068.8], [83.9, 1066.5], [87.6, 1066.5]];
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  shell.slab(kiosk, top, '#9c9d9a', 'MEMBRANE');
  far.walls(kiosk, -0.7, top, block, 'BLOCK');
  near.walls(kiosk, -0.7, top - 1.1, block, 'BLOCK').walls(kiosk, top - 1.1, top, cream, 'STUCCO');
  near.coping(kiosk, top + 0.12, 0.2, '#d9d3c3');
  // North face, east to west: storefront glass, block with ice boxes, cream west end with a steel door.
  const north = frame([104.3, 1055.8], [87.7, 1055.7]);
  near.box(north, 0.7, 0, 5.2, 2.75, 0.05, 0.05, '#3e4347', 'PLAIN', { top: false });
  for (let i = 0; i < 4; i++) near.quad(north, 0.82 + i * 1.27, 0.35, 1.16, 2.28, 0.06, glass(0.18 + i * 0.07), 'GLASS');
  near.box(north, 5.95, 0, 5.6, 0.32, 0.04, 0.04, '#857262', 'BLOCK');
  for (const u of [6.15, 8.3]) {
    near.box(north, u, 0, 1.95, 1.95, 0.85, 0.82, '#eef0ee', 'PLAIN');
    near.quad(north, u + 0.12, 0.25, 0.8, 1.45, 0.86, '#c9cfd2', 'PLAIN').quad(north, u + 1.03, 0.25, 0.8, 1.45, 0.86, '#c9cfd2', 'PLAIN');
    near.box(north, u + 0.62, 1.95, 0.7, 0.3, 0.6, 0.12, '#2c5aa6', 'PLAIN');
    near.label(north, u + 0.65, 1.98, 0.64, 0.24, 0.61, 'ICE', '#ffffff');
  }
  near.box(north, 10.5, 0, 1.15, 1.35, 1.05, 1.0, '#2c64b5', 'PLAIN');
  near.quad(north, 11.85, -0.6, 4.8, top - 1.1 + 0.6, 0.012, stucco, 'STUCCO');
  near.box(north, 14.1, 0, 1.0, 2.15, 0.06, 0.06, '#9ea3a4', 'PLAIN', { top: false });
  near.box(north, 0, top - 1.1, north.L, 0.08, 0.1, 0.1, '#cfc7b4', 'PLAIN');
  near.label(north, 3.6, top - 0.4, 1.8, 0.34, 0.02, 'Hy-Vee', red);
  near.label(north, 1.6, top - 1.08, 5.8, 0.72, 0.02, 'Fast & Fresh', '#5da23a');
  // South face toward the Hy-Vee lot: the entrance, block wall and ice boxes.
  const south = frame([88.2, 1076.4], [105.1, 1076.5]);
  near.box(south, 9.6, 0, 6.2, 2.75, 0.05, 0.05, '#3e4347', 'PLAIN', { top: false });
  for (let i = 0; i < 5; i++) near.quad(south, 9.72 + i * 1.2, 0.35, 1.1, 2.28, 0.06, glass(0.22 + i * 0.05), 'GLASS');
  for (const u of [5.4, 7.45]) near.box(south, u, 0, 1.95, 1.95, 0.85, 0.82, '#eef0ee', 'PLAIN');
  near.quad(south, -0.05, -0.6, 4.6, top - 1.1 + 0.6, 0.012, stucco, 'STUCCO');
  near.label(south, 8.1, top - 0.4, 1.8, 0.34, 0.02, 'Hy-Vee', red);
  near.label(south, 6.1, top - 1.08, 5.8, 0.72, 0.02, 'Fast & Fresh', '#5da23a');
  // West entry nub, the mapped door.
  const west = frame([83.9, 1066.5], [83.9, 1068.8]);
  near.box(west, 0.35, 0, 1.6, 2.3, 0.05, 0.05, '#9ea3a4', 'PLAIN', { top: false });
  near.quad(west, 0.5, 0.25, 1.3, 1.9, 0.06, glass(0.3), 'GLASS');
  // Canopy: deck, grooved fascia, soffit lights and the Hy-Vee marks.
  const deck = rounded([104.7, 1058.4], [126.8, 1073.3], 1.1), plain = rect([115.75, 1065.85], 11.05, 7.45);
  far.walls(plain, under, lid, cream, 'PLAIN').slab(plain, lid, '#d8d6cf', 'MEMBRANE').slab(plain, under, '#f0ece2', 'PLAIN', DOWN);
  near.walls(deck, under, lid, cream, 'PLAIN').slab(deck, lid, '#d8d6cf', 'MEMBRANE').slab(deck, under, '#f0ece2', 'PLAIN', DOWN);
  const ring = outward(deck);
  ring.forEach((a, i) => {
    const f = frame(a, ring[(i + 1) % ring.length]);
    if (f.L > 0.05) near.quad(f, 0, under + 0.55, f.L, 0.1, 0.015, '#b9b6ad');
  });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const x = 107.6 + i * 5.4, z = 1061.4 + j * 4.45;
    near.slab(rect([x, z], 0.28, 0.28), under - 0.01, '#fffbe8', 'PORCH_LAMP', DOWN);
  }
  for (const [a, b] of [[[121.8, 1058.4], [109.5, 1058.4]], [[126.8, 1071.2], [126.8, 1060.5]], [[109.5, 1073.3], [121.8, 1073.3]]]) {
    const f = frame(a, b);
    near.label(f, f.L / 2 - 1.55, under + 0.12, 3.1, 0.95, 0.03, 'HyVee', '#c8282b', { halo: '#f4efe4' });
  }
  // Islands with two dispensers and two columns each.
  const islands = group({ near: true });
  for (const x of [109.6, 115.75, 121.9]) {
    islands.prism(rect([x, 1065.85], 0.7, 4.6, 0), -0.3, 0.17, '#c3382e', 'CONCRETE');
    for (const z of [1062.0, 1069.7]) {
      islands.post(x, z, 0.42, -0.2, under, grey, 'METAL', false);
      islands.prism(rect([x, z], 0.16, 0.16), 0.17, 1.0, '#e0b52c', 'PLAIN');
    }
    for (const z of [1064.4, 1067.3]) {
      const f = toward([x, z - 0.55], Math.PI / 2, 1.1);
      for (const side of [-1, 1]) {
        const g = side > 0 ? f : frame(f.b, f.a);
        islands.box(g, 0, 0.17, 1.1, 1.85, 0.28, 0.28, '#d8dbd9', 'PLAIN', { back: false, top: side > 0 });
        islands.quad(g, 0.2, 1.05, 0.7, 0.5, 0.29, '#2d3438').quad(g, 0, 1.78, 1.1, 0.24, 0.29, '#3f8f45');
        islands.label(g, 0.15, 1.79, 0.8, 0.22, 0.3, 'Hy-Vee', '#ffffff');
      }
    }
  }
  // Price pylon: Fast & Fresh cabinet over regular, premium and diesel panels.
  const pylon = group({ near: true, at: [130.4, 1042.5] });
  const fp = frame([129.5, 1042.5], [131.3, 1042.5]), bp = frame([131.3, 1042.5], [129.5, 1042.5]);
  for (const x of [129.75, 131.05]) pylon.post(x, 1042.5, 0.2, -0.2, 1.7, '#2f3337', 'METAL');
  pylon.box(fp, -0.05, 1.7, 1.9, 5.7, 0.2, 0.4, '#262b2e', 'PLAIN', { bottom: true, back: true });
  for (const f of [fp, bp]) {
    pylon.label(f, 0.05, 6.35, 1.7, 0.75, 0.21, 'Fast & Fresh', '#7cc142');
    const rows = [['REGULAR', '3.59', '#e3352c'], ['PREMIUM', '4.49', '#e3352c'], ['DIESEL', '3.69', '#55c24b']];
    rows.forEach(([name, price, ink], i) => {
      const y = 5.6 - i * 1.3;
      pylon.quad(f, 0.1, y, 1.7, 0.38, 0.205, name === 'DIESEL' ? '#2f8a3a' : '#a22a24');
      pylon.label(f, 0.15, y + 0.03, 1.6, 0.32, 0.21, name, '#ffffff');
      pylon.label(f, 0.15, y - 0.85, 1.6, 0.8, 0.21, price, ink);
    });
  }
  return { floorAt: [96, 1057], step: 0.1, groups: [shell.data(), far.data(), near.data(), islands.data(), pylon.data()] };
}

// ---------------------------------------------------------------------------
// Prenger's Quick Lube & Laser Wash, 1208 N Washington (817). Split-face block
// with darker block courses under a deep blue ribbed fascia. From the south:
// the taller open bay, three self-serve wash bays open through to the trees,
// two automatic bays with raised white doors and red Doors Open Automatically
// placards, the office bump-out with 1208 over its door, then three quick-lube
// bays stocked with shelving. Vacuum stands and pay pedestals on the apron;
// the Prenger's pole sign with its message board stands by the street.
function prengers() {
  const blockC = '#a59c8d', band = '#77716a', blue = '#2a58a8', top = 4.65, lintel = 3.5;
  const poly = [[96.3, 1022.4], [93.6, 1022.4], [93.7, 1029.8], [106.1, 1029.7], [105.9, 999], [108.2, 999],
    [108.1, 993.2], [104.9, 993.2], [104.8, 978.8], [95.9, 978.9]];
  const tall = [[93.6, 1022.4], [106.0, 1022.4], [106.1, 1029.7], [93.7, 1029.8]];
  const shell = group(), far = group({ far: true }), near = group({ near: true }), kit = [];
  far.walls(poly, -1.8, top, blockC, 'BLOCK').slab(poly, top, '#8f908d', 'MEMBRANE');
  far.walls(tall, top, 6.15, blue, 'METAL').slab(tall, 6.15, '#8f908d', 'MEMBRANE');
  near.slab(poly, top, '#8f908d', 'MEMBRANE').prism(tall, top - 0.2, 6.15, blue, 'METAL', { topColour: '#8f908d', topMat: 'MEMBRANE' });
  const bands = [[1.25, 0.2, band], [2.5, 0.2, band]];
  // East front, south to north along the main wall.
  const east = frame([106.1, 1029.7], [105.9, 999]);
  const wash = [[7.7, 3.6, 3.1], [12.5, 3.6, 3.1], [17.3, 3.6, 3.1]], auto = [[22.2, 3.0, 3.0], [26.8, 3.0, 3.0]];
  near.facade(east, -0.6, lintel, blockC, 'BLOCK', [[0.7, 4.3, 4.1], ...wash, ...auto], bands, 7.3);
  near.facade(east, -0.6, 4.7, blockC, 'BLOCK', [[0.7, 4.3, 4.1]], bands, 0, 7.3);
  near.quad(east, 7.3, lintel, east.L - 7.3, top - lintel + 0.1, 0.05, blue, 'METAL');
  near.quad(east, -0.05, 4.7, 7.4, 1.45, 0.05, blue, 'METAL');
  // Inside the bays it is dark (2237), and the openings read as dark from afar too.
  const shade = '#3f3b35', dim = { ceiling: '#2c2b28' };
  near.bay(east, 0.7, 4.3, 4.1, 11.5, shade, 'BLOCK', { back: '#38342e', ...dim });
  for (const [u, w, h] of wash) near.bay(east, u, w, h, 9.7, shade, 'BLOCK', { back: null, ...dim });
  for (const [u, w, h, c] of [[0.7, 4.3, 4.1, '#3f3b35'], ...wash.map(r => [...r, '#3c4034']), ...auto.map(r => [...r, '#33373a'])]) far.quad(east, u, -0.3, w, h + 0.3, 0.03, c);
  for (const [u, w, h] of auto) {
    near.bay(east, u, w, h, 6, '#33312e', 'BLOCK', { back: '#1f2224', ...dim });
    near.quad(east, u, h - 0.62, w, 0.62, -0.12, '#eef0ee', 'SECTIONAL_GARAGE');
    near.quad(east, u + 0.15, h + 0.08, w - 0.3, 0.3, 0.02, '#f6f4f0');
    near.label(east, u + 0.18, h + 0.1, w - 0.36, 0.26, 0.03, 'Doors Open Automatically', '#c8262b');
  }
  for (const u of [3.1, 15.0, 25.4]) near.box(east, u, top - 0.75, 0.42, 0.3, 0.3, 0.25, '#6c6f70');
  // West back wall: the wash bays open through.
  const west = frame([95.9, 978.9], [96.3, 1022.4]);
  const through = wash.map(([u, w, h]) => [43.5 - (u + w) + 0.8, w, h]);
  near.facade(west, -1.8, lintel, blockC, 'BLOCK', through, bands);
  near.quad(west, 0, lintel, west.L, top - lintel + 0.1, 0.05, blue, 'METAL');
  // Office bump-out with the address over its door, the counter window and a poster.
  const office = frame([108.2, 999], [108.1, 993.2]);
  near.facade(office, -0.6, lintel, blockC, 'BLOCK', [], bands);
  near.quad(office, -0.05, lintel, office.L + 0.1, top + 0.3 - lintel, 0.05, blue, 'METAL');
  for (const [a, b] of [[[105.9, 999], [108.2, 999]], [[108.1, 993.2], [104.9, 993.2]]]) {
    const f = frame(a, b);
    near.facade(f, -0.6, lintel, blockC, 'BLOCK', [], bands).quad(f, 0, lintel, f.L, top + 0.3 - lintel, 0.05, blue, 'METAL');
  }
  near.box(office, 0.6, 0.9, 0.75, 1.3, 0.04, 0.04, '#b8262a').quad(office, 0.66, 0.96, 0.63, 1.18, 0.045, '#f1ede4');
  near.box(office, 2.0, 0.95, 1.1, 1.1, 0.05, 0.05, '#e9e9e4', 'PLAIN', { top: false }).quad(office, 2.07, 1.02, 0.96, 0.96, 0.06, glass(0.3), 'GLASS');
  near.box(office, 3.75, 0, 1.0, 2.15, 0.05, 0.05, '#e9e9e4', 'PLAIN', { top: false }).quad(office, 3.85, 0.1, 0.8, 1.95, 0.06, glass(0.45), 'GLASS');
  // Quick-lube bays to the north, stocked shelving at the back.
  const lube = frame([104.9, 993.2], [104.8, 978.8]), lubes = [[2.2, 2.8, 2.9], [5.7, 3.0, 2.9], [9.8, 3.0, 2.9]];
  near.facade(lube, -1.8, lintel, blockC, 'BLOCK', lubes, bands);
  near.quad(lube, -0.05, lintel, lube.L + 0.1, top - lintel + 0.1, 0.05, blue, 'METAL');
  for (const [u, w, h] of lubes) {
    near.bay(lube, u, w, h, 6.5, '#35332f', 'BLOCK', { back: '#212426', ...dim }); far.quad(lube, u, -0.3, w, h + 0.3, 0.03, '#33373a');
    for (const [y, c] of [[0.5, '#b33b2e'], [1.2, '#3f6fb0'], [1.9, '#c9a43b']]) near.quad(lube, u + 0.3, y, w - 0.6, 0.5, -6.45, c);
  }
  near.box(lube, 0.7, top - 0.75, 0.42, 0.3, 0.3, 0.25, '#6c6f70');
  // North and south ends and the tall bay's upper wall.
  for (const [a, b] of [[[104.8, 978.8], [95.9, 978.9]], [[93.7, 1029.8], [106.1, 1029.7]], [[96.3, 1022.4], [93.6, 1022.4]], [[93.6, 1022.4], [93.7, 1029.8]]]) {
    const f = frame(a, b);
    near.facade(f, -1.8, lintel, blockC, 'BLOCK', [], bands).quad(f, 0, lintel, f.L, top - lintel + 0.1, 0.05, blue, 'METAL');
  }
  // Apron kit: two vacuum stands, two pay pedestals.
  for (const [x, z] of [[110.2, 1024.2], [110.2, 1014.0]]) {
    const g = group({ near: true, at: [x, z] }), f = toward([x, z - 0.8], Math.PI / 2, 1.6);
    g.box(f, 0, -0.2, 1.6, 0.62, 0.45, 0.9, '#b2ab9f', 'BLOCK', { back: true });
    g.post(x - 0.05, z - 0.4, 0.42, 0.42, 2.0, '#b9bec0', 'METAL').post(x - 0.05, z + 0.4, 0.42, 0.42, 2.0, '#b9bec0', 'METAL');
    g.box(f, 0.25, 1.1, 0.3, 0.45, 0.48, 0.05, '#2b5fb4', 'PLAIN', { top: false, sides: false });
    kit.push(g);
  }
  for (const [x, z] of [[110.0, 1008.3], [110.0, 1003.4]]) {
    const g = group({ near: true, at: [x, z] }), f = toward([x + 0.45, z - 0.4], Math.PI / 2, 0.8);
    g.box(f, 0, -0.2, 0.8, 1.7, 0.45, 0.9, '#b8b1a4', 'BLOCK', { back: true });
    g.quad(f, 0.12, 0.85, 0.56, 0.55, 0.46, '#dfe7ef').quad(f, 0.2, 1.0, 0.4, 0.3, 0.47, '#3a7cc8');
    kit.push(g);
  }
  // Pole sign: Prenger's cabinet over the message board, on a blue pole.
  const sign = group({ near: true, at: [126.9, 977.4] });
  sign.post(126.9, 977.4, 0.3, -0.2, 4.5, '#2756a8', 'METAL');
  const sf = frame([125.9, 977.4], [127.9, 977.4]), sb = frame([127.9, 977.4], [125.9, 977.4]);
  sign.box(sf, 0, 4.45, 2.0, 1.65, 0.2, 0.4, '#2756a8', 'PLAIN', { back: true, bottom: true });
  sign.box(sf, 0.1, 3.0, 1.8, 1.45, 0.18, 0.36, '#1d1f24', 'PLAIN', { back: true, bottom: true });
  for (const f of [sf, sb]) {
    sign.quad(f, 0.06, 4.51, 1.88, 1.53, 0.205, '#f5f3ee');
    sign.label(f, 0.1, 5.4, 1.8, 0.6, 0.21, "Prenger's", '#c3262c', { halo: '#f5f3ee' });
    sign.label(f, 0.15, 5.0, 1.7, 0.38, 0.21, 'QUICK LUBE', '#1f4f9c');
    sign.label(f, 0.15, 4.6, 1.7, 0.38, 0.21, 'LASER WASH', '#1f4f9c');
    sign.label(f, 0.2, 3.8, 1.6, 0.55, 0.185, 'IN & OUT', '#f4f1e8');
    sign.label(f, 0.2, 3.15, 1.6, 0.5, 0.185, 'OIL CHANGES', '#f4f1e8');
  }
  return { floorAt: [105.5, 1000], step: 0.03, groups: [shell.data(), far.data(), near.data(), ...kit.map((g) => g.data()), sign.data()] };
}

// ---------------------------------------------------------------------------
// Dollar General, 1100 block (771). Brown ribbed metal over a cream base on
// the east front; the entrance sits under a brown canopy with the yellow
// DOLLAR GENERAL board above it, merchandise racks and ice chests along the
// walk. Beige metal on the other three sides. Yellow pole sign by the street.
// The mapped door moves north-to-south along the same wall to the entrance
// seen in 2244 and 2246.
function dollarGeneral() {
  const poly = [[76.8, 955], [76.2, 916.3], [98.7, 915.9], [99.3, 954.6]];
  const top = 6.3, brown = '#5c4b3f', cream = '#ddd2bd', beige = '#d4c8aa';
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  shell.slab(poly, top, '#9a9a96', 'MEMBRANE');
  far.walls(poly, -2.0, top, beige, 'METAL');
  const east = frame([99.3, 954.6], [98.7, 915.9]);
  near.quad(east, 0, -2.0, east.L, 5.3, 0, cream, 'STUCCO').quad(east, 0, 3.3, east.L, top - 3.3, 0, brown, 'METAL');
  near.box(east, -0.05, top - 0.15, east.L + 0.1, 0.18, 0.06, 0.06, '#4a3d33');
  for (const [a, b] of [[[98.7, 915.9], [76.2, 916.3]], [[76.2, 916.3], [76.8, 955]], [[76.8, 955], [99.3, 954.6]]]) {
    const f = frame(a, b);
    near.quad(f, 0, -2.0, f.L, top + 2.0, 0, beige, 'METAL').box(f, -0.05, top - 0.15, f.L + 0.1, 0.18, 0.06, 0.06, '#b7ab8f');
  }
  // Entrance: glazed front and doors, poster band, canopy and the board.
  near.box(east, 15.4, 0, 5.8, 2.95, 0.05, 0.05, '#2f3133', 'PLAIN', { top: false });
  for (let i = 0; i < 4; i++) near.quad(east, 15.5 + i * 1.42, 0.08, 1.34, 2.1, 0.06, glass(0.25 + i * 0.06), 'GLASS');
  const posters = ['#2f8f3f', '#d43a2a', '#f1c232', '#2f8f3f', '#d43a2a', '#3b6fc0'];
  posters.forEach((c, i) => near.quad(east, 15.5 + i * 0.94, 2.25, 0.86, 0.6, 0.06, c));
  near.label(east, 17.4, 2.3, 1.9, 0.5, 0.07, 'FLAVOR', '#fff6d0');
  near.box(east, 13.2, 3.25, 10.6, 0.55, 1.7, 1.7, brown, 'METAL', { bottom: true });
  near.box(east, 14.0, 4.1, 9.8, 1.45, 0.12, 0.1, '#2a2a28').quad(east, 14.08, 4.18, 9.64, 1.29, 0.125, '#f4cf1c');
  near.label(east, 14.3, 4.25, 9.2, 1.15, 0.13, 'DOLLAR GENERAL', '#1d1d1b');
  for (const u of [13.4, 23.6]) near.box(east, u, 0, 0.12, 3.25, 0.18, 0.12, '#4a3d33');
  // Sidewalk merchandise: ice chests, yellow racks, then seasonal racks north of the door.
  for (const u of [5.6, 7.0]) {
    near.box(east, u, 0, 1.3, 1.25, 0.9, 0.8, '#eef1f2', 'PLAIN', { back: true });
    near.quad(east, u + 0.1, 0.85, 1.1, 0.3, 0.91, '#2c63b3').label(east, u + 0.2, 0.86, 0.9, 0.28, 0.92, 'ICE', '#ffffff');
  }
  for (const [u, w, c] of [[9.2, 2.6, '#e0b42e'], [24.6, 1.7, '#d64a3a'], [26.8, 2.2, '#e0b42e'], [30.5, 2.8, '#4c8fd6'], [34.0, 1.6, '#c9c4b8']])
    near.box(east, u, 0, w, 1.4, 1.1, 0.75, c, 'PLAIN', { back: true });
  // Pole sign at the lot entrance.
  const sign = group({ near: true, at: [123.5, 957.7] }), sf = frame([121.2, 957.7], [125.8, 957.7]), sb = frame([125.8, 957.7], [121.2, 957.7]);
  sign.post(123.5, 957.7, 0.42, -0.2, 4.9, '#222324', 'METAL');
  sign.box(sf, -0.05, 4.9, 4.7, 2.2, 0.22, 0.44, '#222324', 'PLAIN', { back: true, bottom: true });
  for (const f of [sf, sb]) {
    sign.quad(f, 0.08, 5.02, 4.44, 1.96, 0.225, '#f4cf1c');
    sign.label(f, 0.3, 6.0, 3.9, 0.9, 0.23, 'DOLLAR', '#1d1d1b');
    sign.label(f, 0.3, 5.1, 3.9, 0.9, 0.23, 'GENERAL', '#1d1d1b');
  }
  return { floorAt: [99.0, 936.5], step: 0.15, groups: [shell.data(), far.data(), near.data(), sign.data()] };
}

// ---------------------------------------------------------------------------
// Hicks Home Town Drive-In, 1301 N Washington (800). Dark log-sided order
// building under a green standing-seam hip roof with a log-clad box on the
// ridge; green hip-roofed carhop canopies on brown posts run the length of
// both sides and reach out toward the street, with menu boards on the posts.
// A timber gazebo with picnic tables fills the notch in the front between the
// canopies, behind the cream Hicks Home Town Drive-In sign and its board.
function hicks() {
  const log = '#5b3c2a', green = '#46684f', post = '#4b3323', white = '#eeebe2';
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  const body = [[165, 972.3], [186.5, 972.3], [186.5, 978.5], [165, 978.5]];
  far.walls(body, -0.6, 3.0, log, 'WOOD').hip(164.7, 972.0, 186.8, 978.8, 3.0, 4.6, green, 'METALROOF');
  near.walls(body, -0.6, 3.0, log, 'WOOD').hip(164.6, 971.9, 186.9, 978.9, 3.0, 4.9, green, 'METALROOF', white);
  near.prism([[171, 973.8], [181, 973.8], [181, 977], [171, 977]], 3.9, 5.2, log, 'WOOD', { topColour: green, topMat: 'METALROOF' });
  for (const [x0, z0, x1, z1, outer] of [[157.4, 966.0, 186.8, 972.3, 966.5], [157.7, 978.5, 186.8, 984.1, 983.6]]) {
    far.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 2.7, 3.2, white, 'PLAIN', { topColour: green, topMat: 'METALROOF' });
    near.hip(x0, z0, x1, z1, 2.95, 4.35, green, 'METALROOF', white);
    near.walls([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 2.75, 2.95, white, 'PLAIN');
    const inner = outer < 975 ? z1 - 0.3 : z0 + 0.3;
    for (let x = 158.1; x < 187; x += 4.7) {
      near.post(x, outer, 0.22, -0.3, 2.7, post, 'WOOD', false);
      const board = toward([x - 0.35, outer + (outer < 975 ? 0.13 : -0.13)], outer < 975 ? 0 : Math.PI, 0.7);
      near.box(board, 0, 0.9, 0.7, 0.95, 0.12, 0.08, '#b5302b').quad(board, 0.06, 0.97, 0.58, 0.8, 0.125, '#f2eee4');
    }
    near.post(158.1, inner, 0.22, -0.3, 2.7, post, 'WOOD', false);
  }
  // West front of the order building: two windows, the door, a neon sign.
  const west = frame([165, 972.3], [165, 978.5]);
  near.box(west, 0.7, 0.9, 1.6, 1.3, 0.05, 0.05, '#d9d2c0', 'PLAIN', { top: false }).quad(west, 0.78, 0.98, 1.44, 1.14, 0.06, glass(0.3), 'GLASS');
  near.label(west, 0.9, 1.6, 1.2, 0.4, 0.07, 'OPEN', '#ff4d3d');
  near.box(west, 2.7, 0, 1.0, 2.1, 0.05, 0.05, '#d9d2c0', 'PLAIN', { top: false }).quad(west, 2.8, 0.1, 0.8, 1.9, 0.06, glass(0.45), 'GLASS');
  near.box(west, 4.2, 0.9, 1.5, 1.3, 0.05, 0.05, '#d9d2c0', 'PLAIN', { top: false }).quad(west, 4.28, 0.98, 1.34, 1.14, 0.06, glass(0.36), 'GLASS');
  for (const [a, b] of [[[186.5, 972.3], [165, 972.3]], [[165, 978.5], [186.5, 978.5]]]) {
    const f = frame(a, b);
    for (const u of [3, 8, 13]) near.box(f, u, 0.9, 1.4, 1.2, 0.05, 0.05, '#d9d2c0', 'PLAIN', { top: false }).quad(f, u + 0.08, 0.98, 1.24, 1.04, 0.06, glass(0.4), 'GLASS');
  }
  // Gazebo and picnic tables in the front notch.
  const gazebo = group({ near: true, at: [161.4, 975.4] });
  for (const x of [158.9, 161.4, 163.9]) for (const z of [972.9, 977.9]) gazebo.post(x, z, 0.2, -0.3, 2.5, '#8b6a48', 'WOOD', false);
  gazebo.hip(158.3, 972.4, 164.5, 978.4, 2.5, 3.75, '#6f604f', 'SHINGLE', '#b89a74');
  for (const z of [974.2, 976.6]) {
    const t = toward([159.7, z], 0, 3.4);
    gazebo.box(t, 0, 0.72, 3.4, 0.06, 0.4, 0.8, '#3c7a48', 'PLAIN', { bottom: true });
    gazebo.box(t, 0, 0.42, 3.4, 0.05, 0.75, 0.25, '#3c7a48').box(t, 0, 0.42, 3.4, 0.05, -0.15, 0.25, '#3c7a48');
  }
  // Pole sign: cream Hicks cabinet with the green DRIVE-IN bar over the board.
  const sign = group({ near: true, at: [156.8, 975.3] }), sf = frame([154.5, 975.3], [159.1, 975.3]), sb = frame([159.1, 975.3], [154.5, 975.3]);
  sign.box(sf, 2.0, -0.2, 0.6, 3.8, 0.15, 0.3, '#2f5a3c', 'PLAIN', { back: true });
  sign.box(sf, 0.55, 3.6, 3.5, 1.4, 0.16, 0.32, '#1d1f22', 'PLAIN', { back: true, bottom: true });
  sign.box(sf, 0, 5.3, 4.6, 2.4, 0.18, 0.36, '#2f5a3c', 'PLAIN', { back: true, bottom: true });
  for (const f of [sf, sb]) {
    sign.quad(f, 0.1, 5.4, 4.4, 2.2, 0.185, '#ece5c8').quad(f, 0.9, 5.5, 2.8, 0.5, 0.19, '#2f6a43');
    sign.label(f, 1.5, 6.95, 1.6, 0.6, 0.195, 'Hicks', '#2f5a3c');
    sign.label(f, 0.3, 6.1, 4.0, 0.85, 0.195, 'HOME TOWN', '#2f5a3c');
    sign.label(f, 1.0, 5.52, 2.6, 0.46, 0.195, 'DRIVE-IN', '#f3efe0');
    sign.quad(f, 0.65, 3.7, 3.3, 1.2, 0.165, '#f1ede2');
    sign.label(f, 0.7, 4.3, 3.2, 0.55, 0.17, 'GET YOUR GIFT', '#d2562a');
    sign.label(f, 0.7, 3.75, 3.2, 0.5, 0.17, 'CERTIFICATES HERE!', '#d2562a');
  }
  return { floorAt: [165.5, 975.4], step: 0.08, groups: [shell.data(), far.data(), near.data(), gazebo.data(), sign.data()] };
}

// ---------------------------------------------------------------------------
// Domino's, N Washington at Hicks (816). Red brick on a stone base with a tan
// fascia band trimmed in red carrying the blue Domino's mark on the west
// front; two high windows, the carry-out door with its round logo and a
// second door. The tilted domino-tile pole sign stands in the lot island.
function dominos() {
  const brick = '#84503f', tan = '#b39a76', red = '#9c2f2b', top = 4.1;
  const poly = [[173.6, 992.9], [190.4, 992.9], [190.5, 1005.2], [173.6, 1005.2]];
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  shell.slab(poly, top, '#8e8e8a', 'MEMBRANE');
  far.walls(poly, -0.6, top, brick, 'BRICK');
  near.walls(poly, -0.6, top, brick, 'BRICK');
  const west = frame([173.6, 992.9], [173.6, 1005.2]);
  // Stone foot and dark openings under a deep tan fascia with a red edge, which stands out over the walk and turns both corners (2239).
  near.quad(west, 0, -0.6, west.L, 1.35, 0.04, '#8d8579', 'STONE');
  for (const [u, w] of [[0.95, 1.85], [3.45, 1.75]]) near.box(west, u, 1.3, w, 1.1, 0.05, 0.05, '#2d3033', 'PLAIN', { top: false }).quad(west, u + 0.07, 1.37, w - 0.14, 0.96, 0.06, glass(0.3), 'GLASS');
  for (const u of [5.95, 8.6]) near.box(west, u, 0, 1.7, 2.4, 0.05, 0.05, '#2d3033', 'PLAIN', { top: false }).quad(west, u + 0.1, 0.1, 0.72, 2.2, 0.06, glass(0.5), 'GLASS').quad(west, u + 0.88, 0.1, 0.72, 2.2, 0.06, glass(0.5), 'GLASS');
  const out = 1.25, fu = -0.3, fw = west.L + 0.6;
  for (const g of [near, far]) g.box(west, fu, 2.5, fw, 1.7, out, 2.9, tan, 'METAL', { bottom: true });
  for (const y of [2.46, 4.1]) near.box(west, fu - 0.04, y, fw + 0.08, 0.14, out + 0.05, 2.98, red, 'PLAIN', { bottom: true });
  for (const u of [fu - 0.04, fu + fw - 0.1]) near.box(west, u, 2.5, 0.14, 1.65, out + 0.05, 0.14, red, 'PLAIN');
  for (const u of [2.5, 5.75, 8.35]) { const [x, , z] = west.p(u, 0, 2.3); near.post(x, z, 0.16, -0.4, 1.05, '#e3bd4b', 'METAL'); }
  // Fascia mark (2239): the tilted tile, edged in white, and the word right beside it.
  const mark = (du, dy) => { const c = Math.cos(-0.62), k = Math.sin(-0.62); return west.p(4.15 + du * c - dy * k, 3.35 + du * k + dy * c, out + 0.03); };
  const tile = (u0, y0, u1, y1, d, colour) => near.face([mark(u0, y0), mark(u1, y0), mark(u1, y1), mark(u0, y1)].map(([x, y, z]) => [x - d, y, z]), colour);
  tile(-0.34, -0.62, 0.34, 0.62, 0, '#f4f4f1'); tile(-0.29, 0.02, 0.29, 0.57, 0.01, red); tile(-0.29, -0.57, 0.29, -0.02, 0.01, '#1f63b5');
  for (const [u, y] of [[0, 0.3], [-0.12, -0.18], [0.12, -0.42]]) tile(u - 0.07, y - 0.07, u + 0.07, y + 0.07, 0.02, '#f4f4f1');
  near.label(west, 4.85, 2.8, 3.9, 0.95, out + 0.04, "Domino's", '#1f63b5', { drawLettering(g, w, h) {
    g.font = `900 ${h * 0.98}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = this.ink; g.save(); g.translate(w / 2, h * 0.53); g.scale(w * 0.97 / Math.max(1, g.measureText(this.text).width), 1); g.fillText(this.text, 0, 0); g.restore();
  } });
  near.box(frame([173.6, 1005.2], [190.5, 1005.2]), 0.4, 2.2, 2.4, 0.4, 0.9, 0.9, red, 'PLAIN', { bottom: true });
  // Pole sign: white pole, the tilted domino tile on top.
  const pole = group({ near: true, at: [160.0, 1002.5] });
  pole.post(160.0, 1002.5, 0.26, -0.2, 6.7, '#e6e7e3', 'METAL');
  const tilt = -0.45, c = Math.cos(tilt), sn = Math.sin(tilt);
  for (const f of [frame([159.4, 1002.5], [160.6, 1002.5]), frame([160.6, 1002.5], [159.4, 1002.5])]) {
    const at = (du, dy, d) => f.p(0.6 + du * c - dy * sn, 7.7 + du * sn + dy * c, d);
    const q = (u0, y0, u1, y1, d, colour) => pole.face([at(u0, y0, d), at(u1, y0, d), at(u1, y1, d), at(u0, y1, d)], colour);
    q(-0.62, 0, 0.62, 1.05, 0.12, red);
    q(-0.62, -1.05, 0.62, 0, 0.12, '#1f63b5');
    q(-0.62, -0.03, 0.62, 0.03, 0.125, '#ffffff');
    for (const [u, y] of [[0, 0.52], [-0.28, -0.32], [0.28, -0.74]]) q(u - 0.13, y - 0.13, u + 0.13, y + 0.13, 0.125, '#ffffff');
    const edge = (u0, y0, u1, y1) => pole.face([at(u0, y0, 0.12), at(u1, y1, 0.12), at(u1, y1, 0), at(u0, y0, 0)], '#f0f0ec');
    edge(-0.62, 1.05, 0.62, 1.05); edge(0.62, -1.05, -0.62, -1.05); edge(-0.62, -1.05, -0.62, 1.05); edge(0.62, 1.05, 0.62, -1.05);
  }
  return { floorAt: [173.8, 999], step: 0.1, groups: [shell.data(), far.data(), near.data(), pole.data()] };
}

// ---------------------------------------------------------------------------
// The Movie Gallery strip, N.V. Nails and Wax (844). Long white stucco strip:
// a deep plain fascia over aluminium storefronts on a grey block base, the
// red Nails & Spa letters at the north unit, an empty sign box and the small
// HOT SHOT board further south. The old MOVIE GALLERY pylon still stands at
// the front of the lot.
function nailsStrip() {
  const poly = [[175, 1028.2], [175.2, 1066], [192.6, 1065.9], [192.4, 1028.1]];
  const top = 5.4, white = '#e9e7e0', frameC = '#3b3e40';
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  shell.slab(poly, top, '#9a9b98', 'MEMBRANE');
  far.walls(poly, -0.6, top, white, 'STUCCO');
  near.walls(poly, -0.6, top, white, 'STUCCO').coping(poly, top + 0.12, 0.2, '#d6d3ca');
  const west = frame([175, 1028.2], [175.2, 1066]);
  near.quad(west, 0, 3.35, west.L, 0.1, 0.03, '#c9c5bb');
  const units = [[0.6, 11.4, 9.2], [12.3, 21.0, 19.0], [21.8, 31.4, 23.0], [32.2, 37.3, 33.6]];
  for (const [u0, u1, door] of units) {
    near.box(west, u0, 0.45, u1 - u0, 2.85, 0.06, 0.06, frameC, 'PLAIN', { top: false });
    for (let u = u0 + 0.08; u < u1 - 0.2; u += 1.9) {
      const w = Math.min(1.8, u1 - 0.08 - u);
      if (Math.abs(u + w / 2 - door) < 1.2) continue;
      near.quad(west, u, 0.5, w, 2.7, 0.07, glass(0.2 + ((u * 7) % 5) / 12), 'GLASS');
    }
    near.box(west, door - 0.5, 0, 1.0, 2.3, 0.07, 0.07, frameC, 'PLAIN', { top: false }).quad(west, door - 0.42, 0.08, 0.84, 2.14, 0.08, glass(0.55), 'GLASS');
  }
  near.quad(west, 0, -0.6, west.L, 1.05, 0.02, '#8e9396', 'BLOCK');
  near.label(west, 5.6, 4.0, 4.2, 0.75, 0.04, 'Nails & Spa', '#c8302c');
  near.box(west, 13.5, 3.95, 5.0, 0.95, 0.1, 0.1, '#c9cbc9');
  near.box(west, 28.4, 3.9, 1.9, 0.95, 0.06, 0.06, '#f4f3ef').label(west, 28.5, 4.12, 1.7, 0.5, 0.07, 'HOT SHOT', '#2b4f9c');
  // MOVIE GALLERY pylon on its beige column, the panel below it empty.
  const pylon = group({ near: true, at: [159.3, 1060.2] });
  const pf = frame([159.3, 1061.45], [159.3, 1058.95]), pb = frame([159.3, 1058.95], [159.3, 1061.45]);
  pylon.box(pf, 0.75, -0.2, 1.0, 3.2, 0.3, 0.6, '#c7bea9', 'STUCCO', { back: true });
  pylon.box(pf, 0.2, 3.0, 2.1, 1.2, 0.2, 0.4, '#d8d6cf', 'PLAIN', { back: true, bottom: true });
  pylon.box(pf, 0, 4.3, 2.5, 2.15, 0.24, 0.48, '#b8312b', 'PLAIN', { back: true, bottom: true });
  for (const f of [pf, pb]) {
    pylon.quad(f, 0.08, 4.38, 2.34, 1.99, 0.245, '#f3efe3');
    pylon.label(f, 0.2, 5.4, 2.1, 0.8, 0.25, 'MOVIE', '#c8302c');
    pylon.label(f, 0.2, 4.55, 2.1, 0.8, 0.25, 'GALLERY', '#c8302c');
  }
  return { floorAt: [175.1, 1047], step: 0.08, groups: [shell.data(), far.data(), near.data(), pylon.data()] };
}

// ---------------------------------------------------------------------------
// American Legion Hall, 1400 N Washington (746). White ribbed metal siding
// under a low grey metal gable on the measured roof part, a tan block
// foundation that deepens toward the north, 1400 in black by the south end,
// a double-hung window with blue louvred shutters, the white steel door off
// a long railed timber ramp, two small windows (one with an AC unit).
function legionHall() {
  const poly = [[127.6, 897.4], [127.3, 861.7], [109.7, 861.8], [110, 897.6]];
  const eave = 2.71, ridge = 4.66, siding = '#eceeec', blockC = '#a39b7d', roof = '#c3c5c2';
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  const [A, B, C, D] = poly.map(([x, z]) => [x, z]);
  const Sm = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2], Nm = [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2];
  const o = 0.35, out = ([x, z], dx, dz) => [x + dx * o, z + dz * o];
  const [a, b, c, d, sm, nm] = [out(A, 1, 1), out(B, 1, -1), out(C, -1, -1), out(D, -1, 1), out(Sm, 0, 1), out(Nm, 0, -1)];
  for (const g of [far, near]) {
    g.walls(poly, -1.1, eave, siding, 'METAL');
    g.face([[A[0], eave, A[1]], [D[0], eave, D[1]], [Sm[0], ridge, Sm[1]]], siding, 'METAL', [0, 0, 1]);
    g.face([[B[0], eave, B[1]], [C[0], eave, C[1]], [Nm[0], ridge, Nm[1]]], siding, 'METAL', [0, 0, -1]);
    g.face([[a[0], eave - 0.07, a[1]], [b[0], eave - 0.07, b[1]], [nm[0], ridge, nm[1]], [sm[0], ridge, sm[1]]], roof, 'METALROOF', [1, 4, 0]);
    g.face([[c[0], eave - 0.07, c[1]], [d[0], eave - 0.07, d[1]], [sm[0], ridge, sm[1]], [nm[0], ridge, nm[1]]], roof, 'METALROOF', [-1, 4, 0]);
  }
  far.walls(poly, -3.6, -1.1, blockC, 'BLOCK');
  near.walls(poly, -3.6, -1.06, blockC, 'BLOCK');
  near.face([[a[0], eave - 0.07, a[1]], [b[0], eave - 0.07, b[1]], [c[0], eave - 0.07, c[1]], [d[0], eave - 0.07, d[1]]], '#d9dad6', 'PLAIN', DOWN);
  const east = frame(A, B);
  near.quad(east, -0.3, eave - 0.2, east.L + 0.6, 0.18, o + 0.01, '#6d7173');
  near.box(east, 0.45, 2.2, 0.25, 0.12, 0.3, 0.25, '#d9d9d4');
  // Shuttered double-hung window, the door and the two small windows.
  near.box(east, 3.65, 0.75, 0.95, 1.5, 0.05, 0.05, '#f3f3ef', 'PLAIN', { top: false }).quad(east, 3.72, 0.82, 0.81, 1.36, 0.06, [0.1, 0.2, 0.3], 'GLASS');
  near.quad(east, 3.74, 1.47, 0.77, 0.05, 0.065, '#f3f3ef');
  for (const u of [3.15, 4.65]) near.quad(east, u, 0.75, 0.45, 1.5, 0.04, '#4f6290', 'LOUVER');
  near.box(east, 10.5, 0, 0.98, 2.12, 0.05, 0.05, '#c9cac6', 'PLAIN', { top: false }).quad(east, 10.56, 0.02, 0.86, 2.04, 0.06, '#f4f4f0', 'DOOR');
  near.quad(east, 17.5, 1.2, 0.6, 0.9, 0.03, [0.1, 0.1, 0.4], 'GLASS').quad(east, 17.2, 1.2, 0.28, 0.9, 0.03, '#4f6290', 'LOUVER');
  near.quad(east, 25.5, 1.2, 0.6, 0.9, 0.03, [0.1, 0.1, 0.45], 'GLASS').box(east, 25.55, 1.15, 0.5, 0.4, 0.42, 0.4, '#d8d9d5');
  // Ramp: landing at the door, a long run south to grade, rails on posts.
  const deck = '#9d8f7b';
  near.box(east, 9.9, -0.16, 2.4, 0.16, 1.65, 1.6, deck, 'WOOD', { bottom: true });
  near.face([east.p(3.0, -1.05, 1.45), east.p(9.9, 0, 1.45), east.p(9.9, 0, 0.15), east.p(3.0, -1.05, 0.15)], deck, 'WOOD', UP);
  for (const dd of [0.12, 1.5]) for (const n of [east.n, neg(east.n)]) {
    near.face([east.p(3.0, -0.2, dd), east.p(9.9, 0.85, dd), east.p(9.9, 0.95, dd), east.p(3.0, -0.1, dd)], '#a49884', 'WOOD', n);
    near.face([east.p(9.9, 0.85, dd), east.p(12.3, 0.85, dd), east.p(12.3, 0.95, dd), east.p(9.9, 0.95, dd)], '#a49884', 'WOOD', n);
  }
  for (let u = 3.2; u <= 12.3; u += 1.5) {
    const y = u < 9.9 ? -1.05 + (u - 3) * (1.05 / 6.9) : 0;
    near.box(east, u, y - 1.2, 0.1, 2.15, 1.55, 0.1, '#8f816c', 'WOOD');
  }
  return { floorAt: [127.6, 897.4], step: 1.15, groups: [shell.data(), far.data(), near.data()] };
}

// ---------------------------------------------------------------------------
// Advance Auto Parts, south N Washington (267618305). Pale block shop front
// under a tall cream ribbed-metal canopy fascia on slim posts, a red band and
// the long red board with the yellow Advance Auto Parts lettering and the
// chequered flag; poster-covered display windows and the glazed entry toward
// the north end.
function advanceAuto() {
  const poly = [[192.28, 3564.16], [192.22, 3561.45], [195.7, 3561.39], [195.23, 3537.48], [164.33, 3538.07], [164.37, 3540.52],
    [160.92, 3540.58], [161.08, 3549.07], [158, 3549.13], [158.18, 3558.67], [161.96, 3558.59], [162.09, 3564.74]];
  const top = 4.7, block = '#d6cab2', cream = '#e1dccf', red = '#c9322b';
  const shell = group(), far = group({ far: true }), near = group({ near: true });
  shell.slab(poly, top, '#9a9b98', 'MEMBRANE');
  far.walls(poly, -0.6, top, block, 'BLOCK');
  near.walls(poly, -0.6, 3.0, block, 'BLOCK').walls(poly, 3.0, top, cream, 'METAL');
  // Canopy fascia along the east front, 2.4 m deep on posts.
  const east = frame([195.7, 3561.39], [195.23, 3537.48]), depth = 2.4;
  near.box(east, -0.4, 3.0, east.L + 1.2, 3.0, depth, depth + 0.1, cream, 'METAL', { bottom: true });
  near.quad(east, -0.4, 3.0, east.L + 1.2, 0.34, depth + 0.01, red);
  for (const u of [-0.25, 5.2, 11.8, 18.6, 23.0, east.L + 0.6]) near.post(...east.p(u, 0, depth - 0.15).filter((_, i) => i !== 1), 0.1, 0, 3.0, '#d9d4c8', 'METAL', false);
  near.quad(east, 6.9, 3.55, 11.9, 1.85, depth + 0.02, red);
  near.label(east, 7.2, 3.75, 9.8, 1.4, depth + 0.03, 'Advance Auto Parts', '#f7d21e', { halo: '#2a2a2a' });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++)
    near.quad(east, 17.2 + i * 0.32, 3.9 + j * 0.32, 0.32, 0.32, depth + 0.03, (i + j) % 2 ? '#f5f5f2' : '#1c1c1c');
  // South side toward the Cenex lot (1786): painted block, a red band and the second sign board near the back.
  const south = frame([162.09, 3564.74], [192.28, 3564.16]);
  near.quad(south, 0, 2.6, south.L, top - 2.6, 0.03, '#e4dfd3', 'BLOCK').quad(south, 0, 2.6, south.L, 0.33, 0.045, red).quad(south, 2.6, 2.9, 14.4, 1.55, 0.04, red);
  near.label(south, 3.0, 3.35, 11.3, 1.05, 0.06, 'Advance Auto Parts', '#f7d21e', { drawLettering(g, w, h) {
    g.font = `italic 900 ${h * 0.95}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = h * 0.1; g.strokeStyle = '#2a2a2a'; g.fillStyle = '#f7d21e';
    g.save(); g.translate(w / 2, h * 0.53); g.scale(w * 0.96 / Math.max(1, g.measureText(this.text).width), 1); g.strokeText(this.text, 0, 0); g.fillText(this.text, 0, 0); g.restore();
  } });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) near.quad(south, 14.5 + i * 0.33, 3.35 + j * 0.35, 0.33, 0.35, 0.06, (i + j) % 2 ? '#f5f5f2' : '#1c1c1c');
  near.quad(south, 27.9, -0.1, 1.9, 2.15, 0.05, '#d9d3c4', 'DOOR'); far.quad(south, 0, 2.6, south.L, 0.33, 0.03, red);
  // Display windows covered in posters, the entry and a service door.
  near.box(east, 11.9, 0.35, 7.3, 2.55, 0.05, 0.05, '#d6d2c8', 'PLAIN', { top: false });
  for (let i = 0; i < 5; i++) {
    near.quad(east, 12.0 + i * 1.44, 0.42, 1.38, 2.4, 0.06, glass(0.3 + i * 0.05), 'GLASS');
    near.quad(east, 12.15 + i * 1.44, 0.9, 1.05, 1.3, 0.065, i % 2 ? '#f2c51e' : '#1f1f1f');
    near.label(east, 12.18 + i * 1.44, 1.3, 1.0, 0.5, 0.07, i % 2 ? 'FREE' : 'HUGE SAVINGS', i % 2 ? '#1f1f1f' : '#f2c51e');
  }
  near.box(east, 19.7, 0, 1.25, 2.4, 0.05, 0.05, '#d6d2c8', 'PLAIN', { top: false }).quad(east, 19.8, 0.08, 1.05, 2.25, 0.06, glass(0.55), 'GLASS');
  near.box(east, 1.0, 0, 1.0, 2.15, 0.04, 0.04, '#cfc8b8', 'PLAIN', { top: false });
  return { floorAt: [195.4, 3550], step: 0.08, groups: [shell.data(), far.data(), near.data()] };
}

// ---------------------------------------------------------------------------
const SITES = new Map();
/** Distance from a camera to the nearest point of a footprint outline. */
export function outlineDistance(poly, [x, z]) {
  let best = Infinity;
  poly.forEach(([ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx - x, az + t * dz - z));
  });
  return best;
}
function survey(id, street, camera, views, build, model, record = {}) {
  SITES.set(id, { street, camera, views, build, model, record });
}
survey(857, 'N Washington Street', [136.53, 1044.77], [2234, 2229, 2232], hyVeeGas, 'hy-vee-gas');
survey(817, 'N Washington Street', [136.21, 1014.85], [2237, 2238, 2246, 2229], prengers, 'prengers');
survey(771, 'N Washington Street', [135.77, 925.17], [2244, 2246, 2238, 2242], dollarGeneral, 'dollar-general',
  { door: [99.62, 936.6, -1.586] });
survey(800, 'N Washington Street', [135.85, 984.85], [2239, 2242, 2236, 2240], hicks, 'hicks-drive-in');
survey(816, 'N Washington Street', [136.21, 1014.85], [2236, 2239, 2242], dominos, 'dominos');
survey(844, 'N Washington Street', [136.53, 1044.77], [2235, 2232, 2233, 2236], nailsStrip, 'movie-gallery-strip');
survey(746, 'N Washington Street', [135.75, 895.42], [2248], legionHall, 'american-legion');
survey(267618305, 'N Washington Street', [208.92, 3543.6], [1775, 1777], advanceAuto, 'advance-auto-parts');

const built = new Map();
function siteFor(id) {
  if (!built.has(id)) {
    const s = SITES.get(id);
    built.set(id, { district: 'street-view', model: s.model, ...s.build() });
  }
  return built.get(id);
}

export const NORTH_WASHINGTON_SITES = [...SITES.keys()];

// Ground under the open canopies, bays and gazebo (the footprint ground there
// was bare), the Advance Auto Parts lots with the blue accessible stalls, and false
// LiDAR crowns along the Dollar General, strip and Advance fronts. Rows carry
// the site id so only fitted sites add theirs.
const pave = (site, poly, material = 'concrete', extra = {}) => ({ site, poly, material, ...extra });
const stall = (site, x0, x1, z, colour = '#f2efe6') => pave(site, [[x0, z - 0.06], [x1, z - 0.06], [x1, z + 0.06], [x0, z + 0.06]], 'stall-paint', { colour });
const PAVEMENT = [
  pave(857, [[104.7, 1058.4], [126.8, 1058.4], [126.8, 1073.3], [104.7, 1073.3]]),
  pave(857, [[86, 1052.6], [127.4, 1052.6], [127.4, 1058.4], [104.3, 1058.4], [104.3, 1055.7], [87.7, 1055.6], [86, 1055.6]]),
  pave(817, [[96.3, 1022.4], [93.6, 1022.4], [93.7, 1029.8], [106.1, 1029.7], [105.9, 999], [108.2, 999],
    [108.1, 993.2], [104.9, 993.2], [104.8, 978.8], [95.9, 978.9]]),
  pave(800, [[157.7, 966.3], [186.5, 966.3], [186.5, 983.8], [158, 983.8]]),
  pave(267618305, [[195.6, 3526], [204.2, 3526], [204.2, 3570], [195.6, 3570]], 'asphalt', { driveable: true }),
  pave(267618305, [[150, 3522], [195.6, 3522], [195.4, 3537.4], [150, 3537.9]], 'asphalt', { driveable: true }),
  ...[3527.5, 3530.2, 3532.9].map((z) => stall(267618305, 196.2, 201.4, z, '#3f73c9')),
];
const TREE_RETURNS = [
  [771, [100.5, 931.5, 7.1623, 2.5, 0]], [771, [100.5, 920.5, 7.1786, 2.5, 0]], [771, [100.5, 926.5, 7.1615, 2.5, 0]],
  [771, [100.5, 954.5, 6.7678, 2.5, 0]], [771, [101.5, 951.5, 6.7736, 2.5, 0]], [771, [101.5, 948.5, 6.8752, 2, 0]],
  [771, [100.5, 940.5, 7.0349, 2, 0]], [771, [95.5, 955.5, 6.3239, 2, 0]], [771, [83.5, 955.5, 6.69, 3, 0]],
  [844, [155.5, 1053.5, 9.4167, 1.5, 0]], [844, [165.5, 1072.5, 9.3571, 2, 0]],
  [267618305, [196.5, 3553.5, 5.1533, 1.5, 0]], [267618305, [167.5, 3537.5, 5.6165, 3, 0]],
];
const SOURCE = 'north-washington-fronts';

function finishNorthWashington(course) {
  const fitted = new Set((course.buildings ?? []).filter((b) => b.industrialSite?.district === 'street-view' && SITES.has(b.id)).map((b) => b.id));
  const pavement = course.features?.surveyedPavement ?? [];
  if (!fitted.size || pavement.some((row) => row.source === SOURCE)) return;
  const rows = PAVEMENT.filter((row) => fitted.has(row.site)).map(({ site, ...row }) => ({ ...row, source: SOURCE }));
  course.features = { ...course.features, surveyedPavement: [...pavement, ...rows] };
  course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...TREE_RETURNS.filter(([id]) => fitted.has(id)).map(([, tree]) => tree)];
}

export const northWashingtonPass = {
  name: 'North Washington Street businesses',
  fit(b) {
    const s = SITES.get(b?.id);
    if (!s || b.industrialSite || !Array.isArray(b.poly)) return b;
    if (outlineDistance(b.poly, s.camera) >= 39) return b;
    const streetReference = { street: s.street, camera: s.camera, views: s.views };
    return {
      ...b,
      ...s.record,
      industrialSite: siteFor(b.id),
      style: { ...b.style, source: 'seen' },
      fit: { ...b.fit, streetReference },
    };
  },
  finish: finishNorthWashington,
};
