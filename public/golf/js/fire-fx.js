// Fire visuals: GPU particles in ring buffers (flames, smoke and steam, embers, water spray), per-frame quads
// (firelight pools on the ground, window glows, heat shimmer, soot on walls, petrol sheen, scorched ground)
// and two flickering point lights for the lit people, cars and ruins nearby.
//
// A particle is written once when it spawns (origin, velocity, birth time, life, sizes, seed); the vertex
// shader moves it from then on, so the CPU cost is the spawn count, not the particle count. Every pool has
// a fixed budget for the session.
import * as THREE from 'three';
import { EXTINCTION_GLSL } from './gfx-post.js';

const NOISE = /* glsl */ `
  float fhash(vec2 p) {
    vec3 h = fract(vec3(p.xyx) * .1031);
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }
  float fnoise(vec2 v) {
    vec2 a = floor(v), b = fract(v);
    b *= b * (3. - 2. * b);
    return mix(mix(fhash(a), fhash(a + vec2(1., 0.)), b.x), mix(fhash(a + vec2(0., 1.)), fhash(a + 1.), b.x), b.y);
  }
  float fbm(vec2 v) { return .55 * fnoise(v) + .28 * fnoise(v * 2.07 + 1.7) + .17 * fnoise(v * 4.3 + 3.1); }
`;

const FOG = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  vec3 fogged(vec3 c, float dist, float k) {
    return mix(c, uFogColor, 1. - exp(-dist * k * (${EXTINCTION_GLSL} + uFogDensity * uFogDensity * dist)));
  }
`;

// Common particle prelude: age, elapsed seconds, a dead particle leaves the screen.
const PARTICLE = /* glsl */ `
  attribute vec4 aA; // x, y, z, birth
  attribute vec4 aB; // vx, vy, vz, life
  attribute vec4 aC; // size0, size1, seed, param
  uniform float uTime;
  uniform vec3 uWind;
  varying vec2 vUv;
  varying float vAge, vSeed, vParam;
  varying vec3 vWorld;
  #define PARTICLE_DEAD { gl_Position = vec4(2., 2., 2., 1.); return; }
`;

const FLAME_VERT = /* glsl */ `
  ${PARTICLE}
  void main() {
    float t = uTime - aA.w;
    float age = t / aB.w;
    if (age < 0. || age > 1.) PARTICLE_DEAD
    vAge = age; vSeed = aC.z; vParam = aC.w; vUv = position.xy;
    vec3 p = aA.xyz + aB.xyz * t + uWind * (t * t * .42) + vec3(0., 1.4 * t * t, 0.);
    p.x += sin(aC.z * 40. + uTime * 7.) * .12 * age;
    p.z += cos(aC.z * 23. + uTime * 6.) * .12 * age;
    vWorld = p;
    float size = mix(aC.x, aC.y, age) * (.55 + .55 * sin(3.14159 * clamp(age * 1.25 + .12, 0., 1.)));
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vec3 lean = (modelViewMatrix * vec4(uWind * .12 + aB.xyz * .08, 0.)).xyz;
    mv.xy += vec2(position.x * size * .72 + lean.x * (position.y + 1.) * .5 * size, position.y * size * 1.35);
    gl_Position = projectionMatrix * mv;
  }`;

const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vAge, vSeed, vParam;
  varying vec3 vWorld;
  ${NOISE}
  ${FOG}
  void main() {
    float h = vUv.y * .5 + .5;
    vec2 q = vec2(vUv.x * 1.6 + vSeed * 17., h * 2.3 - uTime * 2.6 - vSeed * 9.);
    float n = fbm(q * vec2(1.6, 1.25));
    float lick = (n - .5) * (.35 + .9 * h);
    float width = mix(.95, .18, pow(h, .8));
    float d = abs(vUv.x + lick * .55) / width;
    float body = (1. - smoothstep(.2, 1., d)) * smoothstep(.0, .22, h) * (1. - smoothstep(.35, .98, h + lick * .7));
    float hot = clamp(body * (1.25 - h * .9) * (1. - vAge * .75) * (.75 + .5 * n), 0., 1.);
    // Blackbody ramp: deep red edges, orange body, yellow-white core. vParam < 0 is a cooler, sootier flame.
    vec3 col = mix(vec3(.55, .07, .01), vec3(1., .42, .06), smoothstep(.08, .45, hot));
    col = mix(col, vec3(1., .86, .45), smoothstep(.55, .92, hot));
    col = mix(col, vec3(1., .97, .85), smoothstep(.88, 1., hot) * .6);
    if (vParam < 0.) col *= vec3(1., .82, .7);
    float a = body * smoothstep(.0, .12, vAge) * (1. - smoothstep(.62, 1., vAge)) * abs(vParam == 0. ? 1. : vParam);
    a = clamp(a * 1.4, 0., 1.);
    col = fogged(col, length(vWorld - cameraPosition), .25);
    // Premultiplied and mostly additive: bright where hot, a little occluding where sooty.
    gl_FragColor = vec4(col * a * 1.15, a * .28);
  }`;

