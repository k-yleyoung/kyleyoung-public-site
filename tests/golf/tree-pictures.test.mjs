// The painted tree pictures leave main memory on phones (veg-trees.js releasePixels): they come back equal after lost
// graphics, and the woods of a trip out of town, drawn with the same pictures, do not take the city's away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSpeciesTrees, speciesKit } from '../../public/golf/js/veg-trees.js';
import { restoreGraphics } from '../../public/golf/js/gpu-release.js';

const woods = () => buildSpeciesTrees({ trees: new Float32Array([10, 10, 9, 4, 0, 30, 12, 12, 3, 1]), bounds: { minX: 0, minZ: 0, maxX: 100, maxZ: 100 }, course: {}, heightAt: () => 0 },
  { terrainDetail: 0.6 }, null);
const upload = (texture) => { texture.onUpdate?.(texture); }; // what three.js calls once the graphics chip has it
const pixels = (trees) => [trees.materials.shared.tLeafAtlas.value, trees.materials.shared.tImpostor.value];

test('released tree pictures are made again as they were, and are freed by their last user only', () => {
  const city = woods(), before = pixels(city).map((t) => t.image.data.slice());
  assert.ok(before.every((data) => data.some((v) => v)), 'painted');
  city.releasePixels();
  pixels(city).forEach(upload);
  assert.ok(pixels(city).every((t) => t.image.data === null), 'let go');

  const trip = woods();
  assert.deepEqual(pixels(trip), pixels(city), 'the same pictures, still on the graphics chip');
  let freed = 0;
  for (const t of pixels(city)) t.addEventListener('dispose', () => freed++);
  trip.dispose();
  assert.equal(freed, 0, 'the city still draws with them');

  restoreGraphics();
  pixels(city).forEach((t, i) => assert.ok(Buffer.compare(Buffer.from(t.image.data), Buffer.from(before[i])) === 0, t.name));
  pixels(city).forEach(upload);
  const old = pixels(city);
  city.dispose();
  assert.equal(freed, 2);

  const next = woods();
  pixels(next).forEach((t, i) => {
    assert.notEqual(t, old[i]);
    assert.ok(Buffer.compare(Buffer.from(t.image.data), Buffer.from(before[i])) === 0, 'a new city paints them anew');
  });
  next.dispose();
  assert.ok(pixels(woods())[0].image.data, 'pictures that were not let go stay for the next one');
  assert.ok(speciesKit(true).impostor.texture.image.data);
});

test('the leaves of the sun pass are made when they are first asked for', () => {
  const trees = woods(), { image } = trees.materials.shared.tLeaves.value;
  const first = image.data;
  assert.equal(first.length, 4 * image.width * image.height);
  assert.ok(first.some((v) => v));
  assert.equal(image.data, first, 'and kept');
  trees.setSeason('winter');
  assert.notEqual(image.data, first, 'bare trees cast another shadow');
});
