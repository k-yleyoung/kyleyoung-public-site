// Airfield of Chillicothe Municipal Airport (airport-ground-layout.js): the paving of runway 14/32, taxiways, aprons,
// taxilanes, lots and walks with all their markings (airport-ground-paving.js), hold signs, MIRL, threshold lights,
// REIL, PAPI, blue taxiway lights, turf-runway cones and the property-line farm fence with its gates. Buildings,
// beacon, wind cone, fuel, RCAG, light poles and tie-downs belong to airport-buildings-*.js.
//
//   const airfield = buildAirportGround(world, { uniforms: tex.weatherUniforms, road: roads.material, anisotropy });
//   scene.add(airfield.group);  ...  airfield.update(camera, time);  ...  airfield.dispose();
//
// Everything is static and merged: one paving draw with its worn verge, one fixture draw, sign faces, fence wire and one
// point draw for every lamp (PAPI colour and REIL flashes are computed on the GPU). Beyond the haze nothing is drawn.

import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { aircraft, FLEET } from './airshow-fleet.js';
import { TIE_DOWNS, byId as buildingById, rectangle } from './airport-buildings-data.js';
import {
  ARP, CABINETS, FAMILY_HANGAR, FAMILY_PLANE, FENCE, GATES, HOLDS, RUNWAY, TAXIWAYS, TURF, TURF_CONES, runwayFrame,
} from './airport-ground-layout.js';
import { bbox, buildPaving, holdDirection, nearestOn, onPavement } from './airport-ground-paving.js';
import { beyondHaze, nearRun } from './airport-range.js';

export { area, holdDirection, inside, nearestOn, onPavement, pavementPlan } from './airport-ground-paving.js';

const ORIGIN = [ARP.x, ARP.z];
const MAIN = runwayFrame('14', '32');
// Half the length of the field: the distance from its middle to the paving and fence furthest out.
const REACH = 740;
/** Fence posts and wire past this many metres are thinner than the picture can show. */
const FENCE_RANGE = 170, FIXTURE_RANGE = 450;

const byId = Object.fromEntries(TAXIWAYS.map((t) => [t.id, t]));

/** The runway inscription a pilot reads on a hold sign: left end first. */
export function holdInscription(hold) {
  const d = holdDirection(hold);
  const left = [d[1], -d[0]];
  const [a, b] = hold.runway === '2/20' ? ['2', '20'] : ['14', '32'];
  const f = hold.runway === '2/20' ? runwayFrame('2', '20', TURF) : MAIN;
  // The end `a` lies in the -f direction from the runway's middle.
  return left[0] * -f.f[0] + left[1] * -f.f[1] > 0 ? `${a}-${b}` : `${b}-${a}`;
}

// ---------------------------------------------------------------- canvas textures

const canAt = () => typeof document !== 'undefined';
function canvasTexture(w, h, paint, anisotropy = 8, repeat = true) {
  if (!canAt()) return null;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  paint(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

// Sign faces: mandatory hold signs (white on red, black outline) and taxiway location signs (yellow on black).
const SIGN_SLOT = [256, 72];
function signPainter(faces) {
  return (ctx) => {
    for (const [k, face] of faces.entries()) {
      const x = (k % 2) * SIGN_SLOT[0], y = Math.floor(k / 2) * SIGN_SLOT[1];
      const hold = face.kind === 'hold';
      ctx.fillStyle = hold ? '#b3141d' : '#111214';
      ctx.fillRect(x, y, SIGN_SLOT[0], SIGN_SLOT[1]);
      if (!hold) {
        ctx.strokeStyle = '#e8b81c';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 6, y + 6, SIGN_SLOT[0] - 12, SIGN_SLOT[1] - 12);
      }
      ctx.font = 'bold 46px Helvetica, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (hold) {
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#000';
        ctx.strokeText(face.text, x + SIGN_SLOT[0] / 2, y + SIGN_SLOT[1] / 2 + 2);
      }
      ctx.fillStyle = hold ? '#fff' : '#e8b81c';
      ctx.fillText(face.text, x + SIGN_SLOT[0] / 2, y + SIGN_SLOT[1] / 2 + 2);
    }
  };
}

// ---------------------------------------------------------------- materials

