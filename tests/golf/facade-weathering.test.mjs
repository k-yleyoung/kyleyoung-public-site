// Facade weathering (mat-facade.js): a soiling film on every wall, panel-to-panel ageing on lap
// siding, and painted or galvanised steel rough enough that it never mirrors the sky. Also the
// gravel drives: pale crushed limestone, not near-asphalt.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { MAT_FACADE_GLSL } from '../../public/golf/js/mat-facade.js';

const body = (name, next) => MAT_FACADE_GLSL.slice(MAT_FACADE_GLSL.indexOf(`void ${name}(`), MAT_FACADE_GLSL.indexOf(`void ${next}(`));
const constant = (src, re) => Number(re.exec(src)?.[1]);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// A JavaScript reading of mfSoil with its constants taken from the shader source, so the test
// follows the GLSL rather than a copy of the numbers.
const soilSrc = body('mfSoil', 'mfWallWeather');
const K = {
  lowBase: constant(soilSrc, /smoothstep\(0\.0, ([\d.]+) \+ [\d.]+ \* wear, h\)/),
  lowWear: constant(soilSrc, /smoothstep\(0\.0, [\d.]+ \+ ([\d.]+) \* wear, h\)/),
  shelterBase: constant(soilSrc, /smoothstep\(0\.06, ([\d.]+) \+ [\d.]+ \* wear, e\)/),
  shelterWear: constant(soilSrc, /smoothstep\(0\.06, [\d.]+ \+ ([\d.]+) \* wear, e\)/),
  film: constant(soilSrc, /wear \* \(([\d.]+) \+/),
  cloud: constant(soilSrc, /\+ ([\d.]+) \* cloud/),
  low: constant(soilSrc, /\+ ([\d.]+) \* low/),
  sheltered: constant(soilSrc, /\+ ([\d.]+) \* sheltered/),
  cap: constant(soilSrc, /0\.0, ([\d.]+)\);\n\s*vec3 film/),
  keep: constant(soilSrc, /col, ([\d.]+)\) \* vec3/),
  tint: /vec3\(([\d.]+), ([\d.]+), ([\d.]+)\);\n\s*col = mix\(col, film, soil\)/.exec(soilSrc)?.slice(1).map(Number),
};
function soil(col, { h = 1.5, e = 3, wear = 0.5, cloud = 0.5 } = {}) {
  const low = h < 90 ? 1 - smooth(0, K.lowBase + K.lowWear * wear, h) : 0;
  const sheltered = (1 - smooth(0.06, K.shelterBase + K.shelterWear * wear, e)) * smooth(0, 0.04, e);
  const s = Math.min(K.cap, Math.max(0, wear * (K.film + K.cloud * cloud + K.low * low + K.sheltered * sheltered)));
  const l = 0.2126 * col[0] + 0.7152 * col[1] + 0.0722 * col[2];
  return col.map((c, i) => c + ((l + (c - l) * K.keep) * K.tint[i] - c) * s);
}
const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const chroma = (c) => Math.max(...c) - Math.min(...c);