const SMOKE_VERT = /* glsl */ `
  ${PARTICLE}
  uniform vec3 uDrift;
  varying float vSize, vHigh;
  void main() {
    float t = uTime - aA.w;
    float age = t / aB.w;
    if (age < 0. || age > 1.) PARTICLE_DEAD
    vAge = age; vSeed = aC.z; vParam = aC.w; vUv = position.xy;
    float tau = 22.;
    vec3 p = aA.xyz;
    p.xz += aB.xz * t;
    float rise = aB.y * tau * (1. - exp(-t / tau)) + .35 * t;
    // A hot column climbs until it meets warmer air aloft (higher for a bigger fire), then stops rising and
    // spreads out sideways and downwind into a flat-topped plume.
    float ceil = 40. + aB.y * 16.;
    float over = max(0., rise - ceil);
    p.y += min(rise, ceil) + over * .18;
    float spread = smoothstep(ceil * .55, ceil * 1.1, rise);
    vHigh = spread;
    // The column bends downwind more the higher it rises.
    float lift = max(0., p.y - aA.y);
    p.xz += uDrift.xz * t * (.55 + .5 * smoothstep(0., 60., lift) + .6 * spread);
    float a = aC.z * 6.283;
    p.xz += vec2(cos(a), sin(a)) * over * .55;
    p.x += sin(aC.z * 31. + t * .35) * t * .22;
    p.z += cos(aC.z * 17. + t * .29) * t * .22;
    vWorld = p;
    float size = mix(aC.x, aC.y, sqrt(age)) * (1. + .9 * spread);
    vSize = size;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float spin = aC.z * 6.283 + t * (aC.z - .5) * .25;
    vec2 c = vec2(cos(spin), sin(spin));
    vec2 q = mat2(c.x, c.y, -c.y, c.x) * position.xy * size;
    q.x *= 1. + .5 * spread; // the spreading top is wider than it is tall
    mv.xy += q;
    gl_Position = projectionMatrix * mv;
  }`;

// vParam: 0..1 wood smoke (soot), 2..3 oily smoke from cars, tyres and petrol (soot + 2), -1 steam,
// -0.1..-0.5 the pale grey smoke of a doused or smouldering fire.
const SMOKE_FRAG = /* glsl */ `
  uniform float uTime, uNight, uDay;
  uniform vec4 uFires[4];
  uniform vec3 uSunView, uSunLight, uSunTop, uAmbient;
  varying vec2 vUv;
  varying float vAge, vSeed, vParam, vSize, vHigh;
  varying vec3 vWorld;
  ${NOISE}
  ${FOG}
  void main() {
    float r = length(vUv);
    if (r > 1.) discard;
    vec2 q = vUv * 1.7 + vec2(vSeed * 41., vSeed * 13. + vAge * 1.4);
    float n = fbm(q + fbm(q * 1.9 + uTime * .03));
    float shape = 1. - smoothstep(.25, 1., r + (n - .5) * .65);
    float steam = step(vParam, -.55);
    float pale = step(-.55, vParam) * step(vParam, -.05);
    float oil = step(1.5, vParam);
    float soot = clamp(vParam - 2. * oil, 0., 1.);
    float rise = smoothstep(0., .02, vAge) * (1. - smoothstep(.55, 1., vAge));
    float thick = mix(.4 + .5 * soot, .55 + .4 * soot, oil);
    thick = mix(thick, .3, steam);
    thick = mix(thick, .26, pale);
    float density = shape * rise * thick * (.6 + .7 * n) * (1. - .45 * smoothstep(.5, 1., vAge));
    // House smoke: dark grey-brown near the fire, thinning to a lighter brown-grey as it rises and spreads.
    // Burning cars, tyres and petrol: oily black that stays dark. Steam is white; a doused fire smokes pale grey.
    float thin = smoothstep(.25, 1., vAge);
    vec3 wood = mix(vec3(.46, .41, .35), vec3(.09, .075, .06), soot * (1. - .65 * thin));
    wood = mix(wood, vec3(.42, .38, .33), vHigh * .3);
    vec3 oily = mix(vec3(.2, .195, .19), vec3(.02, .019, .018), soot * (1. - .45 * thin));
    vec3 base = mix(wood, oily, oil);
    base = mix(base, vec3(.62, .6, .57), pale);
    base = mix(base, vec3(.86, .88, .9), steam);
    // Lit as a soft ball: sky light all round, sunlight (warm and low at sunset) on the side facing it, and
    // light through the thin edges when looking toward the sun. The high, spreading top keeps the last of the
    // sunset after the ground is in shadow.
    vec3 nrm = normalize(vec3(vUv * .85, .55));
    float diff = clamp(dot(nrm, uSunView) * .6 + .45, 0., 1.);
    float through = pow(clamp(-uSunView.z, 0., 1.), 4.) * (1. - clamp(density * 1.6, 0., 1.)) * .9;
    float high = smoothstep(25., 140., vWorld.y);
    vec3 sun = uSunLight + uSunTop * high;
    vec3 col = base * (uAmbient * mix(1., .16, uNight) + sun * diff * .6) + base * sun * through * .45;
    // Firelight on the underside of the column.
    vec3 glow = vec3(0.);
    for (int i = 0; i < 4; i++) {
      vec4 f = uFires[i];
      if (f.w <= 0.) continue;
      vec3 d = vWorld - f.xyz;
      // Strongest just above the flames, fading with height and distance.
      float k = min(1.2, f.w / 25.) / (1. + dot(d, d) / (20. + f.w * 4.)) * exp(-max(0., d.y) / 30.);
      glow += vec3(1., .38, .1) * k;
    }
    col += min(glow, vec3(1.)) * mix(.04, .16, uNight) * (1. - steam * .6) * (1. - vAge * .8) * (.6 + .4 * shape);
    col = fogged(col, length(vWorld - cameraPosition), .32);
    gl_FragColor = vec4(col, clamp(density, 0., .92));
  }`;