const GLOW_VERTEX = /* glsl */ `
attribute vec3 color;
attribute vec4 aGlow; // facing x, facing z (0,0 = all round), size in metres, PAPI angle or REIL phase
attribute float aKind; // 0 steady (pilot-controlled), 1 PAPI, 2 REIL strobe
uniform float uOn, uTime, uViewport;
varying vec3 vColour;
varying float vAlpha;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * world;
  vec3 eye = cameraPosition - world.xyz;
  float flatDist = max(length(eye.xz), 0.5);
  vec2 toEye = eye.xz / flatDist;
  float facing = dot(aGlow.xy, aGlow.xy) > 0.0 ? smoothstep(-0.08, 0.3, dot(toEye, aGlow.xy)) : 1.0;
  float on = uOn;
  vec3 colour = color;
  if (aKind > 0.5 && aKind < 1.5) {
    // A PAPI box shows white above its setting angle and red below, over a narrow pink band.
    float elevation = atan(eye.y, flatDist);
    colour = mix(vec3(1.0, 0.07, 0.03), vec3(1.0, 0.94, 0.86), smoothstep(aGlow.w - 0.0012, aGlow.w + 0.0012, elevation));
    facing = smoothstep(0.9, 0.98, dot(toEye, aGlow.xy));
    on = 0.6 + 0.4 * uOn;
  } else if (aKind > 1.5) {
    on *= step(0.86, fract(uTime * 2.0 + aGlow.w));
  }
  float px = aGlow.z * projectionMatrix[1][1] * uViewport * 0.5 / max(-mv.z, 0.1);
  gl_PointSize = clamp(px * 2.6, 2.5, 46.0);
  vAlpha = on * facing * clamp(px * 1.6, 0.35, 1.0);
  vColour = colour;
  gl_Position = projectionMatrix * mv;
  if (vAlpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const GLOW_FRAGMENT = /* glsl */ `
