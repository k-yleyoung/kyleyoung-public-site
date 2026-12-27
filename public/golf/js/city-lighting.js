// Frame pipeline for the existing GLSL city. WebGL renders the city once (jittered for
// temporal anti-aliasing); colour and depth move to WebGPU on the GPU, without reading
// pixels into JS. WebGPU adds cascaded sun shadows, contact shading, directional aerial
// perspective and light shafts, resolves TAA, meters exposure, blooms lamps and glints,
// motion-blurs fast driving and finishes with ACES and a photographic grade. The original
// canvas stays the input surface and the immediately available fallback. Tiers without
// WebGPU get the lighter WebGL post (gfx-webgl-post.js).
// First: registers the environment probe before any material shader is composed.
import './gfx-environment.js';
import * as THREE from 'three';
import { SHADOW_STRENGTH, SHADOW_TINT, sunlightPass, sunShader } from './sunlight.js';
import { preferGPU } from './gallery-renderer.js';
import { gfxPath, gfxSettings, GFX_TIERS, HALTON, JITTER } from './gfx-quality.js';
import { movers, MOVER_FLOATS, MOVERS_WGSL } from './gfx-movers.js';
import { ACES_WGSL, AERIAL_EXTINCTION, GRADE_WGSL, lookCut, postParameters } from './gfx-post.js';
import { FAR_LAND } from './terrain.js';
import { webglPost } from './gfx-webgl-post.js';
import { installSky, ringMean, scatterTable, skyTemporal } from './gfx-sky.js';
import { GFX_MAX_LAMPS, LAMPS_WGSL, lampList, lampsInView } from './gfx-lights.js';
import { CASCADE_REACH, CASCADE_REACH_M } from './canopy-shadows.js';

const FULLSCREEN = /* wgsl */ `
@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2. - 1., 0., 1.);
}`;

// Direct sun to sky light on a surface per unit of sun cosine, as the city materials light it
// (terrain ~.68/.45, facades ~.84/.53). Shadows take away the sun's share only.
export const SUN_SHARE = 1.5;

