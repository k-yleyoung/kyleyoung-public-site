import { ShapeUtils, Vector2 } from 'three';
import { bishopHogan, isBishopHogan } from './bishop-hogan-exterior.js';

const WEST = [-1, 0];
const SOUTH = [0, 1];

export function isHighSchoolCampus(building) {
  return building.campusExterior === 'high school';
}

const rectangle = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

function area(ring) {
  return ring.reduce((sum, [x, z], i) => {
    const [nextX, nextZ] = ring[(i + 1) % ring.length];
    return sum + x * nextZ - z * nextX;
  }, 0);
}

function elevation(x, z, [nx, nz]) {
  return (u, y, depth) => [x + nz * u + nx * depth, y, z - nx * u + nz * depth];
}

function exteriorMesh(W, signs, mat, detail) {
  function face(points, color, material = mat.PLAIN, uv) {
    const local = points.map(([x, y, z]) => {
      const [u, v] = W.fr.toLocal(x, z);
      return [u, y, v];
    });
    W.face(local, color, material, uv);
  }
  function roofFace(points, color, material, uv = points.map(([x, , z]) => [x, z])) {
    if (area(points.map(([x, , z]) => [x, z])) > 0) {
      face([...points].reverse(), color, material, [...uv].reverse());
    } else {
      face(points, color, material, uv);
    }
  }
  function wall(a, b, lower, ya, yb, color, material, lowerB = lower) {
    const [x, z] = a;
    const [nx, nz] = b;
    const len = Math.hypot(nx - x, nz - z);
    face([[x, lower, z], [nx, lowerB, nz], [nx, yb, nz], [x, ya, z]], color, material,
      [[0, lower], [len, lowerB], [len, yb], [0, ya]]);
  }
  function shell(ring, bottom, top, palette, roofMaterial = mat.MEMBRANE) {
    const outward = area(ring) > 0 ? [...ring].reverse() : ring;
    for (const [i, a] of outward.entries()) {
      const b = outward[(i + 1) % outward.length];
      const eave = detail ? top - .20 : top;
      wall(a, b, bottom, eave, eave, palette.wall, palette.wallMat);
      if (detail) wall(a, b, eave, top, top, palette.trim, mat.METAL);
    }
    const triangles = ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), []);
    for (const indices of triangles) roofFace(indices.map(i => [ring[i][0], top, ring[i][1]]), palette.roof, roofMaterial);
  }
  function panel(P, left, right, bottom, top, depth, color, material = mat.PLAIN) {
    face([P(left, bottom, depth), P(right, bottom, depth), P(right, top, depth), P(left, top, depth)],
      color, material, [[0, bottom], [right - left, bottom], [right - left, top], [0, top]]);
  }
  function box(P, left, right, bottom, top, back, front, color, material = mat.PLAIN, roofColor = color) {
    panel(P, left, right, bottom, top, front, color, material);
    const reverse = (u, y, v) => P(-u, y, -v);
    panel(reverse, -right, -left, bottom, top, -back, color, material);
    const start = (v, y, u) => P(-u, y, v);
    const end = (v, y, u) => P(u, y, -v);
    panel(start, back, front, bottom, top, -left, color, material);
    panel(end, -front, -back, bottom, top, right, color, material);
    roofFace([P(left, top, back), P(right, top, back), P(right, top, front), P(left, top, front)], roofColor, material);
    face([P(left, bottom, back), P(right, bottom, back), P(right, bottom, front), P(left, bottom, front)], color, material);
  }
  function glass(P, left, right, bottom, top, depth, columns, rows, frame) {
    panel(P, left, right, bottom, top, depth, frame);
    const w = (right - left) / columns;
    const h = (top - bottom) / rows;
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const x = left + i * w;
        const y = bottom + j * h;
        const d = depth + .018;
        face([P(x + .035, y + .038, d), P(x + w - .035, y + .038, d),
          P(x + w - .035, y + h - .038, d), P(x + .035, y + h - .038, d)],
        [0, 0, .225], mat.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
  }
  function sign(P, text, left, right, y, height, depth, ink, halo, drawLettering) {
    signs.push({ kind: 'school', text, painted: true, ink, halo, drawLettering, corners: [
      P(left, y, depth), P(right, y, depth), P(right, y + height, depth), P(left, y + height, depth),
    ] });
  }
  return { face, roofFace, wall, shell, panel, box, glass, sign };
}

