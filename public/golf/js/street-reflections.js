// A small, world-aligned height field for nearby glazing. A pane can see
// buildings behind the player without rendering a second city or reading
// the framebuffer. Grid coordinates stay snapped as the player travels.
import * as THREE from 'three';
import { residentialCrownLookup } from './residential-photo-trees.js';

const span = 160,
  cell = 0.5,
  size = span / cell,
  chunk = 64;
const byte = (value) => Math.max(0, Math.min(255, Math.round(value)));
const index = (x, z) => Math.floor(x / chunk) + 8192 * Math.floor(z / chunk);
const pixel = (distance) => Math.max(0, Math.min(size, Math.ceil(distance / cell - 0.5)));

// Standing water on roads and lots samples the same block. Ground materials are built
// before this grid, so they hold these shared uniform objects; the newest grid fills them.
// uPuddleBlock.w stays 0 (no march) until a grid exists and has been centred.
const emptyBlock = new THREE.DataTexture(new Uint8Array(4), 1, 1);
emptyBlock.needsUpdate = true;
export const PUDDLE_BLOCK = { tPuddleBlock: { value: emptyBlock }, uPuddleBlock: { value: new THREE.Vector4(0, 0, 0, 0) } };

export function streetReflections(world, styleFor) {
  const values = new Uint8Array(size * size * 4);
  const texture = new THREE.DataTexture(values, size, size);
  texture.name = 'Reflected block';
  const origin = new THREE.Vector4(0, 0, 0, 0);
  const uniforms = { tBlock: { value: texture }, uBlock: { value: origin } };
  PUDDLE_BLOCK.tPuddleBlock.value = texture;
  PUDDLE_BLOCK.uPuddleBlock.value = origin;
  const grade = (x, z) => world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z);
  const cells = new Map();
  const fit = residentialCrownLookup(world.course);
  function tile(x, z) {
    const key = index(x, z);
    if (!cells.has(key)) cells.set(key, { buildings: [], crowns: [] });
    return cells.get(key);
  }
  const trees = world.trees;
  for (let i = 0; i < (trees?.length ?? 0); i += 5) {
    if (trees[i + 2] > 1.5 && trees[i + 3] > 0.45) tile(trees[i], trees[i + 1]).crowns.push(i);
  }
  for (const b of world.course.buildings ?? []) {
    if (!b.poly?.length || !(b.height >= 1.5)) continue;
    const xs = b.poly.map((p) => p[0]),
      zs = b.poly.map((p) => p[1]);
    const left = Math.floor(Math.min(...xs) / chunk),
      top = Math.floor(Math.min(...zs) / chunk);
    const right = Math.floor(Math.max(...xs) / chunk),
      bottom = Math.floor(Math.max(...zs) / chunk);
    for (let z = top; z <= bottom; z++) for (let x = left; x <= right; x++) tile(x * chunk, z * chunk).buildings.push(b);
  }
  let ox, oz, y0;
  function drawBuilding(b) {
    const zs = b.poly.map((v) => v[1]);
    const z0 = pixel(Math.min(...zs) - oz),
      z1 = pixel(Math.max(...zs) - oz);
    if (z1 <= z0 || b.poly.every((v) => v[0] < ox) || b.poly.every((v) => v[0] > ox + span)) return;
    const floor = Math.min(...b.poly.map(([x, z]) => grade(x, z)));
    const height = byte(b.height * 8);
    const ground = byte((floor - y0) * 4);
    const colour = b.locustRow?.tint ?? parseInt((styleFor(b)?.wallColour ?? '#a59885').slice(1), 16);
    const r = colour >> 16,
      g = (colour >> 8) & 255,
      blue = colour & 255;
    // Store intensity and a warm/cool axis. Muted reflections keep the
    // brick and clapboard hues without losing a channel to a colour map.
    const ink = byte(0.27 * r + 0.57 * g + 0.16 * blue);
    const hue = Math.max(1, Math.min(127, 64 + Math.round((r - blue) * 0.52)));
    const rings = [b.poly, ...(b.courtyards ?? [])];
    const hits = [];
    for (let row = z0; row < z1; row++) {
      const z = oz + (row + 0.5) * cell;
      hits.length = 0;
      for (const ring of rings) {
        let a = ring.at(-1);
        for (const p of ring) {
          if (a[1] > z !== p[1] > z) hits.push(a[0] + ((p[0] - a[0]) * (z - a[1])) / (p[1] - a[1]));
          a = p;
        }
      }
      hits.sort((a, b) => a - b);
      for (let i = 1; i < hits.length; i += 2) {
        const end = pixel(hits[i] - ox);
        for (let x = pixel(hits[i - 1] - ox); x < end; x++) {
          const k = (row * size + x) * 4;
          if (values[k + 3] && values[k + 3] < 128 && values[k] * 2 + values[k + 1] > ground * 2 + height) continue;
          values[k] = ground;
          values[k + 1] = height;
          values[k + 2] = ink;
          values[k + 3] = hue;
        }
      }
    }
  }
  function drawCrown(i) {
    const x = trees[i],
      z = trees[i + 1],
      h = trees[i + 2],
      r = trees[i + 3],
      kind = trees[i + 4];
    if (x < ox - 20 || x > ox + span + 20 || z < oz - 20 || z > oz + span + 20) return;
    const profile = fit?.(x, z, h, r, kind);
    const a = profile?.major ?? (kind ? Math.min(r, h * 0.26) : r);
    const b = profile?.minor ?? a;
    const cos = Math.cos(profile?.angle ?? 0),
      sin = Math.sin(profile?.angle ?? 0);
    const max = Math.max(a, b);
    const y = grade(x, z),
      depth = h - (profile?.base ?? h * (kind ? 0.13 : 0.28));
    const x0 = pixel(x - ox - max),
      x1 = pixel(x - ox + max);
    const z0 = pixel(z - oz - max),
      z1 = pixel(z - oz + max);
    for (let row = z0; row < z1; row++) {
      const dz = oz + (row + 0.5) * cell - z;
      for (let column = x0; column < x1; column++) {
        const dx = ox + (column + 0.5) * cell - x;
        const d = ((dx * cos - dz * sin) / a) ** 2 + ((dx * sin + dz * cos) / b) ** 2;
        if (d >= 1) continue;
        const half = 0.5 * depth * Math.sqrt(1 - d);
        const floor = byte(4 * (y - y0 + h - 0.5 * depth - half));
        const height = byte(16 * half);
        const k = (row * size + column) * 4;
        // Keep opaque walls in front of overlapping canopy returns.
        if (values[k + 3] && (values[k + 3] < 128 || values[k] * 2 + values[k + 1] > floor * 2 + height)) continue;
        values[k] = floor;
        values[k + 1] = height;
        values[k + 2] = byte(255 * (1 - d));
        values[k + 3] = 255;
      }
    }
  }
  function update(x, z, force = false) {
    if (!force && Math.abs(x - ox - span / 2) < 12 && Math.abs(z - oz - span / 2) < 12) return false;
    ox = Math.round(x / 8) * 8 - span / 2;
    oz = Math.round(z / 8) * 8 - span / 2;
    y0 = Math.round(grade(x, z)) - 32;
    values.fill(0);
    const buildings = new Set();
    for (let j = Math.floor((oz - 20) / chunk); j <= Math.floor((oz + span + 20) / chunk); j++) {
      for (let i = Math.floor((ox - 20) / chunk); i <= Math.floor((ox + span + 20) / chunk); i++) {
        const bucket = cells.get(index(i * chunk, j * chunk));
        if (!bucket) continue;
        for (const b of bucket.buildings) buildings.add(b);
        for (const n of bucket.crowns) drawCrown(n);
      }
    }
    for (const b of buildings) drawBuilding(b);
    origin.set(ox, oz, y0, 1 / span);
    texture.needsUpdate = true;
    return true;
  }
  return { uniforms, update, texture };
}

