import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';

const { MAT, GeoBuffer, buildBuilding, buildingMaterial } = await import('../../public/golf/js/houses.js');
const { MAT_FACADE_GLSL } = await import('../../public/golf/js/mat-facade.js');

function build(form, ground, lod = 'near', features = []) {
  const b = {
    id: 71, kind: 'house', poly: [[0, 0], [12, 0], [12, 8], [0, 8]], front: Math.PI,
    height: 3.6, ridge: 4.8, roof: 'gable',
    style: { form, roof: 'gable', wall: 'siding', roofMaterial: 'shingle', porch: 'none',
      garage: { type: 'none' }, shrubs: 'none', chimney: 'none', details: [] },
    fit: { foundation: { material: 'metal' }, openings: 'full', features },
  };
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { lod, ground });
  assert.deepEqual(result.warnings, []);
  const ys = material => buf.mat.flatMap((m, i) => m === material ? [buf.pos[3*i + 1]] : []);
  return { ...result, buf, ys };
}

test('metal skirting, ranch foundation and lower storey share a seam with no coplanar wall band', () => {
  for (const form of ['mobile', 'ranch', 'raised-ranch']) {
    for (const grade of [0, .05]) {
      const { buf, floor, ys } = build(form, x => 200 + x * grade);
      const seam = floor - (form === 'raised-ranch' ? 1.1 : 0);
      assert.equal(Math.max(...ys(MAT.METAL)), seam, form);
      assert.equal(Math.min(...ys(MAT.SIDING)), seam, form);
      for (const mat of [MAT.METAL, MAT.SIDING]) {
        const corners = new Set();
        for (const [i, m] of buf.mat.entries()) {
          if (m !== mat || buf.pos[3*i+1] !== seam) continue;
          corners.add([Math.round(buf.pos[3*i]), Math.round(buf.pos[3*i+2])].join());
          if (mat === MAT.METAL && form === 'mobile') {
            // Rust and ground splash use height above the median lot grade.
            assert.ok(Math.abs(buf.uv[2*i + 1] - (floor - 200 - 6 * grade)) < 1e-6);
          }
        }
        assert.equal(corners.size, 4);
      }
      const far = build(form, x => 200 + x * grade, 'far');
      assert.equal(far.floor, floor);
      assert.ok(!far.buf.mat.includes(MAT.METAL));
      assert.ok(far.triangles <= 40);
    }
  }
});

test('a recessed garage keeps its low sill between the two taller foundation panels', () => {
  const door = { kind: 'garage-door', face: 'front', u: .5, w: 3, h: 2.10, wallAt: [6, 8], openDepth: 3.5 };
  const { buf, floor } = build('raised-ranch', () => 200, 'near', [door]);
  for (const x of [4.5, 7.5]) {
    const jamb = mat => buf.mat.flatMap((m, i) =>
      m === mat && Math.abs(buf.pos[i*3] - x) < 1e-6 && Math.abs(buf.pos[i*3+2] - 8) < 1e-6
        ? [buf.pos[i*3+1]] : []);
    assert.ok(jamb(MAT.METAL).includes(200.05));
    assert.equal(Math.max(...jamb(MAT.METAL)), floor - 1.1);
    assert.equal(Math.min(...jamb(MAT.SIDING)), floor - 1.1);
  }
});

test('lap normals use integrated lip coverage, without differentiating a subpixel ledge', () => {
  const lap = MAT_FACADE_GLSL.split('void mfLapSiding(')[1].split('void mfBoardBatten(')[0];
  assert.match(lap, /float shadowed = mfCourse\([^;]+fw\)/);
  assert.match(lap, /float butt = mfCourse\([^;]+fw\)/);
  assert.match(lap, /mfLapTilt = [^;]+butt[^;]+smoothstep/);
  assert.doesNotMatch(lap, /mfHeight\s*=|texture\w*\(/);
  assert.match(MAT_FACADE_GLSL, /if \(mfLapTilt != 0\.0\) bumped = normalize/);
  assert.match(MAT_FACADE_GLSL, /if \(dist > 180\.0/);
});

test('daylight glass blends into the fine canopy at close range without changing the emissive layer', () => {
  const weather = { uNight: { value: 1 }, uSnow: { value: .8 } };
  for (const block of [null, { uniforms: {} }]) {
    const material = buildingMaterial(null, null, weather, block);
    assert.equal(Boolean(material.defines.STREET_REFLECTION), Boolean(block));
    assert.equal(material.uniforms.uNight, weather.uNight);
    assert.equal(material.uniforms.uSnow, weather.uSnow);
    const glass = material.fragmentShader.split('else if (m == 9) {')[1].split('spec = 0.6;')[0];
    assert.match(glass, /if \(blockWeight > 0.0 && dist < 36.0\)\s+reflection = mix\(reflection, reflectedStreet/);
    assert.match(glass, /float daylight = detail \* \(1\.0 - uNight\)/);
    assert.match(glass, /emission = roomGlow \* \(uNight \* uNight \* roomLit/);
    assert.doesNotMatch(glass, /texture\w*\(/);
    material.dispose();
  }
});
