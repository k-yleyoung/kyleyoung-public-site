// The clear sky, haze, sun and camera grade are fitted to the Chillicothe Street View photos
// (round three audit). These checks keep the fit's structure: photo colours stored as
// display values and inverted through the grade, no cyan band, a haze that ends in the sky, a high summer sun.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SUN } from '../../public/golf/js/config.js';
import { PHOTO_SKY, SKY, SKY_FRAME_GAIN, photoSkyAt, sunDirection } from '../../public/golf/js/terrain.js';
import { AERIAL_EXTINCTION, DAY_GRADE, gradeColour, postParameters, ungradeColour } from '../../public/golf/js/gfx-post.js';
import { SKY_FRAGMENT, SKY_KNOTS, knotSine, skyUniforms, skyWhite } from '../../public/golf/js/gfx-sky.js';
import { hazeFor, skyRadiance } from '../../public/golf/js/gfx-atmosphere.js';
import { applyWeatherLight, weatherUniforms } from '../../public/golf/js/weather-light.js';

const rgb = hex => [16, 8, 0].map(s => ((hex >> s) & 255) / 255);
const hue = ([r, g, b]) => {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (max === b) return 60 * (r - g) / d + 240;
  if (max === g) return 60 * (b - r) / d + 120;
  return (60 * (g - b) / d + 360) % 360;
};
const saturation = c => (Math.max(...c) - Math.min(...c)) / Math.max(...c);

test('the day grade is a small set of named constants that drive both pipelines', () => {
  assert.deepEqual(Object.keys(DAY_GRADE).sort(), ['contrast', 'exposure', 'pivot', 'saturation', 'vignette']);
  const day = postParameters({});
  assert.deepEqual(day.grade, [DAY_GRADE.saturation, DAY_GRADE.contrast, DAY_GRADE.vignette, DAY_GRADE.pivot]);
  assert.equal(day.exposure, DAY_GRADE.exposure, 'the unmetered WebGL frame');
  assert.ok(postParameters({ night: 1 }).exposure > day.exposure, 'a mild night lift');
  // The WebGPU meter aims at clamp((key / average)^.42, min, max): the bias scales that goal.
  const goal = (look, average) => Math.min(look.exposureMax, Math.max(look.exposureMin, Math.pow(look.key / average, .42)));
  for (const average of [.05, .17, .6]) {
    const ratio = goal(day, average) / goal({ key: .165, exposureMin: .86, exposureMax: 1.2 }, average);
    assert.ok(Math.abs(ratio - DAY_GRADE.exposure) < 1e-9, `average ${average}`);
  }
  assert.ok(DAY_GRADE.saturation < 1 && DAY_GRADE.vignette < .1, 'muted like the street photos, almost no vignette');
});

test('the CPU grade mirrors the shader finish and inverts exactly', () => {
  const look = postParameters({});
  for (const c of [[.05, .1, .02], [.3, .3, .3], [.45, .6, .9], [.8, .85, .9]]) {
    const back = ungradeColour(gradeColour(c, look), look);
    c.forEach((v, i) => assert.ok(Math.abs(back[i] - v) < 1e-5, `${c} -> ${back}`));
  }
  const grey = gradeColour([.214, .214, .214], look);
  assert.ok(Math.abs(grey[0] - grey[2]) < .02, 'neutral stays neutral by day');
});

test('the clear sky is the photographed one: steady blue, no cyan band, paler toward the horizon', () => {
  const look = postParameters({});
  let lastSaturation = 0;
  for (const [degrees] of PHOTO_SKY) {
    const c = rgb(photoSkyAt(degrees));
    assert.ok(hue(c) > 204 && hue(c) < 224, `${degrees} deg hue ${hue(c).toFixed(0)}`);
    if (degrees >= 3) {
      assert.ok(saturation(c) >= lastSaturation - 1e-9, 'deepens with elevation');
      lastSaturation = saturation(c);
    }
  }
  // Scene colours are the photo colours inverted through the camera grade, with the small,
  // measured frame compensation (a few percent bluer, never a different hue family).
  const target = (degrees) => rgb(photoSkyAt(degrees)).map((v, i) => Math.round(Math.min(.985, v * SKY_FRAME_GAIN[i]) * 255));
  SKY_FRAME_GAIN.forEach(g => assert.ok(Math.abs(g - 1) <= .1));
  assert.ok(hue(SKY_FRAME_GAIN.map((g, i) => g * rgb(photoSkyAt(22))[i])) < 224);
  // Within a level: the deepest blue sits at the edge of what the graded frame can show.
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= 1, `${a} vs ${b}`));
  near(gradeColour(SKY.zenith.toArray(), look).map(v => Math.round(v * 255)), target(90));
  near(gradeColour(SKY.horizon.toArray(), look).map(v => Math.round(v * 255)), target(3));
  const between = rgb(photoSkyAt(4.5)), [lo, hi] = [rgb(photoSkyAt(3)), rgb(photoSkyAt(6))];
  between.forEach((v, i) => assert.ok(v >= Math.min(lo[i], hi[i]) - 1e-9 && v <= Math.max(lo[i], hi[i]) + 1e-9, 'interpolated'));
});

