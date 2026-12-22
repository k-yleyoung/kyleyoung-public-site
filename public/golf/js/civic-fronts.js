import { paintBread, paintCollege, paintGallery } from './civic-murals.js';
import { buildWest } from './civic-west.js';
import { civicSteps } from './civic-block.js';

const limestone = 0xe2ddcf,
  ivory = 0xf6f3e7,
  bronze = 0x363534,
  iron = 0x303239,
  green = 0x145946,
  oak = 0x934834;

function pitched(f, u, y, w, h, d, tone) {
  const { p, face } = f;
  face([p(u, y, d), p(u + w, y, d), p(u + w / 2, y + h, d)], tone);
}
function planter(ctx, f, u, base, d, w, n = 16) {
  const { box, p, face } = f,
    M = ctx.mat;
  box(u, base - 0.27, w, 0.72, d, 0.92, oak, M.BRICK, true);
  box(u - 0.046, base + 0.45, w + 0.092, 0.083, d + 0.04, 1.01, limestone, M.STONE, true);
  // A dark inner rim separates the mulch from the limestone coping.
  box(u + 0.028, base + 0.532, w - 0.056, 0.016, d - 0.036, 0.84, 0x5b4635, M.PLAIN, true);
  const foliage = [0x35532d, 0x446633, 0x748b44, 0x5b8038, 0x47602d];
  const blooms = [0xcf344a, 0xed6940, 0xffbd3c, 0xf8dd89, 0xb63769];
  const stem = (a, b) => {
    const offset = ([x,y,z]) => [x + .008,y,z + .006];
    face([p(...a),p(...offset(a)),p(...offset(b)),p(...b)],0x425e27);
  };
  for (let i = 0; i < n; i++) {
    const phase = i * 2.4 + u;
    const x = u + 0.11 + ((w - 0.22) * (i + 0.5)) / n;
    const z = d - 0.45 + 0.294 * Math.cos(phase);
    const y = base + 0.545;
    const root = [x,y,z], fork = [x + .025*Math.sin(phase),y + .149,z + .025*Math.cos(phase)];
    // Small flakes of bark catch the light between plants.
    for (let j = 0; j < 3; j++) {
      const X = x + .068*Math.cos(phase*3+j), Z = d-.45+.373*Math.sin(phase+j*1.83);
      face([p(X-.027,y+.005,Z),p(X+.022,y+.004,Z+.01),p(X,y+.012,Z-.027)],
        [0x69482f,0x493324,0x342418][j]);
    }
    stem(root,fork);
    // Fold the blade along its vein. Alternating tilt and length leave
    // some of the soil visible and let outer leaves spill over the rim.
    for (let j = 0; j < 8; j++) {
      const a = phase + j * 2.39996, c = Math.cos(a), s = Math.sin(a);
      const len = .16 + .065*Math.sin(a*4.4);
      const side = (r) => p(x + c*len*.59 - s*r, y + .132 + j*.009, z + s*len*.59 + c*r);
      const tip = p(x + c*len,y + .048 + .023*j + .035*Math.cos(a*3),z + s*len);
      face([p(...(j > 5 ? fork : root)), side(.047), tip, side(-.047)],foliage[(i+j)%5]);
    }
    for (let j = 0; j < (i % 5 ? 1 : 2); j++) {
      const a = phase + j * Math.PI, s = Math.sin(a), c = Math.cos(a);
      const X = fork[0]+.078*c, Z = fork[2]+.078*s, Y = y + .315 + .053*Math.sin(phase*3) - j*.045;
      stem(fork,[X,Y,Z]);
      // Tilt each shallow five-petal cup out from the branch.
      const pt = (t,r,h) => p(X+r*Math.cos(t),Y+h-r*.62*Math.sin(t),Z+r*.78*Math.sin(t));
      const tone = blooms[(Math.floor(i/3)+j)%blooms.length];
      const center = p(X,Y,Z);
      for (let k = 0; k < 5; k++) {
        const t = a + k * Math.PI * 2 / 5;
        const r = .052 + .009*Math.cos(phase+t);
        const rim = pt(t+.29,r,.022);
        face([center,pt(t-.54,.032,.015),pt(t-.29,r,.021),rim],tone);
        face([center,rim,pt(t+.54,.032,.015)],tone);
      }
      face([pt(0,.016,.009),pt(1.57,.016,.009),pt(3.14,.016,.009),pt(4.71,.016,.009)],0xffb839);
    }
  }
}
function drum(f, x, y, z, r0, r1, h, c, n = 16) {
  const pt = (i, r, k) => f.p(x + Math.cos((i * 2 * Math.PI) / n) * r, y + k, z + Math.sin((i * 2 * Math.PI) / n) * r);
  for (let i = 0; i < n; i++) f.face([pt(i + 1, r0, 0), pt(i, r0, 0), pt(i, r1, h), pt(i + 1, r1, h)], c);
}
function rail(f, x, y, z, dy, dz, w, c) {
  const q = (a, b, t) => f.p(x + a, y + b + dy * t, z + dz * t);
  for (const u of [0, w]) f.face([q(u, 0, 0), q(u, w, 0), q(u, w, 1), q(u, 0, 1)], c);
  f.face([q(0, w, 0), q(w, w, 0), q(w, w, 1), q(0, w, 1)], c);
}

