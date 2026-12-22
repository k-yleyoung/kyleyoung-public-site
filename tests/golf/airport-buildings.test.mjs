import test from 'node:test';
import assert from 'node:assert/strict';
import { Geo, yawFor } from '../../public/golf/js/airport-buildings-geo.js';
import {
  BEACON, BUILDINGS, FAMILY_BAY, FITTINGS, FUEL, GEAR, TIE_DOWNS, airportOnMap, airportSolids, byId, openBays, rectangle, toWorld,
} from '../../public/golf/js/airport-buildings-data.js';
import { CLUSTERS, NEAR_RANGE, buildAirportBuildings, buildCluster, buildRoom, floorOf } from '../../public/golf/js/airport-buildings-view.js';

// Surveyed footprints and the family hangar from the airport ground agent's layout.json (local/airport-dec12, 12 Dec 2026).
const LAYOUT = {
  buildings: [
    { id: 'terminal', poly: [[5146.14, 3382.12], [5157.8, 3398.56], [5145.68, 3407.14], [5143.84, 3404.55], [5140.81, 3406.69], [5139.28, 3404.53], [5144.91, 3400.54], [5141.53, 3395.79], [5144.56, 3393.64], [5139.65, 3386.72]] },
    { id: 'hangar-north', poly: [[5073.6, 3234.35], [5070.96, 3211.17], [5107.84, 3206.96], [5110.49, 3230.15]] },
    { id: 'hangar-fuel', poly: [[5172.45, 3319.5], [5144.88, 3320.01], [5144.51, 3299.86], [5172.08, 3299.35]] },
    { id: 'hangar-south-white', poly: [[5177.78, 3463.79], [5178.08, 3482.88], [5158.99, 3483.18], [5158.7, 3464.09]] },
    { id: 'hangar-green', poly: [[5211.97, 3461.44], [5213.82, 3466.41], [5215.81, 3465.67], [5221.17, 3480.09], [5217.19, 3481.56], [5197.41, 3472.51], [5200.54, 3465.69]] },
    { id: 'hangar-grey', poly: [[5225.62, 3499.74], [5221.34, 3502.87], [5212.26, 3490.47], [5224.67, 3481.38], [5235.32, 3495.93], [5227.19, 3501.88]] },
    { id: 'hangar-row', poly: [[5264.4, 3525], [5255, 3512.4], [5292.7, 3484.7], [5302.1, 3497.3]] },
    { id: 'storage-1', poly: [[5306.9, 3545.7], [5302, 3539.6], [5304.5, 3537.7], [5301.5, 3533.9], [5307.9, 3528.8], [5310.8, 3532.4], [5313.1, 3530.6], [5318.1, 3536.8]] },
    { id: 'storage-2', poly: [[5318.8, 3536], [5313.9, 3529.9], [5316.4, 3527.9], [5313.4, 3524.2], [5319.8, 3519.1], [5322.7, 3522.7], [5325, 3520.9], [5330, 3527.1]] },
    { id: 'hangar-maint', poly: [[5290.21, 3539.52], [5305, 3559.59], [5289.2, 3571.23], [5274.41, 3551.16]] },
    { id: 'shed-terminal', poly: [[5132.2, 3369.3], [5136.6, 3366.6], [5139.4, 3371.2], [5135, 3373.9]] },
    { id: 'storage-west', poly: [[5002.65, 3503.3], [5002.87, 3514.97], [4994.38, 3515.12], [4994.17, 3503.46]] },
    { id: 'beacon-shed', poly: [[5070.8, 3261], [5075.4, 3261], [5075.4, 3266], [5070.8, 3266]] },
  ],
  familyHangar: {
    building: 'hangar-row', bay: 2, bayWidthM: 12.9, doorCentre: [5287.76, 3507.82], doorsFaceHeading: 143.7,
    parked: { x: 5285.04, z: 3504.11, noseHeading: 143.7 },
  },
  beacon: [5080.5, 3264],
};
const flat = () => 238.6;
const inside = (x, z, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
};

