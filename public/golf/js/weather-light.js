import * as THREE from 'three';
import { GROUND_AMBIENT, GROUND_SUN, SKY, sunDirection } from './terrain.js';
import { FOG_FACTOR_GLSL } from './gfx-post.js';
import { finishSkyLight, ringMean, skyLight, skyUniforms } from './gfx-sky.js';
import { townGlow } from './gfx-environment.js';
import { clearDayLight } from './photo-light.js';
import { MOON, MOONLIGHT, hourLight, lowSun } from './hour-light.js';
import { skySun, weatherFraction } from './gfx-atmosphere.js';

const GREY_ZENITH = new THREE.Color(0x768291);
const GREY_HORIZON = new THREE.Color(0xaeb9c2);
const RAIN_HAZE = new THREE.Color(0xafbdc6);
const DIFFUSE = new THREE.Color(0.65, 0.70, 0.76);
const NIGHT_ZENITH = new THREE.Color(0x0c182c);
const NIGHT_HORIZON = new THREE.Color(0x3a5070);
const NIGHT_CLOUD = new THREE.Color(0x253047);
const NIGHT_FOG = new THREE.Color(0x243a56);
const TWILIGHT_HORIZON = new THREE.Color(0xefad8d);
// Out of doors at night: the sky's own faint light, and what the full moon adds on a face turned to it.
const NIGHT_SKY = new THREE.Color(0.12, 0.16, 0.25);
// A wall sees half of that sky: its share of the light it has at noon.
const NIGHT_SHARE = [.15, .2, .277];

// Retain the survey azimuth in daylight. The sunrise arc runs on the
// opposite side of the sky. Keep the shared forecast clock unchanged.
export const lowSunDirection = lowSun;
const SKY_FOG_SCALE = 0.85;
// Ground fog per metre (squared, terrain.js aerialHaze) that rain, mist and snow build on.
const WEATHER_FOG = 0.00088;

// three's own materials (cars, people, aircraft) stand in the same clear air as the city's shaders.
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment
  .replace('float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )', `vec3 fogFactor = ${FOG_FACTOR_GLSL}`);

export function weatherUniforms() {
  const sky = skyUniforms();
  sky.uGfxLand.value.copy(farGround.noon);
  return {
    uSnow: { value: 0 },
    uCloud: { value: 0 },
    uRain: { value: 0 },
    uWetness: { value: 0 },
    uNight: { value: 0 },
    uTwilight: { value: 0 },
    uLowSun: { value: lowSun(new THREE.Vector3(), 0) },
    // Where the light comes from: the sun, or the moon once the sun has gone. The rest is the hour
    // (hour-light.js) relative to a clear noon, without the clouds: direct light on a face turned to it,
    // skylight on a wall, and both together on level land.
    uSunDir: { value: sunDirection() },
    uHourSun: { value: new THREE.Vector3(1, 1, 1) },
    uHourSky: { value: new THREE.Vector3(1, 1, 1) },
    uHourLand: { value: new THREE.Vector3(1, 1, 1) },
    uZenith: { value: SKY.zenith.clone() },
    uHorizon: { value: SKY.horizon.clone() },
    uFogColor: { value: SKY.fog.clone() },
    uFogDensity: { value: SKY.fogDensity },
    // Light out of doors relative to a clear noon, for paint that is tuned to noon (the water towers).
    uOutdoorTint: { value: new THREE.Color(1, 1, 1) },
    // Physically based sky, calibrated to the palette above (gfx-sky.js).
    ...sky,
  };
}

const horizonFog = new THREE.Color(), scratch = new THREE.Color(), noonSun = sunDirection();
const CHANNELS = ['r', 'g', 'b'], SUN_KEYS = ['sunR', 'sunG', 'sunB'], SKY_KEYS = ['skyR', 'skyG', 'skyB'];
const farGround = levelGround();
const forecast = { cloud: 0, rain: 0, mist: 0, night: 0, twilight: 0 };
const skyResult = { zenith: [0, 0, 0], horizon: [0, 0, 0], fog: [0, 0, 0], dusk: 0 };

function setLand(out) {
  out.copy(farGround.uAmbient.value).add(farGround.uSunColor.value);
  return out;
}

