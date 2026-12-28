import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { buildWalkways } from '../../public/golf/js/peds.js';
import { applyResidentialStreetSurvey } from '../../public/golf/js/residential-street-survey.js';
import { buildRoads } from '../../public/golf/js/roads.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async url => new Response(await readFile(new URL(url)));
const manifest = async file => (await fromMap(new URL(file, data))).json();
const [world, core, downtown] = await Promise.all([
  loadWorld(data.href, null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE),
  manifest('course.json'),
  manifest(DOWNTOWN),
]);
const streetItems = planStreets(world, () => 'city').get('city');
const coordinate = ([x, z]) => `${x},${z}`;
const junction = [-763, 1971.3];
const transition = [-791.8, 1971.2];

test('surveyed utility runs keep the measured poles and carry elevated wires between them', () => {
  const poles = new Map(streetItems.filter(item => item.type === 'pole').map(item => [coordinate([item.x, item.z]), item]));
  const runs = world.course.roads.filter(road => road.utilityPoles?.length);
  assert.ok(runs.some(road => road.name === 'Jackson Street'));
  assert.ok(runs.some(road => road.name === 'Borden Street'));
  let spans = 0;
  for (const road of runs) {
    let previous = null;
    for (const position of road.utilityPoles) {
      const label = `${road.name} at ${coordinate(position)}`;
      const pole = poles.get(coordinate(position));
      assert.ok(pole, label);
      assert.equal(pole.prev, previous, label);
      if (previous && Math.hypot(pole.x - previous.x, pole.z - previous.z) <= 70) {
        const buffer = new GeoBuffer();
        buildStreetItems(buffer, world, [pole]);
        const wires = buffer.mat.flatMap((material, i) => material === MAT.PLAIN ? [buffer.pos.slice(i * 3, i * 3 + 3)] : []);
        assert.ok(wires.length > 0, label);
        for (const [x, y, z] of wires) {
          assert.ok(y - world.terrainHeightAt(x, z) > 4.5, label);
        }
        spans++;
      }
      previous = pole;
    }
  }
  assert.ok(spans >= 8);
});

test('photo-matched sidewalk segments appear as walk slabs and register as paths beside the road', () => {
  const surveyedRoads = [18569448, 18570239, 550186373, 845498169, 550185230, 18570634, 18570686, 18569086, 18569173];
  const walks = world.course.frontagePavement.filter(({ kind, road }) => kind === 'sidewalk' && surveyedRoads.includes(road));
  const pavement = new Map(streetItems.filter(item => item.type === 'pavement' && item.kind === 'sidewalk')
    .map(item => [JSON.stringify(item.sections), item]));
  for (const id of surveyedRoads) {
    assert.ok(walks.some(walk => walk.road === id), String(id));
  }
  const slabs = new GeoBuffer();
  for (const { sections } of walks) {
    for (let i = 1; i < sections.length; i++) {
      const part = pavement.get(JSON.stringify(sections.slice(i - 1, i + 1)));
      assert.ok(part);
      assert.equal(world.streetSurfaceAt(part.x, part.z), SURFACE.PATH);
      assert.notEqual(world.surfaceAt(part.x, part.z), SURFACE.ROAD);
      buildStreetItems(slabs, world, [part]);
    }
  }
  assert.ok(slabs.triangles > 0);
  assert.ok(slabs.mat.every(material => material === MAT.WALK_SLAB));
  assert.equal(world.streetSurfaceAt(-762.95, 1958), SURFACE.ROAD);
});

test('the Ryan walk reaches two tactile ramps and five painted bars across the existing road', () => {
  const crossing = streetItems.filter(p => p.x > 614 && p.x < 627 && p.z === 2230.95);
  const ramps = crossing.filter(p => p.type === 'crosswalk-ramp');
  const paint = crossing.filter(p => p.type === 'parking-paint');
  assert.equal(ramps.length, 2);
  assert.equal(paint.length, 5);
  assert.ok(paint.every(bar => bar.road && bar.width === .536), 'drawn with the road under them');
  assert.ok(ramps[0].edge[0] < paint[0].x && ramps[1].edge[0] > paint.at(-1).x);
  for (const [x, z] of [[614.8, 2200], [614.8, 2226], [611, 2231.1], [633, 2231], [645, 2231.1]]) {
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
  }
  for (const bar of paint) assert.equal(world.streetSurfaceAt(bar.x, bar.z), SURFACE.ROAD);
  const buf = new GeoBuffer();
  buildStreetItems(buf, world, [...ramps, ...paint]);
  assert.ok(buf.pos.every(Number.isFinite) && buf.mat.includes(MAT.CONCRETE));
  assert.ok(buf.triangles < 340);
});

