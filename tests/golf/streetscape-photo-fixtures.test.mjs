import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { fixtureType } from '../../public/golf/js/destruct-fixtures.js';
import { FIXTURE } from '../../public/golf/js/destruct-state.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { ROAD_SIGNS, signPanels, signSize } from '../../public/golf/js/road-signs.js';
import { planStreets, buildStreetItems, streetStopSigns } from '../../public/golf/js/streetkit.js';
import { streetscapeFixturesPass, streetscapeFixtures, streetscapeSignalPlans, trafficSignalList }
  from '../../public/golf/js/streetscape-photo-fixtures.js';
import { Traffic, buildLanes } from '../../public/golf/js/traffic.js';
import { signalHeads } from '../../public/golf/js/traffic-signals.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const SOURCE = 'streetscape-photo-fixtures';
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const items = planStreets(world, () => 'city').get('city');
const mine = items.filter(p => p.source === SOURCE);
const others = items.filter(p => p.source !== SOURCE);
const ryanBrunswick = mine.filter(p => p.views?.some(ref => ref >= 3019 && ref <= 3062));
const hill = mine.filter(p => p.views?.some(ref => ref >= 3063 && ref <= 3084));
const herriman = mine.filter(p => p.views?.some(ref => ref >= 3085 && ref <= 3115));
const near = (p, x, z, d = .1) => Math.hypot(p.x - x, p.z - z) < d;
const ground = (x, z) => world.heightAt(x, z);
const mesh = list => {
  const buf = new GeoBuffer();
  const signs = buildStreetItems(buf, world, list);
  for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(buf[key].every(Number.isFinite), key);
  return { buf, signs };
};
// The open ends of these runs now carry a wire on to the next photographed pole (street-photo-rows.js). That wire
// belongs to those rows and is counted in street-photo-fixtures.test.mjs; `ownSpan` is the runs' own wiring.
const ownSpan = p => Boolean(p.prev && p.prev.survey !== 'street-photos');
const ownWires = list => list.map(p => p.prev && !ownSpan(p) ? { ...p, prev: null } : p);
const NEW_SIGNALS = [874, 781, 780, 726, 773, 1024];

test('the pass leaves buildings alone and adds its fixtures once, with stable ids', () => {
  const stranger = { id: -1, kind: 'house', poly: [[0, 0], [8, 0], [8, 8], [0, 8]], fit: { roof: 'gable' } };
  const copy = structuredClone(stranger);
  assert.equal(streetscapeFixturesPass.fit(stranger, world.course), stranger);
  assert.deepEqual(stranger, copy);
  assert.equal(typeof streetscapeFixturesPass.name, 'string');

  // Already applied to the live course: finishing again changes nothing.
  const props = world.course.surveyedStreetProps, signals = world.course.signals;
  streetscapeFixturesPass.finish(world.course);
  assert.equal(world.course.surveyedStreetProps, props);
  assert.equal(world.course.signals, signals);
  assert.equal(props.filter(p => p.source === SOURCE).length, mine.length);

  // On a course without them it appends to a new array and is idempotent.
  const bare = { roads: world.course.roads, surveyedStreetProps: props.filter(p => p.source !== SOURCE) };
  const before = bare.surveyedStreetProps;
  const fresh = streetscapeFixtures(bare);
  assert.equal(fresh.length, mine.length);
  // Ids are unique, readable by the destruction systems, and the same every time the town is built.
  assert.equal(new Set(mine.map(p => p.id)).size, mine.length);
  assert.ok(mine.every(p => /^ss:/.test(p.id)));
  assert.deepEqual(fresh.map(p => p.id), mine.map(p => p.id));
  streetscapeFixturesPass.finish(bare);
  assert.notEqual(bare.surveyedStreetProps, before);
  assert.equal(before.filter(p => p.source === SOURCE).length, 0);
  const once = bare.surveyedStreetProps.length;
  streetscapeFixturesPass.finish(bare);
  assert.equal(bare.surveyedStreetProps.length, once);
  assert.equal(once - before.length, fresh.length);
  // Re-planning against its own output finds nothing new to add.
  assert.equal(streetscapeFixtures(bare).length, 0);
});

