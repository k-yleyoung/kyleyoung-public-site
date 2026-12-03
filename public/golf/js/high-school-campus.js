// Exterior artwork for the Hornet Road campus. The map footprint and civic protection
// still come from the world data. The raised roof volumes use the site's LiDAR datum.
import { ShapeUtils, Vector2 } from 'three';

const NAME = 'Chillicothe High School';

const WINGS = [
  { roof: 244.9, outline: [[-86.3, -1347.2], [-45, -1347.8], [-46, -1297.5], [-85.4, -1297.6]] },
  { roof: 244.9, outline: [[-3, -1344.6], [42.3, -1345.4], [42.7, -1296.4], [-3, -1295.8]] },
  { roof: 246, outline: [[-46.4, -1357.2], [-20, -1357.5], [-20, -1284], [-48.1, -1283.8]] },
  { roof: 250.4, outline: [[-46.5, -1385.6], [-20.8, -1386.2], [-20.1, -1351], [-46.5, -1350.4]] },
  { roof: 246.3, outline: [[-48, -1283.6], [9.8, -1284.1], [11.5, -1246], [-35, -1237], [-48, -1250]] },
  { roof: 251.9, outline: [[-34, -1267], [10.8, -1268], [11.4, -1239], [-29, -1239.3], [-42, -1248], [-42, -1259]] },
];

// Surveyed outside corners of the distant shell. Small alcoves and sub-metre roof steps
// are resolved by the close mesh, while the classroom wings and two tall masses read from afar.
const DISTANT_OUTLINE = [
  [-20.9, -1395.8], [-20.8, -1386.2], [-46.6, -1385.6], [-46.4, -1357.2],
  [-59.9, -1347.5], [-86.3, -1347.2], [-85.4, -1297.6], [-48.4, -1297.5],
  [-47.7, -1264.1], [-59.5, -1252.8], [-35.2, -1231.3], [11.6, -1238.3],
  [9.9, -1284.1], [2.2, -1296], [42.7, -1296.4], [42.3, -1345.4],
  [-4.8, -1344.6], [-1.1, -1396.0],
];
const DISTANT_WINGS = [WINGS[2], WINGS[3], WINGS[5]];

export function isHighSchoolCampus(b) {
  if (b.kind !== 'school' || b.name !== NAME || !Array.isArray(b.poly)) return false;
  const xs = b.poly.map(([x]) => x);
  const zs = b.poly.map(([, z]) => z);
  return Math.min(...xs) < -78 && Math.max(...xs) > 35
    && Math.min(...zs) > -1420 && Math.min(...zs) < -1380
    && Math.max(...zs) > -1240 && Math.max(...zs) < -1210;
}