export const STREET_REFLECTION_GLSL = /* glsl */ `
#ifdef STREET_REFLECTION
uniform sampler2D tBlock;
uniform vec4 uBlock;
vec3 reflectedStreet(vec3 start, vec3 ray, vec3 background, vec3 sky, float dist) {
  float strength=1.-smoothstep(19.,36.,dist);
  if (strength<=0. || abs(ray.y)>.83) return background;
  vec3 result=mix(background, sky, smoothstep(-.06,.15,ray.y));
  // At most 40 m beyond the glass. Sample the opening in each crown
  // from below and stop at the nearest occupied wall or leaf cluster.
  for (int i=0; i<24; i++) {
    float t=1.4+float(i)*1.65;
    vec3 p=start+ray*t;
    vec2 uv=(p.xz-uBlock.xy)*uBlock.w;
    if (min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))<=.001) break;
    vec4 site=textureLod(tBlock,uv,0.)*255.;
    if (site.a<.5) continue;
    float h=p.y-(uBlock.z+site.r*.25);
    float top=site.g*.125;
    if (h<-.08 || h>top+.12) continue;
    vec3 reflected;
    if (site.a>128.) {
      float spray=vnoise((p.xz + p.y*vec2(.74,-.31))*2.4);
      if (spray+site.b/640.<.39) continue;
      reflected=mix(vec3(.016,.029,.019),vec3(.189,.249,.11),spray*spray);
    } else {
      float warm=(site.a-64.)/136.;
      vec3 paint=max(vec3(.04),vec3(site.b/255.)+warm*vec3(.73,-.16,-1.05));
      float roof=smoothstep(top-.65,top-.48,h);
      reflected=mix(.58*paint*paint,vec3(.093,.078,.074),roof);
      reflected*=.68+.32*smoothstep(0.,2.8,h);
    }
    result=mix(result,reflected,1.-smoothstep(31.,40.,t));
    break;
  }
  return mix(background,result,strength*.91);
}
#endif
`;