test('local frames turn local +z to the door bearing and keep handedness', () => {
  const g = new Geo().frame(100, 5, 200, yawFor(90));
  const front = g.toWorld(0, 0, 1);
  assert.ok(Math.abs(front[0] - 101) < 1e-9 && Math.abs(front[2] - 200) < 1e-9, 'door faces east');
  const right = g.toWorld(1, 0, 0);
  assert.ok(Math.abs(right[2] - 199) < 1e-9, 'facing an east door from outside, the viewer right is north');
  const b = { at: [0, 0], front: 180 };
  assert.deepEqual(toWorld(b, 0, 1).map((v) => Math.round(v * 1e6) / 1e6), [0, 1]);
  // triangles get outward normals from the winding hint
  g.box(0, 0.5, 0, 1, 1, 1, [1, 1, 1], '');
  const a = g.arrays();
  for (let i = 0; i < a.position.length; i += 9) {
    const cx = (a.position[i] + a.position[i + 3] + a.position[i + 6]) / 3 - 100;
    const cy = (a.position[i + 1] + a.position[i + 4] + a.position[i + 7]) / 3 - 5.5;
    const cz = (a.position[i + 2] + a.position[i + 5] + a.position[i + 8]) / 3 - 200;
    assert.ok(cx * a.normal[i] + cy * a.normal[i + 1] + cz * a.normal[i + 2] > 0);
  }
});

test('every surveyed footprint in layout.json has a building, sitting on its measured outline', () => {
  const ids = new Set(BUILDINGS.map((b) => b.id));
  for (const lb of LAYOUT.buildings) assert.ok(ids.has(lb.id), `missing ${lb.id}`);
  for (const b of BUILDINGS) {
    const lb = LAYOUT.buildings.find((l) => l.id === b.id);
    // the frame centre lies inside (or within 2 m of) the surveyed footprint
    const c = b.at;
    const near = inside(c[0], c[1], lb.poly) || lb.poly.some(([x, z]) => Math.hypot(x - c[0], z - c[1]) < 2);
    assert.ok(near, `${b.id} centre off its footprint`);
    // the modelled rectangle covers most of the surveyed polygon's area
    const area = (p) => Math.abs(p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0) / 2);
    const ratio = area(rectangle(b)) / area(lb.poly);
    assert.ok(ratio > 0.45 && ratio < 1.25, `${b.id} area ratio ${ratio.toFixed(2)}`);
  }
});

test('the family bay is bay 2 from the NE end, door open toward the taxilane, and near the surveyed parked spot', () => {
  const fh = LAYOUT.familyHangar;
  assert.equal(FAMILY_BAY.building, fh.building);
  assert.equal(FAMILY_BAY.bay, fh.bay);
  assert.ok(Math.abs(FAMILY_BAY.width - fh.bayWidthM) < 0.6);
  assert.ok(Math.hypot(FAMILY_BAY.door[0] - fh.doorCentre[0], FAMILY_BAY.door[1] - fh.doorCentre[1]) < 1.5);
  assert.equal(byId('hangar-row').front, fh.doorsFaceHeading);
  // nothing solid stands where the plane parks, or in the doorway
  const solids = airportSolids();
  for (const s of solids) {
    for (const [x, z] of [[fh.parked.x, fh.parked.z], FAMILY_BAY.door]) assert.ok(!inside(x, z, s.poly), `${s.id} blocks the family bay`);
  }
  // and the closed bays, the terminal and the tank are solid
  assert.ok(solids.some((s) => s.id === 'hangar-row-closed' && inside(5296, 3492, s.poly)));
  assert.ok(solids.some((s) => s.id === 'terminal' && inside(5147.8, 3395, s.poly)));
  assert.ok(solids.some((s) => s.id === 'fuel-tank' && inside(...FUEL.tank.at, s.poly)));
  for (const s of solids) for (const p of s.poly) assert.ok(p.every(Number.isFinite));
});

test('fixtures sit where the MoDOT plans and the orthophoto put them', () => {
  assert.equal(FUEL.bollards.count, 29);
  const run = Math.hypot(FUEL.bollards.to[0] - FUEL.bollards.from[0], FUEL.bollards.to[1] - FUEL.bollards.from[1]);
  assert.ok(Math.abs(run / 28 - 4 * 0.3048) < 0.05, 'bollards 4 ft apart');
  assert.ok(Math.hypot(LAYOUT.beacon[0] - BEACON.at[0], LAYOUT.beacon[1] - BEACON.at[1]) < 3);
  assert.equal(TIE_DOWNS.length, 14);
  for (const t of TIE_DOWNS) assert.ok([53.6, 233.6].includes(t.tail));
});

