import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Matrix4 } from 'three';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { Traffic, buildLanes } from '../../public/golf/js/traffic.js';
import { TrafficSignals, signalHeads, signalLensCenter } from '../../public/golf/js/traffic-signals.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const item = { type: 'signal', segment: 7, dir: -1, x: 20, z: 38, reach: 6, heading: Math.PI / 3 };
const plane = { heightAt: () => 4 };

test('the shared signal lens geometry faces arriving traffic and changes colour without rebuilding the fixture', () => {
  const heads = signalHeads(item, plane.heightAt);
  const housing = new GeoBuffer();
  buildStreetItems(housing, plane, [item]);
  for (const head of heads) {
    const p = signalLensCenter(head, 1);
    const tintVertices = [];
    for (let i = 0; i < housing.mat.length; i++) {
      const [x, y, z] = housing.pos.slice(i * 3, i * 3 + 3);
      const [nx, , nz] = housing.nrm.slice(i * 3, i * 3 + 3);
      if (Math.hypot(x - p[0], y - p[1], z - p[2]) < 0.111 && nx * head.fx + nz * head.fz > 0.99) tintVertices.push(i);
    }
    assert.equal(tintVertices.length, 6);
    assert.ok(tintVertices.every(i => Math.max(...housing.col.slice(i * 3, i * 3 + 3)) < 0.06));
  }

  const view = new TrafficSignals(plane, new Map([['tile', [item]]]));
  let phase = 'red';
  const traffic = { signalLampAt(segment, dir) {
    assert.equal(segment, 7);
    assert.equal(dir, -1);
    return phase;
  } };
  try {
    const matrix = new Matrix4();
    const mesh = view.group.children[0];
    assert.equal(mesh.count, 0);
    for (const [i, colour] of ['red', 'amber', 'green'].entries()) {
      phase = colour;
      view.update(traffic, 0, 0);
      assert.equal(mesh.count, 2);
      for (const [j, head] of heads.entries()) {
        mesh.getMatrixAt(j, matrix);
        const at = signalLensCenter(head, i, 0.004);
        assert.ok(at.every((value, k) => Math.abs(matrix.elements[12 + k] - value) < 0.00001));
        assert.ok(matrix.elements[8] * head.fx + matrix.elements[10] * head.fz > 0.9999);
      }
    }
    phase = null;
    view.update(traffic, 0, 0);
    assert.equal(mesh.count, 0);
    phase = 'green';
    view.update(traffic, 450, 450);
    assert.equal(mesh.count, 0);
  } finally {
    view.dispose();
  }
});

test('every mounted signal serves an incoming lane and follows its synchronized traffic clock', async () => {
  const root = new URL('../../public/golf/data2/', import.meta.url);
  const disk = async url => new Response(await readFile(new URL(url)));
  const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE);
  const { roads, junctions, signals, bounds } = world.course;
  const fixtures = planStreets(world, () => 'city').get('city').filter(item => item.type === 'signal');
  const controls = signals.map(junction => ({ x: junctions[junction][0], z: junctions[junction][1], junction }));
  const lanes = buildLanes(roads, junctions, bounds);
  const host = new Traffic(lanes, { signals: controls, maxCars: 0 });
  const client = new Traffic(lanes, { signals: controls, maxCars: 0 });
  assert.ok(fixtures.length > 15);
  for (const fixture of fixtures) {
    const [jx, jz] = junctions[fixture.junction];
    const heads = signalHeads(fixture, (x, z) => world.heightAt(x, z));
    const { rx, rz } = heads[0];
    const offset = ({ x, z }) => Math.abs((x - jx) * rx + (z - jz) * rz);
    assert.ok(heads.every(head => offset(head) < offset(fixture)), 'the fixed pole reaches toward the road centreline');
  }
  const observed = new Set();
  for (const time of [0.1, 6.4, 13.3, 20.5, 21.7, 22.4, 24, 33.5, 44.5, 60.9]) {
    host.applySnapshot([], time);
    client.applySnapshot(host.snapshot(), host.time);
    for (const { segment, dir, junction } of fixtures) {
      const approach = lanes.find(lane => lane.segment === segment && lane.dir === dir && lane.to === junction);
      assert.ok(approach, 'mount belongs to an actual incoming lane');
      const phase = host.signalLampAt(segment, dir);
      assert.equal(client.signalLampAt(segment, dir), phase, 'the same traffic snapshot yields the same visible phase');
      assert.equal(host.signalAt(approach.id), phase === 'green' ? 'green' : 'red');
      observed.add(phase);
    }
  }
  assert.deepEqual([...observed].sort(), ['amber', 'green', 'red']);
});
