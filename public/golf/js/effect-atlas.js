// The picture every smoke puff, dust cloud, fireball and flame tongue is cut from, drawn by the graphics card itself
// behind the loading screen: no image is downloaded. A small volume of noise is marched once per cell, and each cell
// keeps how light from six sides (right, above, front; left, below, behind) reaches the puff through its own
// thickness, so a puff on screen is lit like a body of smoke from wherever the sun or a fire stands, for a few
// texture reads instead of a noise loop in every pixel of every puff.
//
// Cells: rows 0-7 are four billows, sixteen moments each, from a tight cauliflower to torn wisps; rows 8-11 are two
// flame tongues, sixteen moments each, from the root of the flame to the last lick.
//   A = light from right, above, front; how much it covers      B = light from left, below, behind; inner heat
//   flames: A = heat, core, 0, how much it covers
// Loops in these shaders end at constants: Chrome guards loops with a run-time end, which slows the whole program.
import * as THREE from 'three';

export const ATLAS = Object.freeze({ cols: 8, rows: 12, frames: 16, billows: 4, flames: 2, flameRow: 8 });
const CELL = { low: 64, medium: 128, high: 128 };
const VOLUME = 32;

/** A tiling volume of noise: r billows (cells turned inside out), g b a three smooth fields that push the others about. */
export function noiseVolume(n = VOLUME, seed = 7) {
  let s = seed | 0;
  const random = () => { s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6d2b79f5 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; };
  const cells = 4, points = new Float32Array(cells ** 3 * 3), grid = 4, fields = new Float32Array(grid ** 3 * 3);
  for (let i = 0; i < points.length; i++) points[i] = random();
  for (let i = 0; i < fields.length; i++) fields[i] = random();
  const data = new Uint8Array(n ** 3 * 4), mod = (v, m) => ((v % m) + m) % m, ease = t => t * t * (3 - 2 * t);
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    const px = x / n * cells, py = y / n * cells, pz = z / n * cells, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let near = 9;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const c = (mod(cz + k, cells) * cells * cells + mod(cy + j, cells) * cells + mod(cx + i, cells)) * 3;
      const dx = cx + i + points[c] - px, dy = cy + j + points[c + 1] - py, dz = cz + k + points[c + 2] - pz, d = dx * dx + dy * dy + dz * dz;
      if (d < near) near = d;
    }
    data[o] = Math.round(255 * Math.max(0, 1 - Math.sqrt(near)));
    const gx = x / n * grid, gy = y / n * grid, gz = z / n * grid, ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    const fx = ease(gx - ix), fy = ease(gy - iy), fz = ease(gz - iz);
    for (let f = 0; f < 3; f++) {
      let v = 0;
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        v += fields[(((iz + k) % grid) * grid * grid + ((iy + j) % grid) * grid + (ix + i) % grid) * 3 + f] * (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * (k ? fz : 1 - fz);
      }
      data[o + 1 + f] = Math.round(255 * v);
    }
  }
  return data;
}