test('a clear day shows 20 to 30 km, and distance turns gently blue', () => {
  // Meteorological range: a black object keeps a fiftieth of its contrast against the sky.
  const [r, g, b] = AERIAL_EXTINCTION.map(v => 3.912 / v / 1000);
  assert.ok(g > 20 && g < 30, `${g} km`);
  assert.ok(r > g && g > b, 'blue light is lost and gained first');
  assert.ok(AERIAL_EXTINCTION[2] / AERIAL_EXTINCTION[0] < 1.6, 'no range of blue hills');
  assert.equal(SKY.fogDensity, 0, 'a clear day has no ground fog');
});

test('the haze ends in the colour the dome has at the horizon, by day, at dusk and at night', () => {
  const { sin, cos, PI, sqrt } = Math, y = knotSine(0), c = sqrt(1 - y * y);
  for (const [name, night, twilight, near] of [['noon', 0, 0, .005], ['dusk', .42, 1, .1], ['blue hour', .7, .5, .08], ['night', 1, 0, .005]]) {
    const u = weatherUniforms(), dome = [1, 1, 1];
    applyWeatherLight(u, {}, { cloud: 0, rain: 0, wetness: 0, mist: 0, night, twilight });
    const low = u.uHorizon.value.toArray(), white = u.uGfxWhite.value[0].toArray(), glow = [.024, .018, .014];
    for (let i = 0; i < 24; i++) {
      const a = 2 * PI * (i + .5) / 24, sky = skyRadiance({ x: cos(a) * c, y, z: sin(a) * c }, u.uGfxSun.value, u.uGfxHaze.value);
      sky.forEach((v, k) => { dome[k] *= (low[k] + (v * white[k] - low[k]) * u.uGfxClear.value + u.uGfxDusk.value * glow[k] * .6) ** (1 / 24); });
    }
    u.uFogColor.value.toArray().forEach((v, k) => assert.ok(Math.abs(v / dome[k] - 1) < near, `${name}: ${v} against ${dome[k]}`));
  }
});

