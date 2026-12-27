// South Washington Street, both sides below Third (photos 4609 and 4611, October 2025): the steel-fronted shop
// with its walled parking court, the two low brick shops after it, and the brick house-turned-office with the white
// two-storey porch on the corner. u runs from the viewer's left along each wall, y up from the floor, in metres.
const white = 0xf0efea, pale = 0xd9d9d5, dark = 0x23282f, tan = 0xc9bfae, roofGrey = 0x6d6f72;

// Building id -> front drawn here. `height` is the main roof line; taller parapets are drawn as false fronts.
export const southFronts = new Map([
  [469810449, { south: 'steel', height: 6.2, tint: 0xa05a43, text: 'KCHI' }],
  [841279051, { south: 'lowbrick', height: 4.95, tint: 0x8c5344, text: null }],
  [86373853, { south: 'stepped', height: 5.45, tint: 0x8c5344, text: null }],
  [472827175, { south: 'insurance', height: 4.1, tint: 0xdedcd8, text: 'MEL GREGG INSURANCE' }],
  [550779756, { south: 'porch', height: 7.95, tint: 0xb55a48, text: null }],
]);

// The parking court beside the steel front: brick wall with two openings, two gate piers and a white steel arch.
const COURT = { x: 163.35, wall: [1905.7, 1912.2], pier: [1920.2, 1922.9], depth: 0.42 };
export const courtSolids = (id) => [COURT.wall, COURT.pier].map(([a, b]) => ({
  id, poly: [[COURT.x - COURT.depth, a], [COURT.x, a], [COURT.x, b], [COURT.x - COURT.depth, b]],
}));

export function buildSouthFront(ctx, f, s, elevation) {
  ({ steel, lowbrick, stepped, insurance, porch })[s.south](ctx, f, s, elevation);
}