/** City Hall's other walls: south return as the front, old engine doors and stair bay on the north (2182), hall windows on the east (2179, 5874). */
function hallSides(ctx, s, edge, levels) {
  const { b, mat: M } = ctx, white = 0xe2e2dc, stone = 0xd4ccb9;
  const south = edge(ctx, b.poly[2], b.poly[3]), north = edge(ctx, b.poly[0], b.poly[1]), east = edge(ctx, b.poly[3], b.poly[0]);
  for (const side of [south, north]) for (const [y, h] of [[1.9, 0.3], [10.5, 0.9], [11.95, 0.85]]) side.box(0, y, side.L, h, 0.19, 0.2, limestone, M.STONE);
  for (let j = 0; j < 6; j++) for (const [y, h] of levels) {
    const x = ((j + 0.5) * south.L) / 6;
    south.window(x - 0.961, y, 1.922, h, 0.086, limestone, 2, 2, 0.18 + j * 0.034);
    south.box(x - 1.036, y - 0.12, 2.072, 0.121, 0.177, 0.18, limestone, M.STONE);
  }
  // A stone-framed pair of sashes; `blank` ones are boarded white.
  const pair = (f, u, y, w, h, blank = false, trim = 0.16) => {
    if (trim) f.panel(u - trim, y - trim, w + 2 * trim, h + 2 * trim, 0.07, limestone, M.STONE);
    f.panel(u, y, w, h, 0.085, white);
    if (!blank) for (const x of [u + 0.08, u + w / 2 + 0.05]) f.window(x, y + 0.06, w / 2 - 0.13, h - 0.12, 0.1, white, 1, 2, 0.26);
  };
  for (const u of [0.35, 4.75, 9.45, 14.2, 18.55, 23.2]) north.box(u, 2.2, 0.62, 8.3, 0.13, 0.14, s.tint, M.BRICK);
  for (const x of [3.05, 7.5, 16.4, 20.95]) { pair(north, x - 1.02, 6.1, 2.04, 1.5); pair(north, x - 1.02, 8.95, 2.04, 1.35); if (x > 9) pair(north, x - 1.02, 2.4, 2.04, 2.2); }
  for (const x of [3.05, 7.5]) {
    north.panel(x - 1.6, 0.05, 3.2, 4.5, 0.2, stone, M.STONE);
    north.panel(x - 1.3, 0.05, 2.6, 4.2, 0.21, 0x6b4a42, M.BRICK);
  }
  pair(north, 11, 4.75, 1.9, 1.35); pair(north, 11, 7.5, 1.9, 1.35); pair(north, 11, 9.75, 1.9, 0.7, true);
  north.box(10.95, 0, 2.3, 3.6, 0.3, 0.3, limestone, M.STONE);
  north.door(11.55, 0.6, 1.1, 2.5, 0.31, white);
  pitched(north, 10.6, 3.62, 3, 0.85, 0.42, white); north.box(10.6, 3.5, 3, 0.14, 0.42, 0.42, white);
  // East wall: three tall arched pairs, a brick shaft with boarded openings, small offices at the north end.
  for (const [u, w] of [[10.42, 1.95], [14.25, 1.95], [18, 1.95]]) {
    const pt = i => east.p(u + w / 2 - (w / 2) * Math.cos((i * Math.PI) / 10), 9.18 + 0.97 * Math.sin((i * Math.PI) / 10), 0.06);
    east.face([...Array(11)].map((_, i) => pt(10 - i)).reverse(), 0xd6d4cc);
    pair(east, u, 6.4, w, 2.78, true, 0);
    for (const x of [u + 0.16, u + w / 2 + 0.17]) east.window(x, 6.52, 0.64, 1.62, 0.1, white, 1, 2, 0.3);
  }
  pair(east, 10.42, 2.4, 1.95, 2.1, true, 0);
  for (const x of [10.58, 11.56]) east.window(x, 2.5, 0.64, 1.25, 0.1, white, 1, 2, 0.24);
  east.window(14.7, 2.55, 0.96, 1.95, 0.08, white, 1, 2, 0.22);
  east.box(21.2, -0.4, 2.05, 12.6, 0.62, 0.63, s.tint, M.BRICK, true);
  for (const [y, h] of [[6.1, 1.6], [9.15, 1.4]]) east.panel(21.87, y, 0.8, h, 0.64, white);
  pair(east, 23.35, 9, 1.95, 1.3, false, 0); pair(east, 27, 9, 1.95, 1.3, false, 0); pair(east, 27, 6.05, 1.95, 1.5, true, 0);
  east.window(24.3, 6.05, 0.96, 1.5, 0.08, white, 1, 2, 0.5);
  pair(east, 23.35, 2.5, 1.95, 2, true, 0); east.window(24.45, 2.6, 0.7, 1.2, 0.1, white, 1, 2, 0.24);
  east.box(13.78, -0.3, 0.13, 13, 0.16, 0.12, white, M.METAL); east.box(13.78, 4.68, 2.2, 0.11, 0.16, 0.12, white, M.METAL);
  for (const u of [9.3, 13.1, 16.85, 20.4, 25.6]) east.panel(u, 0, 0.62, 11.6, 0.03, 0x6a5447, M.BRICK);
  for (const [y, h] of [[1.9, 0.3], [10, 1.4], [11.95, 0.85]]) east.box(east.L - 0.5, y, 0.55, h, 0.14, 0.15, limestone, M.STONE);
}

