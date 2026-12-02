import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);
const flatGround = () => 200;

function building(width, depth, style) {
  return {
    id: -1,
    kind: 'house',
    poly: [[0, 0], [width, 0], [width, depth], [0, depth]],
    front: Math.PI,
    height: 3,
    ridge: 6,
    roof: 'gable',
    style: { form: 'ranch', roof: 'gable', garage: { type: 'none' }, shrubs: 'none', ...style },
  };
}

function verticesFor(buf, material) {
  return buf.mat.flatMap((m, i) => m === material ? [buf.pos.slice(i * 3, i * 3 + 3)] : []);
}

test('one wide garage door fills its configured opening on either elevation', () => {
  for (const [faces, dimension] of [['street', 0], ['side', 2]]) {
    const b = building(18, 12, { garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces } });
    const buf = new GeoBuffer();
    buildBuilding(buf, b, { ground: flatGround });
    const vertices = verticesFor(buf, MAT.GARAGE);
    assert.equal(vertices.length, 4);
    const axisValues = vertices.map(p => p[dimension]);
    near(Math.max(...axisValues) - Math.min(...axisValues), 4.9);
  }
});

test('a short side wall retains a garage door with space around its trim', () => {
  const b = building(18, 4.5, { garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'side' } });
  const buf = new GeoBuffer();
  buildBuilding(buf, b, { ground: flatGround });
  const vertices = verticesFor(buf, MAT.GARAGE);
  assert.equal(vertices.length, 4);
  const zs = vertices.map(p => p[2]);
  near(Math.max(...zs) - Math.min(...zs), 3.9);
  near(Math.min(...zs), 0.3);
  near(Math.max(...zs), 4.2);
});

test('automatic garage doors and trim fit under a measured low eave', () => {
  const b = building(6, 7, { porch: 'none', details: [] });
  b.kind = 'garage';
  const part = { c: [3, 3.5], w: 7, d: 6, angle: 0, eave: 2.05, ridge: 2.6,
    type: 'gable', ridgeDir: 0, ridgeAt: [3, 3.5], datum: 200 };
  b.fit = { floor: 200.03, parts: [part] };
  const buf = new GeoBuffer();
  const built = buildBuilding(buf, b, { ground: flatGround });
  const doors = verticesFor(buf, MAT.GARAGE);
  const trim = verticesFor(buf, MAT.PLAIN).filter(([, , z]) => Math.abs(z - 7.02) < 1e-6);
  const wallTop = built.floor + built.eave;
  assert.ok(doors.length >= 4 && trim.length >= 4);
  assert.ok(Math.max(...doors.map(([, y]) => y)) <= wallTop - 0.15 + 1e-6);
  assert.ok(Math.max(...trim.map(([, y]) => y)) <= wallTop - 0.03 + 1e-6);
});

test('measured gable ridge keeps its world position and datum in both LODs', () => {
  const b = building(10, 20);
  const part = { c: [5, 10], w: 20, d: 10, angle: 0, eave: 3, ridge: 6, type: 'gable', ridgeDir: 0, datum: 201 };
  for (const ridgeAt of [[8, 10], undefined, [10, 10]]) {
    b.roofParts = [{ ...part, ridgeAt }];
    for (const lod of ['near', 'far']) {
      const buf = new GeoBuffer();
      buildBuilding(buf, b, { ground: flatGround, lod });
      const vertices = verticesFor(buf, MAT.SHINGLE);
      near(Math.max(...vertices.map(p => p[1])), 207);
      const ridge = vertices.filter(p => Math.abs(p[1] - 207) < 1e-6);
      assert.ok(ridge.length >= 2);
      for (const [x] of ridge) near(x, ridgeAt?.[0] === 8 ? 8 : 5);
    }
  }
});

test('a surveyed canopy keeps its lighter roof colour in both meshes', () => {
  const b = building(16, 12, { roofColour: '#505050', porch: 'none', details: [] });
  b.roofParts = [
    { c: [5, 6], w: 12, d: 10, angle: 0, eave: 3, ridge: 5, type: 'gable', ridgeDir: 0 },
    { c: [13, 6], w: 12, d: 6, angle: 0, eave: 3, ridge: 3, type: 'flat', roofColour: '#deded5' },
  ];

  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    buildBuilding(buf, b, { ground: flatGround, lod });
    const canopy = [];
    const main = [];
    buf.mat.forEach((m, i) => {
      if (m !== MAT.SHINGLE) return;
      if (buf.pos[3 * i] > 11) canopy.push(buf.col[3 * i]);
      if (buf.pos[3 * i] < 9) main.push(buf.col[3 * i]);
    });
    assert.ok(canopy.length && main.length);
    assert.ok(Math.min(...canopy) > Math.max(...main) + 0.3, lod);
  }
});

