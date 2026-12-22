// Who a townsperson is and what they wear, from their stable street seed. Pure: no DOM, no
// three.js, no clock. Every client derives the same body and clothes from the same pedestrian id,
// so nothing here travels over the network. Proportions follow adult US anthropometry; clothing
// follows what people wear around Chillicothe, Missouri: jeans and boots, tees, flannel, canvas
// work jackets and hoodies, generic farm and seed caps, scrubs by the hospital and business
// casual around the courthouse square. No brand names or logos anywhere.

/** Fabric codes read by person-material.js (aCloth.x). */
export const FABRIC = Object.freeze({
  PLAIN: 0, FLANNEL: 1, DENIM: 2, CANVAS: 3, FLEECE: 4, NYLON: 5, JERSEY: 6, SCRUBS: 7, TWILL: 8, OXFORD: 9,
  TRUCKER: 10, SEED_CAP: 11, HIVIS: 12, CAMO: 13, PRINT: 14,
});
/** Flags added to a fabric code: sleeve ends above the elbow; sleeve runs to the wrist; bare skin. */
export const SHORT_SLEEVE = 32, LONG_SLEEVE = 64, BARE = 96, CREW_SOCKS = 1;

/** Outer layers, as StreetOutfits cuts: hoodie, zip jacket, field vest, canvas work jacket. */
export const OUTER = Object.freeze({ NONE: -1, HOODIE: 0, JACKET: 1, VEST: 2, CHORE: 3 });

// Sewn details for exposed shirts. Polos already have their short placket on the torso.
export const SHIRT_CUT = Object.freeze({ PLAIN: -1, BUTTON: 0, SCRUB: 1, SPORT: 2 });

// Places that change what people wear (world metres, roam frame).
const SQUARE = [198.4, 1690.2]; // Livingston County Courthouse
const HOSPITALS = [[374.7, -871.3], [203, -914]]; // Hedrick Medical Center, county health centre

const TEES = [0xa8312c, 0x2c4f9e, 0x1f2a44, 0x8d8f92, 0xe6e4de, 0x2c2d31, 0x2f5a3a, 0x5e2329, 0x7ea6cf, 0xc99a2e, 0x2f7d3e, 0x6b6e73];
const FLANNELS = [0xa3262a, 0x2e5a3c, 0x2c4a78, 0x6b4a2e, 0x5b5f63, 0x8c2f2a];
const HIVIS = [0xc7e23a, 0xf06b1f];
const OXFORDS = [0xa9c2de, 0xe9e7e1, 0xb3a9cc, 0xd9b0b5, 0x9fb6d0, 0xdcd6c6];
const POLOS = [0x1f2a44, 0xe6e4de, 0x5e2329, 0x2f5a3a, 0x8d8f92, 0x2c4f9e];
const SCRUBS = [0x7fa6c9, 0x2a3a5e, 0x2c7c82, 0x355e48, 0x6a2b3b, 0x232428, 0x2f8fa3];
const JEANS = [0x3c5578, 0x6683a6, 0x26344d, 0x4a6488, 0x232427];
const WORK_PANTS = [0x9c8a67, 0x5e4a36, 0x5f6164, 0x4f5139];
const SLACKS = [0xa8946c, 0x5d5f63, 0x2b3246, 0x3a3c40, 0x8e8068];
const SHORTS = [0x222326, 0x9a8865, 0x24304a, 0x6b6e72, 0x4d6a92];
const SUNDRESSES = [0x2a3a5e, 0xe9dfc8, 0xd9a441, 0xb4483f, 0x3f6f63, 0x8fb0cc, 0xc98a94];
const SKIRTS = [0x4a6488, 0x9c8a67, 0x2b3246, 0x6b2f38, 0x5a6b4c];
const LEGGINGS = [0x1c1d20, 0x2a2c33];
const DUCK = [0x8a6438, 0x5d5c3a, 0x2a2826, 0x2a3346, 0x77736a, 0x7a5532];
const HOODIES = [0x7f8287, 0x26272a, 0x24304a, 0x5b2430, 0x2f4a36, 0x2f7a44, 0x8a2a2a];
const JACKETS = [0x24304a, 0x1f2023, 0x8a2a2a, 0x4f5358, 0x2c4f9e, 0x3d4a36];
const CAPS = [0xa89470, 0x1f2a44, 0x9e2b2a, 0x222326, 0x2f6a3a, 0x5a4532, 0xd9611e, 0x6e7276];
const BOOTS = [0x8a5f36, 0x4f3624, 0x2a2420, 0x6e4a2c];
const TRAINERS = [0xd8d6cf, 0x7b7e84, 0x25262a, 0x2a3346, 0xc9c4b8];
const LEATHER = [0x4a3426, 0x231f1d, 0x5a3e2a];

