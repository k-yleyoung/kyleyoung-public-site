// The surveyed surfaces in one row of numbers (street-surfaces.js) answer as the plain polygon test does.
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { StreetSurfaces } from '../../public/golf/js/street-surfaces.js';
import { pointInPolygon } from '../../public/golf/js/world.js';

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** A star-shaped ring; `edges` over 16 use the bands. Rounded corners put points and corners on the same lines. */
const ring = (x, z, size, edges) => Array.from({ length: edges }, (_, i) => {
  const a = i / edges * 2 * Math.PI, r = size * (.4 + .6 * random());
  return [Math.round(x + r * Math.cos(a)), Math.round(z + r * Math.sin(a))];
});

test('every point finds the first outline around it, holes left out, long outlines too', () => {
  const outlines = Array.from({ length: 60 }, (_, n) => {
    const x = 400 * random() - 200, z = 400 * random() - 200, size = 6 + 70 * random();
    return { poly: ring(x, z, size, 3 + Math.floor(random() * 60)), surface: n % 7, ...(n % 3 === 0 && { holes: [ring(x, z, size / 3, 5), ring(x + size / 3, z, size / 8, 20)] }) };
  });
  const surfaces = new StreetSurfaces(outlines);
  let hits = 0;
  for (let i = 0; i < 40000; i++) {
    const whole = i % 2 ? Math.round : Number;
    const x = whole(560 * random() - 280), z = whole(560 * random() - 280);
    const found = outlines.find(({ poly, holes }) => pointInPolygon(x, z, poly) && !holes?.some((h) => pointInPolygon(x, z, h)));
    assert.equal(surfaces.codeAt(x, z), found ? found.surface : -1, `${x}, ${z}`);
    if (found) hits++;
  }
  assert.ok(hits > 5000);
  assert.equal(new StreetSurfaces([]).codeAt(0, 0), -1);
});