export const lighting = /* wgsl */ `
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var depth: texture_2d<f32>;
@group(0) @binding(2) var<uniform> lens: vec4f; // near, far, inverse focal length in pixels, pixel scale

@group(0) @binding(3) var occlusion: texture_2d<f32>;
@group(0) @binding(4) var storeAO: texture_storage_2d<rgba16float, write>;
// Bindings 5 to 8 (sun, sunlight, pcf, farlight) are declared in sunlight.js.
struct Air {
  fog: vec4f,          // material fog colour (linear), density
  eye: vec4f,          // golden-hour grade, height above the far land, wetness, debug view
  haze: vec4f,         // extinction of clear air per metre (rgb)
  sunAxis: vec4f,      // sky sun azimuth (x, z) in world space, frame phase, temporal AO phase
  toWorld: mat4x4f,    // view to world rotation
  ring: array<vec4f, 6>, // fog colour ratio from the sun side (0) to the opposite side (5)
  tune: vec4f,         // the look panel: share of contact shading, sun shadow, shafts and wet reflections to take away
};
@group(0) @binding(9) var<uniform> air: Air;
${sunShader}
${LAMPS_WGSL}
${FULLSCREEN}

fn distanceAt(pixel: vec2i, limit: vec2i) -> f32 {
  let packed = textureLoad(depth, clamp(pixel, vec2i(0), limit), 0);
  let d = dot(packed.rgb, vec3f(1., 1./255., 1./65025.));
  return lens.x / max(lens.x / lens.y, 1. - d * (1. - lens.x / lens.y));
}

// A pair of horizons cancels the slope of a flat road or roof. Ignore samples
// across deep silhouettes and taper from centimetre-scale trim to whole porches.
fn horizon(p: vec2i, limit: vec2i, delta: vec2i, z: f32, reach: f32) -> f32 {
  let gap = z - distanceAt(p + delta, limit);
  let radius = max(length(vec2f(delta)) * lens.z * z, .001);
  // A drop behind a silhouette must cancel its opposite horizon too.
  let weight = select(1., 1. - smoothstep(.15 * reach, reach, gap), gap > 0.);
  return gap * inverseSqrt(radius * radius + gap * gap) * weight;
}

@compute @workgroup_size(8, 8)
fn contact(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy) * 2;
  let limit = vec2i(textureDimensions(depth)) - 1;
  if (any(p > limit)) { return; }
  let z = distanceAt(p, limit);
  var ao = 0.;
  if (z < 75.) {
    let span = clamp(.4 / (lens.z * z), 4., 22. * lens.w);
    // Sample the actual half-resolution grid. Taking every other point of
    // the full-resolution sequence produced diagonal bands on planar walls.
    // Vary the pattern only when temporal accumulation can integrate it.
    let phase = fract(52.982 * fract(dot(vec2f(id.xy), vec2f(.06711,.00584))) + air.sunAxis.w);
    let angle = 3.14159 * phase;
    let dir = vec2f(cos(angle),sin(angle));
    let rotation = mat2x2f(dir,vec2f(-dir.y,dir.x));
    let axis = array<vec2f, 4>(
      vec2f(.14,0.), vec2f(0.,.18), vec2f(.48,.16), vec2f(-.44,.64));
    for (var i = 0; i < 4; i++) {
      let delta = vec2i(round(rotation * axis[i] * span));
      let pair = horizon(p, limit, delta, z, .78) + horizon(p, limit, -delta, z, .78);
      ao += clamp(pair - .065, 0., 1.);
    }
    ao *= .135;
    // Wider grounding ring (~1.4 m): darkens pavement and lawn where it meets
    // walls, porches, kerbs, parked cars and tree trunks, so assets sit on the
    // ground instead of floating.
    let wide = clamp(1.4 / (lens.z * z), 10., 56. * lens.w);
    let ring = array<vec2f, 2>(vec2f(.92,.38), vec2f(-.38,.92));
    var ground = 0.;
    for (var i = 0; i < 2; i++) {
      let delta = vec2i(round(rotation * ring[i] * wide));
      let pair = horizon(p, limit, delta, z, 2.4) + horizon(p, limit, -delta, z, 2.4);
      ground += clamp(pair - .1, 0., 1.);
    }
    // Widest ring (~3 m): porch floors under their roofs and road under car bodies.
    var porch = 0.;
    if (z < 45.) {
      let far = clamp(3.2 / (lens.z * z), 14., 90. * lens.w);
      let farRing = array<vec2f, 2>(vec2f(.66,-.75), vec2f(.75,.66));
      for (var i = 0; i < 2; i++) {
        let delta = vec2i(round(rotation * farRing[i] * far));
        let pair = horizon(p, limit, delta, z, 4.5) + horizon(p, limit, -delta, z, 4.5);
        porch += clamp(pair - .12, 0., 1.);
      }
    }
    ao += .066 * porch;
    ao = min(ao + .098 * ground, .6) * (1. - smoothstep(30.,75.,z));
  }
  textureStore(storeAO, vec2i(id.xy), vec4f(ao, z, 0., 1.));
}

fn toLinear(c: vec3f) -> vec3f {
  return select(pow((c + .055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(.04045));
}
fn viewAt(p: vec2i, size: vec2f, z: f32) -> vec3f {
  return vec3f((vec2f(p) + .5 - size * .5) * vec2f(1., -1.) * lens.z * z, -z);
}
// Normals from depth: take the flatter side on each axis so silhouettes stay clean.
fn normalAt(p: vec2i, limit: vec2i, size: vec2f, centre: vec3f) -> vec3f {
  let l = viewAt(p - vec2i(1,0), size, distanceAt(p - vec2i(1,0), limit));
  let r = viewAt(p + vec2i(1,0), size, distanceAt(p + vec2i(1,0), limit));
  let d = viewAt(p + vec2i(0,1), size, distanceAt(p + vec2i(0,1), limit));
  let u = viewAt(p - vec2i(0,1), size, distanceAt(p - vec2i(0,1), limit));
  let dx = select(r - centre, centre - l, abs(centre.z - l.z) < abs(r.z - centre.z));
  let dy = select(centre - d, u - centre, abs(u.z - centre.z) < abs(centre.z - d.z));
  return normalize(cross(dx, dy));
}
// Fog colour toward this direction: brighter and warmer toward the sun, bluer away.
fn hazeColour(world: vec3f) -> vec3f {
  let flat = normalize(world.xz + vec2f(1e-5));
  let t = clamp(acos(clamp(dot(flat, air.sunAxis.xy), -1., 1.)) / 3.14159, 0., 1.) * 5.;
  let i = min(u32(t), 4u);
  return air.fog.rgb * mix(air.ring[i].rgb, air.ring[i + 1u].rgb, t - f32(i));
}

// Wet ground mirrors the bright lights above it in screen space: street lamps, headlights,
// light bars, lit windows and signs, smeared toward the viewer as on real wet asphalt.
fn wetReflection(pos: vec2f, limit: vec2i, size: vec2f, centre: vec3f, n: vec3f) -> vec3f {
  let v = normalize(centre);
  let r = reflect(v, n);
  let fresnel = .02 + .98 * pow(1. - max(dot(-v, n), 0.), 5.);
  let span = max(.25, -centre.z * .035);
  // The start jitter turns with the frame so TAA averages it out instead of freezing grain.
  var t = span * (.5 + fract(52.982 * fract(dot(pos, vec2f(.06711, .00584))) + air.sunAxis.z));
  var before = 0.;
  for (var i = 0; i < 10; i++) {
    let q = centre + r * t;
    if (q.z > -lens.x) { break; }
    let px = vec2f(q.x, -q.y) / (-q.z * lens.z) + size * .5;
    if (any(px < vec2f(0.)) || any(px >= size)) { break; }
    let behind = -q.z - distanceAt(vec2i(px), limit);
    if (behind > 0.) {
      // Far behind the first surface: the ray passed an occluder, no reliable hit.
      if (behind > t * .25 + span) { break; }
      // Refine the crossing so the reflection lands on the lamp, not beside it.
      var lo = before;
      var hi = t;
      for (var j = 0; j < 4; j++) {
        let mid = .5 * (lo + hi);
        let m = centre + r * mid;
        let mp = vec2f(m.x, -m.y) / (-m.z * lens.z) + size * .5;
        if (-m.z - distanceAt(vec2i(mp), limit) > 0.) { hi = mid; } else { lo = mid; }
      }
      let e = centre + r * hi;
      let at = vec2i(vec2f(e.x, -e.y) / (-e.z * lens.z) + size * .5);
      // A short vertical streak, half peak and half mean: smooth like wet asphalt, no grain.
      var peak = vec3f(0.);
      var mean = vec3f(0.);
      let stride = max(1, i32(2. * lens.w));
      for (var k = -1; k < 4; k++) {
        let tap = toLinear(textureLoad(scene, clamp(at - vec2i(0, k * stride), vec2i(0), limit), 0).rgb);
        peak = max(peak, tap);
        mean += tap;
      }
      let hit = .5 * peak + .5 * mean / 5.;
      let bright = smoothstep(.18, .6, dot(hit, vec3f(.2126, .7152, .0722)));
      let edge = max(abs(px.x / size.x * 2. - 1.), abs(px.y / size.y * 2. - 1.));
      return hit * bright * 1.1 * fresnel * (1. - smoothstep(.75, 1., edge));
    }
    before = t;
    t *= 1.45;
  }
  return vec3f(0.);
}

@fragment fn shade(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2i(pos.xy);
  let limit = vec2i(textureDimensions(scene)) - 1;
  let size = vec2f(limit + 1);
  let colour = toLinear(textureLoad(scene, p, 0).rgb);
  let z = distanceAt(p, limit);
  let sky = z > lens.y * .98;
  var ao = 0.;
  // Depth-aware upsampling preserves window frames and avoids dark outlines
  // behind people or vehicles. Odd viewport dimensions share the last texel.
  if (z < 75. && air.tune.x < 1.) {
    var total = .12;
    let step = max(.035, z * lens.z * 3.);
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let q = clamp(p / 2 + vec2i(x,y), vec2i(0), limit / 2);
        let tap = textureLoad(occlusion, q, 0).rg;
        let delta = vec2f(q * 2 - p);
        let weight = (1. - smoothstep(step, 3. * step, abs(tap.y-z))) / (1. + .22 * dot(delta,delta));
        ao += tap.x * weight;
        total += weight;
      }
    }
    ao = ao / total * (1. - air.tune.x);
  }
  let centre = viewAt(p, size, z);
  let wet = air.eye.z;
  var normal = vec3f(0., 0., 1.);
  let night = lamps.info.y > .001 && z < 90.;
  if (!sky && (sun.power > .001 || wet > .05 || night)) { normal = normalAt(p, limit, size, centre); }
  var shadow = 0.;
  var shut = 0.;
  if (!sky && sun.power > .001) {
    // Materials already darken faces turned from the sun; only sunlit faces lose light, and
    // only the sun's share of it: steep walls under a high sun get less of their light from
    // the sun than the ground does (SUN_SHARE: direct to sky light per unit of sun cosine).
    let toSun = vec3f(sun.sx, sun.sy, sun.sz);
    let ndl = dot(normal, toSun);
    let ground = max((air.toWorld * vec4f(toSun, 0.)).y, .05);
    // A clear day, not golden hour, which has its own grade below.
    let clear = min(sun.power * ${(1 / SHADOW_STRENGTH).toFixed(4)}, 1.) * (1. - air.eye.x);
    // Grazing faces keep no shadow (acne on the ground under a low sun).
    let facing = smoothstep(0., .22, ndl) * min(1., (ndl / (ndl * ${SUN_SHARE.toFixed(2)} + 1.)) / (ground / (ground * ${SUN_SHARE.toFixed(2)} + 1.)));
    var blocked = 0.;
    if (facing > 0. && air.tune.y < 1.) { blocked = cascadeShade(pos.xy, size, z) * (1. - air.tune.y); shadow = blocked * facing; }
    let lit = smoothstep(0., .25, ndl) * (1. - min(blocked / sun.power, 1.));
    shut = clear * (1. - lit);
  }
  // Occlusion keeps its display-space strength in the sun and bites deeper in shade, which only
  // the sky lights: porches, the ground under cars and hedges. Shade is a cool fill, kept close
  // to neutral so shaded paint and lawns keep their hue.
  var light = colour * pow(1. - ao * vec3f(1.,.95,.87), vec3f(2.2 + 1.2 * shut)) * (1. - shadow * vec3f(1.,${SHADOW_TINT[1]},${SHADOW_TINT[2]}));
  if (!sky && air.eye.x > .01 && sun.power > .001) {
    // Golden hour: faces the low sun reaches glow orange, grazing siding catches a warm
    // rim, and everything in shade is lit by the blue sky alone (eye.x: golden amount).
    let ndl = dot(normal, vec3f(sun.sx, sun.sy, sun.sz));
    let lit = smoothstep(-.04, .3, ndl) * (1. - shadow / max(sun.power, .05));
    let warm = mix(vec3f(.84, .92, 1.1), vec3f(1.3, 1.03, .74), lit);
    light *= mix(vec3f(1.), warm, air.eye.x);
  }
  if (!sky && night) {
    // Night lights on every surface within reach. The material's own light at night is
    // mostly the dim moonlit ambient, so dividing it out recovers a usable albedo.
    let worldN = (air.toWorld * vec4f(normal, 0.)).xyz;
    let worldP = (air.toWorld * vec4f(centre, 0.)).xyz + lamps.eye.xyz;
    let ambient = mix(vec3f(.6, .65, .7), vec3f(.075, .105, .16), lamps.eye.w);
    let albedo = min(colour / ambient, vec3f(.7));
    light += albedo * lampLight(worldP, worldN) * (1. - ao) * (1. - smoothstep(60., 90., z));
  }
  if (!sky && sun.power > .001 && z < 150.) {
    // Low sun glare on the road ahead: asphalt and wet pavement mirror a golden-hour sun.
    let level = (air.toWorld * vec4f(normal, 0.)).y;
    let v = normalize(centre);
    let mirror = dot(reflect(v, normal), vec3f(sun.sx, sun.sy, sun.sz));
    if (level > .9 && mirror > .8) {
      let fresnel = .04 + .96 * pow(1. - max(dot(-v, normal), 0.), 5.);
      let lobe = pow(max(mirror, 0.), mix(28., 400., wet)) * mix(.435, 4.35, wet);
      light += sun.tint.rgb * (lobe * fresnel * sun.power * (1. - shadow / max(sun.power, .05)) * smoothstep(.9, .97, level));
    }
  }
  if (!sky && wet > .05 && z < 90.) {
    let level = (air.toWorld * vec4f(normal, 0.)).y;
    if (level > .85 && air.tune.w < 1.) {
      light += wetReflection(pos.xy, limit, size, centre, normal) * wet * smoothstep(.85, .97, level) * (1. - smoothstep(50., 90., z)) * (1. - air.tune.w);
    }
  }
  let world = (air.toWorld * vec4f(centre, 0.)).xyz;
  var reach = length(centre);
  if (!sky || world.y < .02 * reach) {
    // Aerial perspective: the materials fade into one flat colour (terrain.js aerialHaze); turn that
    // into the scattered horizon of this direction. The same for the land that the sky dome shows
    // (farView) and the lowest degree of its sky, where that colour fades out (gfx-sky.js main).
    var above = -world.y;
    var share = 1.;
    if (sky) {
      share = 1. - smoothstep(-.03, .02, world.y / reach);
      above = air.eye.y;
      reach = above / max(-world.y / reach, 1e-4);
    }
    let fog = reach * air.fog.w * mix(1., .43, smoothstep(32., 205., above));
    let fogged = share * (1. - exp(-reach * air.haze.rgb - fog * fog));
    light = max(light + fogged * (hazeColour(world) - air.fog.rgb), vec3f(0.));
  }
  if (air.tune.z < 1.) { light += scatteredLight(pos.xy, size, z) * (1. - air.tune.z); }
  // Debug views (localhost): 1 shadow, 2 occlusion, 3 normals.
  if (air.eye.w > .5) {
    if (air.eye.w < 1.5) { light = vec3f(1. - shadow); }
    else if (air.eye.w < 2.5) { light = vec3f(1. - ao); }
    else if (!sky) { light = normal * .5 + .5; }
  }
  return vec4f(clamp(light, vec3f(0.), vec3f(1.)), z);
}`;