function cityHall(ctx, f, s, edge) {
  const { L, p, box, panel, label } = f,
    { near, top: H, mat: M, b } = ctx;
  const mid = L / 2;
  const levels = [
    [2.24, 2.26],
    [5.89, 1.64],
    [8.64, 1.31],
  ];
  const stone = 0xd4ccb9;
  panel(0, -0.55, L, 1.11, 0.074, stone, M.STONE);
  panel(0, 10.24, L, 1.58, 0.05, stone, M.STONE);
  if (near) box(0, 1.88, L, 0.32, 0.22, 0.21, limestone, M.STONE);
  box(mid - 6.49, 10.28, 12.98, 1.56, 0.54, 0.586, limestone, M.STONE);
  for (const side of [-1, 1]) {
    for (const dx of [8.91, 12.55]) {
      const x = mid + side * dx;
      for (const [y, h] of levels) {
        if (!near) {
          panel(x - 1.16, y, 2.32, h, 0.084, 0x454f54);
          continue;
        }
        box(x - 1.21, y - 0.087, 2.42, h + 0.165, 0.157, 0.155, stone, M.STONE);
        for (const u of [x - 1.026, x + 0.025]) f.window(u, y, 1, h, 0.162, ivory, 1, 2, 0.264 + dx * 0.021);
        box(x - 1.26, y + h, 2.52, 0.122, 0.25, 0.257, limestone, M.STONE);
        box(x - 1.22, y - 0.12, 2.44, 0.116, 0.222, 0.21, limestone, M.STONE);
      }
      if (!near) continue;
      for (const u of [x - 1.21, x + 1.05]) box(u, 7.48, 0.16, 1.17, 0.14, 0.14, stone, M.STONE);
      for (const u of [x - 1.05, x + 0.89]) for (const y of [7.6, 8.26]) panel(u, y, 0.16, 0.19, 0.151, stone);
    }
  }
  for (const dx of [-3.67, 0, 3.67]) {
    const x = mid + dx;
    if (!near) {
      panel(x - 1.01, 5.87, 2.02, 3.44, 0.093, 0x566074);
      continue;
    }
    f.arch(x - 1.11, 5.77, 2.22, 4.01, 0.115, 0xd8d8d1, limestone);
    for (const u of [x - 1, x + 0.014]) {
      f.window(u, 5.86, 0.986, 2.6, 0.162, ivory, 1, 2, 0.25);
      if (dx !== 0) f.window(u, 2.24, 0.986, 2.27, 0.172, ivory, 1, 2, 0.265);
    }
    for (const y of dx === 0 ? [5.73] : [2.11, 4.49, 5.73])
      box(x - 1.21, y, 2.42, 0.139, 0.264, 0.262, limestone, M.STONE);
    box(x - 0.11, 9.79, 0.22, 0.55, 0.253, 0.25, stone);
  }
  for (const dx of [-5.46, -1.82, 1.82, 5.46]) {
    const x = mid + dx;
    if (!near) {
      box(x - 0.36, 1.36, 0.72, 9.1, 0.82, 0.76, limestone);
      continue;
    }
    box(x - 0.57, 1.29, 1.14, 0.94, 1.18, 1.21, stone, M.STONE, true);
    for (const [y, r, t, h] of [
      [2.21, 0.566, 0.566, 0.135],
      [2.345, 0.547, 0.42, 0.161],
      [2.506, 0.42, 0.326, 7.12],
      [9.626, 0.368, 0.402, 0.11],
      [9.736, 0.385, 0.378, 0.237],
      [9.973, 0.382, 0.55, 0.228],
    ]) {
      drum(f, x, y, 0.617, r, t, h, limestone);
    }
    box(x - 0.55, 10.19, 1.1, 0.122, 1.17, 1.17, limestone, M.STONE, true);
  }
  // The street fronts carry their brick parapet a metre above the hall's roof (2179, 4620).
  const north = edge(ctx, b.poly[0], b.poly[1]);
  box(0, H - 0.05, L, 1.0, 0.05, 0.36, s.tint, M.BRICK, near);
  if (near) north.box(0, H - 0.05, north.L, 1.0, 0.05, 0.36, s.tint, M.BRICK, true);
  else north.panel(0, H - 0.05, north.L, 1.0, 0.05, s.tint, M.BRICK);
  const step = civicSteps,
    landing = step.count * step.rise,
    reach = step.landing + step.count * step.tread;
  box(
    mid - step.width / 2,
    -0.42,
    step.width,
    landing + 0.42,
    step.landing,
    step.landing + 0.05,
    stone,
    M.CONCRETE,
    true,
  );
  if (!near) return;
  for (let i = 0; i < step.count; i++) {
    const height = (i + 1) * step.rise;
    box(
      mid - step.width / 2,
      -0.49,
      step.width,
      height + 0.49,
      reach - i * step.tread,
      step.tread + 0.018,
      0xb3aba0,
      M.CONCRETE,
      true,
    );
    panel(mid - step.width / 2, height - 0.031, step.width, 0.03, reach - i * step.tread + 0.004, 0xe4dacc);
  }
  for (const dx of [-7, -1.69, 1.69, 7]) {
    const x = mid + dx;
    rail(f, x, landing + 0.91, step.landing, -landing, step.tread * step.count, 0.056, iron);
    for (let i = 0; i <= 8; i++) {
      const h = landing - i * step.rise;
      box(x, h - 0.145, 0.053, 1.067, step.landing + i * step.tread, 0.055, iron, M.PLAIN, true);
    }
  }
  for (const u of [0, L - 8.62]) {
    for (const y of [10.07, 10.56, 11.37, 11.62]) box(u, y, 8.62, 0.155, 0.317, 0.32, limestone, M.STONE);
    for (let i = 0; i < 4; i++) {
      const x = u + i * 2.16;
      panel(x + 0.105, 10.79, 1.946, 0.484, 0.157, s.tint, M.BRICK);
      box(x + 0.09, 11.754, 0.48, 1.193, 0.158, 0.17, s.tint, M.BRICK);
      if (i % 2 === 0) box(x + 0.04, 1.994, 0.69, 0.5, 0.19, 0.18, stone, M.STONE);
    }
  }
  for (const y of [10.264, 10.534, 11.387, 11.575]) box(mid - 6.39, y, 12.78, 0.127, 1.23, 1.2, limestone, M.STONE);
  label(mid - 5.31, 10.684, 10.62, 0.686, 0.568, s.text, '#837d71');
  box(mid - 1.2, landing, 2.4, 3.27, 0.205, 0.22, limestone, M.STONE);
  for (const x of [mid - 0.87, mid]) f.door(x, landing, 0.87, 2.35, 0.272, ivory);
  f.window(mid - 0.87, 3.74, 1.74, 0.67, 0.253, ivory, 1, 1, 0.22);
  for (const x of [mid - 1.37, mid + 1.18]) {
    box(x, 3.84, 0.19, 0.364, 0.41, 0.43, 0xc7a765, M.PORCH_LAMP, true);
    box(x - 0.037, 4.19, 0.264, 0.07, 0.44, 0.42, iron);
  }
  box(mid - 1.36, 4.615, 2.72, 0.112, 0.417, 0.43, limestone);
  pitched(f, mid - 1.34, 4.717, 2.68, 0.91, 0.39, ivory);
  pitched(f, mid - 1.12, 4.753, 2.24, 0.734, 0.415, 0xb2ae9f);
  pitched(f, mid - 0.909, 4.821, 1.818, 0.536, 0.42, 0xd5cfc2);
  // Municipal forecourt, equipment, flowerbeds and folded flags.
  const foot = (u, d) => {
    const [x, , z] = p(u, 0, d);
    return ctx.ground(x, z) - ctx.floor;
  };
  for (const u of [2, 4.5, 6.42, L - 3.64, L - 2.47]) {
    const y = foot(u, 1.01);
    box(u, y - 0.08, 0.9, 1.015, 1.23, 0.9, 0x7c827d, M.METAL, true);
    panel(u + 0.057, y + 0.107, 0.784, 0.74, 1.238, 0x505962, M.LOUVER);
  }
  for (const [i, u] of [1.67, 4.18].entries()) {
    const h = i ? 7.93 : 7.15;
    box(u, -0.29, 0.084, h + 0.34, 4.46, 0.09, 0xc7c6bc, M.METAL, true);
    for (let j = 0; j < 9; j++) {
      const q = (k, v) =>
        p(u + 0.048 - k * 0.198, h - 0.108 - v - 0.035 * k - 0.07 * Math.sin(k), 4.416 + Math.sin(k * 1.07) * 0.132);
      ctx.buf.face(
        [q(j, 0), q(j + 1, 0), q(j + 1, 0.97), q(j, 0.97)],
        i ? [1, 1, 1] : [0.022, 0.044, 0.15],
        i ? M.FLAG : M.PLAIN,
        [
          [j / 9, 1],
          [(j + 1) / 9, 1],
          [(j + 1) / 9, 0],
          [j / 9, 0],
        ],
      );
    }
  }
  const base = foot(3.12, 7.02);
  box(1.22, base - 0.19, 3.91, 2.04, 7.02, 0.53, 0x603f38, M.BRICK, true);
  panel(1.426, base + 0.292, 3.5, 1.305, 7.036, 0xe7dfcc);
  label(1.62, base + 0.945, 3.11, 0.461, 7.064, 'CITY HALL', '#5a4432');
  label(1.575, base + 0.466, 3.2, 0.49, 7.064, 'Chillicothe', '#293d48');
  planter(ctx, f, mid - 1.548, foot(mid, 9.726), 9.726, 3.096, 28);
  planter(ctx, f, L - 7.17, foot(L - 7, 7.381), 7.381, 6.09, 42);
  for (const u of [mid - 2.04, mid + 1.47]) planter(ctx, f, u, landing, 1.26, 0.597, 6);
  hallSides(ctx, s, edge, levels);
  for (const [u, d, w] of [
    [3, 9, 2],
    [19, 16, 3.9],
    [12, 19, 2.6],
  ]) {
    box(u, H, w, 0.68, -d, 1.89, 0xa9a296, M.METAL, true);
    panel(u + 0.13, H + 0.094, w - 0.26, 0.477, -d + 0.016, 0x4e585c, M.LOUVER);
  }
}

export function buildCivicFront(ctx, s, edge) {
  const f = edge(ctx, ctx.b.poly[s.i], ctx.b.poly[s.j]);
  if (s.key === 'hall') return cityHall(ctx, f, s, edge);
  if (s.key === 'donut') return donutPalace(ctx, f, s, edge);
  if (s.key === 'clipper') return clipper(ctx, f, s);
  if (s.key === 'warren') return warren(ctx, f, s);
  if (['north', 'oriel', 'pale'].includes(s.key)) return buildWest(ctx, f, s, edge);
  if (['college', 'hoods'].includes(s.key)) return college(ctx, f, s, edge);
  return webster(ctx, f, s, edge);
}