const VERTEX = /* glsl */ `
out vec2 vCell;
void main() { vCell = uv * vec2(${ATLAS.cols}.0, ${ATLAS.rows}.0); gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAGMENT = /* glsl */ `
precision highp sampler3D;
uniform sampler3D tVolume;
in vec2 vCell;
layout(location = 0) out vec4 outA;
layout(location = 1) out vec4 outB;
const int STEPS = 28;
const int REACH = 4;
float shape(vec3 p, vec3 q, float f, float n) {
  float r = length(p) / (0.60 + 0.16 * f);
  return smoothstep(0.0, 0.16 + 0.42 * f, 1.0 - r + (n - 0.42) * (1.25 + 0.7 * f) - 0.22 * f);
}
void main() {
  vec2 cell = floor(vCell), at = fract(vCell) * 2.0 - 1.0;
  float index = cell.y * ${ATLAS.cols}.0 + cell.x;
  float turn = floor(index / ${ATLAS.frames}.0), f = mod(index, ${ATLAS.frames}.0) / ${ATLAS.frames - 1}.0;
  vec3 home = vec3(0.17, 0.53, 0.31) * (turn * 1.7 + 1.0);
  float stride = 2.0 / float(STEPS), edge = 1.0 - smoothstep(0.86, 0.98, max(abs(at.x), abs(at.y)));
  float through = 1.0, heat = 0.0, core = 0.0;
  if (turn < ${ATLAS.billows}.0) {
    vec3 plus = vec3(0.0), minus = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      vec3 p = vec3(at, 1.0 - (float(i) + 0.5) * stride);
      if (dot(p, p) > 1.0 || through < 0.01) continue;
      vec3 q = p * 0.40 + home + vec3(0.0, -0.20 * f, 0.07 * f);
      vec3 push = (texture(tVolume, q * 0.9).gba - 0.5) * (0.20 + 0.24 * f);
      q += push;
      float n = texture(tVolume, q * 1.5).r * 0.58 + texture(tVolume, q * 3.3 + 0.3).r * 0.27 + texture(tVolume, q * 7.0 + 0.6).r * 0.15;
      float d = shape(p, q, f, n);
      if (d < 0.004) continue;
      // How much light is left after crossing the puff toward each of the six sides.
      vec3 deepPlus = vec3(0.0), deepMinus = vec3(0.0);
      float along = 0.05;
      for (int k = 0; k < REACH; k++) {
        float w = 0.06 + 0.07 * float(k);
        for (int axis = 0; axis < 3; axis++) {
          vec3 e = vec3(axis == 0 ? 1.0 : 0.0, axis == 1 ? 1.0 : 0.0, axis == 2 ? 1.0 : 0.0) * along;
          deepPlus[axis] += w * shape(p + e, q, f, texture(tVolume, (q + e * 0.40) * 1.5).r);
          deepMinus[axis] += w * shape(p - e, q, f, texture(tVolume, (q - e * 0.40) * 1.5).r);
        }
        along += w * 1.15;
      }
      float taken = 1.0 - exp(-d * stride * 9.0);
      // Two falls of light: straight through, and the soft one that has bounced about inside.
      plus += through * taken * (0.62 * exp(-6.5 * deepPlus) + 0.38 * exp(-1.6 * deepPlus));
      minus += through * taken * (0.62 * exp(-6.5 * deepMinus) + 0.38 * exp(-1.6 * deepMinus));
      heat += through * taken * clamp(1.15 - length(p) * 0.75 + (0.45 - n) * 1.9, 0.0, 1.0);
      through *= 1.0 - taken;
    }
    float cover = 1.0 - through;
    vec3 keep = vec3(1.0 / max(cover, 0.02));
    outA = vec4(plus * keep, cover * edge);
    outB = vec4(minus * keep, heat * keep.x);
    return;
  }
  // A tongue of flame: wide and steady at the root, pulled out and torn as it rises.
  for (int i = 0; i < STEPS; i++) {
    vec3 p = vec3(at, 1.0 - (float(i) + 0.5) * stride);
    float h = p.y * 0.5 + 0.5;
    vec3 q = vec3(p.x * 0.42, p.y * 0.26 - f * 0.55, p.z * 0.42) + home;
    vec3 push = texture(tVolume, q * 0.85).gba - 0.5;
    p.xz += push.xy * vec2(1.25, 0.8) * h * (0.7 + 0.6 * f);
    float n = texture(tVolume, q * 1.3 + push * 0.22).r * 0.62 + texture(tVolume, q * 3.1 + push * 0.4).r * 0.38;
    float wide = mix(0.50, 0.10, pow(h, 0.85)) * smoothstep(-0.05, 0.16, h) * (1.0 - 0.25 * f);
    float s = 1.0 - length(p.xz) / max(wide, 0.02) + (n - 0.46) * (0.7 + 2.3 * h + 1.0 * f) - f * (0.25 + 0.9 * h) - smoothstep(0.72, 1.0, h) * 1.5;
    float d = smoothstep(0.0, 0.55, s);
    float taken = 1.0 - exp(-d * stride * 5.0);
    heat += through * taken * clamp(d * (1.25 - 0.75 * h) + 0.1, 0.0, 1.0);
    core += d * stride;
    through *= 1.0 - taken;
  }
  float cover = 1.0 - through;
  outA = vec4(heat / max(cover, 0.02), clamp(core, 0.0, 1.0), 0.0, cover * edge);
  outB = vec4(0.0);
}
`;

/**
 * The atlas for one renderer: `a` and `b` are its textures. `prepare()` hands the program to the driver, `draw()` fills
 * the cells (once; again after the graphics context was lost). Draw it behind the loading screen, never in a frame.
 */
export class EffectAtlas {
  constructor(tier = 'medium') {
    const cell = CELL[tier] ?? CELL.medium;
    this.target = new THREE.WebGLRenderTarget(ATLAS.cols * cell, ATLAS.rows * cell, {
      count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    });
    [this.a, this.b] = this.target.textures;
    this.a.name = 'effect atlas a';
    this.b.name = 'effect atlas b';
    this.volume = null;
    this.made = this.asked = false;
    this.row = 0; // the next to draw
    this.lost = null;
  }

  #set() {
    if (this.scene) return;
    const volume = this.volume = new THREE.Data3DTexture(noiseVolume(), VOLUME, VOLUME, VOLUME);
    volume.wrapS = volume.wrapT = volume.wrapR = THREE.RepeatWrapping;
    volume.minFilter = volume.magFilter = THREE.LinearFilter;
    volume.unpackAlignment = 1;
    volume.needsUpdate = true;
    const material = this.material = new THREE.ShaderMaterial({
      name: 'effect atlas', glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { tVolume: { value: volume } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(quad);
    this.quad = quad;
    this.camera = new THREE.Camera();
  }

  /** Give the program to the driver, so draw() does not wait for it later. */
  prepare(renderer) {
    if (this.made || this.asked) return;
    this.asked = true;
    this.#set();
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.compile(this.scene, this.camera);
    renderer.setRenderTarget(before);
  }

  /**
   * Fill the cells, a row at a time so that no single draw is long. Without `wait` it is one row a call, and none before
   * the program has linked: call it every frame until it is `made`.
   */
  draw(renderer, wait = true) {
    if (this.made) return;
    if (!this.asked) this.prepare(renderer);
    const program = renderer.properties?.get(this.material)?.currentProgram;
    if (!wait && program?.isReady?.() === false) return;
    program?.getUniforms?.(); // linked now, so that program-guard.js does not leave the draws out
    const before = renderer.getRenderTarget(), auto = renderer.autoClear, target = this.target, row = target.height / ATLAS.rows;
    renderer.autoClear = false;
    target.scissorTest = true;
    for (let last = wait ? ATLAS.rows : this.row + 1; this.row < last; this.row++) {
      target.scissor.set(0, this.row * row, target.width, row);
      // Mip levels once, with the last row.
      for (const t of target.textures) t.generateMipmaps = this.row === ATLAS.rows - 1;
      renderer.setRenderTarget(target);
      renderer.render(this.scene, this.camera);
    }
    renderer.setRenderTarget(before);
    renderer.autoClear = auto;
    if (this.row < ATLAS.rows) return;
    this.made = true;
    this.row = 0;
    this.quad.geometry.dispose();
    this.material.dispose();
    this.volume.dispose();
    this.scene = this.quad = this.material = this.volume = null;
    this.asked = false;
    if (!this.lost) {
      this.lost = () => { this.made = false; this.row = 0; };
      this.canvas = renderer.domElement;
      this.canvas?.addEventListener?.('webglcontextrestored', this.lost);
    }
  }

  dispose() {
    this.canvas?.removeEventListener?.('webglcontextrestored', this.lost);
    this.target.dispose();
    this.volume?.dispose();
    this.material?.dispose();
    this.quad?.geometry.dispose();
  }
}

const atlases = {};
/** One atlas per tier for the page: indoors and outdoors cut from the same one. */
export const effectAtlas = tier => atlases[tier] ??= new EffectAtlas(tier);
