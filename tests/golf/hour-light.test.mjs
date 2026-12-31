// The light of every hour follows the height of the sun (hour-light.js), for the ground, the walls, people and the sky.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOON, MOONLIGHT, hourLight, lowSun, sunHeight } from '../../public/golf/js/hour-light.js';
import { applyWeatherLight, directSun, weatherSurfaceLight, weatherUniforms } from '../../public/golf/js/weather-light.js';
import { DAY_CYCLE, SHOWER_EVERY, WEATHER_CYCLE, blendStreetWeather, streetWeatherAt, townWeatherAt } from '../../public/golf/js/street-weather.js';
import { localForecast } from '../../public/golf/js/seasonal-weather.js';
import { DAY_GRADE, postParameters } from '../../public/golf/js/gfx-post.js';
import { lighting, writeAirEye } from '../../public/golf/js/city-lighting.js';
import { installSky } from '../../public/golf/js/gfx-sky.js';
import { GFX_TIERS } from '../../public/golf/js/gfx-quality.js';
import { skySun } from '../../public/golf/js/gfx-atmosphere.js';
import { buildingMaterial } from '../../public/golf/js/houses.js';
import { buildWater } from '../../public/golf/js/scenery.js';
import { createFieldCrops } from '../../public/golf/js/field-crops.js';
import { createTallGrass } from '../../public/golf/js/grass.js';
import { createThickets } from '../../public/golf/js/veg-hedges.js';
import { sunPower } from '../../public/golf/js/sunlight.js';
import { GROUND_AMBIENT, GROUND_SUN, sunDirection } from '../../public/golf/js/terrain.js';

const sky = (night, twilight, cloud = 0) => {
  const u = weatherUniforms();
  applyWeatherLight(u, {}, { cloud, rain: 0, wetness: 0, mist: 0, night, twilight });
  return u;
};
const bell = night => 4 * night * (1 - night);
const close = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-9, `${label}: ${a} vs ${b}`);
const values = v => Array.isArray(v) ? v.flatMap(values) : v?.toArray ? v.toArray() : [v];
function checkUniforms(u) {
  for (const [name, { value }] of Object.entries(u)) {
    assert.ok(values(value).every(Number.isFinite), name);
  }
  for (const name of ['uSunDir', 'uLowSun', 'uGfxSun']) close(u[name].value.length(), 1, name);
  for (const name of ['uHourSun', 'uHourSky', 'uHourLand', 'uGfxLand', 'uGfxAmbient', 'uFogColor']) {
    assert.ok(values(u[name].value).every(v => v >= 0), name);
  }
}

test('noon is exactly the photographed day', () => {
  const h = hourLight(0, 0);
  assert.ok(Math.abs(h.height - 66) < 1e-6);
  for (const name of ['sunR', 'sunG', 'sunB', 'ground', 'skyR', 'skyG', 'skyB', 'dome', 'upR', 'upG', 'lowR', 'lowG', 'clear', 'shade']) assert.equal(h[name], 1, name);
  assert.equal(h.golden, 0);
  assert.equal(h.dark, 0);
  const u = sky(0, 0);
  for (const name of ['uHourSun', 'uHourSky', 'uHourLand']) u[name].value.toArray().forEach(v => assert.ok(Math.abs(v - 1) < 1e-9, `${name} ${v}`));
  assert.ok(u.uSunDir.value.distanceTo(sunDirection()) < 1e-9);
});

test('the sun stays white while it is high, reddens as it sinks and is gone after sunset', () => {
  const at = n => ({ ...hourLight(n, bell(n)) });
  const high = at(.09), low = at(.42), down = at(.64);
  assert.ok(high.height > 45 && high.sunB > .95 && high.golden < .03, 'mid-morning light is not amber');
  assert.ok(low.height > 4 && low.height < 8 && low.sunB < .4 * low.sunR && low.golden > .9, 'a low sun is');
  assert.ok(down.height < -1 && down.sunR === 0 && down.shade === 0, 'no sunlight and no cast shadows once it has set');
  assert.equal(sunPower({ night: .64, twilight: bell(.64) }), 0);
  assert.ok(postParameters({ night: .75, twilight: .75 }).golden < .05, 'no golden grade in the blue hour');
});

test('the light changes without a step round the clock', () => {
  let last = null;
  for (let t = 0; t <= DAY_CYCLE; t += .5) {
    const w = streetWeatherAt(t), h = { ...hourLight(w.night, w.twilight) };
    if (last) for (const name of Object.keys(h)) if (name !== 'height') assert.ok(Math.abs(h[name] - last[name]) < .08, `${name} at ${t}: ${last[name]} to ${h[name]}`);
    last = h;
  }
});

