// Airfield surfaces of Chillicothe Municipal Airport (airport-ground-layout.js): concrete runway 14/32 with its
// non-precision paint, taxiway A (asphalt, concrete end connectors), connectors N, M and the 2/20 crossing, both
// concrete aprons, hangar taxilanes, hold lines and hold signs, MIRL, threshold lights, REIL, PAPI, blue taxiway
// lights, turf-runway cones and the property-line farm fence with its gates. Buildings, beacon, wind cone, fuel,
// RCAG, light poles and tie-downs belong to airport-buildings-*.js.
//
//   const airfield = buildAirportGround(world, { uniforms: tex.weatherUniforms, anisotropy });
//   scene.add(airfield.group);  ...  airfield.update(camera, time);  ...  airfield.dispose();
//
// Surfaces are draped on world.heightAt over a 4 m grid and cut against each other so no two pavements overlap.
// Everything is static and merged by material: three paving draws, two paint draws, one fixture draw, sign faces,
// fence wire and one point draw for every lamp (PAPI colour and REIL flashes are computed on the GPU).

import * as THREE from 'three';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { Mesher } from './vehicles-view.js';
import { aircraft, FLEET } from './airshow-fleet.js';
import { byId as buildingById, rectangle } from './airport-buildings-data.js';
import {
  APRON_TAXILANE, APRONS, ARP, FAMILY_HANGAR, FAMILY_PLANE, FENCE, GATES, HOLDS, RUNWAY, TAXIWAYS, TURF, TURF_CONES, runwayFrame,
} from './airport-ground-layout.js';

const ORIGIN = [ARP.x, ARP.z];
const CELL = 4;
const LIFT = { paving: 0.05, paint: 0.062 };
const MAIN = runwayFrame('14', '32');
const HALF = RUNWAY.width / 2;

// ---------------------------------------------------------------- planar geometry

/** Keep the part of a polygon with nx*x + nz*z <= d. */
function clip(poly, nx, nz, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = nx * a[0] + nz * a[1] - d, db = nx * b[0] + nz * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

export function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

function bbox(poly) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of poly) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return [x0, z0, x1, z1];
}

/** A convex region as inward half-planes, with its bounding box. */
function region(convex) {
  const cx = convex.reduce((s, p) => s + p[0], 0) / convex.length;
  const cz = convex.reduce((s, p) => s + p[1], 0) / convex.length;
  const planes = [];
  for (let i = 0; i < convex.length; i++) {
    const a = convex[i], b = convex[(i + 1) % convex.length];
    let nx = b[1] - a[1], nz = a[0] - b[0];
    const len = Math.hypot(nx, nz);
    if (len < 1e-9) continue;
    nx /= len;
    nz /= len;
    let d = nx * a[0] + nz * a[1];
    if (nx * cx + nz * cz > d) {
      nx = -nx;
      nz = -nz;
      d = -d;
    }
    planes.push([nx, nz, d]);
  }
  return { planes, box: bbox(convex) };
}

const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Convex pieces of a convex polygon outside a convex region. */
function subtract(poly, r) {
  if (!overlaps(bbox(poly), r.box)) return [poly];
  const out = [];
  let rest = poly;
  for (const [nx, nz, d] of r.planes) {
    const outside = clip(rest, -nx, -nz, -d);
    if (outside.length >= 3 && Math.abs(area(outside)) > 1e-4) out.push(outside);
    rest = clip(rest, nx, nz, d);
    if (rest.length < 3) break;
  }
  return out;
}

function subtractAll(polys, regions) {
  let pieces = polys;
  for (const r of regions) pieces = pieces.flatMap((p) => subtract(p, r));
  return pieces;
}

/** Simple polygon to triangles (convex pieces). */
function triangles(poly) {
  if (poly.length === 3) return [poly];
  const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
  return THREE.ShapeUtils.triangulateShape(contour, []).map((t) => t.map((i) => poly[i]));
}

/** Segment quads and joint discs of a polyline of the given width, all convex. */
export function ribbon(pts, width, { joints = true } = {}) {
  const h = width / 2, out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const nx = (-(bz - az) / len) * h, nz = ((bx - ax) / len) * h;
    out.push([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]);
  }
  if (joints) {
    for (let i = 1; i + 1 < pts.length; i++) {
      const disc = [];
      for (let k = 0; k < 12; k++) disc.push([pts[i][0] + Math.cos((k * Math.PI) / 6) * h, pts[i][1] + Math.sin((k * Math.PI) / 6) * h]);
      out.push(disc);
    }
  }
  return out;
}

