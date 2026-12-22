// Shader detail for car parts that would cost many triangles: what is inside a lamp, grille bars and number plates.
// Each part's vertices carry [u, v, code] (car-parts.js `fine`): metres from the part's middle, and its style and half
// size. Everything is filtered by the size of a pixel, so it settles to an even tone in the distance.

// Plate characters, five by seven. No vowels, so a random plate never spells a word.
const GLYPHS = {
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 00100 00100 00100', 8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110', F: '11111 10000 10000 11110 10000 10000 10000', G: '01110 10001 10000 10111 10001 10001 01110',
  H: '10001 10001 10001 11111 10001 10001 10001', J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', P: '11110 10001 10001 11110 10000 10000 10000',
  R: '11110 10001 10001 11110 10100 10010 10001', T: '11111 00100 00100 00100 00100 00100 00100', X: '10001 10001 01010 00100 01010 10001 10001',
};
const bits = (rows) => parseInt([...rows.join('')].reverse().join(''), 2); // left to right, top to bottom, from bit 0
const glyphTable = Object.values(GLYPHS).map((g) => { const r = g.split(' '); return `ivec2(${bits(r.slice(0, 4))},${bits(r.slice(4))})`; });

export const CAR_LENS_GLSL = /* glsl */ `
  const ivec2 CAR_GLYPH[${glyphTable.length}] = ivec2[${glyphTable.length}](${glyphTable.join(',')});
  float carInk(int g, ivec2 c) {
    if (c.x < 0 || c.x > 4 || c.y < 0 || c.y > 6) return 0.0;
    int word = c.y < 4 ? CAR_GLYPH[g].x >> (c.y * 5 + c.x) : CAR_GLYPH[g].y >> ((c.y - 4) * 5 + c.x);
    return float(word & 1);
  }
  // A character in a unit cell (y down), its dots joined into strokes.
  float carGlyph(int g, vec2 p, float px) {
    vec2 q = p * vec2(5.0, 7.0) - .5, f = fract(q);
    ivec2 c = ivec2(floor(q));
    float ink = mix(mix(carInk(g, c), carInk(g, c + ivec2(1, 0)), f.x), mix(carInk(g, c + ivec2(0, 1)), carInk(g, c + ivec2(1, 1)), f.x), f.y);
    float w = max(.08, px * 5.0);
    return smoothstep(.46 - w, .46 + w, ink);
  }
  // u and v run from -1 to 1. A pale plate with a tinted band, a raised rim and two bolts: AB1 C2D.
  vec3 carPlate(vec2 p, float seed, float px) {
    vec2 m = p * vec2(.1525, .076);
    vec3 col = mix(vec3(.62, .68, .72), vec3(.74, .75, .73), smoothstep(-.9, .1, p.y));
    col = mix(col, vec3(.05, .13, .3), smoothstep(.62 - px * 13.0, .62 + px * 13.0, p.y) * .85);
    float x = (p.x + .84) / 1.68 * 7.6;
    float slot = x < 3.0 ? floor(x) : floor(x - .6), at = x < 3.0 ? fract(x) : fract(x - .6);
    if (x > 0.0 && x < 7.6 && (x < 3.0 || x > 3.6) && p.y < .5 && p.y > -.72) {
      float r = fract(sin(seed * 91.7 + slot * 12.99) * 43758.5453);
      bool digit = slot == 2.0 || slot == 4.0;
      int g = digit ? int(r * 9.99) : 10 + int(r * ${(glyphTable.length - 10 - 0.01).toFixed(2)});
      float ink = carGlyph(g, vec2((at - .14) / .72, (.5 - p.y) / 1.22), px / .031);
      col = mix(col, vec3(.02, .03, .07), ink * (1.0 - smoothstep(.006, .02, px)) + .3 * smoothstep(.006, .02, px));
    }
    vec2 e = vec2(.1525, .076) - abs(m);
    col *= .72 + .28 * smoothstep(.0015, .004 + px, min(e.x, e.y));
    float bolt = length(vec2(abs(m.x) - .089, m.y - .062));
    return mix(col, vec3(.2), 1.0 - smoothstep(.004, .005 + px, bolt));
  }

  float carCover(float d, float px) { return clamp(.5 - d / max(px, 1e-5), 0.0, 1.0); }
  float carRect(vec2 p, vec2 b) { vec2 d = abs(p) - b; return max(d.x, d.y); }
  // A silvered bowl or a dark glass eye: x its silver, y how strongly it lights up.
  vec2 carBowl(vec2 p, float R, float px) {
    float r = length(p) / R, in_ = carCover((r - 1.0) * R, px);
    return vec2(in_ * (.35 + .65 * smoothstep(-.7, .8, -p.y / R + .5 * r * r)) * smoothstep(.12, .2, r), in_ * (1.7 - r));
  }
  /**
   * Inside a lamp at p, half size h: base colour, how much it mirrors, and where it lights (about 1 on average).
   * cls 4 head, 5 tail, 6 reverse, 7 stop; level is how brightly it is lit; tail light guides glow first, then the rest.
   */
  void carLamp(vec2 p, vec2 h, float style, float cls, float level, float px, inout vec3 base, out float mirror, out float glow) {
    float flat_ = smoothstep(.004, .013, px);
    float edge = carRect(p, h), rim = 1.0 - carCover(edge + .005, max(px, .002));
    float side = p.x / h.x, up = p.y / h.y;
    vec3 tone; float shine, light;
    if (cls > 6.5) { // a strip of small red lamps
      float cell = fract(p.x / .022) - .5;
      float dots = 1.0 - smoothstep(.18, .42, length(vec2(cell, up * .35)));
      tone = vec3(.11, .006, .008) + vec3(.16, .01, .012) * dots; shine = .05; light = .55 + 1.1 * dots;
    } else if (cls > 5.5) { // clear prisms over silver
      float prism = .5 + .5 * sin(p.x * 900.0) * sin(p.y * 900.0);
      tone = vec3(.2, .21, .21); shine = .3 + .45 * prism; light = .75 + .5 * prism;
    } else if (cls > 4.5) {
      float band = -edge; // distance in from the outline
      if (style < .5) { // one ribbed lens over a bulb, a reflector patch along its foot
        float rib = .5 + .5 * sin(p.y * 1050.0), prism = .5 + .5 * sin(p.x * 1500.0) * sin(p.y * 1500.0);
        float foot = 1.0 - smoothstep(-.42, -.36, up);
        tone = mix(vec3(.2, .008, .01) * (.75 + .5 * rib), vec3(.3, .014, .014) * (.6 + .8 * prism), foot);
        shine = .06; light = mix(.45 + 1.1 * exp(-dot(vec2(side + .1, up - .15), vec2(side + .1, up - .15)) * 2.2), .35, foot);
      } else {
        // Smoked red with a bright light guide just inside the outline; stacked lamps repeat it in cells.
        vec2 q = p; vec2 g = h;
        if (style > 2.5) { float n = max(2.0, floor(h.y / .062 + .5)), cell = 2.0 * h.y / n; q.y = (fract((p.y + h.y) / cell) - .5) * cell; g.y = cell * .5; }
        float d = -carRect(q, g);
        float guide = carCover(abs(d - .017) - .005, px), inner = carCover(.028 - d, px);
        float cube = .6 + .4 * step(.18, fract(q.x / .024)) * step(.2, fract(q.y / .024 + .5));
        tone = vec3(.075, .004, .006) + vec3(.34, .03, .03) * guide + vec3(.07, .004, .005) * inner * cube;
        shine = .04 + .1 * inner * cube;
        light = guide * mix(3.4, 1.7, level) + inner * cube * mix(.2, 1.15, level) + .12;
      }
    } else {
      float R = min(.036, h.y * .8);
      if (style < .5) { // fluted reflector, one bulb, an amber corner
        float flute = .5 + .5 * sin(p.x * 420.0);
        vec2 q = vec2(p.x + h.x * .12, p.y);
        float r = length(q * vec2(.7, 1.0)) / h.y, bulb = carCover((r - .16) * h.y, px);
        float amber = carCover((.66 - side) * h.x, px);
        tone = mix(vec3(.17, .18, .185), vec3(.5, .15, .012) * (.7 + .5 * flute), amber);
        tone = mix(tone, vec3(.3, .29, .26), bulb);
        shine = mix((.34 + .4 * flute) * (.55 + .45 * smoothstep(1.0, -.6, up)), .12, amber) * (1.0 - .7 * bulb);
        light = mix(.5 + 1.5 * exp(-r * r * 1.6) + bulb * 2.0, .25, amber);
      } else if (style < 1.5) { // projector eye, high-beam bowl and a running strip in a black housing
        vec2 eye = p - vec2(h.x * .16, 0.0), high = p + vec2(h.x * .42, 0.0);
        float e = length(eye), ball = carCover(e - R * .82, px), ring = carCover(e - R, px) - ball;
        vec2 bowl = carBowl(high, R * .86, px);
        float strip = carCover(abs(p.y + h.y - .011) - .004, px) * carCover(abs(p.x) - h.x + .012, px);
        float gleam = exp(-dot(eye - vec2(-.3, .35) * R, eye - vec2(-.3, .35) * R) / (R * R * .05));
        tone = vec3(.011) + vec3(.5, .52, .54) * strip * .8 + vec3(.05, .06, .075) * ball;
        shine = .05 + .75 * ring + .55 * bowl.x + ball * (.12 + .5 * gleam);
        light = .16 + ball * 3.6 + strip * 1.6 + bowl.y * .5;
      } else if (style < 2.5) { // a light guide over a row of square lenses
        float n = max(2.0, floor(h.x / (h.y * 1.25))), cell = 2.0 * h.x / n;
        vec2 q = vec2((fract((p.x + h.x) / cell) - .5) * cell, p.y + h.y * .14);
        float s = min(cell * .34, h.y * .5), box = carRect(q, vec2(s)), pane = carCover(box + .003, px), lip = carCover(box, px) - pane;
        float guide = max(carCover(abs(p.y - h.y + .01) - .0042, px), carCover(abs(p.x + h.x - .012) - .0042, px));
        tone = vec3(.012) + vec3(.48, .5, .52) * guide + vec3(.045, .055, .07) * pane;
        shine = .05 + .7 * lip + pane * (.14 + .4 * smoothstep(.2, 1.0, q.y / s));
        light = .14 + guide * 1.7 + pane * 2.7;
      } else if (style > 3.5) { // round, with a ring of light in a black surround
        float R2 = min(h.x, h.y) * .95, r = length(p), in_ = carCover(r - R2, px), ring = carCover(abs(r - R2 * .86) - .005, px);
        vec2 eye = abs(p) - vec2(0.0, R2 * .36);
        float pane = carCover(length(eye * vec2(.62, 1.0)) - R2 * .27, px), cut = .5 + .5 * cos(atan(p.y, p.x) * 24.0);
        tone = mix(vec3(.012), vec3(.05), in_) + vec3(.42, .44, .46) * ring * in_ + vec3(.04, .05, .06) * pane;
        shine = in_ * (.16 + .34 * cut * (1.0 - pane) + .3 * pane);
        light = in_ * (.3 + 2.6 * pane + 1.6 * ring);
      } else { // two lamps one over the other inside a bright C, amber at the outer edge
        float half_ = h.y * .5, row = p.y > 0.0 ? 1.0 : -1.0;
        vec2 q = vec2(p.x + h.x * .1, p.y - row * half_);
        float box = carRect(q, vec2(h.x * .62, half_ * .74)), pane = carCover(box + .004, px), lip = carCover(box, px) - pane;
        float cut = .5 + .5 * sin(q.x * 260.0);
        float amber = carCover((.76 - side) * h.x, px) * carCover(abs(p.y) - h.y * .84, px);
        float guide = carCover(abs(p.x + h.x - .012) - .005, px);
        tone = vec3(.014) + vec3(.09, .1, .11) * pane + vec3(.42, .13, .01) * amber + vec3(.42, .44, .46) * guide;
        shine = .05 + .6 * lip + pane * (.25 + .4 * cut) * (.5 + .5 * smoothstep(.8, -.8, q.y / half_));
        light = .14 + pane * 2.1 + guide * 1.6;
      }
    }
    vec3 mean = cls > 5.5 ? base : cls > 4.5 ? vec3(.15, .008, .01) : style < .5 ? vec3(.16, .165, .17) : vec3(.05, .053, .057);
    base = mix(mix(tone, vec3(.01), rim), mean, flat_);
    mirror = mix(shine * (1.0 - rim), cls > 5.5 ? .4 : cls > 4.5 ? .05 : style < .5 ? .45 : .22, flat_);
    glow = mix(light * (1.0 - rim), 1.0, flat_);
  }

  /** A grille at p, half size h; deep is p seen at the back of the opening. Base colour and how much it mirrors. */
  void carGrille(vec2 p, vec2 deep, vec2 h, float style, float px, out vec3 base, out float mirror) {
    float bar, tone, shine, frame = 0.0;
    float edge = carRect(p, h);
    if (style > .5 && style < 1.5) { // honeycomb
      vec2 s = vec2(1.0, 1.7320508), q = p / .019;
      vec2 a = mod(q, s) - s * .5, b = mod(q - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b;
      g = abs(g);
      float d = .5 - max(g.x, dot(g, vec2(.5, .8660254)));
      bar = 1.0 - smoothstep(.1, .1 + max(.06, px / .019), d);
      tone = .014; shine = .07;
      bar = mix(bar, .42, smoothstep(.004, .012, px));
    } else {
      float pitch = style < .5 ? .036 : style > 3.5 ? .034 : style > 2.5 ? .046 : .03;
      float n = max(1.0, floor(2.0 * h.y / pitch + .5)), t = fract((p.y + h.y) / (2.0 * h.y) * n) - .5;
      float w = style < .5 ? .27 : style > 3.5 ? .13 : style > 2.5 ? .12 : .2;
      float soft = max(.03, px / pitch);
      bar = 1.0 - smoothstep(w - soft * .5, w + soft * .5, abs(t));
      // Rounded bars catch the sky along the top.
      shine = (.25 + .75 * smoothstep(-w, w, t));
      if (style > 2.5 && style < 3.5) {
        float x = abs(fract(p.x / .078 + .5) - .5) * .078, up = 1.0 - smoothstep(.0045, .0045 + max(.0015, px), x);
        shine = mix(shine, .5, up * (1.0 - bar)); bar = max(bar, up);
      }
      bar = mix(bar, 2.0 * w, smoothstep(.45, 1.1, px / pitch));
      bool bright = style < .5 || (style > 2.5 && style < 3.5);
      tone = bright ? .07 : .013;
      shine *= bright ? .62 : .1;
      frame = style > 3.5 ? 0.0 : carCover(-edge - .011, px);
    }
    // A hint of the radiator behind the opening.
    float fins = .006 + .006 * step(.5, fract(deep.y / .011)) * (1.0 - smoothstep(.002, .006, px));
    base = mix(vec3(fins), vec3(tone), bar);
    mirror = shine * bar;
    if (frame > 0.0) { base = mix(base, vec3(.07), frame); mirror = mix(mirror, .6, frame); }
  }
`;
