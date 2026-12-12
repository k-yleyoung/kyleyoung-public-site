import test from 'node:test';
import assert from 'node:assert/strict';
import { penumbraTexels, sunShader } from '../../public/golf/js/sunlight.js';
import { lighting } from '../../public/golf/js/city-lighting.js';

function body(source, name) {
  const start = source.indexOf(`fn ${name}(`);
  assert.ok(start >= 0, `${name} is defined`);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`${name} has balanced braces`);
}

test('sun shadows harden at contact and soften under tall casters', () => {
  assert.equal(penumbraTexels(0), penumbraTexels(.05), 'tyres and wall bases stay crisp at the minimum');
  assert.ok(penumbraTexels(.05) >= .5);
  assert.ok(penumbraTexels(1) < penumbraTexels(3), 'eaves are softer than kerbs');
  assert.ok(penumbraTexels(3) < penumbraTexels(6), 'canopy is softer than eaves');
  assert.equal(penumbraTexels(40), penumbraTexels(400), 'radius is capped to keep 8 taps smooth');
  assert.ok(penumbraTexels(400) <= 3.5);
});

test('shadow filter is stable: blocker search plus a fixed disk without per-pixel noise', () => {
  const shade = body(sunShader, 'castShade');
  assert.match(shade, /textureLoad\(sunlight/);
  assert.equal((shade.match(/textureSampleCompareLevel/g) || []).length, 1, 'one compare inside the loop');
  assert.match(shade, /array<vec2f, 8>/);
  assert.doesNotMatch(shade, /fract\(52\.982/, 'no interleaved-gradient jitter in the shadow kernel');
  assert.doesNotMatch(shade, /\$\{|NaN|undefined/, 'constants are inlined');
});

test('ambient occlusion adds a bounded grounding ring and keeps shadows near neutral', () => {
  const contact = body(lighting, 'contact');
  assert.match(contact, /array<vec2f, 4>/, 'wide ring samples');
  assert.match(contact, /min\(ao \+ [.\d]+ \* ground, \.6\)/, 'occlusion is clamped');
  assert.match(contact, /smoothstep\(30\.,75\.,z\)/, 'still fades with distance');
  const shade = body(lighting, 'shade');
  const tint = shade.match(/shadow \* vec3f\(1\.,([.\d]+),([.\d]+)\)/);
  assert.ok(tint, 'shadow tint present');
  assert.ok(Number(tint[2]) >= .78, 'no strong blue cast in shade');
});