// The surveyed building edges are slightly off axis. Anchor applied trim and
// glazing to the actual wall so they do not disappear into it at either end.
function wallFrame([ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const length = Math.hypot(dx, dz);
  return elevation((ax + bx) / 2, (az + bz) / 2, [-dz / length, dx / length]);
}

// IMG_8079 shows raised, light-edged red letters. Paint the shallow return
// and the face together in the existing sign atlas.
function raisedLetters(text, font) {
  return (ctx, width, height) => {
    ctx.font = 'bold ' + height * .78 + 'px ' + font;
    ctx.lineJoin = 'round';
    ctx.lineWidth = height * .065;
    const line = (dy, fill, edge) => {
      ctx.strokeStyle = edge;
      ctx.fillStyle = fill;
      ctx.strokeText(text, width / 2, height * dy, width * .94);
      ctx.fillText(text, width / 2, height * dy, width * .94);
    };
    line(.58, '#553434', '#63514f');
    line(.52, '#9f2136', '#eee8df');
  };
}

// Public front elevation, IMG_8079. The dark green rake is folded over
// the pale precast gable and ends in stepped silver returns on both sides.
function schoolGable(mesh, mat, colour, P, beam, eave, ridge, r, front, roof) {
  const joint = colour('#766e66'), aluminium = colour('#c7c5bd');
  const stone = colour('#b4aba2'), shadow = colour('#6a6967');
  for (const side of [-1, 1]) {
    const u = side * 2.9;
    const strip = [[0, ridge - .47], [2.23, eave + .16], [r, eave], [0, ridge]];
    if (side < 0) strip.reverse();
    mesh.face(strip.map(([x, y]) => P(side * x, y, front + .036)), roof, mat.METAL,
      strip.map(([x, y]) => [side * x * 2.7, y]));
    mesh.box(P, u - .78, u + .78, eave - .14, eave + .155, front - .63, front + .103, aluminium);
    for (const dy of [-.095, .068]) {
      mesh.panel(P, u - .78, u + .78, eave + dy, eave + dy + .026, front + .115, shadow);
    }
    mesh.box(P, u - .605, u + .605, beam - .55, beam + .025, front - 1.04, front + .015, stone, mat.CONCRETE);
    mesh.panel(P, side * .36 - .008, side * .36 + .008, beam, eave - .145, front + .009, joint);
  }
  mesh.panel(P, -.009, .009, eave - .12, ridge - .47, front + .012, joint);
  mesh.panel(P, -2.15, 2.15, eave - .145, eave - .126, front + .012, joint);
  mesh.sign(P, 'Chillicothe', -1.88, 1.88, eave - .005, .73, front + .062, '#9f2136', '#eee8df',
    raisedLetters('Chillicothe', 'Georgia, serif'));
  mesh.sign(P, 'HIGH SCHOOL', -1.5, 1.5, eave - .464, .43, front + .062, '#9f2136', '#eee8df',
    raisedLetters('HIGH SCHOOL', 'Arial, sans-serif'));
  mesh.sign(P, '2801', 2.55, 3.25, beam - .423, .25, front + .046, '#46443e');
}

// The two low classroom roofs and the gym have a shallow visible ridge.
function pitchedWing(mesh, mat, palette, x0, z0, x1, z1, bottom, eave, ridge, ridgeAlongX) {
  const [a, b, c, d] = rectangle(x0, z0, x1, z1);
  const mid = ([x, z], [u, v]) => [(x + u) / 2, (z + v) / 2];
  const ring = ridgeAlongX ? [a, mid(a, d), d, c, mid(b, c), b] : [b, mid(a, b), a, d, mid(c, d), c];
  const peaks = [eave, ridge, eave, eave, ridge, eave];
  for (const [i, point] of ring.entries()) {
    const j = (i + 1) % ring.length;
    const topA = Math.max(bottom, peaks[i] - .22);
    const topB = Math.max(bottom, peaks[j] - .22);
    if (topA > bottom || topB > bottom) mesh.wall(point, ring[j], bottom, topA, topB, palette.wall, palette.wallMat);
    mesh.wall(point, ring[j], topA, peaks[i], peaks[j], palette.trim, mat.METAL, topB);
  }
  const at = i => [ring[i][0], peaks[i], ring[i][1]];
  mesh.roofFace([0, 1, 4, 5].map(at), palette.roof, mat.MEMBRANE);
  mesh.roofFace([1, 2, 3, 4].map(at), palette.roof, mat.MEMBRANE);
}

function entranceCanopy(mesh, mat, colour, ground, detail, P, width, extent, main) {
  const [x, , z] = P(0, 0, 0);
  const y = ground(x, z) + .10;
  const half = width / 2;
  const beam = y + 3.04;
  const eave = beam + .53;
  const ridge = eave + (main ? 1.82 : 1.58);
  const roof = colour(main ? '#1c4235' : '#254d3c');
  const trim = colour('#e0ded1');
  const cement = colour(main ? '#bcb4aa' : '#b6b4a9');
  const brick = colour('#88483b');
  const front = extent + .20;
  const end = main ? -.05 : -.38;
  const r = half + .22;
  for (const side of [-1, 1]) {
    mesh.roofFace([P(side*r, eave, end), P(side*r, eave, front), P(0, ridge, front), P(0, ridge, end)],
      roof, mat.METALROOF, [[side*r, 0], [side*r, extent], [0, extent], [0, 0]]);
    mesh.box(P, side < 0 ? -half - 1.12 : half + .02, side < 0 ? -half - .02 : half + 1.12,
      eave - .52, eave - .25, -.44, extent - .15, trim, mat.METAL);
    if (!main) mesh.face([P(0, ridge, front + .012), P(side*r, eave, front + .012),
      P(side*r, eave - .14, front + .012), P(0, ridge - .18, front + .012)], roof, mat.METAL);
  }
  mesh.face([P(-r, eave, front), P(r, eave, front), P(0, ridge, front)], cement, mat.CONCRETE,
    [[-r, eave], [r, eave], [0, ridge]]);
  mesh.box(P, -half - .02, half + .02, beam - .03, eave, end, front, cement, mat.CONCRETE);
  if (!detail) return;
  mesh.glass(P, -half + .35, half - .35, y + .04, beam - .10, .15, main ? 7 : 6, 3,
    colour('#352f2a'));
  for (const side of [-1, 1]) {
    const u = side * (main ? 2.9 : half - .44);
    const radius = main ? .444 : .37;
    mesh.box(P, u - radius, u + radius, y - .12, main ? beam - .55 : beam, extent - .77, extent - .11, brick, mat.BRICK);
    mesh.box(P, u - .29, u + .29, y - .11, beam, .10, .69, brick, mat.VARIEGATED_BRICK);
    const plinth = main ? side * 4.03 : u;
    mesh.box(P, plinth - .64, plinth + .64, y - .17, y + .69, extent - .66, extent + .48, colour('#67564a'), mat.BLOCK);
    mesh.box(P, plinth - .68, plinth + .68, y + .69, y + .76, extent - .69, extent + .52, colour('#8f8272'), mat.CONCRETE);
    if (main) {
      mesh.box(P, plinth - .074, plinth + .074, y + .76, eave - .52, extent - .35, extent - .19, colour('#794336'));
      mesh.box(P, u - .46, u + .46, beam - .59, beam - .55, extent - .8, extent - .08, colour('#716259'));
    }
  }
  if (main) return schoolGable(mesh, mat, colour, P, beam, eave, ridge, r, front, roof);
  mesh.sign(P, 'Gary Dickinson', -half + .27, half - .27, eave + .07, .86,
    front + .023, '#891e24', '#eee5da');
  mesh.sign(P, 'PERFORMING ARTS CENTER', -half + .24, half - .24, eave - .33, .44,
    front + .023, '#9d2426', '#eee5da');
}

function highSchool(mesh, b, { base, floor, ground, detail, colour, mat }) {
  const palette = {
    wall: colour('#834740'), wallMat: mat.BRICK,
    trim: colour('#c7c6bd'), roof: colour('#e8e5db'),
  };
  const envelope = { eave: 243.90 - floor, ridge: 255.39 - floor, allowance: 12 };
  if (!detail) {
    const outline = [0, 1, 2, 3, 6, 7, 8, 9, 10, 15, 16, 17, 18, 21, 23, 24, 25, 26, 29].map(i => b.poly[i]);
    mesh.shell(outline, base, 244.24, palette);
    mesh.shell(rectangle(-54.09, -1385.24, -18.52, -1350.70), 244.23, 250.47, palette);
    mesh.shell([[-34.2, -1267.0], [-12.53, -1266.96], [-12.58, -1238.87], [-35.93, -1238.91],
      [-42.47, -1245.24], [-42.58, -1256.14]], 244.23, 251.84, palette);
    mesh.shell(rectangle(-12.49, -1266.88, 1.30, -1238.47), 244.23, 255.39, palette);
    return envelope;
  }
  mesh.shell(b.poly, base, 243.90, palette);
  pitchedWing(mesh, mat, palette, -91.55, -1346.04, -54.15, -1296.52, 243.87, 244.00, 244.90, true);
  pitchedWing(mesh, mat, palette, -10.24, -1345.09, 37.68, -1296.55, 243.87, 244.01, 244.91, true);
  mesh.shell([[-54.22, -1350.6], [-13.84, -1351.44], [-7.02, -1284.0], [-53.59, -1284.0]], 243.89, 245.75, palette);
  pitchedWing(mesh, mat, palette, -27.10, -1395.66, -6.19, -1351.62, 243.89, 244.04, 244.51, true);
  pitchedWing(mesh, mat, palette, -54.09, -1385.24, -18.52, -1350.70, 243.89, 249.59, 250.47, false);
  mesh.shell([[-53.40, -1283.93], [3.58, -1283.82], [3.50, -1267.59], [1.55, -1267.44],
    [1.60, -1238.11], [-35.03, -1238.22], [-40.60, -1231.71], [-51.69, -1242.06],
    [-49.67, -1244.17], [-54.24, -1248.63], [-54.14, -1257.05], [-51.39, -1261.91],
    [-53.40, -1264.32]], 243.89, 246.36, palette);
  mesh.shell([[-31.4, -1267.0], [-12.53, -1266.96], [-12.58, -1238.87], [-35.93, -1238.91],
    [-42.47, -1245.24], [-42.58, -1256.14]], 246.32, 251.84, palette);
  mesh.shell([[-12.49, -1266.88], [1.16, -1266.75], [1.41, -1238.36], [-12.53, -1238.51]], 246.33, 255.39, palette);

  entranceCanopy(mesh, mat, colour, ground, detail, wallFrame(b.poly[4], b.poly[5]), 6.9, 4.35, true);
  entranceCanopy(mesh, mat, colour, ground, detail, elevation(-54.66, -1252.80, WEST), 8.15, 10.45, false);

  if (detail) {
    const frame = colour('#b6ac9c');
    for (const edge of [7, 24]) {
      const P = wallFrame(b.poly[edge], b.poly[edge + 1]);
      for (const u of [-17.6, -6.9, 6.8, 17.6]) {
        const [x, , z] = P(u, 0, 0);
        const sill = ground(x, z) + 1.23;
        mesh.glass(P, u - 2.14, u + 2.14, sill, sill + 1.61, .035, 3, 2, frame);
      }
    }
    const lawnWing = wallFrame(b.poly[6], b.poly[7]);
    const frontLevel = ground(-79, -1346) + .14;
    for (const u of [-7.25, .2, 7.65]) {
      const sill = frontLevel + 1.14;
      mesh.glass(lawnWing, u - 1.51, u + 1.51, sill, sill + 1.54, .055, 2, 2, colour('#585750'));
      mesh.box(lawnWing, u - 1.55, u + 1.55, sill - .083, sill, -.02, .13, colour('#ada699'), mat.CONCRETE);
    }
    // The high gable facing the road is uninterrupted brick (IMG_8080).
    // On the return, rotate a course of brick on end as in IMG_8079.
    const gym = elevation(-54.09, -1367.85, WEST);
    for (const [P, a, end, y] of [[wallFrame(b.poly[2], b.poly[3]), -14.17, 14.17, 242.39],
      [gym, -17.36, 17.12, 245.06]]) {
      mesh.face([P(a, y, .016), P(end, y, .016), P(end, y + .215, .016), P(a, y + .215, .016)],
        colour('#804438'), mat.BRICK, [[0, 0], [0, end - a], [.2135, end - a], [.2135, 0]]);
    }
    mesh.sign(gym, 'CHILLICOTHE HIGH SCHOOL', -15.2, -.1, 248.22, .88, .07, '#e4e1d4');
    // A cast-stone sill course along the lawn wing ties the window heads together.
    mesh.panel(lawnWing, -9.4, 9.85, frontLevel + 2.72, frontLevel + 2.86, .07, colour('#cfc9b8'), mat.CONCRETE);
    const metal = colour('#a5a7a0');
    for (const [x, z, y, w] of [[-41, -1367, 250.37, .76], [-26, -1361, 250.06, .58], [-19, -1334, 245.75, .9],
      [-2, -1309, 244.52, .58], [-9, -1262, 255.39, .75], [-9, -1255, 255.39, .75], [-9, -1248, 255.39, .75]]) {
      mesh.box(elevation(x, z, SOUTH), -w, w, y - .03, y + .47, -.54, .54, metal, mat.METAL);
    }
  }
  return envelope;
}

function districtOffices(mesh, b, { base, floor, ground, detail, colour, mat }) {
  const y = ground(-55.6, -1534.2) + .37;
  const wall = colour('#85483a');
  const dark = colour('#293035');
  const darkFrame = colour('#252b2c');
  const roof = colour('#d4d5cf');
  const entry = elevation(-56.53, -1533.88, SOUTH);
  mesh.shell(b.poly, base, y + 4.77, { wall, wallMat: mat.BRICK, trim: dark, roof }, mat.METALROOF);
  // The raised clerestory and broad dark overhang distinguish the district offices from the high school.
  mesh.box(entry, -6.70, 6.70, y + 4.71, y + 6.64, -11.0, -.13, dark, mat.METAL, roof);
  mesh.box(entry, -6.96, 6.96, y + 6.57, y + 6.84, -11.15, 1.29, dark, mat.METAL, roof);
  mesh.box(entry, -6.95, 6.95, y + 2.98, y + 3.25, -1.0, 1.25, dark, mat.METAL);
  if (detail) {
    const length = 20.55;
    mesh.panel(entry, -6.68, 6.68, y + 3.25, y + 6.56, .005, dark, mat.METAL);
    mesh.panel(entry, -length, -6.99, y + 3.48, y + 4.74, .22, dark, mat.METAL);
    mesh.panel(entry, 6.99, length, y + 3.48, y + 4.74, .22, dark, mat.METAL);
    // The sign band is horizontally ribbed metal. The ribs sit between the band (.22) and the letters (.26).
    const rib = colour('#3c4448');
    for (let k = 0; k < 9; k++) {
      const ry = y + 3.53 + k * .135;
      mesh.panel(entry, -length + .04, -7.03, ry, ry + .045, .236, rib, mat.METAL);
      mesh.panel(entry, 7.03, length - .04, ry, ry + .045, .236, rib, mat.METAL);
    }
    for (const u of [-17.95, -14.8, -11.6, -8.46]) {
      mesh.glass(entry, u - .77, u + .77, y + .61, y + 2.70, .23, 1, 1, darkFrame);
    }
    for (const u of [8.8, 12.1, 15.8, 19.1]) {
      mesh.glass(entry, u - .27, u + .27, y + .36, y + 2.89, .23, 1, 1, darkFrame);
    }
    // The two staggered brick courses under the sign project from the wall.
    for (const row of [0, 1, 2]) {
      for (let u = -20.2 + row * .16; u < -7.1; u += .37) {
        mesh.box(entry, u, u + .15, y + 2.97 + row * .15, y + 3.04 + row * .15, .16, .235, wall, mat.BRICK);
      }
    }
    for (const u of [-4.7, 0, 4.69]) {
      mesh.glass(entry, u - 1.63, u + 1.63, y + 3.65, y + 5.12, .02, 3, 1, darkFrame);
      mesh.glass(entry, u - 1.64, u + 1.64, y + .01, y + 2.92, .06, 3, 2, darkFrame);
    }
    mesh.box(entry, 1.56, 2.22, y - .2, y + 6.56, -.38, .48, wall, mat.VARIEGATED_BRICK);
    mesh.sign(entry, 'Chillicothe R-II School District', -20.17, -7.26, y + 4.04, .66, .26, '#f2eee6');
    mesh.sign(entry, 'Administrative Offices', -20.17, -8.84, y + 3.63, .43, .26, '#f2eee6');
    mesh.sign(entry, '2807', -.9, .9, y + 2.65, .18, .09, '#d5c7ad');
  }
  return { eave: y + 4.77 - floor, ridge: y + 6.84 - floor, allowance: 3.0 };
}

function elementary(mesh, b, { base, floor, ground, detail, colour, mat }) {
  const palette = {
    wall: colour('#7c7a74'), wallMat: mat.PLAIN, trim: colour('#c8c8c0'), roof: colour('#e8e5da'),
  };
  const gym = [[210.0, -1887.3], [235.5, -1872.0], [221.3, -1848.3], [195.7, -1863.8]];
  const center = [[230.0, -1916.2], [251.4, -1904.6], [236.8, -1881.1], [216.6, -1895.0]];
  const envelope = { eave: 251.50 - floor, ridge: 256.06 - floor, allowance: 2.0 };
  if (!detail) {
    const outline = [0, 1, 3, 5, 7, 10, 12, 14, 20, 21, 24, 26, 31, 33, 35, 37, 38, 39, 40, 41, 42].map(i => b.poly[i]);
    const addition = [[250.35, -1902.74], ...[7, 10, 12, 14, 20, 21].map(i => b.poly[i]), [229.28, -1871.03]];
    mesh.shell(outline, base, 251.50, palette);
    mesh.shell(addition, 251.46, 255.80, { ...palette, wall: colour('#676866') });
    mesh.shell(gym, 251.46, 256.06, palette);
    return envelope;
  }
  mesh.shell(b.poly, base, 251.50, palette);
  const tallerAddition = [[250.35, -1902.74], ...b.poly.slice(6, 21), [244.8, -1860.1], [229.28, -1871.03]];
  mesh.shell(center, 251.46, 253.70, palette);
  mesh.shell(gym, 251.46, 256.06, palette);
  mesh.shell(tallerAddition, 251.46, 255.80, { ...palette, wall: colour('#676866') });
  if (detail) {
    const gray = colour('#bbbcb7');
    const red = colour('#9d3644');
    const dark = colour('#60615c');
    function wings(ring, yBands, high) {
      const side = area(ring) > 0 ? 1 : -1;
      for (const [i, a] of ring.entries()) {
        if (high ? (i === 0 || i >= 16) : (i >= 5 && i <= 20)) continue;
        const c = ring[(i + 1) % ring.length];
        const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
        const length = Math.hypot(dx, dz);
        if (length < 12.5) continue;
        const [x, z] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
        const P = elevation(x, z, [side * dz / length, -side * dx / length]);
        const count = Math.max(2, Math.round(length / (high ? 3.7 : 5.5)));
        const spacing = (length - 2.0) / count;
        const y = Math.max(ground(x, z) + .38, 247.0);
        if (!high) {
          mesh.panel(P, -length / 2 + .15, length / 2 - .15, 250.11, 251.29, .085, gray);
          mesh.panel(P, -length / 2 + 1.15, length / 2 - 1.15, 249.56, 250.10, .084, red);
        }
        for (let j = 0; j < count; j++) {
          const u = (j + .5 - count / 2) * spacing;
          for (const band of yBands) {
            const sill = y + band;
            mesh.glass(P, u - 1.05, u + 1.05, sill, sill + 1.12, .13, 2, 1, high ? gray : dark);
          }
        }
      }
    }
    wings(b.poly, [1.1], false);
    wings(tallerAddition, [1.0, 4.1], true);
  }
  return envelope;
}

export function buildSchoolExterior(W, b, options) {
  const mesh = exteriorMesh(W, options.signs, options.mat, options.detail);
  if (isHighSchoolCampus(b)) return highSchool(mesh, b, options);
  if (b.campusExterior === 'elementary') return elementary(mesh, b, options);
  if (isBishopHogan(b)) return bishopHogan(mesh, b, options);
  return districtOffices(mesh, b, options);
}
