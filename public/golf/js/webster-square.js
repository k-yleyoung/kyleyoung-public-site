// Anchors shared by the renderer, player collision and sidewalk planner.
export const KINGDOM_ANCHOR = Object.freeze({
  kingdom: 1036534371, bank: 396332311,
  webster: 1632.58,           // shared south face of Kingdom / bank / cornice front
  locustCurb: 241.1,          // west curb of Locust (centre 244.6, 7 m)
  websterCurb: 1642.9,        // north curb of Webster near the corner
});

// Fixture plan. x/z in world metres; yaw radians about +y.
export const KINGDOM_FIXTURES = Object.freeze([
  { kind: 'patio', x0: 228.7, x1: 233.9, z0: 1632.7, z1: 1634.75 },
  { kind: 'bin', x: 236.0, z: 1635.6 },
  { kind: 'planter', x: 222.9, z: 1633.15 },
  { kind: 'planter', x: 227.3, z: 1633.15 },
  { kind: 'crossing', axis: 'x', a0: 241.2, a1: 248.0, c: 1639.3, half: 1.45 },
  { kind: 'crossing', axis: 'z', a0: 1643.0, a1: 1649.9, c: 237.9, half: 1.45 },
  { kind: 'accessible', x: 232.7, z: 1639.04, w: 1.58, d: 4.9 },
  { kind: 'art-court', x: 209.0, z: 1629.4 },
]);

// Separate stable vehicle IDs keep user garage saves independent of map additions.
export const WEBSTER_BAYS = [
  [220.19, 1639.17, -.016, 'suv', 0xbab9b5],
  [223.33, 1639.11, .024, 'suv', 0x8e2526],
  [226.46, 1639.15, -.013, 'car', 0x1c242d],
];

export function hasCafe(b) {
  return b.id === KINGDOM_ANCHOR.kingdom && b.locustRow?.key === 'coffee';
}

// Kingdom Coffee's centred door (world [x, z, yaw]) and the two corrugated
// bar counters that flank a clear walk from the Webster sidewalk to it.
export const KINGDOM_DOOR = Object.freeze([231.24, 1633.35, 0]);
export const PATIO_CLEAR = 1.9;      // physical gap between counters (>= 1.7 m)
export const COUNTER_D = .5;
export function patioCounters(f) {
  const half = PATIO_CLEAR / 2, d = KINGDOM_DOOR[0];
  return [[f.x0 + .09, d - half], [d + half, f.x1]];
}

// Static outlines are independent of which street tiles are currently drawn.
// Keep the east end of the enclosure open and the passage under the arch clear.
const boxes = [];
function rectangle(x, z, width, depth, top, stand) { // top: metres above the ground as kingdom-corner.js draws it
  const l = x - width/2, r = x + width/2, a = z - depth/2, b = z + depth/2;
  boxes.push({id: KINGDOM_ANCHOR.kingdom, poly:[[l,a],[r,a],[r,b],[l,b]], ...(top && {top, stand})});
}
for (const f of KINGDOM_FIXTURES) {
  if (f.kind === 'patio') {
    for (const [a, b] of patioCounters(f)) rectangle((a+b)/2, f.z1-COUNTER_D/2, b-a, COUNTER_D, 1.07);
    rectangle(f.x0, (f.z0+f.z1)/2, .18, f.z1-f.z0, .82);
    rectangle(f.x1, f.z0+.45, .17, .9, .82);
  } else if (f.kind === 'planter' || f.kind === 'bin') rectangle(f.x, f.z, .57, .57, f.kind === 'bin' ? .99 : .86, false);
  else if (f.kind === 'art-court') {
    for (const dx of [3.6, 6.4]) rectangle(f.x+dx, f.z+2.4, .76, .76);
    for (const dx of [-3.4, -1.6, 1.6]) rectangle(f.x+dx, f.z+3.1, .75, .75, .78, false);
    rectangle(f.x, f.z, 2.2, .45);
    rectangle(f.x-3, f.z+1.1, 2.4, .9, .36);
    rectangle(f.x+1.6, f.z+1.4, 1.6, .46, .48);
  }
}
export const SQUARE_SOLIDS = boxes;
export function squareObstacle(x,z) {
  if (x<201 || x>238 || z<1626 || z>1638) return false;
  for (const {poly} of boxes) {
    if (x>poly[0][0]-.33 && x<poly[2][0]+.33 && z>poly[0][1]-.33 && z<poly[2][1]+.33) return true;
  }
  return false;
}
