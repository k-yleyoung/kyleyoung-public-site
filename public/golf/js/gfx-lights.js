// Night light list for the WebGPU deferred pass: the street lamps, lit signal lenses and any
// registered light sources (mat-lights.js `matLightSources`) nearest the camera, packed for
// WGSL. The shade pass lights every surface within reach (road, sidewalk, walls, cars, people)
// from the depth-reconstructed position and normal, so lamps throw real pools on everything,
// on top of the baked street-light field the road materials already carry.
//
// Colours follow the fixtures in the Street View survey: cobra heads on the arterials are LED
// (neutral white, a little cool); the downtown acorn lanterns have frosted globes, read as
// warm-white LED retrofits rather than sodium orange.
import { matLightSources } from './mat-lights.js';

export const GFX_MAX_LAMPS = 32;
export const LAMP_COLOURS = Object.freeze({
  led: Object.freeze([0.92, 0.96, 1.0]),
  globe: Object.freeze([1.0, 0.8, 0.56]),
});
const ROW = 7;
const LIMIT = 256;

export const LAMPS_WGSL = /* wgsl */ `
struct Lamps {
  eye: vec4f,                 // camera world position, night amount
  info: vec4f,                // lamp count, gain, reach scale, unused
  point: array<vec4f, ${GFX_MAX_LAMPS}>,  // world position, strength
  colour: array<vec4f, ${GFX_MAX_LAMPS}>, // linear colour, reach (m)
};
@group(0) @binding(10) var<uniform> lamps: Lamps;
// Irradiance from the night light list at a world point with normal n. Inverse-square from a
// head a few metres up, windowed to the lamp's reach so pools end softly.
fn lampLight(world: vec3f, n: vec3f) -> vec3f {
  var sum = vec3f(0.);
  let count = u32(lamps.info.x);
  for (var i = 0u; i < count; i++) {
    let p = lamps.point[i];
    let toLamp = p.xyz - world;
    let d2 = dot(toLamp, toLamp);
    let reach = lamps.colour[i].w;
    if (d2 > reach * reach) { continue; }
    let l = toLamp * inverseSqrt(max(d2, 1e-4));
    let facing = max(dot(n, l), 0.);
    let window = 1. - d2 / (reach * reach);
    sum += lamps.colour[i].rgb * (p.w * facing * window * window * 22. / (d2 + 9.));
  }
  return sum * lamps.info.y;
}`;

/**
 * Collects the lights nearest the camera each frame. write(scene, camera, night, data) fills a
 * Float32Array laid out as the WGSL Lamps struct (8 + 8 * GFX_MAX_LAMPS floats) and returns
 * the lamp count.
 */