/** Mel Gregg Insurance and JEM Aesthetics (5847, October 2025): white board siding under a blue steel mansard. */
const GREGG = (g, w, h) => {
  g.fillStyle = '#f3f3f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#b5352f'; g.beginPath(); g.moveTo(w * 0.2, h * 0.4); g.lineTo(w * 0.42, h * 0.1); g.lineTo(w * 0.53, h * 0.25); g.lineTo(w * 0.62, h * 0.15); g.lineTo(w * 0.82, h * 0.4); g.closePath(); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#23314f'; g.font = `bold ${h * 0.24}px Arial, sans-serif`; g.fillText('MEL GREGG', w / 2, h * 0.58, w * 0.86); g.font = `bold ${h * 0.17}px Arial, sans-serif`; g.fillText('INSURANCE', w / 2, h * 0.82, w * 0.8);
};
function insurance(ctx, f, s) {
  const { L, box, panel, label, face, p } = f, M = ctx.mat, blue = 0x2f5fa0, deep = 0x284f86, board = 0xeae9e4;
  panel(0, -0.35, L, 3.35, 0.03, board);
  const slope = [p(-0.1, 2.95, 0.5), p(L + 0.1, 2.95, 0.5), p(L + 0.1, 4.95, 0.05), p(-0.1, 4.95, 0.05)]; face(slope, blue, M.METALROOF, L, 1.9);
  face([p(-0.1, 4.95, 0.05), p(L + 0.1, 4.95, 0.05), p(L + 0.1, 4.05, -0.7), p(-0.1, 4.05, -0.7)], deep, M.METALROOF, L, 1);
  face([p(-0.1, 2.95, -0.7), p(-0.1, 2.95, 0.5), p(-0.1, 4.95, 0.05), p(-0.1, 4.05, -0.7)], deep); face([p(L + 0.1, 4.05, -0.7), p(L + 0.1, 4.95, 0.05), p(L + 0.1, 2.95, 0.5), p(L + 0.1, 2.95, -0.7)], deep);
  face([p(-0.1, 2.95, 0), p(L + 0.1, 2.95, 0), p(L + 0.1, 2.95, 0.5), p(-0.1, 2.95, 0.5)], 0xd9d8d2);
  if (!ctx.near) { for (const u of [0.6, 8.35]) panel(u, 0, 1.1, 2.3, 0.05, dark); for (const u of [1.7, 6.0, 11.25]) panel(u, 0.7, 0.85, 1.9, 0.05, dark); return; }
  panel(-0.1, 2.87, L + 0.2, 0.12, 0.505, deep);
  for (let u = 0.4; u < L; u += 0.41) panel(u, -0.3, 0.02, 3.25, 0.036, 0xbdbdb8);
  for (const u of [0.55, 8.35]) { panel(u, -0.05, 1.18, 2.45, 0.05, blue); f.door(u + 0.1, 0, 0.98, 2.3, 0.065, 0x3a4048); }
  for (const u of [1.8, 6.0, 11.25]) f.window(u, 0.7, 0.84, 1.95, 0.06, white, 1, 1, 0.2);
  box(2.75, 1.6, 1.3, 0.8, 0.09, 0.06, 0x3f8f96); label(2.8, 1.98, 1.2, 0.34, 0.1, 'JEM'); label(2.8, 1.66, 1.2, 0.26, 0.1, 'AESTHETICS');
  box(7.95, 1.0, 0.3, 0.38, 0.2, 0.16, 0x33373c, M.METAL, true);
  // Double-faced board on its bracket, the insurer's strip hanging below.
  const flag = (u, y, w, h, text, draw) => { const [a, b] = [p(u, 0, 2.4 - w), p(u, 0, 2.4)]; for (const [m, n, k] of [[a, b, -1], [b, a, 1]]) { const e = p(u + k * 0.205, 0, 0), o = p(u, 0, 0), dx = e[0] - o[0], dz = e[2] - o[2]; ctx.signs.push({ text, painted: true, drawLettering: draw, ink: '#f4f5f7', corners: [[m, y], [n, y], [n, y + h], [m, y + h]].map(([q, v]) => [q[0] + dx, q[1] + v, q[2] + dz]) }); } };
  box(8.93, 2.8, 0.4, 1.35, 2.4, 1.9, 0xf3f3f0, M.PLAIN, true); flag(9.13, 2.8, 1.9, 1.35, s.text, GREGG);
  box(8.93, 2.1, 0.4, 0.56, 2.4, 1.5, 0x24447c, M.PLAIN, true); flag(9.13, 2.14, 1.5, 0.48, 'PROGRESSIVE', undefined);
  box(9.08, 2.66, 0.1, 0.14, 2.2, 2.2, 0x55595e, M.METAL, true); box(9.08, 4.15, 0.06, 0.06, 2.3, 2.3, 0x55595e, M.METAL, true);
  // Steel mast on three legs and a thin pole on the roof.
  const bar = (a, b) => { for (const k of [0.04, -0.04]) { const q = [p(a[0] - k, a[1], a[2]), p(a[0] + k, a[1], a[2]), p(b[0] + k, b[1], b[2]), p(b[0] - k, b[1], b[2])]; face(q, 0x8f9498, M.METAL); } };
  for (const foot of [[7.0, 4.1, -1.6], [10.5, 4.1, -1.6], [8.7, 4.1, -3.6]]) bar(foot, [8.75, 6.1, -2.2]);
  box(8.71, 4.1, 0.08, 2.4, -2.16, 0.08, 0x8f9498, M.METAL, true); box(5.97, 4.1, 0.06, 1.7, -1, 0.06, 0x8f9498, M.METAL, true);
}