/** Nearest point on a polyline: segment index, parameter, point, unit direction and distance. */
export function nearestOn(pts, x, z) {
  let best = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) {
      const l = Math.sqrt(l2) || 1;
      best = { i, t, p: [px, pz], dir: [dx / l, dz / l], d };
    }
  }
  return best;
}

/** Split a polyline at the projection of a point: [before, after]. */
function splitAt(pts, x, z) {
  const { i, p } = nearestOn(pts, x, z);
  return [[...pts.slice(0, i + 1), p], [p, ...pts.slice(i + 1)]];
}

export function inside(poly, x, z) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

// ---------------------------------------------------------------- pavement plan

const byId = Object.fromEntries(TAXIWAYS.map((t) => [t.id, t]));
const holdAt = (id) => HOLDS.find((h) => h.id === id).at;

/** Every paved surface as convex pieces, by material, cut so no two overlap. Pure: used by the view and tests. */
export function pavementPlan() {
  const runway = [MAIN.at(0, -HALF), MAIN.at(MAIN.length, -HALF), MAIN.at(MAIN.length, HALF), MAIN.at(0, HALF)];
  const A = byId.A;
  // Taxiway A is asphalt between the two runway holding positions and concrete from there to the runway ends.
  const [west, restA] = splitAt(A.pts, ...holdAt('H14'));
  const [middle, east] = splitAt(restA, ...holdAt('H32'));
  const concreteRibbons = [
    ...ribbon(west, A.width), ...ribbon(east, A.width),
    ...['N', 'M', 'X'].flatMap((id) => ribbon(byId[id].pts, byId[id].width)),
  ];
  const aprons = APRONS.flatMap((a) => triangles(a.poly));
  const asphalt = [...ribbon(middle, A.width), ...['TL1', 'TL2'].flatMap((id) => ribbon(byId[id].pts, byId[id].width))];
  const top = [region(runway)];
  const concrete = subtractAll([...concreteRibbons, ...aprons], top);
  const solid = [...top, ...concreteRibbons.map(region), ...aprons.map(region)];
  return { runway: [runway], concrete, asphalt: subtractAll(asphalt, solid) };
}

/** True where (x, z) is on any paved surface (runway, taxiways, aprons), with a margin in metres. */
export function onPavement(x, z, margin = 0) {
  const [s, t] = MAIN.local(x, z);
  if (s >= -margin && s <= MAIN.length + margin && Math.abs(t) <= HALF + margin) return true;
  for (const a of APRONS) if (inside(a.poly, x, z)) return true;
  for (const tw of TAXIWAYS) if (nearestOn(tw.pts, x, z).d <= tw.width / 2 + margin) return true;
  return false;
}

// ---------------------------------------------------------------- draped surfaces

