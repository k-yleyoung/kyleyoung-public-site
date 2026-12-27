// What you see of the homes for sale and the homes you own: the garages (walls, roof, a lit interior
// and sectional doors that roll up along their tracks), the yard sign before you buy, and your mailbox,
// doormat and front door afterwards. Built only near the player; door positions come from HomeLife.
import * as THREE from 'three';
import { GARAGE_SPECS, WALL } from './home-sites.js';
import { StreamJob } from './stream-work.js';

const BUILD_RANGE = 240;
const DROP_RANGE = 300;
const AT_ONCE = 60; // nearer than this a home is built in one go (starting or arriving there)
const TRACK_R = 0.38;
const DOOR_V = 0.11;

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const shadeOf = (rgb, k) => [rgb[0] * k, rgb[1] * k, rgb[2] * k];
const hexOf = (s, fallback) => (typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s) ? parseInt(s.slice(1), 16) : Number.isInteger(s) ? s : fallback);

/** Vertex-coloured triangles in one buffer. */
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, rgb, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (matrix) g.applyMatrix4(matrix);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) this.c.push(rgb[0], rgb[1], rgb[2]);
    g.dispose(); if (g !== geo) geo.dispose();
    return this;
  }
  box(w, h, d, x, y, z, rgb, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.BoxGeometry(Math.max(w, 1e-3), Math.max(h, 1e-3), Math.max(d, 1e-3)), rgb, m);
  }
  /** Quad a-b-c-d, facing `want`. */
  quad(a, b, c, d, rgb, want) {
    const e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const e2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const nrm = e1.cross(e2).normalize();
    let pts = [a, b, c, a, c, d];
    if (want && nrm.x * want[0] + nrm.y * want[1] + nrm.z * want[2] < 0) { pts = [a, c, b, a, d, c]; nrm.negate(); }
    for (const q of pts) { this.p.push(...q); this.n.push(nrm.x, nrm.y, nrm.z); this.c.push(...rgb); }
    return this;
  }
  tri(a, b, c, rgb, want) {
    const e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const e2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const nrm = e1.cross(e2).normalize();
    let pts = [a, b, c];
    if (want && nrm.x * want[0] + nrm.y * want[1] + nrm.z * want[2] < 0) { pts = [a, c, b]; nrm.negate(); }
    for (const q of pts) { this.p.push(...q); this.n.push(nrm.x, nrm.y, nrm.z); this.c.push(...rgb); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
  get empty() { return this.p.length === 0; }
}

/** Point on a sectional-door track at distance s from the sill: up the jamb, round the radius, under the ceiling. */
function track(s, h) {
  if (s <= h) return [s, DOOR_V];
  const arc = (Math.PI / 2) * TRACK_R;
  if (s <= h + arc) {
    const a = (s - h) / TRACK_R;
    return [h + TRACK_R * Math.sin(a), DOOR_V + TRACK_R * (1 - Math.cos(a))];
  }
  return [h + TRACK_R, DOOR_V + TRACK_R + (s - h - arc)];
}

function sectionGeometry(w, hs, windows, colour) {
  const b = new Builder();
  const body = lin(colour), groove = shadeOf(body, 0.8), raised = shadeOf(body, 1.04);
  b.box(w, hs - 0.012, 0.045, 0, 0, 0, body);
  b.box(w, 0.012, 0.05, 0, -hs / 2 + 0.006, 0, groove);
  const panels = Math.max(2, Math.round(w / 0.62));
  const pw = (w - 0.16) / panels;
  for (let i = 0; i < panels; i++) {
    const x = -w / 2 + 0.08 + pw * (i + 0.5);
    if (windows) b.box(pw - 0.12, hs * 0.48, 0.05, x, 0.02, -0.004, lin(0x1f2a33));
    else b.box(pw - 0.1, hs - 0.16, 0.052, x, 0, -0.002, raised);
  }
  // Rollers on the edges, in the tracks.
  for (const s of [-1, 1]) b.box(0.03, 0.06, 0.06, s * (w / 2 - 0.01), -hs / 2 + 0.06, 0.04, lin(0x3c3e40));
  return b.build();
}

function textCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function signTexture(listing) {
  return textCanvas(512, 400, (g, W, H) => {
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#7d1f24'; g.fillRect(0, 0, W, 112);
    g.fillStyle = '#fff8ec'; g.font = '800 78px Georgia, serif'; g.textAlign = 'center';
    g.fillText('FOR SALE', W / 2, 84);
    g.fillStyle = '#2b3a33'; g.font = '700 30px system-ui, sans-serif';
    g.fillText('GASLIGHT REAL ESTATE', W / 2, 158);
    g.fillStyle = '#1d2722'; g.font = '800 74px system-ui, sans-serif';
    g.fillText('$' + listing.price.toLocaleString('en-US'), W / 2, 248);
    g.font = '600 30px system-ui, sans-serif'; g.fillStyle = '#3d4943';
    const acres = listing.acres >= 1 ? ' · ' + listing.acres + ' acres' : '';
    g.fillText(listing.beds + ' bd · ' + listing.baths + ' ba · ' + listing.sqft.toLocaleString('en-US') + ' sq ft' + acres, W / 2, 300);
    g.fillText(listing.garage.label, W / 2, 342);
    g.strokeStyle = '#7d1f24'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
  });
}

function plateTexture(text) {
  return textCanvas(256, 64, (g, W, H) => {
    g.fillStyle = '#1e2a24'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#c9b06a'; g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6);
    g.fillStyle = '#e9d9a6'; g.font = '700 30px Georgia, serif'; g.textAlign = 'center';
    g.fillText(text, W / 2, 43, W - 20);
  });
}

/** Garage shell, interior and fixtures in garage-local space (x along the doors, z inward, y up from the floor), in steps. */
function* garageSteps(site, listing, ground, floorFinish = null) {
  const spec = GARAGE_SPECS[site.spec];
  const { w, d } = site;
  const b = new Builder();
  const glow = new Builder();
  const style = listing.building?.style ?? {};
  const shop = spec.kind === 'shop';
  const wallC = lin(shop ? 0xc9c3b4 : hexOf(style.wallColour, 0xd9d2c0));
  const trimC = lin(shop ? 0x5b5f5c : hexOf(style.trim, 0xf1eee4));
  const roofC = lin(shop ? 0x6f7a72 : hexOf(style.roofColour, 0x4c4946));
  const inner = lin(shop ? 0xb7b4aa : 0xcfc6b0);
  const concrete = lin(0x9c9a93);
  const eave = spec.eave, ridge = spec.ridge;
  const low = ground.lo - site.floor - 0.25;
  // Floor: follow the ground so tyres stay on the slab. Bare concrete, epoxy (owner's choice) or a checker.
  const finish = floorFinish && spec.kind !== 'stall' && spec.kind !== 'carport' ? floorFinish : null;
  const tile = finish?.finish === 2 ? 0.45 : 0.9;
  const cols = Math.max(2, Math.round(w / tile)), rows = Math.max(2, Math.round(d / tile));
  const fy = (i, j) => ground.at(-w / 2 + (w * i) / cols, (d * j) / rows) + 0.028;
  const floorC = finish && finish.finish !== 2 ? lin(finish.value) : concrete;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const u0 = -w / 2 + (w * i) / cols, u1 = -w / 2 + (w * (i + 1)) / cols, v0 = (d * j) / rows, v1 = (d * (j + 1)) / rows;
    const k = finish ? 0.99 + 0.02 * (((i * 7 + j * 13) % 3) / 3) : 0.95 + 0.06 * (((i * 7 + j * 13) % 5) / 5);
    const c = finish?.finish === 2 ? ((i + j) % 2 ? lin(0xe6e4de) : lin(finish.value)) : shadeOf(floorC, k);
    b.quad([u0, fy(i, j), v0], [u1, fy(i + 1, j), v0], [u1, fy(i + 1, j + 1), v1], [u0, fy(i, j + 1), v1], c, [0, 1, 0]);
    if (j % 8 === 7) yield;
  }
  if (finish?.finish === 1) {
    // Decorative flakes in the epoxy.
    for (let k = 0; k < Math.round(w * d * 3); k++) {
      const u = -w / 2 + 0.2 + ((k * 0.6180339) % 1) * (w - 0.4), v = 0.2 + ((k * 0.7548776) % 1) * (d - 0.4);
      b.box(0.05, 0.002, 0.04, u, ground.at(u, v) + 0.03, v, shadeOf(floorC, k % 2 ? 1.35 : 0.7));
      if (k % 24 === 23) yield;
    }
  }
  if (spec.kind === 'carport' || spec.kind === 'stall') {
    if (spec.kind === 'stall') {
      for (const s of [-1, 1]) b.box(0.1, 0.01, d - 0.4, s * (w / 2 - 0.1), ground.at(s * w / 2, d / 2) + 0.04, d / 2, lin(0xe8e2c4));
      return { shell: b.build(), glow: null };
    }
    const post = lin(0xb6b2a6);
    for (const u of [-w / 2 + 0.12, w / 2 - 0.12]) for (const v of [0.15, d / 2, d - 0.15]) {
      b.box(0.14, eave - low, 0.14, u, (eave + low) / 2, v, post);
    }
    // Shallow metal gable with ribbed sheet.
    const over = 0.35;
    for (const s of [-1, 1]) {
      const a = [s * (w / 2 + over), eave - 0.05, -over], c = [0, ridge, -over];
      const a2 = [s * (w / 2 + over), eave - 0.05, d + over], c2 = [0, ridge, d + over];
      b.quad(a, c, c2, a2, roofC, [0, 1, 0]);
      b.quad(a, c, c2, a2, shadeOf(roofC, 0.6), [0, -1, 0]);
    }
    for (const v of [0.15, d - 0.15]) b.box(w + 0.1, 0.16, 0.1, 0, eave - 0.1, v, post);
    return { shell: b.build(), glow: null };
  }
  yield;
  // Walls: outer skin, inner lining, trims.
  const wallH = eave - low;
  const midY = (eave + low) / 2;
  const t = WALL;
  b.box(w, wallH, t, 0, midY, d - t / 2, wallC);
  for (const s of [-1, 1]) b.box(t, wallH, d, s * (w / 2 - t / 2), midY, d / 2, wallC);
  const cuts = spec.doors.map((o) => [o.u - o.w / 2, o.u + o.w / 2, o.h]).sort((a, c) => a[0] - c[0]);
  let at = -w / 2 + t;
  for (const [a, c, h] of cuts) {
    if (a - at > 0.02) b.box(a - at, wallH, t, (a + at) / 2, midY, t / 2, wallC);
    b.box(c - a, eave - h, t, (a + c) / 2, (eave + h) / 2, t / 2, wallC);
    // Door casing and a low concrete apron lip.
    for (const x of [a - 0.06, c + 0.06]) b.box(0.12, h + 0.06, 0.05, x, h / 2, -0.02, trimC);
    b.box(c - a + 0.24, 0.12, 0.05, (a + c) / 2, h + 0.06, -0.02, trimC);
    at = c;
  }
  if (w / 2 - t - at > 0.02) b.box(w / 2 - t - at, wallH, t, (w / 2 - t + at) / 2, midY, t / 2, wallC);
  yield;
  // Lap siding shadow lines (or a steel wainscot on a shop).
  if (shop) {
    const wain = lin(0x6b5e4e);
    b.box(w + 0.02, 1.0, 0.02, 0, 0.5, d + 0.005, wain);
    for (const s of [-1, 1]) b.box(0.02, 1.0, d, s * (w / 2 + 0.005), 0.5, d / 2, wain);
    let x0 = -w / 2;
    for (const [a, c] of cuts) { b.box(a - x0, 1.0, 0.02, (a + x0) / 2, 0.5, -0.005, wain); x0 = c; }
    b.box(w / 2 - x0, 1.0, 0.02, (w / 2 + x0) / 2, 0.5, -0.005, wain);
    for (let x = -w / 2 + 0.6; x < w / 2; x += 0.9) b.box(0.025, eave - 1.0, 0.012, x, (eave + 1.0) / 2, d + 0.006, shadeOf(wallC, 0.86));
  } else {
    const line = shadeOf(wallC, 0.82);
    for (let y = 0.25; y < eave - 0.1; y += 0.22) {
      b.box(w + 0.01, 0.018, 0.012, 0, y, d + 0.004, line);
      for (const s of [-1, 1]) b.box(0.012, 0.018, d, s * (w / 2 + 0.004), y, d / 2, line);
      let x0 = -w / 2;
      for (const [a, c, h] of cuts) { if (y > h + 0.12) { x0 = Math.min(x0, a); continue; } b.box(a - x0, 0.018, 0.012, (a + x0) / 2, y, -0.004, line); x0 = c; }
      b.box(w / 2 - x0, 0.018, 0.012, (w / 2 + x0) / 2, y, -0.004, line);
      yield;
    }
  }
  yield;
  // Corner boards and a small side window.
  for (const s of [-1, 1]) for (const v of [0, d]) b.box(0.12, eave - low, 0.12, s * (w / 2), midY, v, trimC);
  const win = lin(0x23303a);
  const sideWin = Math.min(d / 2, 2.4);
  b.box(0.04, 0.8, 1.0, -(w / 2 + 0.015), 1.55, sideWin, win);
  b.box(0.06, 0.95, 1.15, -(w / 2 + 0.005), 1.55, sideWin, trimC);
  // Gables and roof with overhangs (ridge runs front to back).
  const over = 0.35, fascia = 0.18;
  for (const v of [0, d]) b.tri([-w / 2, eave, v], [w / 2, eave, v], [0, ridge, v], wallC, [0, 0, v ? 1 : -1]);
  for (const s of [-1, 1]) {
    const e = [s * (w / 2 + over), eave - over * (ridge - eave) / (w / 2), -over];
    const r = [0, ridge + 0.05, -over];
    const e2 = [e[0], e[1], d + over], r2 = [0, ridge + 0.05, d + over];
    b.quad(e, r, r2, e2, roofC, [s * 0.3, 1, 0]);
    b.quad([e[0], e[1] - 0.06, e[2]], [r[0], r[1] - 0.06, r[2]], [r2[0], r2[1] - 0.06, r2[2]], [e2[0], e2[1] - 0.06, e2[2]], shadeOf(roofC, 0.55), [0, -1, 0]);
    b.box(0.04, fascia, d + 2 * over, e[0], e[1] - fascia / 2, d / 2, trimC);
    // Shingle courses.
    for (let k = 1; k < 7; k++) {
      const f = k / 7;
      const y = e[1] + (r[1] - e[1]) * f + 0.012, x = e[0] * (1 - f);
      b.box(0.02, 0.012, d + 2 * over, x, y, d / 2, shadeOf(roofC, 0.82));
    }
  }
  for (const v of [-over, d + over]) {
    const z = v;
    b.quad([-w / 2 - over, eave - over * (ridge - eave) / (w / 2), z], [0, ridge + 0.05, z], [0, ridge - 0.13, z], [-w / 2 - over, eave - over * (ridge - eave) / (w / 2) - 0.18, z], trimC, [0, 0, v < 0 ? -1 : 1]);
    b.quad([w / 2 + over, eave - over * (ridge - eave) / (w / 2), z], [0, ridge + 0.05, z], [0, ridge - 0.13, z], [w / 2 + over, eave - over * (ridge - eave) / (w / 2) - 0.18, z], trimC, [0, 0, v < 0 ? -1 : 1]);
  }
  yield;
  // Interior: lining, ceiling, bench, shelves, opener rails and lights.
  const ceil = eave - 0.02;
  b.box(w - 2 * t - 0.02, 0.02, d - t - 0.04, 0, ceil, d / 2 + 0.02, shadeOf(inner, 0.92));
  b.box(w - 2 * t - 0.02, eave - 0.05, 0.01, 0, eave / 2, d - t - 0.006, inner);
  for (const s of [-1, 1]) b.box(0.01, eave - 0.05, d - t - 0.02, s * (w / 2 - t - 0.006), eave / 2, d / 2, inner);
  for (let x = -w / 2 + t; x < w / 2 - t; x += 0.6) b.box(0.04, 0.012, d - t, x, ceil - 0.02, d / 2, shadeOf(inner, 0.75));
  const bench = lin(0x6e5236), steel = lin(0x6a7074), red = lin(0x9b2a26);
  const benchW = Math.min(2.6, w - 1.2);
  b.box(benchW, 0.06, 0.62, -w / 2 + t + 0.3 + benchW / 2, 0.92, d - t - 0.33, bench);
  for (const x of [0.06, benchW - 0.06]) b.box(0.06, 0.9, 0.55, -w / 2 + t + 0.3 + x, 0.45, d - t - 0.33, shadeOf(bench, 0.7));
  b.box(benchW, 0.9, 0.02, -w / 2 + t + 0.3 + benchW / 2, 1.5, d - t - 0.015, lin(0xb79a6b)); // pegboard
  for (let k = 0; k < 6; k++) b.box(0.05, 0.22 + (k % 3) * 0.08, 0.03, -w / 2 + t + 0.5 + k * benchW / 6.5, 1.55, d - t - 0.04, steel);
  yield;
  b.box(0.68, 1.05, 0.46, w / 2 - t - 0.5, 0.53, d - t - 0.3, red); // tool chest
  for (let k = 0; k < 5; k++) b.box(0.62, 0.012, 0.01, w / 2 - t - 0.5, 0.25 + k * 0.17, d - t - 0.534, shadeOf(red, 0.6));
  b.box(0.45, 1.85, 1.6, w / 2 - t - 0.26, 0.93, d * 0.45, steel); // shelving
  for (let k = 0; k < 4; k++) b.box(0.4, 0.22, 0.42, w / 2 - t - 0.27, 0.25 + k * 0.45, d * 0.45 - 0.5 + (k % 2) * 0.6, lin([0x8a6d45, 0x3f5c7a, 0x94402f, 0x6b6f45][k]));
  yield;
  for (const o of spec.doors) {
    b.box(0.05, 0.05, d * 0.7, o.u, o.h + TRACK_R + 0.12, DOOR_V + d * 0.35, steel);
    b.box(0.34, 0.2, 0.5, o.u, o.h + TRACK_R + 0.05, DOOR_V + d * 0.72, lin(0xd7d4cc));
    for (const s of [-1, 1]) {
      b.box(0.05, o.h, 0.06, o.u + s * (o.w / 2 + 0.02), o.h / 2, DOOR_V + 0.06, steel);
      b.box(0.05, 0.06, d * 0.45, o.u + s * (o.w / 2 + 0.02), o.h + TRACK_R, DOOR_V + TRACK_R + d * 0.22, steel);
    }
  }
  yield;
  // Oil stains under each bay (a drip pan under the last), and a floor drain with its grate.
  for (let i = 0; i < spec.bays; i++) {
    const u = -w / 2 + (w / spec.bays) * (i + 0.5);
    const stain = shadeOf(floorC, finish ? 0.8 : 0.72);
    b.box(0.9, 0.004, 1.2, u, ground.at(u, d * 0.55) + 0.032, d * 0.55, stain);
    b.box(0.45, 0.004, 0.5, u + 0.25, ground.at(u, d * 0.62) + 0.034, d * 0.62, shadeOf(stain, 0.85));
    if (i === spec.bays - 1) {
      b.box(0.62, 0.03, 0.42, u - 0.1, ground.at(u, d * 0.3) + 0.045, d * 0.3, lin(0x2b2d2f));
      b.box(0.56, 0.006, 0.36, u - 0.1, ground.at(u, d * 0.3) + 0.062, d * 0.3, lin(0x15110d));
    }
  }
  const drainV = d * 0.47, drainU = spec.bays > 1 ? -w / 2 + w / spec.bays : 0;
  const drainY = ground.at(drainU, drainV) + 0.03;
  b.box(0.5, 0.004, 0.5, drainU, drainY + 0.001, drainV, shadeOf(floorC, 0.82)); // the slab dished toward it
  b.box(0.32, 0.006, 0.32, drainU, drainY + 0.004, drainV, lin(0x3a3c3e));
  for (let k = -3; k <= 3; k++) b.box(0.012, 0.004, 0.28, drainU + k * 0.042, drainY + 0.009, drainV, lin(0x14161a));
  b.box(0.3, 0.004, 0.012, drainU, drainY + 0.009, drainV - 0.13, lin(0x6d7175));
  b.box(0.3, 0.004, 0.012, drainU, drainY + 0.009, drainV + 0.13, lin(0x6d7175));
  yield;
  // Coach lights by the doors and the ceiling fixtures.
  for (const o of spec.doors) for (const s of [-1, 1]) {
    b.box(0.14, 0.26, 0.1, o.u + s * (o.w / 2 + 0.32), o.h + 0.25, -0.06, lin(0x24262a));
    glow.box(0.09, 0.16, 0.04, o.u + s * (o.w / 2 + 0.32), o.h + 0.24, -0.11, lin(0xffd79a));
  }
  // Fluorescent shop lights: a white steel channel with two tubes, hung on short chains between the bays
  // (clear of the opener rails).
  const lights = Math.max(1, Math.round(w / 3.6));
  const housing = lin(0xe8e8e4), chain = lin(0x55585c), tube = lin(0xf2f6ff);
  for (let k = 0; k < lights; k++) {
    let x = -w / 2 + (w / lights) * (k + 0.5);
    if (spec.doors.some((o) => Math.abs(o.u - x) < 0.35)) x += 0.7;
    const hang = shop ? 0.45 : 0.22;
    for (const z of shop ? [d * 0.35, d * 0.72] : [d * 0.58]) {
      const y = ceil - hang;
      for (const dz of [-0.5, 0.5]) b.box(0.012, hang - 0.03, 0.012, x, y + hang / 2, z + dz, chain);
      b.box(0.24, 0.05, 1.28, x, y + 0.01, z, housing);
      b.box(0.26, 0.012, 1.3, x, y + 0.04, z, shadeOf(housing, 0.8));
      for (const dx of [-0.055, 0.055]) glow.box(0.034, 0.034, 1.2, x + dx, y - 0.03, z, tube);
    }
  }
  yield;
  return { shell: b.build(), glow: glow.empty ? null : glow.build() };
}