function steel(ctx, f, s, elevation) {
  const { L, box, panel, label, door } = f, M = ctx.mat, ribs = 0x6e7787, sheet = 0x9b9da6;
  for (const [u, v, top] of [[0.3, 5.6, 6.95], [5.6, 11, 6.62], [11, L, 6.24]])
    box(u, 3.8, v - u, top - 3.8, 0.1, 0.35, ribs, M.METALROOF, true);
  panel(0.3, -0.4, L - 0.3, 4.1, 0.05, sheet, M.PLAIN);
  // Side wall towards the court keeps its brick parapet, stepping down to the back.
  const north = elevation(ctx, ctx.b.poly[4], ctx.b.poly[0]);
  for (const [u, v, top] of [[north.L - 9, north.L, 7.3], [north.L - 19, north.L - 9, 6.75]])
    north.box(u, 6, v - u, top - 6, 0.02, 0.3, s.tint, M.BRICK, true);
  if (!ctx.near) return;
  panel(0.3, 3.7, L - 0.3, 0.12, 0.12, 0x9c4a48);
  for (let u = 2.4; u < L; u += 2.44) panel(u, -0.3, 0.03, 4, 0.06, 0x83858f);
  // Recessed entry beside the double-faced sign.
  panel(9.2, -0.05, 3.0, 2.62, 0.07, dark);
  door(9.55, 0, 1.05, 2.2, 0.1, 0x6b2f35);
  panel(10.9, 0.05, 1.2, 2.4, 0.1, 0x31404d, M.GLASS);
  box(6.45, 2.25, 2.6, 1.2, 0.3, 0.26, 0xf1efe9, M.PLAIN, true);
  f.face([f.p(6.55, 3.02, 0.31), f.p(8.2, 3.35, 0.31), f.p(6.55, 3.35, 0.31)], 0xb4322e);
  f.face([f.p(6.9, 2.34, 0.31), f.p(8.95, 2.34, 0.31), f.p(8.95, 2.72, 0.31)], 0xb4322e);
  label(6.75, 2.6, 2.0, 0.5, 0.33, s.text, '#2f4a42');
  for (let j = 0; j < 9; j++) north.box(north.L - 1.5 - j * 3.4, -0.4, 0.5, 6.3, 0.09, 0.1, 0x96523d, M.BRICK);
  dish(ctx, elevation, 180.5, 1927.5, 1.25);
  // Court wall, piers, coping and the arch over the drive.
  const { x, wall, pier, depth } = COURT, brick = 0xa97a58;
  const w = elevation(ctx, [x - depth, wall[0]], [x - depth, wall[1]]);
  for (const [a, b] of [[0, 1.75], [2.55, 4.05], [4.85, w.L]]) w.box(a, -0.9, b - a, 3.35, 0, depth, brick, M.VARIEGATED_BRICK, true);
  for (const a of [1.75, 4.05]) w.box(a, -0.9, 0.8, 2.05, -0.03, depth - 0.06, brick, M.VARIEGATED_BRICK, true);
  w.box(-0.06, 2.45, w.L + 0.12, 0.17, 0.07, depth + 0.14, tan, M.STONE, true);
  const g = elevation(ctx, [x - depth, pier[0]], [x - depth, pier[1]]);
  g.box(0, -0.9, g.L, 3.0, 0, depth, brick, M.VARIEGATED_BRICK, true);
  g.box(-0.06, 2.1, g.L + 0.12, 0.17, 0.07, depth + 0.14, tan, M.STONE, true);
  const gate = elevation(ctx, [x - 0.15, wall[1]], [x - 0.15, pier[0]]), G = gate.L, c = 0xe2e0da;
  gate.box(-0.3, 2.4, 0.3, 1.35, 0.08, 0.2, c, M.METAL, true);
  gate.box(G, 2.1, 0.3, 1.45, 0.08, 0.2, c, M.METAL, true);
  const bar = (u0, y0, u1, y1, t) => {
    for (const d of [0.08, -0.12]) {
      const q = [gate.p(u0, y0, d), gate.p(u1, y1, d), gate.p(u1, y1 + t, d), gate.p(u0, y0 + t, d)];
      gate.face(d > 0 ? q : q.reverse(), c);
    }
    gate.face([gate.p(u0, y0 + t, 0.08), gate.p(u1, y1 + t, 0.08), gate.p(u1, y1 + t, -0.12), gate.p(u0, y0 + t, -0.12)], c);
    gate.face([gate.p(u0, y0, -0.12), gate.p(u1, y1, -0.12), gate.p(u1, y1, 0.08), gate.p(u0, y0, 0.08)], c);
  };
  const rise = (t) => 3.55 + 0.42 * (1 - (2 * t - 1) ** 2);
  for (let i = 0; i < 10; i++) bar(i * G / 10 - (i ? 0 : 0.3), rise(i / 10), (i + 1) * G / 10 + (i > 8 ? 0.3 : 0), rise((i + 1) / 10), 0.24);
  const mid = G / 2, arc = (t) => [mid - 1.05 * Math.cos(Math.PI * t), 4.3 + 0.85 * Math.sin(Math.PI * t)];
  for (let i = 0; i < 8; i++) { const [a, b] = arc(i / 8), [h, k] = arc((i + 1) / 8); bar(a, b, h, k, 0.2); }
  for (const side of [-1, 1]) {
    const a = mid + side * 1.05, b = mid + side * 2.1;
    bar(Math.min(a, b), 4.5, Math.max(a, b), 4.5, 0.18);
    bar(b - 0.1, 3.85, b + 0.1, 3.85, 0.7);
  }
  // Clipped yews at the foot of both walls.
  hedge(w, 1.6, 4.9, 1.0, 1.15, M); hedge(g, 0.3, 3.2, 0.95, 1.1, M);
}

