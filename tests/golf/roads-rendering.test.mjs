import assert from 'node:assert/strict';
import test from 'node:test';
import { Frustum, Matrix4, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { GeoBuffer, buildSigns } from '../../public/golf/js/houses.js';
import { buildRoads } from '../../public/golf/js/roads.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';

test('road cells cull distant triangles and preserve position and paint at every seam', () => {
  const world = {
    heightAt: (x, z) => 10 + x * 0.01 + z * 0.06,
    course: {
      bounds: { minX: -768, maxX: 768, minZ: -256, maxZ: 256 },
      junctions: [],
      roads: [{ kind: 'primary', width: 12, pts: [[-600, 0], [600, 0]], a: -1, b: -1 }],
    },
  };
  const { group, material, dispose } = buildRoads(world, {});
  try {
    assert.equal(group.children.length, 3);
    assert.equal(group.children.reduce((n, m) => n + m.geometry.drawRange.count / 3, 0), 3200);
    assert.ok(group.children.every(m => m.material === material && m.geometry.index.array instanceof Uint16Array));
    const visible = new PerspectiveCamera(62, 1, 0.1, 190);
    visible.position.set(0, 24, 40);
    visible.lookAt(0, 0, 0);
    visible.updateMatrixWorld(true);
    const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(visible.projectionMatrix, visible.matrixWorldInverse));
    assert.equal(group.children.filter(m => frustum.intersectsObject(m)).length, 1);
    for (let cell = 1; cell < group.children.length; cell++) {
      const [west, east] = group.children.slice(cell - 1, cell + 1).map(({ geometry: g }) => g.attributes);
      const joined = [];
      for (let j = 0; j < west.position.count; j++) {
        const x = west.position.getX(j);
        const z = west.position.getZ(j);
        for (let k = 0; k < east.position.count; k++) {
          if (east.position.getX(k) !== x || east.position.getZ(k) !== z) continue;
          joined.push([x, z]);
          for (const name of Object.keys(west)) {
            const src = west[name], dst = east[name];
            assert.deepEqual(src.array.slice(j * src.itemSize, (j + 1) * src.itemSize),
              dst.array.slice(k * dst.itemSize, (k + 1) * dst.itemSize));
          }
        }
      }
      assert.equal(joined.length, 5, 'one exact road cross-section shared by both cells');
      const seam = joined[0][0];
      for (const offset of [-0.22, 0.22]) {
        const x = seam + offset;
        const z = 1.72;
      const hit = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0)).intersectObjects(group.children);
      assert.equal(hit.length, 1, 'road and paint geometry have no crack or overlapping strip across the seam');
      assert.ok(Math.abs(hit[0].point.y - world.heightAt(x, z) - 0.07) < 1e-5);
      }
    }
  } finally {
    dispose();
  }
});

test('overlapping junctions share a finish and leave local wear outside the infill', () => {
  const streets = [
    { pts: [[-30, 0], [0, 0]], a: -1, b: 0 },
    { pts: [[0, 0], [30, 0]], a: 0, b: -1 },
    { pts: [[0, -24], [0, 0]], a: 1, b: 0 },
  ];
  const world = {
    heightAt: (x, z) => 5 + 0.025 * x + 0.01 * z,
    course: {
      bounds: { minX: -60, maxX: 60, minZ: -60, maxZ: 60 },
      junctions: [[0, 0], [0, -24]],
      roads: streets.map((s, i) => ({ ...s, kind: 'residential', width: 7, surface: i === 2 ? 'concrete' : 'asphalt' })),
    },
  };
  const { group, material, dispose } = buildRoads(world, {});
  try {
    assert.equal(group.children.length, 1);
    const { geometry } = group.children[0];
    assert.equal(geometry.drawRange.count / 3, 28 * 8 + 2 * 14, 'same three ribbons and two fans');
    const { position, aRoad, aStyle, aJoinSurface } = geometry.attributes;
    const wear = new Set();
    let atT = 0, endCap = 0;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      if (aStyle.getX(i) === 3 && aRoad.getX(i) === 0 && z === 0 && x <= 0) {
        // Each approach gets its own wear pattern without moving concrete pour lines.
        if (x === -30 || (x === 0 && aRoad.getZ(i) < 0)) {
          wear.add(aRoad.getY(i));
          assert.equal(aRoad.getY(i) % 4.5, 0);
        }
      }
      if (Math.hypot(x, z) <= 3.501) {
        const start = aRoad.getZ(i) <= aRoad.getW(i);
        assert.equal(start ? aJoinSurface.getX(i) : aJoinSurface.getY(i), 0);
        assert.ok(Math.min(aRoad.getZ(i), aRoad.getW(i)) <= 0);
        atT++;
      }
      if (Math.hypot(x, z + 24) <= 3.501) {
        assert.equal(aJoinSurface.getX(i), 1);
        assert.ok(aRoad.getZ(i) <= 0);
        endCap++;
      }
    }
    assert.equal(wear.size, 2);
    assert.ok(atT > 30 && endCap > 20);
    assert.match(material.fragmentShader, /matCorridor = roadAxis \* laneFade/);
    assert.match(material.fragmentShader, /wheelPath = mix\([^;]+laneFade\)/);
  } finally {
    dispose();
  }
});