test('every cluster builds finite near and far geometry, and far is cheaper', () => {
  let near = 0;
  for (const c of CLUSTERS) {
    const n = buildCluster(c, 'near', flat), f = buildCluster(c, 'far', flat);
    for (const geo of [n.geo, f.geo]) {
      const a = geo.arrays();
      for (const [k, v] of Object.entries(a)) assert.ok(v.every(Number.isFinite), `${c.id} ${k}`);
      assert.equal(a.position.length / 3, a.aSurf.length / 4);
      assert.equal(a.position.length / 3, a.aGlow.length / 4);
      assert.equal(a.position.length / 3, a.aMeta.length / 2);
    }
    assert.ok(f.geo.triangles < n.geo.triangles, `${c.id} far LOD not cheaper`);
    near += n.geo.triangles;
    const [x0, , z0, x1, , z1] = n.geo.bounds();
    assert.ok(Math.hypot((x0 + x1) / 2 - c.at[0], (z0 + z1) / 2 - c.at[1]) < 120, `${c.id} geometry away from its cluster`);
  }
  for (const bay of openBays()) near += buildRoom(bay, flat).triangles;
  assert.ok(near < 60000, `near detail ${near} triangles`);
  // the open bay has lit fixtures and the terminal its lettering
  const row = buildRoom(openBays().find((b) => b.id === 'hangar-row'), flat);
  assert.ok(row.g.some((v, i) => i % 4 === 3 && v > 0.5), 'LED strips stay lit by day');
  const term = buildCluster(CLUSTERS.find((c) => c.id === 'terminal'), 'near', flat);
  assert.ok(term.geo.signs.some((s) => s.text === 'Chillicothe Municipal Airport'));
});

test('floors follow the highest ground under a footprint', () => {
  const b = byId('hangar-maint');
  const slope = (x) => 230 + (x - 5280) * 0.05;
  const y = floorOf(b, (x) => slope(x));
  const top = Math.max(...rectangle(b).map(([x]) => slope(x)));
  assert.ok(Math.abs(y - top) < 1e-9);
});

test('view stays empty off the map and builds, switches LOD and animates the beacon and wind cone on it', () => {
  const off = buildAirportBuildings({ inBounds: () => false, heightAt: flat });
  assert.equal(off.active, false);
  assert.equal(off.group.children.length, 0);
  off.update(0.1, { position: { x: 5150, y: 240, z: 3400 } }, 1);
  off.dispose();

  const world = { inBounds: (x) => x < 5696, heightAt: flat };
  assert.ok(airportOnMap(world));
  const night = { value: 0 };
  const view = buildAirportBuildings(world, { uniforms: { uNight: night }, wind: [6, 0] });
  assert.ok(view.active);
  assert.equal(view.clusters.length, CLUSTERS.length);
  const cam = { position: { x: 5160, y: 240, z: 3390 } };
  view.update(0.1, cam, 0);
  const terminal = view.clusters.find((c) => c.id === 'terminal');
  assert.ok(terminal.detail.visible && !terminal.far.visible);
  cam.position.x = 5160 + NEAR_RANGE + 200;
  view.update(0.1, cam, 0.1);
  assert.ok(!terminal.detail.visible && terminal.far.visible);
  // beacon is off by day and turns at 12 rpm by night
  assert.equal(view.stats().beacon.on, false);
  night.value = 1;
  const a0 = view.stats().beacon.angle;
  view.update(1, cam, 1);
  const a1 = view.stats().beacon.angle;
  assert.equal(view.stats().beacon.on, true);
  assert.ok(Math.abs(a1 - a0 - (12 / 60) * Math.PI * 2) < 1e-9);
  // the sock swings downwind (east, +x) and stands out in a fresh breeze
  for (let i = 0; i < 40; i++) view.update(0.25, cam, 2 + i * 0.25);
  const sock = view.stats().sock;
  assert.ok(Math.abs(Math.atan2(Math.sin(sock.yaw), Math.cos(sock.yaw))) < 0.15);
  assert.ok(sock.droop < 0.6);
  view.setWind([0, 0]);
  view.dispose();
});

