import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  chapman, sunTransmittance, probeSky, hazeFor, duskFade, ATMOSPHERE_GLSL,
} from '../../public/golf/js/gfx-atmosphere.js';
import { installSky, skyLight, skyTemporal, skyUniforms, SKY_FRAGMENT } from '../../public/golf/js/gfx-sky.js';
import { SKY, sunDirection } from '../../public/golf/js/terrain.js';
import { aces, acesInverse, postParameters, GRADE_GLSL, ACES_WGSL } from '../../public/golf/js/gfx-post.js';
import { GFX_TIERS, HALTON, gfxPath, canvasAntialias } from '../../public/golf/js/gfx-quality.js';
import { PASSES } from '../../public/golf/js/city-lighting.js';
import { FAR_EXTENT, sunPower, sunShader } from '../../public/golf/js/sunlight.js';
import { ENVIRONMENT_GLSL, townGlow } from '../../public/golf/js/gfx-environment.js';
import { materialHooks, matEnvironmentGLSL } from '../../public/golf/js/mat-pbr.js';
import { GFX_MAX_LAMPS, LAMPS_WGSL, LAMP_COLOURS, lampList } from '../../public/golf/js/gfx-lights.js';
import { FXAA_FUNCTION } from '../../public/golf/js/gfx-canvas-aa.js';

test('Chapman light path matches a numerical integral through the air', () => {
  const H = 8, R = 6360;
  for (const mu of [1, .5, .2, .05]) {
    let sum = 0;
    const ds = .05;
    for (let s = 0; s < 1200; s += ds) {
      const r = Math.sqrt(R * R + s * s + 2 * R * s * mu);
      sum += Math.exp(-(r - R) / H) * ds;
    }
    const approx = H * chapman(R / H, 0, mu);
    assert.ok(Math.abs(approx / sum - 1) < .15, `mu ${mu}: ${approx.toFixed(1)} vs ${sum.toFixed(1)}`);
  }
});

test('the sun reddens toward the horizon and haze dims it', () => {
  const noon = sunTransmittance(.77, .3, hazeFor({}));
  const golden = sunTransmittance(.08, .3, hazeFor({}));
  assert.ok(noon[2] / noon[0] > .7, 'noon sun is near white');
  assert.ok(golden[2] / golden[0] < .45, 'golden-hour sun is orange');
  const misty = sunTransmittance(.77, .3, hazeFor({ mist: 1, rain: 1 }));
  assert.ok(misty[1] < noon[1]);
  assert.equal(duskFade(.3), 0);
  assert.equal(duskFade(-.3), 1);
});

test('the clear sky is bluer overhead, and the low sun warms its own side of the horizon', () => {
  const noon = probeSky(sunDirection(), hazeFor({}), 6);
  assert.ok(noon.zenith[2] > noon.zenith[0] * 1.6, 'blue zenith');
  const low = { x: .96, y: .08, z: 0 };
  const golden = probeSky(low, hazeFor({}), 6);
  const toward = golden.ring[0], away = golden.ring[5];
  assert.ok(toward[0] / toward[2] > away[0] / away[2], 'sunward haze is warmer');
  assert.ok(toward[0] > away[0], 'and brighter');
});

test('the physical sky is calibrated to the existing noon palette', () => {
  const sky = skyLight(null, {}, sunDirection(), { zenith: SKY.zenith, horizon: SKY.horizon, fog: SKY.fog });
  const close = (a, b) => Math.abs(a - b) < 1e-6;
  assert.ok(close(sky.zenith[0], SKY.zenith.r) && close(sky.zenith[2], SKY.zenith.b));
  assert.ok(close(sky.horizon[1], SKY.horizon.g));
  const u = skyUniforms();
  assert.equal(u.uGfxFogRing.value.length, 6);
  assert.ok(u.uGfxSunLight.value.x > .99 && u.uGfxSunLight.value.z > .99, 'noon sunlight is the reference white');
});