/** Share weather colours across streamed terrain, buildings and reflective surfaces. */
export function applyWeatherLight(uniforms, scene, weather) {
  const cloud = forecast.cloud = weatherFraction(weather?.cloud);
  const rain = forecast.rain = weatherFraction(weather?.rain);
  const mist = forecast.mist = weatherFraction(weather?.mist);
  const night = forecast.night = weatherFraction(weather?.night);
  const twilight = forecast.twilight = weatherFraction(weather?.twilight);
  const foul = THREE.MathUtils.smoothstep(Math.max(3 * rain, 8 * mist), 0, 1);
  uniforms.uCloud.value = cloud;
  uniforms.uRain.value = rain;
  uniforms.uWetness.value = weatherFraction(weather?.wetness ?? rain);
  if (uniforms.uSnow) uniforms.uSnow.value = weatherFraction(weather?.snow);
  uniforms.uNight.value = night;
  uniforms.uTwilight.value = twilight;
  lowSun(uniforms.uLowSun.value, night, weather?.morning);
  const hour = hourLight(night, twilight);
  if (uniforms.uSunDir) directSun(uniforms.uSunDir.value, noonSun, uniforms.uLowSun.value, twilight, night);
  // Tall grass and crops already apply cloud cover. Give them the same open-sky
  // ratio as the ground shader, including the absolute (not albedo-scaled) moonlight.
  farGround.setCloud(0, night, twilight);
  const open = setLand(scratch), noon = farGround.noon;
  uniforms.uHourLand?.value.set(open.r / noon.r, open.g / noon.g, open.b / noon.b);
  // In the shade a clear day's walls are darkened by their photographed contrast (photo-light.js), which fades with a lower sun.
  const wall = .62 + .38 * (1 - night) * (1 - twilight);
  for (let i = 0; i < 3; i++) {
    const shaded = hour[SKY_KEYS[i]] * wall;
    uniforms.uHourSun?.value.setComponent(i, hour[SUN_KEYS[i]] + MOONLIGHT[CHANNELS[i]] * hour.moon);
    uniforms.uHourSky?.value.setComponent(i, shaded + (NIGHT_SHARE[i] - shaded) * hour.dark);
  }
  // The palette under cloud, and at night; the clear sky by day and at dusk is the scattered one (gfx-sky.js).
  const clear = (1 - cloud) * hour.clear;
  const amber = hour.golden * .22 * cloud;
  const nightfall = 1 - (1 - night) * (1 - hour.dark);
  uniforms.uZenith.value.copy(SKY.zenith).lerp(GREY_ZENITH, cloud).lerp(NIGHT_ZENITH, nightfall).lerp(NIGHT_CLOUD, night * cloud * 0.42);
  uniforms.uHorizon.value.copy(SKY.horizon).lerp(GREY_HORIZON, cloud).lerp(NIGHT_HORIZON, nightfall).lerp(TWILIGHT_HORIZON, amber);
  uniforms.uFogColor.value.copy(SKY.fog).lerp(RAIN_HAZE, cloud).lerp(NIGHT_FOG, nightfall).lerp(TWILIGHT_HORIZON, amber * .5);
  if (uniforms.uGfxSun) {
    const sky = skyLight(uniforms, forecast, uniforms.uLowSun.value, null, skyResult);
    const calibrated = !night && !twilight && !cloud && !rain && !mist;
    if (!calibrated) {
      uniforms.uZenith.value.lerp(scratch.fromArray(sky.zenith), clear);
      uniforms.uHorizon.value.lerp(scratch.fromArray(sky.horizon), clear);
    }
    // Without rain or mist the haze is the sky itself where it touches the land, town glow included (gfx-sky.js main).
    const glow = sky.dusk * (0.6 + 1.3 * cloud + 0.8 * rain);
    const low = uniforms.uHorizon.value;
    if (!calibrated && foul < 1) {
      const ring = uniforms.uGfxFogRing.value;
      horizonFog.r = ringMean(ring, 'x', clear, (1 - clear) * low.r + .024 * glow);
      horizonFog.g = ringMean(ring, 'y', clear, (1 - clear) * low.g + .018 * glow);
      horizonFog.b = ringMean(ring, 'z', clear, (1 - clear) * low.b + .014 * glow);
      uniforms.uFogColor.value.lerp(horizonFog, 1 - foul);
    }
    finishSkyLight(uniforms, clear);
    uniforms.uGfxCloud.value = cloud;
    townGlow(uniforms.uGfxGlow.value, forecast);
  }
  if (cloud) farGround.setCloud(cloud, night, twilight);
  const land = setLand(uniforms.uGfxLand?.value ?? scratch);
  uniforms.uOutdoorTint?.value.setRGB(land.r / noon.r, land.g / noon.g, land.b / noon.b, THREE.LinearSRGBColorSpace);
  // Dry cloud thickens the air a little; rain, mist and snow bring the fog.
  uniforms.uFogDensity.value = WEATHER_FOG * (.35 * cloud * (1 - foul) + foul * (1 + cloud * 0.78 + mist * 3.4));
  if (scene?.background?.isColor) scene.background.copy(uniforms.uFogColor.value);
  if (scene?.fog?.isFogExp2) {
    scene.fog.color.copy(uniforms.uFogColor.value);
    scene.fog.density = uniforms.uFogDensity.value * SKY_FOG_SCALE;
  }
}