/** A second, independent stream of bits from a street seed. */
export function mix32(n) {
  n = Math.imul((n >>> 0) ^ 0x5bd1e995, 0x27d4eb2d);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  return (n ^ (n >>> 13)) >>> 0;
}

const unit = (h, shift) => ((h >>> shift) & 255) / 255;
const pick = (list, h, shift) => list[((h >>> shift) & 1023) % list.length];
const near = ([x0, z0], x, z, r) => (x - x0) ** 2 + (z - z0) ** 2 < r * r;

/**
 * Body for an adult civilian. `older` comes from the look (silver hair). Heights: women about
 * 1.63 m and men 1.76 m (people.js draws 1.78 m at scale 1), with a real spread; never below an
 * adult 1.55 m. Builds: slim, average, heavy (common here) and muscular; the old stoop a little.
 * belly, bust and hips shape the torso in person-material.js; arm and leg thicken the limbs.
 */
export function physique(seed, older = false, out = {}) {
  const h = mix32(seed), g = mix32(h);
  const female = ((h >>> 27) & 1) === 1;
  const r = unit(h, 8);
  const type = female ? (r < .22 ? 'slim' : r < .58 ? 'average' : r < .97 ? 'heavy' : 'muscular')
    : r < .17 ? 'slim' : r < .5 ? 'average' : r < .85 ? 'heavy' : older ? 'average' : 'muscular';
  // An approximately normal spread from three uniform draws (sd about 1).
  const z = (unit(g, 0) + unit(g, 8) + unit(g, 16) - 1.5) * 2;
  const k = (female ? .915 + .036 * z : .99 + .041 * z) - (older ? .014 : 0);
  const slim = type === 'slim', heavy = type === 'heavy', strong = type === 'muscular';
  const jitter = (unit(g, 24) - .5) * .04;
  out.female = female;
  out.older = older;
  out.type = type;
  out.k = Math.min(1.09, Math.max(.875, k));
  out.breadth = (female ? .885 : 1) + (slim ? -.045 : heavy ? .065 : strong ? .085 : 0) + jitter;
  out.depth = (female ? .97 : 1) * (slim ? .93 : heavy ? 1.17 + .09 * unit(h, 16) : strong ? 1.05 : 1);
  out.belly = slim ? -.25 : strong ? -.15 : heavy ? .5 + .5 * unit(h, 16) : (female ? .05 : .15) + (older ? .25 : 0);
  out.bust = female ? .55 + .35 * unit(h, 0) + (heavy ? .25 : 0) : heavy ? .25 : 0;
  out.hips = female ? .6 + .35 * unit(g, 4) + (heavy ? .25 : 0) : heavy ? .2 : 0;
  out.muscle = strong ? .8 + .2 * unit(g, 12) : female || older ? 0 : slim ? .1 : .3;
  out.arm = (female ? .9 : 1) * (slim ? .9 : heavy ? 1.15 : strong ? 1.17 : 1);
  out.forearm = (female ? .92 : 1) * (slim ? .94 : heavy ? 1.07 : strong ? 1.12 : 1);
  out.leg = (female ? 1.02 : 1) * (slim ? .92 : heavy ? 1.16 : strong ? 1.07 : 1);
  out.shin = slim ? .95 : heavy ? 1.1 : strong ? 1.05 : 1;
  out.stoop = older ? .09 + .1 * unit(g, 20) : 0;
  // Faces: the softer two of the four portrait structures for women.
  out.face = female ? 1 + 2 * ((h >>> 3) & 1) : 2 * ((h >>> 3) & 1);
  out.age = older ? .75 + .25 * unit(g, 21) : unit(h, 20) < .35 ? .3 + .2 * unit(h, 12) : .05;
  out.beard = !female && unit(g, 2) < (older ? .4 : .27);
  out.stubble = !female && !out.beard && unit(g, 10) < .4 ? .5 + .5 * unit(g, 18) : 0;
  out.glasses = unit(h, 24) < (older ? .7 : .2);
  // Hair (npc-hair.js HAIR_STYLES: swept, crop, curls, bob, buzz, ponytail, balding, long) suited to
  // the person; `cut` is the shell under it (appearance.js HAIRCUTS), which also decides caps.
  const c = unit(h, 4), thinning = !female && (older ? .45 : out.age > .25 ? .18 : .04);
  out.style = female ? (c < .3 ? 7 : c < .52 ? 3 : c < .8 ? 5 : c < .93 ? 2 : 1)
    : c < thinning ? 6 : c < thinning + .3 ? 1 : c < thinning + .55 ? 0 : c < thinning + .75 ? 4 : c < .93 ? 2 : 0;
  out.cut = [0, 1, 2, 3, 1, 1, 1, 3][out.style];
  out.smoker = unit(g, 6) < .12;
  return out;
}

