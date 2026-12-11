// The mapped courthouse footprint and surveyed roof supply the massing. The west, north,
// and south elevations are fitted to the Commons photos credited in licenses/SOURCES.txt.
export const COURTHOUSE_ID = 204437145;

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
  function column(s, low, high, stone, shadow, scale = 1) {
    const r = 0.43 * scale;
    ledge(s - r * 1.28, s + r * 1.28, low, low + 0.18 * scale, r * 1.22, shadow);
    ledge(s - r * 1.08, s + r * 1.08, low + 0.18 * scale, low + 0.30 * scale, r * 1.08, stone);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 8;
      const b = ((i + 1) * Math.PI) / 8;
      const shaft = (angle, y, radius) => p(s + Math.cos(angle) * radius, y, Math.sin(angle) * radius + 0.02);
      writer.face([shaft(a, low + 0.30 * scale, r), shaft(b, low + 0.30 * scale, r),
        shaft(b, high - 0.23 * scale, r * 0.84), shaft(a, high - 0.23 * scale, r * 0.84)], stone, mat.PLAIN);
    }
    ledge(s - r * 1.26, s + r * 1.26, high - 0.23 * scale, high, r * 1.12, stone);
    for (const side of [-1, 1]) disc(s + side * r, high - 0.12 * scale, r * 1.13, 0.14 * scale, stone, 8);
  }
  return { p, panel, ledge, band, disc, column };
}

function drawClock(drawing, center, base, stone, shadow, dial, metal) {
  const { p, disc, ledge, panel, writer, mat } = drawing;
  const y = base + 1.32;
  ledge(center - 1.64, center + 1.64, base, y, 0.27, stone);
  disc(center, y, 0.28, 1.45, stone);
  disc(center, y, 0.31, 1.04, shadow);
  disc(center, y, 0.33, 0.91, stone);
  disc(center, y, 0.35, 0.76, dial);
  ledge(center - 0.24, center + 0.24, y + 1.28, y + 1.50, 0.20, stone);

  const mark = (angle, inside, outside, width) => {
    const q = (r, side) => p(center + Math.sin(angle) * r + Math.cos(angle) * side,
      y + Math.cos(angle) * r - Math.sin(angle) * side, 0.37);
    writer.face([q(inside, -width), q(outside, -width), q(outside, width), q(inside, width)], metal, mat.PLAIN);
  };
  for (let i = 0; i < 12; i++) mark(i * Math.PI / 6, 0.53, 0.68, i % 3 ? 0.025 : 0.04);
  mark(-Math.PI * 0.29, -0.12, 0.40, 0.035);
  mark(Math.PI * 0.29, -0.12, 0.57, 0.023);
  panel(center - 0.04, center + 0.04, y - 0.04, y + 0.04, 0.38, metal);
}

function windowBay(drawing, center, y, width, height, colours, upper) {
  const { panel, ledge } = drawing;
  const { stone, shadow, sash, glass } = colours;
  const a = center - width / 2;
  const b = center + width / 2;
  panel(a - 0.10, b + 0.10, y - 0.07, y + height + 0.07, 0.037, shadow);
  panel(a, b, y, y + height, 0.043, sash);
  const rail = y + height * 0.57;
  panel(a + 0.095, b - 0.095, y + 0.10, rail, 0.049, glass);
  panel(a + 0.095, b - 0.095, rail + 0.075, y + height - 0.09, 0.049, glass.map(c => c * 1.20));
  ledge(a - 0.11, b + 0.11, y - 0.15, y - 0.02, 0.19, stone);
  if (upper) {
    panel(a + 0.10, b - 0.10, y - 1.00, y - 0.55, 0.023, shadow);
    panel(a + 0.14, b - 0.14, y - 0.95, y - 0.56, 0.047, stone);
  }
}

