// Scene view for the Chillicothe Municipal Airport structures: builds every hangar, the terminal and the airfield
// fixtures from airport-buildings-data.js into a few clustered meshes with a near and a far level of detail, one
// shared material (ribbed metal, brick, shingle and chain-link patterns, weathering, night glow), lettering from a
// canvas atlas, additive light pools at night, the rotating white/green beacon and a wind cone that follows the wind.
//
//   const airport = buildAirportBuildings(world, { uniforms: tex.weatherUniforms, wind: streetWind });
//   scene.add(airport.group);  ...  airport.update(dt, camera, time);  ...  airport.dispose();
//
// The group stays empty unless the playable map covers the airport tract (or options.force is set).

import * as THREE from 'three';
import { Geo } from './airport-buildings-geo.js';
import { BEACON, ENTRANCE, FAMILY_BAY, LIGHT_POLES, RCAG, WIND_CONE, airportOnMap, byId, openBays, rectangle, toWorld } from './airport-buildings-data.js';
import { BAY_SLAB, buildHangar } from './airport-buildings-hangars.js';
import { hangarInterior } from './airport-buildings-interiors.js';
import { gear } from './airport-buildings-gear.js';
import { beyondHaze } from './airport-range.js';
import { matLightSources } from './mat-lights.js';
import { WALL_LIGHT_GLSL } from './photo-light.js';
import { sunDirection } from './terrain.js';
import { FLEET, aircraft, disposeAircraft } from './airshow-fleet.js';
import { entranceSign, gateGuard, gazebo, terminal } from './airport-buildings-terminal.js';
import { beaconHead, beaconTower, fuelSystem, lightPoles, oldTank, rcagCompound, tieDowns, windCone, windSock } from './airport-buildings-fixtures.js';

// Seams, straps and fixtures are under a pixel by here.
export const NEAR_RANGE = 180;
const HYSTERESIS = 20;
const FAR_LIMIT = 9000;
const SMALL_RANGE = 800, POOL_RANGE = 700;
/** How far away a wet reflection or a pool of light from a lamp still counts (m). */
const LAMP_RANGE = 170;

// Structures grouped by site so each group switches level of detail on its own.
export const CLUSTERS = [
  { id: 'north', at: [5085, 3240], buildings: ['hangar-north', 'beacon-shed'], parts: ['beacon'] },
  { id: 'terminal', at: [5160, 3390], buildings: ['terminal', 'shed-terminal', 'hangar-fuel'], parts: ['fuel', 'oldTank', 'tieDowns'] },
  { id: 'south', at: [5200, 3478], buildings: ['hangar-south-white', 'hangar-green', 'hangar-grey'], parts: [] },
  { id: 'row', at: [5292, 3532], buildings: ['hangar-row', 'storage-1', 'storage-2', 'hangar-maint'], parts: [] },
  { id: 'entrance', at: [5212, 3640], buildings: [], parts: ['sign', 'jet'] },
  { id: 'windcone', at: WIND_CONE.at, buildings: [], parts: ['windCone'] },
  { id: 'rcag', at: RCAG.at, buildings: [], parts: ['rcag'] },
  { id: 'west', at: [4998.5, 3509], buildings: ['storage-west'], parts: [] },
];

const PORTA_NUMBERS = { 'storage-1': '5', 'storage-2': '6' };

/** Floor level of a building: the highest ground under its corners and centre (slabs are poured level). */
export function floorOf(b, heightAt) {
  let y = -Infinity;
  for (const [x, z] of [...rectangle(b), b.at]) {
    const h = heightAt(x, z);
    if (Number.isFinite(h)) y = Math.max(y, h);
  }
  return Number.isFinite(y) ? y : 238.75;
}

/** Nearest cluster for each light pole. */
function polesFor(cluster) {
  return LIGHT_POLES.filter(([x, z]) => {
    let best = null, bd = Infinity;
    for (const c of CLUSTERS) {
      const d = Math.hypot(c.at[0] - x, c.at[1] - z);
      if (d < bd) { bd = d; best = c; }
    }
    return best === cluster;
  });
}

/**
 * Write one cluster at one level of detail. Returns {geo, beaconY, sockY} (the animated parts' pivots, when present).
 * Pure: usable in Node tests.
 */