test('rounded corner curbs leave the Ryan crossing and Brunswick drain open', () => {
  const returns = streetItems.filter(p => p.type === 'kerb-return' && p.x > 610 && p.x < 824 && p.z > 2227 && p.z < 2249);
  const ryan = returns.filter(p => p.x < 640);
  assert.equal(ryan.length, 18);
  assert.ok(ryan.every(p => Math.min(p.a[1], p.b[1]) > 2230.95 + 1.03));
  const inlet = streetItems.find(p => p.type === 'storm-inlet' && p.x === 805.65);
  const south = returns.filter(p => p.x > 800 && p.z > 2240);
  assert.equal(south.length, 6);
  assert.ok(south.every(p => Math.max(p.a[1], p.b[1]) <= inlet.z - inlet.width / 2));
  const buf = new GeoBuffer();
  buildStreetItems(buf, world, [inlet, ...returns]);
  assert.ok(buf.pos.every(Number.isFinite) && buf.mat.includes(MAT.METAL));
});

test('Herriman links both T junctions on asphalt and the north sidewalk carries pedestrians', () => {
  const { roads, junctions, bounds } = world.course;
  const segment = roads.findIndex(r => r.a === 633 && r.b === 619);
  assert.ok(segment >= 0);
  assert.equal(applyResidentialStreetSurvey(world.course).roads.length, roads.length);
  // Herriman is 5.4 m wide here and 1.5 m south of the map's line (street-lines.js, street-widths.js).
  for (let x = 855; x < 904; x++) for (const offset of [-2.2, 0, 2.2]) {
    const z = 1987.5 - .7 * (x - 854.2) / 49.7 + offset;
    assert.equal(world.surfaceAt(x, z), SURFACE.ROAD, coordinate([x, z]));
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROAD, coordinate([x, z]));
  }
  const nav = new CityNavigation(roads);
  const west = [824, 1987.4], east = [940, 1986.5];
  for (const [from, to] of [[west, east], [east, west], [[850.3, 1958], [903.6, 2010.2]]]) {
    const route = nav.between(from, to);
    assert.ok(route.distance < 117);
    for (const j of [633, 619]) assert.ok(route.street.map(coordinate).includes(coordinate(junctions[j])));
  }
  const lanes = buildLanes(roads, junctions, bounds);
  const through = lanes.filter(l => l.segment === segment);
  assert.equal(through.length, 2);
  for (const lane of through) {
    assert.deepEqual(lane.next.map(i => lanes[i].to).sort((a, b) => a - b), lane.to === 619 ? [658, 1061] : [634, 657]);
  }
  const walk = buildWalkways(world.course, world).find(w => w.kind === 'sidewalk' && w.pts[0][0] === 856 && w.pts[0][1] === 1979.93);
  assert.ok(walk.length > 47 && walk.length < 48);
  for (const [x, z] of walk.pts) assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
});