test('the dome is white balanced per elevation band to the photographed sky', () => {
  const white = skyWhite();
  assert.equal(white.length, SKY_KNOTS);
  const haze = hazeFor({}), sun = sunDirection();
  for (const k of [2, 4, 6, SKY_KNOTS - 1]) {
    const y = knotSine(k), c = Math.sqrt(1 - y * y);
    const mean = [0, 0, 0];
    for (let i = 0; i < 12; i++) {
      const a = 2 * Math.PI * (i + .5) / 12;
      skyRadiance({ x: Math.cos(a) * c, y, z: Math.sin(a) * c }, sun, haze).forEach((v, j) => { mean[j] += v * white[k][j] / 12; });
    }
    const target = SKY.at(Math.asin(y) * 180 / Math.PI);
    mean.forEach((v, j) => assert.ok(Math.abs(v / target[j] - 1) < 1e-6, `knot ${k}`));
  }
  const u = skyUniforms();
  assert.equal(u.uGfxWhite.value.length, SKY_KNOTS);
  assert.match(SKY_FRAGMENT, new RegExp(`uniform vec3 uGfxWhite\\[${SKY_KNOTS}\\]`));
  assert.match(SKY_FRAGMENT, /mix\(uGfxWhite\[knot\], uGfxWhite\[knot \+ 1\]/);
});

test('fair-weather cumulus: broad, irregular, world-anchored, varying cover', () => {
  const march = SKY_FRAGMENT.slice(SKY_FRAGMENT.indexOf('vec2 gfxCumulus'), SKY_FRAGMENT.indexOf('vec4 gfxClouds'));
  const loop = march.slice(march.indexOf('for (int i'));
  assert.equal((march.match(/gfxBend\(/g) ?? []).length, 2, 'the field bend is taken twice per ray');
  assert.doesNotMatch(loop, /gfxBend\(/, 'not per step');
  assert.match(loop, /gfxThick\(d\.xz \* t \+ origin, rise\)/, 'world-anchored samples');
  const field = SKY_FRAGMENT.match(/const vec2 GFX_FIELD = vec2\(([\d.]+), ([\d.]+)\)/);
  assert.ok(field && +field[1] < +field[2] && +field[2] < .4, 'kilometre-wide clouds strung out along the wind');
  assert.match(SKY_FRAGMENT, /float region = vnoise\(/, 'regional cover');
  assert.match(SKY_FRAGMENT, /gfxEdge = mix\([\d.]+, 0\.3, cover\) - [\d.]+ \* region/);
});

test('a high summer sun', () => {
  assert.ok(SUN.elevation >= 64 && SUN.elevation <= 74, `${SUN.elevation}`);
  assert.ok(Math.abs(sunDirection().y - Math.sin(SUN.elevation * Math.PI / 180)) < 1e-9);
});

test('bloom is judged on luminance, so the blue sky does not glow onto dark edges', async () => {
  const { BLOOM_CHANNEL, bloomLevel, ACES_GLSL, ACES_WGSL, acesInverse } = await import('../../public/golf/js/gfx-post.js');
  const day = postParameters({}), night = postParameters({ night: 1 });
  const threshold = look => look.bloom[1] - look.bloom[2]; // where the soft knee starts
  // The clear zenith (scene-linear) with its blue at the most the frame can hold, at the
  // meter's ceiling (a dark street under trees looking up at a patch of sky).
  const sky = [SKY.zenith.r, SKY.zenith.g, 1].map(v => acesInverse(v) * day.exposureMax);
  assert.ok(bloomLevel(sky) < threshold(day), `sky ${bloomLevel(sky).toFixed(2)}`);
  assert.ok(Math.max(...sky) > threshold(day), 'the old strongest-channel test let the sky glow');
  // Near-white highlights by day; lamps and saturated signs at night.
  assert.ok(bloomLevel([3, 3, 3].map(v => v * 1.2)) > day.bloom[1]);
  for (const light of [[4, 3.2, 2], [5, .3, .2], [.3, .6, 5]]) assert.ok(bloomLevel(light) > night.bloom[1], `${light}`);
  assert.ok(BLOOM_CHANNEL > 0 && BLOOM_CHANNEL < .5);
  assert.match(ACES_GLSL, /float bloomLevel\(vec3 c\)/);
  assert.match(ACES_WGSL, /fn bloomLevel\(c: vec3f\) -> f32/);
  const lighting = (await import('node:fs')).readFileSync(new URL('../../public/golf/js/city-lighting.js', import.meta.url), 'utf8');
  const webgl = (await import('node:fs')).readFileSync(new URL('../../public/golf/js/gfx-webgl-post.js', import.meta.url), 'utf8');
  assert.match(lighting, /let l = bloomLevel\(hdr\);/);
  assert.match(webgl, /float peak = bloomLevel\(hdr\);/);
});

test('the overcast deck is the photographed bright grey-white', async () => {
  const { OVERCAST, overcastWhite, skyLight, skyUniforms } = await import('../../public/golf/js/gfx-sky.js');
  const { OVERCAST_FRAME_GAIN, PHOTO_OVERCAST } = await import('../../public/golf/js/terrain.js');
  const u = skyUniforms();
  assert.deepEqual(u.uGfxOvercast.value.toArray(), overcastWhite());
  skyLight(u, OVERCAST, sunDirection(), { zenith: SKY.zenith, horizon: SKY.horizon, fog: SKY.fog });
  const a = u.uGfxAmbient.value, light = .2126 * a.x + .7152 * a.y + .0722 * a.z;
  const look = postParameters(OVERCAST);
  const shown = gradeColour(overcastWhite().map(v => v * light * .885), look, look.exposureMin);
  shown.forEach((v, i) => assert.ok(Math.abs(v - Math.min(.985, rgb(PHOTO_OVERCAST)[i] * OVERCAST_FRAME_GAIN)) < 1.5 / 255, `${shown}`));
  assert.ok(OVERCAST_FRAME_GAIN >= 1 && OVERCAST_FRAME_GAIN < 1.2);
  assert.ok(saturation(rgb(PHOTO_OVERCAST)) < .06 && rgb(PHOTO_OVERCAST)[1] > .8, 'bright, nearly neutral');
  assert.match(SKY_FRAGMENT, /vec3 stratus = uGfxOvercast \* skyLuma/);
});