test('photo-fitted fixtures reach the live street plan', () => {
  const count = type => mine.filter(p => p.type === type).length;
  assert.deepEqual(Object.fromEntries(['pole', 'steel-pole', 'light', 'hydrant', 'stop-fixture', 'mailbox', 'road-sign', 'surveyed-yard']
    .map(type => [type, count(type)])),
  { pole: 169, 'steel-pole': 2, light: 34, hydrant: 26, 'stop-fixture': 21, mailbox: 12, 'road-sign': 40, 'surveyed-yard': 15 });
  for (const [type, x, z, sign] of [
    ['pole', 875.5, 1109.9], ['pole', 1014.3, 1105.8], ['pole', 1012.4, 1268.6], ['pole', -194.42, 3340.77],
    ['pole', -48.3, 2310.1], ['pole', 42.7, 2162.6], ['pole', 238.4, 1307.9],
    ['light', 921.5, 1102], ['hydrant', 903.1, 1122.7], ['hydrant', 1012.6, 1255.1], ['stop-fixture', 1011.4, 1118],
    ['mailbox', 991.3, 1109.1], ['hydrant', -195.4, 3248.8], ['stop-fixture', -198.14, 2970], ['hydrant', -58, 1833.2],
    // Round 2: east Polk steel line, JFK, the home-pass streets and the photographed signs.
    ['steel-pole', 968.1, 1343.3], ['steel-pole', 907.5, 1342.3], ['pole', 865.2, 1233.68], // it was placed at 1232.6, now the edge of the wider avenue
    ['pole', 815.9, 2552.6],
    ['pole', 0.3, 2764.4], ['pole', -113.4, 1088.1], ['hydrant', 933, 1367.5], ['stop-fixture', 933, 1331.6],
    ['road-sign', 43.5, 2084.2, 'children-at-play'], ['road-sign', 238, 1304.8, 'no-parking'],
    ['road-sign', 493.7, 1114.5, 'school-speed'], ['road-sign', -134.9, 969.2, 'yield'], ['road-sign', 671.4, 3767.5, 'speed-limit'], // behind the wider Business 36
   
    ['road-sign', 216.8, 2846.5, 'route-us'], ['road-sign', -208.8, 3814.8, 'route-us'], ['road-sign', 1098.9, 2147.2, 'crossbuck'],
    ['road-sign', 890.8, 1332.5, 'wrong-way'], ['road-sign', 914.2, 1333.5, 'do-not-enter'], ['road-sign', 41.58, 1401.01, 'one-way'],
  ]) assert.equal(mine.filter(p => p.type === type && near(p, x, z) && (!sign || p.sign === sign)).length, 1, `${type} ${x},${z}`);
  const shield = (route, plaque) => mine.some(p => p.sign === 'route-us' && p.route === route && p.plaque === plaque);
  assert.ok(shield('36', 'BUSINESS') && shield('65', 'NORTH'));
  assert.ok(mine.some(p => p.sign === 'route-mo' && p.route === 'V' && p.also?.[0]?.sign === 'arrow-plaque'));
  // Every kind the renderer knows is a real MUTCD panel size.
  for (const kind of Object.keys(ROAD_SIGNS)) assert.ok(signSize(kind).every(v => v > .2 && v < 1.6), kind);
  // Surveyed STOPs face arriving traffic but leave the generated stops, which traffic uses, alone.
  assert.equal(items.filter(p => p.type === 'stop').length, streetStopSigns(world.course).length);
  for (const [x, z, heading] of [[1011.4, 1118, Math.PI], [-198.14, 2970, Math.PI], [-50.5, 1832.3, 0], [933, 1331.6, Math.PI / 2]]) {
    const stop = mine.find(p => p.type === 'stop-fixture' && near(p, x, z));
    assert.ok(Math.abs(stop.heading - heading) < 1e-3);
    const buf = new GeoBuffer();
    const [word] = buildStreetItems(buf, world, [stop]);
    assert.equal(word.text, 'STOP');
    const [a, b] = word.corners;
    const normal = [a[2] - b[2], b[0] - a[0]];
    assert.ok(normal[0] * Math.sin(heading) - normal[1] * Math.cos(heading) > .65);
  }
  // A surveyed stop that the right-hand generated stop already covers is not doubled (Williams & South).
  assert.ok(!mine.some(p => p.type === 'stop-fixture' && near(p, 2.8, 2967, 2)));
  // Walnut & Clay keeps its CLAY ST / WALNUT ST post beside the new stop.
  assert.ok(items.some(p => p.blades?.some(b => b.text === 'CLAY ST') && near(p, -50.5, 1832.3, 5)));
  // Every fixture reads as a type the destruction systems know; the steel towers block the way and stand for good.
  for (const p of mine) assert.ok(p.type === 'steel-pole' ? FIXTURE[fixtureType(p)].hp > 1e8 : fixtureType(p) !== null, p.id);
  assert.ok(mine.filter(p => p.type === 'road-sign').every(p => fixtureType(p) === 'sign'));
});