export function buildCluster(cluster, lod, heightAt) {
  const g = new Geo();
  const out = { geo: g, beaconY: null, sockY: null };
  for (const id of cluster.buildings) {
    const b = byId(id);
    const floor = floorOf(b, heightAt);
    const yaw = Math.PI - (b.front * Math.PI) / 180;
    g.frame(b.at[0], floor, b.at[1], yaw);
    if (b.kind === 'terminal') terminal(g, b, lod);
    else if (b.kind === 'gazebo') gazebo(g, b, lod);
    else buildHangar(g, b, lod, null, PORTA_NUMBERS[id] ?? '');
  }
  for (const part of cluster.parts) {
    if (part === 'beacon') out.beaconY = beaconTower(g, heightAt, lod);
    else if (part === 'windCone') out.sockY = windCone(g, heightAt, lod);
    else if (part === 'rcag') rcagCompound(g, heightAt, lod);
    else if (part === 'fuel') fuelSystem(g, heightAt, lod);
    else if (part === 'oldTank') oldTank(g, heightAt, lod);
    else if (part === 'tieDowns' && lod !== 'far') tieDowns(g, heightAt);
    else if (part === 'sign') {
      g.frame(0, heightAt(...ENTRANCE.sign.apex), 0, 0);
      entranceSign(g, lod, heightAt);
    } else if (part === 'jet') {
      g.frame(0, heightAt(...ENTRANCE.jet.at), 0, 0);
      gateGuard(g, lod);
    }
  }
  if (lod !== 'far') gear(g, cluster.id, heightAt);
  const poles = polesFor(cluster);
  if (poles.length) lightPoles(g, heightAt, lod, poles);
  return out;
}

// ---------------------------------------------------------------- material

