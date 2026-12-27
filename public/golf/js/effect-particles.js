// The one particle system of the outdoors: smoke, dust, steam, fireballs, flames, sparks, chips, drops, tracers.
//
// A particle is written once, when it is born, into a data texture; the vertex shader moves it from then on. Each
// frame the CPU only lists the living ones back to front (a counting sort over typed arrays) into one small
// attribute. Everything is a single draw with a single program, and nothing is allocated after the start.
// Two rings share the store, so a shower of sparks never pushes out the smoke.
//
// Smoke and fire are cut from effect-atlas.js and lit by the sky, the sun or moon, street lamps, headlights and nearby
// fires. Where the frame has a depth texture (medium and high) puffs fade into whatever they touch; elsewhere they
// fade into the floor they were given. Light sums run per corner of a puff, not per pixel.
import * as THREE from 'three';
import { EXTINCTION_GLSL } from './gfx-post.js';
import { ATLAS, effectAtlas } from './effect-atlas.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';

/** Particle kinds (the shader switches on these). PUFF and TONGUE come from the atlas; the rest are drawn sharp. */
export const FX = Object.freeze({ PUFF: 0, SPARK: 1, CHIP: 2, STAR: 3, FLAME: 4, TRACER: 5, GLINT: 6, DROP: 7, TONGUE: 8, EMBER: 9 });
/**
 * How a particle travels: thrown (drag, gravity, wind) or up a tall column that levels off far above. A SPURT is a
 * thrown puff of white water: drawn out along its flight and torn, where smoke stays round.
 */
export const PATH = Object.freeze({ THROWN: 0, COLUMN: 1, SPURT: 2 });
export const NO_FLOOR = -1e5;

const TEXELS = 6, PER_ROW = 32, STRIDE = TEXELS * 4;
const BUCKETS = 512;
const FIRES = 4;
/** Store sizes: billows and flames, then the sharp kinds. */
export const CAPACITY = Object.freeze({
  low: Object.freeze([768, 1024]), medium: Object.freeze([1536, 1536]), high: Object.freeze([2560, 2048]),
});
const COLUMN_TAU = 22;

