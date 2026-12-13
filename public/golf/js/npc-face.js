// A townsperson's face, from their street seed, physique (npc-wardrobe.js) and skin tone index
// (people.js LOOKS.skin, 0 lightest .. 5 darkest). Pure: no DOM, no three.js, no clock.
//
// morph (each -1..1) reshapes the portrait head in person-material.js (head frame, aBody):
//   jaw        narrow, tapering .. broad and square, with a longer chin
//   nose       small and short .. long, high-bridged and broad at the wings
//   fullness   lean, hollow below the cheekbones .. full cheeks, jowls and a soft chin
//   structure  soft .. strong brow ridge, high cheekbones and a projecting chin
import { mix32 } from './npc-wardrobe.js';

const unit = (h, shift) => ((h >>> shift) & 255) / 255;
const clamp = (v) => Math.min(1, Math.max(-1, v));
// About normal, sd 1, from three bytes.
const normal = (h, g, shift) => (unit(h, shift) + unit(g, shift) + unit(h ^ g, (shift + 8) & 31) - 1.5) * 2;

// Eye colours (sRGB): blue, grey-blue, green, hazel, light brown, dark brown.
export const IRIS = Object.freeze([0x5b7fa6, 0x7d8a96, 0x5f7a4c, 0x7a6236, 0x6b4425, 0x3a2414]);

/** Face genes for a civilian. `out` is reused when given. */
export function faceGenes(seed, body, skin = 2, out = {}) {
  const h = mix32((seed ^ 0x68e31da4) >>> 0), g = mix32(h);
  const female = !!body?.female, older = !!body?.older, type = body?.type ?? 'average';
  const heavy = type === 'heavy', slim = type === 'slim', strong = type === 'muscular';
  const light = skin <= 2;
  const morph = out.morph ?? (out.morph = [0, 0, 0, 0]);
  morph[0] = clamp((female ? -.45 : .3) + (strong ? .25 : 0) + .4 * normal(h, g, 0));
  morph[1] = clamp((female ? -.3 : .12) + (older ? .25 : 0) + .4 * normal(h, g, 8));
  morph[2] = clamp((heavy ? .5 + .4 * unit(g, 3) : slim ? -.55 : strong ? -.2 : 0) + (older ? .12 : 0) + .25 * normal(h, g, 16));
  morph[3] = clamp((female ? -.25 : .2) + (slim ? .2 : heavy ? -.15 : 0) + .4 * normal(h, g, 24));
  // Light eyes are mostly found with lighter skin.
  const e = unit(g, 5);
  out.iris = light ? IRIS[e < .3 ? 0 : e < .4 ? 1 : e < .52 ? 2 : e < .7 ? 3 : e < .85 ? 4 : 5]
    : IRIS[e < .06 ? 3 : e < .4 ? 4 : 5];
  // Flushed cheeks and nose; freckles on fair skin; spots and greying with age.
  out.flush = (light ? .08 + .2 * unit(h, 11) : .03) + (older ? .08 : 0) + (heavy ? .06 : 0);
  out.freckles = skin <= 1 && unit(g, 13) < .32 ? .35 + .65 * unit(h, 19) : 0;
  out.grey = older ? 1 : (body?.age ?? 0) > .25 ? .35 * unit(g, 9) : 0;
  out.brow = (female ? .7 : 1.05) + .35 * unit(h, 21);
  return out;
}