test('east-side spans follow the photographed verges and stay clear of driveways', () => {
  const east = mine.filter(p => p.views?.some(ref => [2759, 2905, 2932, 2936, 2949, 2964, 3007, 3017].includes(ref)));
  assert.equal(east.length, 33);
  for (const p of east) {
    for (const [dx, dz] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]]) {
      assert.equal(world.streetSurfaceAt(p.x + dx, p.z + dz), SURFACE.ROUGH, p.id);
    }
  }
  const poles = east.filter(p => p.type === 'pole');
  assert.equal(poles.filter(ownSpan).length, 13);
  assert.equal(poles.filter(p => p.transformer).length, 5);
  for (const light of east.filter(p => p.type === 'light')) {
    assert.equal(light.mount, 'pole');
    assert.ok(poles.some(p => near(p, light.x, light.z)), light.id);
  }
});

test('Turner and Third signs face the approaches and wires clear the railway and homes', () => {
  const turner = mine.filter(p => p.views?.includes(2964));
  assert.ok(turner.some(p => p.type === 'stop-fixture' && p.junction === 969 && p.heading === 0));
  assert.equal(turner.filter(p => p.type === 'mailbox' && p.x < 1178 && p.heading === Math.PI / 2).length, 2);
  assert.ok(mine.some(p => p.type === 'hydrant' && near(p, 1171.9, 1980.35)));
  for (const [x, z, kind] of [[1158, 2132.5, 'railroad-advance'], [946.4, 2137.6, 'speed-limit']]) {
    const panel = mine.find(p => near(p, x, z) && p.sign === kind);
    assert.ok(panel.post === 'pole' && panel.heading === Math.PI / 2);
    assert.ok(mine.some(p => near(p, x, z) && p.transformer));
    if (kind === 'speed-limit') assert.equal(panel.mph, 25);
  }
  const spans = mine.filter(p => p.type === 'pole' && ownSpan(p) && p.views.some(ref => [2949, 3002, 3007, 3017].includes(ref)));
  assert.equal(spans.length, 8);
  let overRail = 0;
  for (const p of spans) {
    const { buf } = mesh([p]);
    for (let i = 0; i < buf.mat.length; i++) {
      if (buf.mat[i] !== MAT.PLAIN) continue;
      const [x, y, z] = buf.pos.slice(3 * i, 3 * i + 3);
      const crossing = x >= 1099 && x <= 1113;
      if (crossing) overRail++;
      assert.ok(y - ground(x, z) > (crossing ? 6 : 4.5) && !world.buildingAt(x, z), p.id);
    }
  }
  assert.ok(overRail > 0);
});

