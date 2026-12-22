import { paintPioneer, paintWave } from './civic-murals.js';
import { dish } from './south-washington-fronts.js';
// Washington's west side, starting at the Calhoun corner. All heights are
// relative to the surveyed shop floor. The shop windows sit forward of
// the entrance, keeping the recess outside the mapped building shell.
const ivory = 0xeee3cd,
  stone = 0xd5c4a8,
  red = 0x933d34,
  wine = 0x74312b;
const ink = 0x222627,
  slate = 0x414646,
  brass = 0xc7a361,
  white = 0xeeeae0;

function diamond(f, u, y, r, d, light, shade) {
  const q = (x, h) => f.p(u + x, y + h, d);
  const ring = [q(0, r), q(-r, 0), q(0, -r), q(r, 0)];
  for (let i = 0; i < 4; i++)
    f.face([ring[i], ring[(i + 1) % 4], f.p(u, y, d + 0.041)], i === 0 || i === 3 ? light : shade);
}

// Cast cornice with paired end brackets, a field of raised panels and a
// shallow dentil course in the shadow of the projecting lip.
function cornice(f, H, trim, accent) {
  const { L, box, panel } = f;
  box(0, H - 1.31, L, 0.113, 0.18, 0.174, accent);
  box(0, H - 1.21, L, 0.84, 0.131, 0.126, trim);
  box(0, H - 0.41, L, 0.088, 0.31, 0.32, accent);
  box(0, H - 0.325, L, 0.115, 0.414, 0.414, trim);
  box(0, H - 0.212, L, 0.1, 0.469, 0.479, accent);
  box(0, H - 0.113, L, 0.127, 0.556, 0.566, trim);
  const n = 4;
  const pitch = (L - 0.48) / n;
  for (let i = 0; i < n; i++) {
    const x = 0.24 + i * pitch;
    panel(x + 0.14, H - 1.057, pitch - 0.28, 0.436, 0.15, accent);
    panel(x + 0.186, H - 1.018, pitch - 0.372, 0.359, 0.162, trim);
    diamond(f, x + pitch / 2, H - 0.842, 0.132, 0.174, ivory, stone);
  }
  for (let i = 0; i <= n; i++) {
    const x = 0.24 + i * pitch;
    box(x - 0.091, H - 1.17, 0.182, 0.758, 0.243, 0.121, accent);
    box(x - 0.063, H - 1.12, 0.126, 0.664, 0.299, 0.086, trim);
    box(x - 0.111, H - 0.692, 0.222, 0.279, 0.353, 0.21, trim);
    box(x - 0.134, H - 0.55, 0.268, 0.153, 0.438, 0.314, trim);
    box(x - 0.084, H - 1.225, 0.168, 0.116, 0.302, 0.147, trim);
  }
  for (let j = 0; j < n * 7; j++) {
    const x = 0.24 + ((j + 0.5) * pitch) / 7;
    if (j % 7 !== 0 && j % 7 !== 6) box(x - 0.04, H - 0.568, 0.085, 0.16, 0.294, 0.172, trim);
  }
}

function sash(f, u, y, w, h, d, casing, trim) {
  // Dark perimeter reveals surround a pair of vertically sliding lights.
  f.box(u, y, w, h, d, 0.13, casing);
  f.window(u + 0.064, y + 0.096, w - 0.128, h - 0.176, d + 0.009, trim, 1, 1, 0.255);
  f.box(u + 0.088, y + h * 0.49, w - 0.176, 0.058, d + 0.076, 0.067, trim);
  f.box(u - 0.078, y - 0.076, w + 0.156, 0.116, d + 0.123, 0.208, ivory);
  f.box(u - 0.059, y + h - 0.025, w + 0.118, 0.093, d + 0.079, 0.15, casing);
}