const VERT_PARS = /* glsl */ `
attribute vec4 aSurf;
attribute vec2 aMeta;
attribute vec4 aGlow;
varying vec4 vAirSurf;
varying vec2 vAirMeta;
varying vec4 vAirGlow;
varying vec3 vAirWorld;
varying vec3 vAirNormal;
`;
const VERT_MAIN = /* glsl */ `
vAirSurf = aSurf;
vAirMeta = aMeta;
vAirGlow = aGlow;
vAirWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vAirNormal = normalize(mat3(modelMatrix) * objectNormal);
`;
const FRAG_PARS = /* glsl */ `
uniform float uNight;
uniform vec3 uZenith;
uniform vec3 uHorizon;
varying vec4 vAirSurf;
varying vec2 vAirMeta;
varying vec4 vAirGlow;
varying vec3 vAirWorld;
varying vec3 vAirNormal;
float airHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float airNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(airHash(i), airHash(i + vec2(1.0, 0.0)), f.x), mix(airHash(i + vec2(0.0, 1.0)), airHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float airSlope = 0.0, airTone = 1.0, airGrime = 0.0, airRust = 0.0, airGloss = 1.0;
// Coverage of a line of half-width w at distance d, for a pixel fw wide.
float airLine(float d, float w, float fw) { return clamp((min(d + 0.5 * fw, w) - max(d - 0.5 * fw, -w)) / max(fw, 1e-5), 0.0, 1.0); }
void airSurface() {
  float code = vAirSurf.z;
  vec2 t = vAirSurf.xy;
  float s = dot(vAirWorld.xz, t);
  float y = vAirWorld.y, h = y - vAirMeta.x;
  float up = abs(vAirNormal.y), wall = 1.0 - smoothstep(0.4, 0.7, up), old = vAirSurf.w;
  float n1 = airNoise(vAirWorld.xz * 0.35 + y * 0.15);
  if (code > 0.0) {
    // R-panel steel in 3 ft sheets: a tall rib every foot, two pencil ribs in each pan, a lapped edge
    // every third rib, and rows of screws along the girts and purlins with rust weeping from a few of them.
    float u = s / code, f = fract(u), fw = fwidth(u);
    float fade = 1.0 - smoothstep(0.12, 0.42, fw);
    float rise = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.07, 0.12, f));
    float fall = smoothstep(0.16, 0.21, f) * (1.0 - smoothstep(0.23, 0.28, f));
    vec2 pencil = vec2(f - 0.50, f - 0.76);
    vec2 bump = pencil * exp(-pencil * pencil * 2200.0) * 26.0;
    airSlope = (rise - fall - 0.32 * (bump.x + bump.y)) * fade;
    float crown = smoothstep(0.08, 0.1, f) * (1.0 - smoothstep(0.19, 0.21, f));
    airTone *= mix(1.0, 0.985 + 0.05 * crown - 0.07 * max(rise, fall) * wall, fade);
    float sheet = floor(u / 3.0);
    airTone *= 1.0 + (0.022 + 0.03 * old) * (airHash(vec2(sheet, 3.0)) - 0.5);
    if (code > 0.2 && fw < 0.5) {
      float edge = abs(fract(u / 3.0 + 0.5) - 0.5) * 3.0 * code;
      airTone *= 1.0 - 0.38 * airLine(edge, 0.0035, fw * code);
      // Oil-canning: the flat pans pull a little out of plane between the girts.
      airSlope += 0.12 * (airNoise(vec2(floor(u) * 7.3 + s * 0.8, h * 0.9)) - 0.5) * fade;
      float v = wall > 0.5 ? h + 1.22 : dot(vAirWorld.xz, vec2(-t.y, t.x)) / max(up, 0.3);
      float fv = fwidth(v), rows = 1.45, r = (fract(v / rows) - 0.5) * rows, k = floor(v / rows);
      airTone *= 1.0 - 0.05 * airLine(abs(r), 0.012, fv);
      if (fv < 0.02) {
        float cu = (f - 0.40) * code;
        float d = length(vec2(cu, r)), px = max(fv, fw * code);
        float head = clamp((0.0075 - d) / px + 0.5, 0.0, 1.0);
        airTone *= 1.0 - 0.35 * head + 0.30 * clamp((0.004 - length(vec2(cu + 0.002, r - 0.002))) / px + 0.5, 0.0, 1.0);
        float weep = step(1.0 - 0.10 * old, airHash(vec2(floor(u), k)));
        airRust += weep * airLine(abs(cu), 0.006 + 0.004 * airNoise(vec2(v * 9.0, u)), px) * smoothstep(-0.34, -0.02, r) * step(r, 0.0) * 0.65;
      }
    }
  } else if (code > -1.5 && code < -0.5) {
    // modular brick in running bond: a fired mix from tan-orange to plum, with light, slightly raked mortar
    float cy = y / 0.0677, row = floor(cy), bx = s / 0.2032 + 0.5 * mod(row, 2.0);
    vec2 fw = fwidth(vec2(bx, cy));
    float fade = 1.0 - smoothstep(0.22, 0.6, max(fw.x, fw.y));
    float mh = 1.0 - smoothstep(0.13, 0.13 + fw.y * 1.5, fract(cy));
    float mv = 1.0 - smoothstep(0.045, 0.045 + fw.x * 1.5, fract(bx));
    float mortar = max(mh, mv), unit = airHash(vec2(floor(bx), row));
    float face = 0.93 + 0.14 * airNoise(vec2(s, y) * 95.0);
    airTone *= mix(1.03, mix((0.70 + 0.46 * unit) * face, 1.62, mortar), fade);
  } else if (code < -1.5 && code > -2.5) {
    // three-tab asphalt shingles: course shadow lines, tab slots, tab-to-tab colour and granules
    float cy = y / 0.058, row = floor(cy);
    float bx = s / 0.33 + 0.5 * mod(row, 2.0) + airHash(vec2(row, 3.1)) * 0.37;
    vec2 fw = fwidth(vec2(bx, cy));
    float fade = 1.0 - smoothstep(0.3, 0.7, max(fw.x, fw.y));
    float shadow = 1.0 - smoothstep(0.0, 0.2 + fw.y, fract(cy));
    float slot = 1.0 - smoothstep(0.02, 0.035 + fw.x, fract(bx));
    float tab = airHash(vec2(floor(bx), row));
    float grain = airNoise(vAirWorld.xz * 37.0 + y * 11.0);
    airTone *= mix(0.97, (0.84 + 0.3 * tab) * (1.0 - 0.38 * shadow) * (1.0 - 0.45 * slot) * (0.9 + 0.2 * grain), fade);
  } else if (code < -2.5 && code > -3.5) {
    float cy = y / 0.2032, row = floor(cy), bx = s / 0.4064 + 0.5 * mod(row, 2.0);
    vec2 fw = fwidth(vec2(bx, cy));
    float fade = 1.0 - smoothstep(0.25, 0.6, max(fw.x, fw.y));
    float mortar = max(1.0 - smoothstep(0.05, 0.05 + fw.y, fract(cy)), 1.0 - smoothstep(0.025, 0.025 + fw.x, fract(bx)));
    airTone *= mix(1.0, mix(0.95 + 0.1 * airHash(vec2(floor(bx), row)), 0.82, mortar), fade);
  } else if (code < -3.5 && code > -4.5) {
    // chain-link fabric: a diamond wire mesh, dithered to coverage when it gets smaller than a pixel
    vec2 q = vec2(s, y) / 0.055;
    vec2 d = vec2(q.x + q.y, q.x - q.y);
    vec2 fw = fwidth(d);
    vec2 g2 = abs(fract(d) - 0.5);
    float wire = max(smoothstep(0.44 - fw.x, 0.44 + fw.x, g2.x), smoothstep(0.44 - fw.y, 0.44 + fw.y, g2.y));
    float coverage = mix(wire, 0.22, smoothstep(0.25, 0.7, max(fw.x, fw.y)));
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (coverage < dither) discard;
  } else if (code < -4.5 && code > -5.5) {
    // power-trowelled hangar floor: sawn bays, burnish swirls, tyre scuffs and old oil that never came out
    vec2 q = vec2(s, dot(vAirWorld.xz, vec2(-t.y, t.x)));
    vec2 e = abs(fract(q / 4.57 + 0.5) - 0.5) * 4.57, fw = fwidth(q);
    float joint = max(airLine(e.x, 0.003, fw.x), airLine(e.y, 0.003, fw.y));
    float swirl = airNoise(q * 0.7) * 0.6 + airNoise(q * 3.1 + 5.0) * 0.4;
    float oil = smoothstep(0.66, 0.84, airNoise(q * 0.55 + 11.0) * 0.72 + airNoise(q * 2.7) * 0.28);
    float scuff = smoothstep(0.62, 0.9, airNoise(vec2(q.x * 0.35, q.y * 5.0))) * smoothstep(0.4, 0.7, airNoise(q * 0.4 + 3.0));
    airTone *= (0.90 + 0.18 * swirl) * (1.0 - 0.45 * joint) * (1.0 - old * (0.42 * oil + 0.20 * scuff));
    airGloss = (0.75 + 0.5 * swirl) * (1.0 - 0.6 * joint);
  } else if (code < -5.5 && code > -6.5) {
    // half-closed mini blinds behind glass
    float c = y / 0.025, fw = fwidth(c);
    airTone *= mix(0.86, 0.62 + 0.55 * fract(c), 1.0 - smoothstep(0.25, 0.7, fw));
  } else if (code < -6.5) {
    // sawn timber and plywood: long grain with knots
    float g3 = airNoise(vec2(s * 1.4, y * 31.0 + dot(vAirWorld.xz, vec2(-t.y, t.x)) * 31.0));
    airTone *= 0.80 + 0.34 * g3;
  }
  // weathering: blotches, rain streaks down the walls, splash-back dirt near the ground, roof grime
  if (vAirMeta.y >= 0.0) {
    float n2 = 0.6 * airNoise(vec2(s * 2.3, y * 0.11)) + 0.4 * airNoise(vec2(s * 9.1, y * 0.23 + 7.0));
    float ragged = h - 0.30 * airNoise(vec2(s * 1.9, 3.0)) - 0.10 * airNoise(vec2(s * 13.0, h * 5.0));
    float splash = (1.0 - smoothstep(-0.05, 0.42, ragged)) * wall;
    float streak = wall * smoothstep(0.46, 0.86, n2) * (0.45 + 0.55 * smoothstep(0.0, 2.5, h));
    float roof = smoothstep(0.5, 0.8, up) * smoothstep(0.35, 0.9, n1);
    airGrime = old * clamp(0.26 * n1 + 0.50 * streak + 0.85 * splash + 0.45 * roof, 0.0, 1.0);
    if (code > 0.2) airRust += old * wall * (1.0 - smoothstep(0.02, 0.16, h)) * smoothstep(0.55, 0.8, airNoise(vec2(s * 2.7, 9.0)));
  }
}
`;

