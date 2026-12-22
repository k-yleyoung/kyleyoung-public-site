// The mapped courthouse footprint and surveyed roof supply the massing. The west, north,
// and south elevations are fitted to the Commons photos credited in licenses/SOURCES.txt.
// Heights, window spacing, parapet and entrance follow the October 2025 street photo from
// Washington Street (4540); the stone colour is the sunlit wall in the May 2026 one (2176).
export const COURTHOUSE_ID = 204437145;
export const COURTHOUSE_STONE = '#c3b7a8';
// Parapet above the surveyed eave: it hides the tile roof from the near side of the square.
const PARAPET = 1.92, BLOCK = 0.62;

function facePoint(edge, along, y, projection) {
  return [
    edge.A[0] + edge.dir[0] * along + edge.n[0] * projection,
    y,
    edge.A[1] + edge.dir[1] * along + edge.n[1] * projection,
  ];
}

function facade(writer, edge, mat) {
  const { L: length } = edge;
  const p = (along, y, depth) => facePoint(edge, along, y, depth);
  const panel = (a, b, low, high, depth, color, material = mat.PLAIN) => {
    writer.face([p(a, low, depth), p(b, low, depth), p(b, high, depth), p(a, high, depth)],
      color, material, [[0, 0], [b - a, 0], [b - a, high - low], [0, high - low]]);
  };
  function ledge(a, b, low, high, depth, color) {
    panel(a, b, low, high, depth, color);
    writer.face([p(a, high, 0), p(a, high, depth), p(b, high, depth), p(b, high, 0)], color, mat.PLAIN);
    writer.face([p(a, low, depth), p(a, low, 0), p(b, low, 0), p(b, low, depth)], color, mat.PLAIN);
    writer.face([p(a, low, 0), p(a, low, depth), p(a, high, depth), p(a, high, 0)], color, mat.PLAIN);
    writer.face([p(b, low, depth), p(b, low, 0), p(b, high, 0), p(b, high, depth)], color, mat.PLAIN);
  }
  function band(low, high, depth, color) {
    panel(-depth, length + depth, low, high, depth, color);
    writer.face([p(0, high, 0), p(-depth, high, depth), p(length + depth, high, depth), p(length, high, 0)], color, mat.PLAIN);
    writer.face([p(-depth, low, depth), p(0, low, 0), p(length, low, 0), p(length + depth, low, depth)], color, mat.PLAIN);
  }
  function disc(s, y, depth, radius, color, segments = 18) {
    writer.face(Array.from({ length: segments }, (_, i) => {
      const a = (i * 2 * Math.PI) / segments;
      return p(s + Math.cos(a) * radius, y + Math.sin(a) * radius, depth);
    }), color, mat.PLAIN);
  }
  function column(s, low, high, stone, shadow, scale = 1, out = 0) {
    const r = 0.43 * scale;
    ledge(s - r * 1.22, s + r * 1.22, low, low + 0.30 * scale, out + r * 1.2, shadow);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 8;
      const b = ((i + 1) * Math.PI) / 8;
      const shaft = (angle, y, radius) => p(s + Math.cos(angle) * radius, y, Math.sin(angle) * radius + 0.02 + out);
      writer.face([shaft(a, low + 0.30 * scale, r), shaft(b, low + 0.30 * scale, r),
        shaft(b, high - 0.23 * scale, r * 0.84), shaft(a, high - 0.23 * scale, r * 0.84)], stone, mat.PLAIN);
    }
    ledge(s - r * 1.26, s + r * 1.26, high - 0.23 * scale, high, out + r * 1.12, stone);
    for (const side of [-1, 1]) disc(s + side * r, high - 0.12 * scale, out + r * 1.13, 0.14 * scale, stone, 6);
  }
  return { p, panel, ledge, band, disc, column };
}

