// Shaders for species trees. One shader draws trunks, branches and leaf cards at
// both near and mid detail; a second draws the far side/top impostors.
// Instance attributes (per tree):
//   instanceColor  summer leaf colour
//   aTreeSeason    autumn colour (rgb) and timing (0 early .. 1 late)
//   aBark          bark colour (rgb) and bark style (BARK_STYLES index)
//   aTree          ground height, tree height, sway phase, flags (1 conifer, 2 redbud, 4 crabapple, 6 pear, 8 keeps
//                  brown leaves) plus 16 x fire damage level (0..15, see setTreeBurn)
import * as THREE from 'three';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { ATMOSPHERE_GLSL, GROUND_AMBIENT, GROUND_SUN, NOISE_GLSL } from './terrain.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { VEG_SEASON_GLSL } from './veg-uniforms.js';

// A collapsed axis or cancelling directions must not feed normalize(0) into the light.
const TREE_UNIT = /* glsl */ `
vec3 treeUnit(vec3 v, vec3 fallback) {
  float squared = dot(v, v);
  return squared > 0. ? v * inversesqrt(squared) : fallback;
}
`;

const COMMON_VERTEX = /* glsl */ `
${TREE_UNIT}
attribute vec4 aTreeSeason, aBark, aTree;
uniform vec4 uLodBand;
varying vec3 vWorld, vBark, vAutumn;
varying vec4 vSeason;
varying vec2 vLod;
varying float vFlags, vStyle, vBurn;
${VEG_SEASON_GLSL}
float flagBit(float flags, float bit) { return mod(floor(flags / bit), 2.); }
bool treeCommon(vec3 origin) {
  float d = distance(cameraPosition.xz, origin.xz);
  float fadeIn = uLodBand.y > uLodBand.x ? smoothstep(uLodBand.x, uLodBand.y, d) : 1.;
  float fadeOut = uLodBand.w > uLodBand.z ? smoothstep(uLodBand.z, uLodBand.w, d) : 0.;
  // Neighbouring levels stay resident while the camera travels the refill
  // margin. Outside the actual fade the entire instance has zero coverage.
  if (fadeIn <= fadeOut) return false;
  vLod = vec2(fadeIn, fadeOut);
  vFlags = mod(aTree.w, 16.);
  vBurn = floor(aTree.w / 16.) / 15.;
  vBark = aBark.rgb;
  vStyle = aBark.w;
  vAutumn = aTreeSeason.rgb;
  vSeason = vegSeasonAt(aTreeSeason.w);
  if (flagBit(vFlags, 1.) > .5) vSeason = vec4(1., 0., 0., vSeason.w * .4);
  // Fire strips the leaves (and blossom) in proportion to the damage.
  vSeason.xz *= 1. - vBurn;
  return true;
}
// Whole-tree sway grows with the square of height; it leans downwind with the
// square of wind speed and oscillates slower for taller trees.
vec2 treeSway(vec3 world, float gust) {
  float hgt = max(aTree.y, 1.5);
  float above = clamp((world.y - aTree.x) / hgt, 0., 1.2);
  vec2 dir = uVegWind.xy;
  float speed = uVegWind.z;
  float t = uVegTime + aTree.z * 37.;
  float f = 2.9 / sqrt(hgt);
  float lean = speed * speed * .00045 * (.55 + .9 * gust);
  float osc = speed * (.0016 + .0014 * gust) * sin(t * f) + speed * .0008 * sin(t * f * 2.31 + 1.7);
  vec2 move = dir * (lean + osc) + vec2(-dir.y, dir.x) * speed * .0007 * sin(t * f * .77 + 2.);
  return move * hgt * above * above;
}
`;