/** The shared airport material (Phong lighting, scene fog, patterns and night glow from vertex attributes). */
export function airportMaterial(uniforms = {}) {
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x8f8f8b, shininess: 34 });
  const night = uniforms.uNight ?? { value: 0 };
  const zenith = uniforms.uZenith ?? { value: new THREE.Color(0x6f9bd8) };
  const horizon = uniforms.uHorizon ?? { value: new THREE.Color(0xc4d6e8) };
  const cloud = uniforms.uCloud ?? { value: 0 }, twilight = uniforms.uTwilight ?? { value: 0 };
  const sun = sunDirection();
  material.userData.uNight = night;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.uniforms.uCloud = cloud;
    shader.uniforms.uTwilight = twilight;
    shader.uniforms.uZenith = zenith;
    shader.uniforms.uHorizon = horizon;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}\nuniform float uCloud, uTwilight;\n${WALL_LIGHT_GLSL}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  airSurface();')
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= airTone;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.67, 0.56) + vec3(0.012, 0.010, 0.006), airGrime);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.085, 0.035), clamp(airRust, 0.0, 0.8));`)
      .replace('#include <specularmap_fragment>', `#include <specularmap_fragment>
  specularStrength = max(vAirMeta.y, 0.0) * (1.0 - 0.7 * airGrime);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (airSlope != 0.0) {
    vec3 airT = normalize((viewMatrix * vec4(vAirSurf.x, 0.0, vAirSurf.y, 0.0)).xyz);
    normal = normalize(normal - airT * airSlope * 0.55);
  }`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
  {
    // What comes up from below here is light off concrete, not off the lawn the scene's ground colour stands for.
    float airDown = smoothstep(0.0, 0.7, -normalize(vAirNormal).y * (gl_FrontFacing ? 1.0 : -1.0));
    irradiance = mix(irradiance, dot(irradiance, vec3(0.30, 0.59, 0.11)) * vec3(1.05, 1.0, 0.92), airDown);
  }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (vAirMeta.y < 0.0) {
    // Under a roof: no sun, and only the sky seen through the door.
    reflectedLight.directDiffuse = vec3(0.0);
    reflectedLight.directSpecular = vec3(0.0);
    reflectedLight.indirectDiffuse *= -vAirMeta.y;
  } else {
    // The town's own balance between sunny and shaded walls (photo-light.js), as buildingMaterial has it.
    vec3 airN = normalize(vAirNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 airWall = photoWall(airN, dot(airN, vec3(${sun.toArray().map((v) => v.toFixed(5)).join(', ')})), 1.0, (1.0 - uCloud) * (1.0 - uNight) * (1.0 - uTwilight));
    reflectedLight.directDiffuse *= airWall;
    reflectedLight.indirectDiffuse *= airWall;
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += vAirGlow.rgb * (vAirMeta.y < 0.0 ? airTone : 1.0) * mix(vAirGlow.a, 1.0, uNight);
  {
    // sky reflection on glass (shine > 0.85) and a softer one on bare metal: no environment map in the city scene
    float mirror = smoothstep(0.5, 0.95, vAirMeta.y);
    // A sealed floor mirrors the daylight in the doorway.
    if (vAirSurf.z < -4.5 && vAirSurf.z > -5.5 && vAirMeta.y < 0.0) {
      float sheen = pow(1.0 - clamp(dot(normalize(cameraPosition - vAirWorld), vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 4.0);
      totalEmissiveRadiance += uHorizon * -vAirMeta.y * airGloss * (0.02 + 0.30 * sheen) * (1.0 - 0.9 * uNight);
    }
    if (mirror > 0.0) {
      vec3 eye = normalize(vAirWorld - cameraPosition);
      vec3 nW = normalize(vAirNormal);
      vec3 r = reflect(eye, nW);
      float fres = 0.12 + 0.88 * pow(1.0 - max(dot(-eye, nW), 0.0), 4.0);
      vec3 sky = r.y > 0.0 ? mix(uHorizon, uZenith, sqrt(clamp(r.y, 0.0, 1.0))) : mix(uHorizon * 0.55, vec3(0.16, 0.17, 0.13), clamp(-r.y * 3.0, 0.0, 1.0));
      float glassy = smoothstep(0.85, 0.95, vAirMeta.y);
      totalEmissiveRadiance += sky * fres * mix(0.16, 0.85, glassy) * mirror * (1.0 - 0.85 * uNight) * (1.0 - 0.6 * airGrime);
    }
  }`);
  };
  material.customProgramCacheKey = () => 'airport-buildings-2';
  return material;
}

