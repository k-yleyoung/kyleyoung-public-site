// How bright rain and snow in the air are at a point: daylight by the hour, and the street lamps and headlights at night.
// `particleLight(point)` in a vertex shader; the material needs `defines: { WEATHER_LIGHTING: 1 }` and the view's
// weather uniforms (view.textures.weatherUniforms), or everything is lit as by day.
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';

export const PARTICLE_LIGHT_GLSL = /* glsl */ `
varying vec3 vExposure;
#ifdef WEATHER_LIGHTING
uniform float uNight;
${STREET_LIGHT_GLSL}
${HEADLIGHT_GLSL}
vec3 particleLight(vec3 point) {
  vec3 exposure = vec3(mix(1.0, 0.18, uNight));
  if (uHeadlightCount > 0 || uStreetNight > 0.001) {
    vec3 eye = cameraPosition - point;
    vec3 viewer = eye * inversesqrt(max(0.001, dot(eye, eye)));
    vec3 lamps = streetLightAt(point, vec3(0.0, 1.0, 0.0)) + headlightAt(point, viewer);
    exposure += lamps * mix(0.16, 0.88, uNight);
  }
  return exposure;
}
#else
vec3 particleLight(vec3 point) { return vec3(1.0); }
#endif
`;