function projectingBay(ctx, f, north) {
  const { L, box, panel, p, face } = f;
  const trim = north ? ivory : 0xe6d8be;
  const edge = north ? 0xbba788 : 0xa85e50;
  const w = 2.48,
    x = (L - w) / 2;
  // The projection continues behind the upper and lower cornice mouldings.
  box(x, 4.43, w, 3.548, 0.746, 0.754, trim);
  box(x - 0.089, 4.37, w + 0.178, 0.124, 0.847, 0.86, edge);
  box(x - 0.045, 4.49, w + 0.09, 0.091, 0.813, 0.826, ivory);
  box(x - 0.065, 7.86, w + 0.13, 0.132, 0.844, 0.856, edge);
  box(x - 0.132, 7.991, w + 0.264, 0.119, 0.958, 0.964, trim);
  box(x - 0.15, 8.11, w + 0.3, 0.051, 0.977, 0.98, slate);
  for (let i = 0; i < 2; i++) {
    const u = x + 0.152 + i * 1.122;
    sash(f, u, 5.208, 1.054, 2.441, 0.784, trim, north ? 0x5e5144 : wine);
    panel(u, 4.674, 1.054, 0.389, 0.761, edge);
    panel(u + 0.044, 4.718, 0.966, 0.301, 0.772, trim);
    diamond(f, u + 0.527, 4.867, 0.115, 0.775, ivory, stone);
  }
  for (const u of [x + 0.059, L / 2, x + w - 0.059]) {
    box(u - 0.048, 5.147, 0.096, 2.653, 0.899, 0.162, trim);
    box(u - 0.067, 7.624, 0.134, 0.144, 0.931, 0.178, edge);
    box(u - 0.068, 5.079, 0.136, 0.118, 0.941, 0.176, edge);
  }
  for (const sign of [-1, 1]) {
    const u = L / 2 + (sign * w) / 2;
    const flank = north ? red : edge;
    const outside = (a, b, c, d, col) => {
      const pts = [
        p(u + 0.009 * sign, a, c),
        p(u + 0.009 * sign, a, d),
        p(u + 0.009 * sign, b, d),
        p(u + 0.009 * sign, b, c),
      ];
      face(sign > 0 ? pts.reverse() : pts, col);
    };
    outside(4.637, 7.731, 0.094, 0.705, flank);
    if (north) {
      // Painted squares return around the corner onto the bay cheeks.
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 15; j++) {
          if ((i + j) % 2) continue;
          const a = 4.637 + j * 0.206,
            c = 0.094 + i * 0.202;
          const pts = [
            p(u + 0.015 * sign, a, c),
            p(u + 0.015 * sign, a, c + 0.202),
            p(u + 0.015 * sign, a + 0.206, c + 0.202),
            p(u + 0.015 * sign, a + 0.206, c),
          ];
          face(sign > 0 ? pts.reverse() : pts, ivory);
        }
    } else outside(4.736, 7.631, 0.15, 0.64, trim);
    const inner = u + sign * 0.231;
    if (north) {
      panel(inner - 0.173, 5.06, 0.346, 2.766, 0.036, ivory);
      for (let j = 0; j < 16; j++) panel(inner - 0.173 + (j % 2) * 0.173, 5.06 + j * 0.173, 0.173, 0.173, 0.042, red);
    } else {
      box(inner - 0.053, 4.945, 0.106, 2.957, 0.101, 0.098, edge);
    }
    const jambWidth = north ? 0.992 : 0.884;
    const center = L / 2 + sign * (L / 2 - jambWidth / 2 - 0.307);
    sash(f, center - jambWidth / 2, 5.096, jambWidth, 2.556, 0.167, trim, north ? slate : wine);
  }
}