/** Dress zones: 1 around the courthouse square (business casual), 2 by the hospitals (scrubs). */
export const ZONE = Object.freeze({ TOWN: 0, SQUARE: 1, HOSPITAL: 2 });

/** The dress zone at world (x, z). */
export function dressZone(x, z) {
  if (HOSPITALS.some((p) => near(p, x, z, 230))) return ZONE.HOSPITAL;
  return near(SQUARE, x, z, 260) ? ZONE.SQUARE : ZONE.TOWN;
}

/**
 * Clothes for a civilian first seen in dress `zone`. `chill` runs 0 (summer afternoon) to 1
 * (snow): it sets the layers. `body` is their physique(). Colours are 0xRRGGBB.
 */
export function wardrobe(seed, zone, chill, body, out = {}) {
  const h = mix32(seed ^ 0x9e3779b9), g = mix32(h);
  const c = Math.min(1, Math.max(0, Number.isFinite(chill) ? chill : 0));
  const role = unit(h, 0);
  const square = zone === ZONE.SQUARE;
  const hospital = zone === ZONE.HOSPITAL;
  const group = hospital && role < .6 ? 'scrubs' : square && role < .38 ? 'business'
    : role < .36 || (body.older && role < .5) ? 'work' : 'casual';
  out.group = group;
  // Outer layer: rare on a summer afternoon, nearly everyone in the cold.
  const wearsOuter = unit(g, 0) < .07 + .9 * c * c * (3 - 2 * c);
  const warm = c < .3;
  const u = unit(h, 8), v = unit(h, 16), w = unit(g, 8);
  out.shorts = false;
  out.socks = false;
  out.tucked = false; // shirt tucked in at a belt
  out.skirt = 0; // 1 a knee-length skirt under a tucked top, 2 a sundress
  out.cap = -1;
  out.capHex = 0;
  out.pack = unit(g, 16) < (group === 'casual' ? .1 : .03);
  if (group === 'scrubs') {
    out.top = out.bottom = pick(SCRUBS, h, 12);
    out.topFabric = FABRIC.SCRUBS; out.bottomFabric = FABRIC.SCRUBS;
    out.crew = true;
    out.longSleeves = false;
    out.boots = false; out.shoeHex = pick([0xd8d6cf, 0x25262a, 0x7b7e84], g, 20);
    out.outer = wearsOuter ? OUTER.JACKET : OUTER.NONE; out.outerHex = pick(JACKETS, g, 4); out.outerFabric = FABRIC.FLEECE;
  } else if (group === 'business') {
    const oxford = u < .5;
    out.top = oxford ? pick(OXFORDS, h, 12) : pick(POLOS, h, 12);
    out.topFabric = oxford ? FABRIC.OXFORD : FABRIC.JERSEY;
    out.crew = false;
    out.tucked = true;
    out.longSleeves = oxford || c > .55;
    out.bottom = pick(SLACKS, h, 20); out.bottomFabric = FABRIC.TWILL;
    out.boots = false; out.shoeHex = pick(LEATHER, g, 20);
    out.outer = wearsOuter ? (v < .7 ? OUTER.JACKET : OUTER.VEST) : OUTER.NONE;
    out.outerHex = pick(JACKETS, g, 4); out.outerFabric = FABRIC.NYLON;
    if (body.older && w < .2) { out.cap = FABRIC.PLAIN; out.capHex = pick(CAPS, g, 24); }
    if (body.female && c < .22 && unit(g, 11) < .3) { // an office skirt
      out.skirt = 1; out.shorts = true; out.bottom = pick([0x2b3246, 0x3a3c40, 0x5d5f63, 0x6b2f38], h, 20);
      out.outer = OUTER.NONE;
    }
  } else if (group === 'work') {
    const flannel = u < .35 || (c > .5 && u < .6), vis = !flannel && u > .9;
    out.top = flannel ? pick(FLANNELS, h, 12) : vis ? pick(HIVIS, h, 12) : pick(TEES, h, 12);
    out.topFabric = flannel ? FABRIC.FLANNEL : vis ? FABRIC.HIVIS : FABRIC.JERSEY;
    out.crew = !flannel;
    out.tucked = flannel && body.older;
    out.longSleeves = flannel || (c > .6 && v < .5);
    const jeans = v < .7;
    out.bottom = jeans ? pick(JEANS, h, 20) : pick(WORK_PANTS, h, 20);
    out.bottomFabric = jeans ? FABRIC.DENIM : FABRIC.TWILL;
    out.shorts = warm && w < .1;
    if (out.shorts) { out.bottom = pick(SHORTS, h, 20); out.bottomFabric = FABRIC.TWILL; }
    out.boots = !out.shorts && unit(g, 12) < .85;
    out.shoeHex = out.boots ? pick(BOOTS, g, 20) : pick(TRAINERS, g, 20);
    const coat = unit(g, 24);
    out.outer = !wearsOuter ? OUTER.NONE : coat < .55 ? OUTER.CHORE : coat < .85 ? OUTER.VEST : OUTER.HOODIE;
    out.outerHex = out.outer === OUTER.HOODIE ? pick(HOODIES, g, 4) : pick(DUCK, g, 4);
    out.outerFabric = out.outer === OUTER.HOODIE ? FABRIC.FLEECE : unit(g, 23) < .12 ? FABRIC.CAMO : FABRIC.CANVAS;
    const capRoll = unit(g, 2);
    if (capRoll < .65) {
      const kind = unit(g, 19);
      out.cap = kind < .35 ? FABRIC.TRUCKER : kind < .65 ? FABRIC.SEED_CAP : kind < .85 ? FABRIC.CAMO : FABRIC.PLAIN;
      out.capHex = out.cap === FABRIC.CAMO ? 0x5f5a3c : pick(CAPS, g, 14);
    }
  } else {
    const kind = u < .62 ? 'tee' : u < .78 ? 'polo' : u < .9 ? 'flannel' : 'long';
    out.top = kind === 'flannel' ? pick(FLANNELS, h, 12) : kind === 'polo' ? pick(POLOS, h, 12) : pick(TEES, h, 12);
    out.topFabric = kind === 'flannel' ? FABRIC.FLANNEL : FABRIC.JERSEY;
    out.crew = kind === 'tee' || kind === 'long';
    out.longSleeves = kind === 'flannel' || kind === 'long' || (c > .6 && v < .5);
    const legs = unit(g, 20);
    out.shorts = warm && legs < (body.female ? .3 : .45);
    if (out.shorts) {
      out.bottom = pick(SHORTS, h, 20); out.bottomFabric = FABRIC.TWILL;
      out.socks = !body.female && unit(g, 22) < .6;
    } else if (body.female && legs > .82) {
      out.bottom = pick(LEGGINGS, h, 20); out.bottomFabric = FABRIC.PLAIN;
    } else {
      out.bottom = pick(JEANS, h, 20); out.bottomFabric = FABRIC.DENIM;
    }
    out.boots = !out.shorts && unit(g, 12) < .1;
    out.shoeHex = out.boots ? pick(BOOTS, g, 20) : pick(TRAINERS, g, 20);
    const gown = unit(mix32(g ^ 0x51ed27), 9);
    if (body.female && c < .22 && gown < .34) {
      // Summer dresses and skirts, over bare legs and light shoes or cowboy boots.
      out.skirt = gown < .22 ? 2 : 1;
      out.shorts = true; out.socks = false; out.tucked = true; out.longSleeves = false;
      out.crew = true;
      if (out.skirt === 2) { out.top = out.bottom = pick(SUNDRESSES, h, 20); out.topFabric = out.bottomFabric = unit(g, 5) < .7 ? FABRIC.PRINT : FABRIC.TWILL; }
      else {
        out.bottom = pick(SKIRTS, h, 20); out.bottomFabric = out.bottom === SKIRTS[0] ? FABRIC.DENIM : FABRIC.TWILL;
        if (out.topFabric === FABRIC.FLANNEL) { out.top = pick(TEES, h, 12); out.topFabric = FABRIC.JERSEY; }
      }
      out.boots = unit(g, 12) < .2;
      out.shoeHex = out.boots ? pick(BOOTS, g, 20) : pick(TRAINERS, g, 20);
    }
    const coat = unit(g, 24);
    out.outer = !wearsOuter || out.skirt ? OUTER.NONE : coat < .55 ? OUTER.HOODIE : coat < .9 ? OUTER.JACKET : OUTER.CHORE;
    out.outerHex = out.outer === OUTER.HOODIE ? pick(HOODIES, g, 4) : out.outer === OUTER.CHORE ? pick(DUCK, g, 4) : pick(JACKETS, g, 4);
    out.outerFabric = out.outer === OUTER.HOODIE ? FABRIC.FLEECE : out.outer === OUTER.CHORE ? FABRIC.CANVAS : FABRIC.NYLON;
    if (unit(g, 2) < (body.female ? .1 : body.older ? .4 : .28)) {
      const kind = unit(g, 19);
      out.cap = kind < .3 ? FABRIC.TRUCKER : kind < .5 ? FABRIC.SEED_CAP : kind < .62 ? FABRIC.CAMO : FABRIC.PLAIN;
      out.capHex = out.cap === FABRIC.CAMO ? 0x5f5a3c : pick(CAPS, g, 14);
    }
  }
  if (out.skirt) { out.cap = -1; out.pack = false; }
  // Caps sit on short hair only (appearance cuts Swept and Crop).
  if (body.cut > 1) out.cap = -1;
  // Keep the cut stable when the same shirt reappears after a change in weather.
  const trim = mix32(g);
  out.shirtCut = out.outer !== OUTER.NONE || out.skirt === 2 ? SHIRT_CUT.PLAIN
    : out.topFabric === FABRIC.SCRUBS ? SHIRT_CUT.SCRUB
    : out.topFabric === FABRIC.FLANNEL || out.topFabric === FABRIC.OXFORD ? SHIRT_CUT.BUTTON
    : out.topFabric === FABRIC.JERSEY && out.crew && unit(trim, 0) < .38 ? SHIRT_CUT.SPORT
    : SHIRT_CUT.PLAIN;
  out.shirtTrim = out.shirtCut === SHIRT_CUT.SPORT ? trim >>> 8 : 0;
  out.smoking = body.smoker && group !== 'business';
  return out;
}

/** How cold people feel, 0..1, from the vegetation calendar phase (0 April, 1 midsummer, 2 October,
 * 3 midwinter), snow cover, rain and night. */
export function chillFor(phase, snow = 0, rain = 0, night = 0) {
  const p = Number.isFinite(phase) ? phase : 1.25;
  const season = .5 - .5 * Math.cos(((p - 1.25) * Math.PI) / 2);
  return Math.min(1, Math.max(0, season + .6 * (snow || 0) + .18 * (rain || 0) + .12 * (night || 0)));
}