test('Third feeds the St Paul and Mitchell branches while Paul keeps its independent line', () => {
  const props = mine.filter(p => p.views?.some(n => (n >= 2966 && n <= 2995) || (n >= 2910 && n <= 2927)));
  assert.equal(props.length, 33);
  for (const p of props) {
    // Include both the new shed approach and the frontage pavement mask.
    for (const [dx, dz] of [[0, 0], [.35, 0], [-.35, 0], [0, .35], [0, -.35]]) {
      assert.equal(world.streetSurfaceAt(p.x + dx, p.z + dz), SURFACE.ROUGH, p.id);
      assert.ok(!world.buildingAt(p.x + dx, p.z + dz), p.id);
    }
  }
  const pole = (x, z) => mine.find(p => p.type === 'pole' && near(p, x, z));
  for (const [x, z, ax, az] of [
    [1226.25, 2133.38, 1193.6, 2132.2], [1222.4, 2166.2, 1226.25, 2133.38],
    [1318.05, 2167.4, 1317.15, 2132.51], [1312.8, 2235.8, 1319.6, 2237],
    [1215.4, 1849.2, 1214.4, 1806.7]
  ]) assert.equal(pole(x, z).prev, pole(ax, az));
  assert.equal(pole(1215.3, 1838.1).prev, null);
  const spans = props.filter(p => p.type === 'pole' && p.prev);
  assert.equal(spans.length, 21);
  for (const p of spans) {
    const { buf } = mesh([p]);
    for (let i = 0; i < buf.mat.length; i++) {
      if (buf.mat[i] !== MAT.PLAIN) continue;
      const [x, y, z] = buf.pos.slice(3 * i, 3 * i + 3);
      assert.ok(y - ground(x, z) > 4.5 && !world.buildingAt(x, z), p.id);
    }
  }
});

function checkClearance(p) {
  for (const [dx, dz] of [[0, 0], [.35, 0], [-.35, 0], [0, .35], [0, -.35]]) {
    assert.equal(world.streetSurfaceAt(p.x + dx, p.z + dz), SURFACE.ROUGH, p.id);
  }
  if (p.type !== 'pole' || !ownSpan(p)) return;
  const { buf } = mesh([p]);
  assert.ok(buf.mat.includes(MAT.PLAIN), p.id);
  for (let i = 0; i < buf.mat.length; i++) {
    if (buf.mat[i] !== MAT.PLAIN) continue;
    const [x, y, z] = buf.pos.slice(i * 3, i * 3 + 3);
    assert.ok(y - ground(x, z) > 5.5 && !world.buildingAt(x, z), p.id);
  }
}

test('Second serves Ryan and Brunswick from the north verge without clipping frontages', () => {
  const poles = ryanBrunswick.filter(p => p.type === 'pole');
  assert.equal(poles.length, 20);
  assert.equal(poles.filter(ownSpan).length, 18);
  const branch = (x, z) => poles.find(p => near(p, x, z));
  assert.equal(branch(626.33, 2204.9).prev, branch(627.44, 2232.48));
  for (const [x, z] of [[803.2, 2197.1], [801.25, 2243.15], [829.2, 2231.3]]) {
    assert.equal(branch(x, z).prev, branch(803.7, 2232.4));
  }
  for (const p of ryanBrunswick) {
    checkClearance(p);
    if (p.type === 'light') assert.ok(p.mount === 'pole' && branch(p.x, p.z), p.id);
  }
  const stops = ryanBrunswick.filter(p => p.type === 'stop-fixture' && p.junction === 858);
  assert.deepEqual(stops.map(p => p.heading).sort(), [-Math.PI / 2, Math.PI / 2]);
  assert.equal(ryanBrunswick.filter(p => p.sign === 'speed-limit' && p.mph === 25).length, 2);
  assert.equal(ryanBrunswick.filter(p => p.sign === 'dead-end').length, 2);
  assert.ok(ryanBrunswick.some(p => p.sign === 'no-parking' && p.heading === Math.PI));
});

test('Hill branches off Third, clears the west-side paths, and yields to Wise in both directions', () => {
  const poles = hill.filter(p => p.type === 'pole');
  assert.equal(poles.length, 10);
  assert.equal(poles[0].prev, ryanBrunswick.find(p => near(p, 624.6, 2142.4)));
  for (const p of poles) {
    assert.ok(p.prev, p.id);
    checkClearance(p);
  }
  const yields = hill.filter(p => p.sign === 'yield');
  assert.deepEqual(yields.map(p => p.heading).sort(), [0, Math.PI]);
  assert.equal(ROAD_SIGNS.yield.face, 'red', 'white inset needs a red triangle underneath');
  const post = items.find(p => p.junction === 620 && p.blades);
  assert.ok(hill.some(p => p.sign === 'plaque' && p.post === 'pole' && near(p, post.x, post.z, .01)));
});

