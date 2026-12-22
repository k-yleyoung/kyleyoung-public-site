// Runs the paving shader's own scalar formulas in JavaScript on the real tile, so that a test measures what is drawn
// (how large a stain is, how dark the dust between stones) and not the wording of the shader.
import { MAT_PAVING_GLSL } from '../../public/golf/js/mat-paving.js';
import { pavingTexels } from '../../public/golf/js/paving-texture.js';

const SIZE = 512;
const TEXELS = pavingTexels(SIZE);

/** One bilinear read of the tile, zero-centred, as [r, g, b, a]. */
function read(u, v) {
  const x = (u - Math.floor(u)) * SIZE - 0.5, y = (v - Math.floor(v)) * SIZE - 0.5;
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const at = (a, b, c) => TEXELS[(((b + SIZE) % SIZE) * SIZE + ((a + SIZE) % SIZE)) * 4 + c] / 255;
  return [0, 1, 2, 3].map(c => (at(i, j, c) * (1 - f) + at(i + 1, j, c) * f) * (1 - g) + (at(i, j + 1, c) * (1 - f) + at(i + 1, j + 1, c) * f) * g - 0.5);
}

// The turn and size of each read, taken from matPavingRead itself.
const reads = MAT_PAVING_GLSL.slice(MAT_PAVING_GLSL.indexOf('void matPavingRead('), MAT_PAVING_GLSL.indexOf('void matPavingReadGrad('));
const SCALE = [1, 2, 3, 4].map((n) => {
  const [, turn, metres] = new RegExp(`matP${n} = texture\\(tile, (?:mat2\\(([^)]+)\\) \\* )?w / ([\\d.]+)`).exec(reads);
  return { turn: turn ? turn.split(',').map(Number) : [1, 0, 0, 1], metres: Number(metres) };
});
const bend = Number(/\+ ([\d.]+) \* matP4\.g\) - 0\.5/.exec(reads)[1]);

/** matP1 to matP4 at a place in the world, metres. */
export function pavingAt(x, z) {
  const P = [];
  for (const n of [4, 1, 2, 3]) {
    const { turn: [a, b, c, d], metres } = SCALE[n - 1], shift = n === 3 ? bend * P[4][1] : 0; // GLSL matrices are written column by column
    P[n] = read((a * x + c * z) / metres + shift, (b * x + d * z) / metres + shift);
  }
  return P;
}

const BUILT_IN = {
  abs: Math.abs, max: Math.max, min: Math.min, floor: Math.floor,
  clamp: (x, a, b) => Math.min(b, Math.max(a, x)), mix: (a, b, t) => a + (b - a) * t, step: (e, x) => (x < e ? 0 : 1),
  smoothstep: (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); },
};

/** A JavaScript function of (P, ...names) from scalar GLSL statements that end in a return. */
export function scalarGLSL(source, ...names) {
  const inline = source.replace(/\/\/.*$/gm, '').replace(/\b(mat(?:Mottle|Jag))\(\)/g, (_, name) => `(${/return ([^;]+);/.exec(pavingFunction(name))[1]})`);
  const code = inline.replace(/\bfloat /g, 'let ').replace(/\bmatP([1-4])\.([rgba])/g, (_, n, c) => `P[${n}][${'rgba'.indexOf(c)}]`);
  const run = new Function(...Object.keys(BUILT_IN), 'P', ...names, code);
  return (P, ...values) => run(...Object.values(BUILT_IN), P, ...values);
}

/** The body of a scalar function of mat-paving.js. */
export function pavingFunction(name) {
  const start = MAT_PAVING_GLSL.indexOf(`float ${name}(`), open = MAT_PAVING_GLSL.indexOf('{', start);
  return MAT_PAVING_GLSL.slice(open + 1, MAT_PAVING_GLSL.indexOf('}', open));
}
