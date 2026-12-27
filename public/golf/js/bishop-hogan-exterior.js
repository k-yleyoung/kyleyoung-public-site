// Bishop Hogan Memorial School: a mid-century buff-brick parish school. It has a flat-roofed gym
// with a dark spandrel band, a low classroom wing with cream vertical fins, and entry blocks with a
// glass door wall under a framed fascia. All of this is decorative shell work. The footprint, the
// roof heights (4.0 m and 7.2 m from roofParts) and the doors stay with world data. June 2026 (5626, 2345): the gym's upper band is
// stripped to yellow insulation board on the two sides the street sees, and the north block is a plain service wall.

export const BISHOP_HOGAN = Object.freeze({
  // Tall gym and assembly mass, taken from footprint vertices of building 924.
  gym: [[444.4, 1139.85], [458.0, 1139.8], [476.7, 1139.6], [477.2, 1173.2], [450.1, 1173.5],
    [442.0, 1173.6], [441.9, 1163.2], [441.7, 1148.3], [444.5, 1148.2]],
  north: [[444.3, 1130.1], [457.9, 1129.9], [458.0, 1139.8], [444.4, 1139.85]],
  wing: [[403.1, 1163.6], [441.9, 1163.2], [442.0, 1173.6], [450.1, 1173.5], [450.2, 1178.6],
    [442.7, 1178.7], [442.8, 1181.3], [403.4, 1181.8]],
  low: 4.0,
  high: 7.2,
  band: [4.3, 6.05],
});

export function isBishopHogan(building) {
  return building.campusExterior === 'bishop hogan';
}

const elevation = (x, z, [nx, nz]) => (u, y, depth) => [x + nz * u + nx * depth, y, z - nx * u + nz * depth];
const S = [0, 1], N = [0, -1], E = [1, 0], W = [-1, 0];

// An elevation frame centred on a footprint edge. The surveyed edges are skewed by up to half a
// metre, so a frame aligned to the axes would bury trim at one end and float it at the other.
export function edgeFrame(a, b, hint) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  let n = [dz / l, -dx / l];
  if (n[0] * hint[0] + n[1] * hint[1] < 0) n = [-n[0], -n[1]];
  return elevation((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, n);
}