test('Herriman wires clear the surveyed walks and the arrow shares the Edgerton signpost', () => {
  const poles = herriman.filter(p => p.type === 'pole');
  assert.equal(poles.length, 16);
  assert.equal(poles.filter(ownSpan).length, 15);
  for (const p of herriman) checkClearance(p);
  const speed = herriman.filter(p => p.sign === 'speed-limit' && p.mph === 25);
  assert.deepEqual(speed.map(p => p.heading).sort(), [-Math.PI / 2, Math.PI / 2]);
  for (const p of speed) assert.deepEqual(signPanels(p).map(s => s.sign), ['speed-limit', 'no-parking']);
  const post = items.find(p => p.junction === 619 && p.blades);
  assert.deepEqual(post.blades.map(b => b.text), ['HERRIMAN ST', 'EDGERTON ST']);
  assert.ok(herriman.some(p => p.sign === 'two-direction-arrow' && p.heading === Math.PI && near(p, post.x, post.z, .01)));
  assert.ok(items.some(p => p.junction === 633 && p.blades && near(p, 857.42, 1990.53, 1)));
});

test('fixtures stand on open verge without doubling existing ones', () => {
  const stops = streetStopSigns(world.course);
  for (const p of mine) {
    const where = `${p.id}`;
    const points = p.type === 'surveyed-yard' ? p.feature.path : [[p.x, p.z]];
    for (const [x, z] of points) {
      const surface = world.streetSurfaceAt(x, z);
      assert.ok(surface === SURFACE.ROUGH || surface === SURFACE.PATH, where + ' surface ' + surface);
      assert.ok(!world.buildingAt(x, z), where);
    }
    if (p.type === 'surveyed-yard') continue;
    assert.equal(others.filter(o => o.type === p.type && (!p.sign || o.sign === p.sign) && near(o, p.x, p.z, 2.5)).length, 0, where);
    if (p.type === 'stop-fixture') assert.ok(stops.every(s => !near(s, p.x, p.z, 2.5)), where);
    if (p.type === 'pole' || p.type === 'steel-pole' || p.type === 'hydrant') assert.equal(world.treesNear(p.x, p.z, 1).length, 0, where);
  }
  // Every new pole is wired to a pole that is actually drawn, never across a street-length gap.
  const poles = items.filter(p => p.type === 'pole' || p.type === 'steel-pole');
  for (const p of mine.filter(p => (p.type === 'pole' || p.type === 'steel-pole') && p.prev)) {
    assert.ok(Math.hypot(p.x - p.prev.x, p.z - p.prev.z) <= 70);
    assert.ok(poles.some(o => o !== p && near(o, p.prev.x, p.prev.z, .01)), `${p.x},${p.z}`);
  }
  // The 10th Street extension and the Cherry corner hang off the existing runs; the Broadway run
  // leaves the grey sub-transmission pole; the bare pole north of Polk carries no wires.
  assert.ok(mine.some(p => near(p, 875.5, 1109.9) && near(p.prev, 852.4, 1108.4)));
  assert.ok(mine.some(p => near(p, 42.2, 1734.4) && near(p.prev, 44.91, 1749.87)));
  assert.ok(mine.some(p => near(p, 916.6, 1315.8) && near(p.prev, 907.5, 1342.3)));
  assert.equal(mine.find(p => p.type === 'pole' && near(p, 835.5, 1333.4)).prev, null);
  assert.ok(near(mine.find(p => p.type === 'steel-pole' && near(p, 907.5, 1342.3)).prev, 968.1, 1343.3));
});