// Where the two-storey shops end and the low white annex begins (photo 5004).
export const ANNEX = 112.3;
export const annexParts = (ctx, s) => {
  const front = ctx.b.poly.filter(([x]) => x > ANNEX - 0.1), [w, n, , , e] = [ctx.b.poly[4], ctx.b.poly[0], 0, 0, ctx.b.poly[2]];
  return [
    { poly: [[ANNEX, n[1]], ...front], top: ctx.top, tint: s.tint },
    { poly: [n, [ANNEX, n[1]], [ANNEX, e[1]], w], top: 3.55, tint: 0xe9e8e3 },
  ];
};
// Calhoun Street side (photo 5004, May 2026): a breaking wave painted across the whole two-storey wall, bricked-up
// openings, then the white-painted annex with the radio station's lettering. u runs west from Washington.
function calhoun(ctx, edge) {
  const { b, mat: M, top: H } = ctx, side = edge(ctx, b.poly[1], b.poly[0]);
  const { box, panel, L } = side, E = b.poly[1][0] - ANNEX, white = 0xe9e8e3;
  ctx.signs.push({ corners: side.rect(0, -0.35, E, H + 0.3, 0.03), text: 'the Wave', painted: true, mural: true, drawLettering: paintWave });
  for (const u of [2.9, 6.9, 10.9, 15.4]) {
    panel(u - 0.5, 5.12, 1.0, 2.5, 0.05, 0x5f6670);
    side.window(u - 0.42, 5.2, 0.84, 2.35, 0.07, ivory, 1, 1, 0.2);
    box(u - 0.52, 5.06, 1.04, 0.11, 0.12, 0.14, 0xcdc7bb);
  }
  panel(11.9, 3.05, 1.1, 0.9, 0.05, 0x8a7468, M.BRICK);
  panel(15.0, -0.3, 1.1, 3.6, 0.05, 0x8a7468, M.BRICK);
  for (const u of [2.2, 6.2, 10.6, 14.6]) box(u, H - 0.05, 0.9, 0.55, 0.02, 0.4, 0xd9d6cd, M.BRICK, true);
  // Annex: parapet stepping down with the street, painted lettering, one door and two windows.
  for (const [u, v, t] of [[E, E + 4.2, 3.9], [E + 4.2, E + 8.4, 3.62], [E + 8.4, L, 3.3]]) box(u, 3.2, v - u, t - 3.2, 0.02, 0.3, white, M.BRICK, true);
  ctx.signs.push({ corners: side.rect(E + 0.55, 0.2, 2.35, 2.75, 0.03), text: 'KULH', painted: true, drawLettering: stationMark });
  ctx.signs.push({ corners: side.rect(E + 5.0, 0.55, 2.4, 1.75, 0.03), text: 'Christian Hit Radio', painted: true, drawLettering: (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${h * 0.31}px Helvetica, sans-serif`;
    ['Christian', 'Hit', 'Radio'].forEach((t, i) => { g.fillStyle = i ? '#c9705c' : '#c79a5c'; g.fillText(t, w / 2, h * (0.18 + i * 0.32), w * 0.96); });
  } });
  panel(E + 3.72, -0.72, 1.06, 2.2, 0.03, 0xf4f3ee); panel(E + 3.82, -0.66, 0.86, 2.02, 0.05, 0xf4f3ee, M.DOOR);
  panel(E + 4.0, 0.42, 0.5, 0.78, 0.065, 0x2b3338, M.GLASS);
  for (const u of [E + 7.7, E + 11.3]) { panel(u - 0.06, 0.02, 0.97, 1.92, 0.03, 0x6a655c); side.window(u, 0.08, 0.85, 1.78, 0.05, white, 1, 1, 0.2); }
  box(E + 9.1, -0.4, 0.08, 4.1, 0.1, 0.08, 0xb9bbb9, M.METAL, true);
  // Back of the two-storey part above the annex roof: buff brick, a sash and the roof door.
  const back = edge(ctx, [ANNEX, b.poly[0][1]], [ANNEX, b.poly[2][1]]);
  back.panel(0, 3.5, back.L, H - 3.5, 0.02, 0xa98f77, M.BRICK);
  back.box(0, H - 0.2, back.L, 0.16, 0.14, 0.16, 0xe6e3da);
  back.window(1.5, 5.0, 0.85, 2.3, 0.06, ivory, 1, 1, 0.25);
  back.panel(3.75, 3.7, 1.0, 3.6, 0.05, 0xe9e7df); back.panel(3.85, 3.75, 0.8, 2.3, 0.07, 0xdcdad3, M.DOOR); back.panel(3.88, 6.2, 0.74, 0.85, 0.07, 0x3b444a, M.GLASS);
  // Lattice radio mast against the back wall and the two roof dishes.
  for (const [u, d] of [[3.0, 0.25], [3.4, 0.25], [3.2, 0.6]]) back.box(u, 3.5, 0.04, 15, d, 0.04, 0xa9adb0, M.METAL, true);
  for (let i = 0; i < 24; i++) back.box(3.0, 3.8 + i * 0.6, 0.44, 0.03, 0.27, 0.03, 0xa9adb0, M.METAL, true);
  for (const y of [14.4, 16.2]) back.box(2.2, y, 2.0, 0.04, 0.3, 0.04, 0xa9adb0, M.METAL, true);
  dish(ctx, edge, 120.5, 1562.4, 1.75); dish(ctx, edge, 116.4, 1561.2, 1.85);
}
function stationMark(g, w, h) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#3c4f7c'; g.font = `italic ${h * 0.2}px Georgia, serif`; g.fillText('the Wave', w * 0.5, h * 0.12, w * 0.9);
  const sky = g.createLinearGradient(0, h * 0.24, 0, h * 0.68);
  sky.addColorStop(0, '#6aa3cf'); sky.addColorStop(1, '#2f5f9d');
  g.fillStyle = sky; g.font = `900 ${h * 0.5}px "Arial Black", Helvetica, sans-serif`; g.fillText('KULH', w * 0.48, h * 0.46, w * 0.94);
  g.fillStyle = '#e2913f'; g.font = `bold ${h * 0.25}px Helvetica, sans-serif`; g.fillText('105.9', w * 0.62, h * 0.82, w * 0.7);
}

// A sloping canvas canopy with individually rounded hems and side returns.
function scallops(f, y, c) {
  const { p, face, L } = f;
  const left = 0.19,
    w = L - 0.38;
  f.awning(left, y, w, c);
  const n = Math.round(w / 0.34),
    step = w / n;
  for (let i = 0; i < n; i++) {
    const x = left + step * (i + 0.5);
    const hem = (t) => p(x - (Math.cos(t) * step) / 2, y - 0.166 - Math.sin(t) * 0.093, 1.243);
    for (let j = 0; j < 6; j++) face([p(x, y - 0.16, 1.243), hem((j * Math.PI) / 6), hem(((j + 1) * Math.PI) / 6)], c);
  }
}

function flowers(ctx, f, u, w) {
  const { box, p, face } = f;
  box(u, 0.282, w, 0.267, 0.903, 0.448, 0x5f5448, ctx.mat.WOOD, true);
  box(u - 0.03, 0.536, w + 0.06, 0.067, 0.934, 0.485, white);
  box(u + 0.023, 0.594, w - 0.046, 0.038, 0.876, 0.35, 0x4e422c);
  for (let i = 0; i < 10; i++) {
    const x = u + 0.072 + ((w - 0.144) * i) / 9;
    const h = 0.676 + 0.077 * Math.sin(i * 4.17),
      d = 0.777 + 0.07 * Math.cos(i * 2.2);
    for (const s of [-1, 1]) {
      const points = [p(x - 0.071, 0.578, d), p(x + 0.065, 0.578, d), p(x + s * 0.14, h + 0.106, d + 0.15)];
      face(points, s < 0 ? 0x49612b : 0x7d8d37);
      face(points.reverse(), 0x657734);
    }
    diamond(f, x, h + 0.045, 0.057, d + 0.086, [0xd94e48, 0xf6d577, 0xd5576e][i % 3], 0xad3945);
  }
}

function storefront(ctx, f, s) {
  const { L, box, panel, p, face } = f;
  const { mat: M } = ctx;
  const north = s.key === 'north',
    pale = s.key === 'pale';
  const frame = north ? ink : pale ? white : 0x704b3c;
  const base = north ? wine : pale ? 0xe5e2d8 : 0xb29a76;
  const center = L / 2;
  panel(0.125, -0.245, L - 0.25, 3.764, 0.023, ink);
  // Splayed display returns keep the doorway tucked under the transom.
  const a = center - 0.625,
    b = center + 0.625;
  const d = 0.479;
  for (const side of [-1, 1]) {
    const left = side < 0 ? 0.183 : b + 0.28;
    const right = side < 0 ? a - 0.28 : L - 0.183;
    const w = right - left;
    const u = side < 0 ? right : left;
    const jamb = side < 0 ? a : b;
    box(left, -0.238, w, 0.854, d, d - 0.026, base);
    panel(left + 0.072, 0.104, w - 0.144, 0.399, d + 0.009, north ? red : base);
    box(left, 0.584, w, 0.085, d + 0.054, d, frame);
    box(left, 0.669, w, 2.44, d - 0.06, d - 0.094, frame);
    for (let j = 0; j < 2; j++) {
      const x = left + 0.052 + (j * (w - 0.026)) / 2;
      face(f.rect(x, 0.703, (w - 0.135) / 2, 1.764, d - 0.036), [0, 0, 0.23 + j * 0.06], M.GLASS);
      face(f.rect(x, 2.563, (w - 0.135) / 2, 0.451, d - 0.036), [0, 0, 0.165], M.GLASS);
    }
    for (const t of [left, left + w / 2 - 0.026, right - 0.052]) box(t, 0.64, 0.052, 2.49, d + 0.016, 0.089, frame);
    box(left, 2.465, w, 0.088, d + 0.024, 0.108, frame);
    const angled = (bottom, top, col, mat) => {
      const v = [p(u, bottom, d - 0.021), p(jamb, bottom, 0.121), p(jamb, top, 0.121), p(u, top, d - 0.021)];
      face(side < 0 ? v : v.reverse(), col, mat);
    };
    angled(0.018, 0.659, base, M.PLAIN);
    angled(0.659, 2.465, [0, 0, 0.25], M.GLASS);
    angled(2.465, 3.114, frame, M.PLAIN);
    box(jamb - 0.032, 0.022, 0.064, 3.092, 0.159, 0.132, frame);
    if (pale) flowers(ctx, f, left + 0.09, w - 0.18);
  }
  box(a - 0.28, 0.005, b - a + 0.56, 0.065, d + 0.018, d + 0.025, stone, M.CONCRETE);
  f.door(a + 0.032, 0.064, b - a - 0.064, 2.386, 0.084, frame);
  f.window(a + 0.038, 2.449, b - a - 0.076, 0.646, 0.115, frame, 1, 1, 0.184);
  box(a + 0.914, 0.984, 0.047, 0.33, 0.218, 0.09, brass);
  for (const u of [0, L - 0.17]) {
    box(u, -0.19, 0.17, 3.606, 0.517, 0.526, frame);
    box(u - 0.014, 0.025, 0.198, 0.319, 0.549, 0.552, base);
    box(u - 0.014, 3.204, 0.198, 0.213, 0.552, 0.554, base);
  }
  if (north) {
    box(0.084, 3.086, L - 0.168, 1.137, 0.526, 0.517, ink);
    box(center - 1.08, 3.177, 2.16, 0.899, 0.616, 0.103, ivory);
    panel(0.12, 3.12, L - 0.24, 1.07, 0.532, red);
    panel(center - 0.98, 3.232, 1.96, 0.785, 0.63, white);
    // The board's lettering is not legible in any photo; only its red swash is drawn.
    for (let i = 0; i < 6; i++) f.face([f.p(center - 0.6 + i * 0.2, 3.46 + 0.05 * Math.sin(i * 0.55), 0.64), f.p(center - 0.4 + i * 0.2, 3.46 + 0.05 * Math.sin(i * 0.55 + 0.55), 0.64), f.p(center - 0.4 + i * 0.2, 3.51 + 0.05 * Math.sin(i * 0.55 + 0.55), 0.64), f.p(center - 0.6 + i * 0.2, 3.51 + 0.05 * Math.sin(i * 0.55), 0.64)], red);
  } else {
    const panelColor = pale ? 0x2f3a38 : 0x6e3e33;
    box(0.073, 3.217, L - 0.146, 1.006, 0.503, 0.508, panelColor);
    box(0.076, 4.154, L - 0.152, 0.096, 0.616, 0.613, ivory);
    const inset = pale ? 0.79 : 0.281;
    f.label(inset, 3.358, L - 2 * inset, 0.645, 0.521, s.text);
    if (pale) f.awning(0.189, 2.522, L - 0.378, 0x455d54);
    else scallops(f, 2.573, 0xc6a77a);
  }
}

// Livingston County Title: grey ribbed steel with red trim over a white shopfront, and the pioneer mural filling
// the whole wall towards the parking court (photo 4623, October 2025).
function titleCompany(ctx, f, edge) {
  const { L, box, panel } = f, { top: H, mat: M } = ctx, grey = 0xb4b1ae, trim = 0xa5493f;
  const side = edge(ctx, ctx.b.poly[4], ctx.b.poly[3]), S = side.L;
  side.panel(0, -1, S, 9.2, 0.021, 0xe3e1d8);
  // Parapet stepping up towards the street.
  const steps = [[0, 0.24, 7.7], [0.24, 0.41, 8.1], [0.41, 0.55, 8.45], [0.55, 0.7, 8.8], [0.7, 0.84, 9.15], [0.84, 1, 9.5]];
  for (const [a, b, t] of steps) if (t > H) side.box(a * S, H - 0.3, (b - a) * S, t - H + 0.3, 0.03, 0.3, 0xe3e1d8, M.BRICK, true);
  ctx.signs.push({ text: 'Pioneer trail', painted: true, mural: true, corners: side.rect(0.05, -0.1, S - 0.1, H - 0.2, 0.043), drawLettering: paintPioneer });
  panel(0, 2.95, L, 9.5 - 2.95, 0.05, grey, M.METALROOF);
  box(0, H - 0.3, L, 0.55, 0.05, 0.3, grey, M.METALROOF, true);
  for (const y of [7.32, 9.36]) box(-0.02, y, L + 0.04, 0.18, 0.1, 0.12, trim);
  for (const u of [1.2, 3.35, 5.45]) {
    panel(u - 0.62, 4.98, 0.2, 1.42, 0.075, 0xcbaea6); panel(u + 0.42, 4.98, 0.2, 1.42, 0.075, 0xcbaea6);
    f.window(u - 0.42, 5.0, 0.84, 1.36, 0.08, white, 1, 1, 0.25);
    box(u - 0.62, 6.38, 1.24, 0.14, 0.13, 0.14, trim);
  }
  box(1.9, 2.98, 2.95, 1.38, 0.22, 0.2, 0x3b3936, M.PLAIN, true);
  ['Livingston', 'County', 'Title Co.'].forEach((t, i) => f.label(2.0, 3.86 - i * 0.42, 2.75, 0.44, 0.235, t, '#d8cba6'));
  panel(0, -0.3, L, 3.26, 0.04, 0xeceae4);
  panel(0, -0.3, L, 0.75, 0.055, 0x9d5b47, M.BRICK);
  for (const u of [0.5, 1.42, 2.34]) f.window(u, 0.55, 0.78, 1.95, 0.07, white, 1, 1, 0.2);
  f.door(3.45, 0.02, 1.0, 2.4, 0.08, 0x37322f);
  for (const [u, y] of [[4.85, 1.75], [5.3, 2.05]]) panel(u, y, 0.42, 0.22, 0.06, 0x3b3936);
  flowers(ctx, f, 4.8, 1.9); flowers(ctx, f, 0.4, 1.4);
}

export function buildWest(ctx, f, s, edge) {
  const { L, box, panel } = f;
  const { near, top: H, mat: M } = ctx;
  const north = s.key === 'north',
    pale = s.key === 'pale';
  if (!near) {
    panel(0.159, 0.089, L - 0.318, 3.978, 0.096, north ? ink : slate);
    box(0, H - 0.317, L, 0.324, 0.39, 0.405, stone);
    if (!pale) box(L / 2 - 1.24, 4.37, 2.48, 3.73, 0.77, 0.79, ivory);
    for (const t of pale ? [0.19, 0.5, 0.81] : [0.143, 0.405, 0.595, 0.857])
      panel(L * t - 0.409, 5.261, 0.818, 2.318, !pale && t > 0.27 && t < 0.73 ? 0.79 : 0.102, slate);
    return;
  }
  if (pale) return titleCompany(ctx, f, edge);
  {
    for (const y of [4.291, 4.938, 7.604]) box(0, y, L, 0.138, 0.098, 0.104, stone, M.STONE);
    cornice(f, H, north ? 0xccc4af : ivory, north ? 0x73534a : 0xaa6051);
    projectingBay(ctx, f, north);
    if (north) calhoun(ctx, edge);
  }
  storefront(ctx, f, s);
}
