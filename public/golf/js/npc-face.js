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

const ease = t => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

// Expressions use the same clock as the hands and head. No random rolls or
// per-frame integration, so the face stays in sync across camera cuts.
export function expression(out, seed, t, speaking, attention, traits) {
  const anim = traits?.anim;
  const hurt = anim === 'stagger' || anim === 'cower';
  const startled = anim === 'gawk' || anim === 'hands-up' || anim === 'flee';
  const alert = anim === 'watch-traffic' || anim === 'sidestep';
  const greeting = !hurt && !startled && !alert ? ease(traits?.greeting || 0) : 0;
  const listen = traits?.listening || 0;
  const read = traits?.reading || 0;
  const moving = t > 0;
  const phrase = !moving || !speaking ? 0 : typeof speaking === 'number' ? speaking : ease((Math.sin(1.27*t)+.26)*1.52);
  const sound = phrase * (.49 + .28*Math.sin(17.2*t) + .21*Math.cos(25.3*t));
  out.jaw = sound > .08 ? sound : 0;
  out.smile = hurt ? -.55 : startled ? -.38 : Math.min(1,
    greeting * (.76 + .03 * (seed & 7)) + .44 * listen + .19 * phrase);
  out.brow = hurt ? -.86 : startled ? .92 : alert ? -.31 :
    .47 * greeting + .61 * listen + .52 * sound - .15 * read;

  // Most blinks close faster than they open. A smile lifts the lower lid.
  const period = 3.71 + ((seed * 19) % 41) * .047;
  const age = (t + ((seed * 37) % 97) * .071 + 1.1) % period;
  const blink = !moving ? 0 : age < .074 ? ease(age / .074) : 1 - ease((age - .074) / .109);
  const squint = anim === 'down' ? .96 : hurt ? .54 : .14 * Math.max(0, out.smile) +
    .13 * (traits?.rain || 0) + .07 * read;
  out.shut = Math.min(.975, squint + (.968 - squint) * blink);

  // Fixate between quick eye movements. With a phone held up, follow the
  // screen until the person looks away. Don't add eye motion to a still pose.
  const fix = t * (anim === 'chat' || speaking ? 1.54 : .817) + (seed % 193)*.527;
  const n = Math.floor(fix), f = ease((fix-n)*10);
  const wander = 1 - .61 * Math.max(read, listen, greeting, Math.abs(attention));
  out.dx = moving ? .00127 * wander * ((1-f)*Math.sin(n*4.91) + f*Math.sin((n+1)*4.91))
    + .00155 * attention + .00048 * read : 0;
  out.dy = moving ? .00042 * wander * ((1-f)*Math.cos(n*8.16) + f*Math.cos((n+1)*8.16)) - .00135 * read : 0;
  return out;
}