/**
 * The sun and sky of one material (ground, roads and leaves each have their own dry strengths)
 * in this weather. A clear day has the photographed contrast between the two (photo-light.js),
 * from the start: pages that never set the weather show it too.
 */
export function weatherSurfaceLight(uniforms) {
  if (!uniforms.uAmbient || !uniforms.uSunColor) return () => {};
  const sun = uniforms.uSunColor.value.clone(), ambient = uniforms.uAmbient.value.clone();
  const up = sunDirection().y;
  clearDayLight(uniforms.uSunColor.value, uniforms.uAmbient.value, up, 1);
  // The clear-day transfer is linear in ambient and clear fraction. Cache the
  // two endpoints so updating the weather needs no temporary colours or arrays.
  const extra = uniforms.uSunColor.value.clone().sub(sun);
  const lost = ambient.clone().sub(uniforms.uAmbient.value);
  const grey = ambient.clone().lerp(DIFFUSE, .92), overcast = grey.clone(), gain = new THREE.Color(0, 0, 0);
  clearDayLight(gain, overcast, up, 1);
  const greyLost = grey.clone().sub(overcast);
  return (cloud, night = 0, twilight = 0) => {
    cloud = weatherFraction(cloud);
    const light = uniforms.uSunColor.value, sky = uniforms.uAmbient.value.copy(ambient).lerp(grey, cloud);
    // Then the hour (hour-light.js): cloud lets the sun's share through and evens out its colours.
    const hour = hourLight(night, twilight), open = 1 - cloud * 0.78, even = .7 * cloud;
    const moon = hour.moon * (1 - .9 * cloud) * hour.ground;
    for (let i = 0; i < 3; i++) {
      const c = CHANNELS[i], direct = hour[SUN_KEYS[i]], fill = hour[SKY_KEYS[i]];
      light[c] = sun[c] * open + (extra[c] + (gain[c] - extra[c]) * cloud) * (1 - cloud);
      sky[c] -= (lost[c] + (greyLost[c] - lost[c]) * cloud) * (1 - cloud);
      light[c] *= hour.ground * (direct + (hour.sunG - direct) * even);
      sky[c] *= fill + (hour.skyG - fill) * even;
      sky[c] += (NIGHT_SKY[c] - sky[c]) * hour.dark;
      light[c] += MOONLIGHT[c] * moon;
    }
  };
}

/** Level land in the light of the ground shader, for the sky dome's far view. */
function levelGround() {
  const light = { uSunColor: { value: new THREE.Color(...GROUND_SUN) }, uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) } };
  const setCloud = weatherSurfaceLight(light); // which also brings the light of a clear noon
  return { ...light, setCloud, noon: light.uSunColor.value.clone().add(light.uAmbient.value) };
}

// The compact WebGPU shadow map and the directional light turn together.
// Never put the shadow camera below the ground after the disc sets.
export function directSun(out, daylight, low, twilight = 0, night = 0) {
  const dark = hourLight(night, twilight).dark;
  if (dark >= .15) return out.copy(MOON);
  skySun(out, daylight, low, night, twilight);
  out.y = Math.max(.09, out.y);
  out.normalize();
  return dark > 0 ? out.lerp(MOON, dark / .15).normalize() : out;
}
