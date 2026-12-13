import * as THREE from 'three';
import { SKY } from './terrain.js';

const GREY_ZENITH = new THREE.Color(0x768291);
const GREY_HORIZON = new THREE.Color(0xaeb9c2);
const RAIN_HAZE = new THREE.Color(0xafbdc6);
const DIFFUSE = new THREE.Color(0.65, 0.70, 0.76);
const NIGHT_ZENITH = new THREE.Color(0x0c182c);
const NIGHT_HORIZON = new THREE.Color(0x3a5070);
const NIGHT_CLOUD = new THREE.Color(0x253047);
const NIGHT_FOG = new THREE.Color(0x243a56);
const TWILIGHT_HORIZON = new THREE.Color(0xefad8d);
const TWILIGHT_ZENITH = new THREE.Color(0x355687);
const LOW_SUN = new THREE.Color(1.44, .91, .58);
const SKY_FILL = new THREE.Color(.235, .266, .348);

// Retain the survey azimuth in daylight. The sunrise arc runs on the
// opposite side of the sky. Keep the shared forecast clock unchanged.
export function lowSunDirection(out, night, morning = false) {
  const altitude = .105 + (.42 - night) * .63;
  return out.set(morning ? .99 : -.99, altitude, -.139).normalize();
}
const MOONLIGHT = new THREE.Color(0.17, 0.22, 0.32); // brighter local nights
const SKY_FOG_SCALE = 0.85;

export function weatherUniforms() {
  return {
    uSnow: { value: 0 },
    uCloud: { value: 0 },
    uRain: { value: 0 },
    uWetness: { value: 0 },
    uNight: { value: 0 },
    uTwilight: { value: 0 },
    uLowSun: { value: new THREE.Vector3(-.99,.105,-.139).normalize() },
    uZenith: { value: SKY.zenith.clone() },
    uHorizon: { value: SKY.horizon.clone() },
    uFogColor: { value: SKY.fog.clone() },
    uFogDensity: { value: SKY.fogDensity },
  };
}

/** Share weather colours across streamed terrain, buildings and reflective surfaces. */
export function applyWeatherLight(uniforms, scene, { cloud, rain, wetness, mist, night = 0, twilight = 0, morning = false }) {
  uniforms.uCloud.value = cloud;
  uniforms.uRain.value = rain;
  uniforms.uWetness.value = wetness;
  uniforms.uNight.value = night;
  uniforms.uTwilight.value = twilight;
  lowSunDirection(uniforms.uLowSun.value, night, morning);
  uniforms.uZenith.value.copy(SKY.zenith).lerp(GREY_ZENITH, cloud).lerp(NIGHT_ZENITH, night)
    .lerp(NIGHT_CLOUD, night * cloud * 0.42).lerp(TWILIGHT_ZENITH, twilight * (.89 - .65 * cloud));
  uniforms.uHorizon.value.copy(SKY.horizon).lerp(GREY_HORIZON, cloud).lerp(NIGHT_HORIZON, night)
    .lerp(TWILIGHT_HORIZON, twilight * (0.69 - 0.44 * cloud));
  uniforms.uFogColor.value.copy(SKY.fog).lerp(RAIN_HAZE, cloud).lerp(NIGHT_FOG, night)
    .lerp(TWILIGHT_HORIZON, twilight * (0.35 - 0.21 * cloud));
  uniforms.uFogDensity.value = SKY.fogDensity * (1 + cloud * 0.78 + mist * 3.4);
  if (scene.background?.isColor) scene.background.copy(uniforms.uFogColor.value);
  if (scene.fog?.isFogExp2) {
    scene.fog.color.copy(uniforms.uFogColor.value);
    scene.fog.density = uniforms.uFogDensity.value * SKY_FOG_SCALE;
  }
}

/** Two custom pavement shaders have different dry diffuse/direct strengths. */
export function weatherSurfaceLight(uniforms) {
  if (!uniforms.uAmbient || !uniforms.uSunColor) return () => {};
  const sun = uniforms.uSunColor.value.clone();
  const ambient = uniforms.uAmbient.value.clone();
  return (cloud, night = 0, twilight = 0) => {
    uniforms.uSunColor.value.copy(sun).multiplyScalar((1 - cloud * 0.78) * (1 - night * 0.997));
    uniforms.uAmbient.value.copy(ambient).lerp(DIFFUSE, cloud * 0.92).lerp(MOONLIGHT, night);
    const amber = twilight * (1 - .9 * cloud);
    const light = uniforms.uSunColor.value;
    light.r *= 1 + (LOW_SUN.r - 1) * amber;
    light.g *= 1 + (LOW_SUN.g - 1) * amber;
    light.b *= 1 + (LOW_SUN.b - 1) * amber;
    uniforms.uAmbient.value.lerp(SKY_FILL, amber * .65);
  };
}

// The compact WebGPU shadow map and the directional light turn together.
// Never put the shadow camera below the ground after the disc sets.
export function directSun(out, daylight, low, twilight = 0) {
  out.copy(daylight).lerp(low, twilight);
  out.y = Math.max(.09, out.y);
  return out.normalize();
}