test('every confirmed signalised junction has its surveyed mast arms, span wire and timing group', () => {
  const { signals, junctions, roads } = world.course;
  assert.deepEqual(signals.slice(0, 6), [143, 171, 211, 377, 1127, 1399]);
  for (const j of NEW_SIGNALS) assert.ok(signals.includes(j), String(j));
  // Signalised junctions lose their generated stops.
  assert.ok(streetStopSigns(world.course).every(s => !signals.includes(s.junction)));
  const plans = streetscapeSignalPlans();
  assert.deepEqual(world.course.signalPlans, plans);
  const fixtures = items.filter(p => p.type === 'signal');
  for (const plan of Object.values(plans)) {
    const at = fixtures.filter(p => p.junction === plan.junction);
    const approaches = roads.filter(r => (r.b === plan.junction) || (r.a === plan.junction && !r.oneway)).length;
    assert.equal(at.length, plan.strict ? plan.arms.length : approaches, plan.name); // a strict plan names every mast
    for (const arm of plan.arms.filter(a => a.mount !== 'span')) {
      // Where the street is wider than the map had it, the mast stands behind its edge, and its arm is at most as much longer.
      const taken = world.streetSurfaceAt(arm.x, arm.z) === SURFACE.ROAD, step = taken ? 2.6 : .01;
      const fixture = at.find(p => near(p, arm.x, arm.z, step) && Math.abs(Math.sin(p.heading - arm.face)) < .72 && Math.cos(p.heading - arm.face) > 0);
      assert.ok(fixture, `${plan.name} arm ${arm.x},${arm.z}`);
      assert.notEqual(world.streetSurfaceAt(fixture.x, fixture.z), SURFACE.ROAD, `${plan.name} arm ${arm.x},${arm.z} stands in the street`);
      assert.equal(signalHeads(fixture, ground).length, arm.heads);
      if (!taken) assert.equal(fixture.reach, arm.reach);
      else assert.ok(Math.abs(fixture.reach) >= Math.abs(arm.reach) && Math.abs(fixture.reach) - Math.abs(arm.reach) <= Math.hypot(fixture.x - arm.x, fixture.z - arm.z) + .01, `${plan.name} arm ${arm.x},${arm.z} reaches ${fixture.reach}`);
    }
  }
  // MO 190 & Hornet: heads hang from a diagonal span wire between two wood poles.
  const span = items.find(p => p.type === 'signal-span' && p.junction === 377);
  const hung = fixtures.filter(p => p.junction === 377);
  assert.ok(span && hung.length === 4 && hung.every(p => p.mount === 'span'));
  const [[ax, az], [bx, bz]] = [span.a, span.b];
  for (const p of hung) {
    const heads = signalHeads(p, ground);
    assert.equal(heads.length, 2);
    for (const h of heads) {
      const t = ((h.x - ax) * (bx - ax) + (h.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2);
      assert.ok(t > 0 && t < 1 && Math.hypot(ax + (bx - ax) * t - h.x, az + (bz - az) * t - h.z) < .05);
    }
    assert.ok(near(p, ax, az, .2) || near(p, bx, bz, .2), 'the breakable fixture is a span pole, not the junction centre');
  }

  // Timing hook: traffic.js gets the same junctions, with downtown Washington coordinated.
  const list = trafficSignalList(world.course);
  assert.deepEqual(list.map(s => s.junction), signals);
  const downtown = [781, 780, 726, 773];
  for (const j of downtown) {
    const s = list.find(s => s.junction === j);
    assert.equal(s.group, 'washington-downtown');
    for (const a of s.approaches) assert.equal(a.axis === 0, /Washington/.test(roads[a.segment].name), `${j} ${roads[a.segment].name}`);
  }
  const lanes = buildLanes(roads, junctions, world.course.bounds);
  const traffic = new Traffic(lanes, { signals: list, maxCars: 0 });
  const northbound = j => { const segment = roads.findIndex(r => r.a === j && /Washington/.test(r.name)); return [segment, -1]; };
  const seen = new Set();
  for (const time of [0.5, 9, 18.5, 21, 23.5, 30, 41, 47.5]) {
    traffic.applySnapshot([], time);
    const lamps = downtown.map(j => traffic.signalLampAt(...northbound(j)));
    assert.ok(lamps.every(l => l === lamps[0]), `${time}: ${lamps}`);
    seen.add(lamps[0]);
  }
  assert.deepEqual([...seen].sort(), ['amber', 'green', 'red']);
});

test('the fixtures build finite meshes; signs, steel poles and span wires are real-sized', () => {
  const { buf, signs } = mesh(ownWires(mine));
  // Retain the original citywide limit for the earlier surveys. Check the
  // new blocks independently as well as the total for all streamed tiles.
  const added = mesh(ownWires(ryanBrunswick)).buf.triangles;
  const hillTriangles = mesh(ownWires(hill)).buf.triangles;
  const herrimanTriangles = mesh(ownWires(herriman)).buf.triangles;
  const previous = buf.triangles - added - hillTriangles - herrimanTriangles;
  assert.ok(previous > 12000 && previous < 30000, String(previous));
  assert.ok(added > 0 && added < 3300, String(added));
  assert.ok(previous + added < 31000, String(previous + added));
  assert.ok(hillTriangles > 0 && hillTriangles < 1500, String(hillTriangles));
  assert.ok(previous + added + hillTriangles < 32000, String(previous + added + hillTriangles));
  assert.ok(herrimanTriangles > 0 && herrimanTriangles < 2450, String(herrimanTriangles));
  assert.ok(buf.triangles < 34100, String(buf.triangles));
  assert.ok(buf.mat.includes(MAT.WOOD) && buf.mat.includes(MAT.METAL) && buf.mat.includes(MAT.STREET_LAMP));
  assert.equal(signs.filter(s => s.kind === 'stop').length, 21);
  const panels = mine.filter(p => p.type === 'road-sign')
    .reduce((n, p) => n + (p.sign === 'crossbuck' ? 2 + (p.tracks > 1 ? 1 : 0) : signPanels(p).length), 0);
  assert.equal(signs.filter(s => s.kind === 'road-sign').length, panels);
  // Each legend paints into its own atlas row.
  for (const s of signs.filter(s => s.kind === 'road-sign')) {
    const calls = [];
    const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 30 }) : (...a) => calls.push(k),
      set: (t, k, v) => { t[k] = v; return true; } });
    s.drawLettering(ctx, 48, 64);
    assert.ok(calls.includes('fill'), s.text);
  }
  // Falling poles follow `prev`: new poles hang on the previous pole item itself.
  assert.ok(mine.some(p => p.type === 'pole' && p.prev?.source === SOURCE && mine.includes(p.prev)));

  // A 24 x 30 in SPEED LIMIT panel with its bottom 7 ft above the verge, facing westbound US 36 Business.
  const speed = mine.find(p => p.sign === 'speed-limit' && near(p, 671.4, 3767.5));
  const { signs: [face], buf: post } = mesh([speed]);
  const [a, b, , d] = face.corners, y = ground(speed.x, speed.z);
  assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[2] - a[2]) - .61) < .01 && Math.abs(d[1] - a[1] - .762) < .01);
  assert.ok(Math.abs(a[1] - y - 2.13) < .01);
  const normal = [a[2] - b[2], b[0] - a[0]];
  assert.ok(normal[0] * Math.sin(speed.heading) - normal[1] * Math.cos(speed.heading) > .5);
  // Aluminium back and a galvanised post.
  assert.ok(post.mat.some((m, i) => m === MAT.METAL && post.nrm[3 * i] * Math.sin(speed.heading) - post.nrm[3 * i + 2] * Math.cos(speed.heading) < -.9));
  assert.ok(post.mat.some((m, i) => m === MAT.METAL && post.pos[3 * i + 1] < y));

  // The Cherry corner CHILDREN AT PLAY hangs on the wood pole without a post of its own.
  const play = mine.find(p => p.sign === 'children-at-play' && near(p, 43.5, 2084.2));
  assert.ok(!mesh([play]).buf.pos.some((v, i) => i % 3 === 1 && v < ground(play.x, play.z) + 2));

  // The east Polk davit tower stands about 21 m and is strung to its neighbour.
  const tower = mine.find(p => p.type === 'steel-pole' && near(p, 907.5, 1342.3));
  const alone = mesh([{ ...tower, prev: null }]).buf, strung = mesh([tower]).buf;
  assert.ok(strung.triangles > alone.triangles + 50);
  const s1 = mesh([mine.find(p => p.type === 'steel-pole' && near(p, 968.1, 1343.3))]).buf;
  const top = Math.max(...s1.pos.filter((_, i) => i % 3 === 1)) - ground(968.1, 1343.3);
  assert.ok(top > 20 && top < 22.5, String(top));

  // Span-wire rig: wood poles about 11 m tall and heads with hangers, no mast arm in the junction.
  const rig = items.filter(p => p.junction === 377 && (p.type === 'signal-span' || p.type === 'signal'));
  const { buf: wire } = mesh(rig);
  assert.ok(wire.mat.some((m, i) => m === MAT.WOOD && wire.pos[3 * i + 1] - ground(wire.pos[3 * i], wire.pos[3 * i + 2]) > 10.5));
});