function stripes(f, x, y, w) {
  const { p, face, panel } = f;
  const count = Math.round(w / 0.28);
  for (let j = 0; j < count; j++) {
    const a = x + (j * w) / count,
      t = w / count;
    for (const [u, r, tone] of [
      [0, 0.74, 0x244537],
      [0.74, 0.81, 0xc9bb8e],
      [0.81, 0.953, 0x864431],
      [0.953, 1, 0xe0c8a6],
    ]) {
      const l = a + u * t,
        h = a + r * t;
      face([p(l, y, 0.98), p(h, y, 0.98), p(h, y + 0.59, 0.08), p(l, y + 0.59, 0.08)], tone);
      panel(l, y - 0.13, h - l, 0.134, 0.98, tone);
    }
  }
}
function warren(ctx, f, s) {
  const { L, box, panel, label } = f,
    { near, mat: M } = ctx;
  panel(0.79, 3.52, L - 1.58, 3.07, 0.062, 0x857565);
  // Two dark doors and a show window set in the brick (photo 4620).
  if (!near) {
    panel(0.52, 0.02, 1.15, 2.39, 0.06, iron);
    panel(1.99, 0.49, L - 2.51, 1.93, 0.06, iron);
    return;
  }
  for (const u of [0.035, L - 0.78]) box(u, 3.44, 0.745, 3.21, 0.746, 0.75, s.tint, M.BRICK);
  box(0.039, 3.36, L - 0.078, 0.147, 0.886, 0.89, iron);
  box(0.13, 6.48, L - 0.26, 0.13, 0.813, 0.812, limestone);
  const x = L * 0.5;
  f.arch(x - 0.814, 3.47, 1.628, 2.78, 0.11, iron, ivory);
  for (const u of [x - 0.824, x]) f.door(u, 3.5, 0.814, 2.1, 0.136, ivory);
  // A shallow balcony with narrow black ironwork, two chairs and a table.
  for (let j = 0; j < 23; j++) box(0.735 + (j * (L - 1.47)) / 22, 3.45, 0.026, 1.02, 0.852, 0.027, iron, M.PLAIN, true);
  for (const y of [3.53, 4.45]) box(0.71, y, L - 1.42, 0.046, 0.877, 0.061, iron, M.PLAIN, true);
  for (const u of [0.99, L - 1.56]) {
    box(u, 3.91, 0.55, 0.076, 0.781, 0.481, iron, M.PLAIN, true);
    box(u, 3.985, 0.55, 0.414, 0.336, 0.082, iron, M.PLAIN, true);
    for (const a of [u, u + 0.491]) box(a, 3.45, 0.053, 0.49, 0.679, 0.064, bronze, M.PLAIN, true);
  }
  box(3.49, 4.06, 0.582, 0.044, 0.72, 0.47, oak, M.PLAIN, true);
  box(3.75, 3.43, 0.071, 0.63, 0.493, 0.08, iron, M.PLAIN, true);
  for (const y of [2.65, 6.73]) stripes(f, 0.025, y, L - 0.05);
  box(x - 0.675, 7.53, 1.35, 0.462, 0.15, 0.164, limestone, M.STONE);
  label(x - 0.643, 7.589, 1.286, 0.355, 0.182, s.text, '#746658');
  for (const u of [0.52, L - 1.58]) f.door(u, 0.02, 1.15, 2.39, 0.138, iron);
  f.window(1.99, 0.49, 1.67, 1.93, 0.113, bronze, 1, 1, 0.31);
  label(L - 1.536, 1.61, 1.068, 0.324, 0.203, 'The Loft');
  box(0.088, 1.35, 0.387, 0.235, 0.231, 0.233, iron);
}

function hood(f, x, y, w, h, c) {
  const { p, face, panel } = f;
  const q = (i, d) => p(x - w * 0.5 * Math.cos((i * Math.PI) / 16), y + h * Math.sin((i * Math.PI) / 16), d);
  for (let i = 0; i < 16; i++) {
    face([p(x, y, 1.243), q(i + 1, 1.243), q(i, 1.243)], c);
    face([q(i, 1.243), q(i + 1, 1.243), q(i + 1, 0), q(i, 0)], c);
  }
  panel(x - w * 0.5, y - 0.112, w, 0.12, 1.243, c);
}
function clipper(ctx, f, s) {
  const { L, box, panel, label } = f,
    { near, mat: M } = ctx;
  for (const x of [1.4, 6.54, 11.63]) {
    if (!near) {
      panel(x - 0.53, 4.24, 1.06, 2.96, 0.05, iron);
      continue;
    }
    f.arch(x - 0.52, 4.18, 1.04, 3, 0.07, 0x434244, limestone);
    f.window(x - 0.49, 4.19, 0.98, 2.57, 0.106, ivory, 1, 2, 0.29);
    panel(x - 0.414, 4.278, 0.828, 0.91, 0.158, 0x5e5147);
    // Small painted barber emblems inside the lower panels.
    for (let i = 0; i < 6; i++) {
      const a = x - 0.333 + i * 0.107;
      panel(a, 4.45, 0.074, 0.26 + 0.31 * Math.sin(i * 0.7), 0.169, i % 2 ? 0xbe9167 : 0xcac3b5);
    }
  }
  if (!near) return;
  for (const x of [0.34, 4.84]) f.window(x, 0.66, 1.932, 1.57, 0.089, 0x584338, 1, 1, 0.22);
  f.door(3.046, 0.038, 1.138, 2.4, 0.143, green);
  f.awning(0.05, 2.42, 6.92, green);
  hood(f, 3.62, 2.44, 1.94, 0.93, green);
  box(2.454, 3.563, 2.4, 0.841, 0.153, 0.158, limestone);
  label(2.514, 3.94, 2.28, 0.411, 0.176, s.text, '#29375b');
  label(2.8, 3.68, 1.708, 0.238, 0.18, 'HAIR SALON', '#584139');
  box(8.21, 1.07, 2.66, 1.038, 0.102, 0.106, ivory);
  label(8.27, 1.46, 2.54, 0.571, 0.125, 'Haircuts', '#ad423b');
  label(8.41, 1.153, 2.26, 0.27, 0.126, 'Walk-ins Welcome', '#2e3a48');
  for (const x of [5.978, 7.56]) {
    box(x, 0.19, 0.162, 1.88, 0.218, 0.22, ivory);
    for (let i = 0; i < 7; i++) {
      const y = 0.276 + 0.238 * i;
      f.face(
        [f.p(x, y, 0.233), f.p(x + 0.162, y + 0.101, 0.233), f.p(x + 0.162, y + 0.211, 0.233), f.p(x, y + 0.11, 0.233)],
        i % 2 ? 0x3b5276 : 0xb44237,
      );
    }
  }
  for (const u of [0.49, 2.1]) {
    box(u, 0.01, 0.075, 0.487, 1.98, 0.64, iron, M.PLAIN, true);
    box(u, 0.44, 0.079, 0.57, 1.37, 0.096, iron, M.PLAIN, true);
  }
  for (let i = 0; i < 5; i++) box(0.385, 0.46, 1.942, 0.06, 1.411 + i * 0.124, 0.102, green, M.WOOD, true);
  for (let i = 0; i < 4; i++) box(0.385, 0.573 + i * 0.119, 1.942, 0.091, 1.471, 0.064, green, M.WOOD, true);
  box(L - 0.47, -0.17, 0.116, 7.49, 0.161, 0.16, 0x5a4540);
}

