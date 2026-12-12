// 400-block Locust Street brick row (shell id 104326408): west-facing two-storey
// storefronts, with 443 (Joyful Seasons) at z ~1897 and 445 just north of it.
// Decisions: every face is wound from an explicit outward normal (north -Z,
// south +Z, east +X, west -X); UVs are world metres; layered parts keep >=2 cm
// offsets to avoid z-fighting; housing derives bounds from buf, so none returned.
import { Color } from 'three';

const rgb = hex => new Color(hex).toArray();
const BRICKS = [0x8d4a35, 0x7a3f2f, 0x9b5a3f, 0x6f3a2c, 0xa0614a, 0x84503c].map(rgb);
const [cream, black, tan, darkTan, glassTint, warm, sill, roofCol, brickSide, dark, shadowCol] =
  [0xe6d8b6, 0x1b1a19, 0xb39a72, 0x8c7652, 0x2b3a40, 0xffd9a0, 0xcdbf9f, 0x4a4643, 0x7d4635, 0x141618, 0x3b3936].map(rgb);
// Poly corners: NW, SW (facade, west) and NE, SE (rear, east).
const Z0 = 1849.55, Z1 = 1922.07, X0 = 258.09, X1 = 257.36, EAST0 = 290.67, EAST1 = 289.94, EZ0 = 1849.89, EZ1 = 1922.41;
const SEASONS = [1894.45, 1899.95], NEXT = [1888.45, 1894.45];
const W = [-1, 0, 0], E = [1, 0, 0], N = [0, 0, -1], S = [0, 0, 1], U = [0, 1, 0], D = [0, -1, 0];

function bays() {
  const out = [];
  const run = (a, b, n) => { for (let i = 0; i < n; i++) out.push([a + (b - a) * i / n, a + (b - a) * (i + 1) / n]); };
  run(Z0, NEXT[0], 6); out.push(NEXT, SEASONS); run(SEASONS[1], Z1, 4);
  return out;
}

