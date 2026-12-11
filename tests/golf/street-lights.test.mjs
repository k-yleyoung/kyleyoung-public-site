import assert from 'node:assert/strict';
import test from 'node:test';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { StreetLights, streetLampHead } from '../../public/golf/js/street-lights.js';

const arm = { type: 'light', x: 10, z: -8, heading: Math.PI / 2 };
const globe = { type: 'light', x: 62, z: 23, heading: 0, style: 'globe' };
const world = { heightAt: x => x >= 40 ? 40 : 21 };

function byMaterial(buf, mat) {
  return buf.mat.flatMap((kind, i) => kind === mat ? [buf.pos.slice(i * 3, i * 3 + 3)] : []);
}

function sample(lights, x, z) {
  const { tStreetLights, uStreetLightBounds } = lights.uniforms;
  const { data, width, height } = tStreetLights.value.image;
  const [x0, z0, w, h] = uStreetLightBounds.value.toArray();
  const col = (x - x0) / w * width - 0.5;
  const row = (z - z0) / h * height - 0.5;
  const i = Math.floor(col), j = Math.floor(row);
  const u = col - i, v = row - j;
  const rgba = [0, 0, 0, 0];
  for (const [a, b, weight] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
    const start = ((j + b) * width + i + a) * 4;
    for (let c = 0; c < 4; c++) rgba[c] += data[start + c] * weight;
  }
  return rgba;
}

test('an arterial head and a downtown globe align their real lens geometry with the glow source', () => {
  const ledHead = streetLampHead(arm, world.heightAt);
  const warmHead = streetLampHead(globe, world.heightAt);
  const buf = new GeoBuffer();
  buildStreetItems(buf, world, [arm, globe]);
  const ledLens = byMaterial(buf, MAT.STREET_LAMP);
  assert.equal(ledLens.length, 4);
  const average = dimension => ledLens.reduce((sum, p) => sum + p[dimension] / ledLens.length, 0);
  assert.ok(Math.abs(average(0) - ledHead.x) < 1e-8);
  assert.ok(Math.abs(average(1) - ledHead.y + 0.002) < 1e-8);
  assert.ok(Math.abs(average(2) - ledHead.z) < 1e-8);
  const warmLens = byMaterial(buf, MAT.GLOBE_LAMP);
  assert.ok(warmLens.some(p => p[1] > warmHead.y) && warmLens.some(p => p[1] < warmHead.y));
  assert.ok(warmLens.every(([x, , z]) => Math.hypot(x - warmHead.x, z - warmHead.z) < 0.17));
});

test('the lamp field preserves roadway direction, palette, and source height across interpolation', () => {
  const streetItems = new Map([['west', [arm]], ['east', [globe]]]);
  const lights = new StreetLights(world, streetItems, { terrainDetail: 1.5 });
  try {
    const coolPool = sample(lights, 15.8, -8);
    const warmPool = sample(lights, 62, 23);
    assert.ok(coolPool[0] >= 234 && coolPool[1] === 0);
    assert.ok(warmPool[1] >= 166 && warmPool[0] === 0);
    assert.equal(sample(lights, -1.5, -8)[0], 0, 'the arterial optic puts its pool toward the road');
    assert.ok(sample(lights, 15.8, 6)[0] > 0, 'the road-long axis runs past the lamp');
    assert.deepEqual(sample(lights, 34, 2), [0, 0, 0, 0]);
    const [low, span] = lights.uniforms.uStreetLightHeights.value.toArray();
    const beamHeight = low + span * coolPool[2] / coolPool[0];
    assert.ok(Math.abs(beamHeight - streetLampHead(arm, world.heightAt).y) < 0.12);
    const beamEdge = sample(lights, 15.8, 6);
    assert.ok(Math.abs(low + span * beamEdge[2] / beamEdge[0] - beamHeight) < 0.34);
    assert.ok(Math.abs(low + span * warmPool[3] / warmPool[1] - streetLampHead(globe, world.heightAt).y) < 0.12);
  } finally {
    lights.dispose();
  }
});

test('an empty map keeps lighting dark and a long street stays within its texture and instance budget', () => {
  const empty = new StreetLights(world, new Map());
  assert.equal(empty.uniforms.tStreetLights.value.image.data.length, 4);
  empty.update(0, 0, 1);
  assert.equal(empty.group.visible, false);
  empty.dispose();

  const fixtures = Array.from({ length: 300 }, (_, i) => ({ ...arm, x: 0, z: i * 25 }));
  const lights = new StreetLights(world, new Map([['line', fixtures]]), { terrainDetail: 0.6, maxTextureSize: 128 });
  try {
    const { width, height } = lights.uniforms.tStreetLights.value.image;
    assert.ok(width <= 128 && height <= 128);
    const batch = lights.group.children[0];
    assert.equal(lights.group.children.length, 1);
    assert.equal(lights.group.visible, false);
    lights.update(0, 2000, 0.8);
    assert.equal(lights.uniforms.uStreetNight.value, 0.8);
    assert.equal(lights.group.visible, true);
    assert.ok(batch.geometry.instanceCount >= 15 && batch.geometry.instanceCount <= 40);
    lights.update(900, 2000, 1);
    assert.equal(batch.geometry.instanceCount, 0);
    lights.update(0, 2000, 0);
    assert.equal(lights.group.visible, false);
  } finally {
    lights.dispose();
  }
});