test('a far road chunk draws a fraction of its triangles over the same ground', () => {
  const hills = (x, z) => 3 * Math.sin(x / 90) + 0.02 * z;
  const world = {
    heightAt: hills,
    course: {
      bounds: { minX: -256, maxX: 256, minZ: -256, maxZ: 256 },
      junctions: [[0, 0]],
      roads: [{ kind: 'residential', width: 8, pts: [[-240, -40], [-90, -40], [0, 0]], a: -1, b: 0 },
        { kind: 'residential', width: 8, pts: [[0, 0], [240, 10]], a: 0, b: -1 }],
    },
  };
  const { group, dispose } = buildRoads(world, {});
  try {
    const camera = new PerspectiveCamera(62, 1, 0.1, 5000), renderer = { info: { render: { frame: 0 } } };
    for (const mesh of group.children) {
      const { geometry } = mesh, near = geometry.drawRange.count;
      const drawnFrom = (x) => { camera.position.set(x, 20, 0); camera.updateMatrixWorld(true); mesh.onBeforeRender(renderer, group, camera); return { ...geometry.drawRange }; };
      assert.deepEqual(drawnFrom(0), { start: 0, count: near });
      const far = drawnFrom(2000);
      assert.deepEqual(far, { start: near, count: geometry.index.count - near });
      assert.ok(far.count < near / 5, `${far.count / 3} of ${near / 3} triangles`);
      const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
      const under = (x, z) => { ray.ray.origin.set(x, 50, z); return ray.intersectObject(mesh)[0]?.point.y; };
      let compared = 0;
      for (let x = -230; x <= 230; x += 3.7) for (const across of [-3.6, 0.3, 3.6]) {
        const z = (x < -90 ? -40 : x < 0 ? -40 * -x / 90 : x / 24) + across;
        geometry.setDrawRange(0, near); const close = under(x, z);
        geometry.setDrawRange(far.start, far.count); const away = under(x, z);
        if (close === undefined) continue;
        assert.ok(away !== undefined, `still paved at ${x}, ${z}`);
        assert.ok(Math.abs(away - close) < 0.09, `${away - close} m at ${x}, ${z}`);
        compared++;
      }
      assert.ok(compared > 300);
      assert.deepEqual(drawnFrom(0), { start: 0, count: near }, 'near again');
    }
  } finally {
    dispose();
  }
});

test('roads.update hides chunks beyond farRange and shows nearby chunks', () => {
  const world = {
    heightAt: () => 0,
    course: {
      bounds: { minX: -1536, maxX: 1536, minZ: -256, maxZ: 256 },
      junctions: [],
      roads: [{ kind: 'primary', width: 12, pts: [[-1400, 0], [1400, 0]], a: -1, b: -1 }],
    },
  };
  const { group, update, dispose } = buildRoads(world, {});
  try {
    assert.ok(group.children.length >= 4);
    assert.ok(group.children.every(m => m.castShadow === false));
    update(-1400, 0, 500);
    assert.ok(group.children.some(m => m.visible), 'nearby chunks remain visible');
    assert.ok(group.children.some(m => !m.visible), 'distant chunks are culled');
  } finally {
    dispose();
  }
});