const STREAK_VERT = /* glsl */ `
  ${PARTICLE}
  uniform float uGravity, uPixel;
  varying float vSpeed;
  void main() {
    float t = uTime - aA.w;
    float age = t / aB.w;
    if (age < 0. || age > 1.) PARTICLE_DEAD
    vAge = age; vSeed = aC.z; vParam = aC.w; vUv = position.xy;
    vec3 v = aB.xyz;
    vec3 p = aA.xyz + v * t + vec3(0., .5 * uGravity * t * t, 0.);
    #ifdef EMBER
      p += uWind * t * .9 + vec3(sin(aC.z * 50. + t * 3.) , 0., cos(aC.z * 37. + t * 2.6)) * .5 * t;
      vec3 vel = v + uWind * .9 + vec3(0., uGravity * t, 0.);
    #else
      p += uWind * t * t * .15;
      vec3 vel = v + vec3(0., uGravity * t, 0.);
    #endif
    vWorld = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dist = max(.5, -mv.z);
    float size = max(mix(aC.x, aC.y, age), 1.4 * dist / uPixel);
    vec2 dir = (modelViewMatrix * vec4(vel, 0.)).xy;
    float len = length(dir);
    dir = len > 1e-4 ? dir / len : vec2(0., 1.);
    vSpeed = len;
    float stretch = 1. + min(len * .045, 3.5);
    vec2 side = vec2(-dir.y, dir.x);
    mv.xy += side * position.x * size + dir * position.y * size * stretch;
    gl_Position = projectionMatrix * mv;
  }`;

const EMBER_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vAge, vSeed, vParam;
  ${FOG}
  varying vec3 vWorld;
  void main() {
    float r = length(vUv);
    float a = (1. - smoothstep(.2, 1., r)) * (1. - vAge) * (.55 + .45 * sin(uTime * (9. + vSeed * 13.) + vSeed * 40.));
    vec3 col = mix(vec3(1., .3, .03), vec3(1., .75, .3), vSeed);
    col = fogged(col, length(vWorld - cameraPosition), .25);
    gl_FragColor = vec4(col * a, 0.);
  }`;

const WATER_FRAG = /* glsl */ `
  uniform float uNight;
  varying vec2 vUv;
  varying float vAge, vSeed, vParam, vSpeed;
  varying vec3 vWorld;
  ${FOG}
  void main() {
    float r = length(vUv);
    float a = (1. - smoothstep(.25, 1., r)) * mix(.85, .3, vAge) * smoothstep(0., .05, vAge);
    vec3 col = mix(vec3(.66, .74, .8), vec3(.92, .95, 1.), vSeed) * mix(1., .35, uNight);
    if (vParam > .5) { col = mix(vec3(.55, .42, .16), vec3(.72, .6, .3), vSeed) * mix(1., .45, uNight); a *= 1.6; } // petrol
    col = fogged(col, length(vWorld - cameraPosition), .4);
    gl_FragColor = vec4(col, a);
  }`;

// Per-frame quads: glows (camera-facing or flat on the ground), soot on walls, ground decals, shimmer.
const QUAD_VERT = /* glsl */ `
  attribute vec4 aA; // x, y, z, size
  attribute vec4 aB; // r, g, b, strength
  attribute vec4 aC; // kind (0 sprite, 1 ground, 2 wall), nx, nz, seed
  attribute vec2 aD; // aspect (height / width), lift
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vSeed, vKind;
  varying vec3 vWorld;
  void main() {
    vUv = position.xy; vColor = aB; vSeed = aC.w; vKind = aC.x;
    vec3 p = aA.xyz;
    float size = aA.w;
    if (aC.x < .5) {
      vWorld = p;
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      mv.xy += position.xy * vec2(size, size * aD.x);
      mv.z += aD.y;
      gl_Position = projectionMatrix * mv;
      return;
    }
    if (aC.x < 1.5) {
      float c = cos(aC.w * 6.283), s = sin(aC.w * 6.283);
      vec2 o = mat2(c, s, -s, c) * position.xy * size;
      p += vec3(o.x, 0., o.y);
    } else {
      vec3 side = vec3(-aC.z, 0., aC.y);
      p += side * position.x * size + vec3(0., position.y * size * aD.x, 0.) + vec3(aC.y, 0., aC.z) * aD.y;
    }
    vWorld = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    // Ground quads sit under the lawn blades: pull them a little toward the eye (same place on screen) so a petrol
    // trail, scorch or firelight pool shows through mown grass but not through a kerb, a car or a wall.
    if (aC.x < 1.5) mv.xyz *= max(.4, 1. - .6 / max(length(mv.xyz), 1.));
    gl_Position = projectionMatrix * mv;
  }`;

const GLOW_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vSeed, vKind;
  varying vec3 vWorld;
  ${FOG}
  void main() {
    float r = length(vUv);
    float flick = .82 + .1 * sin(uTime * 11.3 + vSeed * 30.) + .08 * sin(uTime * 23.7 + vSeed * 9.);
    float a = pow(max(0., 1. - r), vKind > .5 ? 1.6 : 2.2) * vColor.a * flick;
    vec3 col = fogged(vColor.rgb, length(vWorld - cameraPosition), .3);
    gl_FragColor = vec4(col * a, 0.);
  }`;