function forSaleSign(listing, at) {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0xe9e4d6 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.65, 0.09), wood);
  post.position.y = 0.82;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 0.07), wood);
  arm.position.set(0.38, 1.58, 0);
  const map = signTexture(listing);
  const face = new THREE.MeshLambertMaterial({ map });
  face.addEventListener('dispose', () => map.dispose());
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.025), [wood, wood, wood, wood, face, face]);
  panel.position.set(0.47, 1.25, 0);
  for (const x of [0.25, 0.69]) {
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.012), new THREE.MeshLambertMaterial({ color: 0x404040 }));
    chain.position.set(x, 1.5, 0);
    g.add(chain);
  }
  g.add(post, arm, panel);
  g.position.set(at[0], at[1], at[2]);
  g.rotation.y = at[3];
  g.name = 'For sale sign';
  return g;
}

function ownerDecor(listing, at, door, name, doorColour) {
  const g = new THREE.Group();
  g.name = 'Your home';
  const box = new THREE.Group();
  const black = new THREE.MeshLambertMaterial({ color: 0x1f2124 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.1), new THREE.MeshLambertMaterial({ color: 0x5b4632 }));
  post.position.y = 0.52;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.48, 14, 1, false, 0, Math.PI), black);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 1.12, 0);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.26), black);
  base.position.set(0, 1.07, 0);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.06), new THREE.MeshLambertMaterial({ color: 0xb5231d }));
  flag.position.set(0.12, 1.25, 0.14);
  const map = plateTexture(name);
  const plateMat = new THREE.MeshLambertMaterial({ map });
  plateMat.addEventListener('dispose', () => map.dispose());
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), plateMat);
  plate.position.set(0, 0.88, 0.056);
  box.add(post, body, base, flag, plate);
  box.position.set(at[0], at[1], at[2]);
  box.rotation.y = at[3];
  g.add(box);
  if (door) {
    const [x, y, z, yaw] = door;
    const d = new THREE.Group();
    const paint = new THREE.MeshLambertMaterial({ color: doorColour });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.94, 2.04, 0.035), paint);
    slab.position.y = 1.02;
    const panelMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(doorColour).multiplyScalar(1.18) });
    for (const [px, py, h] of [[-0.2, 1.48, 0.62], [0.2, 1.48, 0.62], [-0.2, 0.58, 0.78], [0.2, 0.58, 0.78]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.012), panelMat);
      p.position.set(px, py, 0.022);
      d.add(p);
    }
    const brass = new THREE.MeshLambertMaterial({ color: 0xc9a04b });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), brass);
    knob.position.set(0.36, 0.98, 0.05);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.2, 0.008), brass);
    kick.position.set(0, 0.12, 0.022);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 8, 18), new THREE.MeshLambertMaterial({ color: 0x2f5232 }));
    wreath.position.set(0, 1.58, 0.07);
    const mat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.015, 0.55), new THREE.MeshLambertMaterial({ color: 0x6d5a3e }));
    mat.position.set(0, 0.008, 0.38);
    d.add(slab, knob, kick, wreath, mat);
    d.position.set(x, y, z);
    d.rotation.y = yaw;
    g.add(d);
  }
  return g;
}

