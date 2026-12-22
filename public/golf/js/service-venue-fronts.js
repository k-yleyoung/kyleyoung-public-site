import { serviceVenue } from './service-venues.js';

/** Builds frontage detail on the existing street-facing wall, in the building mesh batch. */
export function serviceFront(W, key, entry, walls, signs, lin, mat) {
  const venue = serviceVenue(key);
  if (!venue?.exterior || !entry) return false;
  const { e, P, s, dy, dh } = entry;
  const [, , fascia, ink] = venue.exterior;
  const accent = lin(fascia), dark = lin('#353137'), pale = lin('#e9ddc9');
  const width = Math.min(e.L - 0.35, venue.service === 'display' ? 6.7 : 7.4);
  const center = Math.max(width / 2 + 0.17, Math.min(e.L - width / 2 - 0.17, s));
  const top = Math.min(e.top - 0.09, dy + 3.92);
  const bottom = Math.max(dy + dh + 0.12, top - 0.86);
  if (width < 2 || top - bottom < 0.32) return false;

  const left = center - width / 2, right = center + width / 2;
  const face = (a, b, low, high, out, colour) =>
    W.face([P(a, low, out), P(b, low, out), P(b, high, out), P(a, high, out)], colour, mat.PLAIN);
  const ledge = (a, b, y, back, front, colour) =>
    W.face([P(a, y, back), P(a, y, front), P(b, y, front), P(b, y, back)], colour, mat.PLAIN);

  // Raised sign cabinet, then the letter texture in the shared sign atlas.
  face(left, right, bottom, top, 0.12, accent);
  ledge(left, right, top, 0.01, 0.12, dark);
  face(left, right, top - 0.04, top, 0.135, pale);
  let a = W.w(P(left + 0.1, bottom + 0.035, 0.147));
  let b = W.w(P(right - 0.1, bottom + 0.035, 0.147));
  const [ox, , oz] = W.w(P(center, top, 1.0));
  const [cx, , cz] = W.w(P(center, top, 0.0));
  if ((a[2] - b[2]) * (ox - cx) + (b[0] - a[0]) * (oz - cz) < 0) [a, b] = [b, a];
  signs.push({
    text: venue.sign, painted: true, ink,
    corners: [a, b, [b[0], top - 0.05, b[2]], [a[0], top - 0.05, a[2]]],
  });

  const awningHalf = Math.min(width / 2, 2.7, s, e.L - s);
  const awningY = dy + dh + 0.025;
  const reach = key === 'sonic' ? 1.72 : key === 'codes' ? 0.84 : 1.16;
  ledge(s - awningHalf, s + awningHalf, awningY, 0.01, reach, dark);
  face(s - awningHalf, s + awningHalf, awningY - 0.11, awningY, reach, accent);
  for (const side of [-1, 1]) {
    const u = s + side * Math.min(awningHalf - 0.12, 1.30);
    face(u - 0.085, u + 0.085, dy + 1.74, dy + 2.08, 0.095, dark);
    face(u - 0.058, u + 0.058, dy + 1.79, dy + 1.99, 0.11, pale);
  }
  if (['burger', 'grill', 'taco', 'carhop'].includes(venue.service)) {
    const perpendicular = walls.filter(w => w.L >= 4 && Math.abs(w.n[0] * e.n[0] + w.n[1] * e.n[1]) < 0.4)
      .reduce((longest, w) => !longest || w.L > longest.L ? w : longest, null);
    if (perpendicular) {
      const { A, dir, n, L } = perpendicular;
      const at = Math.min(3.2, L * 0.5);
      const q = (u, y, d) => [A[0] + dir[0] * (at + u) + n[0] * d, y, A[1] + dir[1] * (at + u) + n[1] * d];
      W.face([q(-1.02, dy + 1.0, 0.105), q(1.02, dy + 1.0, 0.105),
        q(1.02, dy + 2.22, 0.105), q(-1.02, dy + 2.22, 0.105)], dark, mat.PLAIN);
      W.face([q(-0.91, dy + 1.11, 0.12), q(0.91, dy + 1.11, 0.12),
        q(0.91, dy + 2.1, 0.12), q(-0.91, dy + 2.1, 0.12)], [0.2, 0.1, 0.32], mat.GLASS,
        [[0, 0], [1, 0], [1, 1], [0, 1]]);
      W.face([q(-1.10, dy + 1.09, 0.01), q(-1.10, dy + 1.09, 0.33),
        q(1.10, dy + 1.09, 0.33), q(1.10, dy + 1.09, 0.01)], pale, mat.PLAIN);
      W.face([q(-1.06, dy + 2.23, 0.13), q(1.06, dy + 2.23, 0.13),
        q(1.06, dy + 2.46, 0.13), q(-1.06, dy + 2.46, 0.13)], accent, mat.PLAIN);
    }
  }
  return true;
}