// The three brick shops west of the painted pair, measured on photo 5604 (May 2026).
const lettering = (W, H, draw) => (c, w, h) => { c.scale(w / W, h / H); c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c); };
const PETALS = lettering(260, 65, c => {
  c.fillStyle = '#d9dadb'; c.fillRect(0, 0, 260, 65); c.strokeStyle = '#8b8d90'; c.lineWidth = 3; c.strokeRect(2, 2, 256, 61);
  c.fillStyle = '#4b4d52'; c.font = 'italic 36px "Snell Roundhand","Brush Script MT",cursive'; c.fillText('Petals & More', 130, 27, 236); c.font = '10px Arial'; c.fillText('FLOWER SHOP LLC', 172, 54);
});
const BANNER = lettering(330, 78, c => { c.fillStyle = '#a9a4c9'; c.fillRect(0, 0, 330, 78); c.fillStyle = '#f7f6fa'; c.font = 'bold 46px Georgia'; c.textAlign = 'right'; c.fillText('S', 66, 37); c.font = 'bold 36px Georgia'; c.textAlign = 'left'; c.fillText('ENSENICH', 68, 41, 236); });
const ENGINE = lettering(200, 120, c => {
  c.strokeStyle = '#4c433b'; c.fillStyle = '#4c433b'; c.lineWidth = 4; c.beginPath(); c.ellipse(100, 60, 92, 52, 0, 0, 2 * Math.PI); c.stroke();
  c.fillRect(62, 48, 78, 24); c.fillRect(124, 28, 26, 44); c.fillRect(70, 26, 9, 22); c.fillRect(96, 36, 12, 12); c.fillRect(48, 70, 108, 5);
  for (const [x, r] of [[72, 11], [96, 11], [124, 14]]) { c.beginPath(); c.ellipse(x, 80, r, r, 0, 0, 2 * Math.PI); c.fill(); }
});
/** Straight cloth awning with closed cheeks and a scalloped edge. */
function cloth(f, u, w, y0, y1, depth, c, edge = c) {
  const { p, face, panel } = f, q = [p(u, y0, depth), p(u + w, y0, depth), p(u + w, y1, 0.06), p(u, y1, 0.06)];
  face(q, c); face([...q].reverse(), c); panel(u, y0 - 0.12, w, 0.12, depth, edge);
  for (let i = 0, n = Math.round(w / 0.3); i < n; i++) face([p(u + (w * i) / n, y0 - 0.12, depth), p(u + (w * (i + 0.5)) / n, y0 - 0.19, depth), p(u + (w * (i + 1)) / n, y0 - 0.12, depth)], edge);
  face([p(u, y0, 0.06), p(u, y0, depth), p(u, y1, 0.06)], c); face([p(u + w, y1, 0.06), p(u + w, y0, depth), p(u + w, y0, 0.06)], c);
}
function webster(ctx, f, s, edge) {
  const { L, box, panel, p, face } = f,
    { b, near, mat: M, top: t } = ctx;
  const bread = s.key === 'bread',
    ribbon = s.key === 'ribbon';
  if (bread) {
    const wall = edge(ctx, b.poly[1], b.poly[2]);
    const start = 4.12;
    wall.panel(start, 0.06, wall.L - start - 0.025, 7.96, 0.046, 0x93afbe);
    if (near) {
      ctx.signs.push({
        text: s.text,
        painted: true,
        mural: true,
        corners: wall.rect(start, 0.062, wall.L - start - 0.025, 7.961, 0.061),
        drawLettering: paintBread,
      });
      wall.arch(2.09, 4.13, 1.057, 3.01, 0.059, iron, limestone);
      wall.window(1.59, 4.155, 1, 2.57, 0.107, ivory, 1, 2, 0.23);
      wall.door(0.459, 0.036, 0.976, 2.314, 0.138, bronze);
      wall.box(1.55, 2.097, 1.13, 0.593, 0.42, 0.429, 0x837e75, M.METAL);
      wall.panel(1.65, 2.16, 0.94, 0.437, 0.446, 0x585550, M.LOUVER);
      planter(ctx, wall, 0.336, -0.07, 3.954, 2.757, 32);
    }
  }
  panel(0, -0.35, L, t + 0.35, 0.012, s.tint, M.BRICK);
  box(0, t - 0.08, L, 0.1, 0.06, 0.32, 0xb0a698);
  const pane = (u, y, w, h, d, tint = 0.14) => face(f.rect(u, y, w, h, d), [0.1, 0.1, tint], M.GLASS);
  const lamp = (u, y, c) => { box(u, y + 0.1, 0.05, 0.05, 0.48, 0.48, c, M.PLAIN, true); box(u - 0.09, y - 0.08, 0.22, 0.17, 0.56, 0.22, c, M.PLAIN, true); };
  if (bread) {
    // Green awnings over two blinded windows, a brown glass door between them and three lamps for a sign that is gone.
    for (const u of [0.35, 3.95]) {
      if (!near) { panel(u, 2.3, 1.45, 1, 0.5, green); continue; }
      panel(u + 0.14, 0.98, 1.12, 1.35, 0.03, limestone); pane(u + 0.2, 1.05, 1, 1.22, 0.045, 0.5); for (let i = 1; i < 8; i++) panel(u + 0.2, 1.05 + i * 0.15, 1, 0.02, 0.055, 0xd8d8d2);
      box(u + 0.08, 0.86, 1.24, 0.12, 0.1, 0.1, 0x9a8876); cloth(f, u, 1.45, 2.3, 3.32, 0.95, 0x22725a, 0x1c614c);
    }
    panel(2.6, 0, 1.12, 2.45, 0.035, 0x3a2d26);
    if (!near) return;
    f.door(2.7, 0.03, 0.92, 2.2, 0.06, 0x4a372c); panel(2.76, 0.12, 0.8, 0.14, 0.11, 0xb79a5b);
    for (const u of [1.26, 2.47, 3.7]) lamp(u, 7.1, iron);
    return;
  }
  if (ribbon) {
    panel(0.3, 0.3, L - 0.6, 1.85, 0.03, 0x33302e);
    if (!near) { panel(0.65, 7.2, L - 1.3, 0.9, 0.05, 0x9a95bb); panel(0, 2.1, L, 1.45, 0.9, 0xc6b49f); for (const u of [1.15, 3.45]) panel(u, 4.35, 1.05, 2.05, 0.03, 0xaeb2b3); return; }
    // Corbelled top, two many-paned windows under brick soldiers, a folded cloth banner lit by four lamps.
    for (let u = 0.05; u < L - 0.1; u += 0.27) box(u, 8.62, 0.14, 0.2, 0.09, 0.1, s.tint, M.BRICK); box(0, 8.82, L, 0.14, 0.1, 0.12, s.tint, M.BRICK);
    for (const u of [1.15, 3.45]) {
      panel(u - 0.04, 6.4, 1.13, 0.26, 0.025, 0x7d3f32, M.BRICK); panel(u, 4.35, 1.05, 2.05, 0.03, 0xe9ebe9); pane(u + 0.05, 4.4, 0.95, 1.95, 0.045, 0.3);
      for (let i = 1; i < 4; i++) panel(u + 0.05 + i * 0.2375 - 0.012, 4.4, 0.024, 1.95, 0.055, 0xe9ebe9); for (let i = 1; i < 6; i++) panel(u + 0.05, 4.4 + i * 0.325 - (i === 3 ? 0.03 : 0.012), 0.95, i === 3 ? 0.06 : 0.024, 0.056, 0xe9ebe9);
      box(u - 0.05, 4.25, 1.15, 0.1, 0.08, 0.1, 0xb9aea0);
    }
    // Swallow-tailed ends, folded behind the middle of the banner.
    for (const [u, k] of [[0.6, 1], [L - 0.6, -1]]) {
      const turn = (v) => face(k > 0 ? v : v.reverse(), v.length > 3 ? 0x9a95bb : 0x6f6a93), notch = p(u + k * 0.2, 7.36, 0.05), mid = p(u + k, 7.36, 0.05);
      turn([p(u, 7, 0.05), p(u + k, 7, 0.05), mid, notch]); turn([notch, mid, p(u + k, 7.72, 0.05), p(u, 7.72, 0.05)]);
      turn([p(u + k * 0.56, 7.4, 0.06), p(u + k, 7, 0.06), p(u + k, 7.4, 0.06)]);
    }
    panel(1.12, 7.4, L - 2.24, 0.76, 0.07, 0xa9a4c9);
    ctx.signs.push({ corners: f.rect(1.14, 7.42, L - 2.28, 0.72, 0.085), text: s.text, painted: true, drawLettering: BANNER });
    for (const u of [1.3, 2.35, 3.45, 4.5]) lamp(u, 8.42, iron);
    cloth(f, 0.02, L - 0.04, 2.15, 3.55, 1.25, 0xc9b7a1, 0xbda98f);
    const on = (u, k) => p(u, 2.15 + 1.4 * k, 1.265 - 1.19 * k); ctx.signs.push({ corners: [on(3.2, 0.12), on(5.0, 0.12), on(5.0, 0.88), on(3.2, 0.88)], text: 'Locomotive', painted: true, drawLettering: ENGINE });
    // Show windows over panelled bases, the door set between them.
    for (const [u, w] of [[0.42, 1.62], [3.05, 2.1]]) { panel(u, 0.02, w, 0.62, 0.04, 0x6d3a2e, M.BRICK); panel(u, 0.62, w, 0.46, 0.055, 0xc9ae86); panel(u + 0.1, 0.71, w - 0.2, 0.28, 0.065, 0x3f4659); panel(u + 0.13, 0.74, w - 0.26, 0.22, 0.07, 0xc9ae86); pane(u, 1.1, w, 1.0, 0.05); }
    f.door(2.14, 0.03, 0.84, 2.08, 0.05, 0x5b4632);
    return;
  }
  // Petals & More: red band under a terracotta coping, grey sign board, shake awning over a low brick front.
  panel(0, 3.15, L, 1.1, 0.03, 0x71302a);
  if (!near) { panel(0, 2.35, L, 0.85, 0.75, 0x857c70); panel(0.5, 0.3, 4.7, 2, 0.03, 0x33322f); panel(1.9, 3.24, 2.6, 0.66, 0.1, 0xd9dadb); return; }
  box(0, 4.2, L, 0.14, 0.1, 0.12, 0xb96f52);
  for (let u = 0.22; u < L; u += 0.34) panel(u, 3.15, 0.02, 1.05, 0.04, 0x5d2621);
  box(1.9, 3.24, 2.6, 0.66, 0.16, 0.1, 0xb9bbbd); ctx.signs.push({ corners: f.rect(1.92, 3.26, 2.56, 0.62, 0.175), text: s.text, painted: true, drawLettering: PETALS });
  for (const u of [2.1, 3.15, 4.3]) lamp(u, 3.98, ivory);
  // Shakes in four courses of uneven length.
  const C = 4, at = k => [2.38 + (3.18 - 2.38) * k, 0.98 - 0.9 * k];
  for (let r = 0; r < C; r++) for (let i = 0, n = 21; i < n; i++) {
    const [y, d] = at(r / C), [y1, d1] = at((r + 1) / C), u = (L * i) / n, w = L / n - 0.02, o = 0.05 * Math.sin(i * 2.7 + r * 1.9);
    face([p(u, y - 0.04 + o, d + 0.05), p(u + w, y - 0.04 + o, d + 0.05), p(u + w, y1, d1 + 0.02), p(u, y1, d1 + 0.02)], [0x8c8478, 0x7a7267, 0x9a9285, 0x6f685e][(i * 3 + r * 5) % 4], M.PLAIN);
  }
  face([p(L, 2.38, 0.95), p(0, 2.38, 0.95), p(0, 3.18, 0.05), p(L, 3.18, 0.05)], 0x4b453d); face([p(0, 2.38, 0.05), p(0, 2.38, 0.98), p(0, 3.18, 0.05)], 0x7a7267); face([p(L, 3.18, 0.05), p(L, 2.38, 0.98), p(L, 2.38, 0.05)], 0x7a7267);
  panel(0.4, 0.95, 4.9, 1.45, 0.03, 0x3b332d);
  for (const [u, w] of [[0.5, 1.65], [3.55, 1.65]]) pane(u, 1.08, w, 1.2, 0.045);
  panel(2.3, -0.02, 1.05, 2.42, 0.04, 0x3b332d); f.door(2.38, 0.02, 0.88, 2.28, 0.05, 0xd5d6d2); panel(5.3, 0, 0.82, 2.22, 0.04, 0x37322f); box(5.38, 1.0, 0.05, 0.14, 0.09, 0.05, 0xb9b3a0);
  box(3.45, -0.25, 0.55, 0.6, 1.25, 0.5, 0xb58f74, M.PLAIN, true); for (let i = 0; i < 6; i++) box(3.44 + (i % 3) * 0.19, 0.34, 0.17, 0.22 + 0.05 * (i % 2), 1.24 - (i > 2 ? 0.24 : 0), 0.2, [0x55713c, 0xe7e2dc, 0x67864a][i % 3], M.PLAIN, true);
}