function drawClock(drawing, center, eave, stone, shadow, dial, metal) {
  const { p, disc, ledge, panel, writer, mat } = drawing;
  const top = eave + PARAPET, y = top + 0.62;
  // Shoulders step up to the round-headed clock stone with its small finial.
  for (const [half, rise] of [[4.3, 0.2], [3.1, 0.46], [2.1, 0.78]]) ledge(center - half, center + half, top - 0.02, top + rise, 0.2 + rise / 20, stone);
  ledge(center - 1.32, center + 1.32, eave + BLOCK, y, 0.28, stone);
  disc(center, y, 0.29, 1.32, stone, 22);
  disc(center, y, 0.31, 1.04, shadow);
  disc(center, y, 0.33, 0.95, stone);
  disc(center, y, 0.35, 0.80, dial);
  ledge(center - 0.26, center + 0.26, y + 1.24, y + 1.42, 0.24, stone);
  disc(center, y + 1.56, 0.2, 0.19, stone, 8);

  const mark = (angle, inside, outside, width) => {
    const q = (r, side) => p(center + Math.sin(angle) * r + Math.cos(angle) * side,
      y + Math.cos(angle) * r - Math.sin(angle) * side, 0.37);
    writer.face([q(inside, -width), q(outside, -width), q(outside, width), q(inside, width)], metal, mat.PLAIN);
  };
  for (let i = 0; i < 12; i++) mark(i * Math.PI / 6, 0.55, 0.71, i % 3 ? 0.025 : 0.04);
  mark(-Math.PI * 0.29, -0.12, 0.40, 0.035);
  mark(Math.PI * 0.29, -0.12, 0.57, 0.023);
  panel(center - 0.04, center + 0.04, y - 0.04, y + 0.04, 0.38, metal);
}

function windowBay(drawing, center, y, width, height, colours, upper) {
  const { p, panel, writer, mat } = drawing;
  const { stone, shadow, sash, glass } = colours;
  const a = center - width / 2;
  const b = center + width / 2;
  panel(a - 0.10, b + 0.10, y - 0.07, y + height + 0.07, 0.037, shadow);
  panel(a, b, y, y + height, 0.043, sash);
  const rail = y + height * 0.57;
  panel(a + 0.095, b - 0.095, y + 0.10, rail, 0.049, glass);
  panel(a + 0.095, b - 0.095, rail + 0.075, y + height - 0.09, 0.049, glass.map(c => c * 1.20));
  panel(a - 0.11, b + 0.11, y - 0.15, y - 0.02, 0.19, stone);
  writer.face([p(a - 0.11, y - 0.02, 0.03), p(a - 0.11, y - 0.02, 0.19), p(b + 0.11, y - 0.02, 0.19), p(b + 0.11, y - 0.02, 0.03)], stone, mat.PLAIN);
  if (upper) {
    panel(a + 0.10, b - 0.10, y - 1.00, y - 0.55, 0.023, shadow);
    panel(a + 0.14, b - 0.14, y - 0.95, y - 0.56, 0.047, stone);
  }
}