// A raw shader: three.js keys every other kind by the scene's lights and by where it draws, so the same smoke would
// need another program indoors, on the lake or in the driver's seat, linked the first time it is seen there.
const VERTEX = /* glsl */ `precision highp float;
precision highp int;
precision highp sampler2D;
#define attribute in
#define varying out
#define texture2D texture
uniform mat4 modelViewMatrix, projectionMatrix, viewMatrix;
uniform vec3 cameraPosition;
attribute vec3 position;
attribute float aSlot;
uniform highp sampler2D tStore;
uniform float uNow, uNight, uPixel;
uniform vec3 uWind, uSun, uSunLight, uSunHigh, uSky, uBounce, uFogColor;
uniform float uFogDensity;
uniform vec4 uFires[${FIRES}];
#ifdef LAMPS
${STREET_LIGHT_GLSL}
${HEADLIGHT_GLSL}
#endif
varying vec2 vUv;
varying vec4 vColor;
varying vec4 vInfo;
varying vec4 vCells;
varying vec3 vSunAt, vUpAt, vFireAt;
varying vec3 vSunCol, vSkyCol, vLowCol, vFireCol, vFog;
varying vec4 vSoft;
varying vec3 vThin;
vec3 travel(vec3 from, vec3 v, float g, float k, float wind, float floorY, float age) {
  float s = k > 0.001 ? (1.0 - exp(-k * age)) / k : age;
  vec3 p = from + v * s + uWind * wind * (k > 0.001 ? age - s : age);
  p.y -= k > 0.001 ? g * (age - s) / k : 0.5 * g * age * age;
  p.y = max(p.y, floorY);
  return p;
}
// Grit, shards and sparks: they land, hop once and lie where they stop. The landing was worked out at birth.
vec3 thrown(vec3 from, vec3 v, float g, float k, float wind, float floorY, float age, float lands, float hop) {
  vec3 p = travel(from, v, g, k, wind, floorY, min(age, lands));
  if (age <= lands) return p;
  float e = exp(-k * lands), up = hop * max(0.0, (k > 0.001 ? g * (1.0 - e) / k : g * lands) - v.y * e);
  float t = min(age - lands, 2.0 * up / g);
  return vec3(p.xz + v.xz * e * 0.55 * t, floorY + t * (up - 0.5 * g * t)).xzy;
}
vec4 streak(vec3 A, vec3 B, float width) {
  vec4 a = modelViewMatrix * vec4(A, 1.0);
  vec4 b = modelViewMatrix * vec4(B, 1.0);
  vec2 d = b.xy / max(0.05, -b.z) - a.xy / max(0.05, -a.z);
  float l = length(d);
  vec2 dir = l > 1e-6 ? d / l : vec2(0.0, 1.0);
  vec2 n = vec2(-dir.y, dir.x);
  vec4 p = mix(a, b, position.y * 0.5 + 0.5);
  p.xy += n * position.x * width + dir * position.y * width;
  return p;
}
vec2 cell(float index) {
  return vec2(mod(index, ${ATLAS.cols}.0), floor(index / ${ATLAS.cols}.0));
}
void main() {
  int slot = int(aSlot + 0.5);
  ivec2 at = ivec2((slot % ${PER_ROW}) * ${TEXELS}, slot / ${PER_ROW});
  vec4 aStart = texelFetch(tStore, at, 0);
  vec4 aVel = texelFetch(tStore, at + ivec2(1, 0), 0);
  vec4 aSize = texelFetch(tStore, at + ivec2(2, 0), 0);
  vec4 aColor = texelFetch(tStore, at + ivec2(3, 0), 0);
  vec4 aMisc = texelFetch(tStore, at + ivec2(4, 0), 0);
  vec4 aMore = texelFetch(tStore, at + ivec2(5, 0), 0);
  float age = uNow - aStart.w;
  float life = max(aVel.w, 1e-4);
  float t = age / life;
  float kind = aMisc.x, seed = aMisc.y;
  vInfo = vec4(kind, seed, t, 0.0);
  vUv = position.xy;
  vColor = aColor;
  vCells = vec4(0.0);
  vSunAt = vUpAt = vFireAt = vec3(0.0);
  vSunCol = vSkyCol = vLowCol = vFireCol = vFog = vec3(0.0);
  vSoft = vec4(0.0);
  vThin = vec3(0.0);
  if (age < 0.0 || t >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float grow = 1.0 - (1.0 - t) * (1.0 - t);
  float size = mix(aSize.x, aSize.y, grow);
  bool puff = kind < 0.5, tongue = kind > 7.5 && kind < 8.5, spurt = puff && aMore.w > 1.5;
  vec3 p;
  vec4 mv;
  vec2 spin = vec2(1.0, 0.0);
  if (kind > 4.5 && kind < 5.5) {
    float speed = max(length(aVel.xyz), 1e-3);
    vec3 d = aVel.xyz / speed;
    float head = min(speed * age, aSize.z);
    float tail = clamp(speed * age - aMisc.w, 0.0, aSize.z);
    p = aStart.xyz + d * head;
    mv = streak(aStart.xyz + d * tail, p, aSize.x);
  } else if (kind > 3.5 && kind < 4.5) {
    p = aStart.xyz;
    mv = streak(p, p + aVel.xyz * aMisc.w * (0.75 + 0.5 * grow), size);
  } else if ((kind > 0.5 && kind < 1.5) || kind > 8.5 || (kind > 6.5 && kind < 7.5)) {
    p = thrown(aStart.xyz, aVel.xyz, aSize.z, aSize.w, aMore.z, aMisc.z, age, aMore.x, aMore.y);
    vec3 q = thrown(aStart.xyz, aVel.xyz, aSize.z, aSize.w, aMore.z, aMisc.z, max(0.0, age - aMisc.w), aMore.x, aMore.y);
    if (kind > 8.5) {
      vec3 stray = vec3(sin(seed * 50.0 + age * 3.0), 0.0, cos(seed * 37.0 + age * 2.6)) * 0.35 * age;
      p += stray; q += stray;
    }
    // A spark or a drop far away stays about a pixel wide, and pays for it in brightness.
    float least = (kind > 8.5 ? 1.1 : 0.62) * length(p - cameraPosition) / uPixel;
    if (size < least) { vColor.a *= kind > 8.5 ? 1.0 : max(0.25, size / least); size = least; }
    mv = streak(q, p, size);
  } else {
    if (aMore.w > 0.5 && !spurt) {
      // Up a column: hot smoke climbs until it meets warmer air (higher for a bigger fire), then spreads downwind.
      float rise = aVel.y * ${COLUMN_TAU}.0 * (1.0 - exp(-age / ${COLUMN_TAU}.0)) + 0.35 * age;
      float top = 40.0 + aVel.y * 16.0, over = max(0.0, rise - top), spread = smoothstep(top * 0.55, top * 1.1, rise);
      p = aStart.xyz;
      p.y += min(rise, top) + over * 0.18;
      p.xz += aVel.xz * age + uWind.xz * age * (0.55 + 0.5 * smoothstep(0.0, 60.0, p.y - aStart.y) + 0.6 * spread);
      p.xz += vec2(cos(seed * 6.283), sin(seed * 6.283)) * over * 0.55;
      p.xz += vec2(sin(seed * 31.0 + age * 0.35), cos(seed * 17.0 + age * 0.29)) * age * 0.22;
      size = mix(aSize.x, aSize.y, sqrt(t)) * (1.0 + 0.9 * spread);
    } else {
      p = puff || tongue ? travel(aStart.xyz, aVel.xyz, aSize.z, aSize.w, aMore.z, aMisc.z, age)
        : thrown(aStart.xyz, aVel.xyz, aSize.z, aSize.w, aMore.z, aMisc.z, age, aMore.x, aMore.y);
      if (puff && !spurt) p += vec3(sin(seed * 40.0 + age * 1.1), 0.4 * sin(seed * 23.0 + age * 0.9), cos(seed * 57.0 + age * 0.8)) * size * 0.10 * min(age, 3.0);
    }
    mv = modelViewMatrix * vec4(p, 1.0);
    float turn = puff ? (seed - 0.5) * 2.2 + age * (fract(seed * 7.7) - 0.5) * 0.35 / (0.35 + size * 0.3)
      : tongue ? 0.0 : seed * 6.2831 + min(age, aMore.x + 0.25) * (seed - 0.5) * 14.0;
    spin = vec2(cos(turn), sin(turn));
    vec2 o = position.xy * vec2(kind > 1.5 && kind < 2.5 ? aMisc.w : 1.0, 1.0);
    if (spurt) {
      // Along its flight, whichever way up; upright where it turns over at the top.
      float slowed = exp(-aSize.w * age);
      vec3 v = aVel.xyz * slowed;
      v.y -= aSize.w > 0.001 ? aSize.z * (1.0 - slowed) / aSize.w : aSize.z * age;
      vec2 way = (mat3(modelViewMatrix) * v).xy, line = normalize(vec2(way.x * clamp(way.y, -1.0, 1.0), abs(way.y) + 0.6));
      float pull = 1.0 + min(length(way) * 0.17, 1.3);
      spin = vec2(line.y, -line.x);
      o *= vec2(1.0 / sqrt(pull), pull);
    }
    if (tongue) {
      // Taller than wide, standing on its root, bent over by the wind and by the way it was thrown.
      size *= 0.55 + 0.55 * sin(3.14159 * clamp(t * 1.25 + 0.12, 0.0, 1.0));
      vec2 lean = (modelViewMatrix * vec4(uWind * 0.13 + aVel.xyz * 0.08, 0.0)).xy;
      mv.xy += vec2(position.x * size * 1.06 * (seed > 0.5 ? 1.0 : -1.0) + lean.x * (position.y + 1.0) * 0.5 * size, position.y * size * 1.35);
    } else {
      mv.xy += vec2(o.x * spin.x - o.y * spin.y, o.x * spin.y + o.y * spin.x) * size;
    }
  }
  float far = length(p - cameraPosition);
  if (puff || tongue) {
    float turnOf = tongue ? floor(seed * ${ATLAS.flames}.0 * 0.999) : floor(fract(seed * 13.7) * ${ATLAS.billows}.0 * 0.999);
    float moment = clamp(tongue ? 0.06 + t * 0.94 : aMisc.w * mix(sqrt(t), t, 0.5), 0.0, 1.0) * ${ATLAS.frames - 1}.0;
    float base = (tongue ? ${ATLAS.flameRow * ATLAS.cols}.0 : 0.0) + turnOf * ${ATLAS.frames}.0, first = min(floor(moment), ${ATLAS.frames - 2}.0);
    vec2 inner = position.xy * 0.485 + 0.5;
    vec2 grid = vec2(${ATLAS.cols}.0, ${ATLAS.rows}.0);
    vCells = vec4((cell(base + first) + inner) / grid, (cell(base + first + 1.0) + inner) / grid);
    vInfo.w = moment - first;
    // Light directions as the picture sees them: right, up, toward the eye, undoing the puff's own turn.
    mat3 seen = mat3(viewMatrix);
    vec3 sun = seen * uSun, up = seen * vec3(0.0, 1.0, 0.0);
    vec3 fire = vec3(0.0), fireSum = vec3(0.0);
    for (int i = 0; i < ${FIRES}; i++) {
      vec4 f = uFires[i];
      if (f.w <= 0.0) continue;
      vec3 d = f.xyz - p;
      float near = dot(d, d), k = f.w / (6.0 + near + 0.02 * near * near / (30.0 + f.w * 4.0));
      fire += d * inversesqrt(near + 0.5) * k;
      fireSum += vec3(1.0, 0.36, 0.09) * k;
    }
    fire = seen * (fire / max(1e-4, dot(fireSum, vec3(0.7))));
    vSunAt = vec3(sun.x * spin.x + sun.y * spin.y, sun.y * spin.x - sun.x * spin.y, sun.z);
    vUpAt = vec3(up.x * spin.x + up.y * spin.y, up.y * spin.x - up.x * spin.y, up.z);
    vFireAt = vec3(fire.x * spin.x + fire.y * spin.y, fire.y * spin.x - fire.x * spin.y, fire.z);
    vFireCol = min(fireSum, vec3(1.6));
    vSunCol = uSunLight + uSunHigh * smoothstep(20.0, 140.0, p.y);
    vSkyCol = uSky;
    vLowCol = uBounce;
    #ifdef LAMPS
    if (puff && far < 90.0 && (uHeadlightCount > 0 || uStreetNight > 0.001)) {
      vec3 eye = (cameraPosition - p) / max(far, 0.001);
      vec3 lamps = streetLightAt(p, vec3(0.0, 1.0, 0.0)) * 0.85 + headlightAt(p, eye) * 0.75;
      vSkyCol += lamps * mix(0.10, 0.50, uNight);
      vLowCol += lamps * mix(0.05, 0.24, uNight);
    }
    #endif
    // Heat falls as the puff mixes with cold air; aMore.x is how hot it was born, aMore.y how fast it cools.
    vSunAt = normalize(vSunAt + 1e-5);
    vSoft = vec4(size * (tongue ? 0.45 : 0.65), -mv.z, aMore.x * exp(-aMore.y * age), 1.0);
    // A thin cloud has no skin: its edge is lost in the air and light goes right through it.
    vThin = vec3(puff ? (spurt ? 0.75 : 1.0 - smoothstep(0.30, 0.85, aColor.a)) : 0.0, spurt ? 1.0 : 0.0, spurt ? 0.0 : mix(0.03, 0.10, uNight));
    // Right in front of the eye a puff would be a grey sheet over the screen: thin it out.
    vColor.a *= smoothstep(0.25, 0.55 + size * 0.55, -mv.z);
    #ifndef SOFT_DEPTH
    if (aMisc.z > ${(NO_FLOOR + 1).toFixed(1)}) {
      float high = p.y - aMisc.z + (viewMatrix[1][0] * (mv.x - (viewMatrix * vec4(p, 1.0)).x) + viewMatrix[1][1] * (mv.y - (viewMatrix * vec4(p, 1.0)).y));
      vSoft.w = high / max(size * 0.45, 0.02);
    }
    #endif
  }
  vFog = 1.0 - exp(-far * 0.32 * (${EXTINCTION_GLSL} + uFogDensity * uFogDensity * far)); // the haze every material has (gfx-post.js)
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `precision highp float;
precision highp int;
#define varying in
#define texture2D texture
layout(location = 0) out highp vec4 shownColor;
#define gl_FragColor shownColor
uniform highp sampler2D tA, tB;
uniform float uEncode; // 1 straight to the canvas, 0 into a target that takes linear colour
#ifdef SOFT_DEPTH
uniform highp sampler2D tDepth;
uniform vec4 uDepth;
#endif
uniform float uLight;
uniform vec3 uFogColor;
varying vec2 vUv;
varying vec4 vColor;
varying vec4 vInfo;
varying vec4 vCells;
varying vec3 vSunAt, vUpAt, vFireAt;
varying vec3 vSunCol, vSkyCol, vLowCol, vFireCol, vFog;
varying vec4 vSoft;
varying vec3 vThin;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** What a glowing gas gives off, from a dull red to a yellow white; the ramp runs from 0 to 1.3. */
vec3 glowing(float h) {
  vec3 c = mix(vec3(0.0), vec3(0.42, 0.035, 0.003), smoothstep(0.08, 0.30, h));
  c = mix(c, vec3(1.05, 0.25, 0.018), smoothstep(0.26, 0.52, h));
  c = mix(c, vec3(1.7, 0.74, 0.12), smoothstep(0.48, 0.80, h));
  return mix(c, vec3(2.3, 1.75, 0.95), smoothstep(0.78, 1.15, h));
}
/** The output's own encoding of a colour already multiplied by how much it covers. */
vec4 coded(vec3 shown, float cover, float a) {
  if (uEncode < 0.5) return vec4(shown, a);
  vec3 c = shown / max(cover, 0.002);
  return vec4(mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))) * cover, a);
}
float sideLight(vec3 toward, vec3 plus, vec3 minus) {
  vec3 a = max(toward, 0.0), b = max(-toward, 0.0);
  return dot(a * a, plus) + dot(b * b, minus);
}
void main() {
  float kind = vInfo.x, seed = vInfo.y, t = vInfo.z;
  vec3 col = vColor.rgb;
  float a = vColor.a;
  float add = 0.0;
  if (kind < 0.5 || (kind > 7.5 && kind < 8.5)) {
    vec4 A = mix(texture2D(tA, vCells.xy), texture2D(tA, vCells.zw), vInfo.w);
    float touch = 1.0;
    #ifdef SOFT_DEPTH
    if (uDepth.z > 0.5) {
      float behind = uDepth.y / (texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0 + uDepth.x);
      touch = clamp((behind - vSoft.y) / max(vSoft.x, 0.02), 0.0, 1.0);
    }
    #else
    touch = clamp(vSoft.w, 0.0, 1.0);
    #endif
    touch *= touch * (3.0 - 2.0 * touch);
    if (kind > 1.0) {
      float cover = A.a * touch * smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.66, 1.0, t)) * a;
      if (cover < 0.004) discard;
      vec3 burn = glowing(A.r * (1.18 - 0.42 * t) * vSoft.z + 0.10) * col;
      // Flames hide each other for the greater part: a wall of them stays orange instead of adding up to white.
      gl_FragColor = coded(mix(burn * cover, uFogColor * cover, vFog.r), cover, cover * 0.62);
      return;
    }
    vec4 B = mix(texture2D(tB, vCells.xy), texture2D(tB, vCells.zw), vInfo.w);
    // Ageing smoke tears open from its thin parts instead of fading all over.
    float gone = smoothstep(0.45, 1.0, t);
    float cover = smoothstep(max(gone * 0.55, vThin.y * (0.25 + 0.6 * t)), 1.0, A.a) * touch;
    cover *= mix(1.0, 1.0 - smoothstep(0.02, 0.85, dot(vUv, vUv)), vThin.x);
    cover *= mix(1.0, smoothstep(0.16, 0.62, A.r + 0.35 * B.g), vThin.y); // torn along its own folds
    A.rgb = mix(A.rgb, vec3(0.5), 0.5 * vThin.x);
    B.rgb = mix(B.rgb, vec3(0.5), 0.5 * vThin.x);
    float density = clamp(a * smoothstep(0.0, 0.05, t) * (1.0 - gone * gone), 0.0, 1.0);
    a = 1.0 - pow(1.0 - min(cover, 0.985), density * 1.6 + 0.0001);
    a *= min(1.0, density * 1.6);
    if (a < 0.004) discard;
    float through = B.b * pow(max(-vSunAt.z, 0.0), 6.0) * 1.3 * (1.0 - 0.6 * density);
    vec3 light = vSunCol * (sideLight(vSunAt, A.rgb, B.rgb) * 0.98 + through)
      + vSkyCol * (0.42 + 0.72 * sideLight(vUpAt, A.rgb, B.rgb))
      + vLowCol * sideLight(-vUpAt, A.rgb, B.rgb)
      + vFireCol * (0.25 + sideLight(vFireAt, A.rgb, B.rgb));
    // Even the blackest smoke throws some firelight back: at night a column glows over its fire.
    col = col * light + vFireCol * (0.25 + sideLight(vFireAt, A.rgb, B.rgb)) * vThin.z;
    vec3 shown = col * a;
    if (vSoft.z > 0.02) {
      // Hot gas shows through the folds; the skin of the ball sooths over first.
      float h = vSoft.z * (0.42 + 0.95 * B.a) - 0.16;
      float glow = smoothstep(0.10, 0.42, h);
      shown = mix(shown, glowing(h) * a, glow);
      add = 0.35 * glow * smoothstep(0.7, 1.2, vSoft.z);
    }
    shown = mix(shown, uFogColor * a, vFog.r);
    gl_FragColor = coded(shown, a, a * (1.0 - add));
    return;
  }
  float r = length(vUv);
  if (kind < 1.5) {
    float across = 1.0 - abs(vUv.x);
    float hot = (1.0 - t);
    a = across * across * (1.0 - smoothstep(0.6, 1.0, abs(vUv.y))) * hot * vColor.a;
    col = mix(vec3(1.0, 0.93, 0.7), vec3(1.0, 0.42, 0.08), t) * (1.6 + 1.6 * hot);
    add = 1.0;
  } else if (kind < 2.5) {
    vec2 p = abs(vUv);
    float edge = max(p.x + p.y * 0.55, p.y + p.x * 0.35) + 0.25 * hash(floor(vUv * 3.0) + seed);
    a *= step(edge, 0.95) * (1.0 - smoothstep(0.82, 1.0, t));
    col *= uLight * (0.72 + 0.5 * hash(vec2(seed, 3.1)));
  } else if (kind < 3.5) {
    float ang = atan(vUv.y, vUv.x);
    float petals = pow(0.5 + 0.5 * cos(ang * 5.0 + seed * 6.28), 4.0) * 0.6 + pow(0.5 + 0.5 * cos(ang * 9.0 - seed * 9.0), 6.0) * 0.4;
    float star = 1.0 - smoothstep(0.12, 0.25 + 0.75 * petals, r);
    float core = exp(-r * r * 14.0);
    float fade = 1.0 - t;
    a = (star * 0.9 + core) * fade;
    col *= mix(vec3(1.0, 0.55, 0.16), vec3(1.0, 0.92, 0.72), core) * (1.4 + 2.2 * core);
    add = 1.0;
  } else if (kind < 4.5) {
    float along = vUv.y * 0.5 + 0.5;
    float width = (1.0 - along * 0.85) * (0.35 + 0.65 * sin(min(1.0, along * 2.6) * 1.5708));
    float flick = 0.82 + 0.18 * sin(along * 17.0 + seed * 31.0) * sin(along * 9.0 - seed * 17.0);
    a = (1.0 - smoothstep(width * 0.45, width, abs(vUv.x))) * (1.0 - smoothstep(0.55, 1.0, along)) * flick * (1.0 - t);
    col = mix(vec3(1.0, 0.88, 0.6), vec3(1.0, 0.4, 0.08), along) * 2.6;
    add = 1.0;
  } else if (kind < 5.5) {
    float along = vUv.y * 0.5 + 0.5;
    a = exp(-vUv.x * vUv.x * 5.0) * along * along * vColor.a;
    col = vec3(1.0, 0.86, 0.6) * 2.2;
    add = 1.0;
  } else if (kind < 6.5) {
    vec2 p = abs(vUv);
    float shard = step(p.x * 1.7 + p.y, 1.0);
    float twinkle = pow(0.5 + 0.5 * sin(t * 40.0 + seed * 50.0), 8.0);
    a *= shard * (1.0 - smoothstep(0.8, 1.0, t));
    col = col * uLight * (0.7 + 2.2 * twinkle);
    add = 0.35;
  } else if (kind < 7.5) {
    a *= (1.0 - smoothstep(0.45, 1.0, abs(vUv.x))) * (1.0 - smoothstep(0.5, 1.0, abs(vUv.y))) * (1.0 - smoothstep(0.85, 1.0, t));
    col *= uLight;
  } else {
    float flick = 0.6 + 0.4 * sin(t * (26.0 + seed * 40.0) + seed * 40.0);
    a = (1.0 - smoothstep(0.1, 1.0, abs(vUv.x))) * (1.0 - smoothstep(0.3, 1.0, abs(vUv.y))) * (1.0 - t) * flick * vColor.a;
    col = mix(vec3(1.2, 0.30, 0.03), vec3(2.0, 1.0, 0.35), seed * (1.0 - t));
    add = 1.0;
  }
  if (a < 0.003) discard;
  vec3 shown = mix(col * a, uFogColor * a * (1.0 - add), vFog.r);
  gl_FragColor = coded(shown, a, a * (1.0 - add));
}
`;

const finite = (a, b, c, d, e, f, g, h) => Number.isFinite(a + b + c + d + e + f + g + h);
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const _v = new THREE.Vector3();
/** How much of its fall a hard particle keeps when it lands (a drop is gone). */
const HOP = { [FX.SPARK]: 0.4, [FX.CHIP]: 0.3, [FX.GLINT]: 0.24, [FX.EMBER]: 0.2 };
const NEVER = 1e9;

/** Seconds until something thrown from `y` with `vy` reaches `floor` against drag `k`. */
export function landing(y, vy, g, k, floor) {
  const h = y - floor;
  if (!(g > 0.01) || !(floor > NO_FLOOR + 1)) return NEVER;
  if (h <= 0 && vy <= 0) return 0;
  let t = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, h))) / g;
  if (!(k > 0.001)) return t;
  // Drag makes the way down longer than the way up; a few Newton steps from the vacuum answer settle it.
  for (let i = 0; i < 5; i++) {
    const e = Math.exp(-k * t), s = (1 - e) / k, speed = vy * e - g * s;
    if (speed > -1e-3) { t *= 1.25; continue; }
    t -= (h + vy * s - g * (t - s) / k) / speed;
  }
  return Math.max(0, t);
}

/** A copy of the frame's depth as it stands when the particles are drawn, for soft edges. One per drawing size. */
class DepthCopy {
  constructor() {
    this.texture = new THREE.ExternalTexture(null);
    this.width = this.height = 0;
    this.gl = this.store = this.frame = null;
    this.failed = false;
  }

  /** Copy the bound target's depth; false where there is none to copy (straight to the canvas). */
  take(renderer) {
    const target = renderer.getRenderTarget();
    if (this.failed || !target?.depthTexture || target.stencilBuffer) return false;
    const gl = renderer.getContext(), from = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    if (!from) return false;
    if (this.gl !== gl || this.lost || this.width !== target.width || this.height !== target.height) this.#size(renderer, gl, target.width, target.height);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.frame);
    const cut = gl.isEnabled(gl.SCISSOR_TEST);
    if (cut) gl.disable(gl.SCISSOR_TEST);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    if (cut) gl.enable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, from);
    return true;
  }

  #size(renderer, gl, width, height) {
    if (this.store && !this.lost) { gl.deleteTexture(this.store); gl.deleteFramebuffer(this.frame); }
    if (this.gl !== gl) renderer.domElement?.addEventListener?.('webglcontextrestored', () => { this.lost = true; });
    this.gl = gl;
    this.lost = false;
    this.width = width;
    this.height = height;
    const bound = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), active = gl.getParameter(gl.ACTIVE_TEXTURE);
    const was = gl.getParameter(gl.TEXTURE_BINDING_2D);
    this.store = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.store);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, was);
    gl.activeTexture(active);
    this.frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.store, 0);
    this.failed = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, bound);
    this.texture.sourceTexture = this.store;
  }

  dispose() {
    if (this.gl && this.store) { this.gl.deleteTexture(this.store); this.gl.deleteFramebuffer(this.frame); }
    this.store = this.frame = null;
    this.texture.dispose();
  }
}

export class EffectParticles {
  /**
   * @param {'low'|'medium'|'high'|number} tier or a number: a small store of that many in each ring (tests, a workshop)
   * @param {{lamps?: object|null, capacity?: number[]|null}} [opts] `lamps`: the city's street-lamp and headlight
   *   uniforms (view.textures.weatherUniforms); `capacity`: [soft, sharp] store sizes.
   */
  constructor(tier = 'medium', { lamps = null, capacity = null } = {}) {
    if (typeof tier === 'number') { capacity = [tier, tier]; tier = 'medium'; }
    const [soft, sharp] = capacity ?? CAPACITY[tier] ?? CAPACITY.medium;
    this.tier = tier;
    // Each ring starts on a row of its own and turns round after exactly the number asked for.
    this.softEnd = soft;
    this.sharpStart = Math.ceil(soft / PER_ROW) * PER_ROW;
    this.sharpEnd = this.sharpStart + sharp;
    this.capacity = this.sharpStart + Math.ceil(sharp / PER_ROW) * PER_ROW;
    this.nextSoft = 0;
    this.nextSharp = this.sharpStart;
    this.next = 0; // how many were ever born
    this.until = -Infinity;
    this.live = 0;
    const rows = this.capacity / PER_ROW;
    this.store = new Float32Array(this.capacity * STRIDE);
    for (let i = 0; i < this.capacity; i++) { this.store[i * STRIDE + 3] = -1e9; this.store[i * STRIDE + 7] = 1; }
    this.texture = new THREE.DataTexture(this.store, PER_ROW * TEXELS, rows, THREE.RGBAFormat, THREE.FloatType);
    this.texture.name = 'effect particles';
    this.texture.needsUpdate = true;
    this.touched = new Uint8Array(rows); // rows written since the last upload
    this.dirty = false;
    // The living, oldest first in each ring: nothing dead is walked twice.
    this.keys = new Uint16Array(this.capacity);
    this.found = new Uint16Array(this.capacity);
    this.heads = new Uint32Array(BUCKETS + 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.order = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aSlot', this.order);
    geometry.instanceCount = 0;
    this.atlas = effectAtlas(tier);
    this.depth = tier === 'low' ? null : new DepthCopy();
    const lit = !!lamps?.uStreetNight;
    this.uniforms = {
      ...(lit ? lamps : {}),
      tStore: { value: this.texture }, tA: { value: this.atlas.a }, tB: { value: this.atlas.b },
      uNow: { value: 0 }, uNight: { value: 0 }, uLight: { value: 1 }, uPixel: { value: 800 }, uEncode: { value: 0 },
      uWind: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0.3, 0.8, 0.4).normalize() },
      uSunLight: { value: new THREE.Vector3(1, 0.97, 0.92) }, uSunHigh: { value: new THREE.Vector3() },
      uSky: { value: new THREE.Vector3(0.42, 0.45, 0.5) }, uBounce: { value: new THREE.Vector3(0.16, 0.15, 0.12) },
      uFogColor: { value: new THREE.Color(0x9aa7b4) }, uFogDensity: { value: 0.0012 },
      uFires: { value: Array.from({ length: FIRES }, () => new THREE.Vector4(0, 0, 0, 0)) }, // all out: a new Vector4 has w = 1
      ...(this.depth ? { tDepth: { value: this.depth.texture }, uDepth: { value: new THREE.Vector4() } } : {}),
    };
    this.material = new THREE.RawShaderMaterial({
      name: 'effect particles', glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms,
      defines: { ...(this.depth ? { SOFT_DEPTH: 1 } : {}), ...(lit ? { LAMPS: 1 } : {}) },
      transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'Effect particles';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.visible = false;
    this.mesh.onBeforeRender = (renderer, scene, camera) => this.#beforeDraw(renderer, camera);
  }

  /**
   * One particle. `extra`: streak seconds (spark, ember), length (flame, tracer), aspect (chip), or for a puff how far
   * through its sixteen moments it gets (1: to torn wisps, 0.4: stays dense). `gravity` < 0 rises. `heat`: 1.3 glows
   * yellow-white, 0 is cold smoke; `cool` per second. `wind`: share of the wind it takes on. `path`: see PATH.
   * Hard kinds take no heat: when they reach `floor` they hop once and lie still (a drop is gone).
   */
  emit(kind, x, y, z, vx, vy, vz, time, life, size0, size1, gravity, drag, r, g, b, a, seed, floor = NO_FLOOR, extra = 1, heat = 0, cool = 1, wind = 0, path = 0) {
    if (!finite(x, y, z, vx, vy, vz, time, life)) return -1;
    let i;
    if (kind === FX.PUFF || kind === FX.TONGUE) {
      i = this.nextSoft;
      this.nextSoft = i + 1 === this.softEnd ? 0 : i + 1;
    } else {
      i = this.nextSharp;
      this.nextSharp = i + 1 === this.sharpEnd ? this.sharpStart : i + 1;
    }
    this.next++;
    if (kind !== FX.PUFF && kind !== FX.TONGUE) {
      heat = landing(y, vy, gravity, drag, floor);
      cool = HOP[kind] ?? 0;
      if (kind === FX.DROP) {
        if (heat < life) life = Math.max(0.03, heat);
        if (extra === 1) extra = 0.022; // the length of a drop in flight, in seconds
      }
    }
    const s = this.store, k = i * STRIDE;
    s[k] = x; s[k + 1] = y; s[k + 2] = z; s[k + 3] = time;
    s[k + 4] = vx; s[k + 5] = vy; s[k + 6] = vz; s[k + 7] = life;
    s[k + 8] = size0; s[k + 9] = size1; s[k + 10] = gravity; s[k + 11] = drag;
    s[k + 12] = r; s[k + 13] = g; s[k + 14] = b; s[k + 15] = a;
    s[k + 16] = kind; s[k + 17] = seed; s[k + 18] = floor; s[k + 19] = extra;
    s[k + 20] = heat; s[k + 21] = cool; s[k + 22] = wind; s[k + 23] = path;
    this.touched[(i / PER_ROW) | 0] = 1;
    this.dirty = true;
    if (time + life > this.until) this.until = time + life;
    return i;
  }

  /** Light, wind and fog for this frame. Everything is optional: what is missing keeps its last value. */
  surroundings({ night = 0, windX = 0, windZ = 0, cloud = 0, sky = null, fog = null, height = 0, camera = null, still = false } = {}) {
    const u = this.uniforms;
    u.uNight.value = night;
    // Outdoors the air is never quite still: on a calm day smoke still leans a little.
    const w = Math.hypot(windX, windZ);
    if (still) u.uWind.value.set(0, 0, 0);
    else if (w >= 1.2) u.uWind.value.set(windX, 0, windZ);
    else if (w > 1e-3) u.uWind.value.set(windX / w * 1.2, 0, windZ / w * 1.2);
    else u.uWind.value.set(0.96, 0, -0.72);
    const sun = sky?.uGfxSun?.value, light = sky?.uGfxSunLight?.value;
    if (sun) u.uSun.value.copy(sun).normalize();
    if (light) u.uSunLight.value.copy(light);
    else u.uSunLight.value.set(1, 0.97, 0.92).multiplyScalar(1 - night);
    const sy = u.uSun.value.y, L = u.uSunLight.value;
    const low = smooth(-0.1, 0, sy) * (1 - smooth(0.02, 0.2, sy));
    const lum = Math.min(1, (0.3 * L.x + 0.59 * L.y + 0.11 * L.z) * 1.4 + low * 0.3);
    const veil = 1 - 0.75 * Math.max(0, Math.min(1, cloud));
    L.multiplyScalar(veil);
    u.uSunHigh.value.set(1, 0.45, 0.2).multiplyScalar(0.75 * low * veil);
    const dim = (0.35 + 0.65 * lum) * (1 - 0.44 * night); // at night rubber smoke is still a little paler than the road under it
    u.uSky.value.set(0.42, 0.45, 0.5).multiplyScalar(dim);
    u.uBounce.value.set(0.17, 0.155, 0.125).multiplyScalar(dim * (0.5 + 0.5 * veil));
    u.uLight.value = 1 - 0.68 * Math.max(0, Math.min(1, night));
    if (fog?.isFogExp2) { u.uFogColor.value.copy(fog.color); u.uFogDensity.value = fog.density; }
    if (height > 0 && camera?.isPerspectiveCamera) u.uPixel.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }

  /** A fire or flash that lights the smoke round it: slot 0-3, its place and power (0 puts it out). */
  fire(slot, x, y, z, power) { this.uniforms.uFires.value[slot].set(x, y, z, power); }

  /** Where particle `i` is at `time`, into `out` (the vertex shader's own arithmetic). */
  place(i, time, out = _v) {
    const s = this.store, k = i * STRIDE, age = time - s[k + 3], wind = this.uniforms.uWind.value;
    if (s[k + 23] === PATH.COLUMN) {
      const rise = s[k + 5] * COLUMN_TAU * (1 - Math.exp(-age / COLUMN_TAU)) + 0.35 * age;
      const top = 40 + s[k + 5] * 16, over = Math.max(0, rise - top), spread = smooth(top * 0.55, top * 1.1, rise), high = Math.min(rise, top) + over * 0.18;
      const drift = age * (0.55 + 0.5 * smooth(0, 60, high) + 0.6 * spread), a = s[k + 17] * 6.283;
      return out.set(s[k] + s[k + 4] * age + wind.x * drift + Math.cos(a) * over * 0.55, s[k + 1] + high, s[k + 2] + s[k + 6] * age + wind.z * drift + Math.sin(a) * over * 0.55);
    }
    const kind = s[k + 16], after = age - s[k + 20];
    if (after > 0 && kind !== FX.PUFF && kind !== FX.TONGUE) return this.#rest(k, after, out);
    const drag = s[k + 11], g = s[k + 10], far = drag > 0.001 ? (1 - Math.exp(-drag * age)) / drag : age;
    const w = s[k + 22] * (drag > 0.001 ? age - far : age);
    const y = s[k + 1] + s[k + 5] * far - (drag > 0.001 ? g * (age - far) / drag : 0.5 * g * age * age);
    return out.set(s[k] + s[k + 4] * far + wind.x * w, Math.max(y, s[k + 18]), s[k + 2] + s[k + 6] * far + wind.z * w);
  }

  /** Where a hard particle is `after` seconds past its landing (the shader's `thrown`). */
  #rest(k, after, out) {
    const s = this.store, lands = s[k + 20], drag = s[k + 11], g = s[k + 10], e = Math.exp(-drag * lands), far = drag > 0.001 ? (1 - e) / drag : lands;
    const w = s[k + 22] * (drag > 0.001 ? lands - far : lands), wind = this.uniforms.uWind.value;
    const up = s[k + 21] * Math.max(0, g * far - s[k + 5] * e), t = Math.min(after, 2 * up / g), slide = far + e * 0.55 * t;
    return out.set(s[k] + s[k + 4] * slide + wind.x * w, s[k + 18] + t * (up - 0.5 * g * t), s[k + 2] + s[k + 6] * slide + wind.z * w);
  }

  /** Every frame before drawing: the clock, what was born since, and the living listed far to near. */
  update(time, camera = null) {
    this.uniforms.uNow.value = time;
    if (this.dirty) this.#upload();
    if (!(time < this.until)) { this.mesh.visible = false; this.live = 0; return; }
    this.#sort(time, camera);
    this.mesh.visible = this.live > 0;
  }

  #upload() {
    const t = this.texture, rows = this.touched, width = PER_ROW * STRIDE;
    t.clearUpdateRanges();
    for (let i = 0; i < rows.length; i++) if (rows[i]) { t.addUpdateRange(i * width, width); rows[i] = 0; }
    t.needsUpdate = true;
    this.dirty = false;
  }

  #sort(time, camera) {
    const s = this.store, keys = this.keys, found = this.found, heads = this.heads;
    heads.fill(0);
    let n = 0;
    const e = camera?.matrixWorld?.elements;
    // Distance along the view, in steps that are fine near the eye and coarse far away.
    const cx = e ? e[12] : 0, cy = e ? e[13] : 0, cz = e ? e[14] : 0, dx = e ? -e[8] : 0, dy = e ? -e[9] : 0, dz = e ? -e[10] : 0;
    for (let i = 0, k = 0; i < this.capacity; i++, k += STRIDE) {
      const age = time - s[k + 3];
      if (!(age >= 0 && age < s[k + 7])) continue;
      const p = this.place(i, time);
      const far = (p.x - cx) * dx + (p.y - cy) * dy + (p.z - cz) * dz;
      if (e && far < -Math.max(s[k + 8], s[k + 9]) * 2) continue; // behind the eye
      const b = BUCKETS - 1 - Math.min(BUCKETS - 1, (Math.sqrt(Math.max(0, far)) * 18) | 0);
      found[n] = i;
      keys[n++] = b;
      heads[b + 1]++;
    }
    for (let b = 0; b < BUCKETS; b++) heads[b + 1] += heads[b];
    const out = this.order.array;
    for (let i = 0; i < n; i++) out[heads[keys[i]]++] = found[i];
    this.live = n;
    this.mesh.geometry.instanceCount = n;
    this.order.clearUpdateRanges();
    this.order.addUpdateRange(0, n);
    this.order.needsUpdate = true;
  }

  #beforeDraw(renderer, camera) {
    if (!this.atlas.made) this.atlas.draw(renderer, false); // a page without a loading screen, or after a lost context
    this.uniforms.uEncode.value = renderer.getRenderTarget() ? 0 : 1;
    this.material.uniformsNeedUpdate = true;
    if (!this.depth) return;
    const on = this.depth.take(renderer), p = camera.projectionMatrix.elements;
    this.uniforms.uDepth.value.set(p[10], p[14], on ? 1 : 0, 0);
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) this.store[i * STRIDE + 3] = -1e9;
    this.touched.fill(1);
    this.dirty = true;
    this.until = -Infinity;
    this.live = 0;
    this.mesh.visible = false;
  }

  /** Particles alive at `time`, of one kind or of all (tests and debugging). */
  alive(time, kind = -1) {
    let n = 0;
    const s = this.store;
    for (let k = 0; k < s.length; k += STRIDE) if (time >= s[k + 3] && time < s[k + 3] + s[k + 7] && (kind < 0 || s[k + 16] === kind)) n++;
    return n;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this.depth?.dispose();
  }
}