const DECAL_FRAG = /* glsl */ `
  uniform float uTime, uNight;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vSeed, vKind;
  varying vec3 vWorld;
  ${NOISE}
  ${FOG}
  void main() {
    float a;
    if (vKind > 2.5) {
      // A burnt-out opening: a dark rectangle with a soft edge.
      a = 1. - smoothstep(.82, 1., max(abs(vUv.x), abs(vUv.y)));
    } else if (vKind > 1.5) {
      // Soot rising from an opening: dense at the bottom, feathered at the top and sides.
      float h = vUv.y * .5 + .5;
      float n = fbm(vec2(vUv.x * 2.3 + vSeed * 9., h * 3.1));
      a = (1. - smoothstep(.45, 1., abs(vUv.x) + (n - .5) * .5)) * (1. - smoothstep(.35, 1., h + (n - .5) * .45));
    } else {
      float n = fbm(vUv * 2.6 + vSeed * 19.);
      a = 1. - smoothstep(.45, 1., length(vUv) + (n - .5) * .7);
    }
    a *= vColor.a;
    vec3 col = vColor.rgb * mix(1., .4, uNight);
    col = fogged(col, length(vWorld - cameraPosition), 1.);
    gl_FragColor = vec4(col, clamp(a, 0., 1.));
  }`;

