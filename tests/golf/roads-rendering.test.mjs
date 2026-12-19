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
    assert.equal(group.children.reduce((n, m) => n + m.geometry.index.count / 3, 0), 3200);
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
    assert.equal(geometry.index.count / 3, 28 * 8 + 2 * 14, 'same three ribbons and two fans');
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
