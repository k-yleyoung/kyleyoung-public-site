// The street references capture several different sky conditions. Strong
// cloud banks use wide transitions so the light stays continuous along a drive.
import { MathUtils, Vector2 } from 'three';

const CLEAR = 0.065;
const CLOUD_BANKS = [
  // Fairview, Grand Drive and the adjoining north survey.
  { x: -143.5, z: -535.1, inner: 165, outer: 590, cover: .98 },
  { x: 182, z: -1290, inner: 535, outer: 1490, cover: .94 },
  { x: 1292.3, z: -2707.6, inner: 470, outer: 1420, cover: .94 },
  // Forest Drive's bright cloud sheet and Butternut's thin cloud bank.
  { x: -237.6, z: 875.9, inner: 72, outer: 285, cover: .89 },
  { x: 2818.7, z: 3502.8, inner: 54, outer: 290, cover: .90 },
];

function chillicothe(course) {
  const origin = course?.origin;
  return course?.version === 2 && origin?.zone === 15 && origin.e === 452450 && origin.n === 4406715;
}

export function cloudCoverAt(course, x, z) {
  if (!chillicothe(course) || !Number.isFinite(x) || !Number.isFinite(z)) return CLEAR;
  let cover = CLEAR;
  for (const bank of CLOUD_BANKS) {
    const fade = 1 - MathUtils.smoothstep(Math.hypot(x - bank.x, z - bank.z), bank.inner, bank.outer);
    cover = Math.max(cover, MathUtils.lerp(CLEAR, bank.cover, fade));
  }
  return cover;
}

/** The same sky conditions feed the sky, scenery light and the projected shadows. */
export function createOutdoorWeather(course) {
  const cover = { value: CLEAR };
  const drift = { value: new Vector2() };
  return {
    cover,
    drift,
    update(x, z, selectedCloud) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      // The regional cloud banks belong to the automatic forecast. A
      // selected sky drives the canopy shade as well as the visible sky.
      cover.value = Number.isFinite(selectedCloud)
        ? MathUtils.clamp(selectedCloud, 0, 1) : cloudCoverAt(course, x, z);
      drift.value.set(x * .00025, z * .00025);
    },
  };
}