varying vec3 vColour;
varying float vAlpha;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  float glow = 0.9 * exp(-r2 * 26.0) + 0.32 * exp(-r2 * 4.0);
  gl_FragColor = vec4(vColour * glow * vAlpha, 1.0);
}`;

// ---------------------------------------------------------------- fixtures

// Unit solids for the hundreds of posts, cones and lamp stems, stamped straight into the Mesher arrays
// (Mesher.box and Mesher.beam build a three.js geometry per call, far too slow for a thousand fence posts).
const TEMPLATES = new Map();
function template(key, make) {
  let t = TEMPLATES.get(key);
  if (!t) {
    const g = make().toNonIndexed();
    t = { p: g.attributes.position.array.slice(), n: g.attributes.normal.array.slice() };
    g.dispose();
    TEMPLATES.set(key, t);
  }
  return t;
}
// Posts and stems have no ends to see: the ground hides one and the other is a couple of pixels.
const POST = () => template('post', () => new THREE.CylinderGeometry(1, 1, 1, 3, 1, true));
const ROD = () => template('rod', () => new THREE.CylinderGeometry(1, 1, 1, 5, 1, true));
const CONE = () => template('cone', () => new THREE.CylinderGeometry(0.185, 1, 1, 9, 1, true));
const GLOBE = () => template('globe', () => new THREE.CylinderGeometry(0.69, 1, 1, 6));
const BOX = () => template('box', () => new THREE.BoxGeometry(1, 1, 1));

/** Append a unit template scaled by (sx, sy, sz), turned by yaw about +y and centred at (x, y, z). */
function stamp(m, t, x, y, z, sx, sy, sz, shade, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i < t.p.length; i += 3) {
    const px = t.p[i] * sx, py = t.p[i + 1] * sy, pz = t.p[i + 2] * sz;
    m.p.push(x + c * px + s * pz, y + py, z - s * px + c * pz);
    let nx = t.n[i] / sx, ny = t.n[i + 1] / sy, nz = t.n[i + 2] / sz;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    m.n.push(c * nx + s * nz, ny, -s * nx + c * nz);
    m.c.push(shade[0], shade[1], shade[2]);
  }
}

const GALV = [0.55, 0.56, 0.54], STEM = [0.78, 0.66, 0.16], GLASS = { white: [0.86, 0.86, 0.8], green: [0.25, 0.7, 0.35],
  blue: [0.18, 0.32, 0.82], red: [0.75, 0.16, 0.12], yellow: [0.86, 0.72, 0.2] };
const LAMP = { white: [1, 0.9, 0.72], green: [0.25, 1, 0.45], red: [1, 0.12, 0.06], blue: [0.22, 0.38, 1], strobe: [0.92, 0.95, 1] };

/** All airfield lamps: [x, z, height, glow colour, fixture glass, facing, size, kind, extra]. Pure. */
export function lampPlan() {
  const lamps = [];
  const { edgeLights, thresholdLights, reil, papi } = RUNWAY;
  const step = (MAIN.length - 2 * edgeLights.first) / (edgeLights.count - 1);
  for (let k = 0; k < edgeLights.count; k++) {
    for (const side of [-1, 1]) {
      const [x, z] = MAIN.at(edgeLights.first + k * step, side * edgeLights.offset);
      lamps.push({ x, z, y: 0.36, glow: LAMP.white, glass: GLASS.white, facing: [0, 0], size: 0.55, kind: 0 });
    }
  }
  for (const [from, to] of [['14', '32'], ['32', '14']]) {
    const f = runwayFrame(from, to);
    for (const o of thresholdLights.offsets) {
      for (const side of [-1, 1]) {
        const [x, z] = f.at(thresholdLights.s, side * o);
        // Green toward the approach, red toward the runway.
        lamps.push({ x, z, y: 0.36, glow: LAMP.green, glass: GLASS.green, facing: [-f.f[0], -f.f[1]], size: 0.6, kind: 0 });
        lamps.push({ x, z, y: 0.37, glow: LAMP.red, glass: null, facing: [f.f[0], f.f[1]], size: 0.5, kind: 0 });
      }
    }
    for (const side of [-1, 1]) {
      const [x, z] = f.at(reil.s, side * reil.offset);
      lamps.push({ x, z, y: 0.75, glow: LAMP.strobe, glass: null, facing: [-f.f[0], -f.f[1]], size: 1.4, kind: 2, extra: side > 0 ? 0 : 0.04, reil: true });
    }
    const p = papi[from];
    const angles = [0.5, 0.17, -0.17, -0.5].map((d) => ((p.glide + d) * Math.PI) / 180);
    for (const [i, [x, z]] of p.units.entries()) {
      lamps.push({ x, z, y: 0.62, glow: LAMP.white, glass: null, facing: [-f.f[0], -f.f[1]], size: 1.1, kind: 1, extra: angles[i], papi: true });
    }
  }
  for (const id of ['A', 'N', 'M']) {
    const tw = byId[id];
    for (const [x, z] of edgeLightPoints(tw.pts, tw.width / 2 + 0.9)) {
      lamps.push({ x, z, y: 0.3, glow: LAMP.blue, glass: GLASS.blue, facing: [0, 0], size: 0.45, kind: 0, taxiway: id });
    }
  }
  return lamps;
}

/** MITL positions along both edges of a taxiway: at bends and at most 60 m apart, not on other pavement. */
function edgeLightPoints(pts, offset) {
  const out = [];
  for (const side of [-1, 1]) {
    const line = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / len) * offset * side, p[1] + ((b[0] - a[0]) / len) * offset * side];
    });
    let last = null;
    const put = (x, z) => {
      if (last && Math.hypot(x - last[0], z - last[1]) < 12) return;
      if (onPavement(x, z, 0.4)) return;
      out.push([x, z]);
      last = [x, z];
    };
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 60));
      for (let k = 0; k < n; k++) put(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
    }
    put(...line[line.length - 1]);
  }
  return out;
}

/** Turf runway edge and displaced-threshold cones. Pure. */
export function conePlan() {
  const f = runwayFrame('2', '20', TURF), cones = [];
  const n = Math.floor(f.length / TURF_CONES.spacing);
  for (let k = 0; k <= n; k++) for (const side of [-1, 1]) cones.push(f.at(k * TURF_CONES.spacing, side * TURF_CONES.offset));
  for (const [from, to] of [['2', '20'], ['20', '2']]) {
    const g = runwayFrame(from, to, TURF);
    for (const o of TURF_CONES.displaced) for (const side of [-1, 1]) cones.push(g.at(TURF.displaced[from], side * o));
  }
  return cones;
}

/** Fence posts along the property line with gaps at gates and road crossings. Pure. */
export function fencePlan(roads = []) {
  const openings = GATES.map((g) => ({ ...g }));
  const [x0, z0, x1, z1] = bbox(FENCE);
  roads = roads.filter((r) => r.pts?.some(([x, z]) => x > x0 - 400 && x < x1 + 400 && z > z0 - 400 && z < z1 + 400));
  for (let i = 0; i + 1 < FENCE.length; i++) {
    const a = FENCE[i], b = FENCE[i + 1];
    for (const road of roads) {
      const pts = road.pts ?? [];
      for (let j = 0; j + 1 < pts.length; j++) {
        const hit = segmentHit(a, b, pts[j], pts[j + 1]);
        if (!hit) continue;
        if (openings.some((g) => Math.hypot(g.at[0] - hit[0], g.at[1] - hit[1]) < 20)) continue;
        openings.push({ at: hit, width: (road.width ?? 6) + 2, kind: 'open', road: road.id });
      }
    }
  }
  // Snap every opening to the fence line; gates on other (field) fences are left out.
  for (const g of openings) {
    let best = null;
    for (let i = 0; i + 1 < FENCE.length; i++) {
      const q = nearestOn([FENCE[i], FENCE[i + 1]], ...g.at);
      if (!best || q.d < best.d) best = { ...q, i };
    }
    Object.assign(g, { segment: best.i, point: best.p, dir: best.dir, offset: best.d });
  }
  const onLine = openings.filter((g) => g.offset < 30);
  openings.length = 0;
  openings.push(...onLine);
  const posts = [], spans = [];
  for (let i = 0; i + 1 < FENCE.length; i++) {
    const a = FENCE[i], b = FENCE[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cuts = openings.filter((g) => g.segment === i).map((g) => {
      const s = Math.hypot(g.point[0] - a[0], g.point[1] - a[1]);
      return [s - g.width / 2, s + g.width / 2];
    });
    const n = Math.ceil(len / 4.6);
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const s = (len * k) / n;
      const cut = cuts.find(([c0, c1]) => s > c0 - 0.01 && s < c1 + 0.01);
      if (cut) {
        prev = null;
        continue;
      }
      const p = [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len];
      posts.push({ at: p, corner: k === 0 });
      if (prev) spans.push([prev, p]);
      prev = p;
    }
    // Close each cut with a stout post on either side.
    for (const [c0, c1] of cuts) {
      for (const s of [c0, c1]) {
        if (s > 0 && s < len) posts.push({ at: [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len], corner: true });
      }
    }
  }
  return { posts, spans, openings };
}

function segmentHit(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}

// ---------------------------------------------------------------- view

/** Builds the airfield; the group stays empty unless the playable map covers both runway ends (or options.force). */
export function buildAirportGround(world, options = {}) {
  const group = new THREE.Group();
  group.name = 'airport-ground';
  const disposables = [];
  const stats = { triangles: 0, lamps: 0, posts: 0, signs: 0 };
  const glow = { material: null };
  const view = { group, active: false, stats, update, dispose };
  // Everything but the lamps, which carry further than the haze lets the ground show.
  const field = new THREE.Group();
  field.name = 'Airfield';
  const ends = Object.values(RUNWAY.ends);
  view.active = !!options.force || ends.every(([x, z]) => world.inBounds?.(x, z));
  if (!view.active) return view;
  group.position.set(ORIGIN[0], 0, ORIGIN[1]);
  group.add(field);
  // Bare earth: no road bridges cross the airfield, and it is the surface the terrain mesh draws.
  const sample = world.terrainHeightAt ? (x, z) => world.terrainHeightAt(x, z) : (x, z) => world.heightAt?.(x, z);
  const heightAt = (x, z) => {
    const h = sample(x, z);
    return Number.isFinite(h) ? h : ARP.y;
  };
  const uniforms = options.uniforms ?? {};
  const anisotropy = options.anisotropy ?? 8;
  const own = (x) => {
    if (x) disposables.push(x);
    return x;
  };
  const add = (geometry, material, name, order = 0) => {
    const mesh = new THREE.Mesh(own(geometry), own(material));
    mesh.name = name;
    mesh.renderOrder = order;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    field.add(mesh);
    stats.triangles += geometry.attributes.position.count / 3;
    return mesh;
  };

  // Paving, markings and the worn verge round them.
  const paving = buildPaving({ heightAt, road: options.road, roads: world.course?.roads ?? [], tieDowns: TIE_DOWNS });
  own(paving);
  for (const mesh of [paving.mesh, paving.verge]) {
    mesh.updateMatrix();
    field.add(mesh);
  }
  stats.triangles += paving.triangles;

  // Fixtures: light stems and globes, PAPI and REIL boxes, cones, sign frames, fence posts and gates.
  const m = new Mesher();
  const local = (x, z) => [x - ORIGIN[0], z - ORIGIN[1]];
  const lamps = lampPlan();
  stats.lamps = lamps.length;
  for (const lamp of lamps) {
    const g = heightAt(lamp.x, lamp.z), [x, z] = local(lamp.x, lamp.z);
    if (lamp.glass) {
      stamp(m, ROD(), x, g + (lamp.y - 0.08) / 2, z, 0.026, lamp.y - 0.08, 0.026, STEM);
      stamp(m, GLOBE(), x, g + lamp.y - 0.02, z, 0.065, 0.14, 0.065, lamp.glass);
    } else if (lamp.papi) {
      const yaw = Math.atan2(lamp.facing[0], lamp.facing[1]);
      m.box(1.3, 0.12, 1.0, x, g + 0.06, z, [0.62, 0.61, 0.58], 0, yaw);
      for (const s of [-0.42, 0.42]) m.beam([x + Math.cos(yaw) * s, g + 0.1, z - Math.sin(yaw) * s], [x + Math.cos(yaw) * s, g + 0.42, z - Math.sin(yaw) * s], 0.04, 0.04, GALV, 5);
      m.box(1.05, 0.36, 0.62, x, g + lamp.y, z, [0.78, 0.78, 0.74], -0.05, yaw);
      m.box(0.9, 0.2, 0.04, x + lamp.facing[0] * 0.32, g + lamp.y, z + lamp.facing[1] * 0.32, [0.12, 0.1, 0.1], 0, yaw);
    } else if (lamp.reil) {
      const yaw = Math.atan2(lamp.facing[0], lamp.facing[1]);
      m.beam([x, g, z], [x, g + lamp.y - 0.15, z], 0.05, 0.05, GALV, 6);
      m.box(0.34, 0.3, 0.42, x, g + lamp.y, z, [0.86, 0.84, 0.78], 0, yaw);
      m.box(0.24, 0.2, 0.03, x + lamp.facing[0] * 0.21, g + lamp.y, z + lamp.facing[1] * 0.21, [0.2, 0.22, 0.25], 0, yaw);
    }
  }
  for (const [cx, cz] of conePlan()) {
    const g = heightAt(cx, cz), [x, z] = local(cx, cz);
    stamp(m, CONE(), x, g + 0.31, z, 0.27, 0.62, 0.27, [0.93, 0.66, 0.08]);
  }
  const fence = fencePlan(world.course?.roads ?? []);
  stats.posts = fence.posts.length;
  // Power and lighting cabinets out on the field, each on its concrete pad.
  for (const [cx, cz, bearing] of CABINETS) {
    const g = heightAt(cx, cz), [x, z] = local(cx, cz), yaw = Math.PI - (bearing * Math.PI) / 180;
    stamp(m, BOX(), x, g + 0.03, z, 1.3, 0.2, 2.3, [0.6, 0.585, 0.54], yaw);
    stamp(m, BOX(), x, g + 0.62, z, 0.75, 1.0, 1.25, [0.29, 0.35, 0.28], yaw);
    stamp(m, BOX(), x, g + 1.135, z, 0.83, 0.05, 1.33, [0.24, 0.29, 0.23], yaw);
  }
  for (const gate of fence.openings) {
    if (gate.kind !== 'tube') continue;
    // A galvanised farm gate swung open against the fence from its hinge post.
    const [hx, hz] = [gate.point[0] - (gate.dir[0] * gate.width) / 2, gate.point[1] - (gate.dir[1] * gate.width) / 2];
    const open = [gate.dir[0] * Math.cos(1.25) - gate.dir[1] * Math.sin(1.25), gate.dir[0] * Math.sin(1.25) + gate.dir[1] * Math.cos(1.25)];
    const g = heightAt(hx, hz), [x, z] = local(hx, hz), w = gate.width - 0.3;
    for (let k = 0; k < 5; k++) {
      const y = g + 0.25 + k * 0.26;
      m.beam([x, y, z], [x + open[0] * w, y, z + open[1] * w], 0.022, 0.022, GALV, 5);
    }
    for (const s of [0.05, w]) m.beam([x + open[0] * s, g + 0.2, z + open[1] * s], [x + open[0] * s, g + 1.3, z + open[1] * s], 0.024, 0.024, GALV, 5);
    m.beam([x + open[0] * 0.05, g + 0.25, z + open[1] * 0.05], [x + open[0] * w * 0.55, g + 1.29, z + open[1] * w * 0.55], 0.018, 0.018, GALV, 5);
  }

  // Hold-position signs: red mandatory face toward the taxiing pilot, the taxiway location sign on the back.
  const faces = [];
  const signs = HOLDS.map((hold) => {
    const d = holdDirection(hold), w = byId[hold.taxiway].width;
    const left = [d[1], -d[0]];
    const at = [hold.at[0] - d[0] * 3 + left[0] * (w / 2 + 3.2), hold.at[1] - d[1] * 3 + left[1] * (w / 2 + 3.2)];
    const front = faces.push({ kind: 'hold', text: holdInscription(hold) }) - 1;
    const back = faces.push({ kind: 'location', text: hold.taxiway }) - 1;
    return { at, facing: [-d[0], -d[1]], front, back };
  });
  stats.signs = signs.length;
  const signTexture = canvasTexture(512, SIGN_SLOT[1] * Math.ceil(faces.length / 2), signPainter(faces), anisotropy, false);
  const sp = [], suv = [], sn = [];
  const slotUv = (k, u, v) => {
    const H = SIGN_SLOT[1] * Math.ceil(faces.length / 2);
    return [((k % 2) * SIGN_SLOT[0] + u * SIGN_SLOT[0]) / 512, 1 - (Math.floor(k / 2) * SIGN_SLOT[1] + v * SIGN_SLOT[1]) / H];
  };
  for (const sign of signs) {
    const g = heightAt(...sign.at), [x, z] = local(...sign.at);
    const [fx, fz] = sign.facing, rx = -fz, rz = fx; // right as seen by the reader facing -facing
    const W = 1.6, H = 0.46, D = 0.22, y0 = g + 0.32;
    for (const s of [-0.55, 0.55]) m.beam([x + rx * s, g, z + rz * s], [x + rx * s, y0, z + rz * s], 0.035, 0.035, GALV, 5);
    m.box(W + 0.04, H + 0.04, D - 0.02, x, y0 + H / 2, z, [0.15, 0.15, 0.15], 0, Math.atan2(fx, fz));
    for (const [k, sgn] of [[sign.front, 1], [sign.back, -1]]) {
      const cx = x + fx * sgn * (D / 2), cz = z + fz * sgn * (D / 2);
      // Seen from the front of this face, its right-hand direction is -sgn * (rx, rz) for the reader.
      const ux = -sgn * rx, uz = -sgn * rz;
      const quad = [[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]];
      const pts = quad.map(([u, v]) => [cx + ux * u, y0 + v, cz + uz * u]);
      const uvs = quad.map(([u, v]) => slotUv(k, u / W + 0.5, 1 - v / H));
      for (const i of [0, 1, 2, 0, 2, 3]) {
        sp.push(...pts[i]);
        suv.push(...uvs[i]);
        sn.push(fx * sgn, 0, fz * sgn);
      }
    }
  }
  if (signTexture) {
    own(signTexture);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2));
    sg.computeBoundingSphere();
    const sm = new THREE.MeshLambertMaterial({ map: signTexture, emissive: 0xffffff, emissiveMap: signTexture, emissiveIntensity: 0.05 });
    sm.name = 'airfield-signs';
    glow.signs = sm;
    add(sg, sm, 'Hold position and taxiway signs');
  }
  const fixtures = new THREE.Mesh(own(m.build()), own(new THREE.MeshLambertMaterial({ vertexColors: true })));
  fixtures.name = 'Airfield lights, cones and signs';
  fixtures.matrixAutoUpdate = false;
  field.add(fixtures);
  stats.triangles += fixtures.geometry.attributes.position.count / 3;

  // The property-line fence, 4.6 km of it: posts and four strands of barbed wire, in order round the field (down one side
  // of the runway and back up the other) so that only the run beside you is drawn. A post is a tenth of a pixel wide at FENCE_RANGE, and the wire has faded out by then
  // rather than drawing a dark band on the horizon.
  const stretches = new Map();
  const stretch = (at) => {
    const [u, v] = MAIN.local(...at), along = Math.floor(u / 100) + 100, key = v < 0 ? along : 1000 - along;
    if (!stretches.has(key)) stretches.set(key, { posts: [], spans: [] });
    return stretches.get(key);
  };
  for (const post of fence.posts) stretch(post.at).posts.push(post);
  for (const span of fence.spans) stretch(span[0]).spans.push(span);
  const posts = new Mesher(), wire = [], postRuns = [], wireRuns = [];
  for (const [, part] of [...stretches].sort((a, b) => a[0] - b[0])) {
    const p0 = posts.p.length / 3, w0 = wire.length / 3;
    for (const post of part.posts) {
      const g = heightAt(...post.at), [x, z] = local(...post.at);
      if (post.corner) stamp(posts, ROD(), x, g + 0.72, z, 0.078, 1.65, 0.078, [0.36, 0.31, 0.24]);
      else stamp(posts, POST(), x, g + 0.62, z, 0.03, 1.32, 0.03, [0.16, 0.24, 0.17], x * 1.7 + z);
    }
    for (const [a, b] of part.spans) {
      const ga = heightAt(...a), gb = heightAt(...b), [ax, az] = local(...a), [bx, bz] = local(...b);
      for (const y of [0.42, 0.68, 0.94, 1.2]) wire.push(ax, ga + y, az, bx, gb + y, bz);
    }
    if (posts.p.length / 3 > p0) postRuns.push({ start: p0, count: posts.p.length / 3 - p0 });
    if (wire.length / 3 > w0) wireRuns.push({ start: w0, count: wire.length / 3 - w0 });
  }
  const wireMaterial = own(new THREE.LineBasicMaterial({ color: 0x4a4843, transparent: true, opacity: 0.75, depthWrite: false }));
  wireMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWireDepth;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWireDepth = -mvPosition.z;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWireDepth;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n  diffuseColor.a *= clamp(14.0 / max(vWireDepth, 1.0), 0.0, 1.0) * (1.0 - smoothstep(60.0, ${FENCE_RANGE.toFixed(1)}, vWireDepth));`);
  };
  wireMaterial.customProgramCacheKey = () => 'airfield-fence-wire';
  const postMesh = new THREE.Mesh(own(posts.build()), fixtures.material);
  postMesh.name = 'Property-line fence posts';
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  wg.computeBoundingSphere();
  const wires = new THREE.LineSegments(own(wg), wireMaterial);
  wires.name = 'Property-line fence wire';
  postMesh.matrixAutoUpdate = wires.matrixAutoUpdate = false;
  field.add(postMesh, wires);
  stats.triangles += postMesh.geometry.attributes.position.count / 3;
  const inReach = [
    nearRun(postMesh, postRuns, FENCE_RANGE, ...ORIGIN),
    nearRun(wires, wireRuns, FENCE_RANGE, ...ORIGIN),
    // Lights, cones and signs are under a pixel from here on; the lamps' own glow points carry on.
    nearRun(fixtures, [{ start: 0, count: fixtures.geometry.attributes.position.count }], FIXTURE_RANGE, ...ORIGIN),
  ];

  // Lamp glows.
  const gp = [], gc = [], gg = [], gk = [];
  for (const lamp of lamps) {
    const [x, z] = local(lamp.x, lamp.z);
    gp.push(x, heightAt(lamp.x, lamp.z) + lamp.y, z);
    gc.push(...lamp.glow);
    gg.push(lamp.facing[0], lamp.facing[1], lamp.size, lamp.extra ?? 0);
    gk.push(lamp.kind);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  pg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  pg.setAttribute('aGlow', new THREE.Float32BufferAttribute(gg, 4));
  pg.setAttribute('aKind', new THREE.Float32BufferAttribute(gk, 1));
  pg.computeBoundingSphere();
  glow.material = own(new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uViewport: { value: 800 } },
    vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  const points = new THREE.Points(own(pg), glow.material);
  points.name = 'Airfield lamps';
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.matrixAutoUpdate = false;
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(size);
    glow.material.uniforms.uViewport.value = size.y;
  };
  group.add(points);

  // N5807R at home in bay 2 of the row hangar, nose out, on the bay floor slab (the highest ground under the hangar,
  // as airport-buildings-view.js lays it). The player boards it there (municipal-ramp.js); river-air.js hides it in flight.
  const family = FLEET.find((spec) => spec.id === 'sky');
  const row = buildingById(FAMILY_HANGAR.building);
  let plane = null, bay = null;
  const bayLamp = { value: 0.06 };
  if (family && row && options.familyPlane !== false) {
    plane = aircraft(family, true);
    plane.root.name = FAMILY_PLANE;
    plane.root.userData.registration = family.name;
    const [x, z] = FAMILY_HANGAR.parked;
    const floor = Math.max(...[...rectangle(row), row.at].map(([px, pz]) => heightAt(px, pz)));
    plane.root.position.set(x - ORIGIN[0], floor + 0.07, z - ORIGIN[1]);
    plane.root.rotation.y = -(FAMILY_HANGAR.heading * Math.PI) / 180;
    // The bay's strip lights keep the livery readable after dark.
    const paint = plane.body.material;
    paint.onBeforeCompile = (shader) => {
      shader.uniforms.uBayLamp = bayLamp;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBayLamp;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uBayLamp;');
    };
    paint.customProgramCacheKey = () => 'airport-ground-family-plane';
    plane.update(0, 0, 0, true);
    plane.root.traverse((o) => {
      own(o.geometry);
      own(o.material);
    });
    // Its own group, so culling the bay never touches the visibility river-air.js sets on the plane.
    bay = new THREE.Group();
    bay.name = 'Family bay';
    bay.add(plane.root);
    field.add(bay);
    view.familyPlane = plane.root;
  }
  group.updateMatrixWorld(true);

  function update(camera, time = 0) {
    if (!view.active) return;
    const night = uniforms.uNight?.value ?? 0, rain = uniforms.uRain?.value ?? 0;
    const eye = camera?.position, density = uniforms.uFogDensity?.value ?? 0.00088;
    if (eye) field.visible = !beyondHaze(eye, ORIGIN[0], ARP.y, ORIGIN[1], REACH, density);
    if (eye && field.visible) {
      paving.update(eye);
      for (const near of inReach) near(eye);
    }
    if (eye && bay) {
      // Three walls and a roof hide it from everywhere but the door's side, and past 420 m it is a speck.
      const b = (FAMILY_HANGAR.heading * Math.PI) / 180, dx = eye.x - FAMILY_HANGAR.parked[0], dz = eye.z - FAMILY_HANGAR.parked[1];
      bay.visible = !plane.root.visible || (dx * Math.sin(b) - dz * Math.cos(b) > -7 && dx * dx + dz * dz < 420 * 420);
    }
    if (field.visible && bay?.visible && plane.root.visible) {
      bayLamp.value = 0.06 + 0.42 * night;
      plane.update(0, 0, night, true, time);
    }
    // Pilot-controlled lighting: on through dusk and night, and in rain (low ceilings).
    const on = Math.max(THREE.MathUtils.smoothstep(night, 0.03, 0.3), rain > 0.24 ? 1 : 0);
    // Pilots pick the field out from 5 km on a clear night, less in rain; by day only the PAPI shows, close in.
    if (eye) points.visible = Math.hypot(eye.x - ORIGIN[0], eye.z - ORIGIN[1]) - REACH < (on > 0.01 ? 4.4 / density : 1800);
    glow.material.uniforms.uOn.value = on;
    glow.material.uniforms.uTime.value = time;
    if (glow.signs) glow.signs.emissiveIntensity = 0.04 + 0.75 * on;
  }
  function dispose() {
    for (const d of disposables) d.dispose?.();
    disposables.length = 0;
    group.clear();
  }
  return view;
}