test('every wall gets the soiling film, after the paint fades and before it peels', () => {
  for (const [k, v] of Object.entries(K)) assert.ok(Array.isArray(v) ? v.every(Number.isFinite) : Number.isFinite(v), k);
  const weather = body('mfWallWeather', 'matFacade');
  const call = weather.indexOf('mfSoil(col, wp, h, e, wear);');
  assert.ok(call > weather.indexOf('mfRough = mix(mfRough, 0.92, fade);'), 'after the sun fade');
  assert.ok(call < weather.indexOf('float peel'), 'before peeling paint');
  // Walls of every kind go through mfWallWeather (brick and metal included).
  assert.match(MAT_FACADE_GLSL, /if \(wall && abs\(N\.y\) < 0\.6\) mfWallWeather\(/);
});

test('the film is subtle on a fresh wall and heavier low down and under the eave of an old one', () => {
  const white = [0.8, 0.8, 0.8];
  const fresh = soil(white, { wear: 0.1 });
  assert.ok(luma(fresh) / luma(white) > 0.97, 'fresh wall barely dirtied');
  const middling = soil(white, { wear: 0.5 });
  const drop = 1 - luma(middling) / luma(white);
  assert.ok(drop > 0.02 && drop < 0.08, `lived-in wall ${drop}`);
  assert.ok(middling[0] > middling[2], 'white goes warm grey');
  const old = { wear: 0.85 };
  const mid = luma(soil(white, old));
  assert.ok(luma(soil(white, { ...old, h: 0.1 })) < mid - 0.01, 'splash zone');
  assert.ok(luma(soil(white, { ...old, e: 0.2 })) < mid - 0.01, 'sheltered eave band');
  assert.ok(1 - luma(soil(white, { ...old, h: 0.1, e: 0.2, cloud: 1 })) / luma(white) < 0.15, 'never black');
  // Colours lose saturation, not their hue: tan siding stays tan.
  const tan = [0.55, 0.45, 0.3];
  const aged = soil(tan, { wear: 0.6 });
  assert.ok(chroma(aged) < chroma(tan) * 0.9 && chroma(aged) > chroma(tan) * 0.6);
  assert.ok(aged[0] > aged[1] && aged[1] > aged[2]);
  // Unknown wall heights (absolute uvs) skip the splash zone instead of soiling the whole wall.
  assert.equal(luma(soil(white, { wear: 0.6, h: 99 })), luma(soil(white, { wear: 0.6, h: 30 })));
});

test('lap siding ages panel by panel, near the camera only', () => {
  const lap = body('mfLapSiding', 'mfBoardBatten');
  assert.match(lap, /float panelAge = \(matHash\(vec2\(floor\(jointAt\), floor\(y\) \+ 41\.0\)\) - 0\.5\) \* \(0\.02 \+ 0\.06 \* mfWear\);/);
  assert.match(lap, /face \*= 1\.0 - panelAge;/);
  assert.match(lap, /col = base \* mix\(1\.0, face, fade\)/); // fades out with distance: no shimmer
});

test('painted and galvanised steel are rough enough not to mirror the sky', () => {
  const ribs = body('mfMetalRibs', 'mfShingles');
  const roof = body('mfMetalRoof', 'mfConcreteSurface');
  // Walls: satin paint, metal only for grey sheet and less with age.
  assert.ok(constant(ribs, /mfRough = ([\d.]+) \+/) >= 0.55);
  assert.ok(constant(ribs, /mfMetal = ([\d.]+) \* grey/) <= 0.35);
  assert.match(ribs, /mfMetal = [\d.]+ \* grey \* \(1\.0 - [\d.]+ \* mfWear\) \* \(1\.0 - rust\);/);
  assert.match(ribs, /mfRough = [\d.]+ \+ [\d.]+ \* mfWear/);
  // Roofs: weathered galvanising.
  assert.ok(constant(roof, /mfRough = mix\(([\d.]+),/) >= 0.5);
  assert.ok(constant(roof, /mfMetal = ([\d.]+) \* bare/) <= 0.6);
  // The specular layer's sky reflection falls with the cube of (1 - roughness): at the new floor
  // it is at most a third of what the old 0.42 allowed.
  const gloss = (r) => (1 - r) ** 3;
  assert.ok(gloss(constant(ribs, /mfRough = ([\d.]+) \+/)) < gloss(0.42) / 2.5);
  assert.match(MAT_FACADE_GLSL, /gloss \*= gloss \* gloss;/);
});

test('gravel drives stay pale limestone: light fines between the stones, faint wheel tracks', () => {
  const drive = body('mfDriveway', 'mfConcrete');
  const gravel = drive.slice(drive.indexOf('// Gravel: crushed limestone'));
  const fines = constant(gravel, /tone \* mix\(([\d.]+), 1\.0, stone\)/);
  const tracks = constant(gravel, /col \*= 1\.0 - ([\d.]+) \* track/);
  assert.ok(fines >= 0.75 && fines < 1, `fines ${fines}`);
  assert.ok(tracks <= 0.1, `tracks ${tracks}`);
  // Near the camera the stones average close to the distant tone (0.92 of the base colour):
  // about a quarter of each 32 mm cell is the darker margin round a stone.
  const near = fines + (1 - fines) * 0.72;
  assert.ok(Math.abs(near - 0.92) < 0.04, `near ${near}`);
  assert.ok(constant(gravel, /mfCavity = ([\d.]+) \* \(1\.0 - stone\)/) <= 0.3);
});