// The Washington Street entrance: glazed white doors in a stone porch with paired columns, the
// carved name over them and a balustraded balcony on top.
function frontEntry(drawing, center, floor, colours, signs) {
  const { p, panel, ledge, column, writer, mat } = drawing;
  const { stone, shadow, glass } = colours;
  const white = [0.80, 0.80, 0.77], half = 2.95, deck = 4.45;
  for (let i = 0; i < 2; i++) ledge(center - 3.1 + i * 0.12, center + 3.1 - i * 0.12, floor - 0.35 + i * 0.32, floor - 0.03 + i * 0.32, 1.72 - i * 0.3, i ? stone : shadow);
  const foot = floor + 0.29;
  panel(center - 1.62, center + 1.62, foot, floor + 3.28, 0.05, shadow);
  // Stone transom panel, then the pair of doors between sidelights.
  panel(center - 1.42, center + 1.42, floor + 2.62, floor + 3.16, 0.07, [0.38, 0.31, 0.24]);
  panel(center - 1.42, center + 1.42, foot, floor + 2.55, 0.07, white);
  for (const [a, b] of [[-1.34, -0.86], [-0.76, -0.05], [0.05, 0.76], [0.86, 1.34]]) panel(center + a, center + b, foot + 0.16, floor + 2.46, 0.085, glass, mat.GLASS);
  for (const s of [-0.13, 0.07]) panel(center + s, center + s + 0.06, foot + 0.85, foot + 1.35, 0.11, [0.25, 0.25, 0.24]);
  for (const side of [-1, 1]) {
    ledge(center + side * 2.1 - 0.42, center + side * 2.1 + 0.42, foot, floor + 3.3, 0.36, stone);
    for (const offset of [1.88, 2.55]) column(center + side * offset, foot, floor + 3.32, stone, shadow, 0.5, 0.95);
    // Dark lamp standard and a stone planter beside the steps.
    const post = center + side * 3.2;
    const pillar = (r, low, high, tone) => {
      const c = [[-r, 1.6 + r], [r, 1.6 + r], [r, 1.6 - r], [-r, 1.6 - r]].map(([a, d]) => [post + a, d]);
      for (let i = 0; i < 4; i++) { const [a, d] = c[i], [b, e] = c[(i + 1) % 4]; writer.face([p(a, low, d), p(b, low, e), p(b, high, e), p(a, high, d)], tone, mat.PLAIN); }
      writer.face(c.map(([a, d]) => p(a, high, d)), tone, mat.PLAIN);
    };
    pillar(0.06, floor - 0.1, floor + 3.2, [0.03, 0.03, 0.03]);
    pillar(0.16, floor + 3.2, floor + 3.66, [0.72, 0.71, 0.66]);
    ledge(post + side * 0.5 - 0.42, post + side * 0.5 + 0.42, floor - 0.2, floor + 0.62, 1.5, stone);
    for (let i = 0; i < 7; i++) {
      const x = post + side * 0.5 + 0.34 * Math.cos(i * 2.4), d = 1.08 + 0.32 * Math.sin(i * 2.4);
      writer.face([p(x - 0.24, floor + 0.6, d), p(x + 0.24, floor + 0.6, d), p(x * 0.8 + (post + side * 0.5) * 0.2, floor + 1.28, d)], i % 2 ? [0.10, 0.17, 0.05] : [0.16, 0.22, 0.07], mat.LEAF);
    }
  }
  ledge(center - half, center + half, floor + 3.3, floor + 3.72, 1.36, stone);
  ledge(center - half - 0.05, center + half + 0.05, floor + 3.72, floor + 4.32, 1.42, stone);
  ledge(center - half - 0.2, center + half + 0.2, floor + 4.32, floor + deck, 1.6, stone);
  for (const s of [-half + 0.3, half - 0.3]) ledge(center + s - 0.32, center + s + 0.32, floor + deck, floor + deck + 0.88, 1.42, stone);
  ledge(center - half + 0.6, center + half - 0.6, floor + deck, floor + deck + 0.12, 1.36, stone);
  ledge(center - half - 0.02, center + half + 0.02, floor + deck + 0.86, floor + deck + 1.02, 1.46, stone);
  for (let i = -9; i <= 9; i++) {
    const s = center + i * 0.242;
    // Only the outer face of the small balcony spindles is visible from the street.
    panel(s - 0.066, s + 0.066, floor + deck + 0.12, floor + deck + 0.86, 1.3, stone);
  }

  const textY = floor + 3.83;
  signs.push({
    text: 'Livingston County Courthouse',
    painted: true,
    ink: '#302b21',
    corners: [
      writer.w(p(center + 2.5, textY, 1.43)), writer.w(p(center - 2.5, textY, 1.43)),
      writer.w(p(center - 2.5, textY + 0.38, 1.43)), writer.w(p(center + 2.5, textY + 0.38, 1.43)),
    ],
  });
}

export function buildCourthouseSilhouette(writer, ring, eave, stone, mat) {
  for (const [i, A] of ring.entries()) {
    const B = ring[(i + 1) % ring.length];
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
    const n = [dir[1], -dir[0]];
    const { panel, band, disc } = facade(writer, { A, L, dir, n }, mat);
    band(eave - 0.45, eave + 0.55, 0.85, stone);
    panel(0, L, eave + 0.5, eave + PARAPET, 0.23, stone);
    if (n[0] * writer.fr.r[0] + n[1] * writer.fr.f[0] < 0.70) {
      panel(L / 2 - 2.6, L / 2 + 2.6, eave + PARAPET, eave + PARAPET + 0.62, 0.25, stone);
      disc(L / 2, eave + PARAPET + 0.62, 0.26, 1.32, stone, 10);
    }
  }
}