test('the sun and moon hand off in darkness without a direction jump on either arc', () => {
  const noon = sunDirection(), low = new THREE.Vector3(), dir = new THREE.Vector3(), disc = new THREE.Vector3();
  for (const morning of [false, true]) {
    const before = noon.clone();
    let height = 90, between = false;
    for (let i = 0; i <= 4000; i++) {
      const n = i / 4000, tw = bell(n), h = hourLight(n, tw);
      lowSun(low, n, morning);
      skySun(disc, noon, low, n, tw);
      directSun(dir, noon, low, tw, n);
      close(disc.y, Math.sin(h.height * Math.PI / 180), 'same elevation on both arcs');
      assert.ok(h.height <= height + 1e-9, 'no zenith overshoot or second sunrise');
      height = h.height;
      assert.ok(dir.distanceTo(before) < .02 && dir.y > 0, 'continuous above-ground light');
      if (disc.y >= .09) close(dir.distanceTo(disc), 0, 'shadows follow the visible sun');
      if (h.moon > 0) {
        assert.equal(h.sunR + h.sunG + h.sunB + h.shade, 0);
        close(dir.distanceTo(MOON), 0, 'already facing the moon');
      } else if (h.dark > 0) {
        between = true;
        assert.equal(h.sunR + h.sunG + h.sunB + h.shade, 0, 'no sunlight during turn');
      }
      before.copy(dir);
    }
    assert.ok(between);
    close(before.distanceTo(MOON), 0, 'moon at midnight');
  }
  const dark = sky(.66, bell(.66));
  assert.equal(dark.uHourSun.value.length(), 0);
  assert.ok(dark.uHourSky.value.length() > 0, 'the sky still lights the walls');
  close(sky(1, 0).uSunDir.value.distanceTo(MOON), 0, 'moon uniform');
});

test('level land and the ground materials agree on the hour', () => {
  const g = { uSunColor: { value: new THREE.Color(...GROUND_SUN) }, uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) } };
  const set = weatherSurfaceLight(g), noon = g.uSunColor.value.clone().add(g.uAmbient.value).toArray();
  for (const n of [.17, .42, .64, .75, .9, 1]) {
    set(0, n, bell(n));
    const now = g.uSunColor.value.clone().add(g.uAmbient.value).toArray(), land = sky(n, bell(n)).uHourLand.value.toArray();
    now.forEach((v, i) => close(v / noon[i], land[i], `night ${n}`));
  }
});

test('low sun: a blue sky with a warm horizon, and a blue hour that is blue', () => {
  const ratio = c => c.r / c.b;
  const sunset = sky(.42, 1), blue = sky(.75, bell(.75));
  assert.ok(ratio(sunset.uZenith.value) < .35 && ratio(sunset.uFogColor.value) > 1.3, 'blue overhead, warm at the horizon');
  assert.ok(ratio(blue.uZenith.value) < .3, 'deep blue overhead');
  assert.ok(blue.uZenith.value.g > blue.uZenith.value.r, 'not purple');
  const low = lowSun({}, .42, true);
  assert.ok(low.x > 0 && sunHeight(.42, 1) > 0, 'a morning sun stands in the east');
});

test('the town clock keeps sky, exterior light and shadows together through both halves of the short night', () => {
  const u = weatherUniforms(), w = {}, previous = sunDirection();
  let lastNight;
  for (let t = 0; t <= DAY_CYCLE; t += .25) {
    townWeatherAt(t, w);
    w.morning = t % DAY_CYCLE > DAY_CYCLE / 2;
    if (w.night === 0 && lastNight === 0 && t !== DAY_CYCLE) continue;
    lastNight = w.night;
    const h = hourLight(w.night, w.twilight);
    applyWeatherLight(u, null, w);
    const disc = u.uGfxSun.value;
    assert.ok(previous.distanceTo(disc) < .15, `sky jump at ${t}`);
    close(disc.y, Math.sin(h.height * Math.PI / 180), 'actual sky elevation');
    if (h.height > 6) close(u.uSunDir.value.distanceTo(disc), 0, 'light follows disc');
    if (h.height < -1.8) assert.equal(sunPower(w), 0);
    if (h.height > 0 && h.height < 12) assert.equal(disc.x > 0, w.morning);
    previous.copy(disc);
  }
  // Joining a host can blend directly from noon to night with no twilight channel.
  for (const tw of [0, .4, 1]) {
    const before = sky(.5 - 1e-6, tw), after = sky(.5 + 1e-6, tw);
    for (const key of ['uSunDir', 'uGfxSun', 'uHourSun', 'uHourSky', 'uHourLand']) {
      assert.ok(before[key].value.distanceTo(after[key].value) < 1e-4, key);
    }
  }
});