function hedge(f, u, v, top, depth, M) {
  f.box(u, -0.5, v - u, top + 0.5, depth + 0.12, depth, 0x3a4a2a, M.LEAF, true);
}

// A satellite dish on the roof at map point (x, z), aimed at the southern sky.
export function dish(ctx, elevation, x, z, r) {
  const f = elevation(ctx, [x - 1, z], [x + 1, z]), y = ctx.top + 1.35, tilt = 0.5;
  const at = (a, q) => f.p(1 + r * q * Math.cos(a), y + r * q * Math.sin(a), tilt * r * q * Math.sin(a) + 0.25 * q * q);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6, b = a + Math.PI / 6, tri = [at(a, 0), at(a, 1), at(b, 1)];
    f.face(tri, 0xd7d6d0); f.face([...tri].reverse().map(([x, y, z]) => [x, y - 0.03, z]), 0xb9b8b2);
  }
  f.box(0.94, ctx.top - 0.1, 0.12, 1.45, -0.1, 0.12, 0x8a8c8e, ctx.mat.METAL, true);
}

function shopWindows(f, spans, y, h, M) {
  for (const [u, v, n] of spans) {
    f.panel(u - 0.06, y - 0.06, v - u + 0.12, h + 0.12, 0.05, 0x3a3c40);
    for (let i = 0; i < n; i++) f.panel(u + (i * (v - u)) / n + 0.03, y, (v - u) / n - 0.06, h, 0.07, 0x2b3a44, M.GLASS);
    f.box(u - 0.1, y - 0.16, v - u + 0.2, 0.1, 0.12, 0.14, 0xb5aca0);
  }
}

