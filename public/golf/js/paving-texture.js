// The one small tiling texture behind every paved surface: road ribbons, lots on the ground
// tiles, drives, walks and kerbs. It is computed here (no download, no scan), without any
// low-frequency tone in the stone channels, so the tile does not show as it repeats.
//
//   R  asphalt: graded aggregate in a dark binder (tone and height)
//   G  fractal noise over seven octaves, for stains, wear and wandering edges
//   B  crushed stone: angular pieces, each with its own tone and tilt, dark gaps
//   A  signed distance to a wandering crack network, +-PAVING_CRACK texels over the full range
//
// R, G and B average 0.5, and A has about as much of one sign as of the other. mat-paving.js reads it at several turned scales.
import * as THREE from 'three';

export const PAVING_CRACK = 6;

function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Adds one octave of periodic smooth noise (`cells` lattice cells across the tile). */
function octave(out, size, cells, amplitude, rnd) {
  const lattice = new Float32Array(cells * cells);
  for (let i = 0; i < lattice.length; i++) lattice[i] = (rnd() - 0.5) * 2 * amplitude;
  const at = new Int32Array(size), next = new Int32Array(size), mix = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const u = (i * cells) / size, k = Math.floor(u), f = u - k;
    at[i] = k; next[i] = (k + 1) % cells; mix[i] = f * f * (3 - 2 * f);
  }
  const row = new Float32Array(cells);
  for (let y = 0; y < size; y++) {
    const a = at[y] * cells, b = next[y] * cells, fy = mix[y];
    for (let c = 0; c < cells; c++) row[c] = lattice[a + c] + (lattice[b + c] - lattice[a + c]) * fy;
    for (let x = 0, o = y * size; x < size; x++, o++) {
      const p = row[at[x]];
      out[o] += p + (row[next[x]] - p) * mix[x];
    }
  }
}

/** Removes everything wider than about `reach` texels, then sets mean 0.5 and the given spread. */
function level(values, size, reach, spread) {
  if (reach) {
    // Two wrapped box blurs, rows then columns.
    const wide = 2 * reach + 1, smooth = Float32Array.from(values), line = new Float32Array(size);
    for (const [step, stride] of [[1, size], [size, 1]]) for (let l = 0; l < size; l++) {
      const base = l * stride;
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += smooth[base + ((k + size) % size) * step];
      for (let k = 0; k < size; k++) {
        line[k] = sum / wide;
        sum += smooth[base + ((k + reach + 1) % size) * step] - smooth[base + ((k - reach + size) % size) * step];
      }
      for (let k = 0; k < size; k++) smooth[base + k * step] = line[k];
    }
    for (let i = 0; i < values.length; i++) values[i] -= smooth[i];
  }
  let mean = 0, square = 0;
  for (let i = 0; i < values.length; i++) mean += values[i];
  mean /= values.length;
  for (let i = 0; i < values.length; i++) square += (values[i] - mean) ** 2;
  const scale = spread / Math.sqrt(square / values.length);
  for (let i = 0; i < values.length; i++) values[i] = 0.5 + (values[i] - mean) * scale;
  return values;
}

/** Graded stones in a dark binder, small ones first so the large ones sit on top. */
function aggregate(size, rnd) {
  const out = new Float32Array(size * size), mask = size - 1;
  for (let i = 0; i < out.length; i++) out[i] = 0.16 + 0.2 * rnd();
  const count = Math.round(size * size * 0.1);
  for (let n = 0; n < count; n++) {
    const size1 = n / count;
    const r = 0.8 + 0.8 * size1 + 1.5 * size1 ** 6 * rnd();
    const cx = rnd() * size, cy = rnd() * size, turn = rnd() * Math.PI, flat = 0.62 + 0.38 * rnd();
    const c = Math.cos(turn) / r, s = Math.sin(turn) / r;
    const dark = rnd() < 0.25, tone = dark ? 0.2 + 0.2 * rnd() : 0.42 + 0.5 * rnd();
    const reach = Math.ceil(r + 0.5);
    for (let y = Math.floor(cy) - reach; y <= cy + reach; y++) for (let x = Math.floor(cx) - reach; x <= cx + reach; x++) {
      const dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = (dy * c - dx * s) / flat;
      const d = Math.sqrt(u * u + v * v), cover = Math.min(1, Math.max(0, (1 - d) * r + 0.35));
      if (cover <= 0) continue;
      const o = (y & mask) * size + (x & mask);
      out[o] += (tone * (1.05 - 0.22 * d) - out[o]) * cover;
    }
  }
  return level(out, size, 9, 0.17);
}

