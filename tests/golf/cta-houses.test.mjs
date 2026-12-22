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

function shingleHeightAt(buf, x, z) {
  let height = -Infinity;
  for (let i = 0; i < buf.idx.length; i += 3) {
    const [first, second, third] = buf.idx.slice(i, i + 3);
    if (buf.mat[first] !== MAT.SHINGLE) continue;
    const [a, b, c] = [first, second, third].map(index => buf.pos.slice(3 * index, 3 * index + 3));
    const cross = (px, pz, qx, qz) => px * qz - pz * qx;
    const det = cross(b[0] - a[0], b[2] - a[2], c[0] - a[0], c[2] - a[2]);
    if (Math.abs(det) < 1e-6) continue;
    const u = cross(x - a[0], z - a[2], c[0] - a[0], c[2] - a[2]) / det;
    const v = cross(b[0] - a[0], b[2] - a[2], x - a[0], z - a[2]) / det;
    if (u >= 0 && v >= 0 && u + v <= 1) height = Math.max(height, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v);
  }
  return height;
}

test('LiDAR headings keep a hip roof aligned with its mapped long wall at each detail level', () => {
  const b = building(19.1, 9.8, { porch: 'none', chimney: 'none', roofMaterial: 'shingle', details: [] });
  b.poly = [[19.05, 0], [0, 0.14], [0.07, 9.97], [12.93, 9.89], [12.91, 6.80], [19.10, 6.76]];
  b.front = 4.702;
  b.fit = { roofOutline: b.poly };
  b.roofParts = [{ c: [9.55, 4.96], w: 19.1, d: 9.8, angle: 1.563, ridgeDir: 1.563,
    type: 'hip', eave: 6.9, ridge: 10.9, datum: 200, n: 314 }];
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    const result = buildBuilding(buf, b, { ground: flatGround, lod });
    assert.deepEqual(result.warnings, []);
    assert.ok(shingleHeightAt(buf, 17, 3) > 207, 'the measured roof reaches the east wall');
  }
});

test('an omitted roof wing follows the mapped walls and leaves the courtyard open', () => {
  const b = building(18, 12, { wall: 'siding', porch: 'none', chimney: 'none', roofMaterial: 'shingle', details: [] });
  b.poly = [[0, 0], [18, 0], [18, 8], [9, 8], [9, 12], [0, 12]];
  b.courtyards = [[[3, 9.3], [3, 10.1], [5, 10.1], [5, 9.3], [3, 9.3]]];
  b.roofParts = [{ c: [9, 4], w: 18, d: 8, angle: Math.PI / 2, ridgeDir: Math.PI / 2,
    type: 'gable', eave: 3, ridge: 5.3, datum: 200, n: 120 }];
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    const result = buildBuilding(buf, b, { ground: flatGround, lod });
    near(shingleHeightAt(buf, 8, 4.1), 205.2425);
    assert.ok(shingleHeightAt(buf, 2, 11) > 202.5, 'the enclosed wing has a roof');
    assert.equal(shingleHeightAt(buf, 4, 9.7), -Infinity);
    assert.equal(shingleHeightAt(buf, 12, 11), -Infinity);
    assert.ok(verticesFor(buf, MAT.SIDING).some(([x, y, z]) => Math.abs(x) < 0.01 && y > 202.5 && Math.abs(z - 12) < 0.01));
    if (lod === 'far') assert.ok(result.triangles <= 60);
  }
});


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
  const trim = verticesFor(buf, MAT.PLAIN).filter(([, , z]) => Math.abs(z - 7.052) < 1e-6);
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

test('measured hip ridge ends appear at the surveyed positions in both LODs', () => {
  const b = building(22, 10, { porch: 'none', details: [] });
  const part = { c: [11, 5], w: 22, d: 10, angle: Math.PI / 2, type: 'hip',
    ridgeDir: Math.PI / 2, eave: 3, ridge: 5.5, datum: 201 };
  for (const [ridgeEnds, expected] of [
    [[[16, 5], [3, 5]], [3, 16]],
    [[[21.9, 5], [3, 5]], [5, 17]],
    [undefined, [5, 17]],
  ]) {
    b.roofParts = [{ ...part, ridgeEnds }];
    for (const lod of ['near', 'far']) {
      const buf = new GeoBuffer();
      const result = buildBuilding(buf, b, { ground: flatGround, lod });
      assert.deepEqual(result.warnings, []);
      const peaks = verticesFor(buf, MAT.SHINGLE).filter(([, y]) => Math.abs(y - 206.5) < 1e-6);
      assert.ok(peaks.length >= 2);
      peaks.forEach(([, , z]) => near(z, 5));
      const xs = peaks.map(([x]) => x);
      near(Math.min(...xs), expected[0]);
      near(Math.max(...xs), expected[1]);
    }
  }
});