const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/** Draped triangles: world-space polygons in, local positions, uvs and colours out. */
class Drape {
  constructor(heightAt, lift, uvAt, colourAt) {
    Object.assign(this, { heightAt, lift, uvAt, colourAt, p: [], uv: [], c: [] });
  }
  vertex([x, z]) {
    this.p.push(x - ORIGIN[0], this.heightAt(x, z) + this.lift, z - ORIGIN[1]);
    const uv = this.uvAt(x, z);
    this.uv.push(uv[0], uv[1]);
    const c = this.colourAt(x, z);
    this.c.push(c[0], c[1], c[2]);
  }
  tri(a, b, c) {
    const cross = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    if (Math.abs(cross) < 1e-7) return;
    if (cross < 0) [b, c] = [c, b];
    this.vertex(a);
    this.vertex(b);
    this.vertex(c);
  }
  /** A convex polygon, cut to the grid so it follows the ground. */
  convex(poly, cell = CELL) {
    const [x0, z0, x1, z1] = bbox(poly);
    for (let gx = Math.floor(x0 / cell); gx * cell < x1; gx++) {
      for (let gz = Math.floor(z0 / cell); gz * cell < z1; gz++) {
        let p = clip(poly, 1, 0, (gx + 1) * cell);
        p = clip(p, -1, 0, -gx * cell);
        p = clip(p, 0, 1, (gz + 1) * cell);
        p = clip(p, 0, -1, -gz * cell);
        for (let i = 1; i + 1 < p.length; i++) this.tri(p[0], p[i], p[i + 1]);
      }
    }
  }
  /** A strip from a to b, `width` wide, offset `side` metres to the right of the line. */
  strip(a, b, width, side = 0) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) return;
    const rx = -(b[1] - a[1]) / len, rz = (b[0] - a[0]) / len;
    const o0 = side - width / 2, o1 = side + width / 2;
    this.convex([
      [a[0] + rx * o0, a[1] + rz * o0], [b[0] + rx * o0, b[1] + rz * o0],
      [b[0] + rx * o1, b[1] + rz * o1], [a[0] + rx * o1, a[1] + rz * o1],
    ]);
  }
  get triangles() { return this.p.length / 9; }
  geometry() {
    const g = new THREE.BufferGeometry();
    const n = new Float32Array(this.p.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// UV frames: the runway texture runs along the runway, apron and asphalt tiles are square to the runway axis.
const RUNWAY_TILE = 91.44, APRON_TILE = 30.48, ASPHALT_TILE = 24;
const runwayUv = (x, z) => {
  const [s, t] = MAIN.local(x, z);
  return [(t + HALF) / RUNWAY.width, s / RUNWAY_TILE];
};
const squareUv = (tile) => (x, z) => {
  const [s, t] = MAIN.local(x, z);
  return [t / tile, s / tile];
};
const tone = (base, amount) => (x, z) => {
  const v = 1 + amount * (vnoise(x / 41, z / 41) - 0.5) + amount * 0.5 * (vnoise(x / 9.3, z / 9.3) - 0.5);
  return [base[0] * v, base[1] * v, base[2] * v];
};

// ---------------------------------------------------------------- paint

const WHITE = [0.9, 0.9, 0.87], YELLOW = [0.86, 0.6, 0.12];

/** Runway paint in the frame of the end it serves (bars, centreline handled once along the whole runway). */
function runwayPaint(paint) {
  const { bars, centreline } = RUNWAY;
  for (const [from, to] of [['14', '32'], ['32', '14']]) {
    const f = runwayFrame(from, to);
    for (const o of bars.offsets) {
      for (const side of [-1, 1]) {
        paint.strip(f.at(bars.from, side * o), f.at(bars.from + bars.length, side * o), bars.width);
      }
    }
  }
  const stripe = (centreline.last - centreline.first - (centreline.count - 1) * 24.38) / centreline.count;
  const period = (centreline.last - centreline.first - stripe) / (centreline.count - 1);
  for (let i = 0; i < centreline.count; i++) {
    const s0 = centreline.first + i * period;
    paint.strip(MAIN.at(s0, 0), MAIN.at(s0 + stripe, 0), centreline.width);
  }
}

/** Hold-position marking: two solid and two dashed yellow lines, dashes on the runway side. */
function holdLines(paint, hold, dir, width) {
  const [hx, hz] = hold.at;
  const rx = -dir[1], rz = dir[0];
  for (let k = 0; k < 4; k++) {
    const u = (k - 1.5) * 0.6; // line centres 0.6 m apart, 0.3 m wide, 0.3 m gaps
    const cx = hx + dir[0] * u, cz = hz + dir[1] * u;
    const a = [cx - rx * width / 2, cz - rz * width / 2], b = [cx + rx * width / 2, cz + rz * width / 2];
    if (k < 2) paint.strip(a, b, 0.3);
    else {
      for (let d = 0; d < width - 0.3; d += 1.8) {
        const e = Math.min(d + 0.9, width);
        paint.strip([a[0] + rx * d, a[1] + rz * d], [a[0] + rx * e, a[1] + rz * e], 0.3);
      }
    }
  }
}

/** Direction along the taxiway at a hold, pointing at the runway it protects. */
export function holdDirection(hold) {
  const tw = byId[hold.taxiway];
  const { dir, p } = nearestOn(tw.pts, ...hold.at);
  const frame = hold.runway === '2/20' ? runwayFrame('2', '20', TURF) : MAIN;
  const [, t0] = frame.local(...p);
  const [, t1] = frame.local(p[0] + dir[0], p[1] + dir[1]);
  return Math.abs(t1) < Math.abs(t0) ? dir : [-dir[0], -dir[1]];
}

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

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

function speckle(ctx, w, h, amount, seed) {
  const r = rng(seed), img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (r() - 0.5) * amount + (r() < 0.012 ? -amount * 1.6 : 0);
    d[i] += v;
    d[i + 1] += v;
    d[i + 2] += v * 0.95;
  }
  ctx.putImageData(img, 0, 0);
}

function crack(ctx, r, x0, y0, x1, y1, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const n = 6 + Math.floor(r() * 6), jitter = Math.hypot(x1 - x0, y1 - y0) / 10;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    ctx.lineTo(x0 + (x1 - x0) * t + (i < n ? (r() - 0.5) * jitter : 0), y0 + (y1 - y0) * t + (i < n ? (r() - 0.5) * jitter : 0));
  }
  ctx.stroke();
}