test('generated ground-floor windows stay below a measured low eave', () => {
  const b = building(18, 12, { windows: 'small', porch: 'none', details: [], frontWindows: 4 });
  b.roofParts = [{ c: [9, 6], w: 18, d: 12, angle: Math.PI / 2, eave: 2, ridge: 5, type: 'hip', ridgeDir: Math.PI / 2 }];
  const buf = new GeoBuffer();
  const built = buildBuilding(buf, b, { ground: flatGround });
  const windows = verticesFor(buf, MAT.GLASS);
  assert.ok(windows.length >= 4);
  const wallTop = built.floor + built.eave;
  const topWindow = Math.max(...windows.map(p => p[1]));
  assert.ok(topWindow <= wallTop - 0.13, `glass tops at ${topWindow}, eave ${wallTop}`);
});

test('the footprint partition leaves a measured roof spanning two rectangles intact', () => {
  const b = building(12, 20, { porch: 'none', details: [], dormers: { count: 0 } });
  b.poly = [[0, 0], [10, 0], [10, 5], [12, 5], [12, 15], [10, 15], [10, 20], [0, 20]];
  b.roofParts = [{ c: [6, 10], w: 10, d: 12, angle: 0, eave: 3, ridge: 6, type: 'gable', ridgeDir: 0, ridgeAt: [9.4, 10] }];
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    buildBuilding(buf, b, { ground: flatGround, lod });
    const roof = verticesFor(buf, MAT.SHINGLE);
    const eave = lod === 'near' ? 0.5 : 0.3;
    assert.equal(roof.length, 8);
    near(Math.max(...roof.map(([x]) => x)), 12 + eave);
    assert.ok(roof.every(([, y]) => y > 202));
  }
});

test('a measured ridge survives narrow wall strips omitted by the footprint partition', () => {
  const b = building(8.64, 13.45, { porch: 'none', details: [] });
  b.front = 3 * Math.PI / 2;
  b.poly = [[2.43, 0], [8.64, 0], [8.64, 13.45], [0, 13.45], [0, 8.27], [1.27, 8.27], [1.27, 3.3], [2.43, 3.3]];
  b.roofParts = [{ c: [4.955, 8.375], w: 10.15, d: 7.37, angle: 0, eave: 3, ridge: 6,
    type: 'gable', ridgeDir: 0, ridgeAt: [5.342, 8.375], datum: 201 }];

  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    buildBuilding(buf, b, { ground: flatGround, lod });
    const ridge = verticesFor(buf, MAT.SHINGLE).filter(([, y]) => Math.abs(y - 207) < 1e-6);
    assert.ok(ridge.length >= 2);
    for (const [x] of ridge) near(x, 5.342);
  }
});

test('a covered porch moves the front wall under a measured roof without changing the roof', () => {
  const b = building(8, 14, { wall: 'siding', roof: 'hip', porch: 'stoop', columns: 4, details: [] });
  b.roof = 'hip';
  b.roofParts = [{ c: [4, 7], w: 14, d: 8, angle: 0, eave: 3.5, ridge: 5.8,
    type: 'hip', ridgeDir: 0, datum: 200 }];
  const original = new GeoBuffer();
  const revised = new GeoBuffer();
  buildBuilding(original, b, { ground: flatGround });
  const covered = { ...b, style: { ...b.style, porch: 'full' },
    fit: { features: [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.1 }] } };
  const result = buildBuilding(revised, covered, { ground: flatGround });

  assert.deepEqual(result.warnings, []);
  assert.deepEqual(verticesFor(revised, MAT.SHINGLE), verticesFor(original, MAT.SHINGLE));
  const furthest = buf => Math.max(...verticesFor(buf, MAT.DOOR).map(([, , z]) => z));
  near(furthest(original) - furthest(revised), 2.1);
  const recessedWall = verticesFor(revised, MAT.SIDING).filter(([, , z]) => Math.abs(z - 11.9) < 1e-6);
  assert.ok(recessedWall.length >= 4);
  assert.ok(Math.max(...recessedWall.map(([, y]) => y)) < 203.65);
});