export function buildCourthouseFacade(writer, { edges, floor, eave, stone, shadow, sash, glass, dial, metal, mat, signs }) {
  const colours = { stone, shadow, sash, glass };
  for (const edge of edges) {
    const { L: length, n } = edge;
    const outsideX = n[0] * writer.fr.r[0] + n[1] * writer.fr.f[0];
    const west = outsideX < -0.70, north = n[0] * writer.fr.r[1] + n[1] * writer.fr.f[1] < -0.70;
    const center = length / 2;
    const wide = length > 27;
    const drawing = { ...facade(writer, edge, mat), writer, mat };
    const { p, panel, ledge, band, column } = drawing;

    // Rusticated ground floor, the tall engaged order above it, then a plain frieze under a deep cornice.
    band(floor + 0.42, floor + 0.56, 0.12, shadow);
    for (const y of [1.0, 1.58, 2.16, 2.74, 3.32]) panel(0, length, floor + y, floor + y + 0.035, 0.018, shadow);
    band(floor + 3.86, floor + 4.12, 0.22, stone);
    band(floor + 5.02, floor + 5.14, 0.10, stone);
    band(floor + 11.78, floor + 11.92, 0.18, stone);
    band(floor + 12.18, floor + 12.40, 0.26, stone);
    band(eave - 0.78, eave - 0.66, 0.24, stone);
    band(eave - 0.40, eave - 0.06, 0.42, stone);
    band(eave - 0.06, eave + 0.22, 0.86, stone);
    band(eave + 0.22, eave + 0.52, 1.02, stone);
    // Dentils under the cornice shelf.
    const dentils = Math.floor(length / 0.86);
    for (let i = 0; i < dentils; i++) panel((i + 0.2) * length / dentils, (i + 0.74) * length / dentils, eave - 0.62, eave - 0.42, 0.3, stone);

    const positions = wide
      ? [0.09, 0.234, 0.323, 0.4115, 0.5, 0.5885, 0.677, 0.766, 0.91]
      : [0.10, 0.25, 0.375, 0.5, 0.625, 0.75, 0.90];
    for (const offset of positions) {
      const s = offset * length;
      windowBay(drawing, s, floor + 5.42, 1.16, 2.08, colours, false);
      windowBay(drawing, s, floor + 9.42, 1.16, 2.16, colours, true);
    }
    for (const offset of wide ? [0.09, 0.234, 0.323, 0.5, 0.677, 0.766, 0.91] : [0.10, 0.25, 0.375, 0.5, 0.625, 0.75, 0.90]) {
      if ((west || north) && Math.abs(offset - 0.5) < (north ? 0.13 : 0.05)) continue;
      windowBay(drawing, offset * length, floor + 1.62, 1.08, 1.68, colours, false);
    }
    for (let i = 1; i < positions.length - 2; i++) {
      column((positions[i] + positions[i + 1]) * center, floor + 5.14, floor + 11.80, stone, shadow);
    }
    for (const s of [length * 0.163, length * 0.837]) {
      ledge(s - 0.3, s + 0.3, floor + 5.14, floor + 11.80, 0.16, stone);
    }

    // Parapet: solid corners, six balustraded openings between piers, and a flat coping. Its back shows from the air.
    const low = eave + 0.52, foot = eave + 0.78, rail = eave + 1.5, top = eave + PARAPET;
    writer.face([p(length, eave - 0.05, -0.34), p(0, eave - 0.05, -0.34), p(0, low + 0.26, -0.34), p(length, low + 0.26, -0.34)], stone, mat.PLAIN);
    ledge(0, length, low, foot, 0.24, stone);
    ledge(-0.05, length + 0.05, rail, top, 0.30, stone);
    writer.face([p(length, rail, -0.34), p(0, rail, -0.34), p(0, top, -0.34), p(length, top, -0.34)], stone, mat.PLAIN);
    writer.face([p(0, top, 0), p(length, top, 0), p(length, top, -0.34), p(0, top, -0.34)], stone, mat.PLAIN);
    const gaps = [[0.18, 0.254], [0.283, 0.347], [0.37, 0.434], [0.566, 0.63], [0.653, 0.717], [0.746, 0.82]];
    let from = 0;
    for (const [a, b] of [...gaps, [1, 1]]) {
      ledge(from * length, a * length, foot, rail, 0.24, stone);
      writer.face([p(a * length, foot, -0.34), p(from * length, foot, -0.34), p(from * length, rail, -0.34), p(a * length, rail, -0.34)], stone, mat.PLAIN);
      from = b;
      const start = a * length, end = b * length, spindles = Math.floor((end - start) / 0.29);
      for (let i = 0; i < spindles; i++) {
        const s = start + (i + 0.5) * (end - start) / spindles;
        panel(s - 0.085, s + 0.085, foot, rail, 0.05, stone);
      }
    }
    // Low raised blocks finish the corners.
    for (const [a, b] of [[0, 0.155], [0.845, 1]]) ledge(a * length, b * length, top, top + 0.2, 0.2, stone);
    if (outsideX < 0.70) drawClock(drawing, center, eave, stone, shadow, dial, metal);
    // Both street entrances have the same porch (4540, 2176); only the Washington Street beam is legible.
    if (west || north) frontEntry(drawing, center, floor, colours, west ? signs : []);
  }
}