test('N5807R stands nose-out inside the open family bay, clear of every wall, and can be handed over', () => {
  const view = buildAirportBuildings({ inBounds: () => true, heightAt: flat }, { force: true });
  const plane = view.familyPlane;
  assert.ok(plane, 'family plane present');
  assert.equal(plane.root.userData.registration, 'N5807R');
  const row = view.clusters.find((c) => c.id === 'row');
  assert.equal(plane.root.parent, row.detail, 'switches with the bay detail');
  const fh = LAYOUT.familyHangar;
  assert.ok(Math.hypot(plane.root.position.x - fh.parked.x, plane.root.position.z - fh.parked.z) < 0.2);
  assert.ok(Math.abs(plane.root.position.y - (flat() + 0.07)) < 1e-6, 'on the bay slab');
  // nose (model -z) points out of the door, along the door heading
  const yaw = plane.root.rotation.y;
  const nose = [-Math.sin(yaw), -Math.cos(yaw)];
  const out = [Math.sin((fh.doorsFaceHeading * Math.PI) / 180), -Math.cos((fh.doorsFaceHeading * Math.PI) / 180)];
  assert.ok(nose[0] * out[0] + nose[1] * out[1] > 0.999);
  // wingtips, nose and tail stay inside the hangar and off every solid (walls, partitions)
  const g = plane.body.geometry;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const hangar = LAYOUT.buildings.find((b) => b.id === 'hangar-row').poly;
  const solids = airportSolids();
  for (const [lx, lz] of [[min.x, 0], [max.x, 0], [0, min.z], [0, max.z], [min.x, -1.1], [max.x, -1.1]]) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const x = plane.root.position.x + c * lx + s * lz, z = plane.root.position.z - s * lx + c * lz;
    assert.ok(inside(x, z, hangar), `plane point ${lx},${lz} outside the hangar`);
    for (const sol of solids) assert.ok(!inside(x, z, sol.poly), `plane point ${lx},${lz} inside ${sol.id}`);
  }
  // lit by the bay lamps after dark, and switchable off once an active N5807R is parked here
  view.update(0, { position: { x: 5290, y: 240, z: 3510 } }, 0);
  view.setFamilyPlane(false);
  assert.equal(view.stats().familyPlane, false);
  view.dispose();
  const none = buildAirportBuildings({ inBounds: () => true, heightAt: flat }, { force: true, familyPlane: false });
  assert.equal(none.familyPlane, null);
  assert.equal(none.group.getObjectByName('airport-family-plane'), undefined);
  none.dispose();
});

test('open hangars: solid walls and fittings where they are drawn, a clear way in, and light kept out of the corners', () => {
  const solids = airportSolids();
  assert.deepEqual(openBays().map((b) => b.id), ['hangar-row', 'hangar-maint']);
  for (const bay of openBays()) {
    const b = byId(bay.id), blocked = (x, z) => solids.find((s) => inside(...toWorld(b, x, z), s.poly));
    const xc = (bay.x0 + bay.x1) / 2;
    // From outside the door to the middle of the floor nothing is in the way; the back and side walls are solid.
    for (let z = bay.z1 + 1; z > 0; z -= 0.5) assert.equal(blocked(xc, z), undefined, `${bay.id} way in at ${z}`);
    assert.ok(blocked(xc, bay.z0 + 0.12), `${bay.id} back wall`);
    for (const x of [bay.x0 + 0.05, bay.x1 - 0.05]) assert.ok(blocked(x, 1), `${bay.id} side wall`);
    for (const [what, x, z, sx, sz] of FITTINGS[bay.id]) {
      assert.match(blocked(x, z)?.id ?? '', new RegExp(`${bay.id}-`), `${bay.id} ${what} is solid`);
      assert.ok(x - sx / 2 > bay.x0 && x + sx / 2 < bay.x1 && z - sz / 2 > bay.z0 && z + sz / 2 < bay.z1, `${what} stands inside`);
    }
    // Indoor vertices carry the daylight share as a negative second meta value, brightest at the door.
    const g = buildRoom(bay, flat), day = [];
    for (let i = 1; i < g.b.length; i += 2) if (g.b[i] < 0) day.push(-g.b[i]);
    assert.ok(Math.min(...day) < 0.12 && Math.max(...day) > 0.7, 'daylight falls off into the room');
  }
});

test('rooms are drawn only from the door side, and nothing at all is drawn once haze hides the field', () => {
  const uniforms = { uNight: { value: 0 }, uFogDensity: { value: 0.00088 } };
  const view = buildAirportBuildings({ inBounds: () => true, heightAt: flat }, { force: true, familyPlane: false, uniforms });
  const room = view.group.getObjectByName('airport-room-hangar-maint'), b = byId('hangar-maint');
  const look = (x, z) => view.update(0, { position: { x, y: 240, z } }, 0);
  look(...toWorld(b, 0, 40));
  assert.equal(room.visible, true);
  look(...toWorld(b, 0, -40));
  assert.equal(room.visible, false);
  look(1000, 1000);
  for (const c of view.clusters) assert.ok(!c.detail.visible && !c.far.visible, `${c.id} still drawn from across town`);
  view.dispose();
});

test('ground gear is solid in the box it is drawn in and stays off the buildings, cars and tie-downs', () => {
  const solids = airportSolids();
  for (const [what, x, z, , cluster, w, d, , solid] of GEAR) {
    assert.ok(CLUSTERS.some((c) => c.id === cluster), `${what} has a cluster`);
    for (const b of BUILDINGS) assert.ok(!inside(x, z, rectangle(b)), `${what} at ${x}, ${z} is inside ${b.id}`);
    if (solid) assert.ok(solids.some((s) => s.id === `gear-${what}` && inside(x, z, s.poly)) && w > 0 && d > 0, `${what} is solid`);
  }
});