// Mirror image of the block in a puddle: march the reflected ray up from the water.
// Walls stand on their footprints, crowns float at their measured heights. Needs NOISE_GLSL.
export const PUDDLE_REFLECTION_GLSL = /* glsl */ `
uniform sampler2D tPuddleBlock;
uniform vec4 uPuddleBlock;
vec3 puddleBlock(vec3 start, vec3 ray, vec3 sky, float dist) {
  float strength = (1. - smoothstep(26., 44., dist)) * step(1e-6, uPuddleBlock.w);
  if (strength <= 0. || ray.y <= 0.) return sky;
  // March only to find the hit; shade it once after the loop. The bound depends on a
  // uniform so the compiler keeps a small loop instead of unrolling 22 copies of it.
  int steps = 22 + int(min(0., uPuddleBlock.w));
  vec3 p = start;
  vec4 site = vec4(0.);
  float t = 0., h = 0., spray = 0.;
  bool hit = false;
  for (int i = 0; i < steps; i++) {
    t = 0.6 + float(i) * (0.9 + 0.06 * float(i));
    p = start + ray * t;
    vec2 uv = (p.xz - uPuddleBlock.xy) * uPuddleBlock.w;
    if (min(min(uv.x, uv.y), min(1. - uv.x, 1. - uv.y)) <= .001) break;
    site = textureLod(tPuddleBlock, uv, 0.) * 255.;
    if (site.a < .5) continue;
    h = p.y - (uPuddleBlock.z + site.r * .25);
    if (h < -.1 || h > site.g * .125 + .15) continue;
    if (site.a > 128.) {
      spray = vnoise((p.xz + p.y * vec2(.74, -.31)) * 2.4);
      if (spray + site.b / 640. < .37) continue;
    }
    hit = true;
    break;
  }
  if (!hit) return sky;
  float top = site.g * .125;
  vec3 seen, lamp = vec3(0.);
  if (site.a > 128.) {
    seen = mix(vec3(.018, .03, .02), vec3(.16, .21, .10), spray * spray);
  } else {
    float warm = (site.a - 64.) / 136.;
    vec3 paint = max(vec3(.04), vec3(site.b / 255.) + warm * vec3(.73, -.16, -1.05));
    float eave = smoothstep(top - .7, top - .45, h);
    // Facade albedo, muted: the stored warm axis saturates once squared.
    vec3 albedo = .62 * paint * paint;
    albedo = mix(vec3(dot(albedo, vec3(.2126, .7152, .0722))), albedo, .45);
    seen = mix(albedo, vec3(.09, .08, .075), eave);
    // Storeys: rows of dark glass above a shopfront, so a reflected facade reads as a
    // building rather than a flat patch of paint. After dusk some rooms and the shops glow.
    float storey = fract((h - 3.3) / 3.6);
    float tall = step(7., top);
    float row = tall * step(3.3, h) * smoothstep(.16, .24, storey) * (1. - smoothstep(.6, .68, storey));
    float shop = tall * step(.35, h) * (1. - smoothstep(2.7, 3.1, h));
    float sash = (1. - tall) * smoothstep(.85, .95, h) * (1. - smoothstep(2., 2.1, h));
    float glass = max(max(.75 * row, .85 * shop), .45 * sash) * (1. - eave);
    seen = mix(seen, mix(vec3(.03, .035, .045), sky * .35, .5), glass);
    // The foot of a wall sees little sky: dark where a grazing puddle reflection lands.
    seen *= .38 + .62 * smoothstep(0., 3., h);
    // A ray that low has met the kerb face and the pavement in front first: grey concrete.
    seen = mix(vec3(.085, .082, .078), seen, smoothstep(.25, .7, h));
    // Bays along the facade (about 4.5 m, between piers); some shops and rooms are lit.
    float along = dot(p.xz, normalize(vec2(-ray.z, ray.x) + 1e-5)) / 4.5;
    float bay = smoothstep(.08, .2, fract(along)) * (1. - smoothstep(.8, .92, fract(along)));
    float id = fract(sin(floor(along) * 12.9 + floor(h / 3.6) * 78.2 + top) * 43758.5);
    seen = mix(seen, albedo * .8, (1. - bay) * glass);
    lamp = vec3(1., .72, .45) * .45 * smoothstep(.55, .9, uNight) * glass * bay
      * (shop * step(.35, id) + .6 * row * step(.6, id));
  }
  // Lit by the current sky (daylight horizon ~0.76): dim at dusk, dark at night, like the
  // facades themselves, instead of a fixed daylight colour.
  seen = seen * clamp(uHorizon / .76, vec3(.015), vec3(1.15)) + lamp;
  return mix(sky, mix(sky, seen, 1. - smoothstep(30., 42., t)), strength);
}
`;