function lowbrick(ctx, f, s, elevation) {
  const { L, box, panel, door } = f, M = ctx.mat;
  // Low grey roof behind the parapet.
  const back = -26, ridge = -13, y = 6.0;
  for (const [a, b, flip] of [[-1.2, ridge, false], [back, ridge, true]]) {
    const q = [f.p(0.3, 4.9, a), f.p(L - 0.3, 4.9, a), f.p(L - 0.3, y, b), f.p(0.3, y, b)];
    f.face(flip ? q.reverse() : q, roofGrey, M.SHINGLE, L, 12);
  }
  box(-0.02, 4.86, L + 0.04, 0.12, 0.06, 0.34, 0x9c8f84, M.STONE);
  panel(0, -0.5, L, 0.95, 0.04, 0xa8a096, M.CONCRETE);
  if (!ctx.near) return;
  shopWindows(f, [[1, 8.1, 5], [12.9, 16.7, 3], [17.9, L - 0.3, 1]], 0.95, 1.75, M);
  panel(9.6, 0, 2.3, 2.65, 0.05, dark); door(10.1, 0, 1.15, 2.3, 0.09, 0x3d3f44);
  // Half-round striped awning over the door.
  const r = 1.35, u0 = 10.75, base = 2.72;
  for (let i = 0; i < 8; i++) {
    const at = (k, d) => { const t = (Math.PI * k) / 8; return f.p(u0 - r * Math.cos(t), base + r * 0.92 * Math.sin(t), d); };
    f.face([at(i, 1.1), at(i + 1, 1.1), at(i + 1, 0.05), at(i, 0.05)].reverse(), i % 2 ? 0x8b8e91 : 0xc6c7c6);
    f.face([at(i, 1.1), f.p(u0, base, 1.1), at(i + 1, 1.1)].reverse(), i % 2 ? 0x8b8e91 : 0xc6c7c6);
  }
}

// The garage (5615, October 2025): a plain brick front that climbs in two steps to a wide middle, three-light windows at both ends, a
// small black door above two concrete steps and beside it the open drive-through, its bright far door seen through the shop.
function stepped(ctx, f, s) {
  const { L, box, panel, door, face, p } = f, M = ctx.mat, black = 0x26282b;
  box(0, -0.6, L, 6.16, 0.085, 0.4, s.tint, M.VARIEGATED_BRICK, true);
  for (const [u, v, top] of [[1.42, 2.71, 6.28], [2.71, 13.9, 6.97], [13.9, 15.24, 6.28]]) box(u, 5.5, v - u, top - 5.5, 0.085, 0.4, s.tint, M.VARIEGATED_BRICK, true);
  panel(0, -0.6, L, 1.1, 0.1, 0xaaa294, M.CONCRETE);
  panel(7.02, -0.3, 4.04, 3.27, 0.12, 0x453d36);
  if (!ctx.near) return;
  for (const [u, v, top] of [[0, 1.42, 5.56], [1.42, 2.71, 6.28], [2.71, 13.9, 6.97], [13.9, 15.24, 6.28], [15.24, L, 5.56]]) box(u, top, v - u, 0.05, 0.1, 0.43, 0xb9b2a6);
  for (const [u, w] of [[0.78, 3.81], [11.89, 3.99]]) {
    panel(u, 1.0, w, 1.99, 0.1, black);
    for (let i = 0; i < 3; i++) panel(u + 0.08 + (i * (w - 0.1)) / 3, 1.09, (w - 0.1) / 3 - 0.06, 1.8, 0.115, 0x2b3a44, M.GLASS);
    box(u - 0.06, 0.93, w + 0.12, 0.09, 0.14, 0.06, 0x8a5a4a, M.BRICK);
  }
  door(5.3, 0.59, 0.98, 2.15, 0.1, black);
  for (const [y, d] of [[0.3, 0.55], [0, 0.95]]) box(5.1, y - 0.3, 1.35, 0.55, d, d - 0.05, 0xa9a59b, M.CONCRETE, true);
  // Through the open bay: floor, ceiling, side walls, the lit far door and the low white wall on the right.
  const q = (pts, c, d = 0.13) => face(pts.map(([u, y]) => p(u, y, d)), c);
  q([[7.1, -0.02], [10.98, -0.02], [10.1, 1.42], [7.5, 1.42]], 0x99948b);
  q([[7.5, 2.62], [10.1, 2.62], [10.98, 2.9], [7.1, 2.9]], 0x74695c);
  q([[7.1, -0.02], [7.5, 1.42], [7.5, 2.62], [7.1, 2.9]], 0x8d7c69);
  q([[7.5, 1.42], [10.1, 1.42], [10.1, 2.62], [7.5, 2.62]], 0x65594d);
  q([[7.62, 1.42], [8.68, 1.42], [8.68, 2.55], [7.62, 2.55]], 0xe3e6e8, 0.14);
  q([[9, 1.42], [9.32, 1.42], [9.32, 2.2], [9, 2.2]], 0x2f2b28, 0.14);
  q([[10.1, 1.42], [10.98, -0.02], [10.98, 2.9], [10.1, 2.62]], 0x7a6d5f);
  q([[10.12, 0.62], [10.98, 0.4], [10.98, 1.15], [10.12, 1.4]], 0xe9ebec, 0.14);
  for (const u of [7.9, 8.9, 9.9]) q([[u, 2.7], [u + 0.45, 2.7], [u + 0.5, 2.78], [u - 0.02, 2.78]], 0xfff6da, 0.14);
  for (const u of [6.94, 10.98]) box(u, -0.2, 0.12, 3.22, 0.16, 0.08, white);
  box(6.94, 2.94, 4.16, 0.1, 0.16, 0.08, white);
}