// Temporal anti-aliasing: reproject history through depth, clip it to the current
// neighbourhood in YCoCg, and blend with luminance weights. Nearby cars and people bring their
// own way back (gfx-movers.js); what else moves relies on the clip; disocclusions fall back to the new frame.
// The scene may be drawn smaller than the picture. Every drawn pixel then shows the scene at its own centre plus the
// camera's jitter; a pixel of the picture gathers the drawn ones around it by their true distance, and trusts a frame
// as far as it has a sample close by. Over the jitter's cycle each pixel gets several.
const resolve = /* wgsl */ `
@group(0) @binding(0) var current: texture_2d<f32>;
@group(0) @binding(1) var history: texture_2d<f32>;
@group(0) @binding(2) var linear: sampler;
struct Frame { reproject: mat4x4f, lens: vec4f, info: vec4f }; // info: history valid, blend, jitter in drawn pixels
@group(0) @binding(3) var<uniform> frame: Frame;
@group(0) @binding(4) var<uniform> movers: Movers;
${MOVERS_WGSL}
${FULLSCREEN}
// Catmull-Rom in five bilinear taps: history keeps its edges while the camera moves, instead of softening every frame.
fn sharpHistory(uv: vec2f, size: vec2f) -> vec4f {
  let at = uv * size;
  let c = floor(at - .5) + .5;
  let f = at - c;
  let w0 = f * (-.5 + f * (1. - .5 * f));
  let w1 = 1. + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (.5 + f * (2. - 1.5 * f));
  let w3 = f * f * (-.5 + .5 * f);
  let w = w1 + w2;
  let near = (c - 1.) / size;
  let mid = (c + w2 / w) / size;
  let far = (c + 2.) / size;
  let centre = textureSampleLevel(history, linear, mid, 0.);
  let sum = centre.rgb * (w.x * w.y)
    + textureSampleLevel(history, linear, vec2f(mid.x, near.y), 0.).rgb * (w.x * w0.y)
    + textureSampleLevel(history, linear, vec2f(near.x, mid.y), 0.).rgb * (w0.x * w.y)
    + textureSampleLevel(history, linear, vec2f(far.x, mid.y), 0.).rgb * (w3.x * w.y)
    + textureSampleLevel(history, linear, vec2f(mid.x, far.y), 0.).rgb * (w.x * w3.y);
  let total = w.x * w.y + w.x * w0.y + w0.x * w.y + w3.x * w.y + w.x * w3.y;
  return vec4f(max(sum / total, vec3f(0.)), centre.a);
}
fn ycocg(c: vec3f) -> vec3f {
  return vec3f(dot(c, vec3f(.25,.5,.25)), dot(c, vec3f(.5,0.,-.5)), dot(c, vec3f(-.25,.5,-.25)));
}
fn rgb(c: vec3f) -> vec3f { return vec3f(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
@fragment fn taa(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let limit = vec2i(textureDimensions(current)) - 1;
  let size = vec2f(textureDimensions(history));
  let ratio = vec2f(limit + 1) / size;
  // This pixel's place among the drawn samples, and the closest one.
  let at = pos.xy * ratio - frame.info.zw;
  let p = clamp(vec2i(floor(at)), vec2i(0), limit);
  let closest = textureLoad(current, p, 0);
  // At full size every pixel has its own sample: taking in the neighbours would only blur it.
  let full = ratio.x > .999;
  var gathered = vec3f(0.);
  var total = select(0., 1., full);
  var trust = 0.;
  var m1 = vec3f(0.);
  var m2 = vec3f(0.);
  var nearest = closest.a;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let t = textureLoad(current, clamp(p + vec2i(x, y), vec2i(0), limit), 0);
      if (!full) {
        // Distance in pixels of the picture.
        let off = (vec2f(p + vec2i(x, y)) + .5 - at) / ratio;
        let near = exp(-2.3 * dot(off, off));
        gathered += t.rgb * near;
        total += near;
        trust = max(trust, near);
      }
      let c = ycocg(t.rgb);
      m1 += c;
      m2 += c * c;
      nearest = min(nearest, t.a);
    }
  }
  let here = vec4f(select(gathered / total, closest.rgb, full), closest.a);
  m1 /= 9.;
  let sigma = sqrt(max(m2 / 9. - m1 * m1, vec3f(0.)));
  // Reproject the closest surface of the neighbourhood so edges of near objects keep history.
  let view = vec4f((pos.xy - size * .5) * vec2f(1., -1.) * frame.lens.z * nearest, -nearest, 1.);
  let clip = wayBack(view, frame.reproject) * view;
  let uv = clip.xy / clip.w * vec2f(.5, -.5) + .5;
  var result = here.rgb;
  if (frame.info.x > .5 && clip.w > 0. && all(uv > vec2f(0.)) && all(uv < vec2f(1.))) {
    let old = sharpHistory(uv, size);
    // A surface that was at another depth last frame is a disocclusion.
    let same = 1. - smoothstep(.04, .18, abs(old.a - clip.w) / max(clip.w, .5));
    let gamma = mix(.9, 1.3, same);
    let lo = m1 - gamma * sigma;
    let hi = m1 + gamma * sigma;
    let h = ycocg(old.rgb);
    // Clip toward the neighbourhood centre rather than clamping per channel.
    let mid = .5 * (hi + lo);
    let v = (h - mid) / (.5 * (hi - lo) + 1e-4);
    let a = max(abs(v.x), max(abs(v.y), abs(v.z)));
    let clipped = rgb(select(h, mid + (h - mid) / a, a > 1.));
    let motion = min(length((uv - pos.xy / size) * size), 4.) / 4.;
    let alpha = mix(.45, frame.info.y + .08 * motion, same) * select(mix(.5, 1.25, trust), 1., full);
    let hw = (1. - alpha) / (1. + dot(clipped, vec3f(.2126,.7152,.0722)));
    let cw = alpha / (1. + dot(here.rgb, vec3f(.2126,.7152,.0722)));
    result = (clipped * hw + here.rgb * cw) / (hw + cw);
  }
  return vec4f(max(result, vec3f(0.)), here.a);
}`;