test('pavement changes preserve road geometry and the Woodrow–Jennings connection', () => {
  const rawRoads = [...core.roads, ...downtown.roads];
  const geometryOf = ({ id, pts, a, b, kind, speed, oneway }) => ({ id, pts, a, b, kind, speed, oneway });
  const original = structuredClone(rawRoads.map(geometryOf));
  const otherWoodrow = rawRoads.findIndex(road => road.id === 18569448 && road.pts[0][1] === 2175.7);
  assert.ok(otherWoodrow >= 0);
  const originalWoodrow = structuredClone(rawRoads[otherWoodrow]);
  const adjusted = applyResidentialStreetSurvey({ ...core, roads: rawRoads });
  assert.deepEqual(adjusted.roads.map(geometryOf), original);
  assert.deepEqual(adjusted.roads[otherWoodrow], originalWoodrow);

  const jennings = world.course.roads.find(road => road.id === 18570589 && road.surfaceChanges?.length);
  assert.ok(jennings);
  assert.deepEqual(world.course.junctions[jennings.a], junction);
  assert.equal(jennings.pts.filter(point => coordinate(point) === coordinate(transition)).length, 1);
  const trip = new CityNavigation(world.course.roads).between([-760, 1950], [-830, 1972]);
  assert.ok(trip?.distance > 80 && trip.distance < 110);
  const turns = trip.street.map(coordinate);
  assert.ok(turns.includes(coordinate(junction)));
  assert.ok(turns.includes(coordinate(transition)));

  const { group, dispose } = buildRoads(world, {});
  const renderedAt = ([x, z]) => {
    const surfaces = new Set();
    for (const chunk of group.children) {
      const { position, aStyle } = chunk.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        if (Math.hypot(position.getX(i) - x, position.getZ(i) - z) < 0.001) {
          surfaces.add(`${aStyle.getX(i)},${aStyle.getZ(i)}`);
        }
      }
    }
    return surfaces;
  };
  // Style 3 is an unmarked road, style 4 is a junction, and the surface code is 0 for asphalt or 1 for concrete.
  assert.deepEqual(renderedAt(transition), new Set(['3,0', '3,1']));
  const atJunction = renderedAt(junction);
  assert.ok(atJunction.has('3,0') && atJunction.has('3,1') && atJunction.has('4,0'));
  // Woodward is concrete down to Herriman (photos 4268, 4272 and 4289; 4517 shows this last block); Herriman's asphalt runs on past it.
  const corner = renderedAt([854.2, 1987.5]);
  assert.ok(corner.has('3,0') && corner.has('3,1') && corner.has('4,0') && !corner.has('4,1'), [...corner].join(' '));
  assert.ok(!corner.has('2,0') && !corner.has('2,1'), [...corner].join(' '));
  const edgerton = renderedAt([903.9, 1986.8]);
  assert.ok(edgerton.has('3,0') && edgerton.has('4,0') && !edgerton.has('2,0'), [...edgerton].join(' '));
  for (const point of [[586.5, 2062.6], [586.4, 2148.2], [715.8, 2146.7], [806.6, 2145.8],
    [906, 2144.7], [809.1, 2237.9], [621.1, 2239.6]]) {
    const styles = renderedAt(point);
    assert.ok(styles.has('3,1') && !styles.has('2,1'), coordinate(point));
  }
  // The tertiary-road default would paint a double yellow line through these blocks.
  for (const point of [[586.5, 1990.3173], [586.5, 2080], [586.5, 2104.4],
    [1073.4, 2142.3], [1126.8, 2141.2], [1177.8, 2080], [1178.3, 2140.4], [1227.3, 2140.3],
    [1328.3, 2181], [1330.6, 2229.1], [1330.9, 2276.1]]) {
    const styles = renderedAt(point);
    assert.ok(styles.has('3,0') && !styles.has('2,0'), coordinate(point));
  }
  dispose();
});

test('Third and Mitchell retain routing data and the Second Street sign uses its photographed legends', () => {
  const roads = world.course.roads;
  // The blocks west of 528 m are unmarked too (road-survey.js, photos 398, 2124); this survey covers the concrete east end.
  const west = roads.filter(r => r.id === 550185230 && r.markings === 'none' && r.pts[0][0] >= 528);
  assert.deepEqual(west.map(r => [+r.pts[0][0].toFixed(1), r.kerb]), [[528.2, 'square'], [586.4, 'square'], [621, 'square'], [669.4, 'square'],
    [715.8, 'square'], [806.6, 'square'], [906, 'square'], [1073.4, 'none']]);
  assert.ok(west.slice(0, -1).every(r => r.surface === 'concrete' && r.gutter === .2));
  const blades = junction => streetItems.find(p => p.junction === junction && p.blades).blades.map(b => b.text).sort();
  assert.deepEqual(blades(865), ['HILL ST', 'THIRD ST']);
  assert.deepEqual(blades(620), ['HERRIMAN', 'HILL ST']);
  assert.deepEqual(blades(858), ['RYAN ST', 'SECOND ST']);
  assert.deepEqual(blades(869), ['2ND ST', 'HERRIFORD']);
  assert.deepEqual(blades(860), ['3RD ST', 'EDGERTON ST']);
  assert.deepEqual(blades(1008), ['N BRUNSWICK ST', 'SECOND ST']);
  const turner = roads.filter(r => r.id === 18570032 && r.markings === 'none');
  assert.deepEqual(turner.map(r => [r.a, r.kerb]), [[1068, 'none'], [969, 'none']]);
  const third = roads.filter(r => r.id === 550185231);
  assert.equal(third.length, 3);
  assert.ok(third.every(r => r.markings === 'none' && r.kerb === 'square' && r.gutter > 0));
  const mitchell = roads.filter(r => r.id === 550185229);
  assert.equal(mitchell.filter(r => r.markings === 'none').length, 4);
  assert.ok(mitchell.every(r => r.name === 'North Mitchell Avenue' && r.kind === 'tertiary'));
  assert.equal(mitchell.find(r => r.pts[0][1] === 2349.5).markings, undefined);
  const second = roads.find(r => r.id === 18570175 && r.pts[0][0] === 1233);
  assert.equal(second.name, 'East 2nd Street');
  assert.ok(roads.filter(r => r.id === 18570194).every(r => r.name === 'Saint Paul Street'));
  const stPaul = streetItems.filter(item => item.junction === second.a && item.blades);
  assert.equal(stPaul.length, 1);
  assert.deepEqual(stPaul[0].blades.map(b => b.text).sort(), ['SECOND ST', 'ST PAUL ST']);
  const sign = streetItems.find(item => item.junction === second.b && item.blades);
  assert.deepEqual(sign.blades.map(b => b.text).sort(), ['MITCHELL RD', 'SECOND ST']);
  assert.equal(streetItems.filter(item => item.blades?.some(b => b.text === 'MITCHELL RD')).length, 1);
});