test('surveyed roofs retain unequal eaves and an offset hip ridge in both LODs', () => {
  for (const type of ['hip', 'shed']) {
    const b = building(22, 10, { porch: 'none', details: [], wall: 'siding' });
    b.roofParts = [{ c: [11, 5], w: 22, d: 10, angle: Math.PI / 2, type, ridgeDir: Math.PI / 2,
      eave: 2.5, ridge: type === 'hip' ? 5.4 : 4, datum: 200, eaves: [4, 2.5], continuous: true,
      ...(type === 'hip' ? { ridgeAt: [11, 3] } : {}) }];
    for (const lod of ['near', 'far']) {
      const buf = new GeoBuffer();
      const result = buildBuilding(buf, b, { ground: flatGround, lod });
      const roof = verticesFor(buf, MAT.SHINGLE);
      assert.deepEqual(result.warnings, []);
      const low = Math.max(...roof.map(([, , z]) => z));
      const high = Math.min(...roof.map(([, , z]) => z));
      assert.ok(roof.find(([, , z]) => z === high)[1] - roof.find(([, , z]) => z === low)[1] > 1.3);
      if (lod === 'far') {
        const walls = verticesFor(buf, MAT.SIDING);
        assert.equal(walls.length, 16);
        near(Math.max(...walls.filter(([, , z]) => Math.abs(z) < 1e-6).map(([, y]) => y)), 204);
        near(Math.max(...walls.filter(([, , z]) => Math.abs(z - 10) < 1e-6).map(([, y]) => y)), 202.5);
      }
      if (type === 'hip') {
        const ridge = roof.filter(([, y]) => Math.abs(y - 205.4) < 1e-6);
        assert.ok(ridge.length >= 2);
        ridge.forEach(([, , z]) => near(z, 3));
      }
    }
  }
});

test('a measured chimney reaches its surveyed cap from the roof in both LODs', () => {
  const b = building(16, 12, { roof: 'hip', porch: 'none', chimney: 'none' });
  b.fit = { features: [{ kind: 'chimney', pos: [12, 4], w: 0.75, d: 1.2,
    material: 'brick', capColour: '#d3cfc1', datum: 200, height: 6.4 }] };
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    const result = buildBuilding(buf, b, { ground: flatGround, lod });
    const material = lod === 'near' ? MAT.CONCRETE : MAT.BRICK;
    const cap = verticesFor(buf, material).filter(([, y]) => Math.abs(y - 206.4) < 1e-6);
    assert.deepEqual(result.warnings, []);
    assert.ok(cap.length >= 4);
    near((Math.max(...cap.map(([x]) => x)) + Math.min(...cap.map(([x]) => x))) / 2, 12);
    near((Math.max(...cap.map(([, , z]) => z)) + Math.min(...cap.map(([, , z]) => z))) / 2, 4);
  }
});

test('a measured exterior chimney reaches its footing across the eave at both detail levels', () => {
  const b = building(16, 12, { roof: 'hip', porch: 'none', chimney: 'none', wall: 'siding' });
  b.roofParts = [{ c: [8, 6], w: 16, d: 12, angle: 0, type: 'hip', ridgeDir: 0,
    eave: 3.1, ridge: 4.8, datum: 200 }];
  const shaft = { kind: 'chimney', pos: [10, 12.4], w: 0.88, d: 1.2,
    base: 200.08, datum: 200, height: 6.2, material: 'brick' };
  b.fit = { features: [shaft] };
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    assert.deepEqual(buildBuilding(buf, b, { ground: flatGround, lod }).warnings, []);
    const chimney = verticesFor(buf, MAT.BRICK);
    near(Math.min(...chimney.map(([, y]) => y)), shaft.base);
    near(Math.max(...chimney.map(([, y]) => y)), shaft.datum + shaft.height);
    const detached = { ...b, fit: { features: [{ ...shaft, pos: [10, 15] }] } };
    assert.equal(buildBuilding(new GeoBuffer(), detached, { ground: flatGround, lod }).warnings.length, 1);
  }
});

test('measured gambrel retains its ridge height and shoulder in both LODs', () => {
  const b = building(10, 20, { porch: 'none' });
  b.fit = { parts: [{ c: [5, 10], w: 20, d: 10, angle: 0, eave: 3.1, ridge: 7,
    type: 'gambrel', ridgeDir: 0, datum: 202, gambrelBreak: [0.42, 0.71] }] };
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    buildBuilding(buf, b, { ground: flatGround, lod });
    const vertices = verticesFor(buf, MAT.SHINGLE);
    near(Math.max(...vertices.map(p => p[1])), 209);
    for (const x of [2.1, 7.9]) assert.ok(vertices.some(p => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - 207.869) < 1e-6));
  }
});