test('installing the sky replaces the dome shader once and keeps shared uniforms', () => {
  const shared = { uZenith: { value: new THREE.Color() }, ...skyUniforms() };
  const material = new THREE.ShaderMaterial({ uniforms: { ...shared }, fragmentShader: 'void main(){}' });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1), material);
  dome.name = 'daylight sky';
  const scene = new THREE.Scene();
  assert.equal(installSky(scene, shared), false, 'no dome yet');
  scene.add(dome);
  assert.equal(installSky(scene, shared, 'low'), true);
  assert.equal(material.fragmentShader, SKY_FRAGMENT);
  assert.equal(material.defines.ATMO_STEPS, 6);
  assert.equal(material.uniforms.uGfxSun, shared.uGfxSun, 'same uniform object as the materials');
  const version = material.version;
  assert.equal(installSky(scene, shared, 'high'), true);
  assert.equal(material.version, version, 'second install is a no-op');
  assert.doesNotMatch(SKY_FRAGMENT + ATMOSPHERE_GLSL, /\$\{|undefined|NaN/);
});

test('tone mapping round-trips the display frame and only highlights expand', () => {
  for (const y of [0, .05, .2, .5, .8, .95]) assert.ok(Math.abs(aces(acesInverse(y)) - y) < 1e-6, `y ${y}`);
  assert.ok(acesInverse(.5) < .5, 'mid tones stay below scene white');
  assert.ok(acesInverse(.98) > 3, 'near-white expands into bloom range');
});

test('the camera look follows the weather', () => {
  const day = postParameters({}, { taa: true });
  const night = postParameters({ night: 1 });
  const overcast = postParameters({ cloud: 1, rain: .8 });
  const fog = postParameters({ mist: 1 });
  assert.ok(night.bloom[0] > day.bloom[0] * 2 && night.bloom[1] < day.bloom[1], 'lamps bloom at night');
  assert.ok(fog.bloom[3] > day.bloom[3], 'halos widen in fog');
  assert.ok(overcast.grade[0] < day.grade[0] && overcast.grade[1] < day.grade[1], 'flatter, greyer overcast');
  assert.ok(fog.haze[2] > day.haze[2] && day.haze[2] > day.haze[0], 'blue aerial extinction, thicker in mist');
  assert.equal(postParameters({}, { motionBlur: true }, 5).lens[1], 0, 'no blur at walking speed');
  assert.ok(postParameters({}, { motionBlur: true }, 35).lens[1] > .4, 'blur on the highway');
  assert.equal(postParameters({}, { motionBlur: false }, 35).lens[1], 0);
  const sunset = postParameters({ twilight: 1 }, {}, 0, { x: 1, y: .6, z: .3 });
  assert.ok(sunset.sunTint.z < day.sunTint.z, 'light shafts take the sun colour');
  assert.ok(day.exposureMin < 1 && day.exposureMax > 1, 'exposure adapts around the tuned frame');
});

test('quality tiers choose a pipeline and the canvas anti-aliasing', () => {
  assert.equal(gfxPath('high', true), 'webgpu');
  assert.equal(gfxPath('high', false), 'webgl');
  assert.equal(gfxPath('medium', true), 'webgl');
  assert.equal(gfxPath('medium', true, '?renderer=webgpu'), 'webgpu');
  assert.equal(gfxPath('low', true), null);
  assert.equal(canvasAntialias('low', true), true);
  assert.equal(canvasAntialias('high', true), false);
  assert.ok(GFX_TIERS.high.webgpu.motionBlur && !GFX_TIERS.medium.webgpu.motionBlur);
  assert.equal(HALTON.length, 8);
  const mean = HALTON.reduce((s, [x, y]) => [s[0] + x / 8, s[1] + y / 8], [0, 0]);
  assert.ok(HALTON.every(([x, y]) => Math.abs(x) <= .5 && Math.abs(y) <= .5));
  assert.ok(Math.abs(mean[0]) < .1 && Math.abs(mean[1]) < .1, 'jitter is centred');
});

