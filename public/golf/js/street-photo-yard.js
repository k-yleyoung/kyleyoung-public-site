// The small things beside the street that the photos show in front yards and on corners: green pad transformers and
// cable pedestals, propane tanks, benches, planters, stone rings and flagpoles. Each is a `street-yard` feature of the
// house it stands at; dale-yard.js plans, draws and blocks it with the other yard furnishings. No row names a brand.
//
// { kind: 'street-yard', variant, c: [x, z], heading, size: [width, depth, height], colour, photo }
//   heading is the way the front looks (radians, 0 = north); a tank lies along its width.
const GREEN = '#4c6152', PAD = '#a7a49a';

/** Whether a yard feature is one of these, whole enough to draw. */
export function isStreetYard(f) {
  return f?.kind === 'street-yard' && f.variant in DRAW && f.c?.length === 2 && f.c.every(Number.isFinite) &&
    Number.isFinite(f.heading) && f.size?.length === 3 && f.size.every(v => v > 0);
}

/** Its footprint as a solid outline. */
export function streetYardSolid({ variant, c: [x, z], heading, size: [w, d] }) {
  const a = Math.cos(heading), b = Math.sin(heading);
  if (variant === 'ring') return Array.from({ length: 8 }, (_, i) => [x + w / 2 * Math.cos(i * Math.PI / 4), z + w / 2 * Math.sin(i * Math.PI / 4)]);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + a * s * w / 2 - b * t * d / 2, z + b * s * w / 2 + a * t * d / 2]);
}

/** How high it is for whoever climbs it (avatar.js), and whether one can stand up there; a flagpole can't be climbed. */
export function streetYardTop({ variant, size: [, d, h] }) {
  if (variant === 'flagpole') return null;
  return variant === 'tank' ? { top: d + .35, stand: false } : { top: h, stand: variant !== 'bench' };
}

const shade = (colour, k) => colour.map(v => v * k);