test('a photo-fitted upper window can sit on the wall behind a lower wing', () => {
  const b = building(12, 14, { porch: 'none', form: 'two-storey' });
  b.fit = { parts: [
    { c: [6, 5], w: 12, d: 10, angle: Math.PI / 2, eave: 5.5, ridge: 7.5, type: 'gable', ridgeDir: Math.PI / 2, ridgeAt: [6, 5] },
    { c: [6, 11.75], w: 12, d: 4.5, angle: Math.PI / 2, eave: 2.6, ridge: 4, type: 'gable', ridgeDir: Math.PI / 2, ridgeAt: [6, 11.75] },
  ], features: [{ kind: 'window', face: 'front', u: 0.5, w: 1.2, y: 3.6, h: 1.05, wallAt: [6, 10] }] };
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground: flatGround, lod: 'near' });
  assert.deepEqual(result.warnings, []);
  assert.ok(verticesFor(buf, MAT.GLASS).some(([x, y, z]) => x > 5 && x < 7 && y > 203.6 && Math.abs(z - 10) < 0.2));
});

test('a fitted picture window keeps its wide center pane and side sashes', () => {
  const b = building(18, 12, { porch: 'none' });
  b.fit = { features: [{ kind: 'window', face: 'front', u: 0.5, w: 2.6, y: 0.9, h: 1.1, style: 'picture-group' }] };
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground: flatGround, lod: 'near' });
  assert.deepEqual(result.warnings, []);
  const colours = buf.mat.flatMap((m, i) => m === MAT.GLASS && buf.pos[i * 3 + 2] > 12
    ? [buf.col.slice(i * 3, i * 3 + 2)] : []);
  assert.deepEqual(colours, Array.from({ length: 4 }, () => [1, 0]));
});

test('paired double-hung windows keep both fitted sash directions and their casing colour', () => {
  const b = building(18, 12, { porch: 'none' });
  b.fit = { features: [{ kind: 'window', face: 'front', u: 0.5, w: 2.4, y: 0.9, h: 1.35,
    layout: 'double-vertical', style: 'double-hung', frame: '#395573', projectingCasing: true }] };
  const buf = new GeoBuffer();
  assert.deepEqual(buildBuilding(buf, b, { ground: flatGround, lod: 'near' }).warnings, []);
  const glass = verticesFor(buf, MAT.GLASS).filter(([, , z]) => z > 12 && z < 12.03);
  assert.equal(glass.length, 4);
  const centreX = (Math.min(...glass.map(([x]) => x)) + Math.max(...glass.map(([x]) => x))) / 2;
  const centreY = (Math.min(...glass.map(([, y]) => y)) + Math.max(...glass.map(([, y]) => y))) / 2;
  const sash = [], casing = [];
  for (let i = 0; i < buf.mat.length; i++) {
    if (buf.mat[i] !== MAT.PLAIN) continue;
    const point = buf.pos.slice(i * 3, i * 3 + 3);
    const colour = buf.col.slice(i * 3, i * 3 + 3);
    if (Math.abs(point[2] - (glass[0][2] + 0.016)) < 1e-6) sash.push({ point, colour });
    if (Math.abs(point[2] - (glass[0][2] + 0.034)) < 1e-6) casing.push(colour);
  }
  assert.equal(sash.length, 8);
  assert.ok(sash.some(({ point: [x, y] }) => Math.abs(x - centreX) < 0.03 && Math.abs(y - centreY) > 0.5));
  assert.ok(sash.some(({ point: [x, y] }) => Math.abs(x - centreX) > 1.0 && Math.abs(y - centreY) < 0.03));
  assert.ok(sash.every(({ colour }) => casing.some(c => c.every((v, i) => v === colour[i]))));
});

test('fitted arched glass has one continuous opening below its projecting casing', () => {
  const b = building(18, 12, { porch: 'none' });
  b.fit = { features: [{ kind: 'window', face: 'front', u: 0.5, w: 1.0, y: 0.8, h: 1.1,
    style: 'arched', projectingCasing: true }] };
  const buf = new GeoBuffer();
  assert.deepEqual(buildBuilding(buf, b, { ground: flatGround, lod: 'near' }).warnings, []);
  const glazing = buf.mat.flatMap((material, i) => material === MAT.GLASS && buf.pos[i * 3 + 2] > 12
    ? [{ p: buf.pos.slice(i * 3, i * 3 + 3), uv: buf.uv.slice(i * 2, i * 2 + 2) }] : []);
  assert.ok(glazing.length > 7);
  assert.equal(new Set(glazing.map(({ p }) => p.join(','))).size, glazing.length);
  const head = glazing.reduce((a, b) => (a.p[1] > b.p[1] ? a : b));
  near(head.uv[0], 0.5);
  near(head.uv[1], 1);
  assert.ok(glazing.some(({ uv: [, v] }) => v > 0 && v < 1));
  assert.ok(verticesFor(buf, MAT.PLAIN).some(([, y, z]) => y > head.p[1] && z > head.p[2] + 0.03));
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