const SHIMMER_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vSeed, vKind;
  ${NOISE}
  void main() {
    float h = vUv.y * .5 + .5;
    float n = fnoise(vec2(vUv.x * 5. + vSeed * 7., h * 7. - uTime * 3.4));
    float m = fnoise(vec2(vUv.x * 9. - vSeed * 3., h * 12. - uTime * 5.1));
    float band = (n - .5) * (m - .5) * 4.;
    float a = (1. - smoothstep(.3, 1., abs(vUv.x))) * smoothstep(0., .25, h) * (1. - smoothstep(.55, 1., h)) * vColor.a;
    // Alternating faint light and dark ripples read as rising heat haze.
    gl_FragColor = vec4(vec3(.5 + band * .5) * .9, abs(band) * a * .22);
  }`;

// A burning room seen through a window: the window quad looks into a fake room behind the wall (interior
// mapping), with firelight on the walls, flames along the floor and up the back wall, and the hot smoke layer
// banking down from the ceiling. aA: centre, half-width; aB: flame, smoke, broken, seed; aC: -, nx, nz, -;
// aD: aspect (height / width), lift off the wall.
const ROOM_VERT = /* glsl */ `
  attribute vec4 aA;
  attribute vec4 aB;
  attribute vec4 aC;
  attribute vec2 aD;
  varying vec2 vUv;
  varying vec3 vRay, vWorld;
  varying vec4 vState;
  varying vec2 vHalf;
  void main() {
    vec3 n = vec3(aC.y, 0., aC.z);
    vec3 side = vec3(aC.z, 0., -aC.y); // so the quad's front face looks out of the wall (seen only from outside)
    float w = aA.w, h = aA.w * aD.x;
    vec3 p = aA.xyz + side * position.x * w + vec3(0., position.y * h, 0.) + n * aD.y;
    vWorld = p; vUv = position.xy; vState = aB; vHalf = vec2(w, h);
    vec3 v = p - cameraPosition;
    vRay = vec3(dot(v, side), v.y, -dot(v, n)); // across the window, up, into the room
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;

const ROOM_FRAG = /* glsl */ `
  uniform float uTime, uNight;
  varying vec2 vUv;
  varying vec3 vRay, vWorld;
  varying vec4 vState;
  varying vec2 vHalf;
  ${NOISE}
  ${FOG}
  vec3 blackbody(float k) {
    vec3 c = mix(vec3(.5, .06, .01), vec3(1., .42, .06), smoothstep(.1, .5, k));
    return mix(c, vec3(1., .85, .45), smoothstep(.6, .95, k));
  }
  void main() {
    float flame = vState.x, smoke = vState.y, seed = vState.w;
    vec3 r = normalize(vRay);
    if (r.z < .02) r.z = .02;
    // The room: wider than the window, sill 0.9 m below its bottom, ceiling a little above its top, 3.6 m deep.
    float W = vHalf.x * 2.4 + .8, floorY = -vHalf.y - .9, ceilY = vHalf.y + .35, D = 3.6;
    vec3 e = vec3(vUv.x * vHalf.x, vUv.y * vHalf.y, 0.);
    float tb = D / r.z;
    float tx = ((r.x > 0. ? W : -W) - e.x) / (abs(r.x) > 1e-4 ? r.x : 1e-4);
    float ty = ((r.y > 0. ? ceilY : floorY) - e.y) / (abs(r.y) > 1e-4 ? r.y : 1e-4);
    float t = min(tb, min(tx > 0. ? tx : 1e4, ty > 0. ? ty : 1e4));
    vec3 h = e + r * t;
    // Surface coordinates for the flames: along the surface, height above the floor.
    float above = h.y - floorY, room = ceilY - floorY;
    vec2 sc = t == tb ? vec2(h.x, above) : t == tx ? vec2(h.z, above) : vec2(h.x, h.z);
    float flick = .8 + .12 * sin(uTime * 9.1 + seed * 30.) + .08 * sin(uTime * 23. + seed * 7.);
    // Firelight: from a fire low near the back of the room, filling the room as it grows.
    vec3 src = vec3(sin(seed * 17.) * W * .5, floorY + .4, D * .65);
    float light = flame * flick * (1.6 / (1. + dot(h - src, h - src) * mix(.5, .08, flame)));
    vec3 col = vec3(.05, .045, .04) * (.25 + .75 * (1. - uNight)) + vec3(1., .45, .14) * light;
    // Flames climbing the walls and spreading over the floor; at flashover they roll across the ceiling.
    float n = fbm(vec2(sc.x * 1.3 + seed * 11., sc.y * .9 - uTime * 1.9));
    float tall = mix(.4, room * 1.1, flame);
    float lick = smoothstep(0., .2, flame) * (1. - smoothstep(tall * .4, tall, (t == ty && r.y < 0. ? .2 : above) + (n - .5) * 1.4));
    if (t == ty && r.y > 0.) lick = smoothstep(.75, 1., flame) * smoothstep(.35, .7, n);
    float hot = clamp(lick * (.55 + .7 * n), 0., 1.);
    col = mix(col, blackbody(hot) * 1.4, smoothstep(.05, .5, hot));
    // The smoke layer: from the ceiling down, thicker the further the eye's ray runs through it.
    float base = ceilY - smoke * room * .85;
    float y0 = e.y, y1 = h.y;
    float hiY = max(y0, y1), loY = min(y0, y1);
    float inside = clamp((hiY - max(loY, base)) / max(hiY - loY, 1e-3), 0., 1.) * step(base, hiY);
    float sn = fbm(vec2(sc.x * .6 + uTime * .25, h.y * 1.2 - uTime * .4 + seed * 5.));
    float thick = 1. - exp(-t * inside * (1.2 + 2.5 * smoke) * (.6 + .8 * sn));
    vec3 smokeCol = vec3(.09, .08, .07) + vec3(.9, .38, .12) * flame * flick * .45 * (1. - smoothstep(base, ceilY, h.y) * .5);
    col = mix(col, smokeCol, clamp(thick * smoothstep(0., .15, smoke), 0., .97));
    // Unbroken glass: a dull sheen and a little grime; the frame shades the edges.
    float glass = 1. - vState.z;
    col = mix(col, col * .8 + vec3(.04, .05, .06) * (1. - uNight), glass * .35);
    float edge = smoothstep(.86, 1., max(abs(vUv.x), abs(vUv.y)));
    col *= 1. - edge * .6;
    col = fogged(col, length(vWorld - cameraPosition), .4);
    gl_FragColor = vec4(col, 1.);
  }`;

// A hose stream: a ribbon along the stream's arc, a solid glassy core near the nozzle breaking up into spray.
const STREAM_VERT = /* glsl */ `
  attribute vec3 aS; // along 0..1, across -1..1, seed
  varying vec3 vS;
  varying vec3 vWorld;
  void main() {
    vS = aS;
    vWorld = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const STREAM_FRAG = /* glsl */ `
  uniform float uTime, uNight;
  varying vec3 vS;
  varying vec3 vWorld;
  ${NOISE}
  ${FOG}
  void main() {
    float along = vS.x, across = abs(vS.y);
    float streak = fbm(vec2(along * 16. - uTime * 11. + vS.z * 9., vS.y * 1.6 + vS.z * 3.));
    float breakup = smoothstep(.35, 1., along);
    float core = 1. - smoothstep(mix(.35, .05, breakup), 1., across + (streak - .5) * breakup * .9);
    float a = core * mix(.78, .35 + .6 * smoothstep(.45, .8, streak), breakup);
    a *= smoothstep(0., .03, along) * (1. - smoothstep(.85, 1., along));
    vec3 col = mix(vec3(.62, .7, .76), vec3(.95, .98, 1.), smoothstep(.4, .85, streak) * (1. - across * .5));
    col *= mix(1., .38, uNight);
    col = fogged(col, length(vWorld - cameraPosition), .4);
    gl_FragColor = vec4(col, clamp(a, 0., .9));
  }`;

/** Hose streams drawn as camera-facing ribbons along their arcs, rewritten each frame. */
export class StreamBatch {
  constructor(name, streams, material, renderOrder, segments = 22) {
    this.streams = streams;
    this.segments = segments;
    this.count = 0;
    const verts = streams * (segments + 1) * 2;
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.s = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('aS', this.s);
    const index = [];
    for (let k = 0; k < streams; k++) {
      const b = k * (segments + 1) * 2;
      for (let i = 0; i < segments; i++) {
        const a = b + i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    g.setIndex(index);
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
  }

  begin() { this.count = 0; }

  /**
   * One stream from origin o with launch velocity v under gravity g for T seconds; seen from eye (x, y, z).
   * Its width grows from w0 at the nozzle to w1 where it lands.
   */
  add(ox, oy, oz, vx, vy, vz, T, eye, seed = 0, w0 = 0.035, w1 = 0.55, g = -9.8) {
    if (this.count >= this.streams) return false;
    const N = this.segments, P = this.pos.array, S = this.s.array;
    let j = this.count * (N + 1) * 2;
    this.count++;
    for (let i = 0; i <= N; i++, j += 2) {
      const u = i / N, t = u * T;
      const x = ox + vx * t, y = oy + vy * t + 0.5 * g * t * t, z = oz + vz * t;
      const tx = vx, ty = vy + g * t, tz = vz;
      // Side vector: across the stream as seen from the eye.
      const ex = x - eye.x, ey = y - eye.y, ez = z - eye.z;
      let sx = ty * ez - tz * ey, sy = tz * ex - tx * ez, sz = tx * ey - ty * ex;
      const L = Math.hypot(sx, sy, sz) || 1;
      const w = w0 + (w1 - w0) * u * u;
      sx *= w / L; sy *= w / L; sz *= w / L;
      P[j * 3] = x - sx; P[j * 3 + 1] = y - sy; P[j * 3 + 2] = z - sz;
      P[j * 3 + 3] = x + sx; P[j * 3 + 4] = y + sy; P[j * 3 + 5] = z + sz;
      S[j * 3] = u; S[j * 3 + 1] = -1; S[j * 3 + 2] = seed;
      S[j * 3 + 3] = u; S[j * 3 + 4] = 1; S[j * 3 + 5] = seed;
    }
    return true;
  }

  end() {
    const verts = this.count * (this.segments + 1) * 2;
    this.mesh.geometry.setDrawRange(0, this.count * this.segments * 6);
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    for (const a of [this.pos, this.s]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, verts * 3);
      a.needsUpdate = true;
    }
  }

  dispose() { this.mesh.geometry.dispose(); }
}

function quadGeometry() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  return g;
}

/** A ring buffer of GPU-animated particles. */
export class ParticlePool {
  constructor(name, capacity, material, renderOrder) {
    this.capacity = capacity;
    this.next = 0;
    this.used = 0;
    this.dirtyFrom = -1;
    this.dirtyTo = -1;
    this.wrapped = false;
    const g = quadGeometry();
    this.attrs = ['aA', 'aB', 'aC'].map(key => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(key, a);
      return a;
    });
    // Born dead: far in the past.
    for (let i = 0; i < capacity; i++) { this.attrs[0].array[i * 4 + 3] = -1e6; this.attrs[1].array[i * 4 + 3] = 1; }
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
    this.lastBirth = -Infinity;
    this.longest = 0;
  }

  spawn(x, y, z, t0, vx, vy, vz, life, s0, s1, seed, param = 0) {
    const i = this.next;
    const [A, B, C] = this.attrs;
    let k = i * 4;
    A.array[k] = x; A.array[k + 1] = y; A.array[k + 2] = z; A.array[k + 3] = t0;
    B.array[k] = vx; B.array[k + 1] = vy; B.array[k + 2] = vz; B.array[k + 3] = life;
    C.array[k] = s0; C.array[k + 1] = s1; C.array[k + 2] = seed; C.array[k + 3] = param;
    if (this.dirtyFrom < 0) this.dirtyFrom = this.dirtyTo = i;
    else if (i < this.dirtyFrom) this.wrapped = true;
    this.dirtyTo = i;
    this.next = (i + 1) % this.capacity;
    this.used = Math.min(this.capacity, this.used + 1);
    this.lastBirth = Math.max(this.lastBirth, t0);
    this.longest = Math.max(this.longest, life);
  }

  flush(time) {
    const g = this.mesh.geometry;
    g.instanceCount = this.used;
    this.mesh.visible = this.used > 0 && time - this.lastBirth < this.longest + 0.5;
    if (this.dirtyFrom < 0) return;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      if (this.wrapped || this.dirtyTo < this.dirtyFrom) a.addUpdateRange(0, this.capacity * 4);
      else a.addUpdateRange(this.dirtyFrom * 4, (this.dirtyTo - this.dirtyFrom + 1) * 4);
      a.needsUpdate = true;
    }
    this.dirtyFrom = this.dirtyTo = -1;
    this.wrapped = false;
  }

  dispose() { this.mesh.geometry.dispose(); }
}

/** Quads rewritten every frame (or when marked dirty). */
export class QuadBatch {
  constructor(name, capacity, material, renderOrder) {
    this.capacity = capacity;
    this.count = 0;
    const g = quadGeometry();
    this.attrs = [['aA', 4], ['aB', 4], ['aC', 4], ['aD', 2]].map(([key, n]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(key, a);
      return a;
    });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
  }

  begin() { this.count = 0; }

  /** kind 0 sprite, 1 flat on the ground, 2 upright on a wall facing (nx, nz). */
  add(x, y, z, size, r, g, b, a, kind = 0, nx = 0, nz = 0, seed = 0, aspect = 1, lift = 0) {
    if (this.count >= this.capacity) return false;
    const i = this.count++;
    const A = this.attrs[0].array, B = this.attrs[1].array, C = this.attrs[2].array, D = this.attrs[3].array, j = i * 4;
    A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = size;
    B[j] = r; B[j + 1] = g; B[j + 2] = b; B[j + 3] = a;
    C[j] = kind; C[j + 1] = nx; C[j + 2] = nz; C[j + 3] = seed;
    D[i * 2] = aspect; D[i * 2 + 1] = lift;
    return true;
  }

  end() {
    const g = this.mesh.geometry;
    g.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * a.itemSize);
      a.needsUpdate = true;
    }
  }

  dispose() { this.mesh.geometry.dispose(); }
}

const BUDGET = {
  low: { flame: 420, smoke: 300, plume: 220, ember: 300, water: 320, glow: 48, soot: 160, decal: 900, shimmer: 12, room: 48, stream: 4 },
  medium: { flame: 760, smoke: 440, plume: 380, ember: 520, water: 520, glow: 64, soot: 260, decal: 1500, shimmer: 20, room: 96, stream: 8 },
  high: { flame: 1100, smoke: 600, plume: 600, ember: 800, water: 720, glow: 80, soot: 360, decal: 2200, shimmer: 28, room: 140, stream: 12 },
};

/**
 * The two firelights, dark. FireFx keeps them in the scene from the start and lights them in setFires; city.js adds
 * a dark pair while it compiles programs before Roam (and FireFx) exist, so those programs have the same light count.
 */
export function makeFirelights() {
  return [0, 1].map(() => {
    const l = new THREE.PointLight(0xff7a2a, 0, 40, 1.6);
    l.castShadow = false;
    return l;
  });
}

export class FireFx {
  constructor(scene, tier = 'medium') {
    const budget = BUDGET[tier] ?? BUDGET.medium;
    this.budget = budget;
    this.group = new THREE.Group();
    this.group.name = 'fire';
    const fog = { uFogColor: { value: new THREE.Color(0x9aa7b4) }, uFogDensity: { value: 0.0012 } };
    this.uniforms = {
      uTime: { value: 0 }, uWind: { value: new THREE.Vector3() }, uNight: { value: 0 }, uDay: { value: 1 },
      uPixel: { value: 800 }, uGravity: { value: -9.8 }, uSun: { value: new THREE.Vector3(.3, .8, .4).normalize() },
      uFires: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, ...fog,
      // Smoke drift (the wind, never quite calm) and the sky light on the smoke, set each frame.
      uDrift: { value: new THREE.Vector3(1.1, 0, -0.8) }, uSunView: { value: new THREE.Vector3(0, .6, .8) },
      uSunLight: { value: new THREE.Vector3(1, .97, .92) }, uSunTop: { value: new THREE.Vector3() },
      uAmbient: { value: new THREE.Vector3(.42, .45, .5) },
    };
    const u = this.uniforms;
    const premultiplied = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    const mat = (vertexShader, fragmentShader, extra = {}, defines = {}) => new THREE.ShaderMaterial({
      uniforms: u, vertexShader, fragmentShader, defines, transparent: true, depthWrite: false, ...extra,
    });
    this.flames = new ParticlePool('fire flames', budget.flame, mat(FLAME_VERT, FLAME_FRAG, premultiplied), 12);
    const smokeMat = mat(SMOKE_VERT, SMOKE_FRAG);
    this.smoke = new ParticlePool('fire smoke', budget.smoke, smokeMat, 11);
    // The tall columns get their own pool, so local smoke never recycles the top of a column seen across town.
    this.plume = new ParticlePool('fire plume', budget.plume, smokeMat, 11);
    const embers = mat(STREAK_VERT, EMBER_FRAG, { blending: THREE.AdditiveBlending }, { EMBER: 1 });
    embers.uniforms = { ...u, uGravity: { value: -0.6 } };
    this.embers = new ParticlePool('fire embers', budget.ember, embers, 13);
    this.water = new ParticlePool('fire water', budget.water, mat(STREAK_VERT, WATER_FRAG), 10);
    // Quads lie on the ground or a wall either way round: draw both sides.
    const two = THREE.DoubleSide;
    this.glows = new QuadBatch('fire glow', budget.glow, mat(QUAD_VERT, GLOW_FRAG, { blending: THREE.AdditiveBlending, side: two }), 9);
    const decal = (name, n, order) => new QuadBatch(name, n, mat(QUAD_VERT, DECAL_FRAG, {
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: two }), order);
    this.soot = decal('fire soot', budget.soot, 3);
    this.decals = decal('fire scorch', budget.decal, 2);
    this.shimmer = new QuadBatch('fire shimmer', budget.shimmer, mat(QUAD_VERT, SHIMMER_FRAG, { side: two }), 14);
    // Burning rooms behind the windows (opaque, just off the wall) and the hose streams.
    this.rooms = new QuadBatch('fire rooms', budget.room, new THREE.ShaderMaterial({ uniforms: u, vertexShader: ROOM_VERT, fragmentShader: ROOM_FRAG,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 1);
    this.streams = new StreamBatch('fire hose streams', budget.stream, mat(STREAM_VERT, STREAM_FRAG, { side: two }), 10);
    this.pools = [this.flames, this.smoke, this.plume, this.embers, this.water];
    // Load balancing: when a big fire asks for more particles than a pool holds, spawn a share of them, larger.
    this.load = { flame: 0, smoke: 0, plume: 0, ember: 0 };
    this.keep = { flame: 1, smoke: 1, plume: 1, ember: 1 };
    this.life = { flame: 0.85, smoke: 12, plume: 40, ember: 4.5 };
    this.batches = [this.glows, this.soot, this.decals, this.shimmer, this.rooms, this.streams];
    for (const p of [...this.pools, ...this.batches]) this.group.add(p.mesh);
    // Firelight for lit materials (people, cars, ruins). Present from the start so no shader recompiles later.
    // City.js put a dark pair in the scene when it made the first programs: the same two go on here, so that the number of
    // lights, part of every program's key, never changes in between.
    this.lights = scene.userData?.firelights ?? makeFirelights();
    if (scene.userData) scene.userData.firelights = undefined;
    this.group.add(...this.lights);
    this.decalsDirty = true;
    scene.add(this.group);
  }

  /** Per-frame shared state: clock, wind, night, fog from the scene, pixel scale. */
  frame(time, { wind = [0, 0], night = 0, scene = null, camera = null, height = 800, sky = null } = {}) {
    const u = this.uniforms;
    u.uTime.value = time;
    u.uWind.value.set(wind[0], 0, wind[1]);
    u.uNight.value = night;
    u.uDay.value = 1 - night;
    // Smoke drifts with the wind; air is never quite still, so a calm day still leans the column a little.
    const w = Math.hypot(wind[0], wind[1]);
    if (w >= 1.2) u.uDrift.value.set(wind[0], 0, wind[1]);
    else if (w > 1e-3) u.uDrift.value.set(wind[0] / w * 1.2, 0, wind[1] / w * 1.2);
    else u.uDrift.value.set(0.96, 0, -0.72);
    // Sunlight on the smoke from the shared sky (gfx-sky.js): its direction, its colour relative to noon (red and
    // weak at sunset) and a warm glow kept on the high part of the plume while the sun is on the horizon.
    const sun = sky?.uGfxSun?.value, light = sky?.uGfxSunLight?.value;
    if (sun) u.uSun.value.copy(sun).normalize();
    if (light) u.uSunLight.value.copy(light);
    const sy = u.uSun.value.y;
    const low = THREE.MathUtils.smoothstep(sy, -0.1, 0) * (1 - THREE.MathUtils.smoothstep(sy, 0.02, 0.2));
    u.uSunTop.value.set(1, 0.45, 0.2).multiplyScalar(0.75 * low);
    const L = u.uSunLight.value, lum = 0.3 * L.x + 0.59 * L.y + 0.11 * L.z;
    u.uAmbient.value.set(0.42, 0.45, 0.5).multiplyScalar(0.35 + 0.65 * Math.min(1, lum * 1.4 + low * 0.3));
    if (camera) u.uSunView.value.copy(u.uSun.value).transformDirection(camera.matrixWorldInverse);
    this.embers.mesh.material.uniforms.uTime.value = time;
    this.embers.mesh.material.uniforms.uWind.value.set(wind[0], 0, wind[1]);
    if (scene?.fog?.isFogExp2) {
      u.uFogColor.value.copy(scene.fog.color);
      u.uFogDensity.value = scene.fog.density;
    }
    if (camera?.isPerspectiveCamera) u.uPixel.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }

  /** Up to four fires that light the smoke column from below; the two strongest also light the scene. */
  setFires(list, time) {
    const v = this.uniforms.uFires.value;
    for (let i = 0; i < 4; i++) {
      const f = list[i];
      if (f) v[i].set(f.x, f.y, f.z, f.power); else v[i].set(0, 0, 0, 0);
    }
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i], f = list[i];
      // Dark, not hidden: three.js counts only visible lights, and the count is part of every program's key, so
      // hiding them made the first fire recompile every program in view (about 100).
      if (!f || !(f.power > 0.2)) { l.intensity = 0; continue; }
      const flick = 0.78 + 0.12 * Math.sin(time * 13.1 + i * 2.3) + 0.1 * Math.sin(time * 27.7 + i * 5.1) * Math.sin(time * 3.3);
      l.position.set(f.x, f.y + 2.5, f.z);
      l.distance = 18 + f.power * 1.4;
      l.intensity = Math.min(140, 6 + f.power * 4.2) * flick * (f.light ?? 1);
    }
  }

  /** One flame tongue: size0/size1 are half-sizes (m), life in seconds, param < 0 for a sootier flame. */
  spawnFlame(x, y, z, s0, s1, time, life = 0.8, vx = 0, vy = 1.6, vz = 0, param = 1) {
    const r = Math.random;
    this.load.flame++;
    const keep = this.keep.flame;
    if (keep < 1 && r() > keep) return;
    const grow = keep < 1 ? Math.min(1.6, 1 / Math.sqrt(keep)) : 1;
    this.flames.spawn(x, y, z, time - r() * 0.016, vx + (r() - .5) * .5, vy * (0.7 + r() * 0.6), vz + (r() - .5) * .5,
      life * (0.75 + r() * 0.5), s0 * grow * (0.8 + r() * 0.4), s1 * grow * (0.8 + r() * 0.4), r(), param);
  }

  /** A smoke puff. soot 0..1 (black when 1); steam = -1. `plume` puts it in the column pool. */
  spawnSmoke(x, y, z, s0, s1, time, life, vx, vy, vz, soot, plume = false) {
    const r = Math.random;
    const kind = plume ? 'plume' : 'smoke';
    this.load[kind]++;
    const keep = this.keep[kind];
    if (keep < 1 && r() > keep) return;
    const grow = keep < 1 ? Math.min(1.5, 1 / Math.sqrt(keep)) : 1;
    this[kind].spawn(x, y, z, time - r() * 0.016, vx + (r() - .5) * .8, vy * (0.8 + r() * 0.4), vz + (r() - .5) * .8,
      life * (0.8 + r() * 0.4), s0 * grow * (0.8 + r() * 0.4), s1 * grow * (0.8 + r() * 0.4), r(), soot);
  }

  spawnEmber(x, y, z, time, up = 5, spread = 2.2, life = 4) {
    const r = Math.random;
    this.load.ember++;
    if (this.keep.ember < 1 && r() > this.keep.ember) return;
    this.embers.spawn(x, y, z, time - r() * 0.016, (r() - .5) * spread, up * (0.5 + r()), (r() - .5) * spread,
      life * (0.5 + r() * 0.8), 0.05 + r() * 0.05, 0.02, r(), 0);
  }

  flush(time) {
    for (const p of this.pools) p.flush(time);
  }

  /** After a frame's emission: share of spawns to keep next frame so each pool's live count stays inside it. */
  balance(dt) {
    if (!(dt > 0)) return;
    const pools = { flame: this.flames, smoke: this.smoke, plume: this.plume, ember: this.embers };
    for (const k in this.load) {
      const live = this.load[k] / dt * this.life[k];
      const want = live > 0 ? Math.min(1, pools[k].capacity * 0.85 / live) : 1;
      this.keep[k] += (Math.max(0.08, want) - this.keep[k]) * Math.min(1, dt * 2);
      this.load[k] = 0;
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const p of this.pools) p.dispose();
    for (const b of this.batches) b.dispose();
    const seen = new Set();
    for (const m of [...this.pools, ...this.batches].map(p => p.mesh.material)) if (!seen.has(m)) { seen.add(m); m.dispose(); }
  }
}