test('cold start and clearing a storm produce the same noon uniforms without replacing shared values', () => {
  const u = weatherUniforms(), noon = weatherUniforms(), scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.FogExp2();
  const refs = Object.entries(u).filter(([, slot]) => typeof slot.value === 'object').map(([key, slot]) => [key, slot, slot.value]);
  const g = { uSunColor: { value: new THREE.Color(...GROUND_SUN) }, uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) } };
  const set = weatherSurfaceLight(g), land = () => g.uSunColor.value.clone().add(g.uAmbient.value);
  assert.deepEqual(u.uGfxLand.value.toArray(), land().toArray());
  const start = (SHOWER_EVERY - 1) * WEATHER_CYCLE, view = townWeatherAt(0);
  let peakFog = 0;
  for (const t of [0, 100, 160, 235, 324, 380, 410, 420, 460, 520, 550, 580, 720]) {
    const actual = townWeatherAt(start + t);
    for (const dt of [.03, .12, 0]) {
      const w = blendStreetWeather(view, actual, dt);
      applyWeatherLight(u, scene, w);
      checkUniforms(u);
      set(w.cloud, w.night, w.twilight);
      const ground = land().toArray();
      ground.forEach((v, i) => {
        close(u.uGfxLand.value.toArray()[i], v, 'far and near land agree');
        close(u.uOutdoorTint.value.toArray()[i], v / noon.uGfxLand.value.toArray()[i], 'outdoor paint');
      });
      peakFog = Math.max(peakFog, scene.fog.density);
      assert.ok(scene.fog.color.equals(scene.background) && scene.background.equals(u.uFogColor.value));
    }
  }
  assert.ok(peakFog > .002 && scene.fog.density === 0);
  for (const [key, slot, value] of refs) {
    assert.equal(u[key], slot);
    assert.equal(u[key].value, value);
  }
  for (const key in u) values(u[key].value).forEach((v, i) => close(v, values(noon[key].value)[i], key));
});

test('partial and non-finite forecasts cannot poison the next frame or the camera', () => {
  const u = weatherUniforms(), g = { uSunColor: { value: new THREE.Color(...GROUND_SUN) }, uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) } };
  const set = weatherSurfaceLight(g);
  for (const n of [undefined, NaN, Infinity, -Infinity, -1, 2]) {
    const w = { night: n, twilight: n, cloud: n, rain: n, wetness: n, mist: n, snow: n, grain: n, grainSeed: n };
    applyWeatherLight(u, {}, w);
    checkUniforms(u);
    set(n, n, n);
    for (const channel of [g.uSunColor, g.uAmbient]) assert.ok(channel.value.toArray().every(Number.isFinite));
    assert.ok(Object.values(hourLight(n, n)).every(Number.isFinite));
    assert.ok(sunPower(w) >= 0 && sunPower(w) <= sunPower({}));
    const p = postParameters(w, {}, 0, { x: NaN, y: Infinity, z: -Infinity });
    for (const v of Object.values(p)) assert.ok((typeof v === 'number' ? [v] : Object.values(v)).every(Number.isFinite));
  }
  applyWeatherLight(u, {}, {});
  checkUniforms(u);
  close(u.uSunDir.value.distanceTo(sunDirection()), 0, 'recovered noon');
  for (const key of ['uSunDir', 'uHourSky', 'uHourLand', 'uHourSun']) {
    const legacy = weatherUniforms();
    delete legacy[key];
    applyWeatherLight(legacy, {}, { night: 1 });
    assert.equal(legacy.uNight.value, 1);
    assert.ok(legacy.uGfxLand.value.b > legacy.uGfxLand.value.r);
  }
});