/** Crushed rock: jittered angular pieces of two sizes, each a tilted facet with a dark gap round it. */
function crushed(size, rnd) {
  const out = new Float32Array(size * size), near = new Float32Array(size * size).fill(1e9);
  const next = new Float32Array(size * size).fill(1e9), owner = new Int32Array(size * size), mask = size - 1;
  const cells = size >> 3, sites = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const pieces = rnd() < 0.42 ? 3 : 1; // a gap between large stones holds small ones
    for (let k = 0; k < pieces; k++) sites.push((i + rnd()) * 8, (j + rnd()) * 8, 0.3 + 0.7 * rnd(), (rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.16, 0.8 + 0.5 * rnd());
  }
  for (let q = 0; q < sites.length; q += 6) {
    const sx = sites[q], sy = sites[q + 1], squash = sites[q + 5];
    for (let y = Math.floor(sy) - 8; y <= sy + 8; y++) for (let x = Math.floor(sx) - 8; x <= sx + 8; x++) {
      // A mixed metric gives the pieces straight, broken edges.
      const ax = Math.abs(x - sx) * squash, ay = Math.abs(y - sy) / squash;
      const d = Math.max(ax, ay) * 0.45 + Math.sqrt(ax * ax + ay * ay) * 0.55, o = (y & mask) * size + (x & mask);
      if (d < near[o]) { next[o] = near[o]; near[o] = d; owner[o] = q; } else if (d < next[o]) next[o] = d;
    }
  }
  for (let y = 0, o = 0; y < size; y++) for (let x = 0; x < size; x++, o++) {
    const q = owner[o], wrap = (v) => v - size * Math.round(v / size);
    const facet = wrap(x - sites[q]) * sites[q + 3] + wrap(y - sites[q + 1]) * sites[q + 4];
    const body = Math.min(1, Math.max(0, (next[o] - near[o]) / 1.5));
    out[o] = 0.1 + body * (0.15 + 0.6 * sites[q + 2] + facet) + 0.08 * rnd();
  }
  return level(out, size, 14, 0.19);
}

/**
 * Signed distance (texels) to a net of wandering lines, four along each axis. Crossing any line changes
 * the sign (an even number closes over the wrap), so the interpolated zero stays sharp, unlike a plain
 * distance. The lines follow the compass like the town's streets, as shrinkage cracks do.
 */
function cracks(size, rnd) {
  const out = new Float32Array(size * size).fill(1e9), side = new Int8Array(size * size).fill(1), lines = 4;
  const path = new Float32Array(size), secant = new Float32Array(size);
  for (const [step, stride] of [[1, size], [size, 1]]) for (let n = 0; n < lines; n++) {
    path.fill((n + 0.12 + 0.76 * rnd()) * size / lines);
    for (let cells = 3, a = 0.062 * size; cells <= size / 4; cells *= 2, a *= cells < 24 ? 0.5 : 0.62) {
      const knots = Float32Array.from({ length: cells }, () => (rnd() - 0.5) * 2 * a);
      for (let i = 0; i < size; i++) {
        const u = i * cells / size, k = Math.floor(u), f = u - k;
        path[i] += knots[k] + (knots[(k + 1) % cells] - knots[k]) * f * f * (3 - 2 * f);
      }
    }
    for (let i = 0; i < size; i++) secant[i] = 1 / Math.hypot(1, (path[(i + 3) % size] - path[(i - 3 + size) % size]) / 6);
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
      const o = i * step + j * stride, d = j - path[i];
      if (Math.floor(d / size) & 1) side[o] = -side[o]; // a line that wanders over the tile's edge comes back on the other side
      const near = Math.abs(d - size * Math.round(d / size)) * secant[i];
      if (near < out[o]) out[o] = near;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = 0.5 + 0.5 * side[i] * Math.min(1, out[i] / PAVING_CRACK);
  return out;
}

/** The packed RGBA texels; `size` is a power of two. */
export function pavingTexels(size = 512) {
  const rnd = random(0x15f50b7d), noise = new Float32Array(size * size);
  for (let c = 4, a = 1; c <= size / 4; c *= 2, a *= 0.72) octave(noise, size, c, a, rnd);
  const channels = [aggregate(size, rnd), level(noise, size, 0, 0.17), crushed(size, rnd), cracks(size, rnd)];
  const texels = new Uint8Array(size * size * 4);
  for (let c = 0; c < 4; c++) for (let i = 0, o = c; i < size * size; i++, o += 4) texels[o] = Math.min(255, Math.max(0, channels[c][i] * 255 + 0.5));
  return texels;
}

export function pavingTexture(size, anisotropy = 1) {
  const texture = new THREE.DataTexture(pavingTexels(size), size, size, THREE.RGBAFormat);
  texture.name = 'Paving';
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, anisotropy);
  texture.needsUpdate = true;
  return texture;
}