/** BufferGeometry from a Geo writer. */
export function geometryOf(geo) {
  const a = geo.arrays();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(a.position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(a.color, 3));
  geometry.setAttribute('aSurf', new THREE.BufferAttribute(a.aSurf, 4));
  geometry.setAttribute('aMeta', new THREE.BufferAttribute(a.aMeta, 2));
  geometry.setAttribute('aGlow', new THREE.BufferAttribute(a.aGlow, 4));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/** The room behind an open hangar door ({id, x0, ...} from openBays), as its own mesh: out of sight from behind. */
export function buildRoom(bay, heightAt) {
  const g = new Geo(), b = byId(bay.id);
  g.frame(b.at[0], floorOf(b, heightAt), b.at[1], Math.PI - (b.front * Math.PI) / 180);
  hangarInterior(g, bay);
  return g;
}

// ---------------------------------------------------------------- textures (Node safe)

/** Radial falloff texture (white, alpha = falloff) built from data, so it works without a DOM. */
function radialTexture(size = 64, power = 1.6) {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const dx = (i + 0.5) / size * 2 - 1, dz = (j + 0.5) / size * 2 - 1;
      const r = Math.min(1, Math.hypot(dx, dz));
      const v = Math.round(255 * Math.pow(1 - r, power) * (1 - r * r * 0.3));
      const k = (j * size + i) * 4;
      data[k] = v; data[k + 1] = v; data[k + 2] = v; data[k + 3] = v;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** Lettering atlas: draws each sign on a canvas shelf and returns quads; null without a DOM canvas. */
function signMesh(signs) {
  if (!signs.length || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  const PX = 150; // pixels per metre of letter height box
  const W = 2048;
  const slots = [];
  let x = 0, y = 0, rowH = 0;
  for (const s of signs) {
    const h = Math.max(24, Math.round(s.height * PX));
    const w = Math.min(W, Math.max(16, Math.round(s.width * PX)));
    if (x + w > W) { x = 0; y += rowH + 4; rowH = 0; }
    slots.push({ s, x, y, w, h });
    x += w + 4;
    rowH = Math.max(rowH, h);
  }
  const H = 2 ** Math.ceil(Math.log2(y + rowH + 4));
  canvas.width = W;
  canvas.height = H;
  ctx.clearRect(0, 0, W, H);
  for (const { s, x: sx, y: sy, w, h } of slots) {
    if (s.back) { ctx.fillStyle = s.back; ctx.fillRect(sx, sy, w, h); }
    let size = h * (s.back ? 0.72 : 0.86);
    const font = (px) => `${s.font === 'bold' ? '700 ' : ''}${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    ctx.font = font(size);
    const text = s.mixed ? s.text : s.text.toUpperCase();
    const m = ctx.measureText(text).width;
    if (m > w * 0.96) { size *= (w * 0.96) / m; ctx.font = font(size); }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (s.shade) { ctx.fillStyle = s.shade; ctx.fillText(text, sx + w / 2 + size * 0.05, sy + h / 2 + size * 0.06); }
    ctx.fillStyle = s.colour;
    ctx.fillText(text, sx + w / 2, sy + h / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const pos = [], uv = [], nor = [], idx = [];
  for (const { s, x: sx, y: sy, w, h } of slots) {
    const [nx, nz] = s.normal;
    const rx = nz, rz = -nx; // viewer's right when facing the sign
    const hw = s.width / 2, hh = s.height / 2;
    const [cx, cy, cz] = s.at;
    const base = pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(cx + rx * hw * u, cy + hh * v, cz + rz * hw * u);
      nor.push(nx, 0, nz);
      uv.push((sx + (u > 0 ? w : 0)) / W, 1 - (sy + (v > 0 ? 0 : h)) / H);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeBoundingSphere();
  const material = new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'airport-signs';
  return mesh;
}

/** Additive light pools under lamps, draped over the ground on a small grid each, faded in by night. */
function poolMesh(pools, texture, heightAt) {
  if (!pools.length) return null;
  const pos = [], uv = [], col = [], idx = [];
  const N = 6;
  for (const p of pools) {
    const r = p.radius, [x, z] = p.at;
    const base = pos.length / 3;
    const k = 0.42 * p.strength;
    // a pool on a floor (lamp inside a building) keeps its own height; outdoor pools follow the terrain
    const indoor = p.indoor || p.y - heightAt(x, z) > 0.3;
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const u = i / N, v = j / N;
        const px = x + (u * 2 - 1) * r, pz = z + (v * 2 - 1) * r;
        const ground = indoor ? p.y : Math.max(p.y - 0.5, heightAt(px, pz));
        pos.push(px, ground + (indoor ? 0.01 : 0.07), pz);
        uv.push(u, v);
        col.push(p.colour[0] * k, p.colour[1] * k, p.colour[2] * k);
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = base + j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(idx);
  geometry.computeBoundingSphere();
  const material = new THREE.MeshBasicMaterial({
    map: texture, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'airport-light-pools';
  mesh.renderOrder = 3;
  return mesh;
}

// ---------------------------------------------------------------- view

export function buildAirportBuildings(world, options = {}) {
  const group = new THREE.Group();
  group.name = 'airport-buildings';
  const uniforms = options.uniforms ?? {};
  const night = uniforms.uNight ?? { value: 0 };
  const twilight = uniforms.uTwilight ?? { value: 0 };
  const windRef = options.wind ?? null;
  const wind = [2.5, 1.2];
  const disposables = [];
  const clusters = [];
  let beacon = null, sock = null, flash = null, familyPlane = null;
  const bayLamp = { value: 0 };
  const lamps = [], eye = [0, 0];
  let triangles = 0;

  const active = !!options.force || airportOnMap(world);
  const view = {
    group, active, clusters, update, setWind, setFamilyPlane, dispose, stats,
    get beacon() { return beacon; },
    get familyPlane() { return familyPlane; },
    get sock() { return sock; },
  };
  group.userData.airport = view;
  if (!active) return view;

  const heightAt = (x, z) => {
    const h = world.heightAt?.(x, z);
    return Number.isFinite(h) ? h : 238.75;
  };
  const material = airportMaterial(uniforms);
  const glowTex = radialTexture(64, 1.5);
  disposables.push(material, glowTex);

  // The far versions one by one, for the clusters left behind while another is near, and all in one draw for the rest
  // of the time: from the runway, the highway and the air.
  const parts = new THREE.Group(), whole = new Geo(), spots = [];
  parts.name = 'airport-far-parts';
  group.add(parts);
  for (const c of CLUSTERS) {
    const near = buildCluster(c, 'near', heightAt);
    const far = buildCluster(c, 'far', heightAt);
    const rooms = [];
    for (const bay of openBays()) {
      if (!c.buildings.includes(bay.id)) continue;
      const room = buildRoom(bay, heightAt), b = byId(bay.id), yaw = (b.front * Math.PI) / 180;
      const mesh = new THREE.Mesh(geometryOf(room), material);
      mesh.name = `airport-room-${bay.id}`;
      mesh.matrixAutoUpdate = false;
      disposables.push(mesh.geometry);
      triangles += room.triangles;
      near.geo.pools.push(...room.pools);
      near.geo.signs.push(...room.signs);
      lamps.push(...room.lamps);
      // Seen only from the door's side of the back wall.
      rooms.push({ id: bay.id, mesh, back: toWorld(b, 0, bay.z0), out: [Math.sin(yaw), -Math.cos(yaw)], triangles: room.triangles });
    }
    lamps.push(...near.geo.lamps);
    const nearMesh = new THREE.Mesh(geometryOf(near.geo), material);
    const farMesh = new THREE.Mesh(geometryOf(far.geo), material);
    nearMesh.name = `airport-${c.id}-near`;
    farMesh.name = `airport-${c.id}-far`;
    nearMesh.matrixAutoUpdate = farMesh.matrixAutoUpdate = false;
    const detail = new THREE.Group();
    detail.name = `airport-${c.id}-detail`;
    detail.add(nearMesh, ...rooms.map((r) => r.mesh));
    const signs = signMesh(near.geo.signs);
    if (signs) { detail.add(signs); disposables.push(signs.geometry, signs.material, signs.material.map); }
    spots.push(...near.geo.pools);
    disposables.push(nearMesh.geometry, farMesh.geometry);
    group.add(detail);
    parts.add(farMesh);
    whole.append(far.geo);
    farMesh.visible = false;
    triangles += near.geo.triangles;
    clusters.push({ id: c.id, at: c.at, detail, far: farMesh, rooms, y: farMesh.geometry.boundingSphere.center.y, reach: farMesh.geometry.boundingSphere.radius,
      near: true, nearTriangles: near.geo.triangles, farTriangles: far.geo.triangles });

    if (near.beaconY !== null) {
      const head = beaconHead();
      const mesh = new THREE.Mesh(geometryOf(head), material);
      mesh.name = 'airport-beacon-head';
      mesh.position.set(BEACON.at[0], near.beaconY, BEACON.at[1]);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
      }));
      sprite.name = 'airport-beacon-flash';
      sprite.position.set(BEACON.at[0], near.beaconY + 0.55, BEACON.at[1]);
      sprite.visible = false;
      sprite.renderOrder = 4;
      group.add(mesh, sprite);
      disposables.push(mesh.geometry, sprite.material);
      beacon = { head: mesh, angle: 0, on: false, white: 0, green: 0 };
      flash = sprite;
    }
    if (near.sockY !== null) {
      const mesh = new THREE.Mesh(geometryOf(windSock()), material);
      mesh.name = 'airport-wind-cone';
      mesh.position.set(WIND_CONE.at[0], near.sockY - 0.25, WIND_CONE.at[1]);
      mesh.rotation.order = 'YZX';
      group.add(mesh);
      disposables.push(mesh.geometry);
      sock = { mesh, yaw: 0, droop: 0.6, phase: 0 };
    }
  }

  const all = new THREE.Mesh(geometryOf(whole), material);
  all.name = 'airport-far';
  all.matrixAutoUpdate = false;
  all.visible = false;
  disposables.push(all.geometry);
  group.add(all);
  const field = all.geometry.boundingSphere;
  // Every pool of lamplight on the field, one draw after dark and none by day.
  const pools = poolMesh(spots, glowTex, heightAt);
  if (pools) {
    pools.visible = false;
    group.add(pools);
    disposables.push(pools.geometry, pools.material);
  }

  // N5807R at home: the air-show fleet's parked 172G model, nose out at the surveyed spot in bay 2 of the row hangar. It is
  // inert scenery; pass { familyPlane: false } (or call setFamilyPlane(false)) once an active N5807R is placed there.
  const spec = FLEET.find((f) => f.id === 'sky');
  const row = clusters.find((c) => c.id === 'row');
  if (options.familyPlane !== false && spec && row) {
    const plane = aircraft(spec, true);
    plane.root.name = 'airport-family-plane';
    plane.root.userData.registration = spec.name;
    const [x, z] = FAMILY_BAY.parked;
    plane.root.position.set(x, floorOf(byId(FAMILY_BAY.building), heightAt) + BAY_SLAB, z);
    plane.root.rotation.y = -(FAMILY_BAY.heading * Math.PI) / 180; // model nose is -z
    // the bay's LED strips light the paint after dark (an emissive term that keeps the livery colours)
    const paint = plane.body.material;
    paint.onBeforeCompile = (shader) => {
      shader.uniforms.uBayLamp = bayLamp;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBayLamp;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uBayLamp;');
    };
    paint.customProgramCacheKey = () => 'airport-family-plane-1';
    plane.update(0, 0, 0, true);
    row.detail.add(plane.root);
    familyPlane = plane;
  }

  const _colour = new THREE.Color();
  /** The field's lamps near the eye, for wet pavement and the night light pass (mat-lights.js). */
  function lampSource(out, max) {
    if (!((night.value ?? 0) > 0.15) || !group.parent) return 0;
    let n = 0;
    for (const l of lamps) {
      if (n >= max) break;
      if (Math.abs(l[0] - eye[0]) > LAMP_RANGE || Math.abs(l[2] - eye[1]) > LAMP_RANGE) continue;
      for (let k = 0; k < 7; k++) out[7 * n + k] = l[k];
      n++;
    }
    return n;
  }
  matLightSources.push(lampSource);
  function setFamilyPlane(on) {
    if (familyPlane) familyPlane.root.visible = !!on;
  }
  function setWind([x, z]) {
    wind[0] = x;
    wind[1] = z;
  }
  function update(dt = 0, camera = null, time = 0) {
    if (!active) return;
    if (windRef) { wind[0] = windRef[0]; wind[1] = windRef[1]; }
    const cam = camera?.position;
    const n = night.value ?? 0;
    const poolOpacity = THREE.MathUtils.smoothstep(n, 0.15, 0.8);
    const density = uniforms.uFogDensity?.value ?? 0;
    if (cam) {
      eye[0] = cam.x;
      eye[1] = cam.z;
    }
    if (familyPlane) {
      bayLamp.value = 0.06 + 0.42 * n;
      familyPlane.update(time, 0, n, true);
    }
    let near = 0;
    for (const c of clusters) {
      if (cam) {
        const d = Math.hypot(cam.x - c.at[0], cam.z - c.at[1]);
        if (c.near && d > NEAR_RANGE + HYSTERESIS) c.near = false;
        else if (!c.near && d < NEAR_RANGE) c.near = true;
        c.detail.visible = c.near;
        c.far.visible = !c.near && d < FAR_LIMIT && !beyondHaze(cam, c.at[0], c.y, c.at[1], c.reach, density, false);
        for (const r of c.rooms) r.mesh.visible = (cam.x - r.back[0]) * r.out[0] + (cam.z - r.back[1]) * r.out[1] > 0;
      }
      if (cam && c.near) near++;
    }
    if (pools) {
      pools.material.opacity = poolOpacity;
      pools.visible = poolOpacity > 0.01 && (!cam || Math.hypot(cam.x - field.center.x, cam.z - field.center.z) < field.radius + POOL_RANGE);
    }
    if (cam) {
      parts.visible = near > 0;
      all.visible = !near && !beyondHaze(cam, field.center.x, field.center.y, field.center.z, field.radius, density, false);
      // The beacon's head and the wind cone are a pixel or two across by SMALL_RANGE; the flash carries on its own.
      if (beacon) beacon.head.visible = Math.hypot(cam.x - BEACON.at[0], cam.z - BEACON.at[1]) < SMALL_RANGE;
      if (sock) sock.mesh.visible = Math.hypot(cam.x - WIND_CONE.at[0], cam.z - WIND_CONE.at[1]) < SMALL_RANGE;
    }
    if (beacon) {
      // Rotating beacon: dusk to dawn, 12 rpm, two lenses 180 deg apart -> 24 alternating white/green flashes a minute.
      beacon.on = n > 0.2 || (twilight.value ?? 0) > 0.55;
      if (beacon.on) beacon.angle = (beacon.angle + dt * (BEACON.rpm / 60) * Math.PI * 2) % (Math.PI * 2);
      beacon.head.rotation.y = beacon.angle;
      beacon.head.updateMatrix();
      beacon.white = beacon.green = 0;
      if (cam && beacon.on) {
        const p = flash.position;
        const dx = cam.x - p.x, dz = cam.z - p.z, dist = Math.hypot(dx, dz, cam.y - p.y);
        // the white lens points along the head's local +z; rotation.y turns +z toward (sin a, cos a)
        const wx = Math.sin(beacon.angle), wz = Math.cos(beacon.angle);
        const c = (dx * wx + dz * wz) / Math.max(1e-3, Math.hypot(dx, dz));
        beacon.white = Math.pow(Math.max(0, c), 24);
        beacon.green = Math.pow(Math.max(0, -c), 24);
        const k = Math.max(beacon.white, beacon.green);
        flash.visible = k > 0.003;
        if (flash.visible) {
          _colour.setRGB(1, 0.97, 0.9).multiplyScalar(beacon.white * 2.2).add({ r: 0.15 * beacon.green, g: 1.6 * beacon.green, b: 0.7 * beacon.green });
          flash.material.color.copy(_colour);
          const s = THREE.MathUtils.clamp(dist * 0.03, 3, 140) * (0.35 + 0.65 * k);
          flash.scale.set(s, s, 1);
        }
      } else if (flash) flash.visible = false;
    }
    if (sock) {
      const speed = Math.hypot(wind[0], wind[1]);
      sock.phase += dt * (1.5 + speed * 0.6);
      const target = speed > 0.05 ? Math.atan2(-wind[1], wind[0]) : sock.yaw;
      let dy = target - sock.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      sock.yaw += dy * Math.min(1, dt * 1.5);
      const full = THREE.MathUtils.clamp(speed / 7.7, 0, 1); // fully extended at 15 kt
      const droopTarget = (1 - full) * 1.25 + 0.06;
      sock.droop += (droopTarget - sock.droop) * Math.min(1, dt * 1.2);
      const flutter = Math.sin(sock.phase * 3.1) * 0.05 * full + Math.sin(sock.phase * 1.3) * 0.03;
      sock.mesh.rotation.set(0, sock.yaw + flutter, -(sock.droop + flutter * 0.5));
    }
  }
  function stats() {
    return {
      clusters: clusters.length,
      near: clusters.filter((c) => c.near).length,
      triangles,
      beacon: beacon ? { on: beacon.on, white: beacon.white, green: beacon.green, angle: beacon.angle } : null,
      sock: sock ? { yaw: sock.yaw, droop: sock.droop } : null,
      familyPlane: familyPlane ? familyPlane.root.visible : null,
    };
  }
  function dispose() {
    group.removeFromParent();
    const at = matLightSources.indexOf(lampSource);
    if (at >= 0) matLightSources.splice(at, 1);
    if (familyPlane) disposeAircraft(familyPlane.root);
    for (const d of disposables) d?.dispose?.();
    disposables.length = 0;
  }
  return view;
}
