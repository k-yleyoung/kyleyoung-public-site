// What stands round a pond or lake, mirrored in its water: crowns, houses and the dark line of the
// bank. The water shader (scenery.js) marches its reflected ray through the height field of the surrounding block
// that puddles and window glass read already (street-reflections.js), so nothing is drawn a second time and no
// program is added. Where that field is missing (Low and Medium) or ends, the water mirrors the sky alone, as before.
//
// Host contract: include NOISE_GLSL first, declare uHorizon, and spread WATER_BLOCK into the uniforms.
import { PUDDLE_BLOCK } from './street-reflections.js';

const mirror = { value: 1 };

/** The shared uniform objects of the block's height field, which the newest field fills, and the mirror's switch. */
export const WATER_BLOCK = { ...PUDDLE_BLOCK, uWaterMirror: mirror };

/** A device that can't keep up (display-quality.js) gets the sky alone in its water; no program changes. */
export function easeWater(rung) { mirror.value = rung > 0 ? 0 : 1; }

export const WATER_REFLECTION_GLSL = /* glsl */ `
uniform sampler2D tPuddleBlock;
uniform vec4 uPuddleBlock;
uniform float uWaterMirror;
// 'sky' is what the ray shows if nothing stands in its way, 'dist' the distance from the camera to the water.
vec3 waterBlock(vec3 start, vec3 ray, vec3 sky, float dist) {
  float strength = (1. - smoothstep(48., 74., dist)) * step(1e-6, uPuddleBlock.w) * uWaterMirror;
  if (strength <= 0. || ray.y > .93) return sky;
  vec3 light = clamp(uHorizon / .76, vec3(.015), vec3(1.15));
  // What the ray gathers front to back, how much of it still travels on, and how far it runs in the shade of crowns.
  vec3 seen = vec3(0.);
  float left = 1., under = 0.;
  // Close looks by the near bank, wider ones across the water: 1 m to 71 m.
  for (int i = 0; i < 24; i++) {
    float n = float(i), t = 1. + n * (1.1 + .085 * n);
    vec3 p = start + ray * t;
    vec2 uv = (p.xz - uPuddleBlock.xy) * uPuddleBlock.w;
    if (min(min(uv.x, uv.y), min(1. - uv.x, 1. - uv.y)) <= .001 || left < .04) break;
    vec4 site = textureLod(tPuddleBlock, uv, 0.) * 255.;
    if (site.a < .5) continue;
    float h = p.y - (uPuddleBlock.z + site.r * .25), top = site.g * .125;
    // The field ends about here; fade out instead of cutting a crown in half.
    float cover = 1. - smoothstep(58., 74., t);
    vec3 thing;
    if (site.a > 128.) {
      // Shade gathers over the metres of crown overhead: dark in a wood, faint and soft-edged below one tree.
      under = min(1., under + cover * step(h, 0.) * (1.1 + .17 * n) / 16.);
      // Leaf clusters, thinner towards the rim, top and foot of the crown: ripples blur a silhouette.
      float spray = vnoise((p.xz + p.y * vec2(.74, -.31)) * 1.7), soft = .35 + .03 * t;
      cover *= smoothstep(-.1, soft, h) * (1. - smoothstep(top - soft, top + .15, h)) * smoothstep(.18, .5, spray + site.b / 420.);
      thing = mix(vec3(.022, .036, .02), vec3(.15, .2, .085), spray * smoothstep(-.2, 1., h / max(top, .5))) * light;
    } else {
      cover *= smoothstep(-.2, 0., h) * (1. - smoothstep(top - .1, top + .15, h));
      float warm = (site.a - 64.) / 136.;
      vec3 paint = max(vec3(.04), vec3(site.b / 255.) + warm * vec3(.73, -.16, -1.05));
      thing = mix(.6 * paint * paint, vec3(.09, .08, .075), smoothstep(top - .7, top - .45, h)) * light;
    }
    seen += left * cover * thing;
    left *= 1. - cover;
  }
  // Rays that found nothing: low ones meet the far bank, ones that pass below crowns its trunks and undergrowth.
  float bank = max(.8 * under * (1. - smoothstep(.1, .28, ray.y)), 1. - smoothstep(.015, .075, ray.y)) * .85;
  seen += left * mix(sky, vec3(.075, .088, .042) * light, bank);
  return mix(sky, seen, strength);
}
`;