test('shader sources are fully inlined', () => {
  for (const [name, code] of Object.entries(PASSES)) {
    assert.doesNotMatch(code, /\$\{|undefined|NaN/, name);
    assert.match(code, /@(fragment|compute)/, name);
  }
  assert.match(PASSES.lighting, /fn cascadeShade/);
  assert.match(PASSES.resolve, /fn taa/);
  assert.doesNotMatch(GRADE_GLSL, /\blet\b|vec3f|vec2f|look\./, 'GLSL grade is translated');
  assert.match(ACES_WGSL, /fn acesInverse/);
});

test('sun shadows reach down the block and fade with weather', () => {
  assert.ok(FAR_EXTENT * 2 >= 250, 'far cascade covers a city block');
  assert.match(sunShader, /fn farShade/);
  assert.equal(sunPower({ night: 1 }), 0);
  assert.ok(sunPower({ cloud: 1 }) < .1 * sunPower({}));
  assert.ok(sunPower({ mist: 1 }) < sunPower({}));
});

test('glossy materials get the sky probe through the materials hook', () => {
  assert.equal(materialHooks.environmentGLSL, ENVIRONMENT_GLSL, 'registered on import');
  assert.equal(matEnvironmentGLSL(), ENVIRONMENT_GLSL);
  assert.match(ENVIRONMENT_GLSL, /vec3 matEnvironment\(vec3 R, float rough, vec3 sky\)/);
  assert.match(ENVIRONMENT_GLSL, /if \(uGfxHaze <= 0\.0\) return sky;/, 'hosts without the sky uniforms keep their sky');
  assert.doesNotMatch(ENVIRONMENT_GLSL, /uniform[^;]*\b(uZenith|uHorizon|uCloud|uNight|uRain)\b/, 'no clash with host uniforms');
  assert.doesNotMatch(ENVIRONMENT_GLSL, /\bvnoise\b|\bfbm\b/, 'needs only MAT_PBR_GLSL');
  const v = new THREE.Vector3();
  assert.equal(townGlow(v, { night: 0, cloud: 1, rain: 1 }).length(), 0, 'no town glow by day');
  const clear = townGlow(new THREE.Vector3(), { night: 1 }).x;
  assert.ok(townGlow(v, { night: 1, cloud: 1, rain: 1 }).x > 2 * clear, 'low cloud and rain carry the glow');
  assert.ok(v.x > v.z, 'sodium-warm');
});

test('wet ground reflects bright lights in the WebGPU pass', () => {
  assert.match(PASSES.lighting, /fn wetReflection/);
  assert.match(PASSES.lighting, /wet > \.05/);
});

test('golden hour: warm low sun, deep shadows, warm grade', () => {
  const golden = { night: .42, twilight: 1 };
  assert.ok(sunPower(golden) > .8 * sunPower({}), 'a clear low sun still casts deep shadows');
  assert.ok(sunPower({ night: .42, twilight: 1, cloud: 1 }) < .1 * sunPower({}), 'not under overcast');
  const look = postParameters(golden);
  assert.ok(look.golden > .5 && postParameters({}).golden === 0, 'deferred sun grade only at golden hour');
  assert.ok(postParameters({ ...golden, cloud: 1 }).golden < .1, 'no golden grade under cloud');
  assert.ok(look.tint[0] > look.tint[2] + .08, 'warm white balance');
  assert.match(PASSES.lighting, /air\.eye\.x > \.01/);
  // Multiply scattered light keeps some of the reddened sunlight: a warm low sky away from the sun.
  const low = new THREE.Vector3(-.99, .06, -.139).normalize();
  const evening = probeSky(low, hazeFor({ twilight: 1 }), 6).ring[5];
  const noon = probeSky(sunDirection(), hazeFor({}), 6).ring[5];
  assert.ok(evening[0] / evening[2] > 1.5 * noon[0] / noon[2], 'peach horizon opposite the sun');
});

test('cumulus marches a single distance-aligned sample grid per tier, with jitter only for TAA', () => {
  assert.match(SKY_FRAGMENT, /float gfxTop\(float thick\)/);
  const march = SKY_FRAGMENT.slice(SKY_FRAGMENT.indexOf('vec2 gfxCumulus'), SKY_FRAGMENT.indexOf('vec4 gfxClouds'));
  assert.match(march, /length\(d\.xz\) \* t0/);
  assert.match(march, /log2\(radius\) \/ interval/);
  assert.match(march, /#ifdef GFX_TAA[^#]+gl_FragCoord[^#]+#endif/);
  assert.equal(march.match(/gfxThick\(/g)?.length, 1, 'one density lookup per step');
  assert.match(march, /opacity \* \(1\.0 - alpha\)/, 'blend partial hits along the ray');
  assert.match(SKY_FRAGMENT, /cirrus/);
  assert.match(SKY_FRAGMENT, /stratus/);
  for (const [tier, count] of Object.entries({ low: 8, medium: 12, high: 16 })) {
    const scene = new THREE.Scene();
    const material = new THREE.ShaderMaterial();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1), material);
    dome.name = 'daylight sky';
    scene.add(dome);
    installSky(scene, null, tier);
    assert.equal(material.defines.GFX_CLOUD_STEPS, count);
    assert.equal(material.defines.ATMO_STEPS, GFX_TIERS[tier].sky);
    assert.equal(material.defines.GFX_TAA, undefined);
    skyTemporal(scene, true);
    assert.equal(material.defines.GFX_TAA, 1);
    skyTemporal(scene, false);
    assert.equal(material.defines.GFX_TAA, undefined);
    dome.geometry.dispose();
    material.dispose();
  }
});

test('night lights: nearest lamps packed for the deferred pass', () => {
  assert.match(LAMPS_WGSL, /@binding\(10\)/);
  assert.match(PASSES.lighting, /lampLight\(worldP, worldN\)/);
  assert.ok(LAMP_COLOURS.led[2] >= LAMP_COLOURS.led[0], 'LED cobra heads: neutral to cool white');
  assert.ok(LAMP_COLOURS.globe[0] > LAMP_COLOURS.globe[2] && LAMP_COLOURS.globe[1] > .7, 'downtown globes: warm white, not sodium');
  const geometry = new THREE.InstancedBufferGeometry();
  const count = 40;
  const lamps = new Float32Array(4 * count);
  for (let i = 0; i < count; i++) lamps.set([i * 10, 6, 0, i % 2], 4 * i);
  geometry.setAttribute('aLamp', new THREE.InstancedBufferAttribute(lamps, 4));
  geometry.instanceCount = count;
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(95, 2, 0);
  camera.updateMatrixWorld();
  const data = new Float32Array(8 + 8 * GFX_MAX_LAMPS);
  const list = lampList();
  assert.equal(list.write(scene, camera, 0, data), 0, 'no lamps by day');
  assert.equal(list.write(scene, camera, 1, data), GFX_MAX_LAMPS);
  assert.equal(data[4], GFX_MAX_LAMPS);
  assert.ok(data[5] > .9, 'full strength at night');
  assert.ok(Math.abs(data[8] - 90) <= 10 && Math.abs(data[12] - 90) <= 10, 'nearest first');
  const xs = Array.from({ length: GFX_MAX_LAMPS }, (_, i) => data[8 + 4 * i]);
  assert.ok(Math.max(...xs) <= 310 && Math.min(...xs) === 0, 'the farthest lamps are left out');
});

test('WebGL post: contact occlusion, FXAA at high density, depth of field on request', () => {
  assert.ok(GFX_TIERS.medium.webgl.ao && GFX_TIERS.high.webgl.ao, 'cheap occlusion on medium and the WebGL fallback');
  assert.equal(GFX_TIERS.high.webgl.samples, 0, 'FXAA instead of 4x MSAA at pixel ratio 2');
  assert.match(FXAA_FUNCTION, /vec3 gfxFxaa\(sampler2D t, vec2 uv, vec2 texel\)/);
  const off = postParameters({});
  assert.equal(off.lens[0], 0, 'no depth of field in gameplay');
  const phone = postParameters({}, {}, 0, null, { distance: 3, strength: .8 });
  assert.equal(phone.lens[0], .8);
  assert.equal(phone.lens[2], 3);
  assert.match(PASSES.finish, /fn blur\(z: f32\)/);
});

test('wet reflections are smooth streaks and the low sun glares off the road', () => {
  assert.match(PASSES.lighting, /air\.sunAxis\.z/, 'march jitter turns with the frame for TAA');
  assert.doesNotMatch(PASSES.lighting, /max\(hit - \.3/, 'no hard threshold speckle');
  assert.match(PASSES.lighting, /Low sun glare/);
});