// Porch depth taken out of the brick body along Washington; the footprint (and collision) still ends at the rail.
export const PORCH = 2.4;
function porch(ctx, f, s, elevation) {
  const { L, panel, window } = f, M = ctx.mat, near = ctx.near, y0 = 1.2, up = 4.0, soffit = 6.65, d = -PORCH;
  // From afar every slab and post is one flat face.
  const flat = (e) => (u, y, w, h, out, depth, c, m, closed) => (near ? e.box(u, y, w, h, out, depth, c, m, closed) : e.panel(u, y, w, h, out, c, m));
  const box = flat(f);
  const posts = [[0, 0.52], [4.15, 0.52], [10.55, 0.52], [L - 0.52, 0.52]];
  // Cornice right round the street sides with the brick parapet above it.
  const south = elevation(ctx, ctx.b.poly[4], ctx.b.poly[3]), north = elevation(ctx, ctx.b.poly[2], ctx.b.poly[1]), sides = [f, south, north];
  for (const e of sides) {
    e.box(-0.75, 6.92, e.L + 1.5, 0.3, 0.8, 1.2, white, M.PLAIN, near);
    flat(e)(0, 7.2, e.L, 0.75, 0.02, 0.32, s.tint, M.BRICK, near);
    if (near) e.box(-0.02, soffit, e.L + 0.04, 0.28, 0.1, 0.5, pale);
  }
  // Side wall over the drive (5449, May 2026, sharp at the Clay Street end; the rest from 6211): two rows of sashes with stone sills and
  // lintels, the stone-framed side entrance with its steps, a basement light.
  const bays = [[0.45, 0.85], [3.3, 0.85], [6.2, 0.85], [9, 0.85], [11.7, 0.85], [14.4, 0.85], [17.2, 0.85], [20, 0.85], [22.9, 0.85], [26.3, 1.05], [30.25, 1.55, 2]];
  for (const [u, w, n = 1] of bays) for (const [y, h] of [[4.75, 1.45], [1.7, 1.5]]) {
    if (y < 2 && u === 26.3) continue;
    if (!near) { if (u < 24 && bays.findIndex((b) => b[0] === u) % 2 === 0) north.panel(u, y, w * 2, h, 0.03, dark); continue; } // from afar every other one, wider
    north.window(u, y, w, h, 0.05, white, n, 2, 0.12); if (n > 1) north.panel(u + w / 2 - 0.05, y, 0.1, h, 0.085, white); north.panel(u - 0.12, y - 0.16, w + 0.24, 0.14, 0.06, 0xc9c5ba, M.STONE); north.panel(u - 0.12, y + h, w + 0.24, 0.24, 0.04, 0xc9c5ba, M.STONE);
  }
  if (near) {
    north.panel(0, -0.7, north.L, 1.4, 0.04, 0xbdb8ac, M.CONCRETE); north.box(26, 0.25, 1.95, 3.25, 0.16, 0.16, 0xc9c5ba, M.STONE, true); north.door(26.4, 0.75, 1.15, 2.3, 0.18, dark);
    for (let i = 0; i < 4; i++) north.box(25.9, -0.7, 2.15, 1.35 - i * 0.33, 0.45 + i * 0.32, 0.4 + i * 0.32, 0xb7b3a8, M.CONCRETE, true); north.window(30.7, 0.05, 0.8, 0.4, 0.06, white, 1, 1);
  } else north.panel(26, 0.25, 1.95, 3.25, 0.03, 0xc9c5ba, M.STONE);
  // Porch floor on a lattice skirt, the brick wall behind it, and the upper floor carried by the posts.
  box(0, y0 - 0.16, L, 0.16, 0.12, PORCH + 0.1, pale, M.PLAIN, near);
  panel(0, -0.7, L, 0.95, 0.03, 0x9a5a46, M.BRICK); panel(0, 0.24, L, 0.82, 0.02, 0xdadad4);
  panel(0, y0, L, soffit - y0, d + 0.02, s.tint, M.BRICK);
  box(0, up - 0.38, L, 0.38, 0.03, PORCH, pale, M.PLAIN, near);
  for (const [u, w] of posts) box(u, -0.2, w, soffit + 0.2, 0.06, 0.52, white, M.PLAIN, near);
  // Glazed sunrooms on both ends of the upper floor, an open balcony between.
  const rooms = [[posts[0][0] + 0.52, posts[1][0]], [posts[2][0] + 0.52, L - 0.52]];
  for (const [a, b] of rooms) {
    panel(a, up, b - a, soffit - up, -0.05, 0xc9ccca);
    const n = 3, w = (b - a) / n;
    if (near) for (let i = 0; i < n; i++) window(a + i * w + 0.05, up + 0.85, w - 0.1, soffit - up - 0.95, -0.03, white, 2, 2);
    else panel(a + 0.1, up + 0.85, b - a - 0.2, soffit - up - 0.95, -0.03, 0x2b3a44);
  }
  const inner = posts[1][0] + 0.52, end = posts[2][0];
  if (near) for (const [u, out] of [[inner - 0.3, 1], [end + 0.3, -1]]) {
    const q = [f.p(u, up, -0.05), f.p(u, up, d), f.p(u, soffit, d), f.p(u, soffit, -0.05)];
    f.face(out > 0 ? q : q.reverse(), 0xc9ccca);
  }
  box(inner, up, end - inner, 0.95, -0.05, 0.1, white, M.PLAIN, near);
  // South end of the porch: post at the back, sunroom above, open below.
  south.panel(south.L - PORCH, up, PORCH - 0.4, soffit - up, 0.02, 0xc9ccca);
  flat(south)(south.L - PORCH - 0.12, -0.2, 0.3, soffit + 0.2, 0.05, 0.3, white, M.PLAIN, near);
  if (near) south.box(south.L - PORCH, up - 0.38, PORCH, 0.38, 0.04, 0.4, pale);
  south.panel(south.L - PORCH, -0.7, PORCH, y0 + 0.7, 0.02, 0xdadad4);
  if (!near) return;
  for (let i = 0; i < 2; i++) south.window(south.L - PORCH + 0.25 + i * 0.92, up + 0.85, 0.86, soffit - up - 0.95, 0.04, white, 2, 2);
  f.door(inner + 2.0, y0, 1.15, 2.25, d + 0.08, white);
  for (const u of [1.6, 12.6]) window(u, y0 + 0.75, 1.3, 1.7, d + 0.06, white, 2, 2);
  window(inner + 1.6, up + 0.4, 2.2, 1.9, d + 0.06, white, 2, 2);
  // Plain emblem on the balcony front and the angled flagpole.
  f.arch(inner + 1.75, up + 0.18, 0.62, 0.62, -0.03, 0x9c7a6a, 0x7f6458);
  for (let i = 0; i < 6; i++) box(inner + 0.35 + i * 0.2, up + 0.95 + i * 0.27, 0.22, 0.05, 0.35 + i * 0.16, 0.05, 0xc8c4ba, M.METAL, true);
  const rail = (e, a, b, y, dd) => {
    for (const h of [0.12, 0.92]) e.box(a, y + h, b - a, 0.08, dd, 0.07, white, M.PLAIN, true);
    for (let u = a + 0.12; u < b - 0.05; u += 0.24) e.panel(u, y + 0.12, 0.05, 0.84, dd - 0.03, white, M.PLAIN);
  };
  rail(f, 0.52, 4.15, y0, 0.04); rail(f, 11.07, L - 0.52, y0, 0.04); rail(south, south.L - PORCH + 0.2, south.L - 0.5, y0, 0.05);
  // Broad white steps at the entrance, stringers with raked rails.
  const foot = ctx.ground ? Math.min(0, ctx.ground(f.p(8.6, 0, 2.2)[0], f.p(8.6, 0, 2.2)[2]) - ctx.floor) : -0.1;
  const steps = 7, rise = (y0 - foot) / steps;
  for (let i = 0; i < steps; i++) box(7.2, foot - 0.1, 3.2, rise * (i + 1) + 0.1, 0.12 + (steps - 1 - i) * 0.3 + 0.3, 0.32, i % 2 ? 0xe9e8e3 : white, M.PLAIN);
  for (const u of [7.05, 10.4]) {
    for (let i = 0; i < 3; i++) box(u, foot, 0.12, y0 - foot + 1 - i * (y0 - foot) / 2.2, 0.25 + i * 1.02, 0.12, white, M.PLAIN, true);
    for (const h of [0.92, 0.35]) {
      const q = [f.p(u + 0.12, y0 + h, 0.2), f.p(u + 0.12, foot + h, 2.3), f.p(u + 0.12, foot + h + 0.09, 2.3), f.p(u + 0.12, y0 + h + 0.09, 0.2)];
      f.face(q, white); f.face([...q].reverse(), white);
    }
  }
  hedge(f, 4.9, 6.8, 0.75, 0.9, M);
  // South wall: sashes with stone lintels, then the white ramp filling the notch beside the porch.
  const bay = elevation(ctx, ctx.b.poly[6], ctx.b.poly[5]);
  const sash = (e, u, y, w, h) => { e.window(u, y, w, h, 0.06, white, 3, 3); e.box(u - 0.08, y - 0.12, w + 0.16, 0.11, 0.1, 0.12, tan); e.box(u - 0.06, y + h, w + 0.12, 0.2, 0.05, 0.06, y < 3 ? tan : 0x8d4434); };
  for (const [u, y, w, h] of [[0.7, 4.7, 1.2, 1.4], [2.6, 4.7, 1.25, 1.35], [5.0, 5.0, 0.8, 1.1], [0.7, 1.55, 1.2, 1.5], [3.0, 1.55, 1.2, 1.4], [4.5, 1.55, 1.2, 1.4]]) sash(bay, u, y, w, h);
  sash(south, 1.3, 4.65, 1.15, 1.4); sash(south, 1.3, 1.6, 1.15, 1.6);
  const westWall = elevation(ctx, ctx.b.poly[0], ctx.b.poly[9]);
  for (const u of [1.6, 4.8, 8.0, 11.2]) { sash(westWall, u, 4.7, 1.2, 1.4); sash(westWall, u, 1.55, 1.2, 1.5); }
  const ramp = elevation(ctx, [118.2, 1869.45], [130.9, 1869.45]);
  ramp.box(0, -0.6, ramp.L, 0.95, 0, 1.25, pale, M.PLAIN, true);
  for (const dd of [0, -1.2]) rail(ramp, 0, ramp.L, 0.35, dd);
  ramp.box(ramp.L - 1.2, -0.6, 1.2, 1.7, -1.25, 2.6, pale, M.PLAIN, true);
}