// Exposure from a centre-weighted 48 x 48 grid of the resolved frame, adapted over time.
const meter = /* wgsl */ `
${ACES_WGSL}
@group(0) @binding(0) var frameTex: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> exposure: array<f32, 4>;
@group(0) @binding(2) var<uniform> meterInfo: vec4f; // dt, key, min, max
var<workgroup> sums: array<vec2f, 256>;
@compute @workgroup_size(16, 16)
fn measure(@builtin(local_invocation_id) id: vec3u, @builtin(local_invocation_index) index: u32) {
  let size = vec2f(textureDimensions(frameTex));
  var total = vec2f(0.);
  for (var j = 0u; j < 3u; j++) {
    for (var i = 0u; i < 3u; i++) {
      let uv = (vec2f(id.xy * 3u + vec2u(i, j)) + .5) / 48.;
      let c = textureLoad(frameTex, vec2i(uv * size), 0).rgb;
      let l = dot(acesInverse(c), vec3f(.2126, .7152, .0722));
      let w = 1. - .7 * smoothstep(.2, .7, length(uv - .5));
      total += vec2f(log2(max(l, .002)) * w, w);
    }
  }
  sums[index] = total;
  workgroupBarrier();
  for (var s = 128u; s > 0u; s >>= 1u) {
    if (index < s) { sums[index] += sums[index + s]; }
    workgroupBarrier();
  }
  if (index == 0u) {
    let average = exp2(sums[0].x / sums[0].y);
    // Partial adaptation: night opens up a little, snow and glare close down a little.
    let goal = clamp(pow(meterInfo.y / average, .42), meterInfo.z, meterInfo.w);
    var now = exposure[0];
    if (!(now > 0.) || exposure[2] > .5) { now = goal; }
    let rate = select(1.4, 2.8, goal < now);
    exposure[0] = now + (goal - now) * (1. - exp(-meterInfo.x * rate));
    exposure[1] = average;
    exposure[2] = 0.;
  }
}`;

// Bloom: a 13-tap downsample chain (Karis-weighted first step against fireflies) and a
// tent-filtered additive upsample.
const bloom = /* wgsl */ `
${ACES_WGSL}
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var linear: sampler;
@group(0) @binding(2) var<uniform> bloomInfo: vec4f; // threshold, knee, radius, first level
@group(0) @binding(3) var<storage, read> exposure: array<f32, 4>;
${FULLSCREEN}
fn tap(uv: vec2f) -> vec3f {
  let c = textureSampleLevel(source, linear, uv, 0.).rgb;
  if (bloomInfo.w < .5) { return c; }
  // First level: back to scene light; keep only what is brighter than the threshold.
  let hdr = acesInverse(c) * exposure[0];
  // Luminance-led (gfx-post.js bloomLevel), so the blue sky does not glow onto dark edges.
  let l = bloomLevel(hdr);
  let soft = clamp(l - bloomInfo.x + bloomInfo.y, 0., 2. * bloomInfo.y);
  let w = max(soft * soft / (4. * bloomInfo.y + 1e-4), l - bloomInfo.x) / max(l, 1e-4);
  return hdr * max(w, 0.);
}
fn karis(c: vec3f) -> f32 { return 1. / (1. + dot(c, vec3f(.2126,.7152,.0722))); }
@fragment fn down(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(source));
  let px = 1. / size;
  let uv = pos.xy * 2. / size;
  let a = tap(uv + px * vec2f(-2., -2.)); let b = tap(uv + px * vec2f(0., -2.)); let c = tap(uv + px * vec2f(2., -2.));
  let d = tap(uv + px * vec2f(-1., -1.)); let e = tap(uv + px * vec2f(1., -1.));
  let f = tap(uv + px * vec2f(-2., 0.)); let g = tap(uv); let h = tap(uv + px * vec2f(2., 0.));
  let i = tap(uv + px * vec2f(-1., 1.)); let j = tap(uv + px * vec2f(1., 1.));
  let k = tap(uv + px * vec2f(-2., 2.)); let l = tap(uv + px * vec2f(0., 2.)); let m = tap(uv + px * vec2f(2., 2.));
  let g0 = (d + e + i + j) * .25;
  let g1 = (a + b + f + g) * .25;
  let g2 = (b + c + g + h) * .25;
  let g3 = (f + g + k + l) * .25;
  let g4 = (g + h + l + m) * .25;
  if (bloomInfo.w > .5) {
    let w0 = karis(g0) * .5; let w1 = karis(g1) * .125; let w2 = karis(g2) * .125;
    let w3 = karis(g3) * .125; let w4 = karis(g4) * .125;
    return vec4f((g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4), 1.);
  }
  return vec4f(g0 * .5 + (g1 + g2 + g3 + g4) * .125, 1.);
}
@fragment fn up(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(source));
  let uv = pos.xy / (size * 2.);
  let r = bloomInfo.z / size;
  var c = textureSampleLevel(source, linear, uv, 0.).rgb * 4.;
  c += (textureSampleLevel(source, linear, uv + vec2f(-r.x, 0.), 0.).rgb + textureSampleLevel(source, linear, uv + vec2f(r.x, 0.), 0.).rgb
      + textureSampleLevel(source, linear, uv + vec2f(0., -r.y), 0.).rgb + textureSampleLevel(source, linear, uv + vec2f(0., r.y), 0.).rgb) * 2.;
  c += textureSampleLevel(source, linear, uv - r, 0.).rgb + textureSampleLevel(source, linear, uv + r, 0.).rgb
     + textureSampleLevel(source, linear, uv + vec2f(r.x, -r.y), 0.).rgb + textureSampleLevel(source, linear, uv + vec2f(-r.x, r.y), 0.).rgb;
  return vec4f(c / 16., 1.);
}`;