test('reusing the camera uniforms resets all look, focus and weather controls', () => {
  const frame = postParameters(), refs = { ...frame };
  const tuned = { night: .42, twilight: 1, grain: 1, grainSeed: 9, look: { exposure: .7, grain: 2, ao: .4, taa: 0 } };
  const settings = { motionBlur: true, taa: true }, focus = { distance: 8, strength: .45, near: true };
  for (const w of [tuned, { night: 1, cloud: 1, rain: .9 }, { night: .5, twilight: .3 }, {}]) {
    const args = [w, settings, 26, { x: 1, y: .75, z: .5 }, w === tuned ? focus : null];
    assert.equal(postParameters(...args, frame), frame);
    assert.deepEqual(frame, postParameters(...args));
    for (const key of ['tint', 'grade', 'bloom', 'tone', 'lens', 'shadowTint', 'sunTint']) assert.equal(frame[key], refs[key]);
  }
  close(frame.exposure, DAY_GRADE.exposure, 'exposure reset');
  assert.equal(frame.lens[0] + frame.tone[3] + frame.shadowTint[3], 0);
});

test('wet ground, camera bloom and WebGPU reflections agree on omitted and explicit wetness', () => {
  const u = weatherUniforms(), air = new Float32Array(60), look = postParameters();
  assert.match(lighting, /let wet = air\.eye\.z;/);
  for (const [weather, expected] of [
    [{ rain: .8 }, .8], [{ rain: .8, wetness: 0 }, 0], [{ rain: .8, wetness: .8 }, .8],
    [{ rain: 0, wetness: .8 }, .8], [{}, 0],
  ]) {
    for (const w of [weather, { ...weather, night: 1 }]) {
      applyWeatherLight(u, {}, w);
      postParameters(w, {}, 0, null, null, look);
      writeAirEye(air, look, 300, w);
      assert.equal(air[6], Math.fround(expected));
      assert.equal(u.uWetness.value, expected);
      const dry = postParameters({ ...w, wetness: 0 });
      close(look.bloom[0] - dry.bloom[0], w.night ? .02 * expected : 0, 'night bloom from wet ground');
    }
  }
});

test('every sky tier keeps its steps, shared inputs and exposure schedule across manual weather', () => {
  for (const [tier, settings] of Object.entries(GFX_TIERS)) {
    const u = weatherUniforms(), scene = new THREE.Scene(), material = new THREE.ShaderMaterial();
    const dome = new THREE.Mesh(new THREE.BufferGeometry(), material);
    dome.name = 'daylight sky';
    scene.add(dome);
    assert.ok(installSky(scene, u, tier));
    const version = material.version;
    assert.equal(material.defines.ATMO_STEPS, settings.sky);
    assert.equal(material.defines.GFX_CLOUD_STEPS, { low: 8, medium: 12, high: 16 }[tier]);
    for (const name of ['uGfxSun', 'uGfxWhite', 'uGfxLand', 'uGfxDusk', 'uHorizon', 'uFogColor', 'uRain']) assert.equal(material.uniforms[name], u[name]);
    for (const mode of ['clear', 'dawn', 'dusk', 'night', 'rain', 'snow', 'funnel']) {
      const w = localForecast(townWeatherAt(0), mode);
      w.morning = mode === 'dawn';
      applyWeatherLight(u, scene, w);
      checkUniforms(u);
      const look = postParameters(w, settings.webgpu ?? settings.webgl ?? {}, 0, u.uGfxSunLight.value);
      close(look.exposure, DAY_GRADE.exposure * (1 + .1 * w.night), 'unmetered exposure');
      assert.ok(look.key > 0 && look.exposureMin < look.exposure && look.exposure < look.exposureMax);
      if (mode === 'dawn' || mode === 'dusk') assert.equal(u.uSunDir.value.x > 0, mode === 'dawn');
      if (mode === 'night') assert.equal(look.golden + sunPower(w), 0);
      assert.equal(material.version, version);
    }
    dome.geometry.dispose(); material.dispose();
  }
});