const DRAW = {
  transformer({ W, f, x, y, z, mat, lin, box }) {
    const [w, d, h] = f.size, green = lin(f.colour ?? GREEN);
    box(W, x, y - .15, z, w + .16, .25, d + .16, f.heading, lin(PAD), mat.CONCRETE);
    box(W, x, y + .1, z, w, h - .16, d, f.heading, green, mat.METAL);
    box(W, x, y + h - .06, z, w + .05, .07, d + .05, f.heading, shade(green, 1.12), mat.METAL);
    const front = d / 2 + .004;
    box(W, x + Math.sin(f.heading) * front, y + .16, z - Math.cos(f.heading) * front, w * .92, h * .55, .012, f.heading, shade(green, .84), mat.METAL);
  },
  pedestal({ W, f, x, y, z, mat, lin, box }) {
    const [w, d, h] = f.size;
    box(W, x, y - .1, z, w, h + .1, d, f.heading, lin(f.colour ?? '#8d9489'), mat.PLAIN);
  },
  // A white steel capsule on two feet.
  tank({ W, f, x, y, z, mat, lin, box }) {
    const [w, d] = f.size, r = d / 2, n = 8, white = lin(f.colour ?? '#e6e7e2'), a = Math.cos(f.heading), b = Math.sin(f.heading), mid = y + r + .22;
    const at = (u, k, s = 1) => { const t = k / n * Math.PI * 2, v = Math.cos(t) * r * s; return [x + a * u - b * v, mid + Math.sin(t) * r * s, z + b * u + a * v]; };
    const long = w / 2 - r * .55;
    for (let k = 0; k < n; k++) {
      const tone = shade(white, .84 + .16 * Math.sin((k + .5) / n * Math.PI * 2));
      W.face([at(-long, k + 1), at(long, k + 1), at(long, k), at(-long, k)], tone, mat.METAL);
      for (const e of [-1, 1]) {
        const cap = [at(e * long, k), at(e * long, k + 1), at(e * w / 2, k + 1, .5), at(e * w / 2, k, .5)];
        W.face(e < 0 ? cap : cap.reverse(), shade(tone, .95), mat.METAL);
      }
    }
    for (const e of [-1, 1]) {
      const end = Array.from({ length: n }, (_, k) => at(e * w / 2, k, .5));
      W.face(e < 0 ? end : end.reverse(), shade(white, .9), mat.METAL);
      box(W, x + a * e * w * .28, y - .08, z + b * e * w * .28, .12, .42, d * .7, f.heading, lin('#8f918c'), mat.CONCRETE);
    }
    box(W, x, mid + r - .03, z, .28, .16, .28, f.heading, shade(white, .8), mat.METAL);
  },
  bench({ W, f, x, y, z, mat, lin, box }) {
    const [w, d, h] = f.size, wood = lin(f.colour ?? '#7a5b3d'), a = Math.cos(f.heading), b = Math.sin(f.heading);
    const put = (u, v, low, ww, hh, dd, paint, m) => box(W, x + a * u + b * v, y + low, z + b * u - a * v, ww, hh, dd, f.heading, paint, m);
    put(0, .03, .4, w, .05, d * .8, wood, mat.WOOD);
    put(0, -d / 2 + .04, .52, w, h - .52, .04, shade(wood, .92), mat.WOOD);
    for (const u of [-w * .4, w * .4]) put(u, 0, 0, .06, .42, d * .8, lin('#3b3a37'), mat.METAL);
  },
  // A box of boards, blocks or bricks full of earth and green; `gravel` is a bed of stones with nothing planted.
  planter({ W, f, x, y, z, mat, lin, box }) {
    const [w, d, h] = f.size, wall = lin(f.colour ?? '#7d6a55');
    box(W, x, y - .12, z, w, h + .12, d, f.heading, wall, f.material === 'stone' ? mat.STONE : f.material === 'brick' ? mat.BRICK : mat.WOOD, { top: false });
    const bare = f.material === 'gravel';
    box(W, x, y + h - .06, z, w - .1, .02, d - .1, f.heading, lin(bare ? '#b3ab9c' : '#4a3a2c'), bare ? mat.STONE : mat.PLAIN);
    if (!bare) box(W, x, y + h - .05, z, w * .62, .28, d * .62, f.heading, lin('#476233'), mat.LEAF);
  },
  // A low ring of field stones round a flagpole, a post or a tree.
  ring({ W, f, x, y, z, mat, lin }) {
    const [w, , h] = f.size, n = 12, stone = lin(f.colour ?? '#a49c8d');
    const at = (r, k, up) => { const t = k / n * Math.PI * 2; return [x + Math.cos(t) * r, y + up, z + Math.sin(t) * r]; };
    for (let k = 0; k < n; k++) {
      const tone = shade(stone, .82 + (k * 7 % 5) * .08), out = w / 2, ins = out - .22;
      W.face([at(out, k + 1, -.06), at(out, k, -.06), at(out, k, h), at(out, k + 1, h)], tone, mat.STONE);
      W.face([at(out, k + 1, h), at(out, k, h), at(ins, k, h), at(ins, k + 1, h)], shade(tone, 1.08), mat.STONE);
      W.face([at(0, 0, .05), at(ins, k + 1, .05), at(ins, k, .05)], lin('#57452f'), mat.PLAIN);
    }
  },
  flagpole({ W, f, x, y, z, mat, lin, box }) {
    const h = f.size[2], a = Math.cos(f.heading), b = Math.sin(f.heading);
    box(W, x, y - .2, z, .07, h + .2, .07, 0, lin('#d8d8d8'), mat.PLAIN);
    const at = (u, up) => [x + a * u, y + up, z + b * u];
    W.face([at(.05, h - .1), at(1.35, h - .1), at(1.35, h - .92), at(.05, h - .92)], [1, 1, 1], mat.FLAG, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  },
};

export function buildStreetYard(W, f, ground, mat, lin, box) {
  const [x, z] = f.c;
  DRAW[f.variant]({ W, f, x, y: ground(x, z), z, mat, lin, box });
}