/** Concrete slab texture: lanes x rows of panels with sawn joints, hairline cracks, stains and patches. */
function concretePainter({ cols, rows, base, spread, cracks, stains, patches, seed }) {
  return (ctx, w, h) => {
    const r = rng(seed), pw = w / cols, ph = h / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const v = (r() - 0.5) * spread;
        ctx.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v * 0.9})`;
        ctx.fillRect(i * pw, j * ph, pw + 1, ph + 1);
        // Soft trowel and curing variation inside the panel.
        const g = ctx.createLinearGradient(i * pw, j * ph, (i + 1) * pw, (j + 1) * ph);
        g.addColorStop(0, `rgba(255,255,250,${0.03 + r() * 0.04})`);
        g.addColorStop(1, `rgba(60,58,52,${0.02 + r() * 0.04})`);
        ctx.fillStyle = g;
        ctx.fillRect(i * pw, j * ph, pw, ph);
      }
    }
    for (let k = 0; k < stains; k++) {
      const x = r() * w, y = r() * h, s = (0.2 + r()) * pw * 0.35;
      const g = ctx.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, `rgba(48,44,38,${0.12 + r() * 0.16})`);
      g.addColorStop(1, 'rgba(48,44,38,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - s, y - s, 2 * s, 2 * s);
    }
    speckle(ctx, w, h, 13, seed + 1);
    for (let k = 0; k < patches; k++) {
      const i = Math.floor(r() * cols), j = Math.floor(r() * rows);
      const x = (i + 0.15 + r() * 0.5) * pw, y = (j + 0.6 + r() * 0.2) * ph, pwid = pw * (0.2 + r() * 0.25), phei = ph * (0.3 + r() * 0.3);
      ctx.fillStyle = `rgba(${base[0] + 12},${base[1] + 12},${base[2] + 8},0.9)`;
      ctx.fillRect(x, y, pwid, phei);
      ctx.strokeStyle = 'rgba(40,38,34,0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, y, pwid, phei);
    }
    // Sawn and sealed joints: a dark sealant bead with a light arris on one side.
    ctx.lineWidth = Math.max(1.4, w / 380);
    for (let i = 0; i <= cols; i++) {
      ctx.strokeStyle = 'rgba(52,50,46,0.72)';
      ctx.beginPath();
      ctx.moveTo(i * pw, 0);
      ctx.lineTo(i * pw, h);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,248,0.16)';
      ctx.beginPath();
      ctx.moveTo(i * pw + ctx.lineWidth, 0);
      ctx.lineTo(i * pw + ctx.lineWidth, h);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      ctx.strokeStyle = 'rgba(52,50,46,0.66)';
      ctx.beginPath();
      ctx.moveTo(0, j * ph);
      ctx.lineTo(w, j * ph);
      ctx.stroke();
    }
    for (let k = 0; k < cracks; k++) {
      const i = Math.floor(r() * cols), j = Math.floor(r() * rows), x = i * pw, y = j * ph;
      if (r() < 0.5) crack(ctx, r, x + r() * pw, y, x + r() * pw, y + ph, 1, 'rgba(46,44,40,0.4)');
      else crack(ctx, r, x, y + r() * ph, x + pw * (0.3 + r() * 0.7), y + (r() < 0.5 ? 0 : ph), 1, 'rgba(46,44,40,0.36)');
    }
    // Joint spalls filled with dark patching compound.
    for (let k = 0; k < patches * 3; k++) {
      const x = Math.round(r() * cols) * pw + (r() - 0.5) * 3, y = r() * h, s = 1.5 + r() * 2.5;
      ctx.fillStyle = 'rgba(38,37,36,0.6)';
      ctx.fillRect(x - s / 2, y, s, s * (1 + r() * 2));
    }
  };
}

/** Weathered asphalt: aggregate, ravelled light patches and black crack-sealant "tar snakes". */
function asphaltPainter(seed) {
  return (ctx, w, h) => {
    const r = rng(seed);
    ctx.fillStyle = 'rgb(84,86,88)';
    ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k++) {
      const x = r() * w, y = r() * h, s = (0.1 + r() * 0.3) * w;
      const g = ctx.createRadialGradient(x, y, 0, x, y, s);
      const light = r() < 0.6;
      g.addColorStop(0, light ? `rgba(150,150,148,${0.06 + r() * 0.1})` : `rgba(30,32,36,${0.05 + r() * 0.1})`);
      g.addColorStop(1, 'rgba(120,120,120,0)');
      ctx.fillStyle = g;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) ctx.fillRect(x - s + dx, y - s + dy, 2 * s, 2 * s);
    }
    speckle(ctx, w, h, 20, seed + 3);
    ctx.lineCap = 'round';
    for (let k = 0; k < 12; k++) {
      const vertical = r() < 0.65;
      const x0 = r() * w, y0 = r() * h, len = (0.25 + r() * 0.6) * h;
      ctx.lineWidth = 1.2 + r() * 1.3;
      ctx.strokeStyle = `rgba(16,16,18,${0.45 + r() * 0.3})`;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      let x = x0, y = y0;
      for (let i = 0; i < 14; i++) {
        if (vertical) {
          x += (r() - 0.5) * 9;
          y += len / 14;
        } else {
          x += len / 14;
          y += (r() - 0.5) * 9;
        }
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  };
}

/** Grey wear map for paint: chipped and traffic-worn, multiplied into the paint colour. */
function wearPainter(ctx, w, h) {
  const r = rng(77);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k++) {
    const x = r() * w, y = r() * h, s = 0.5 + r() * 2.4;
    ctx.fillStyle = `rgba(120,120,116,${0.25 + r() * 0.5})`;
    ctx.fillRect(x, y, s, s);
  }
  for (let k = 0; k < 10; k++) {
    const x = r() * w, y = r() * h, s = 18 + r() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, 'rgba(150,148,140,0.3)');
    g.addColorStop(1, 'rgba(150,148,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - s, y - s, 2 * s, 2 * s);
  }
  speckle(ctx, w, h, 22, 78);
}

// Runway designation numerals in metres (box 20 ft x 60 ft, y down from the top of the digit), drawn as strokes.
const N = RUNWAY.numerals;
const GLYPHS = (() => {
  const W = N.width, H = N.height, s = N.stroke / 2;
  return {
    1: [[[W * 0.62, s], [W * 0.62, H - s]], [[W * 0.62, s + 0.2], [W * 0.18, s + 2.3]]],
    2: [[[s, H * 0.17], [s, s], [W - s, s], [W - s, H * 0.4], [s, H - s], [W - s, H - s]]],
    3: [[[s, s], [W - s, s], [W * 0.38, H * 0.4]], [[W * 0.38, H * 0.4], [W - s, H * 0.52], [W - s, H * 0.82], [W * 0.62, H - s], [s, H - s], [s, H * 0.84]]],
    4: [[[W - s - 0.45, s], [W - s - 0.45, H - s]], [[W - s - 0.45, s], [s, H * 0.66]], [[s - 0.2, H * 0.66], [W - s + 0.3, H * 0.66]]],
  };
})();
const NUMERAL_SPAN = 2 * N.width + N.gap;
const NUMERAL_REGION = [Math.round((512 * NUMERAL_SPAN) / N.height), 512];

function numeralPainter(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const scale = NUMERAL_REGION[1] / N.height;
  for (const [k, text] of ['14', '32'].entries()) {
    ctx.save();
    ctx.translate(k * 512, 0);
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = N.stroke;
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'square';
    for (const [i, ch] of [...text].entries()) {
      ctx.save();
      ctx.translate(i * (N.width + N.gap), 0);
      for (const line of GLYPHS[ch]) {
        ctx.beginPath();
        ctx.moveTo(...line[0]);
        for (const p of line.slice(1)) ctx.lineTo(...p);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // Chip the paint so the alpha test leaves a worn edge.
  const r = rng(32), img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0 && r() < 0.05) d[i] = 0;
  ctx.putImageData(img, 0, 0);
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

function headlightUniforms(uniforms) {
  const out = {};
  for (const [k, v] of Object.entries(uniforms ?? {})) if (k.startsWith('uHeadlight')) out[k] = v;
  return Object.keys(out).length ? out : null;
}

/** Lambert paving that the vehicle headlights also reach (retro-reflective for paint). */
function pavingMaterial(map, uniforms, { retro = 0, offset = -2, alphaTest = 0, name } = {}) {
  const material = new THREE.MeshLambertMaterial({
    map, vertexColors: true, alphaTest, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset * 2,
  });
  material.name = name;
  const lamps = headlightUniforms(uniforms);
  if (!lamps) return material;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lamps);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFieldWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vFieldWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFieldWorld;\n${HEADLIGHT_GLSL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * headlightAt(vFieldWorld, vec3(0.0, 1.0, 0.0), ${retro.toFixed(2)});`);
  };
  material.customProgramCacheKey = () => `airfield-paving-${retro}`;
  return material;
}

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
const BOX = () => template('box', () => new THREE.BoxGeometry(1, 1, 1));
const ROD = () => template('rod', () => new THREE.CylinderGeometry(1, 1, 1, 6));
const CONE = () => template('cone', () => new THREE.CylinderGeometry(0.185, 1, 1, 10));
const GLOBE = () => template('globe', () => new THREE.CylinderGeometry(0.69, 1, 1, 7));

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
  const ends = Object.values(RUNWAY.ends);
  view.active = !!options.force || ends.every(([x, z]) => world.inBounds?.(x, z));
  if (!view.active) return view;
  group.position.set(ORIGIN[0], 0, ORIGIN[1]);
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
    group.add(mesh);
    stats.triangles += geometry.attributes.position.count / 3;
    return mesh;
  };

  // Paving.
  const plan = pavementPlan();
  const textures = {
    runway: own(canvasTexture(512, 2048, concretePainter({ cols: 6, rows: 20, base: [198, 197, 190], spread: 9, cracks: 14, stains: 10, patches: 3, seed: 1432 }), anisotropy)),
    concrete: own(canvasTexture(1024, 1024, concretePainter({ cols: 4, rows: 4, base: [184, 182, 174], spread: 16, cracks: 9, stains: 14, patches: 2, seed: 515 }), anisotropy)),
    asphalt: own(canvasTexture(512, 512, asphaltPainter(36), anisotropy)),
    wear: own(canvasTexture(256, 256, wearPainter, anisotropy)),
  };
  const runway = new Drape(heightAt, LIFT.paving, runwayUv, tone([1, 1, 1], 0.1));
  for (const p of plan.runway) runway.convex(p, 6);
  const concrete = new Drape(heightAt, LIFT.paving, squareUv(APRON_TILE), tone([0.97, 0.97, 0.96], 0.16));
  for (const p of plan.concrete) concrete.convex(p);
  const asphalt = new Drape(heightAt, LIFT.paving, squareUv(ASPHALT_TILE), tone([1, 1, 1], 0.18));
  for (const p of plan.asphalt) asphalt.convex(p);
  add(runway.geometry(), pavingMaterial(textures.runway, uniforms, { name: 'airfield-runway' }), 'Runway 14/32 concrete');
  add(concrete.geometry(), pavingMaterial(textures.concrete, uniforms, { name: 'airfield-concrete' }), 'Aprons and concrete connectors');
  add(asphalt.geometry(), pavingMaterial(textures.asphalt, uniforms, { name: 'airfield-asphalt' }), 'Taxiway A and hangar taxilanes');

  // Paint: white runway marks, yellow taxiway centrelines, taxilane and hold lines.
  const planarWear = (x, z) => [x / 7, z / 7];
  const white = new Drape(heightAt, LIFT.paint, planarWear, () => WHITE);
  runwayPaint(white);
  const yellow = new Drape(heightAt, LIFT.paint, planarWear, () => YELLOW);
  for (const id of ['A', 'N', 'M', 'TL1', 'TL2']) {
    const pts = byId[id].pts;
    for (let i = 0; i + 1 < pts.length; i++) yellow.strip(pts[i], pts[i + 1], 0.15);
  }
  for (let i = 0; i + 1 < APRON_TAXILANE.length; i++) yellow.strip(APRON_TAXILANE[i], APRON_TAXILANE[i + 1], 0.15);
  for (const hold of HOLDS) holdLines(yellow, hold, holdDirection(hold), byId[hold.taxiway].width);
  add(white.geometry(), pavingMaterial(textures.wear, uniforms, { retro: 0.6, offset: -3, name: 'airfield-paint-white' }), 'Runway markings', 1);
  add(yellow.geometry(), pavingMaterial(textures.wear, uniforms, { retro: 0.5, offset: -3, name: 'airfield-paint-yellow' }), 'Taxiway markings', 1);

  // Designation numerals as alpha-tested decals.
  const numerals = canvasTexture(1024, 512, numeralPainter, anisotropy, false);
  if (numerals) {
    own(numerals);
    const decal = new Drape(heightAt, LIFT.paint, () => [0, 0], () => WHITE);
    for (const [k, [from, to]] of [['14', '32'], ['32', '14']].entries()) {
      const f = runwayFrame(from, to);
      const s0 = N.from, s1 = N.from + N.height;
      decal.uvAt = (x, z) => {
        const [s, t] = f.local(x, z);
        const u = (t + NUMERAL_SPAN / 2) / NUMERAL_SPAN;
        return [(k * 512 + u * NUMERAL_REGION[0]) / 1024, (s - s0) / N.height];
      };
      decal.convex([f.at(s0, -NUMERAL_SPAN / 2), f.at(s1, -NUMERAL_SPAN / 2), f.at(s1, NUMERAL_SPAN / 2), f.at(s0, NUMERAL_SPAN / 2)], 3);
    }
    add(decal.geometry(), pavingMaterial(numerals, uniforms, { retro: 0.6, offset: -3, alphaTest: 0.5, name: 'airfield-numerals' }), 'Runway designation numerals', 1);
  }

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
  for (const post of fence.posts) {
    const g = heightAt(...post.at), [x, z] = local(...post.at);
    if (post.corner) stamp(m, ROD(), x, g + 0.72, z, 0.078, 1.65, 0.078, [0.36, 0.31, 0.24]);
    else stamp(m, BOX(), x, g + 0.62, z, 0.045, 1.32, 0.045, [0.16, 0.24, 0.17], post.yaw ?? 0);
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
  fixtures.name = 'Airfield lights, cones, signs and fence';
  fixtures.matrixAutoUpdate = false;
  group.add(fixtures);
  stats.triangles += fixtures.geometry.attributes.position.count / 3;

  // Four strands of barbed wire between the posts.
  const wire = [];
  for (const [a, b] of fence.spans) {
    const ga = heightAt(...a), gb = heightAt(...b), [ax, az] = local(...a), [bx, bz] = local(...b);
    for (const y of [0.42, 0.68, 0.94, 1.2]) wire.push(ax, ga + y, az, bx, gb + y, bz);
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  wg.computeBoundingSphere();
  const wires = new THREE.LineSegments(own(wg), own(new THREE.LineBasicMaterial({ color: 0x4a4843, transparent: true, opacity: 0.75 })));
  wires.name = 'Property-line fence wire';
  wires.matrixAutoUpdate = false;
  group.add(wires);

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
  let plane = null;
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
    group.add(plane.root);
    view.familyPlane = plane.root;
  }
  group.updateMatrixWorld(true);

  function update(_camera, time = 0) {
    if (!view.active) return;
    const night = uniforms.uNight?.value ?? 0, rain = uniforms.uRain?.value ?? 0;
    if (plane?.root.visible) {
      bayLamp.value = 0.06 + 0.42 * night;
      plane.update(0, 0, night, true, time);
    }
    // Pilot-controlled lighting: on through dusk and night, and in rain (low ceilings).
    const on = Math.max(THREE.MathUtils.smoothstep(night, 0.03, 0.3), rain > 0.24 ? 1 : 0);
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