export function buildSeasonsFront(buf, b, { ground = 0, lod = 0, mat } = {}) {
  const signs = [], base = buf.triangles ?? 0;
  if (b?.id !== undefined && b.id !== 104326408) return { triangles: 0, signs };
  const far = lod === 'far' || lod > 0;
  const H = b?.height ?? 9.3, P = mat?.PLAIN, BRICK = mat?.BRICK ?? P, GL = mat?.GLASS ?? P, LAMP = mat?.PORCH_LAMP ?? P;
  const xAt = z => X0 + (X1 - X0) * (z - Z0) / (Z1 - Z0);
  // `o` = metres out (west) from the facade plane.
  const p = (z, y, o) => [xAt(z) - o, ground + y, z];
  // Wind CCW about the requested outward normal; UV = world metres on the face plane.
  const face = (pts, n, col, m = P) => {
    const [a, c, d] = pts, u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const dot = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    if (dot < 0) pts = pts.slice().reverse();
    const uv = Math.abs(n[1]) > 0.7 ? q => [q[0], q[2]] : Math.abs(n[0]) > 0.7 ? q => [q[2], q[1] - ground] : q => [q[0], q[1] - ground];
    buf.face(pts, col, m, pts.map(uv));
  };
  const plate = (z0, z1, y0, y1, o, col, m, n = W) => face([p(z0, y0, o), p(z1, y0, o), p(z1, y1, o), p(z0, y1, o)], n, col, m);
  // Box projecting from the wall; `sides` picks front/top/bottom/north/south (back is hidden).
  function box(z0, z1, y0, y1, o0, o1, col, m = P, sides = 'ftbns') {
    if (sides.includes('f')) plate(z0, z1, y0, y1, o1, col, m);
    if (sides.includes('t')) face([p(z0, y1, o0), p(z1, y1, o0), p(z1, y1, o1), p(z0, y1, o1)], U, col, m);
    if (sides.includes('b') && y0 > 0.05) face([p(z0, y0, o0), p(z1, y0, o0), p(z1, y0, o1), p(z0, y0, o1)], D, col, m);
    if (sides.includes('n')) face([p(z0, y0, o0), p(z0, y0, o1), p(z0, y1, o1), p(z0, y1, o0)], N, col, m);
    if (sides.includes('s')) face([p(z1, y0, o0), p(z1, y0, o1), p(z1, y1, o1), p(z1, y1, o0)], S, col, m);
  }
  const shade = (c, k) => c.map(v => Math.min(1, v * k));
  const list = bays();
  const g = ground, y = ground + H;

  // Shell: roof, north/south ends and rear so the block is closed from every side.
  face([[X1, y, Z1], [EAST1, y, EZ1], [EAST0, y, EZ0], [X0, y, Z0]], U, roofCol);
  face([[X0, g, Z0], [EAST0, g, EZ0], [EAST0, y, EZ0], [X0, y, Z0]], N, brickSide, BRICK);
  face([[X1, g, Z1], [EAST1, g, EZ1], [EAST1, y, EZ1], [X1, y, Z1]], S, brickSide, BRICK);
  face([[EAST0, g, EZ0], [EAST1, g, EZ1], [EAST1, y, EZ1], [EAST0, y, EZ0]], E, shade(brickSide, 0.9), BRICK);
  // 443 black awning is visible from distance too.
  const awning = (z0, z1) => {
    face([p(z0, 3.25, 0.05), p(z1, 3.25, 0.05), p(z1, 2.75, 1.3), p(z0, 2.75, 1.3)], [-0.36, 0.93, 0], black);
    plate(z0, z1, 2.5, 2.75, 1.3, black);
  };

  if (far) {
    list.forEach(([z0, z1], i) => {
      const brick = i === 7 ? BRICKS[0] : BRICKS[i % BRICKS.length];
      plate(z0, z1, 0, H, 0, brick, BRICK);
      plate(z0 + 0.3, z1 - 0.3, 0.5, 3.0, 0.02, i === 7 ? warm : glassTint, i === 7 ? LAMP : GL);
      plate(z0, z1, H - 0.5, H + 0.25, 0.1, i === 6 ? cream : shade(brick, 0.8));
      plate(z0 + 0.4, z1 - 0.4, 5.0, 6.8, 0.02, glassTint, GL);
    });
    awning(SEASONS[0] + 0.2, SEASONS[1] - 0.2);
    return { triangles: (buf.triangles ?? 0) - base, signs };
  }

  // Blank end/rear walls: plinth, coping and bricked-up openings on offset plates.
  const zN = x => Z0 + (EZ0 - Z0) * (x - X0) / (EAST0 - X0), zS = x => Z1 + (EZ1 - Z1) * (x - X1) / (EAST1 - X1);
  const endPlate = (side, x0, x1, y0, y1, col) => {
    const [zf, n, k] = side < 0 ? [zN, N, -0.03] : [zS, S, 0.03];
    face([[x0, g + y0, zf(x0) + k], [x1, g + y0, zf(x1) + k], [x1, g + y1, zf(x1) + k], [x0, g + y1, zf(x0) + k]], n, col, BRICK);
  };
  for (const side of [-1, 1]) {
    const xa = side < 0 ? X0 : X1, xb = side < 0 ? EAST0 : EAST1;
    endPlate(side, xa, xb, 0, 0.45, shade(brickSide, 0.7));
    endPlate(side, xa - 0.04, xb, H - 0.22, H + 0.08, shade(cream, 0.8));
    for (let k = 0; k < 3; k++) {
      const cx = xa + (xb - xa) * (k + 0.5) / 3;
      endPlate(side, cx - 0.6, cx + 0.6, 4.6, 6.5, shade(brickSide, 0.82));
      endPlate(side, cx - 0.72, cx + 0.72, 6.5, 6.75, shade(cream, 0.85));
    }
  }
  face([[EAST0 + 0.03, g, EZ0], [EAST1 + 0.03, g, EZ1], [EAST1 + 0.03, g + 0.45, EZ1], [EAST0 + 0.03, g + 0.45, EZ0]], E, shade(brickSide, 0.65), BRICK);
  // Contact shadow along the facade base (on the sidewalk, lifted clear of it).
  face([p(Z0, 0.025, 0.02), p(Z1, 0.025, 0.02), p(Z1, 0.025, 0.4), p(Z0, 0.025, 0.4)], U, shadowCol);

  list.forEach(([z0, z1], i) => {
    const is443 = i === 7, is445 = i === 6, w = z1 - z0, mid = (z0 + z1) / 2;
    const brick = is443 ? BRICKS[(i * 5) % 6] : BRICKS[(i * 7 + 2) % 6];
    // Wall field from the storefront band up (closes the 3.15-3.55 gap).
    plate(z0, z1, 3.15, H - 0.66, 0, brick, BRICK);
    plate(z0, z1, 0, 0.12, 0.08, shade(brick, 0.7), BRICK);
    // Pilasters with cream caps.
    for (const [a, c] of [[z0, z0 + 0.34], [z1 - 0.34, z1]]) {
      box(a, c, 0.12, 3.3, 0, 0.12, shade(brick, i % 2 ? 0.92 : 1.06), BRICK, 'fns');
      box(a - 0.02, c + 0.02, 3.3, 3.45, 0, 0.16, cream, P, 'ftb');
    }
    // Storefront: bulkhead, stone sill, display glass with lit/dark interior, recessed door.
    const sz0 = z0 + 0.34, sz1 = z1 - 0.34;
    const dz = is443 ? 1896.5 : mid + (i % 2 ? 0.9 : -0.9), dw = 1.0, zl = dz - dw / 2, zr = dz + dw / 2;
    for (const [a, c] of [[sz0, zl - 0.1], [zr + 0.1, sz1]]) {
      if (c - a < 0.2) continue;
      box(a, c, 0.12, 0.56, 0, 0.06, is443 ? darkTan : shade(tan, 0.85), P, 'fns');
      plate(a + 0.08, c - 0.08, 0.2, 0.48, 0.08, tan);
      box(a, c, 0.56, 0.62, 0, 0.1, sill, P, 'ftbns');
      plate(a, c, 0.62, 2.6, 0.02, glassTint, GL);
      if (is443) {
        plate(a, c, 0.6, 2.6, -0.9, warm, LAMP);
        box(a + 0.3, c - 0.3, 0.12, 0.76, -0.85, -0.3, rgb(0xf4efe4), P, 'ftns');
        box(a + 0.5, a + 0.62, 0.76, 1.1, -0.7, -0.45, rgb(0xb88e50), P, 'ftn');
        box(c - 0.62, c - 0.5, 0.76, 1.1, -0.7, -0.45, rgb(0xb88e50), P, 'fts');
      } else plate(a, c, 0.6, 2.6, -0.9, dark);
      box(a, c, 2.6, 2.68, 0, 0.07, black, P, 'fb');
      plate(a - 0.03, a + 0.03, 0.62, 2.6, 0.05, black);
      plate(c - 0.03, c + 0.03, 0.62, 2.6, 0.05, black);
    }
    box(zl - 0.1, zl, 0, 2.6, 0, 0.06, black, P, 'fn');
    box(zr, zr + 0.1, 0, 2.6, 0, 0.06, black, P, 'fs');
    // Recess: door panel, glass lite, side reveals, soffit and threshold.
    plate(zl, zr, 0, 2.3, -0.6, is443 ? shade(darkTan, 0.6) : black);
    plate(zl + 0.15, zr - 0.15, 0.9, 2.1, -0.58, is443 ? shade(warm, 0.8) : glassTint, is443 ? LAMP : GL);
    face([p(zl, 0, 0), p(zl, 0, -0.6), p(zl, 2.3, -0.6), p(zl, 2.3, 0)], S, shade(tan, 0.7));
    face([p(zr, 0, 0), p(zr, 0, -0.6), p(zr, 2.3, -0.6), p(zr, 2.3, 0)], N, shade(tan, 0.7));
    face([p(zl, 2.3, 0), p(zr, 2.3, 0), p(zr, 2.3, -0.6), p(zl, 2.3, -0.6)], D, shade(black, 1.4));
    face([p(zl, 0.03, 0.04), p(zr, 0.03, 0.04), p(zr, 0.03, -0.6), p(zl, 0.03, -0.6)], U, sill);
    plate(zl, zr, 2.3, 2.6, 0.02, black);
    // Lit transom band with mullions; trim band closes up to the wall field.
    plate(sz0, sz1, 2.68, 3.15, 0.02, is443 ? shade(warm, 0.75) : glassTint, is443 ? LAMP : GL);
    for (let k = 1; k < 4; k++) plate(sz0 + (sz1 - sz0) * k / 4 - 0.025, sz0 + (sz1 - sz0) * k / 4 + 0.025, 2.68, 3.15, 0.05, black);
    box(sz0, sz1, 3.15, 3.3, 0, 0.12, is445 ? cream : shade(brick, 0.75), P, 'ftb');
    // Black awnings on 443 and alternating neighbours, with ends, soffit and shadow.
    if (is443 || i % 3 === 1) {
      const a = z0 + 0.2, c = z1 - 0.2;
      awning(a, c);
      face([p(a, 2.75, 1.3), p(c, 2.75, 1.3), p(c, 3.25, 0.05), p(a, 3.25, 0.05)], [0.36, -0.93, 0], shade(black, 1.6));
      face([p(a, 3.25, 0.05), p(a, 2.5, 1.3), p(a, 2.75, 1.3)], N, black);
      face([p(c, 3.25, 0.05), p(c, 2.5, 1.3), p(c, 2.75, 1.3)], S, black);
      face([p(a, 0.03, 0.42), p(c, 0.03, 0.42), p(c, 0.03, 1.3), p(a, 0.03, 1.3)], U, shadowCol);
    }
    // Upper floor.
    if (is445) {
      box(z0, z1, 3.45, 3.9, 0, 0.08, cream, P, 'ftb');
      plate(mid - 1.2, mid + 1.2, 4.6, 6.6, 0.03, glassTint, GL);
      box(mid - 1.25, mid + 1.25, 4.45, 4.6, 0, 0.14, sill);
      box(mid - 1.25, mid + 1.25, 6.6, 6.85, 0, 0.1, cream);
      for (const s of [-1, 1]) {
        const cz = mid + s * 1.95;
        plate(cz - 0.35, cz + 0.35, 4.8, 6.5, 0.03, glassTint, GL);
        plate(cz - 0.03, cz + 0.03, 4.8, 6.5, 0.06, cream);
        box(cz - 0.4, cz + 0.4, 4.68, 4.8, 0, 0.12, sill);
      }
    } else {
      const n = w > 6 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const cz = z0 + w * (k + 0.5) / n, ww = Math.min(1.0, w / n - 0.7);
        plate(cz - ww / 2, cz + ww / 2, 4.6, 6.7, 0.03, glassTint, GL);
        box(cz - ww / 2 - 0.06, cz + ww / 2 + 0.06, 4.48, 4.6, 0, 0.12, sill);
        box(cz - ww / 2 - 0.1, cz + ww / 2 + 0.1, 6.7, 6.95, 0, is443 ? 0.08 : 0.1, is443 ? cream : shade(brick, 0.8));
        plate(cz - ww / 2, cz + ww / 2, 5.62, 5.68, 0.06, is443 ? darkTan : cream);
      }
    }
    // Cornice: corbel band, frieze (corbels on 443/445), projecting cap.
    box(z0, z1, H - 1.0, H - 0.86, 0, 0.08, shade(brick, 0.85), BRICK, 'ftb');
    if (is443 || is445) for (let k = 0; k < Math.floor(w / 0.75); k++) {
      const cz = z0 + 0.375 + k * 0.75;
      box(cz - 0.08, cz + 0.08, H - 0.86, H - 0.66, 0, 0.12, cream, P, 'fbns');
    }
    box(z0, z1, H - 0.86, H - 0.2, 0, 0.06, is445 ? cream : shade(brick, 1.05), BRICK, 'f');
    box(z0 - 0.02, z1 + 0.02, H - 0.2, H + 0.22, 0, 0.26, is443 ? darkTan : shade(cream, i % 2 ? 0.8 : 0.95),
      P, i === 0 ? 'ftbn' : i === list.length - 1 ? 'ftbs' : 'ftb');
  });

  // 443: painted board above the transom, number on the door head. Corners run
  // bottom-left -> bottom-right -> top-right -> top-left as seen from the street
  // (viewer faces +X, so reading left->right is +Z) and the normal points west.
  const [a, c] = SEASONS;
  box(a + 0.6, c - 0.6, 3.6, 4.3, 0, 0.1, black);
  const corners = [p(a + 0.7, 3.65, 0.12), p(c - 0.7, 3.65, 0.12), p(c - 0.7, 4.25, 0.12), p(a + 0.7, 4.25, 0.12)];
  signs.push({ text: 'Joyful Seasons', ink: '#f1dfb0', painted: true, corners, normal: W, drawLettering: (gx, w, h) => {
    gx.fillStyle = '#1b1a19'; gx.fillRect(0, 0, w, h);
    gx.strokeStyle = '#c9a25a'; gx.lineWidth = h * 0.05; gx.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
    gx.fillStyle = '#f1dfb0'; gx.textAlign = 'center'; gx.textBaseline = 'middle';
    gx.font = 'italic ' + Math.round(h * 0.58) + 'px Georgia'; gx.fillText('Joyful Seasons', w / 2, h * 0.54, w * 0.86);
  } });
  signs.push({ text: '443', ink: '#f6e6bf', painted: true, normal: W,
    corners: [p(1896.15, 2.33, 0.05), p(1896.85, 2.33, 0.05), p(1896.85, 2.57, 0.05), p(1896.15, 2.57, 0.05)] });
  return { triangles: (buf.triangles ?? 0) - base, signs };
}