test('a fitted landing spans the join between two roof parts on a straight wall', () => {
  const b = building(18, 9, { porch: 'none', details: [] });
  b.roofParts = [4.5, 13.5].map((x, i) => ({
    c: [x, 4.5], w: 9, d: 9, angle: 0, eave: 2.8 + i * 0.5, ridge: 5.1,
    type: 'hip', ridgeDir: 0, datum: 200,
  }));
  b.fit = { features: [{ kind: 'porch', face: 'front', u0: 0.3, u1: 0.72, depth: 1.65, roof: 'none' }] };

  const buf = new GeoBuffer();
  const built = buildBuilding(buf, b, { ground: flatGround });
  assert.deepEqual(built.warnings, []);
  const front = verticesFor(buf, MAT.CONCRETE).filter(([, , z]) => Math.abs(z - 10.65) < 1e-6);
  assert.ok(front.length > 0);
  near(Math.min(...front.map(([x]) => x)), 5.4);
  near(Math.max(...front.map(([x]) => x)), 12.96);
});

test('the glass entrance at a low medical wing fits below its measured eave', () => {
  const b = building(18, 12, { porch: 'none', doorPos: 'centre', details: [] });
  b.kind = 'hospital';
  b.roofParts = [{ c: [9, 6], w: 18, d: 12, angle: Math.PI / 2, eave: 2.2, ridge: 3.4, type: 'gable', ridgeDir: Math.PI / 2, datum: 200 }];
  const buf = new GeoBuffer();
  const built = buildBuilding(buf, b, { ground: flatGround });
  const entrance = verticesFor(buf, MAT.GLASS).filter(([x, , z]) => Math.abs(x - 9) <= 1 && z > 12);
  assert.equal(entrance.length, 4);
  assert.ok(Math.max(...entrance.map(([, y]) => y)) <= built.floor + built.eave - 0.13);
});

test('the distant mesh retains the outermost surveyed roof section', () => {
  const b = building(30, 12);
  b.roofParts = [[4, 8], [12, 8], [19.5, 7], [25.5, 5], [29, 2]].map(([x, width]) => ({
    c: [x, 6], w: width, d: 10, angle: Math.PI / 2,
    eave: 3, ridge: 5, type: 'gable', ridgeDir: Math.PI / 2,
  }));

  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground: flatGround, lod: 'far' });
  const roof = verticesFor(buf, MAT.SHINGLE);
  near(Math.max(...roof.map(([x]) => x)), 30.3);
  assert.ok(result.triangles <= 60);
});

test('cell batches preserve eave shading along the sides of a surveyed gable', () => {
  const b = building(10, 20, { wall: 'brick', porch: 'none', details: [] });
  b.roofParts = [{ c: [5, 10], w: 20, d: 10, angle: 0, eave: 3, ridge: 6, type: 'gable', ridgeDir: 0, datum: 200 }];
  const house = new GeoBuffer();
  house.cellId = 15;
  buildBuilding(house, b, { ground: flatGround });
  const face = new GeoBuffer();
  face.face([[0, 0, 0], [1, 0, 0], [0, 1, 0]], [1, 1, 1], MAT.PLAIN);
  const mesh = GeoBuffer.merge([face, house]).toGeometry();
  const p = mesh.getAttribute('position'), n = mesh.getAttribute('normal');
  const eave = mesh.getAttribute('aEave'), mat = mesh.getAttribute('aMat'), cell = mesh.getAttribute('aCell');
  for (const a of [eave, mat, cell]) {
    assert.equal(a.count, p.count);
    assert.equal(a.array.BYTES_PER_ELEMENT, 1);
    assert.equal(a.normalized, false);
  }
  assert.deepEqual([...cell.array.slice(0, 4)], [0, 0, 0, 15]);
  assert.equal(eave.getX(0), 255);
  let shaded = 0, gable = 0;
  for (let i = 3; i < p.count; i++) {
    if (mat.getX(i) !== MAT.BRICK) continue;
    if (Math.abs(n.getX(i)) > 0.95 && Math.abs(p.getY(i) - 203) < 0.01) {
      assert.equal(eave.getX(i), 0);
      shaded++;
    }
    if (Math.abs(n.getZ(i)) > 0.95 && p.getY(i) >= 203) {
      assert.equal(eave.getX(i), 255);
      gable++;
    }
  }
  assert.ok(shaded >= 4 && gable >= 6);
});