export class HomeScenery {
  /** @param {import('./home-life.js').HomeLife} life */
  constructor(life) {
    this.life = life;
    this.roam = life.r;
    this.group = new THREE.Group();
    this.group.name = 'homes';
    this.roam.scene.add(this.group);
    this.items = new Map();
    this.shellMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.doorMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    // Never drawn: one of every kind of material here, so that their shader programs are made behind the loading screen
    // and kept. With the first for-sale sign also come its fonts.
    const shape = new THREE.BoxGeometry(), kinds = new THREE.Group();
    const painted = shape.clone().setAttribute('color', new THREE.BufferAttribute(new Float32Array(3 * shape.attributes.position.count), 3));
    kinds.name = 'home materials';
    kinds.visible = false;
    kinds.add(new THREE.Mesh(painted, this.shellMat), new THREE.Mesh(painted, this.glowMat), new THREE.InstancedMesh(painted, this.doorMat, 1),
      forSaleSign(life.homes?.find(home => home.market) ?? { price: 0, beds: 0, baths: 0, sqft: 0, garage: {} }, [0, 0, 0, 0]));
    this.group.add(kinds);
    this.sectionGeos = new Map();
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._x = new THREE.Vector3(1, 0, 0);
  }

  sectionGeo(w, hs, windows, colour) {
    const key = [w, hs, windows, colour].join(':');
    if (!this.sectionGeos.has(key)) this.sectionGeos.set(key, sectionGeometry(w, hs, windows, colour));
    return this.sectionGeos.get(key);
  }