export function bishopHogan(mesh, b, { base, floor, ground, detail, colour, mat }) {
  const { gym, north, wing, low, high, band } = BISHOP_HOGAN;
  const buff = colour('#bda384');
  const cream = colour('#efe5cc');
  const coping = colour('#b9bbb5');
  const roof = colour('#c9ccc6');
  const brick = { wall: buff, wallMat: mat.BRICK, trim: coping, roof };
  const lowTop = floor + low;
  const highTop = floor + high;
  const envelope = { eave: low, ridge: high, allowance: 1.5 };
  // Both detail levels use the same masses, so the silhouette does not pop when the LOD switches.
  // The low roofs sit 2 cm under the gym wall base line so no roof plane is coplanar with another.
  mesh.shell(wing, base, lowTop, brick);
  mesh.shell(north, base, lowTop - .02, brick);
  mesh.shell(gym, base, highTop, brick);
  // The square boiler chimney stands against the north block's west wall (sighted from both pictures, and in the aerial).
  mesh.shell([[442.65, 1135.4], [444.4, 1135.4], [444.4, 1137.1], [442.65, 1137.1]], base, floor + 13.4, { ...brick, roof: colour('#4a4640') });
  const gymSouth = edgeFrame([450.1, 1173.5], [477.2, 1173.2], S);
  const wingSouth = edgeFrame([442.8, 1181.3], [403.4, 1181.8], S);
  if (!detail) {
    // Far LOD keeps a single tone strip for the gym's dark band and the wing glazing.
    mesh.panel(gymSouth, -11.6, 10.6, floor + band[0], floor + band[1], .05, colour('#5f6052'));
    for (const [a, c, n, half] of [[[476.7, 1139.6], [477.2, 1173.2], E, 16.8], [[458.0, 1139.8], [476.7, 1139.6], N, 9.35]]) mesh.panel(edgeFrame(a, c, n), -half, half, floor + band[0], floor + band[1], .05, colour('#dcb857'));
    mesh.panel(wingSouth, -18.6, 18.6, floor + .35, floor + 3.55, .05, colour('#6f7068'));
    return envelope;
  }
  const at = (x, z) => Math.max(floor, ground(x, z) + .04);
  const spandrel = colour('#626353');
  const red = colour('#a9452f');
  const fasciaPanel = colour('#b4a274');
  const frame = colour('#c9c2ad');
  const dark = colour('#3b3a36');

  // Gym upper band: a red accent panel, ribbed spandrels, and a four-light window group as in the photos.
  function spandrels(P, from, to, bottom, top, windowsAt = []) {
    const pitch = 1.14;
    mesh.panel(P, from - .08, to + .08, bottom - .10, top + .08, .03, cream);
    for (let u = from; u + pitch <= to + .01; u += pitch) {
      const group = windowsAt.find(([a, c]) => u >= a - .01 && u < c - .01);
      if (group) continue;
      mesh.panel(P, u + .06, u + pitch - .06, bottom, top, .05, spandrel, mat.METAL);
    }
    for (const [a, c] of windowsAt) mesh.glass(P, a + .06, c - .06, bottom, top, .045, 4, 2, cream);
  }
  mesh.panel(gymSouth, -12.9, -11.86, floor + band[0], floor + band[1], .06, red);
  spandrels(gymSouth, -11.8, 10.6, floor + band[0], floor + band[1], [[-2.68, 1.88]]);
  // Insulation boards while the wall panels are off: taped seams and a printed mark on every board, lower at the street corner.
  const board = colour('#dcb857'), tape = colour('#bd8d3a'), mark = colour('#a98a45');
  function insulation(P, half, corner) {
    const [low, up] = band.map(y => floor + y);
    mesh.panel(P, -half, half, low, up, .05, board);
    const [a, c] = corner < 0 ? [-half, -half + 1.5] : [half - 1.5, half];
    mesh.panel(P, a, c, floor + 3.8, low, .05, board);
    mesh.panel(P, -half, half, low + 1.27, low + 1.31, .06, tape);
    mesh.panel(P, a, c, low - .02, low + .02, .06, tape);
    for (let u = -half + 1.22; u < half; u += 2.44) mesh.panel(P, u - .02, u + .02, low, up, .06, tape);
    for (let u = -half + .75; u < half - .3; u += 1.22) mesh.panel(P, u - .2, u + .2, low + .45, low + .9, .06, mark);
  }
  const gymEast = edgeFrame([476.7, 1139.6], [477.2, 1173.2], E);
  insulation(gymEast, 16.8, 1);
  const gymNorth = edgeFrame([458.0, 1139.8], [476.7, 1139.6], N);
  insulation(gymNorth, 9.35, -1);
  // Tan steel lean-to under a dark edge along this wall, and the lamp by the corner with its conduit.
  mesh.box(gymNorth, -5.65, 9.2, floor - .3, floor + 2.68, 0, 1.4, colour('#b9aa94'), mat.METAL);
  mesh.box(gymNorth, -5.7, 9.2, floor + 2.68, floor + 2.82, 0, 1.46, colour('#3b4a55'), mat.METAL);
  mesh.box(gymNorth, -8.75, -8.35, floor + 3.2, floor + 3.4, 0, .3, colour('#26262a'));
  // Clerestory ribbon over the low roofs, on the gym's west walls. The deeper offset clears the
  // small kink in the surveyed wall at z 1163.2.
  mesh.glass(edgeFrame([441.7, 1148.3], [442.0, 1173.6], W), -12.4, 12.4, lowTop + .22, lowTop + 1.6, .14, 17, 1, cream);
  mesh.glass(edgeFrame([444.5, 1148.2], [444.4, 1139.85], W), -3.9, 3.9, lowTop + .22, lowTop + 1.6, .05, 5, 1, cream);
  const gymNorthWest = edgeFrame([444.4, 1139.85], [458.0, 1139.8], N);
  mesh.glass(gymNorthWest, -6.5, 6.5, lowTop + .2, lowTop + 1.6, .04, 9, 1, cream);
  // A cast-stone water table ties the buff brick to the ground.
  for (const [P, half] of [[gymSouth, 13.5], [gymEast, 16.75]]) {
    mesh.panel(P, -half, half, floor + .02, floor + .42, .025, colour('#bdb39a'), mat.CONCRETE);
  }

  // Entry blocks: a glass door wall, then a framed fascia band, then the metal coping.
  function entry(P, half, depth, label) {
    mesh.glass(P, -half + .55, half - .55, floor + .06, floor + 2.62, depth, Math.max(3, Math.round(half * 1.2)), 2, dark);
    mesh.panel(P, -half + .05, half - .05, floor + 2.72, lowTop - .24, depth + .015, cream);
    const count = Math.max(3, Math.round((2 * half - .3) / 1.45));
    const w = (2 * half - .3) / count;
    for (let i = 0; i < count; i++) {
      const u = -half + .15 + i * w;
      mesh.panel(P, u + .08, u + w - .08, floor + 2.86, lowTop - .38, depth + .03, fasciaPanel);
    }
    mesh.box(P, -half, half, floor + 2.62, floor + 2.72, depth - .1, depth + .35, cream, mat.METAL);
    if (label) {
      // Painted plaque on the brick return beside the door wall. It shows the school's own name only.
      mesh.panel(P, half - .52, half - .06, floor + .9, floor + 2.3, depth + .05, colour('#f4f0e4'));
      mesh.sign(P, 'BISHOP HOGAN', half - .5, half - .08, floor + 1.72, .22, depth + .06, '#24365a', '#f4f0e4');
      mesh.sign(P, 'SCHOOL', half - .5, half - .08, floor + 1.42, .18, depth + .06, '#24365a', '#f4f0e4');
    }
  }
  entry(edgeFrame([450.2, 1178.6], [442.7, 1178.7], S), 3.75, .06, true);
  const northEntry = edgeFrame([444.3, 1130.1], [457.9, 1129.9], N);
  // Service side (2345): two white sash pairs high up at the left, meter boxes and pipes, a plain pair of steel doors, a louvre.
  for (const u of [-4.35, -3.1]) mesh.glass(northEntry, u - .5, u + .5, floor + 2.6, floor + 3.8, .05, 1, 2, colour('#eae6da'));
  mesh.panel(northEntry, -.85, .95, floor + .04, floor + 2.2, .05, colour('#6d665b'), mat.METAL);
  mesh.panel(northEntry, .03, .07, floor + .06, floor + 2.18, .065, dark);
  for (const [u, w, y, h] of [[-5.9, .95, 1.5, .5], [-3.6, .85, .5, 1.2], [-2.5, .8, 1.8, 1.1]]) mesh.box(northEntry, u, u + w, floor + y, floor + y + h, 0, .3, colour('#9da3a6'), mat.METAL);
  for (const u of [-6.3, -5.6, 5.9]) mesh.box(northEntry, u, u + .1, floor - .2, lowTop - .1, 0, .14, dark);
  for (let i = 0; i < 6; i++) mesh.panel(northEntry, 1.7, 2.8, floor + 1.5 + i * .15, floor + 1.59 + i * .15, .05, colour('#6f6a5e'));
  const northEast = edgeFrame([458.0, 1139.8], [457.9, 1129.9], E);
  mesh.panel(northEast, -2, -.8, floor + 1.1, floor + 3.85, .04, cream);
  mesh.panel(northEast, -1.9, -.9, floor + 1.2, floor + 3.75, .06, colour('#b5652f'));

  // Classroom wing: cream full-height fins with glass between them, along the street front.
  const finTop = lowTop - .22;
  const span = 36.4;
  const bays = 28;
  const pitch = span / bays;
  for (let i = 0; i <= bays; i++) {
    const u = -span / 2 + i * pitch;
    const x = 423.1 + u;
    mesh.box(wingSouth, u - .09, u + .09, at(x, 1181.6) - .05, finTop, -.02, .48, cream, mat.PLAIN);
    if (i < bays) {
      const sill = at(x + pitch / 2, 1181.6) + .45;
      mesh.panel(wingSouth, u + .1, u + pitch - .1, sill - .4, sill, .03, buff, mat.BRICK);
      mesh.glass(wingSouth, u + .1, u + pitch - .1, sill, finTop - .1, .025, 1, 2, frame);
    }
  }
  // Courtyard side and west end: punched classroom windows with a shared cream head band.
  const wingNorth = edgeFrame([403.1, 1163.6], [441.9, 1163.2], N);
  mesh.panel(wingNorth, -19.2, 19.2, floor + 2.55, floor + 2.75, .03, cream);
  for (let u = -16.5; u <= 16.6; u += 5.5) mesh.glass(wingNorth, u - 1.9, u + 1.9, floor + .95, floor + 2.5, .03, 3, 2, frame);
  const wingWest = edgeFrame([403.4, 1181.8], [403.1, 1163.6], W);
  mesh.glass(wingWest, -6.2, 6.2, floor + .1, floor + 2.6, .04, 6, 2, dark);
  mesh.panel(wingWest, -8.9, 8.9, floor + 2.75, lowTop - .24, .045, cream);
  for (let u = -8.7; u < 8.6; u += 1.45) mesh.panel(wingWest, u + .08, u + 1.37, floor + 2.88, lowTop - .38, .06, fasciaPanel);

  // Roof-line: low rooftop mechanical units, set well back from the coping.
  const metal = colour('#a7a9a3');
  for (const [x, z, w] of [[452, 1152, .7], [468, 1160, .9], [425, 1172, .55]]) {
    const top = x > 441 ? highTop : lowTop;
    mesh.box(elevation(x, z, S), -w, w, top - .02, top + .5, -.5, .5, metal, mat.METAL);
  }
  return envelope;
}
