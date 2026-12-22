// Clear-day light measured on 40 sunny street photos of Chillicothe (30 from 2026, the rest from
// 2008, 2013, 2023 and 2025), against the game from the same viewpoints. Hand-marked patches of one
// kind of surface, camera grade undone (gfx-post.js), medians over the photos; every number is
// scene light. Pure data: no DOM, no three.js. Tools and tables: local/next/light.

/** What a cast shadow leaves of a sunlit lawn: a twelfth of the light, bluer than the sun (12 photos). */
export const CAST_SHADE = Object.freeze([.079, .104, .153]);

/**
 * White siding: the building material's own light (houses.js) times these gives the photographed walls.
 * In the photos a wall in shade has a third of the light of one in the sun, and is bluer; a
 * face turned to the sun outshines the lawn in front of it twice over (20 walls).
 */
export const WALL_SUN = Object.freeze([1.32, 1.34, 1.38]);
export const WALL_SHADE = Object.freeze([.66, .75, .83]);
const rgb = v => `vec3(${v.map(x => x.toFixed(3)).join(', ')})`;
/**
 * That balance for the building material, on every quality level: a factor on its light. Only walls
 * have it, because only that material calls it: cars, aircraft and people keep the light they have.
 * A wall the sun only grazes counts as shaded: at 66 degrees a 0.4 m eave shades a whole storey of it.
 * `open`: how much sun gets past the tree crowns (canopySun); `clear`: 1 on a clear day, 0 under
 * cloud, at golden hour and at night. Roofs and paving are too level to take part.
 */
export const WALL_LIGHT_GLSL = /* glsl */ `
vec3 photoWall(vec3 N, float ndl, float open, float clear) {
  float steep = 1.0 - smoothstep(0.5, 0.85, abs(N.y));
  float lit = smoothstep(0.12, 0.3, ndl) * open;
  return mix(vec3(1.0), mix(${rgb(WALL_SHADE)}, ${rgb(WALL_SUN)}, lit), steep * clear);
}`;

/** Share of the skylight that the ground, road and leaf materials keep on a clear day (red, green, blue). */
export const CLEAR_SKY_SHARE = Object.freeze([.66, .68, .8]);
/**
 * How much of the rest the sun takes over. Under half: relief, crowns and grain already hold back
 * skylight in the materials, and rendered lawns and roads are to keep the brightness they had.
 */
export const SUN_TAKES = .4;

/**
 * Deeper contrast between sun and sky for one material's clear-day light, in place, at the same
 * brightness of sunlit ground (`up`: sine of the sun's elevation). `clear` runs from 0 (cloud, dusk, night: the material's own light) to 1.
 */
export function clearDayLight(sun, ambient, up, clear) {
  if (!(clear > 0)) return;
  for (const [i, c] of ['r', 'g', 'b'].entries()) {
    const lost = ambient[c] * (1 - CLEAR_SKY_SHARE[i]) * clear;
    ambient[c] -= lost;
    sun[c] += SUN_TAKES * lost / up;
  }
}