  build(home) {
    const item = { home, group: new THREE.Group(), doors: [], decor: null, decorKey: '', job: null };
    item.group.name = 'home ' + home.id;
    // A garage, the way to its road and a painted sign were 15 ms in one frame.
    item.job = new StreamJob('home ' + home.id, () => this.buildSteps(item));
    this.items.set(home.id, item);
    return item;
  }

  /** Everything of a home but the state of its doors. It is in the scene once all of it is there. */
  *buildSteps(item) {
    const { home } = item, { world } = this.roam;
    const site = home.site;
    if (site) {
      const spec = GARAGE_SPECS[site.spec];
      const ground = {
        lo: Infinity,
        at: (u, v) => world.heightAt(site.dx + site.ax * u - site.nx * v, site.dz + site.az * u - site.nz * v) - site.floor,
      };
      for (let u = -site.w / 2; u <= site.w / 2 + 0.01; u += site.w / 4) for (let v = 0; v <= site.d + 0.01; v += site.d / 4) {
        ground.lo = Math.min(ground.lo, world.heightAt(site.dx + site.ax * u - site.nx * v, site.dz + site.az * u - site.nz * v));
      }
      const garage = new THREE.Group();
      garage.position.set(site.dx, site.floor, site.dz);
      garage.rotation.y = Math.atan2(-site.az, site.ax);
      const { shell, glow } = yield* garageSteps(site, home, ground, this.life.owns(home.id) ? this.life.garageFloor(home.id) : null);
      const mesh = new THREE.Mesh(shell, this.shellMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = 'Garage ' + home.id;
      garage.add(mesh);
      if (glow) garage.add(Object.assign(new THREE.Mesh(glow, this.glowMat), { name: 'Garage lights' }));
      for (const o of spec.doors) {
        yield;
        const sections = o.h > 2.5 ? 5 : 4;
        const hs = o.h / sections;
        const colour = spec.kind === 'shop' ? 0xd9d6cd : 0xf0eee7;
        const plain = new THREE.InstancedMesh(this.sectionGeo(o.w, hs, false, colour), this.doorMat, sections - 1);
        const glass = new THREE.InstancedMesh(this.sectionGeo(o.w, hs, spec.kind !== 'shop', colour), this.doorMat, 1);
        for (const m of [plain, glass]) { m.castShadow = true; m.frustumCulled = false; garage.add(m); }
        item.doors.push({ o, sections, hs, plain, glass, shown: -1 });
      }
      item.garage = garage;
      item.group.add(garage);
      yield;
    }
    this.life.signSpot(home); // found once, and kept there
    yield;
    this.decorFor(item, this.life.owns(home.id));
    this.group.add(item.group);
  }

  /** Rebuild one home's garage and decor (after the owner changes the garage floor). */
  rebuild(homeId) {
    const item = this.items.get(homeId);
    if (item) this.dispose(item);
  }

  dispose(item) {
    this.group.remove(item.group);
    item.group.traverse((o) => {
      if (o.isInstancedMesh) { o.dispose(); return; }
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material !== this.shellMat && o.material !== this.glowMat && o.material !== this.doorMat) {
        for (const m of [].concat(o.material)) m.dispose();
      }
    });
    this.items.delete(item.home.id);
  }