// Present: sharpen what TAA softened, motion blur at speed, add bloom, expose, tone map,
// grade, vignette and dither into the canvas.
const finish = /* wgsl */ `
${ACES_WGSL}
${GRADE_WGSL}
@group(0) @binding(0) var resolved: texture_2d<f32>;
@group(0) @binding(1) var glow: texture_2d<f32>;
@group(0) @binding(2) var linear: sampler;
@group(0) @binding(3) var<storage, read> exposure: array<f32, 4>;
struct Frame { reproject: mat4x4f, lens: vec4f, info: vec4f };
@group(0) @binding(4) var<uniform> frame: Frame;
@group(0) @binding(5) var<uniform> look: Look;
${FULLSCREEN}
// A negative focus distance blurs only what is nearer than the focus (an aim, camera-feel.js).
fn blur(z: f32) -> f32 { let d = 1. - abs(look.lens.z) / max(z, .01); return clamp(look.lens.x * select(abs(d), max(-d, 0.), look.lens.z < 0.), 0., 1.) * 14. * frame.lens.w; }
@fragment fn present(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2i(pos.xy);
  let limit = vec2i(textureDimensions(resolved)) - 1;
  let size = vec2f(limit + 1);
  let here = textureLoad(resolved, p, 0);
  var c = here.rgb;
  // Contrast-adaptive sharpening, limited to the local range so edges never ring.
  let n = textureLoad(resolved, clamp(p - vec2i(0,1), vec2i(0), limit), 0).rgb;
  let s = textureLoad(resolved, clamp(p + vec2i(0,1), vec2i(0), limit), 0).rgb;
  let w = textureLoad(resolved, clamp(p - vec2i(1,0), vec2i(0), limit), 0).rgb;
  let e = textureLoad(resolved, clamp(p + vec2i(1,0), vec2i(0), limit), 0).rgb;
  let lo = min(c, min(min(n, s), min(w, e)));
  let hi = max(c, max(max(n, s), max(w, e)));
  let amount = sqrt(clamp(min(lo, 1. - hi) / max(hi, vec3f(1e-4)), vec3f(0.), vec3f(1.))) * look.lens.w;
  c = clamp(c + amount * (c - .25 * (n + s + w + e)), lo, hi);
  // Camera motion blur at speed; the player's own car close to the camera stays sharp.
  let z = here.a;
  if (look.lens.y > .001 && z > 7.) {
    let view = vec4f((pos.xy - size * .5) * vec2f(1., -1.) * frame.lens.z * z, -z, 1.);
    let clip = frame.reproject * view;
    let before = (clip.xy / clip.w * vec2f(.5, -.5) + .5) * size;
    var v = (pos.xy - before) * look.lens.y * smoothstep(7., 14., z);
    let span = length(v);
    if (clip.w > 0. && span > 1.5) {
      v *= min(1., 40. / span);
      var sum = c;
      let jitter = fract(52.982 * fract(dot(pos.xy, vec2f(.06711, .00584))));
      for (var i = 1; i < 7; i++) {
        let q = vec2i(clamp(pos.xy - v * ((f32(i) + jitter) / 7. - .5), vec2f(0.), size - 1.));
        sum += textureLoad(resolved, q, 0).rgb;
      }
      c = sum / 7.;
    }
  }
  // Depth of field for cutscenes and the phone camera only (lens.x strength, lens.z focus):
  // a golden-angle disc whose taps join when their own blur reaches here or lie behind.
  if (look.lens.x > .001) {
    let radius = blur(z);
    if (radius > .75) {
      var sum = c;
      var total = 1.;
      for (var i = 0; i < 20; i++) {
        let r = sqrt((f32(i) + .5) / 20.) * radius;
        let a = f32(i) * 2.39996;
        let tap = textureLoad(resolved, vec2i(clamp(pos.xy + vec2f(cos(a), sin(a)) * r, vec2f(0.), size - 1.)), 0);
        let w = select(smoothstep(r - 1., r + 1., blur(tap.a)), 1., tap.a >= z - .05);
        sum += tap.rgb * w;
        total += w;
      }
      c = sum / total;
    }
  }
  var hdr = acesInverse(c) * exposure[0];
  hdr += textureSampleLevel(glow, linear, pos.xy / size, 0.).rgb * look.bloom.x;
  let out = grade(aces(hdr), pos.xy / size);
  // Film grain last of all (gfx-post.js: this frame's seed in look.tint.w, the strength in look.tone.w), less in the highlights.
  var film = fract((pos.xyx + look.tint.w * vec3f(571.3, 829.7, 571.3)) * .1031);
  film += dot(film, film.yzx + 33.33);
  let grain = (fract((film.x + film.y) * film.z) - .5) * look.tone.w * (2. - 1.4 * dot(out, vec3f(.2126, .7152, .0722)));
  // Dither hides 8-bit banding in the sky and fog.
  let dither = fract(52.982 * fract(dot(pos.xy, vec2f(.06711, .00584)))) - .5;
  return vec4f(out + grain + dither / 255., 1.);
}`;

