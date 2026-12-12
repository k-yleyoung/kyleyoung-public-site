import * as THREE from 'three';
import { SKY } from './terrain.js';

const GREY_ZENITH = new THREE.Color(0x768291);
const GREY_HORIZON = new THREE.Color(0xaeb9c2);
const RAIN_HAZE = new THREE.Color(0xafbdc6);
const DIFFUSE = new THREE.Color(0.65, 0.70, 0.76);
const NIGHT_ZENITH = new THREE.Color(0x0c182c);
const NIGHT_HORIZON = new THREE.Color(0x2b3d56);
const NIGHT_CLOUD = new THREE.Color(0x253047);
const NIGHT_FOG = new THREE.Color(0x192b40);
const TWILIGHT_HORIZON = new THREE.Color(0xa7696b);
const MOONLIGHT = new THREE.Color(0.069, 0.098, 0.151);
const SKY_FOG_SCALE = 0.85;

export function weatherUniforms() {
  return {
    uSnow: { value: 0 },
    uCloud: { value: 0 },
    uRain: { value: 0 },
    uWetness: { value: 0 },
    uNight: { value: 0 },
    uTwilight: { value: 0 },
    uZenith: { value: SKY.zenith.clone() },
    uHorizon: { value: SKY.horizon.clone() },
    uFogColor: { value: SKY.fog.clone() },
    uFogDensity: { value: SKY.fogDensity },
  };
}

/** Share weather colours across streamed terrain, buildings and reflective surfaces. */
export function applyWeatherLight(uniforms, scene, { cloud, rain, wetness, mist, night = 0, twilight = 0 }) {
  uniforms.uCloud.value = cloud;
  uniforms.uRain.value = rain;
  uniforms.uWetness.value = wetness;
  uniforms.uNight.value = night;
  uniforms.uTwilight.value = twilight;
  uniforms.uZenith.value.copy(SKY.zenith).lerp(GREY_ZENITH, cloud).lerp(NIGHT_ZENITH, night)
    .lerp(NIGHT_CLOUD, night * cloud * 0.42);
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
  return (cloud, night = 0) => {
    uniforms.uSunColor.value.copy(sun).multiplyScalar((1 - cloud * 0.78) * (1 - night * 0.997));
    uniforms.uAmbient.value.copy(ambient).lerp(DIFFUSE, cloud * 0.92).lerp(MOONLIGHT, night);
  };
}