  placeDoor(door, amount) {
    const { o, sections, hs, plain, glass } = door;
    const travel = o.h + 0.3;
    for (let k = 0; k < sections; k++) {
      const s0 = k * hs + amount * travel;
      const [y0, v0] = track(s0, o.h), [y1, v1] = track(s0 + hs, o.h);
      const tilt = Math.atan2(v1 - v0, y1 - y0);
      this._q.setFromAxisAngle(this._x, tilt);
      this._p.set(o.u, (y0 + y1) / 2, (v0 + v1) / 2);
      this._m.compose(this._p, this._q, this._s);
      if (k === sections - 1) glass.setMatrixAt(0, this._m); else plain.setMatrixAt(k, this._m);
    }
    plain.instanceMatrix.needsUpdate = true;
    glass.instanceMatrix.needsUpdate = true;
  }

  decorFor(item, owned) {
    const home = item.home;
    const other = owned ? null : this.life.remoteOwner?.(home.id);
    const key = owned ? 'own:' + this.life.doorColour(home.id) + ':' + this.life.ownerName()
      : other ? 'remote:' + other.door + ':' + other.name : home.market ? 'sale' : '';
    if (key === item.decorKey) return;
    if (item.decor) {
      item.group.remove(item.decor);
      item.decor.traverse((o) => { o.geometry?.dispose(); if (o.material) for (const m of [].concat(o.material)) m.dispose(); });
      item.decor = null;
    }
    item.decorKey = key;
    if (!key) return;
    const spot = this.life.signSpot(home);
    if (!spot) return;
    if (owned) {
      const b = home.building;
      const door = Array.isArray(b?.door) && b.door.length >= 3 && b.door.every(Number.isFinite) ? this.life.doorPose(home) : null;
      item.decor = ownerDecor(home, spot, door, this.life.ownerName(), this.life.doorColour(home.id));
    } else if (other) {
      const b = home.building;
      const door = Array.isArray(b?.door) && b.door.length >= 3 && b.door.every(Number.isFinite) ? this.life.doorPose(home) : null;
      item.decor = ownerDecor(home, spot, door, 'The ' + other.name + ' home', other.door);
    } else item.decor = forSaleSign(home, spot);
    item.group.add(item.decor);
  }