function transferPass(samples) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace, samples, depthTexture: new THREE.DepthTexture(1, 1),
  });
  const material = new THREE.ShaderMaterial({
    uniforms: { colour: { value: target.texture }, depth: { value: target.depthTexture }, pack: { value: false } },
    depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 coord; void main(){ coord = uv; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D colour, depth;
      uniform bool pack;
      void main() {
        if (pack) {
          // Three 8-bit channels keep far surfaces stable as the camera moves.
          float d = texture2D(depth,coord).r;
          vec3 bits = vec3(d,fract(d*255.),fract(d*65025.));
          gl_FragColor = vec4(bits - vec3(bits.yz/255.,0.), 1.);
        } else {
          gl_FragColor = vec4(texture2D(colour,coord).rgb,1.);
          #include <colorspace_fragment>
        }
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  return { target, quad, material, camera: new THREE.Camera() };
}

/** Every WGSL module of the pipeline, for validation. */
export const PASSES = Object.freeze({ lighting, resolve, meter, bloom, finish });

const BLOOM_LEVELS = 5;
const RING = 6;

const canvasSize = new THREE.Vector2();
/**
 * The picture's depth and colour stand side by side on the canvas, so one copy hands both to WebGPU. Only the width
 * grows: effects size themselves by the canvas's height. Direct frames need it at its own size again (hide).
 */
export function widenCanvas(renderer, wide) {
  const width = renderer.getDrawingBufferSize(canvasSize).x * (wide ? 2 : 1);
  if (renderer.domElement.width !== width) renderer.domElement.width = width;
}

async function startLighting(renderer, settings) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter || adapter.info?.isFallbackAdapter) return null;
  // The canvas is copied at twice its width (widenCanvas); 8192, the default, is too narrow for a 5K screen.
  const maxTextureDimension2D = Math.min(16384, adapter.limits.maxTextureDimension2D);
  const device = await adapter.requestDevice({ requiredLimits: { maxTextureDimension2D } });
  const source = renderer.domElement;
  const output = document.createElement('canvas');
  output.setAttribute('aria-hidden', 'true');
  output.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  const context = output.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  let active = true, pass, frames = 0, presented = 0;
  const focus = { distance: 0, strength: 0 };
  function dispose() {
    if (!active) return;
    active = false;
    output.remove();
    widenCanvas(renderer, false);
    source.dataset.renderer = 'webgl';
    pass?.target.dispose();
    pass?.quad.geometry.dispose();
    pass?.material.dispose();
    context?.unconfigure();
    device.destroy();
  }
  device.lost.then(dispose);
  device.addEventListener('uncapturederror', event => {
    console.warn('City lighting disabled.', event.error);
    dispose();
  });
  try {
    const module = device.createShaderModule({ code: lighting });
    const taaModule = device.createShaderModule({ code: resolve });
    const meterModule = device.createShaderModule({ code: meter });
    const bloomModule = device.createShaderModule({ code: bloom });
    const finishModule = device.createShaderModule({ code: finish });
    const half = 'rgba16float';
    const screen = (m, entryPoint, target) => device.createRenderPipelineAsync({
      layout: 'auto', vertex: { module: m, entryPoint: 'vertex' }, fragment: { module: m, entryPoint, targets: [target] },
    });
    const add = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
    const [sunlight, contact, shadePipe, taaPipe, meterPipe, downPipe, upPipe, presentPipe] = await Promise.all([
      sunlightPass(device),
      device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'contact' } }),
      screen(module, 'shade', { format: half }),
      screen(taaModule, 'taa', { format: half }),
      device.createComputePipelineAsync({ layout: 'auto', compute: { module: meterModule, entryPoint: 'measure' } }),
      screen(bloomModule, 'down', { format: half }),
      screen(bloomModule, 'up', { format: half, blend: add }),
      screen(finishModule, 'present', { format }),
    ]);
    if (!active) return null;
    sunlight.farInterval = settings.farShadowEvery ?? 1;
    context.configure({ device, format, alphaMode: 'opaque' });
    pass = transferPass(settings.taa ? 0 : 4);
    const buffer = (size, usage = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST) => device.createBuffer({ size, usage });
    const lens = buffer(16), airBuffer = buffer(240), frameBuffer = buffer(96), lookBuffer = buffer(96);
    const moverData = new Float32Array(MOVER_FLOATS), moverBuffer = buffer(moverData.byteLength);
    const lampData = new Float32Array(8 + 8 * GFX_MAX_LAMPS), lampBuffer = buffer(lampData.byteLength), nightLights = lampList();
    const meterBuffer = buffer(16), bloomInfo = [buffer(16), buffer(16)];
    const exposure = buffer(16, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC);
    device.queue.writeBuffer(exposure, 0, new Float32Array([1, 0, 1, 0]));
    const linear = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    const params = new Float32Array(4), airData = new Float32Array(60), frameData = new Float32Array(24);
    const meterData = new Float32Array(4), bloomData = new Float32Array(4), lookData = new Float32Array(24);
    const reset = new Float32Array([1]);
    let both, colour, depth, ao, lit, history = [], glow = [], groups = null, current = 0, fresh = true;
    // `drawn`: the scene and the passes that light it. The history, bloom and the canvas have the picture's full size.
    let scale = settings.taa ? settings.scale ?? 1 : 1;
    const drawn = { width: 0, height: 0 }, corner = new THREE.Vector4(), kept = new THREE.Vector4();
    const drawnSize = full => Math.max(1, Math.round(full * scale));
    function resize(width, height) {
      const size = { width, height };
      drawn.width = drawnSize(width);
      drawn.height = drawnSize(height);
      pass.target.setSize(drawn.width, drawn.height);
      output.width = width;
      output.height = height;
      for (const t of [both, colour, depth, ao, lit, ...history, ...glow]) t?.destroy();
      ao = device.createTexture({
        size: [Math.ceil(drawn.width / 2), Math.ceil(drawn.height / 2)], format: 'rgba16float',
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      });
      both = device.createTexture({
        size: [width + drawn.width, drawn.height], format: 'rgba8unorm',
        usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT,
      });
      const copied = GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING;
      colour = device.createTexture({ size: drawn, format: 'rgba8unorm', usage: copied });
      depth = device.createTexture({ size: drawn, format: 'rgba8unorm', usage: copied });
      const painted = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
      lit = device.createTexture({ size: drawn, format: half, usage: painted });
      history = [0, 1].map(() => device.createTexture({ size, format: half, usage: painted }));
      glow = [];
      for (let i = 0, w = width, h = height; i < BLOOM_LEVELS; i++) {
        w = Math.max(1, Math.ceil(w / 2));
        h = Math.max(1, Math.ceil(h / 2));
        glow.push(device.createTexture({ size: [w, h], format: half, usage: painted }));
      }
      const group = (pipeline, entries) => device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
      const v = texture => texture.createView();
      groups = {
        contact: group(contact, [
          { binding: 1, resource: v(depth) }, { binding: 2, resource: { buffer: lens } }, { binding: 4, resource: v(ao) },
          { binding: 9, resource: { buffer: airBuffer } },
        ]),
        shade: group(shadePipe, [
          { binding: 0, resource: v(colour) }, { binding: 1, resource: v(depth) }, { binding: 2, resource: { buffer: lens } },
          { binding: 3, resource: v(ao) }, ...sunlight.bindings, { binding: 9, resource: { buffer: airBuffer } },
          { binding: 10, resource: { buffer: lampBuffer } },
        ]),
        taa: [0, 1].map(i => group(taaPipe, [
          { binding: 0, resource: v(lit) }, { binding: 1, resource: v(history[1 - i]) }, { binding: 2, resource: linear },
          { binding: 3, resource: { buffer: frameBuffer } }, { binding: 4, resource: { buffer: moverBuffer } },
        ])),
        meter: [0, 1].map(i => group(meterPipe, [
          { binding: 0, resource: v(history[i]) }, { binding: 1, resource: { buffer: exposure } },
          { binding: 2, resource: { buffer: meterBuffer } },
        ])),
        down: [0, 1].map(i => [history[i], ...glow.slice(0, -1)].map((src, level) => group(downPipe, [
          { binding: 0, resource: v(src) }, { binding: 1, resource: linear },
          { binding: 2, resource: { buffer: bloomInfo[level ? 1 : 0] } }, { binding: 3, resource: { buffer: exposure } },
        ]))),
        up: glow.slice(1).map(src => group(upPipe, [
          { binding: 0, resource: v(src) }, { binding: 1, resource: linear }, { binding: 2, resource: { buffer: bloomInfo[1] } },
        ])),
        present: [0, 1].map(i => group(presentPipe, [
          { binding: 0, resource: v(history[i]) }, { binding: 1, resource: v(glow[0]) }, { binding: 2, resource: linear },
          { binding: 3, resource: { buffer: exposure } }, { binding: 4, resource: { buffer: frameBuffer } },
          { binding: 5, resource: { buffer: lookBuffer } },
        ])),
        views: { lit: v(lit), history: history.map(v), glow: glow.map(v) },
      };
      fresh = true;
    }
    function hide() {
      widenCanvas(renderer, false);
      output.hidden = true;
      source.dataset.renderer = 'webgl';
      fresh = true;
    }
    const unjittered = new THREE.Matrix4(), viewProjection = new THREE.Matrix4(), reproject = new THREE.Matrix4();
    const lastPosition = new THREE.Vector3(), lastQuaternion = new THREE.Quaternion(), toWorld = new THREE.Matrix4();
    let lastTime = performance.now(), speed = 0, skyScene = null, sky = null;
    function fullPass(encoder, pipeline, group, view, load = false) {
      const draw = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: load ? 'load' : 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
      draw.setPipeline(pipeline);
      draw.setBindGroup(0, group);
      draw.draw(3);
      draw.end();
    }
    function writeAir(scene, camera) {
      if (skyScene !== scene) { skyScene = scene; sky = scene.getObjectByName?.('daylight sky')?.material?.uniforms ?? null; }
      const fog = sky?.uFogColor?.value ?? scene.fog?.color;
      airData[0] = fog?.r ?? .5; airData[1] = fog?.g ?? .6; airData[2] = fog?.b ?? .7;
      airData[3] = sky?.uFogDensity?.value ?? scene.fog?.density ?? 0;
      const sunDir = sky?.uGfxSun?.value ?? sunlight.direction;
      const flat = Math.hypot(sunDir.x, sunDir.z) || 1;
      airData[12] = sunDir.x / flat; airData[13] = sunDir.z / flat;
      airData[14] = (frames * .618034) % 1;
      airData[15] = settings.taa ? airData[14] : 0;
      toWorld.extractRotation(camera.matrixWorld).toArray(airData, 16);
      // Directional fog as a ratio of the material fog, faded out under cloud and at night.
      const ring = sky?.uGfxFogRing?.value, clear = sky?.uGfxClear?.value ?? 0;
      const mr = ring ? ringMean(ring, 'x') : 0, mg = ring ? ringMean(ring, 'y') : 0, mb = ring ? ringMean(ring, 'z') : 0;
      for (let i = 0; i < RING; i++) {
        const r = ring?.[i];
        const ratio = (value, mean) => Math.min(3, Math.max(.5, 1 + clear * (mean > 1e-6 ? value / mean - 1 : 0)));
        airData[32 + 4 * i] = ratio(r?.x ?? 0, mr);
        airData[33 + 4 * i] = ratio(r?.y ?? 0, mg);
        airData[34 + 4 * i] = ratio(r?.z ?? 0, mb);
      }
    }
    function render(scene, camera, weather) {
      const { width, height } = renderer.getDrawingBufferSize(canvasSize);
      if (!active || !width || !height || Math.max(2 * width, height) > device.limits.maxTextureDimension2D) {
        hide();
        return renderer.render(scene, camera);
      }
      const autoReset = renderer.info.autoReset;
      const now = performance.now();
      const dt = Math.min(.1, Math.max(.001, (now - lastTime) / 1000));
      lastTime = now;
      try {
        if (!groups || width !== output.width || height !== output.height || drawn.width !== drawnSize(width)) resize(width, height);
        // Camera cuts and teleports start the history afresh.
        const moved = camera.position.distanceTo(lastPosition);
        if (moved > 12 || camera.quaternion.angleTo(lastQuaternion) > .5) fresh = true;
        speed = fresh ? 0 : speed + (moved / dt - speed) * Math.min(1, dt * 6);
        lastPosition.copy(camera.position);
        lastQuaternion.copy(camera.quaternion);
        unjittered.copy(camera.projectionMatrix);
        const target = renderer.getRenderTarget();
        // The look panel (look-panel.js) rides on the weather; none is the picture as designed.
        const tune = weather?.look;
        const taa = settings.taa && tune?.taa !== 0;
        let jx = 0, jy = 0;
        if (taa) {
          const steps = scale < 1 ? JITTER : HALTON;
          [jx, jy] = steps[frames % steps.length];
          camera.projectionMatrix.elements[8] += 2 * jx / drawn.width;
          camera.projectionMatrix.elements[9] += 2 * jy / drawn.height;
        }
        try {
          renderer.setRenderTarget(pass.target);
          // The cascades below shadow the near scene; the materials' crown map stands back there.
          CASCADE_REACH.value = CASCADE_REACH_M;
          renderer.render(scene, camera);
        } finally {
          CASCADE_REACH.value = 0;
          camera.projectionMatrix.copy(unjittered);
        }
        renderer.info.autoReset = false;
        renderer.setRenderTarget(null);
        // Depth in the top left corner of the canvas, colour beside it (the hundredth: three.js rounds down).
        widenCanvas(renderer, true);
        const ratio = renderer.getPixelRatio();
        renderer.getViewport(kept);
        const { autoClear } = renderer;
        try {
          for (const left of [0, width]) {
            renderer.setViewport(corner.set(left && (left + .01) / ratio, (height - drawn.height) / ratio, drawn.width / ratio, drawn.height / ratio));
            pass.material.uniforms.pack.value = !left;
            renderer.render(pass.quad, pass.camera);
            renderer.autoClear = false;
          }
        } finally { renderer.setViewport(kept); renderer.autoClear = autoClear; }
        device.queue.copyExternalImageToTexture({ source }, { texture: both }, [width + drawn.width, drawn.height]);
        renderer.setRenderTarget(target);
        params[0] = camera.near;
        params[1] = camera.far;
        params[2] = 2 / (camera.projectionMatrix.elements[5] * drawn.height);
        params[3] = ratio * drawn.height / height;
        device.queue.writeBuffer(lens, 0, params);
        writeAir(scene, camera);
        const look = postParameters(weather, settings, speed, sky?.uGfxSunLight?.value, focus);
        airData[4] = look.golden;
        airData[5] = Math.max(2, camera.matrixWorld.elements[13] - FAR_LAND.height);
        airData[6] = weather?.wetness ?? 0;
        airData[7] = globalThis.__gfxDebugView ?? 0;
        airData.set(AERIAL_EXTINCTION, 8);
        if (!taa) airData[15] = 0;
        airData[56] = lookCut(tune, 'ao'); airData[57] = lookCut(tune, 'shadows'); airData[58] = lookCut(tune, 'shafts'); airData[59] = lookCut(tune, 'reflections');
        device.queue.writeBuffer(airBuffer, 0, airData);
        nightLights.write(scene, camera, weather?.night ?? 0, lampData);
        lampsInView(camera, lampData);
        device.queue.writeBuffer(lampBuffer, 0, lampData);
        // Reprojection from this frame's view space into the last frame's clip space.
        if (fresh) viewProjection.multiplyMatrices(unjittered, camera.matrixWorldInverse);
        reproject.multiplyMatrices(viewProjection, camera.matrixWorld).toArray(frameData, 0);
        movers.noteAircraft(scene);
        movers.write(camera, viewProjection, moverData);
        device.queue.writeBuffer(moverBuffer, 0, moverData);
        viewProjection.multiplyMatrices(unjittered, camera.matrixWorldInverse);
        frameData[16] = camera.near; frameData[17] = camera.far; frameData[18] = params[2] * drawn.height / height; frameData[19] = ratio;
        frameData[20] = fresh || !taa ? 0 : 1; frameData[21] = look.taaBlend;
        // Where a drawn pixel's sample lies from its centre: the jitter moves the picture left and, on screen, down.
        frameData[22] = jx; frameData[23] = -jy;
        device.queue.writeBuffer(frameBuffer, 0, frameData);
        lookData.set(look.grade, 0);
        lookData.set(look.tone, 4);
        lookData.set(look.bloom, 8);
        lookData.set(look.lens, 12);
        lookData.set(look.tint, 16);
        lookData.set(look.shadowTint, 20);
        device.queue.writeBuffer(lookBuffer, 0, lookData);
        meterData[0] = dt; meterData[1] = look.key; meterData[2] = look.exposureMin; meterData[3] = look.exposureMax;
        device.queue.writeBuffer(meterBuffer, 0, meterData);
        if (fresh) device.queue.writeBuffer(exposure, 8, reset);
        bloomData[0] = look.bloom[1]; bloomData[1] = look.bloom[2]; bloomData[2] = 1; bloomData[3] = 1;
        device.queue.writeBuffer(bloomInfo[0], 0, bloomData);
        bloomData[2] = look.bloom[3]; bloomData[3] = 0;
        device.queue.writeBuffer(bloomInfo[1], 0, bloomData);

        const encoder = device.createCommandEncoder();
        encoder.copyTextureToTexture({ texture: both }, { texture: depth }, drawn);
        encoder.copyTextureToTexture({ texture: both, origin: [width, 0] }, { texture: colour }, drawn);
        sunlight.render(encoder, scene, camera, weather, look.sunTint);
        if (airData[56] < 1) {
          const compute = encoder.beginComputePass();
          compute.setPipeline(contact);
          compute.setBindGroup(0, groups.contact);
          compute.dispatchWorkgroups(Math.ceil(drawn.width / 16), Math.ceil(drawn.height / 16));
          compute.end();
        }
        fullPass(encoder, shadePipe, groups.shade, groups.views.lit);
        current = 1 - current;
        fullPass(encoder, taaPipe, groups.taa[current], groups.views.history[current]);
        const metering = encoder.beginComputePass();
        metering.setPipeline(meterPipe);
        metering.setBindGroup(0, groups.meter[current]);
        metering.dispatchWorkgroups(1);
        metering.end();
        if (look.bloom[0] > 0) {
          for (let level = 0; level < BLOOM_LEVELS; level++) {
            fullPass(encoder, downPipe, groups.down[current][level], groups.views.glow[level]);
          }
          for (let level = BLOOM_LEVELS - 2; level >= 0; level--) {
            fullPass(encoder, upPipe, groups.up[level], groups.views.glow[level], true);
          }
        }
        fullPass(encoder, presentPipe, groups.present[current], context.getCurrentTexture().createView());
        device.queue.submit([encoder.finish()]);
        fresh = false;
        frames++;
        presented++;
        if (!output.isConnected) source.after(output);
        output.hidden = false;
        source.dataset.renderer = 'webgl+webgpu';
      } catch (error) {
        renderer.setRenderTarget(null);
        dispose();
        console.warn('Switching back to direct WebGL rendering.', error);
        renderer.render(scene, camera);
      } finally {
        renderer.info.autoReset = autoReset;
      }
    }
    async function readExposure() {
      const read = device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const encoder = device.createCommandEncoder();
      encoder.copyBufferToBuffer(exposure, 0, read, 0, 16);
      device.queue.submit([encoder.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      const [value, average] = new Float32Array(read.getMappedRange());
      read.destroy();
      return { value, average };
    }
    return {
      render, hide, dispose, canvas: output, settings, device, readExposure,
      /** Depth of field for cutscenes and the phone camera: focus distance in metres, strength 0 (off) to 1. */
      setFocus(distance = 0, strength = 1, near = false) {
        focus.distance = Number.isFinite(distance) && distance > 0 ? distance : 0;
        focus.strength = focus.distance ? Math.max(0, Math.min(1, strength ?? 0)) : 0;
        focus.near = !!near; // only what is nearer than the focus (an aim)
      },
      stats: () => ({ ...sunlight.stats(), frames, drawn: { ...drawn } }),
      /** Share of the picture's width and height the scene is drawn at. Changing it makes no shader program. */
      get scale() { return scale; },
      set scale(value) { if (settings.taa) scale = Math.min(1, Math.max(.5, +value || 1)); },
      /** A device that can't keep up (display-quality.js, rung 1) gets the smaller scene; rung 0 the full one. */
      ease(rung) { this.scale = (rung > 0 ? settings.easedScale : settings.scale) ?? 1; },
      get presented() { return presented; },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

/**
 * The city's frame pipeline for this tier: the WebGPU passes (high, or ?renderer=webgpu),
 * the lighter WebGL post (medium, and any tier's fallback when WebGPU is unavailable), or
 * null for direct rendering (low). Exposes render(scene, camera, weather), hide(),
 * dispose(), canvas (the WebGPU output, if any) and presented (a frame counter).
 */
export async function cityLighting(renderer, tier) {
  renderer.domElement.dataset.renderer = 'webgl';
  const settings = gfxSettings(tier);
  const path = gfxPath(tier, preferGPU(), globalThis.location?.search);
  let pipeline = null;
  if (path === 'webgpu') {
    try { pipeline = await startLighting(renderer, settings.webgpu ?? GFX_TIERS.medium.webgpu); }
    catch (error) { console.warn('City lighting will use WebGL.', error); }
  }
  if (!pipeline && settings.webgl && globalThis.document) {
    try { pipeline = webglPost(renderer, settings.webgl); }
    catch (error) { console.warn('City post-processing is unavailable.', error); }
  }
  if (!pipeline) return null;
  // Pages that build their own world (dev-world) get the physical sky on first use.
  const render = pipeline.render;
  let skyFor = null;
  const temporal = !!(pipeline.device && pipeline.settings?.taa);
  const scatter = temporal ? scatterTable(renderer) : null;
  const hide = pipeline.hide;
  pipeline.render = (scene, camera, weather) => {
    if (skyFor !== scene && installSky(scene, null, tier) && skyTemporal(scene, temporal)) skyFor = scene;
    if (temporal) skyTemporal(scene, true);
    scatter?.draw(scene);
    return render(scene, camera, weather);
  };
  // Direct frames (no TAA) must not jitter the clouds.
  pipeline.hide = () => { if (skyFor) skyTemporal(skyFor, false); return hide(); };
  return pipeline;
}