test('widened streets retain their junctions and classify the extra pavement as drivable road', () => {
  const polk = world.course.roads.filter(road => road.id === 550186374 && road.width === 8.25);
  assert.equal(polk.length, 2);
  assert.ok(polk.every(road => road.oneway && road.markings === 'none'));
  // The wider carriageway is now painted into the ground grid as well as the street overlay.
  assert.equal(world.surfaceAt(-240, 1357.9), SURFACE.ROAD);
  assert.equal(world.streetSurfaceAt(-240, 1357.9), SURFACE.ROAD);
  assert.equal(world.streetSurfaceAt(-240, 1361), SURFACE.ROUGH);
  const eleventh = world.course.roads.filter(road => road.id === 18569025 && road.width === 8);
  assert.equal(eleventh.length, 2);
  assert.ok(eleventh.every(road => road.surface === 'concrete'));
  assert.equal(world.streetSurfaceAt(729, 998.55), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(729, 1006.2), SURFACE.ROAD);
  assert.ok(streetItems.some(item => item.type === 'pole' && item.detail === 'service loops' && item.prev));
});

test('commercial forecourts render their surveyed material and keep an adjacent unpaved verge', () => {
  for (const [x, z] of [[220, 1450], [141, 2313], [173, 2320], [58, 1814]]) {
    assert.equal(world.surfaceAt(x, z), SURFACE.ROUGH);
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
  }
  assert.equal(world.streetSurfaceAt(236, 1451), SURFACE.ROUGH);
  const items = streetItems.filter(item => item.type === 'surveyed-pavement' && item.x > 155 && item.x < 237
    && item.z > 1419 && item.z < 1497 && item.material === 'gravel');
  assert.ok(items.length >= 2, 'the gravel yard, cut where streets and drives run through it');
  const paving = new GeoBuffer();
  buildStreetItems(paving, world, items);
  assert.ok(paving.triangles > 10);
  assert.ok(paving.mat.every(material => material === MAT.GRAVEL));
  assert.ok(streetItems.some(item => item.type === 'light' && item.form === 'lot' && item.x === 231.3));
});

test('street views use the exchange facade and the mapped Locust workshop in both detail levels', () => {
  assert.equal(world.buildingAt(58.6, 1814), null);
  assert.equal(world.buildingAt(59.8, 1814)?.id, 625987948);
  assert.equal(world.buildingAt(170, 1475)?.id, -920);
  const ground = (x, z) => world.terrainHeightAt(x, z);
  for (const lod of ['near', 'far']) {
    for (const id of [625987948, 470365259, -920]) {
      const building = world.course.buildings.find(item => item.id === id);
      const buffer = new GeoBuffer();
      const result = buildBuilding(buffer, building, { ground, lod });
      assert.deepEqual(result.warnings, [], `building ${id} at ${lod}`);
      // From afar the yard building is the plain flat-roofed box of photo 0148: four walls and a roof are ten triangles.
      assert.ok(result.triangles >= 10, `${id} at ${lod}: ${result.triangles}`);
      if (id !== 625987948) continue;
      assert.ok(result.bounds[0] > 58.8 && result.bounds[0] < 59.05);
      assert.ok(buffer.mat.includes(MAT.GLASS) && buffer.mat.includes(MAT.BRICK));
      assert.ok(!buffer.mat.includes(MAT.GARAGE));
      if (lod === 'near') assert.deepEqual(result.signs.map(sign => sign.text), ['AT&T']);
    }
  }
});