  update(px, pz) {
    let deadline = 0; // one home at a time
    for (const home of this.life.homes) {
      const [x, z] = home.site ? [home.site.cx, home.site.cz] : home.pos;
      const d = Math.min(Math.hypot(x - px, z - pz), Math.hypot(home.pos[0] - px, home.pos[1] - pz));
      let item = this.items.get(home.id);
      if (!item && d < BUILD_RANGE) item = this.build(home);
      else if (item && d > DROP_RANGE) { this.dispose(item); continue; }
      if (!item) continue;
      if (item.job) {
        if (d > AT_ONCE && deadline) continue;
        deadline ||= performance.now() + 1;
        if (!item.job.run(d > AT_ONCE ? deadline : Infinity)) continue;
        item.job = null;
      }
      this.decorFor(item, this.life.owns(home.id));
      const state = this.life.doorState(home.id);
      item.doors.forEach((door, i) => {
        const amount = state?.[i]?.amount ?? 0;
        if (Math.abs(amount - door.shown) < 1e-4) return;
        door.shown = amount;
        this.placeDoor(door, amount);
      });
    }
  }

  clear() {
    for (const item of [...this.items.values()]) this.dispose(item);
  }
}

/** Steel and wood over the plain boxes interior-view.js draws for the home's gun safe and wardrobe. */
export function interiorDetails(inside) {
  const { group, layout } = inside;
  if (!group || !layout?.props) return;
  const mat = (color) => new THREE.MeshLambertMaterial({ color });
  const steel = mat(0x2a2d30), face = mat(0x34383c), chrome = mat(0xa7abb0);
  const wood = mat(0x6e4b2e), seam = mat(0x3b271a), brass = mat(0xc9a04b);
  const put = (g, geo, m, x, y, z, rx = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    g.add(mesh);
    return mesh;
  };
  const box = (g, w, h, d, x, y, z, m) => put(g, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  for (const p of layout.props) {
    if (p.kind !== 'gun-safe' && p.kind !== 'wardrobe') continue;
    const sideways = Math.abs(Math.sin(p.rot)) > 0.5;
    const L = sideways ? p.d : p.w, D = sideways ? p.w : p.d, h = p.h;
    const g = new THREE.Group();
    g.name = p.kind === 'gun-safe' ? 'Gun safe' : 'Wardrobe';
    g.position.set(p.x, 0, p.z);
    g.rotation.y = -p.rot;
    const f = -D / 2;
    if (p.kind === 'gun-safe') {
      box(g, L + 0.02, h + 0.01, D + 0.02, 0, h / 2, 0, steel);
      box(g, L - 0.1, h - 0.14, 0.03, 0, h / 2 + 0.01, f - 0.02, face);
      put(g, new THREE.CylinderGeometry(0.065, 0.065, 0.03, 20), chrome, -0.13, h * 0.64, f - 0.05, Math.PI / 2);
      put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), chrome, 0.15, h * 0.52, f - 0.06, Math.PI / 2);
      for (let k = 0; k < 3; k++) {
        const spoke = box(g, 0.02, 0.17, 0.02, 0.15, h * 0.52, f - 0.08, chrome);
        spoke.rotation.z = (k * Math.PI * 2) / 3;
        spoke.translateY(0.08);
      }
      for (const y of [0.3, h - 0.3]) box(g, 0.04, 0.16, 0.05, -L / 2 + 0.02, y, f - 0.02, chrome);
      box(g, L + 0.06, 0.06, D + 0.06, 0, 0.03, 0, steel);
    } else {
      box(g, L + 0.01, h, D + 0.01, 0, h / 2, 0, wood);
      for (const s of [-1, 1]) {
        box(g, L / 2 - 0.05, h - 0.26, 0.02, s * L / 4, h / 2 + 0.02, f - 0.012, wood);
        box(g, 0.025, 0.32, 0.03, s * 0.06, h * 0.55, f - 0.035, brass);
      }
      box(g, 0.012, h - 0.24, 0.025, 0, h / 2 + 0.02, f - 0.01, seam);
      box(g, L + 0.07, 0.07, D + 0.05, 0, h + 0.035, 0, seam);
      box(g, L + 0.02, 0.1, D + 0.02, 0, 0.05, 0, seam);
    }
    group.add(g);
  }
}