test('a place marker has one readable outward face on each side', () => {
  const ctx = {
    fillRect() {}, save() {}, beginPath() {}, rect() {}, clip() {}, fillText() {}, restore() {},
    measureText: text => ({ width: text.length * 10 }),
  };
  for (const heading of [0, 0.82, 1.57, -2.7]) {
    const signs = buildStreetItems(new GeoBuffer(), { heightAt: () => 15 }, [
      { type: 'place', name: 'Green Hills Golf Course', x: 99, z: 200, heading },
    ]);
    assert.equal(signs.length, 2);
    const sign = buildSigns(signs, (width, height) => ({width, height, getContext: () => ctx}));
    try {
      for (const side of [-1, 1]) {
        const out = new Vector3(Math.sin(heading) * side, 0, -Math.cos(heading) * side);
        const center = new Vector3(99, 15.94, 200).addScaledVector(out.clone().cross(new Vector3(0, 1, 0)), 0.19);
        const ray = new Raycaster(center.clone().addScaledVector(out, 4), out.clone().negate());
        const faces = ray.intersectObject(sign);
        assert.equal(faces.length, 1, 'the rear face cannot draw over the front face');
        assert.ok(faces[0].face.normal.dot(out) > 0.999);
        assert.ok(faces[0].point.clone().sub(center).dot(out) > 0.13);
      }
    } finally {
      sign.geometry.dispose();
      sign.material.map.dispose();
      sign.material.dispose();
    }
  }
});

test('a highway ramp keeps its lines and its paving off the through lanes it leaves', () => {
  for (const reversed of [false, true]) {
    const world = { course: { buildings: [] }, heightAt: () => 220 }, ramp = [[0, 0], [60, 3], [120, 9], [200, 40]], turn = pts => (reversed ? pts.slice().reverse() : pts);
    world.course.bounds = { minX: -200, maxX: 260, minZ: -40, maxZ: 80 };
    world.course.junctions = [[-150, 0], [0, 0], [250, 0], [200, 40]];
    const trunk = { id: 1, kind: 'trunk', width: 10.8, oneway: true, name: 'Expressway' };
    world.course.roads = [
      { ...trunk, a: 0, b: 1, pts: [[-150, 0], [0, 0]] }, { ...trunk, id: 2, a: 1, b: 2, pts: [[0, 0], [250, 0]] },
      { id: 3, kind: 'trunk_link', width: 5.4, oneway: true, a: reversed ? 3 : 1, b: reversed ? 1 : 3, pts: turn(ramp) },
    ];
    const { group } = buildRoads(world, {});
    let ramps = 0, painted = 0;
    for (const { geometry } of group.children) {
      const { position: p, aRoad: r, aStyle: s } = geometry.attributes;
      for (let i = 0; i < p.count; i++) {
        const style = Math.round(s.getX(i)), clear = Math.min(r.getZ(i), r.getW(i));
        if (Math.abs(p.getX(i)) < 30) assert.notEqual(style, 4, 'no unmarked disc over the lane lines');
        if (style === 5) assert.ok(clear > 2.5, `the through lines run on past the ramp (${p.getX(i)})`);
        if (style !== 6 || p.getX(i) > 199) continue;
        ramps++;
        assert.ok(p.getZ(i) > 0.07, `the lane line at the middle stays uncovered (${p.getX(i)}, ${p.getZ(i)})`);
        // Its two lines run between the outer pairs of columns, 1.82 m from its middle.
        const x = r.getX(i);
        if (clear <= 0 || Math.abs(x) < 1.3) continue;
        painted++;
        // The line lies 0.47 m outward of this column, so the column may be that much nearer to the lane's own edge line at 3.62 m.
        if (Math.abs(x) < 1.4) assert.ok(p.getZ(i) > 3.1, `a ramp line inside the lane (${p.getX(i)}, ${p.getZ(i)})`);
      }
    }
    assert.ok(ramps > 60 && painted > 40, `${ramps} ${painted}`);
  }
});
