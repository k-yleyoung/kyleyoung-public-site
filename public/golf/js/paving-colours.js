// The colour of every paved surface: streets, lots, drives, walks and kerbs, on every quality level.
// Measured on 392 sunny street photos of 2023-26 that show the roadway beside a lawn, with the camera
// grade (gfx-post.js) undone and divided by the clear-day light on level ground (photo-light.js); the
// light survey's 40 photos give the same. Medians: concrete .62 .54 .44, worn chip seal .57 .52 .43,
// asphalt .30 .26 .22 (dark, sound) to .49 .46 .38 (bleached), gravel .51 .45 .40.
// The numbers here are a little off those where the stones, stains and wear of a material shift its mean.
// Linear rgb. Numbers only, no picture data. Tools: local/next/roads (ratio.py, fit.py, swatch.py).
export const PAVING = Object.freeze({
  asphaltNew: [0.138, 0.124, 0.110], // a street laid a few summers ago: tone 0 of road-tones.js, black in its first year
  asphaltOld: [0.506, 0.438, 0.362], // bleached to the bare stone: tone 1
  concrete: [0.616, 0.538, 0.435],
  sealDark: [0.262, 0.238, 0.205], // chip seal with its binder
  sealBare: [0.570, 0.520, 0.433], // and without: pale limestone
  gravel: [0.520, 0.462, 0.400],
  countyGravel: [0.500, 0.450, 0.390],
});
/** Asphalt of a lot or a drive nobody dated: the town's usual tan-grey, tone 0.5. */
export const LOT_ASPHALT = Object.freeze(PAVING.asphaltNew.map((v, i) => +((v + PAVING.asphaltOld[i]) / 2).toFixed(3)));

// The building material has its own, brighter light and carries survey tints per vertex. These bring the
// tints to the photos: concrete slabs and kerbs, asphalt, gravel.
const KIT = { concrete: [1.25, 1.17, 1.11], asphalt: [1.62, 1.62, 1.62], gravel: [1.04, 1.04, 1.15] };
export const paveVec = (v) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`;
/** pavedBase(tint, material id): 21 drive slab, 22 asphalt, 23 gravel, 24 walk slab; kerbs (12) in the street kit only. */
export const PAVED_BASE_GLSL = /* glsl */ `
vec3 pavedBase(vec3 tint, int m) {
  if (m == 21 || m == 24) return tint * ${paveVec(KIT.concrete)};
  // Survey tints for asphalt are neutral or cold greys; in the photos it all weathers tan.
  if (m == 22) return mix(tint, dot(tint, vec3(0.3, 0.6, 0.1)) * vec3(1.13, 1.0, 0.84), 0.85) * ${paveVec(KIT.asphalt)};
  if (m == 23) return tint * ${paveVec(KIT.gravel)};
  #ifdef STREET_PAVING
  if (m == 12) return tint * ${paveVec(KIT.concrete)};
  #endif
  return tint;
}`;