export function buildHighSchoolCampus(W, b, { floor, base, ground, detail, signs, colour, mat }) {
  const plaster = colour('#d3cbc0');
  const coping = colour('#e4ded3');
  const masonry = colour('#9c5946');
  const membrane = colour('#e7e2d9');
  const recess = colour('#514944');
  const frames = colour('#aaa398');
  const greenRoof = colour('#416b56');
  const toLocal = (p) => W.fr.toLocal(...p);
  const local = ([x, y, z]) => {
    const [u, v] = W.fr.toLocal(x, z);
    return [u, y, v];
  };
  const face = (pts, col, material, uv) => W.face(pts.map(local), col, material, uv);
  const flatRoof = (ring, y) => {
    const triangles = ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), []);
    for (const triangle of triangles) {
      const points = triangle.map(i => ring[i]).reverse();
      W.face(points.map(([u, v]) => [u, y, v]), membrane, mat.MEMBRANE, points);
    }
  };
  function wallShell(outline, bottom, roof, trim = true) {
    const ring = outline.map(toLocal);
    flatRoof(ring, roof);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const c = ring[(i + 1) % ring.length];
      const top = trim ? roof - 0.18 : roof;
      W.wall(a, c, bottom, top, masonry, detail ? mat.VARIEGATED_BRICK : mat.BRICK, 0, floor);
      if (trim) W.wall(a, c, top, roof + 0.08, coping, mat.CONCRETE);
    }
  }

  const lowRoof = 244.2;
  wallShell(detail ? b.poly : DISTANT_OUTLINE, base, lowRoof, false);
  for (const { outline, roof } of detail ? WINGS : DISTANT_WINGS) wallShell(outline, lowRoof, roof, detail);

  const panel = (P, a, b, bottom, top, depth, col, material = mat.PLAIN, uv) => {
    face([P(a, bottom, depth), P(b, bottom, depth), P(b, top, depth), P(a, top, depth)], col, material, uv);
  };
  function glass(P, left, right, bottom, top, depth, bays) {
    panel(P, left - 0.1, right + 0.1, bottom - 0.1, top + 0.1, depth, recess);
    for (let i = 0; i < bays; i++) {
      const a = left + (right - left) * i / bays;
      const b = left + (right - left) * (i + 1) / bays;
      panel(P, a, b, bottom, top, depth + 0.02, frames);
      panel(P, a + 0.045, b - 0.045, bottom + 0.045, top - 0.045, depth + 0.045,
        [0.1, 0.1, 0.38], mat.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  function sign(P, text, width, height, centre, depth, colour) {
    signs.push({ kind: 'school', text, colour, painted: true, corners: [
      P(-width / 2, centre - height / 2, depth), P(width / 2, centre - height / 2, depth),
      P(width / 2, centre + height / 2, depth), P(-width / 2, centre + height / 2, depth),
    ] });
  }
  function portico({ x, z, nx, nz, width, depth, label }) {
    const P = (u, y, v) => [x + nz * u + nx * v, y, z - nx * u + nz * v];
    const half = width / 2;
    const y0 = ground(x, z) + 0.06;
    const beam = y0 + 3.25;
    const eave = beam + 0.52;
    const ridge = eave + 1.55;
    const roofEnd = depth + 0.24;
    const roofStart = -0.24;
    const r = half + 0.2;
    face([P(-r, eave, roofStart), P(-r, eave, roofEnd), P(0, ridge, roofEnd), P(0, ridge, roofStart)],
      greenRoof, mat.METALROOF, [[-r, 0], [-r, depth], [0, depth], [0, 0]]);
    face([P(0, ridge, roofStart), P(0, ridge, roofEnd), P(r, eave, roofEnd), P(r, eave, roofStart)],
      greenRoof, mat.METALROOF, [[0, 0], [0, depth], [r, depth], [r, 0]]);
    face([P(-r, eave, roofEnd), P(r, eave, roofEnd), P(0, ridge, roofEnd)], plaster, mat.PLAIN);
    if (!detail) return;
    face([P(r, eave, roofStart), P(-r, eave, roofStart), P(0, ridge, roofStart)], plaster, mat.PLAIN);
    for (const side of [-1, 1]) {
      face([P(0, ridge, roofEnd + 0.01), P(side * r, eave, roofEnd + 0.01),
        P(side * r, eave - 0.16, roofEnd + 0.01), P(0, ridge - 0.16, roofEnd + 0.01)], greenRoof, mat.PLAIN);
      face([P(side * r, eave, roofStart), P(side * r, eave, roofEnd),
        P(side * r, eave - 0.16, roofEnd), P(side * r, eave - 0.16, roofStart)], greenRoof, mat.PLAIN);
    }
    panel(P, -half, half, beam, eave, depth, coping);
    face([P(-half, beam, depth), P(half, beam, depth), P(half, beam, 0), P(-half, beam, 0)], plaster, mat.PLAIN);
    const apron = [[-half, 0], [half, 0], [half, depth + 1.1], [-half, depth + 1.1]]
      .map(([u, v]) => {
        const [px, , pz] = P(u, 0, v);
        return [px, ground(px, pz) + 0.08, pz];
      });
    apron.reverse();
    face(apron, plaster, mat.CONCRETE, apron.map(([px, , pz]) => [px, pz]));
    for (const u of [-half + 0.42, half - 0.42]) {
      face([P(u - 0.16, beam, 0), P(u + 0.16, beam, 0),
        P(u + 0.16, beam, depth), P(u - 0.16, beam, depth)], coping, mat.PLAIN);
      for (const at of [0.60, depth - 0.42]) {
        const ring = [[u - 0.29, at - 0.29], [u + 0.29, at - 0.29], [u + 0.29, at + 0.29], [u - 0.29, at + 0.29]];
        const bottom = Math.min(...ring.map(([a, c]) => {
          const [px, , pz] = P(a, 0, c);
          return ground(px, pz) - 0.1;
        }));
        for (let i = 0; i < ring.length; i++) {
          const [a, c] = ring[i];
          const [b, d] = ring[(i + 1) % ring.length];
          face([P(a, bottom, c), P(b, bottom, d), P(b, beam, d), P(a, beam, c)], masonry, mat.BRICK,
            [[0, 0], [0.58, 0], [0.58, beam - bottom], [0, beam - bottom]]);
        }
      }
    }
    panel(P, -half + 0.4, half - 0.4, y0 + 0.05, beam, 0.02, masonry, mat.BRICK,
      [[0, 0], [width, 0], [width, 3.25], [0, 3.25]]);
    const left = -half + 0.95;
    const right = half - 0.95;
    glass(P, left, right, y0 + 0.35, beam - 0.18, 0.1, 6);
    panel(P, left, right, beam - 0.94, beam - 0.88, 0.17, frames);
    sign(P, label[0], Math.min(5.8, width - 1), 0.52, eave + 0.32, roofEnd + 0.025, '#933a32');
    sign(P, label[1], width - 0.5, 0.27, eave - 0.23, depth + 0.025, '#633a34');
  }
  portico({ x: -60.6, z: -1353.8, nx: -0.8, nz: -0.6, width: 8.4, depth: 5, label: ['Chillicothe', 'HIGH SCHOOL'] });
  portico({ x: -60.25, z: -1253.1, nx: -1, nz: 0, width: 9.2, depth: 5.2, label: ['Gary Dickinson', 'PERFORMING ARTS CENTER'] });

  if (detail) {
    // Grouped glazing on the low classroom wings and broad recessed brick panels at the gym.
    const west = (u, y, v) => [-86.3 + (u + 25) * 0.018 - v, y, -1322.2 + u];
    const east = (u, y, v) => [42.5 - u * 0.008 + v, y, -1320.9 - u];
    for (const wing of [west, east]) {
      for (const u of [-17, -6, 6, 17]) glass(wing, u - 3.2, u + 3.2, floor + 1.18, floor + 2.95, 0.12, 4);
    }
    const courtyard = (u, y, v) => [-72 - u, y, -1347.35 - v];
    for (const u of [-9, 0, 9]) glass(courtyard, u - 2.6, u + 2.6, floor + 1.18, floor + 2.95, 0.18, 3);
    const gym = (u, y, v) => [-46.5 - v, y, -1368 + u];
    const pilaster = colour('#a96551');
    for (const u of [-12.8, -7.8, -2.8, 2.2, 7.2, 12.2]) {
      panel(gym, u - 0.29, u + 0.29, floor + 0.3, 249.75, 0.14, pilaster, mat.BRICK,
        [[0, 0], [0.58, 0], [0.58, 10], [0, 10]]);
    }
    sign(gym, 'CHILLICOTHE HIGH SCHOOL', 17.5, 0.65, 249.12, 0.20, '#ede7db');
    for (const [x, z, y] of [[-38, -1336, 246], [-28, -1294, 246], [-9, -1255, 251.9], [-9, -1247, 251.9]]) {
      const [u, v] = toLocal([x, z]);
      W.box3(u - 0.9, u + 0.9, y, y + 0.6, v - 0.6, v + 0.6, colour('#a19e94'), mat.METAL);
    }
  }
  return { eave: lowRoof - floor, ridge: Math.max(...WINGS.map(wing => wing.roof)) + 0.08 - floor, allowance: 9 };
}