export function lampList() {
  const rows = new Float32Array(LIMIT * ROW), dist = new Float32Array(LIMIT), order = new Int32Array(LIMIT);
  const extraReach = new Float32Array(LIMIT);
  const extra = new Float32Array(32 * ROW);
  let glow = null, lenses = null, searched = -Infinity, frame = 0;
  function find(scene) {
    if ((glow?.parent && lenses?.parent) || frame - searched < 240) return;
    searched = frame;
    glow = lenses = null;
    scene.traverse(o => {
      if (!glow && o.geometry?.attributes?.aLamp && o.geometry.isInstancedBufferGeometry) glow = o;
      if (!lenses && o.isInstancedMesh && o.name === 'active signal lenses') lenses = o;
    });
  }
  function write(scene, camera, night, data) {
    frame++;
    data.fill(0, 0, 8);
    const m = camera.matrixWorld.elements;
    const eye = { x: m[12], y: m[13], z: m[14] };
    data[0] = eye.x; data[1] = eye.y; data[2] = eye.z; data[3] = night;
    if (!(night > .05)) return 0;
    find(scene);
    let n = 0;
    const push = (x, y, z, r, g, b, s, reach) => {
      if (n >= LIMIT || !Number.isFinite(x + y + z)) return;
      const o = n * ROW;
      rows[o] = x; rows[o + 1] = y; rows[o + 2] = z; rows[o + 3] = r; rows[o + 4] = g; rows[o + 5] = b; rows[o + 6] = s;
      dist[n] = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
      order[n] = n;
      extraReach[n] = reach;
      n++;
    };
    if (glow?.parent && glow.visible !== false) {
      const a = glow.geometry.attributes.aLamp.array;
      const count = Math.min(glow.geometry.instanceCount, a.length / 4);
      for (let i = 0; i < count; i++) {
        const warm = a[4 * i + 3] > .5;
        const c = warm ? LAMP_COLOURS.globe : LAMP_COLOURS.led;
        push(a[4 * i], a[4 * i + 1], a[4 * i + 2], c[0], c[1], c[2], warm ? .45 : 1, warm ? 14 : 24);
      }
    }
    if (lenses?.parent && lenses.count > 0 && lenses.instanceColor) {
      const m = lenses.instanceMatrix.array, c = lenses.instanceColor.array;
      for (let i = 0; i < lenses.count; i++) {
        const r = c[3 * i], g = c[3 * i + 1], b = c[3 * i + 2], peak = Math.max(r, g, b);
        if (peak < .05) continue;
        push(m[16 * i + 12], m[16 * i + 13], m[16 * i + 14], r / peak, g / peak, b / peak, .12, 7);
      }
    }
    for (const source of matLightSources) {
      let k = 0;
      try { k = Math.min(source(extra, 32) | 0, 32); } catch { k = 0; }
      for (let i = 0; i < k; i++) {
        const o = i * ROW;
        push(extra[o], extra[o + 1], extra[o + 2], extra[o + 3], extra[o + 4], extra[o + 5], .5 * extra[o + 6], 10);
      }
    }
    // Partial selection of the nearest GFX_MAX_LAMPS.
    const keep = Math.min(n, GFX_MAX_LAMPS);
    for (let i = 0; i < keep; i++) {
      let best = i;
      for (let j = i + 1; j < n; j++) if (dist[order[j]] < dist[order[best]]) best = j;
      const t = order[i]; order[i] = order[best]; order[best] = t;
      const o = order[i] * ROW;
      data.set([rows[o], rows[o + 1], rows[o + 2], rows[o + 6]], 8 + 4 * i);
      data.set([rows[o + 3], rows[o + 4], rows[o + 5], extraReach[order[i]]], 8 + 4 * GFX_MAX_LAMPS + 4 * i);
    }
    data[4] = keep;
    data[5] = Math.min(1, Math.max(0, (night - .3) / .5));
    return keep;
  }
  return { write };
}

// The shade pass lights surfaces up to this far in front of the camera (city-lighting.js `night`).
const LIT_DEPTH = 90;
/**
 * Leaves out of a written list the lamps whose light ends before anything the camera sees, in place and in order,
 * and returns how many stay: every pixel goes through the whole list.
 */
export function lampsInView(camera, data) {
  const v = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements;
  const wide = Math.hypot(p[0], 1), high = Math.hypot(p[5], 1), colours = 4 * GFX_MAX_LAMPS;
  let kept = 0;
  for (let i = 0; i < data[4]; i++) {
    const o = 8 + 4 * i, x = data[o], y = data[o + 1], z = data[o + 2];
    const reach = data[o + colours + 3] + .5; // half a metre for rounding
    const across = Math.abs(v[0] * x + v[4] * y + v[8] * z + v[12]);
    const up = Math.abs(v[1] * x + v[5] * y + v[9] * z + v[13]);
    const ahead = -(v[2] * x + v[6] * y + v[10] * z + v[14]);
    if (ahead < -reach || ahead > LIT_DEPTH + reach) continue;
    if (across * p[0] - ahead > reach * wide || up * p[5] - ahead > reach * high) continue;
    const to = 8 + 4 * kept++;
    if (to === o) continue;
    data.copyWithin(to, o, o + 4);
    data.copyWithin(to + colours, o + colours, o + colours + 4);
  }
  return data[4] = kept;
}
