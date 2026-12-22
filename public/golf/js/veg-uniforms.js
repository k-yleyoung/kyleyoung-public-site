// Uniforms shared by every vegetation material: trees, hedges, lawns, tall grass and crops.
// One object per page so the weather wind and the season reach all of them at once.
import * as THREE from 'three';
import { pageSeason, seasonState, weatherPhase } from './veg-season.js';

let shared = null;

/**
 * uVegWind   x, z direction (unit), speed m/s, gust 0..1
 * uVegSeason phase 0..4 (after snow), deciduous leaf 0..1, lawn green 0..1, snow 0..1
 * uVegTime   seconds
 * uVegPush   x, z, radius, strength of the nearest mover (the player or their car)
 */
export function vegUniforms() {
  if (shared) return shared;
  const phase = pageSeason();
  shared = {
    uVegWind: { value: new THREE.Vector4(0.97, 0.24, 1.6, 0.3) },
    uVegSeason: { value: new THREE.Vector4(phase, 1, 1, 0) },
    uVegTime: { value: 0 },
    uVegPush: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  shared.calendar = phase;
  applySeason(0);
  return shared;
}

/** Set the calendar phase (or season name through veg-season.resolveSeason). */
export function setVegCalendar(phase) {
  const u = vegUniforms();
  if (Number.isFinite(phase)) u.calendar = ((phase % 4) + 4) % 4;
  applySeason(u.uVegSeason.value.w);
}

/** Recompute the season vector, letting snow cover pull the look toward winter. */
export function applySeason(snow = 0) {
  const u = shared ?? vegUniforms();
  const phase = weatherPhase(u.calendar, snow);
  const state = seasonState(phase);
  u.uVegSeason.value.set(phase, state.leaf, state.grass, snow);
  return state;
}

/** Weather wind in m/s, as the street forecast gives it (windX east, windZ south). */
export function setVegWind(windX = 0, windZ = 0) {
  const u = vegUniforms();
  const speed = Math.hypot(windX, windZ);
  const v = u.uVegWind.value;
  if (speed > 1e-3) v.set(windX / speed, windZ / speed, speed, Math.min(1, speed / 9));
  else v.set(v.x, v.y, 0, 0);
}

export const VEG_SEASON_GLSL = /* glsl */ `
uniform vec4 uVegSeason;
uniform vec4 uVegWind;
uniform float uVegTime;
// Per-tree season from the shared phase. timing 0 early .. 1 late.
vec4 vegSeasonAt(float timing) {
  float p = uVegSeason.x - (timing - .5) * .22;
  float leaf = smoothstep(.1, .62, p) * (1. - smoothstep(2.5, 2.98, p));
  float turn = smoothstep(2.02, 2.5, p);
  float bloom = smoothstep(-.02, .1, p) * (1. - smoothstep(.38, .55, p));
  float fresh = smoothstep(.12, .4, p) * (1. - smoothstep(.85, 1.3, p));
  return vec4(leaf, turn, bloom, fresh);
}
// Gusts travel downwind across town, so neighbouring trees move together. Three waves of about 10, 6
// and 4 seconds ride on a slow swell that stretches and squeezes them, so the pattern does not come round again.
float vegGust(vec2 world) {
  float along = dot(world, uVegWind.xy), across = dot(world, vec2(-uVegWind.y, uVegWind.x));
  float t = uVegTime;
  float swell = 1.9 * sin(t * .083 + across * .013) + 1.3 * sin(t * .0371 - along * .004);
  return .52 + .23 * sin(t * .63 - along * .045 + swell) + .15 * sin(t * 1.03 - along * .07 + across * .031 + 4.1)
    + .12 * sin(t * 1.71 - along * .11 + 1.3 - swell);
}
`;