test('house, water and plant shaders bind the hour once, including older construction without the new keys', () => {
  const world = { course: { features: { water: [] } }, bounds: { minX: 0, minZ: 0, maxX: 4, maxZ: 4 } };
  for (const u of [{}, weatherUniforms()]) {
    const house = buildingMaterial(null, null, u), water = buildWater(world, { weatherUniforms: u }, new Set());
    const plants = [createFieldCrops(world, u, { fields: [], hash: () => 0 }), createTallGrass(world, {}, u), createThickets(world, {}, u, { capacity: 1 })];
    function check(material, name, stage) {
      const slot = material.uniforms[name];
      if (u[name]) assert.equal(slot, u[name]);
      else assert.deepEqual(slot.value.toArray(), [1, 1, 1]);
      const declarations = material[stage].match(new RegExp(`uniform vec3 [^;]*\\b${name}\\b[^;]*;`, 'g'));
      assert.equal(declarations?.length, 1, name);
      assert.doesNotMatch(material[stage], /\$\{|NaN|undefined/);
    }
    check(house, 'uHourSky', 'fragmentShader');
    check(house, 'uHourSun', 'fragmentShader');
    check(water.material, 'uHourSun', 'fragmentShader');
    for (const plant of [plants[0], plants[1]]) check(plant.mesh.material, 'uHourLand', 'vertexShader');
    const brush = plants[2].mesh.material;
    check(brush, 'uHourSun', 'fragmentShader');
    check(brush, 'uHourSky', 'fragmentShader');
    assert.match(brush.fragmentShader, /uSunColor\s*\*\s*uHourSun/);
    assert.match(brush.fragmentShader, /uAmbient\s*\*\s*uHourSky/);
    assert.doesNotMatch(brush.fragmentShader, /uHourLand/, 'avoid applying the land tint a second time');
    // Interior lamps remain additive after exterior shading, including the unlit interval.
    assert.match(house.fragmentShader, /emission = roomGlow \* \(uNight \* uNight/);
    assert.match(house.fragmentShader, /mix\(col \+ emission, uFogColor, f\)/);
    if (u.uSunDir) {
      applyWeatherLight(u, {}, { night: 1 });
      for (const mat of [house, water.material, plants[2].mesh.material]) close(mat.uniforms.uSunDir.value.distanceTo(MOON), 0, 'shared moon');
    }
    for (const plant of plants) plant.dispose();
    water.dispose(); house.dispose();
  }
});

test('thickets lose their directional highlight during the turn and regain it from the moon', () => {
  const shared = weatherUniforms(), brush = createThickets({}, {}, shared, { capacity: 1 });
  const { uniforms: u } = brush.mesh.material;
  const sample = (night, twilight, cloud = 0, morning = false) => {
    applyWeatherLight(shared, {}, { night, twilight, cloud, morning });
    for (const key of ['uHourSky', 'uHourSun', 'uCloud', 'uSunDir']) assert.equal(u[key], shared[key]);
    // RGB coefficients before the leaf's angle, canopy and local occlusion.
    const sun = u.uSunColor.value.toArray().map((v, i) => v * u.uHourSun.value.getComponent(i) * (1 - .72 * u.uCloud.value));
    const fill = u.uAmbient.value.toArray().map((v, i) => v * u.uHourSky.value.getComponent(i));
    assert.ok(fill.every(v => v > 0 && Number.isFinite(v)));
    assert.ok(sun.every(v => v >= 0 && Number.isFinite(v)));
    return { sun, fill, dir: u.uSunDir.value.clone() };
  };
  const day = sample(0, 0);
  assert.deepEqual(day.sun, GROUND_SUN);
  assert.deepEqual(day.fill, GROUND_AMBIENT);
  const deck = sample(0, 0, 1);
  assert.deepEqual(deck.fill, day.fill);
  deck.sun.forEach((v, i) => close(v, .28 * day.sun[i], 'cloud attenuation once'));
  const low = sample(.42, 1);
  assert.ok(low.dir.x < 0 && low.sun[0] > 2 * low.sun[2]);
  const first = sample(.64, bell(.64)), turn = sample(.66, .8976);
  assert.ok(first.dir.distanceTo(turn.dir) > .1, 'direction is actually turning');
  assert.deepEqual(first.sun, [0, 0, 0]);
  assert.deepEqual(turn.sun, [0, 0, 0]);
  assert.ok(shared.uHourLand.value.length() > 0, 'crops and tall grass still receive skylight');
  const blue = sample(.75, .75), moon = sample(1, 0);
  close(moon.dir.distanceTo(MOON), 0, 'moon direction');
  moon.sun.forEach((v, i) => {
    close(v, GROUND_SUN[i] * [MOONLIGHT.r, MOONLIGHT.g, MOONLIGHT.b][i], 'moonlight');
    assert.ok(blue.sun[i] > 0 && blue.sun[i] < v, 'moon rises through blue hour');
  });
  assert.deepEqual(sample(.66, .8976, 0, true).sun, [0, 0, 0]);
  const dawn = sample(.42, 1, 0, true);
  assert.ok(dawn.dir.x > 0);
  assert.deepEqual(dawn.sun, low.sun);
  assert.deepEqual(sample(0, 0), day);
  brush.dispose();
});