// Seven hooded sash windows under one cornice across both college shops (photo 4622, October 2025).
const WASH = 0x66808c, TRIMRED = 0x9d4b3c;
function hoodedSash(ctx, f, x, centre) {
  const { box, panel } = f, w = 0.92, y = 4.98, h = 2.05;
  panel(x - w / 2 - 0.1, y - 0.02, w + 0.2, h + 0.06, 0.06, TRIMRED);
  f.window(x - w / 2, y, w, h, 0.09, ivory, 1, 1, 0.24);
  box(x - w / 2 - 0.14, y - 0.14, w + 0.28, 0.13, 0.17, 0.18, ivory);
  // Cast hood: scrolled ears, a shallow arch and a rosette.
  for (const [u, t, ww] of [[-0.78, 6.78, 0.24], [0.54, 6.78, 0.24]]) { box(x + u, t, ww, 0.42, 0.2, 0.2, ivory); panel(x + u + 0.06, t + 0.08, 0.12, 0.12, 0.21, TRIMRED); }
  for (const [u, t, ww] of [[-0.72, 7.1, 0.5], [-0.3, 7.2, 0.6], [0.22, 7.1, 0.5]]) box(x + u, t, ww, 0.22, 0.19, 0.2, ivory);
  if (centre) { pitched(f, x - 0.82, 7.36, 1.64, 0.36, 0.23, TRIMRED); box(x - 0.13, 7.38, 0.26, 0.4, 0.28, 0.2, ivory); }
  else box(x - 0.62, 7.4, 1.24, 0.06, 0.22, 0.2, TRIMRED);
  panel(x - 0.08, 7.24, 0.16, 0.14, 0.2, WASH);
}
function college(ctx, f, s, edge) {
  const { b, mat: M, near } = ctx,
    { box, panel, L } = f;
  const north = s.key === 'college';
  panel(0, -0.3, L, 9.35, 0.044, WASH, M.BRICK);
  if (!near) panel(0.22, 0.46, L - 0.44, 2.46, 0.071, 0x36404a);
  if (north) {
    const wall = edge(ctx, b.poly[3], b.poly[2]);
    wall.panel(0.25, 0.484, wall.L - 0.49, 8.25, 0.052, 0x8da1a6);
    if (near)
      ctx.signs.push({
        corners: wall.rect(0.25, 0.484, wall.L - 0.49, 8.25, 0.087),
        text: s.text,
        painted: true,
        mural: true,
        drawLettering: paintCollege,
      });
  }
  // Red pressed-metal eave over a white bracketed frieze.
  box(0, 8.86, L, 0.36, 0.52, 0.55, 0xa64b3c, M.METALROOF);
  if (!near) { box(0, 7.6, L, 1.26, 0.2, 0.22, ivory); return; }
  box(0, 7.55, L, 0.08, 0.16, 0.17, TRIMRED);
  box(0, 7.63, L, 0.66, 0.1, 0.12, ivory);
  box(0, 8.29, L, 0.09, 0.2, 0.22, TRIMRED);
  box(0, 8.38, L, 0.48, 0.3, 0.33, ivory);
  const bays = Math.round(L / 1.62), bay = L / bays;
  for (let i = 0; i < bays; i++) {
    for (let k = 0; k < 3; k++) { const u = (i + 0.24 + k * 0.26) * bay - 0.13; panel(u, 7.72, 0.28, 0.34, 0.11, WASH); panel(u + 0.07, 8.02, 0.14, 0.14, 0.112, WASH); }
    for (let k = 0; k < 4; k++) panel((i + 0.16 + k * 0.2) * bay, 8.46, 0.2, 0.28, 0.31, k % 2 ? TRIMRED : 0xd8b9a6);
  }
  for (let i = 0; i <= bays; i++) { const u = Math.min(L - 0.24, Math.max(0, i * bay - 0.12)); box(u, 7.5, 0.24, 1.36, 0.42, 0.42, ivory); box(u - 0.03, 8.5, 0.3, 0.36, 0.5, 0.5, ivory); panel(u + 0.06, 8.02, 0.12, 0.12, 0.43, TRIMRED); }
  const ends = north ? [L - 0.34] : [0];
  for (const u of ends) { box(u, 7.2, 0.34, 1.75, 0.46, 0.5, ivory, M.PLAIN, true); box(u + 0.03, 8.95, 0.28, 0.45, 0.6, 0.6, ivory, M.PLAIN, true); box(u, 9.4, 0.34, 0.09, 0.63, 0.66, TRIMRED, M.PLAIN, true); }
  if (north) {
    for (const x of [1.68, 3.25, 4.82]) hoodedSash(ctx, f, x, x === 3.25);
    // Card shop: white sign board, papered show windows and a white door.
    panel(0.2, 2.8, L - 0.42, 1.2, 0.06, 0x7f979b);
    box(0.22, 3.08, 3.55, 0.92, 0.13, 0.12, 0xf4f2ec);
    ctx.signs.push({ corners: f.rect(0.26, 3.1, 3.47, 0.88, 0.15), text: 'PINCH HITTER', painted: true, drawLettering: cardShop });
    box(0.15, 2.78, L - 0.36, 0.2, 0.12, 0.13, 0x587079);
    panel(0.2, 0.55, L - 0.4, 2.25, 0.05, 0x9ca19f);
    for (let i = 0; i < 4; i++) panel(0.26 + i * 1.1, 0.62, 1.04, 2.05, 0.075, 0xf3f1eb);
    for (let j = 0; j < 3; j++) ctx.signs.push({ corners: f.rect(0.26, 0.72 + j * 0.62, 4.36, 0.5, 0.09), text: 'Trading cards', painted: true, drawLettering: (g, w, h) => cardRow(g, w, h, j) });
    f.door(4.84, 0.05, 1.05, 2.4, 0.1, 0xefece5);
    panel(L - 0.3, 0.05, 0.12, 2.7, 0.09, TRIMRED);
    return;
  }
  for (const x of [1.64, 3.15, 4.64, 6.86]) hoodedSash(ctx, f, x, x === 6.86);
  // Central gable with its cast date, shared with the shop next door.
  for (const [w, h, d, c] of [[2.5, 1.35, 0.56, TRIMRED], [2.2, 1.18, 0.58, ivory], [1.7, 0.92, 0.6, WASH]]) pitched(f, 6.9 - w / 2, 8.55, w, h, d, c);
  f.label(6.45, 8.66, 0.9, 0.26, 0.62, '1883', '#22282c');
  box(6.2, 9.86 - 1.35, 0.1, 0.3, 0.6, 0.6, ivory);
  // Chiropractor: white beam, red-framed transom, two show windows either side of the recessed door.
  box(0.35, 4.08, 5.95, 0.27, 0.22, 0.24, ivory);
  for (const u of [2.2, 4.0, 5.95]) panel(u, 4.15, 0.13, 0.13, 0.23, TRIMRED);
  panel(0.35, 0.05, 5.6, 4.04, 0.06, TRIMRED);
  panel(0.5, 0, 5.3, 0.75, 0.09, WASH, M.BRICK);
  for (const [u, w] of [[0.5, 1.72], [2.3, 0.5], [3.12, 0.74], [3.98, 1.86]]) panel(u, 3.16, w, 0.84, 0.08, 0x8b9793, M.GLASS);
  for (const [u, w] of [[0.5, 2.36], [4.02, 1.84]]) {
    panel(u, 0.78, w, 2.3, 0.08, 0xd9d8cd);
    panel(u + 0.05, 0.83, w - 0.1, 2.2, 0.095, 0x6d7e78, M.GLASS);
    panel(u + 0.07, 0.88, w * (u > 3 ? 0.92 : 0.6), 2.1, 0.1, 0xbfc6b9); for (let i = 0; i < 9; i++) panel(u + 0.07, 1.0 + i * 0.23, w * (u > 3 ? 0.92 : 0.6), 0.03, 0.102, 0x98a196);
  }
  f.label(4.12, 1.32, 1.66, 0.28, 0.115, 'CHIROPRACTOR', '#26324a');
  panel(2.92, 0.02, 1.06, 3.06, 0.07, 0x2b2f32);
  f.door(3.0, 0.04, 0.9, 2.25, 0.1, 0xb9bdb9);
  box(2.05, 3.32, 0.05, 0.62, 1.0, 0.42, 0xe6e4dc, M.PLAIN, true);
  // Stair door to the upper floor.
  panel(6.32, 2.75, 1.06, 1.12, 0.07, 0x7f979b);
  panel(6.32, -0.1, 1.06, 2.85, 0.06, 0x20252b);
  panel(6.32, 0, 0.12, 2.75, 0.075, 0x8d4234);
  for (let i = 0; i < 3; i++) box(6.46, 0, 0.9, 0.17 * (i + 1), 0.1 - i * 0.02, 0.05, 0x5d7079);
  // A historical picture gallery on the green wall facing the small diner.
  const wall = edge(ctx, b.poly[1], b.poly[4]);
  wall.panel(0.046, 0, wall.L - 0.09, 9.075, 0.073, 0x5f7748, M.STUCCO);
  ctx.signs.push({
    text: 'Historic Chillicothe',
    painted: true,
    mural: true,
    corners: wall.rect(0.068, 0.072, wall.L - 0.135, 8.986, 0.097),
    drawLettering: paintGallery,
  });
}
// Lettering for the card shop, on white. The game names are plain words, not logo artwork.
function cardShop(g, w, h) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold italic ${h * 0.4}px Georgia, serif`; g.fillStyle = '#d9a032';
  g.fillText('Pokémon', w * 0.25, h * 0.52, w * 0.44);
  g.fillStyle = '#e07a4a'; g.beginPath(); g.ellipse(w * 0.75, h * 0.36, w * 0.18, h * 0.28, 0, 0, Math.PI * 2); g.fill();
  g.font = `bold ${h * 0.24}px Georgia, serif`; g.fillStyle = '#3c2a24'; g.fillText('PINCH HITTER', w * 0.75, h * 0.36, w * 0.32);
  g.font = `${h * 0.13}px Helvetica, sans-serif`; g.fillStyle = '#6a7078'; g.fillText('Sports Cards  ·  Games', w * 0.75, h * 0.78, w * 0.4);
}
function cardRow(g, w, h, row) {
  const words = [['Pokémon', 'TOPPS', 'Pokémon', 'BOWMAN'], ['Pokémon', 'BOWMAN', 'Pokémon', 'PANINI'], ['Pokémon', 'PANINI', 'Pokémon', 'TOPPS']][row];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  words.forEach((word, i) => {
    const x = w * (0.12 + i * 0.253);
    if (word === 'PANINI') { g.fillStyle = '#e9a23a'; g.fillRect(x - w * 0.095, h * 0.18, w * 0.19, h * 0.62); }
    g.font = `bold ${word === 'Pokémon' ? 'italic ' : ''}${h * 0.56}px ${word === 'Pokémon' ? 'Georgia, serif' : 'Helvetica, sans-serif'}`;
    g.fillStyle = word === 'Pokémon' ? '#d39b3f' : word === 'PANINI' ? '#8f2a22' : '#b93137';
    g.fillText(word, x, h * 0.5, w * 0.2);
  });
}

// Donut Palace's pole board as it reads from the corner (5590): crowns over the name, a red arrow for the drive-thru.
const DONUT_BOARD = (g, w, h) => {
  g.scale(w / 310, h / 165); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#c9545a'; g.fillRect(0, 0, 310, 165); g.fillStyle = '#f3efec'; g.fillRect(4, 4, 302, 157);
  g.strokeStyle = '#b9848a'; g.lineWidth = 3;
  for (const x of [32, 278]) { g.beginPath(); g.moveTo(x - 20, 40); g.lineTo(x - 24, 16); g.lineTo(x - 10, 28); g.lineTo(x, 10); g.lineTo(x + 10, 28); g.lineTo(x + 24, 16); g.lineTo(x + 20, 40); g.lineTo(x - 20, 40); g.stroke(); }
  g.fillStyle = '#d0353c'; g.font = 'bold 44px Arial'; g.fillText('DONUT', 155, 31, 178); g.font = 'bold 52px Arial'; g.fillText('PALACE', 155, 77, 262);
  g.beginPath(); g.moveTo(14, 118); g.lineTo(56, 102); g.lineTo(296, 102); g.lineTo(296, 134); g.lineTo(56, 134); g.fill();
  g.fillStyle = '#f6f1ee'; g.font = 'bold 27px Arial'; g.fillText('DRIVE THRU', 180, 119, 200);
  g.fillStyle = '#a03a40'; g.font = 'bold 15px Arial'; g.fillText('Where The Customer is King', 155, 148, 280);
};
/** A light under a low segmental arch: pale casing with the dark pane set inside it. */
function archedLight(g, u, y, w, h, rise, d) {
  const head = (inset, out) => {
    const a = u + inset, b = u + w - inset, foot = y + inset, spring = y + h - rise, pts = [g.p(a, foot, out), g.p(b, foot, out)];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(g.p(b + (a - b) * t, spring - inset * 0.4 + rise * (1 - (2 * t - 1) ** 2) - inset * 0.6, out)); }
    return pts;
  };
  g.face(head(0, d), 0xe9e4d8);
  g.face(head(0.1, d + 0.02), [0.1, 0.12, 0.2], g.glass);
}
function donutPalace(ctx, f, s, edge) {
  const { near, mat: M, b } = ctx,
    { p, box, face, L } = f;
  // A red ribbed gable with wide white soffits at the ends (5590, July 2023).
  const over = 0.55, rake = 0.8, left = -over, right = L + over, m = L / 2, eave = 3.056, peak = 5.14, d = 22.97, red = 0xc65a5e;
  for (const [a, h, c, k] of [[left, eave, m, peak], [m, peak, right, eave]]) {
    face([p(a, h, rake), p(c, k, rake), p(c, k, -d - rake), p(a, h, -d - rake)], red, M.METALROOF, 5.5, d + 2 * rake);
    face([p(a, h - 0.16, rake), p(c, k - 0.16, rake), p(c, k, rake), p(a, h, rake)], ivory);
    if (near) face([p(a, h - 0.16, 0), p(c, k - 0.16, 0), p(c, k - 0.16, rake), p(a, h - 0.16, rake)], 0xe6e3dc);
  }
  pitched(f, 0, 3.21, L, 1.8, 0.016, s.tint);
  const rear = edge(ctx, b.poly[0], b.poly[3]);
  pitched(rear, 0, 3.21, L, 1.8, 0.012, s.tint);
  if (!near) return;
  f.door(1.09, 0.014, 1.32, 2.486, 0.079, 0x2c2622);
  f.label(1.218, 2.02, 1.086, 0.377, 0.156, 'OPEN', '#f47d77');
  f.panel(m - 0.16, 4.15, 0.32, 0.14, 0.05, 0xe8e2d2);
  for (const [i, g] of [edge(ctx, b.poly[3], b.poly[2]), edge(ctx, b.poly[1], b.poly[0])].entries()) {
    g.box(-rake, 2.86, d + 2 * rake, 0.19, over + 0.03, over + 0.02, ivory, undefined, true);
    g.panel(0, -0.7, d, 0.72, 0.034, 0xb6afa1, M.CONCRETE);
    if (i) for (let j = 0; j < 3; j++) archedLight(g, 1.12 + j * 2.994, 1.42, 2.1, 1.1, 0.42, 0.05);
    else {
      // The street side: one arched light, the dark glass door, then six more arched lights; the downpipe at the corner.
      for (const u of [0.73, 5.94, 8.86, 11.8, 14.65, 17.55, 20.42]) archedLight(g, u, 1.42, 2.14, 1.1, 0.42, 0.05);
      g.door(3.8, 0.02, 1.14, 2.48, 0.06, 0x2c2622);
      g.box(d - 0.2, -0.5, 0.11, 3.2, 0.13, 0.1, ivory, undefined, true);
      face([p(0.05, 2.7, 0.13 - 1), p(0.05, 2.8, 0.13 - 1), p(-over, 2.96, 0.13 - 1.6), p(-over, 2.86, 0.13 - 1.6)], ivory);
    }
  }
  // The pole sign stands by the walk at the corner and faces traffic on both approaches.
  const at = 1638.2;
  for (const [a, c] of [[[129.45, at + 0.1], [132.55, at + 0.1]], [[132.55, at - 0.1], [129.45, at - 0.1]]]) {
    const g = edge(ctx, a, c);
    g.box(0, 3.62, 3.1, 1.65, 0.014, 0.1, 0xb45045, M.PLAIN, true);
    ctx.signs.push({ corners: g.rect(0.02, 3.64, 3.06, 1.61, 0.03), text: 'DONUT PALACE', painted: true, drawLettering: DONUT_BOARD });
  }
  box(b.poly[2][1] - at - 0.1, -0.7, 0.2, 4.4, 131.1 - b.poly[2][0], 0.2, 0xb8484a, M.PLAIN, true);
}