const TREE_VERTEX = /* glsl */ `
attribute float aShade, aFoliage, aSeed;
attribute vec4 aWind;
varying vec3 vCol, vN, vLocal;
varying vec2 vLeafUv;
varying float vKind, vShade, vSeed;
${COMMON_VERTEX}
void main() {
  vec3 origin = (modelMatrix * instanceMatrix[3]).xyz;
  if (!treeCommon(origin)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  float gust = vegGust(origin.xz);
  wp.xz += treeSway(wp.xyz, gust);
  // Trunks are a separate draw and only need whole-tree sway.
  if (aFoliage > -1.5) {
    float speed = uVegWind.z;
    float flex = aWind.y * aWind.y;
    // Every limb has its own beat, which slows and quickens.
    float bt = (uVegTime + aTree.z * 23.) * (1.7 + aWind.z * 1.4) + aWind.z * 6.283 + 1.2 * sin(uVegTime * .37 + aWind.z * 19. + aTree.z * 7.);
    float reach = min(max(aTree.y, 2.), 22.);
    float amp = speed * (.008 + .016 * gust) * flex * reach * .06;
    wp.xz += uVegWind.xy * amp * (.55 + .45 * sin(bt)) + vec2(-uVegWind.y, uVegWind.x) * amp * .35 * sin(bt * .83 + 2.);
    wp.y += amp * .45 * sin(bt * 1.27 + 1.);
    if (aWind.w > 0.) {
      // Ripples cross the crown downwind: some sprays shiver while others hang still.
      float ripple = .5 + .5 * sin(uVegTime * 1.37 - dot(wp.xz, uVegWind.xy) * .6 + wp.y * .37 + aTree.z * 6.283);
      float flutter = aWind.w * (.004 + .005 * speed) * (.35 + .55 * gust + .9 * ripple * ripple) * sin(uVegTime * (4.3 + 3.4 * aSeed) + aSeed * 40. + dot(wp.xz, vec2(1.7, 1.3)));
      wp.xz += uVegWind.xy * flutter;
      wp.y += flutter * 1.4;
    }
  }
  mat3 axes = mat3(instanceMatrix);
  vec3 scale2 = vec3(dot(axes[0], axes[0]), dot(axes[1], axes[1]), dot(axes[2], axes[2]));
  vN = treeUnit(mat3(modelMatrix) * axes * (normal / max(scale2, vec3(1.e-12))), vec3(0., 1., 0.));
  vCol = instanceColor;
  vShade = aShade;
  vKind = aFoliage;
  vSeed = aFoliage > .5 ? aSeed : aTree.z;
  vLeafUv = uv;
  // Sprays are drawn once and grow with the crown. On a broad one more and more of them show the clump cell
  // (two rows down the atlas), the same leaves at six tenths of the size, so a big tree has more leaves, not bigger ones.
  if (aFoliage > .5 && aFoliage < 1.5 && uv.y < .5 && aSeed < smoothstep(3.6, 6.6, length(axes[0]))) vLeafUv.y += .5;
  // Turn the crown gradient with the instance before testing the world sun.
  vLocal = mat3(modelMatrix) * axes * (position + vec3(0., .25, 0.));
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SHARED_FRAGMENT = /* glsl */ `
${TREE_UNIT}
uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor, uLowSun;
uniform float uFogDensity, uSnow, uTwilight, uCloud, uNight, uVegTime;
uniform vec4 uVegWind;
${NOISE_GLSL}
${CANOPY_SHADOW_GLSL}
${ATMOSPHERE_GLSL}
#ifdef STREET_LIGHTING
${HEADLIGHT_GLSL}
${STREET_LIGHT_GLSL}
#endif
float pixelNoise(vec2 pixel) {
  vec3 p = fract(pixel.xyx * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float flagBit(float flags, float bit) { return mod(floor(flags / bit), 2.); }
vec3 sunDirection() {
  float amber = uTwilight * (1. - .88 * uCloud);
  return treeUnit(mix(uSunDir, uLowSun, .87 * amber), uLowSun);
}
// Seasonal colour of one leaf. id 0..1 is fixed per leaf in the atlas.
vec3 seasonalLeaf(vec3 summer, vec3 autumn, vec4 season, float id, float flags) {
  vec3 leaf = summer * (.84 + .34 * fract(id * 13.7));
  leaf *= mix(vec3(1.), vec3(1.1, 1.03, .78), smoothstep(.72, 1., fract(id * 5.31)));
  leaf = mix(leaf, leaf * vec3(1.22, 1.3, .82) + vec3(.02, .035, 0.), season.w * .75);
  float turn = smoothstep(id * .75, id * .75 + .25, season.y * 1.15);
  vec3 fall = autumn * (.75 + .5 * fract(id * 7.13));
  fall = mix(fall, vec3(.30, .19, .085), smoothstep(.7, 1., season.y) * step(.62, fract(id * 3.71)) * .7);
  return mix(leaf, fall, turn);
}
uniform sampler2D tBark;
vec3 barkPattern(vec3 bark, float style, vec2 uv, vec3 world, float trunk, float dist, float seed, float sideLight) {
  float fine = 1. - smoothstep(14., 60., dist);
  if (fine <= 0.001) {
    float root = trunk * (1. - smoothstep(.02, .16, uv.y));
    return bark * (1. - .22 * root);
  }
  // Across the trunk the texture wraps once. Keep the grain scale in metres
  // up the stem and vary the wrapping origin between neighbours.
  float height = mix(world.y * .11 + uv.y * .46, world.y * .34, trunk);
  vec4 grain = texture2D(tBark, vec2(uv.x + seed, height + seed * 17.));
  float n1 = grain.b, n2 = grain.g;
  // Limb rings wind the other way around from the main trunk.
  float ridge = grain.r + (grain.a - .5) * sideLight * mix(.55, -.55, trunk);
  float pattern = 1.;
  vec3 colour = bark;
  if (style < .5) {
    // Smooth young bark with lenticels.
    pattern = .94 + .08 * n2 - .1 * smoothstep(.8, .9, vnoise(vec2(uv.x * 110., world.y * 34.)));
  } else if (style < 1.5) {
    // Long shaggy plates that lift at the ends (silver maple, locust, crabapple).
    pattern = .50 + .36 * ridge + .46 * smoothstep(.26, .69, n2);
  } else if (style < 2.5) {
    // Broken deep furrows in mature ash, walnut, bur oak and elm.
    pattern = .35 + .64 * ridge + .35 * n2;
    colour = mix(bark, bark * vec3(1.18, 1.23, 1.06), smoothstep(.60, .80, grain.b));
  } else if (style < 3.5) {
    // Hackberry: grey with corky warts and ridges.
    float w = vnoise(vec2(uv.x * 34., world.y * 7.));
    pattern = .96 + .3 * smoothstep(.62, .8, w) - .38 * smoothstep(.8, .95, w) + .08 * (n2 - .5);
  } else if (style < 4.5) {
    // Sycamore: white limbs flaking to olive and tan, brown plates low on the trunk.
    float patches = vnoise(vec2(uv.x * 6.5, world.y * 1.1) + n1 * 1.3);
    float low = trunk * (1. - smoothstep(.05, .5, uv.y));
    colour = mix(bark, vec3(.46, .47, .36), smoothstep(.48, .7, patches) * .75);
    colour = mix(colour, vec3(.58, .5, .4), smoothstep(.3, .45, patches) * (1. - smoothstep(.45, .6, patches)) * .5);
    colour = mix(colour, vec3(.3, .25, .2), smoothstep(.4, .75, patches + low * .6) * (.15 + .75 * low));
    pattern = .94 + .1 * n2;
  } else if (style < 5.5) {
    // Red cedar: fibrous strips peeling in long ribbons.
    pattern = .7 + .45 * vnoise(vec2(uv.x * 46., world.y * .35)) + .08 * n2;
  } else if (style < 6.5) {
    // Conifer scales.
    pattern = mix(.66, 1.16, smoothstep(.3, .62, vnoise(vec2(uv.x * 20., world.y * 3.2)))) * (.92 + .16 * n2);
  } else {
    // Long vertical ridges over dark furrows (pin oak, cottonwood).
    pattern = .32 + .84 * ridge + .19 * n2;
  }
  pattern = mix(1., pattern, fine);
  // A damp, mossy collar at the root.
  float root = trunk * (1. - smoothstep(.02, .16, uv.y));
  colour = mix(colour, colour * vec3(.62, .78, .45), root * smoothstep(.4, .8, n1) * .8);
  return colour * pattern * (1. - .25 * root);
}
vec3 finishColour(vec3 col, vec3 pigment, vec3 normal, float dist, bool leafCard) {
  #ifdef STREET_LIGHTING
  if (dist < 175.0 && (uHeadlightCount > 0 || uStreetNight > 0.001)) {
    vec3 exposed = gl_FrontFacing ? normal : -normal;
    if (leafCard) exposed = normalize(vec3(exposed.x, abs(exposed.y) + 0.30, exposed.z));
    vec3 lamps = streetLightAt(vWorld, exposed) + headlightAt(vWorld, exposed);
    col += pigment * lamps * (leafCard ? 0.78 : 0.64) * (1.0 - smoothstep(120.0, 175.0, dist));
  }
  #endif
  return mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
}
`;

// Round two starting values (311671b3), for comparison only. Both crown representations
// share the sun response, filtered skylight and sunlight transmitted through other leaves.
const LEAF_LIGHT = /* glsl */ `
const float LEAF_SUN = 6.4, LEAF_SHOULDER = 2.2, BLOOM_SUN = 3.6;
const vec3 LEAF_SKYLIT = vec3(.03, .012, .055);
const vec3 LEAF_GLOW = vec3(.55, .66, .14), LEAF_FILTER = vec3(.92, 1.06, .55);`;

const TREE_FRAGMENT = /* glsl */ `
uniform sampler2D tLeafAtlas;
// Skylight on a leaf deep inside the crown and what an open one gains.
const vec2 LEAF_SKY = vec2(.28, 1.16);
// Some leaves stay in shade even on an open spray, including at middle distance.
const float LEAF_REACH = .92, LEAF_SOFT = .4, LEAF_VARY = .5;
${LEAF_LIGHT}
varying vec3 vCol, vN, vLocal, vWorld, vBark, vAutumn;
varying vec4 vSeason;
varying vec2 vLeafUv, vLod;
varying float vKind, vShade, vSeed, vFlags, vStyle, vBurn;
${SHARED_FRAGMENT}
void main() {
  float dist = distance(cameraPosition, vWorld);
  if (vLod.x < 1. || vLod.y > 0.) {
    float dither = pixelNoise(gl_FragCoord.xy);
    if (dither >= vLod.x || dither < vLod.y) discard;
  }
  // The chase camera may pass through a crown. Keep roadside trunks solid at sidewalk distance.
  bool trunk = vKind < -1.5;
  if (dist < (trunk ? 1.75 : 2.3)) {
    float near = pixelNoise(gl_FragCoord.yx + 19.7);
    if (near > (trunk ? (dist - .71) / 1.04 : (dist - 1.1) / 1.2)) discard;
  }

  vec3 normal = treeUnit(vN, vec3(0., 1., 0.));
  vec3 L = sunDirection();
  vec3 V = normalize(cameraPosition - vWorld);
  bool leafCard = vKind > .5;
  bool leafPigment = false;
  vec3 pigment;
  float translucent = 0.;
  float ao = vShade;
  float leafId = .5, waxy = 0., sunGain = LEAF_SUN, shoulder = LEAF_SHOULDER;
  vec3 leafN = normal;
  // The crown hull (kind 3): the shaded foliage deep inside the crown.
  bool hull = vKind > 2.5;
  float gap = 0.;
  vec3 massNormal = normal;
  // 1 within a few metres, where single leaves show, 0 where a spray is a few pixels.
  float close = 1. - smoothstep(8., 42., dist);
  vec3 faceN = leafCard ? treeUnit(cross(dFdx(vWorld), dFdy(vWorld)), normal) : normal;
  if (hull) normal = normalize(mix(treeUnit(vLocal * vec3(1., 1.25, 1.), normal), normal, .3));
  if (leafCard) {
    vec2 leafUv = vLeafUv;
    vec4 leaf;
    if (hull) {
      // The dark foliage inside the crown takes its leaves from the crown's own space, in the
      // plane of each face. A mirrored wave tiles the clump cell's dense middle.
      vec2 cell = floor(vLeafUv * 4.) * .25;
      vec3 across = normalize(abs(faceN.y) < .9 ? cross(faceN, vec3(0., 1., 0.)) : cross(faceN, vec3(1., 0., 0.)));
      vec2 q = vec2(dot(vLocal, across), dot(vLocal, cross(faceN, across))) * 1.25 + vSeed * 7.;
      // Bent out of its grid: the clump's holes would otherwise line up as rows of dots at 40 to 80 m.
      q += .5 * sin(q.yx * .73 + vSeed * 9.) + .15 * sin(q.yx * 1.9 + 2.);
      leaf = texture2D(tLeafAtlas, cell + .25 * (.28 + .44 * (1. - abs(mod(q, 2.) - 1.))), -.35);
      leafUv = q;
    } else {
      // The leaves of one spray stir against each other in the wind.
      leafUv += (.0002 + .0014 * min(1., uVegWind.z * .16)) * close
        * vec2(sin(uVegTime * (1.7 + 1.3 * vSeed) + leafUv.y * 97. + vSeed * 41.), sin(uVegTime * (2.3 + 1.1 * vSeed) + leafUv.x * 83. + vSeed * 23.));
      leaf = texture2D(tLeafAtlas, leafUv, -.6);
    }
    float id = leaf.g;
    bool twig = leaf.a > .5;
    if (hull) {
      // From under the tree the crown is open: this layer goes leaf by leaf as the viewer
      // comes near, and always frays toward its faces' edges and its own rim.
      vec2 bc = (vLeafUv - floor(vLeafUv * 4.) * .25) / .25 - .28;
      float edge = clamp(3. * min(min(bc.x, bc.y), .44 - bc.x - bc.y) / .44, 0., 1.);
      gap = (1. - smoothstep(.3, .6, leaf.r)) * (1. - .7 * smoothstep(30., 75., dist));
      // Whole leaves drop out, by their own id, in drifts that wander over the face.
      id = fract(leaf.g + .5 * sin(leafUv.x * 1.7 + 1.3 * sin(leafUv.y * 1.1)) + .5 * sin(leafUv.y * 2.3 + vSeed * 19.));
      twig = false;
      bool band = flagBit(vFlags, 1.) > .5;
      float solid = band ? .9 : .85 * smoothstep(18., 70., dist);
      float cut = max(1. - solid, smoothstep(.35, .95, 1. - abs(dot(massNormal, V))) * (band ? .6 : 1.));
      if (!band) cut = max(cut, .8 * (1. - smoothstep(0., .5, edge)));
      if (id < cut * 1.05 || leaf.r < cut * .9) discard;
    } else if (leaf.r < (twig ? mix(.22, .45, vSeason.x) : mix(.5, .45, smoothstep(20., 90., dist))) + 1.3 * (1. - smoothstep(.05, .24, abs(dot(faceN, V))))) discard;  // sky between the leaves; no edge-on streaks
    float alive = vSeason.x;
    float kept = flagBit(vFlags, 8.) > .5 ? (1. - alive) * .4 * (1. - vBurn) : 0.;
    bool flowering = flagBit(vFlags, 2.) + flagBit(vFlags, 4.) > .5;
    bool green = id < alive * 1.03;
    bool brown = !green && id > 1. - kept;
    bool bloom = flowering && !green && id < vSeason.z * .92;
    if (!twig && !green && !brown && !bloom) discard;
    // B holds each leaf's light and relief, about .65 on average.
    float relief = hull ? .9 : clamp(-.1 + 1.78 * leaf.b, .22, 1.9);
    if (twig) {
      // Bare twigs read as a fine grey-brown haze, not black specks.
      pigment = vBark * mix(1.05, .6, alive);
    } else if (bloom) {
      // Redbud magenta, crabapple pink, and white for the pears (both flags).
      vec3 flower = flagBit(vFlags, 2.) < .5 ? vec3(.92, .74, .8) : flagBit(vFlags, 4.) > .5 ? vec3(.9, .9, .84) : vec3(.62, .12, .38);
      pigment = flower * (.85 + .3 * fract(id * 9.1)) * relief;
      translucent = .5;
      sunGain = BLOOM_SUN;
      shoulder = 0.;
    } else if (brown) {
      pigment = vec3(.34, .21, .1) * (.8 + .4 * fract(id * 5.3)) * relief;
      translucent = .25;
    } else {
      pigment = seasonalLeaf(vCol, vAutumn, vSeason, id, vFlags) * relief;
      translucent = flagBit(vFlags, 1.) > .5 ? .25 : 1.;
    }
    // A spray can still show wood or flowers when its leaves are gone.
    leafPigment = !twig && !bloom && (green || brown);
    if (leafPigment) waxy = (hull ? .5 : 1.) * (1. - vBurn);
    // Sun flecks move through the crown with the wind.
    float shimmer = .94 + .12 * sin(uVegTime * (5. + 3. * vSeed) + vSeed * 31. + id * 17.) * min(1., uVegWind.z * .3);
    pigment *= shimmer;
    if (vBurn > 0.) {
      pigment = twig ? mix(pigment, vec3(.035, .03, .027), smoothstep(.1, .8, vBurn))
                     : mix(pigment, vec3(.16, .09, .035) * relief, smoothstep(0., .45, vBurn) * .85);
      translucent *= 1. - vBurn;
    }
    if (hull) {
      pigment *= vec3(.88, .97, .7) * mix(.5, 1.15, leaf.b) * mix(1., .55, gap);
      ao = .06 + .24 * ao;
      translucent *= .3;
    } else {
      // A bare or budding crown lets the light in.
      ao = mix(1., ao, .2 + .8 * alive);
      leafId = id;
      // Every leaf is tipped its own way. Close up that is what the light finds; from afar
      // it is the roundness of the crown.
      // (Smooth in id: where two leaves blend in a pixel a scrambled id would sparkle.)
      vec3 tip = .5 * sin(id * vec3(7.1, 9.7, 8.3) + vSeed * vec3(31., 47., 23.));
      leafN = treeUnit(faceN * .75 + tip * 1.5, faceN);
    }
    if (uSnow > 0.) pigment = mix(pigment, vec3(.66, .71, .76), uSnow * smoothstep(.2, .9, normal.y) * .55);
  } else {
    // Skylight under a crown is green-filtered, not blue: keep shaded bark brown-grey.
    float sideLight = dot(vec2(-normal.z, normal.x), L.xz);
    pigment = barkPattern(vBark, vStyle, vLeafUv, vWorld, trunk ? 1. : 0., dist, vSeed, sideLight) * (trunk ? vec3(1., .98, .9) : vec3(.96, .95, .86));
    pigment = mix(pigment, vec3(.035, .03, .027), smoothstep(.15, .85, vBurn));
    if (uSnow > 0.) pigment = mix(pigment, vec3(.8, .84, .9), uSnow * smoothstep(.15, .7, normal.y) * (trunk ? .4 : .85));
  }
  float ndl = dot(normal, L);
  float wrap = clamp(ndl * .55 + .45, 0., 1.);
  float shade = mix(.5, 1., canopyLight(vWorld));
  // The crown shades its own far side: darken where the crown-space position faces away from the sun.
  float crownSide = leafCard ? smoothstep(-.9, .7, dot(treeUnit(vLocal, normal), L)) : 1.;
  // Sky light from above, warm light bounced off the lawn from below.
  float upness = clamp(normal.y * .5 + .5, 0., 1.);
  vec3 bounce = vec3(.21, .2, .12) * (1. - uNight) * (1. - .5 * uCloud);
  vec3 sky = (uAmbient * (.45 + .55 * upness) + bounce * (1. - upness)) * (leafCard ? LEAF_SKY.x + LEAF_SKY.y * ao : .92);
  vec3 direct = uSunColor * wrap * wrap * 1.5 * mix(.28, 1., crownSide) * mix(.45, 1., ao) * shade;
  vec3 gloss = vec3(0.);
  if (leafCard) {
    // The sun reaches some leaves and not their neighbours: as many as see the sky (ao). A
    // leaf lit on the side we see reflects; one lit from behind glows yellow-green.
    float reached = min(LEAF_REACH, ao * mix(.55, 1.3, crownSide));
    float draw = abs(fract(leafId * .9 + vSeed * 5.3) * 2. - 1.), soft = mix(LEAF_SOFT, .22, close);
    float sunlit = hull ? reached * .5 : smoothstep(draw - soft, draw + soft, reached);
    float toSun = dot(leafN, L);
    vec3 leafLight = max(toSun, 0.) * vec3(1.) + max(-toSun, 0.) * translucent * vec3(1.1, 1.2, .5);
    vec3 crownLight = vec3(wrap * wrap) * 1.05;
    vec3 sun = mix(crownLight, leafLight * 1.5 + .12, hull ? 0. : mix(LEAF_VARY, .85, close)) * sunlit * shade;
    float amount = max(sun.r, sun.g);
    vec3 glow = vec3(0.);
    if (leafPigment) {
      sky *= mix(LEAF_FILTER, vec3(1.), ao);
      glow = LEAF_GLOW * ao * (1. - .6 * sunlit) * mix(.6, 1., crownSide) * shade;
    }
    direct = uSunColor * (sun * sunGain / (1. + shoulder * amount) + glow);
    float shine = abs(fract(leafId * 1.7 + vSeed * 3.1) * 2. - 1.);
    gloss = uAmbient * LEAF_SKYLIT * waxy * min(1., 4. * amount) * 3. * shine * shine;
  }
  // Bark under the crown also loses most of its skylight.
  if (trunk) sky *= mix(.55, 1., shade);
  // Toward the sun the thin leaves glow.
  float back = pow(max(dot(-V, L), 0.), 3.) * translucent;
  direct += uSunColor * back * vec3(.95, 1.1, .5) * .9 * shade * ao;
  // Limbs inside the crown sit in its shade, but not near-black: the post-process glare from
  // the sky behind them would turn them purple.
  if (!leafCard && !trunk) { direct *= .55; sky *= 1.05; }
  // Skylight reaching bark through leaves is filtered green-grey, not sky blue.
  if (!leafCard) sky = mix(sky, vec3(dot(sky, vec3(.3333))) * vec3(.96, 1., .9), .7);
  float spec = leafCard ? pow(max(dot(reflect(-L, normal), V), 0.), 14.) * .09 * shade * (hull ? 0. : ao) : 0.;
  vec3 col = pigment * (sky + direct) + gloss + uSunColor * spec;
  col = finishColour(col, pigment, normal, dist, leafCard);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const IMPOSTOR_VERTEX = /* glsl */ `
attribute vec4 aImp;
uniform vec4 uImpostor; // columns, side rows / height, top rows / height
varying vec2 vUv;
varying vec3 vCol, vNormal;
varying float vTop, vView;
${COMMON_VERTEX}
void main() {
  vec3 base = (modelMatrix * instanceMatrix[3]).xyz;
  if (!treeCommon(base)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float rx = length(instanceMatrix[0].xyz), h = length(instanceMatrix[1].xyz), rz = length(instanceMatrix[2].xyz);
  vec3 toCam = cameraPosition - base;
  float horizontal = max(length(toCam.xz), .001);
  float elevation = atan(toCam.y - h * .6, horizontal);
  // Each view is a separate quad. At street height the entire horizontal
  // card has zero coverage, and directly overhead the vertical card does.
  if (position.z < .5 ? elevation >= .95 : elevation <= .4) {
    gl_Position = vec4(2., 2., 2., 1.); return;
  }
  vec3 wp;
  float column = aImp.x;
  vTop = position.z;
  if (position.z < .5) {
    vec2 across = vec2(-toCam.z, toCam.x) / horizontal;
    float halfWidth = (rx + rz) * .5 * 1.08;
    wp = base + vec3(across.x, 0., across.y) * (position.x * 2. - 1.) * halfWidth + vec3(0., position.y * h, 0.);
    vUv = vec2((column + position.x) / uImpostor.x, (1. - position.y) * uImpostor.y);
    vView = 1. - smoothstep(.62, .95, elevation);
    vNormal = normalize(vec3(across.x, 0., across.y) * (position.x * 2. - 1.) * .55 + vec3(0., .25 + .35 * position.y, 0.) + vec3(toCam.x, 0., toCam.z) / horizontal * .7);
  } else {
    // These axes already include the radii, even for a zero-width crown.
    wp = base + instanceMatrix[0].xyz * (position.x * 2. - 1.) * 1.08
      + instanceMatrix[2].xyz * (position.y * 2. - 1.) * 1.08 + vec3(0., h * aImp.y, 0.);
    vUv = vec2((column + position.x) / uImpostor.x, uImpostor.y + position.y * uImpostor.z);
    vView = smoothstep(.4, .75, elevation);
    vNormal = vec3(0., 1., 0.);
  }
  wp.xz += treeSway(wp, vegGust(base.xz)) * .7;
  vCol = instanceColor;
  vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`;

const IMPOSTOR_FRAGMENT = /* glsl */ `
uniform sampler2D tImpostor;
uniform vec4 uImpostor;
varying vec2 vUv, vLod;
varying vec3 vCol, vNormal, vWorld, vBark, vAutumn;
varying vec4 vSeason;
varying float vTop, vView, vFlags, vStyle, vBurn;
${SHARED_FRAGMENT}
${LEAF_LIGHT}
void main() {
  if (vLod.x < 1. || vLod.y > 0. || vView < 1.) {
    float dither = pixelNoise(gl_FragCoord.xy);
    if (dither >= vLod.x || dither < vLod.y || dither >= vView) discard;
  }
  vec4 t = texture2D(tImpostor, vUv);
  if (max(t.a, t.b) < .42) discard;
  float id = fract(sin(dot(floor(vUv * vec2(uImpostor.x * 128., 512.)), vec2(12.9898, 78.233))) * 43758.5453);
  bool leafPixel = t.g > .5;
  float alive = vSeason.x;
  float kept = flagBit(vFlags, 8.) > .5 ? (1. - alive) * .4 * (1. - vBurn) : 0.;
  bool flowering = flagBit(vFlags, 2.) + flagBit(vFlags, 4.) > .5;
  bool green = id < alive * 1.03;
  bool bloom = flowering && !green && id < vSeason.z * .92;
  bool brown = !green && id > 1. - kept;
  float cover = leafPixel ? ((green || bloom || brown) ? t.a : t.b) : t.a;
  if (cover < .42) discard;
  vec3 pigment;
  if (!leafPixel || !(green || bloom || brown)) pigment = vBark * .7;
  else if (bloom) pigment = flagBit(vFlags, 2.) < .5 ? vec3(.92, .74, .8) : flagBit(vFlags, 4.) > .5 ? vec3(.9, .9, .84) : vec3(.62, .12, .38);
  else if (brown) pigment = vec3(.34, .21, .1);
  else pigment = seasonalLeaf(vCol, vAutumn, vSeason, id, vFlags);
  if (vBurn > 0.) pigment = mix(pigment, leafPixel && (green || brown) ? vec3(.16, .09, .035) : vec3(.035, .03, .027), smoothstep(0., .6, vBurn) * .85);
  float dist = distance(cameraPosition, vWorld);
  vec3 L = sunDirection();
  vec3 normal = normalize(vNormal);
  float wrap = .35 + .65 * clamp(dot(normal, L) * .5 + .5, 0., 1.);
  float light = .45 + .9 * t.r;
  vec3 bounce = vec3(.21, .2, .12) * (1. - uNight) * (1. - .5 * uCloud);
  float lit = mix(.5, 1., canopyLight(vWorld));
  vec3 sun = uSunColor * wrap * wrap * 1.35 * lit;
  // Sunlit leaves as on the near crowns.
  bool leaf = leafPixel && !bloom && (green || brown);
  float amount = wrap * wrap;
  float openness = smoothstep(.25, .85, t.r);
  vec3 fill = uAmbient * .8 + bounce * .35;
  if (leaf) {
    fill = fill * mix(LEAF_FILTER, vec3(1.), openness) + uSunColor * LEAF_GLOW * openness * openness * lit;
  }
  vec3 col = pigment * light * (fill + sun * (leaf ? LEAF_SUN / BLOOM_SUN / (1. + .7 * LEAF_SHOULDER * amount) : 1.));
  if (leaf) col += uAmbient * LEAF_SKYLIT * light * amount * (1. - vBurn);
  if (uSnow > 0. && !leafPixel) col = mix(col, vec3(.72, .76, .82), uSnow * .45);
  col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;

/** Materials sharing one uniform set. `lod` gives each its fade band. */
export function treeMaterials({ shadowLeaves, leafAtlas, bark, impostor, canopyShadows, weather, veg, bands, sunDirection }) {
  const shared = {
    ...canopyShadows?.uniforms,
    uTime: { value: 0 },
    uSunDir: { value: sunDirection },
    // The same clear-day sun and sky as the ground (terrain.js), so crowns and lawns agree.
    uSunColor: { value: new THREE.Color(...GROUND_SUN) },
    uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) },
    uFogColor: { value: new THREE.Color(0xb8d1e2) },
    uFogDensity: { value: 0.00088 },
    uSnow: { value: 0 }, uTwilight: { value: 0 }, uCloud: { value: 0 }, uNight: { value: 0 },
    uLowSun: { value: new THREE.Vector3(-.99, .105, -.139).normalize() },
    // The WebGPU sun pass alpha-tests near crowns with this texture (R broad, B needles).
    tLeaves: { value: shadowLeaves },
    tLeafAtlas: { value: leafAtlas },
    tBark: { value: bark },
    tImpostor: { value: impostor.texture },
    uImpostor: { value: new THREE.Vector4(impostor.columns, 256 / 512, 128 / 512, 0) },
    ...weather,
    ...veg,
  };
  const defines = { ...(canopyShadows && { CANOPY_SHADOWS: 1 }), ...(weather?.uStreetNight && { STREET_LIGHTING: 1 }) };
  const make = (band, vertexShader, fragmentShader, side) => new THREE.ShaderMaterial({
    side, defines,
    uniforms: { ...shared, uLodBand: { value: new THREE.Vector4(...band) } },
    vertexShader, fragmentShader,
  });
  return {
    shared,
    near: make(bands.near, TREE_VERTEX, TREE_FRAGMENT, THREE.DoubleSide),
    mid: make(bands.mid, TREE_VERTEX, TREE_FRAGMENT, THREE.DoubleSide),
    trunk: make(bands.trunk, TREE_VERTEX, TREE_FRAGMENT, THREE.FrontSide),
    far: make(bands.far, IMPOSTOR_VERTEX, IMPOSTOR_FRAGMENT, THREE.DoubleSide),
  };
}