function frontEntry(drawing, center, floor, colours, signs) {
  const { p, panel, ledge, column, writer } = drawing;
  const { stone, shadow, sash, glass } = colours;
  ledge(center - 2.86, center + 2.86, floor - 0.19, floor, 1.37, shadow);
  ledge(center - 2.66, center + 2.66, floor, floor + 0.13, 1.16, stone);
  panel(center - 1.66, center + 1.66, floor + 0.13, floor + 2.73, 0.029, shadow);
  panel(center - 1.46, center + 1.46, floor + 0.14, floor + 2.57, 0.045, glass);
  for (const offset of [-0.79, 0, 0.79]) {
    panel(center + offset - 0.042, center + offset + 0.042, floor + 0.14, floor + 2.67, 0.060, sash);
  }
  ledge(center - 2.66, center + 2.66, floor + 2.80, floor + 3.18, 1.06, stone);
  ledge(center - 2.79, center + 2.79, floor + 3.17, floor + 3.29, 1.17, stone);
  ledge(center - 2.72, center + 2.72, floor + 3.73, floor + 3.84, 1.10, stone);
  for (let i = -8; i <= 8; i++) {
    const s = center + i * 0.29;
    // Only the outer face of the small balcony spindles is visible from the street.
    panel(s - 0.064, s + 0.064, floor + 3.29, floor + 3.73, 0.94, stone);
  }
  for (const offset of [-2.23, -1.82, 1.82, 2.23]) column(center + offset, floor + 0.13, floor + 2.81, stone, shadow, 0.40);

  const textY = floor + 2.89;
  signs.push({
    text: 'Livingston County Courthouse',
    painted: true,
    ink: '#302b21',
    corners: [
      writer.w(p(center + 2.56, textY, 1.069)), writer.w(p(center - 2.56, textY, 1.069)),
      writer.w(p(center - 2.56, textY + 0.23, 1.069)), writer.w(p(center + 2.56, textY + 0.23, 1.069)),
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
    band(eave - 0.45, eave + 0.04, 0.58, stone);
    panel(0, L, eave, eave + 0.92, 0.23, stone);
    if (n[0] * writer.fr.r[0] + n[1] * writer.fr.f[0] < 0.70) {
      panel(L / 2 - 1.55, L / 2 + 1.55, eave + 0.92, eave + 1.47, 0.25, stone);
      disc(L / 2, eave + 1.47, 0.26, 1.43, stone, 10);
    }
  }
}

export function buildCourthouseFacade(writer, { edges, floor, eave, stone, shadow, sash, glass, dial, metal, mat, signs }) {
  const colours = { stone, shadow, sash, glass };
  for (const edge of edges) {
    const { L: length, n } = edge;
    const outsideX = n[0] * writer.fr.r[0] + n[1] * writer.fr.f[0];
    const west = outsideX < -0.70;
    const center = length / 2;
    const wide = length > 27;
    const drawing = { ...facade(writer, edge, mat), writer, mat };
    const { panel, ledge, band, column } = drawing;

    // Shallow limestone projections and the two-storey engaged order above the ground level.
    band(floor + 0.16, floor + 0.30, 0.095, shadow);
    band(floor + 3.16, floor + 3.30, 0.11, shadow);
    band(floor + 3.67, floor + 3.96, 0.29, stone);
    band(floor + 4.00, floor + 4.11, 0.17, stone);
    band(eave - 2.51, eave - 2.35, 0.18, stone);
    band(eave - 2.26, eave - 2.05, 0.24, stone);
    band(eave - 0.84, eave - 0.70, 0.29, shadow);
    band(eave - 0.51, eave - 0.25, 0.52, stone);
    band(eave - 0.17, eave + 0.04, 0.63, stone);

    const positions = wide
      ? [0.08, 0.211, 0.308, 0.404, 0.5, 0.596, 0.692, 0.789, 0.92]
      : [0.10, 0.25, 0.375, 0.5, 0.625, 0.75, 0.90];
    for (const offset of positions) {
      const s = offset * length;
      windowBay(drawing, s, floor + 4.48, 1.24, 1.99, colours, false);
      windowBay(drawing, s, floor + 8.38, 1.24, 2.03, colours, true);
    }
    for (const offset of [0.092, 0.205, 0.312, 0.5, 0.688, 0.795, 0.908]) {
      if (!west || offset !== 0.5) windowBay(drawing, offset * length, floor + 1.00, 1.05, 1.49, colours, false);
    }
    for (let i = 1; i < positions.length - 2; i++) {
      column((positions[i] + positions[i + 1]) * center, floor + 4.09, eave - 2.36, stone, shadow);
    }
    for (const s of [length * 0.16, length * 0.84]) {
      ledge(s - 0.25, s + 0.25, floor + 4.10, eave - 2.39, 0.14, stone);
    }

    // A low stone balustrade in front of the terracotta roof and the three visible clock gables.
    for (const [a, b] of [[0, 0.14], [0.31, 0.34], [0.66, 0.69], [0.86, 1]]) {
      ledge(a * length, b * length, eave, eave + 0.94, 0.27, stone);
    }
    for (const [a, b] of [[0.14, 0.31], [0.34, 0.66], [0.69, 0.86]]) {
      const start = a * length;
      const end = b * length;
      ledge(start, end, eave, eave + 0.16, 0.28, stone);
      ledge(start, end, eave + 0.77, eave + 0.95, 0.28, stone);
      const spindles = Math.floor((end - start) / 0.41);
      for (let i = 0; i < spindles; i++) {
        const s = start + (i + 0.5) * (end - start) / spindles;
        panel(s - 0.093, s + 0.093, eave + 0.16, eave + 0.77, 0.24, stone);
      }
    }
    if (outsideX < 0.70) drawClock(drawing, center, eave + 0.15, stone, shadow, dial, metal);
    if (west) frontEntry(drawing, center, floor, colours, signs);
  }
}
