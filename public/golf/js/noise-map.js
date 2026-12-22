// The city's noise lattice as a small texture. hash21 (terrain.js) repeats every 251 cells, so its
// values at whole numbers fit in a table: one lookup replaces the four hashes of every vnoise.
// A material opts in with the define NOISE_MAP and these uniforms, and needs one free texture unit.
// Worth it where a pixel takes dozens of noises, as in the clouds; ground and walls measured no faster.
import * as THREE from 'three';

export const NOISE_CELLS = 251;
const f = Math.fround;
const fract = (x) => f(x - Math.floor(x));

/** hash21 at the whole numbers x, y, in the 32-bit steps the graphics chip takes. */
export function latticeHash(x, y) {
  const wrap = (v) => ((v % NOISE_CELLS) + NOISE_CELLS) % NOISE_CELLS;
  let a = fract(f(wrap(x) * f(123.34))), b = fract(f(wrap(y) * f(456.21)));
  const d = f(f(a * f(a + f(45.32))) + f(b * f(b + f(45.32))));
  a = f(a + d); b = f(b + d);
  return fract(f(a * b));
}

/** Each texel holds its cell's four corners: (0, 0), (1, 0), (0, 1) and (1, 1). */
export function noiseTable() {
  const n = NOISE_CELLS, one = new Uint8Array(n * n), out = new Uint8Array(4 * n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) one[y * n + x] = Math.round(255 * latticeHash(x, y));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const right = (x + 1) % n, down = ((y + 1) % n) * n, at = 4 * (y * n + x);
    out[at] = one[y * n + x]; out[at + 1] = one[y * n + right];
    out[at + 2] = one[down + x]; out[at + 3] = one[down + right];
  }
  return out;
}

let map = null;
/** Uniforms for a material with the define NOISE_MAP; every material shares the one texture. */
export function noiseUniforms() {
  if (!map) {
    const texture = new THREE.DataTexture(noiseTable(), NOISE_CELLS, NOISE_CELLS, THREE.RGBAFormat);
    texture.name = 'noise lattice';
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    map = { tNoise: { value: texture } };
  }
  return map;
}

export const NOISE_LOOKUP_GLSL = /* glsl */ `
uniform sampler2D tNoise;
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = textureLod(tNoise, (i + 0.5) / ${NOISE_CELLS}.0, 0.0);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}`;
