// Nightclub interiors: "The Velvet Rail" (layout.nightclub === 'rail'),
// "Afterglow" (=== 'glow') and "The Gilt" (=== 'gilt'). Architecture, furnishings, signage and lighting only.
// Everything is batched per material; all resources are created fresh per room.
import * as THREE from 'three';
import { finish } from './stream-work.js';

const TAU = Math.PI * 2;
const CEIL = 4.65;
const STAGE_Y = 0.78;
export const NIGHTCLUB_POLES = [[0, -2.3], [-3.35, -6.35], [3.35, -6.35]];
export const NIGHTCLUB_BOOTHS = [[-1, -2.3], [-1, 2.1], [-1, 6.5], [1, -2.3]];

export const NIGHTCLUB_THEMES = {
  rail: {
    name: 'The Velvet Rail', bpm: 102,
    wall: 0x6a161c, wain: 0x2c140c, trim: 0xc99a4a, floor: 0x2a170e, carpet: 0x4a0c12, ceil: 0x1c0e0a,
    stage: 0x1e100a, stageTop: 0x2e1a10, booth: 0x7a141c, boothBase: 0x24120a, table: 0x2a170d, tableTop: 0x3c2414,
    metal: 0xc4923f, pole: 0xd6a64a, backdrop: 0x861320, barFront: 0x4c1015, dance: 0x0c0807, mirror: 0x4a3426,
    a: 0xffae55, b: 0xff4632, c: 0xffd9a0, cone: [0xffb060, 0xff6048], amb: 0.5,
    neon: ['#ff6a50', '#ffc070'], font: 'italic 700 {s}px Georgia, "Times New Roman", serif',
    text: { main: 'The Velvet Rail', sub: 'BURLESQUE · COCKTAILS · NIGHTLY', marq: '★ TONIGHT · THE VELVET REVUE ★', bar: 'COCKTAILS' },
  },
  glow: {
    name: 'Afterglow', bpm: 122,
    wall: 0x231a3c, wain: 0x0f0c1a, trim: 0xa8b2d4, floor: 0x0b0a12, carpet: 0x15102a, ceil: 0x09080f,
    stage: 0x0d0b16, stageTop: 0x16122a, booth: 0x4a2490, boothBase: 0x0e0c16, table: 0x101018, tableTop: 0x1e1c30,
    metal: 0xb4bcd6, pole: 0xd6a64a, backdrop: 0x140f24, barFront: 0x120e20, dance: 0x050509, mirror: 0x2a2a40,
    a: 0x26e6ff, b: 0xff2fb8, c: 0x8b3cff, cone: [0x8a4cff, 0x26d8ff], amb: 0.42,
    neon: ['#ff36c0', '#3ae8ff'], font: '800 {s}px "Helvetica Neue", Arial, sans-serif',
    text: { main: 'AFTERGLOW', sub: 'NIGHTLY SHOWS · LIVE DJ', marq: 'AFTER HOURS · AFTERGLOW SESSIONS', bar: 'BAR' },
  },
  gilt: {
    name: 'The Gilt', bpm: 112,
    wall: 0x17372c, wain: 0x0c1a14, trim: 0xd9b45a, floor: 0x111a14, carpet: 0x0b2a1e, ceil: 0x0a1410,
    stage: 0x0b1711, stageTop: 0x12291f, booth: 0x2c6b4f, boothBase: 0x0e1b15, table: 0x101c16, tableTop: 0x1e3527,
    metal: 0xd9b45a, pole: 0xf0cc70, backdrop: 0x123d2c, barFront: 0x11251c, dance: 0x070d0a, mirror: 0x3a4438,
    a: 0xffd27a, b: 0x3ddb8a, c: 0xf8e6b0, cone: [0xffd27a, 0x39d98a], amb: 0.44,
    neon: ['#f5c45a', '#39d98a'], font: 'italic 700 {s}px Georgia, "Times New Roman", serif',
    text: { main: 'THE GILT', sub: 'BURLESQUE · COCKTAILS · NIGHTLY', marq: '★ TONIGHT · THE GILDED REVUE ★', bar: 'COCKTAILS' },
  },
};

const REG = { main: [0, 0, 1024, 256], sub: [0, 256, 1024, 128], marq: [0, 384, 1024, 128], exit: [0, 512, 256, 128], bar: [256, 512, 512, 128] };

const col = (c) => (c && c.isColor ? c : new THREE.Color(c));
const mat4 = (x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

/** Minimal merge batcher: one draw per batch, optional per-range animation tags. */
class Batch {
  constructor(worldUV = 0) { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.v = 0; this.tags = []; this.worldUV = worldUV; }
  add(geo, m, color, tag) {
    const pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m), L = new THREE.Vector3(), W = new THREE.Vector3(), N = new THREE.Vector3();
    const fixed = typeof color === 'function' ? null : col(color);
    for (let k = 0; k < pa.count; k++) {
      L.fromBufferAttribute(pa, k); W.copy(L).applyMatrix4(m);
      N.fromBufferAttribute(na, k).applyMatrix3(nm).normalize();
      this.p.push(W.x, W.y, W.z); this.n.push(N.x, N.y, N.z);
      if (this.worldUV) {
        const s = this.worldUV, ax = Math.abs(N.x), az = Math.abs(N.z), ay = Math.abs(N.y);
        if (ay > ax && ay > az) this.u.push(W.x / s, W.z / s); else if (ax > az) this.u.push(W.z / s, W.y / s); else this.u.push(W.x / s, W.y / s);
      } else this.u.push(ua ? ua.getX(k) : 0, ua ? ua.getY(k) : 0);
      const cc = fixed || col(color(L, W)); this.c.push(cc.r, cc.g, cc.b);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(this.v + geo.index.getX(k));
    else for (let k = 0; k < pa.count; k++) this.i.push(this.v + k);
    if (tag) this.tags.push({ ...tag, s: this.v, n: pa.count, base: fixed ? fixed.clone() : new THREE.Color(1, 1, 1), alt: tag.alt != null ? col(tag.alt) : null });
    this.v += pa.count; geo.dispose(); return this;
  }
  box(x0, x1, y0, y1, z0, z1, color, tag) { return this.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat4((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color, tag); }
  boxR(x, y, z, w, h, d, ry, color, tag) { return this.add(new THREE.BoxGeometry(w, h, d), mat4(x, y, z, ry), color, tag); }
  cyl(x, y0, y1, z, rt, rb, seg, color, open = false, tag) { return this.add(new THREE.CylinderGeometry(rt, rb, y1 - y0, seg, 1, open), mat4(x, (y0 + y1) / 2, z), color, tag); }
  // Box spanning two XZ points (oriented along the segment).
  span(ax, az, bx, bz, y0, y1, thick, color, tag) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    return this.boxR((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, thick, y1 - y0, len + 0.02, Math.atan2(dx, dz), color, tag);
  }
  // Baked lighting: soft colored pools with facing term, multiplied into vertex colors.
  *bake(lights, amb) {
    for (let k = 0; k < this.v; k++) {
      if (k % 500 === 499) yield;
      const x = this.p[k * 3], y = this.p[k * 3 + 1], z = this.p[k * 3 + 2];
      const nx = this.n[k * 3], ny = this.n[k * 3 + 1], nz = this.n[k * 3 + 2];
      const a = amb * (0.75 + 0.25 * Math.max(0, ny)) * (1 - 0.35 * Math.min(1, y / CEIL));
      let r = a, g = a, b = a;
      for (const l of lights) {
        const dx = l.x - x, dy = l.y - y, dz = l.z - z, d = Math.hypot(dx, dy, dz) || 1e-3;
        const f = l.k / (1 + (d * d) / (l.r * l.r)) * (0.3 + 0.7 * Math.max(0, (dx * nx + dy * ny + dz * nz) / d));
        r += l.c.r * f; g += l.c.g * f; b += l.c.b * f;
      }
      this.c[k * 3] *= Math.min(r, 2.4); this.c[k * 3 + 1] *= Math.min(g, 2.4); this.c[k * 3 + 2] *= Math.min(b, 2.4);
    }
    return this;
  }
  build(material, name) {
    if (!this.v) { material.dispose(); return null; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material); mesh.name = name;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    return mesh;
  }
}

const hasCanvas = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
function canvas(w, h) {
  if (!hasCanvas()) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return c.getContext && c.getContext('2d') ? c : null;
}

function neonText(ctx, text, [x, y, w, h], font, inner, glow, pad = 0.82) {
  let size = Math.floor(h * 0.62);
  ctx.font = font.replace('{s}', size);
  const mw = ctx.measureText(text).width;
  if (mw > w * pad) { size = Math.floor(size * (w * pad) / mw); ctx.font = font.replace('{s}', size); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cx = x + w / 2, cy = y + h / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.shadowColor = glow;
  for (const [blur, lw, a] of [[h * 0.28, size * 0.16, 0.55], [h * 0.12, size * 0.08, 0.85]]) {
    ctx.shadowBlur = blur; ctx.globalAlpha = a; ctx.strokeStyle = glow; ctx.lineWidth = lw; ctx.strokeText(text, cx, cy);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = h * 0.06; ctx.fillStyle = inner; ctx.fillText(text, cx, cy);
  ctx.restore();
}

function signAtlas(T) {
  const c = canvas(1024, 1024); if (!c) return null;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  const [n1, n2] = T.neon;
  neonText(g, T.text.main, REG.main, T.font, '#fff3ea', n1, 0.9);
  g.save(); g.strokeStyle = n2; g.shadowColor = n2; g.shadowBlur = 18; g.lineWidth = 5;
  g.strokeRect(14, 14, 996, 228); g.restore();
  neonText(g, T.text.sub, REG.sub, T.font, '#fff6e8', n2);
  neonText(g, T.text.marq, REG.marq, T.font, '#fff8ec', n1);
  neonText(g, 'EXIT', REG.exit, '800 {s}px Arial, sans-serif', '#eaffea', '#22ff55', 0.7);
  neonText(g, T.text.bar, REG.bar, T.font, '#fff6ea', n2);
  return c;
}

function wallCanvas(style) {
  const c = canvas(256, 256); if (!c) return null;
  const g = c.getContext('2d');
  if (style === 'rail') {
    g.fillStyle = '#d9cfc8'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(120,90,80,0.55)'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(128, 0); g.lineTo(256, 128); g.lineTo(128, 256); g.lineTo(0, 128); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(255,240,220,0.5)';
    for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) {
      g.beginPath(); g.ellipse(x, y, 22, 38, 0, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(110,80,70,0.35)';
    for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) { g.beginPath(); g.ellipse(x, y, 9, 18, 0, 0, TAU); g.fill(); }
  } else {
    const grad = g.createLinearGradient(0, 0, 256, 0);
    for (let k = 0; k <= 8; k++) grad.addColorStop(k / 8, k % 2 ? '#c8c8d8' : '#f2f2ff');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(60,50,90,0.35)'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 3, 256);
  }
  return c;
}

function makeTexture(cnv, repeat) {
  if (!cnv) return null;
  const t = new THREE.CanvasTexture(cnv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function signQuad(B, reg, x, y, z, w, h, ry) {
  const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
  const [rx, ryy, rw, rh] = reg;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (rx + uv.getX(k) * rw) / 1024, 1 - (ryy + (1 - uv.getY(k)) * rh) / 1024);
  B.add(geo, mat4(x, y, z, ry), 0xffffff);
}

// Light cone: apex at origin pointing -y, colour fades to black for additive blending.
function cone(B, m, len, radius, c, strength = 1) {
  const base = col(c);
  B.add(new THREE.CylinderGeometry(0.07, radius, len, 22, 4, true).translate(0, -len / 2, 0), m,
    (L) => { const t = Math.max(0, Math.min(1, -L.y / len)); return base.clone().multiplyScalar(strength * 0.22 * Math.pow(1 - t, 1.6)); });
}
function pool(B, x, y, z, r, c, strength = 1) {
  const base = col(c);
  B.add(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), mat4(x, y, z),
    (L) => { const t = Math.min(1, Math.hypot(L.x, L.z) / r); return base.clone().multiplyScalar(strength * 0.35 * (1 - t) * (1 - t)); });
}

export function buildNightclub(layout) { return finish(nightclubSteps(layout)); }

/** buildNightclub a step at a time (interior-warmup.js builds the club while its door is near). */
export function* nightclubSteps(layout = {}) {
  const style = layout && NIGHTCLUB_THEMES[layout.nightclub] ? layout.nightclub : 'rail';
  const T = NIGHTCLUB_THEMES[style];
  const rail = style === 'rail';
  const group = new THREE.Group(); group.name = `Nightclub ${T.name}`;
  const ceiling = new THREE.Group(); ceiling.name = 'Cutaway ceiling';

  const matte = new Batch(), gloss = new Batch(), metal = new Batch(), wall = new Batch(0.8), mirror = new Batch();
  const glow = new Batch(), dyn = new Batch(), add = new Batch(), signs = new Batch();
  const cMatte = new Batch(), cMetal = new Batch(), cGlow = new Batch();
  const A = col(T.a), Bc = col(T.b), Cc = col(T.c);

  // ---------- Shell ----------
  matte.add(new THREE.PlaneGeometry(18, 22, 36, 44).rotateX(-Math.PI / 2), mat4(0, 0, 0), (L, W) => {
    const c = col(T.floor); const s = rail ? 0.85 + 0.15 * Math.sin(Math.floor((W.x + 9) / 0.5) * 12.9898) : 1;
    return c.multiplyScalar(s);
  });
  const wallPlane = (w, h, x, y, z, ry) => wall.add(new THREE.PlaneGeometry(w, h, Math.ceil(w * 2), Math.ceil(h * 2)), mat4(x, y, z, ry), T.wall);
  const wainH = 1.1;
  wallPlane(18, CEIL - wainH, 0, wainH + (CEIL - wainH) / 2, -11, 0);
  wallPlane(22, CEIL - wainH, -9, wainH + (CEIL - wainH) / 2, 0, Math.PI / 2);
  wallPlane(22, CEIL - wainH, 9, wainH + (CEIL - wainH) / 2, 0, -Math.PI / 2);
  wallPlane(7.9, CEIL - wainH, -5.05, wainH + (CEIL - wainH) / 2, 11, Math.PI);
  wallPlane(7.9, CEIL - wainH, 5.05, wainH + (CEIL - wainH) / 2, 11, Math.PI);
  wallPlane(2.2, CEIL - 2.7, 0, 2.7 + (CEIL - 2.7) / 2, 11, Math.PI);
  // Wainscot panels + chair rail
  const wain = (x0, x1, z0, z1) => matte.box(x0, x1, 0, wainH, z0, z1, T.wain);
  wain(-9, 9, -11, -10.94); wain(-9, -8.94, -11, 11); wain(8.94, 9, -11, 11); wain(-9, -1.1, 10.94, 11); wain(1.1, 9, 10.94, 11);
  for (const [x0, x1, z0, z1] of [[-9, 9, -10.96, -10.9], [-8.96, -8.9, -11, 11], [8.9, 8.96, -11, 11], [-9, -1.1, 10.9, 10.96], [1.1, 9, 10.9, 10.96]]) {
    metal.box(x0, x1, wainH - 0.03, wainH + 0.04, z0, z1, T.trim);
    metal.box(x0, x1, 0, 0.12, z0, z1, T.trim);
  }
  // Wainscot panel moulding (vertical ribs)
  for (let z = -10.5; z <= 10.5; z += 1.1) for (const s of [-1, 1]) matte.box(s * 8.94 - 0.02, s * 8.94 + 0.02, 0.15, wainH - 0.05, z - 0.03, z + 0.03, col(T.wain).multiplyScalar(1.6));
  // Door frame
  metal.box(-1.25, -1.1, 0, 2.85, 10.86, 10.98, T.trim).box(1.1, 1.25, 0, 2.85, 10.86, 10.98, T.trim).box(-1.25, 1.25, 2.7, 2.85, 10.86, 10.98, T.trim);
  // Opaque double doors occlude the outside of the indoor-only scene.
  for (const x of [-.55,.55]) {
    matte.box(x-.543,x+.543,0,2.7,10.97,10.999,T.wain);
    metal.box(x-.43,x+.43,1.06,1.12,10.87,10.97,T.trim);
    metal.box(x-.49,x+.49,.05,.28,10.947,10.97,T.trim);
    mirror.box(x-.21,x+.21,1.48,2.29,10.935,10.97,T.mirror);
  }
  // Aisle runner from the door to the dance floor
  matte.box(-1.05, 1.05, 0.003, 0.012, 5.9, 10.9, T.carpet);
  metal.box(-1.12, -1.05, 0, 0.015, 5.9, 10.9, T.trim).box(1.05, 1.12, 0, 0.015, 5.9, 10.9, T.trim);
  if (!rail) for (const x of [-1.18, 1.18]) glow.box(x - 0.02, x + 0.02, 0, 0.02, 5.9, 10.9, x < 0 ? A : Bc);

  yield;
  // ---------- Stage + runway ----------
  gloss.add(new THREE.PlaneGeometry(11, 6.95, 22, 14).rotateX(-Math.PI / 2), mat4(0, STAGE_Y, -7.475), T.stageTop);
  gloss.add(new THREE.PlaneGeometry(3.2, 3.2, 6, 6).rotateX(-Math.PI / 2), mat4(0, STAGE_Y, -2.4), T.stageTop);
  matte.box(-5.5, 5.5, 0, STAGE_Y - 0.002, -10.95, -4, T.stage).box(-1.6, 1.6, 0, STAGE_Y - 0.002, -4, -0.8, T.stage);
  const lip = (x0, x1, z0, z1) => metal.box(x0, x1, STAGE_Y - 0.06, STAGE_Y + 0.012, z0, z1, rail ? T.trim : 0x3a3f58);
  lip(-5.52, -1.6, -4.03, -3.97); lip(1.6, 5.52, -4.03, -3.97); lip(-1.63, 1.63, -0.83, -0.77);
  lip(-1.63, -1.57, -4, -0.8); lip(1.57, 1.63, -4, -0.8); lip(-5.53, -5.47, -10.95, -4); lip(5.47, 5.53, -10.95, -4);
  // Fascia ribs / LED lip
  for (let x = -5.2; x <= 5.21; x += 0.4) if (Math.abs(x) > 1.7) gloss.box(x - 0.03, x + 0.03, 0.06, STAGE_Y - 0.08, -3.99, -3.95, rail ? T.trim : 0x24203a);
  for (let z = -3.8; z <= -0.9; z += 0.4) for (const s of [-1, 1]) gloss.box(s * 1.6 - 0.02, s * 1.6 + 0.02, 0.06, STAGE_Y - 0.08, z - 0.03, z + 0.03, rail ? T.trim : 0x24203a);
  const ledRun = (ax, az, bx, bz, y, n, c, tagBase) => {
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 0.82) / n;
      dyn.span(ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, az + (bz - az) * t1, y, y + 0.025, 0.025, c, { ...tagBase, i: k, n });
    }
  };
  ledRun(-5.5, -3.95, -1.6, -3.95, 0.04, 14, rail ? A : Bc, { kind: 'chase' });
  ledRun(1.6, -3.95, 5.5, -3.95, 0.04, 14, rail ? A : Bc, { kind: 'chase' });
  ledRun(-1.64, -0.78, 1.64, -0.78, STAGE_Y - 0.05, 10, rail ? A : A, { kind: 'chase' });
  ledRun(-1.64, -4, -1.64, -0.8, STAGE_Y - 0.05, 10, rail ? A : A, { kind: 'chase' });
  ledRun(1.64, -0.8, 1.64, -4, STAGE_Y - 0.05, 10, rail ? A : A, { kind: 'chase' });
  // Rail footlights: shell-shaded bulbs along the stage lip
  if (rail) for (let x = -5.1; x <= 5.11; x += 0.6) if (Math.abs(x) > 1.8) {
    metal.add(new THREE.SphereGeometry(0.09, 10, 6, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI * 0.62), mat4(x, STAGE_Y + 0.02, -4.08), T.trim);
    dyn.add(new THREE.SphereGeometry(0.035, 8, 6), mat4(x, STAGE_Y + 0.05, -4.05), T.c, { kind: 'pulse', p: x * 0.1 });
  }
  yield;
  // Stage steps at both wings
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const w = 0.3 * (3 - k), x0 = s > 0 ? 5.5 : -5.5 - w, x1 = s > 0 ? 5.5 + w : -5.5;
    matte.box(x0, x1, 0, STAGE_Y * (k + 1) / 3, -6.6, -5.6, T.stage);
    metal.box(x0, x1, STAGE_Y * (k + 1) / 3, STAGE_Y * (k + 1) / 3 + 0.01, -5.62, -5.58, T.trim);
  }

  // Poles: brass, flange base + ceiling mount + LED ring
  NIGHTCLUB_POLES.forEach(([x, z], i) => {
    metal.cyl(x, STAGE_Y, CEIL, z, 0.024, 0.024, 16, T.pole);
    metal.cyl(x, STAGE_Y, STAGE_Y + 0.03, z, 0.13, 0.15, 20, T.pole);
    cMetal.cyl(x, CEIL - 0.08, CEIL, z, 0.1, 0.07, 16, T.pole);
    dyn.add(new THREE.TorusGeometry(0.22, 0.012, 6, 32).rotateX(Math.PI / 2), mat4(x, STAGE_Y + 0.01, z), rail ? T.a : T.c, { kind: 'ring', i });
    pool(add, x, STAGE_Y + 0.006, z, 1.25, i ? T.cone[0] : T.cone[1], 1.2);
  });

  yield;
  // Backdrop
  if (rail) {
    const curtain = new THREE.PlaneGeometry(11, 2.0, 132, 1), p = curtain.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, 0.06 * Math.sin(p.getX(k) * 9.5));
    curtain.computeVertexNormals();
    matte.add(curtain, mat4(0, STAGE_Y + 1.0, -10.82), (L) => col(T.backdrop).multiplyScalar(0.55 + 0.45 * (0.5 + 0.5 * Math.sin(L.x * 9.5 + 1.2))));
    metal.box(-5.5, 5.5, STAGE_Y + 1.98, STAGE_Y + 2.04, -10.9, -10.76, T.trim);
    // Art Deco sunburst in brass above the curtain (kept below the proscenium header sightline)
    for (let k = 0; k < 13; k++) {
      const a = Math.PI * (k / 12) - Math.PI / 2;
      metal.add(new THREE.BoxGeometry(0.04, 0.62, 0.02).translate(0, 0.31, 0), mat4(0, STAGE_Y + 2.04, -10.86, 0, 0, -a), T.trim);
    }
    metal.add(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 32, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), mat4(0, STAGE_Y + 2.04, -10.85), T.trim);
  } else {
    matte.box(-5.5, 5.5, STAGE_Y, CEIL - 0.2, -10.98, -10.9, T.backdrop);
    for (let c = 0; c < 11; c++) for (let j = 0; j < 9; j++) {
      const x = -5 + c, y = STAGE_Y + 0.25 + j * 0.36;
      dyn.boxR(x, y, -10.88, 0.7, 0.07, 0.02, 0, (c + j) % 2 ? T.b : T.c, { kind: 'chev', c, j, alt: T.a });
    }
  }
  yield;
  // Proscenium marquee header + pillars
  const hdrCol = rail ? 0x2a140c : 0x0f0c1c;
  matte.box(-5.75, 5.75, 3.45, CEIL, -4.25, -3.95, hdrCol);
  for (const s of [-1, 1]) {
    matte.box(s * 5.5 - 0.25, s * 5.5 + 0.25, 0, 3.45, -4.25, -3.95, hdrCol);
    metal.box(s * 5.5 - 0.27, s * 5.5 + 0.27, 3.4, 3.47, -4.27, -3.93, T.trim);
    for (let k = 0; k < 11; k++) {
      const y = 0.35 + k * 0.29;
      if (rail) dyn.add(new THREE.SphereGeometry(0.045, 8, 6), mat4(s * 5.5, y, -3.92), T.c, { kind: 'bulb', i: k + (s > 0 ? 40 : 0) });
      else dyn.boxR(s * 5.5, y, -3.93, 0.3, 0.12, 0.02, 0, s > 0 ? T.a : T.b, { kind: 'bulb', i: k, alt: T.c });
    }
  }
  metal.box(-5.75, 5.75, 3.43, 3.49, -3.95, -3.9, T.trim).box(-5.75, 5.75, CEIL - 0.06, CEIL, -3.95, -3.9, T.trim);
  signQuad(signs, REG.main, 0, 4.06, -3.9, 4.2, 1.05, 0);
  for (let k = 0; k < 26; k++) {
    const x = -2.4 + k * 4.8 / 25;
    for (const y of [3.53, 4.58]) {
      if (rail) dyn.add(new THREE.SphereGeometry(0.04, 8, 6), mat4(x, y, -3.9), T.c, { kind: 'bulb', i: k + (y > 4 ? 0 : 13) });
      else dyn.boxR(x, y, -3.9, 0.12, 0.04, 0.02, 0, T.a, { kind: 'bulb', i: k, alt: T.b });
    }
  }
  signQuad(signs, REG.marq, -3.55, 0.42, -3.93, 3.4, 0.425, 0);
  signQuad(signs, REG.sub, 3.55, 0.42, -3.93, 3.4, 0.425, 0);

  yield;
  // ---------- Dance floor ----------
  gloss.box(-2.55, 2.55, 0, 0.012, 0.75, 5.85, T.dance);
  for (let ix = 0; ix < 10; ix++) for (let iz = 0; iz < 10; iz++) {
    const x = -2.25 + ix * 0.5, z = 1.05 + iz * 0.5;
    dyn.add(new THREE.PlaneGeometry(0.44, 0.44).rotateX(-Math.PI / 2), mat4(x, 0.016, z), (ix + iz) % 2 ? T.a : T.b,
      { kind: 'tile', u: (ix - 4.5) / 4.5, v: (iz - 4.5) / 4.5, ix, iz, alt: rail ? T.c : T.c });
  }
  ledRun(-2.55, 0.75, 2.55, 0.75, 0.012, 12, rail ? T.c : T.a, { kind: 'chase' });
  ledRun(2.55, 5.85, -2.55, 5.85, 0.012, 12, rail ? T.c : T.a, { kind: 'chase' });
  ledRun(-2.55, 5.85, -2.55, 0.75, 0.012, 12, rail ? T.c : T.b, { kind: 'chase' });
  ledRun(2.55, 0.75, 2.55, 5.85, 0.012, 12, rail ? T.c : T.b, { kind: 'chase' });

  yield;
  // ---------- Booths ----------
  const tableLights = [];
  for (const [s, c] of NIGHTCLUB_BOOTHS) {
    yield;
    const W = (u, v) => [s * (9 - u), c + v];
    const pts = [[2.0, -1.35], [1.36, -1.35]], R = 0.6, u0 = 0.76, h = 0.75;
    for (let k = 7; k >= 0; k--) { const a = Math.PI / 2 * k / 7; pts.push([u0 + R - R * Math.cos(a), -(h + R * Math.sin(a))]); }
    for (let k = 0; k <= 7; k++) { const a = Math.PI / 2 * k / 7; pts.push([u0 + R - R * Math.cos(a), h + R * Math.sin(a)]); }
    pts.push([1.36, 1.35], [2.0, 1.35]);
    for (let k = 0; k < pts.length - 1; k++) {
      const [ua, va] = pts[k], [ub, vb] = pts[k + 1];
      if (Math.hypot(ub - ua, vb - va) < 1e-3) continue;
      const mu = (ua + ub) / 2, mv = (va + vb) / 2;
      let nu = vb - va, nv = -(ub - ua); const nl = Math.hypot(nu, nv); nu /= nl; nv /= nl;
      if (nu * (mu - 1.7) + nv * mv > 0) { nu = -nu; nv = -nv; }
      // outward normal = -(n) towards U centre flipped -> push backrest away from centre
      const ou = -nu, ov = -nv;
      const [ax, az] = W(ua, va), [bx, bz] = W(ub, vb);
      gloss.span(ax, az, bx, bz, 0, 0.3, 0.6, T.boothBase);
      gloss.span(ax, az, bx, bz, 0.3, 0.47, 0.62, T.booth);
      const [cx, cz] = W(ua + ou * 0.38, va + ov * 0.38), [dx, dz] = W(ub + ou * 0.38, vb + ov * 0.38);
      gloss.span(cx, cz, dx, dz, 0.3, 1.12, 0.2, col(T.booth).multiplyScalar(k % 2 ? 0.82 : 1));
      metal.span(cx, cz, dx, dz, 1.12, 1.16, 0.22, T.trim);
      if (!rail) glow.span(cx, cz, dx, dz, 0.02, 0.05, 0.62, T.c);
    }
    // Stadium table on pedestal
    const [tx, tz] = W(2.55, 0);
    gloss.box(tx - 0.5, tx + 0.5, 0.7, 0.75, tz - 0.625, tz + 0.625, T.tableTop);
    for (const v of [-0.625, 0.625]) gloss.cyl(tx, 0.7, 0.75, tz + v, 0.5, 0.5, 24, T.tableTop);
    metal.box(tx - 0.51, tx + 0.51, 0.69, 0.71, tz - 0.63, tz + 0.63, T.trim);
    for (const v of [-0.55, 0.55]) { metal.cyl(tx, 0.02, 0.69, tz + v, 0.045, 0.045, 10, T.trim); metal.cyl(tx, 0, 0.03, tz + v, 0.24, 0.26, 18, T.trim); }
    // Table lamp
    if (rail) {
      metal.cyl(tx, 0.75, 0.95, tz, 0.012, 0.05, 10, T.trim);
      glow.cyl(tx, 0.93, 1.07, tz, 0.06, 0.1, 14, T.a, true);
    } else {
      glow.box(tx - 0.05, tx + 0.05, 0.75, 0.87, tz - 0.05, tz + 0.05, T.a);
    }
    pool(add, tx, 0.755, tz, 0.55, T.a, 0.9);
    tableLights.push({ x: tx, y: 1.6, z: tz, r: 1.2, k: 0.9, c: A });
    // Sconce above booth on wall
    const wx = s * 8.92;
    if (rail) {
      metal.add(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), mat4(wx, 2.35, c), T.trim);
      glow.add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), mat4(wx - s * 0.02, 2.35, c), T.a);
    } else for (const v of [-1.3, 1.3]) glow.box(wx - 0.03, wx + 0.03, 1.4, 3.6, c + v - 0.03, c + v + 0.03, v < 0 ? T.a : T.b);
    tableLights.push({ x: s * 8.6, y: 2.6, z: c, r: 1.1, k: 1.2, c: rail ? A : Cc });
  }

  yield;
  // ---------- Bar ----------
  const z0 = 0.35, z1 = 7.5;
  gloss.box(6.25, 6.81, 0, 1.06, z0 + 0.1, z1 - 0.1, T.barFront);
  for (const z of [z0 + 0.38, z1 - 0.38]) gloss.cyl(6.53, 0, 1.06, z, 0.28, 0.28, 20, T.barFront);
  gloss.box(6.1, 6.9, 1.06, 1.13, z0 + 0.1, z1 - 0.1, rail ? 0x2c140a : 0x1a1a2a);
  for (const z of [z0 + 0.38, z1 - 0.38]) gloss.cyl(6.5, 1.06, 1.13, z, 0.42, 0.42, 24, rail ? 0x2c140a : 0x1a1a2a);
  metal.box(6.09, 6.13, 1.06, 1.13, z0 + 0.1, z1 - 0.1, T.trim);
  metal.add(new THREE.CylinderGeometry(0.025, 0.025, z1 - z0 - 0.6, 10).rotateX(Math.PI / 2), mat4(6.1, 0.2, (z0 + z1) / 2), T.trim);
  for (let z = 0.9; z < 7.1; z += 0.5) {
    if (rail) metal.box(6.235, 6.25, 0.12, 1.0, z - 0.02, z + 0.02, T.trim);
    metal.box(6.1, 6.25, 0.18, 0.21, z - 0.015, z + 0.015, T.trim);
  }
  if (rail) glow.box(6.23, 6.24, 1.0, 1.03, z0 + 0.3, z1 - 0.3, T.a);
  else for (let k = 0; k < 16; k++) dyn.box(6.235, 6.245, 0.15, 0.95, 0.75 + k * 0.38, 0.75 + k * 0.38 + 0.3, k % 2 ? T.a : T.b, { kind: 'chase', i: k, n: 16, alt: T.c });
  // Stools
  for (let z = 1.0; z < 7.2; z += 0.85) {
    metal.cyl(5.72, 0, 0.03, z, 0.2, 0.22, 16, T.trim).cyl(5.72, 0.03, 0.72, z, 0.03, 0.03, 8, T.trim);
    metal.add(new THREE.TorusGeometry(0.17, 0.012, 6, 20).rotateX(Math.PI / 2), mat4(5.72, 0.3, z), T.trim);
    gloss.cyl(5.72, 0.72, 0.8, z, 0.2, 0.18, 18, T.booth);
  }
  yield;
  // Back counter + shelves + mirror
  gloss.box(8.06, 8.99, 0, 0.95, z0, z1, T.barFront).box(8.03, 8.99, 0.95, 1.0, z0, z1, rail ? 0x2c140a : 0x1a1a2a);
  mirror.box(8.96, 8.99, 1.25, 3.05, z0 + 0.15, z1 - 0.15, T.mirror);
  const shelfC = rail ? 0x3a2414 : 0x1c1a2c;
  const bottleCols = rail ? [0x9a5a14, 0x5a7a2a, 0xc8b89a, 0x7a1a12, 0xb88a2a, 0x2a4a3a] : [0x3a8acc, 0xb84ad8, 0xc8d0e0, 0x2ac0a0, 0xd8508a, 0x4a3ab8];
  let bi = 0;
  for (const y of [1.4, 1.9, 2.4]) {
    yield;
    gloss.box(8.6, 8.96, y - 0.03, y, z0 + 0.2, z1 - 0.2, shelfC);
    glow.box(8.93, 8.95, y + 0.005, y + 0.02, z0 + 0.25, z1 - 0.25, rail ? T.a : T.c);
    for (let z = z0 + 0.35; z < z1 - 0.3; z += 0.15) {
      const hh = 0.2 + 0.08 * ((bi * 7) % 5) / 4, r = 0.035 + 0.008 * (bi % 3), c = bottleCols[(bi * 5 + Math.floor(y * 3)) % bottleCols.length];
      const bx = 8.78 + 0.05 * ((bi % 2) - 0.5);
      gloss.cyl(bx, y, y + hh, z, r, r, 8, c).cyl(bx, y + hh, y + hh + 0.09, z, 0.013, r * 0.85, 6, c);
      bi++;
    }
  }
  for (const y of [1.0, 1.4, 1.9, 2.4]) glow.box(8.06, 8.08, y - 0.06, y - 0.04, z0 + 0.2, z1 - 0.2, T.a);
  // Back-bar crown
  metal.box(8.5, 8.99, 3.05, 3.12, z0, z1, T.trim);
  signQuad(signs, REG.bar, 8.94, 3.5, 3.92, 2.2, 0.55, -Math.PI / 2);

  yield;
  // ---------- DJ booth ----------
  matte.box(-5.6, -5.5, 0, 1.15, 8.75, 10.97, T.wain).box(-2.2, -2.1, 0, 1.15, 8.75, 10.97, T.wain);
  metal.box(-5.62, -5.48, 1.15, 1.19, 8.75, 10.97, T.trim).box(-2.22, -2.08, 1.15, 1.19, 8.75, 10.97, T.trim);
  gloss.box(-5.0, -2.72, 0, 1.03, 8.77, 9.43, T.barFront).box(-5.08, -2.64, 1.03, 1.09, 8.72, 9.48, rail ? 0x2c140a : 0x16142a);
  for (const x of [-4.55, -3.17]) {
    gloss.box(x - 0.24, x + 0.24, 1.09, 1.13, 8.86, 9.34, 0x141416);
    metal.cyl(x, 1.13, 1.145, 9.1, 0.16, 0.16, 24, 0x6a6a72);
    gloss.cyl(x, 1.145, 1.15, 9.1, 0.12, 0.12, 20, 0x0c0c0e);
  }
  gloss.box(-4.1, -3.62, 1.09, 1.14, 8.9, 9.32, 0x18181c);
  for (let c = 0; c < 8; c++) for (let j = 0; j < 6; j++) {
    dyn.box(-4.6 + c * 0.2, -4.46 + c * 0.2, 0.3 + j * 0.1, 0.37 + j * 0.1, 8.755, 8.765, j > 4 ? T.b : T.a, { kind: 'meter', c, j, m: 6 });
  }
  ledRun(-5.0, 8.75, -2.72, 8.75, 0.95, 12, rail ? T.c : T.c, { kind: 'chase' });
  yield;
  // Speakers
  const spk = (x, z, ry, hgt) => {
    matte.boxR(x, hgt / 2, z, 0.6, hgt, 0.5, ry, 0x0d0c0c);
    const off = new THREE.Vector3(0, 0, 0.255).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    for (const y of [0.35, hgt - 0.35]) metal.add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20).rotateX(Math.PI / 2), mat4(x + off.x, y, z + off.z, ry), 0x2a2a2e);
  };
  spk(-6.3, 9.9, Math.PI, 1.4); spk(-6.6, -8.4, Math.PI / 2, 1.5); spk(6.6, -8.4, -Math.PI / 2, 1.5);

  // High-top cocktail tables in the front right lounge
  for (const [x, z] of [[3.5, 8.6], [5.9, 9.5]]) {
    gloss.cyl(x, 1.02, 1.06, z, 0.36, 0.36, 24, T.tableTop);
    metal.cyl(x, 0.02, 1.02, z, 0.035, 0.035, 10, T.trim).cyl(x, 0, 0.03, z, 0.26, 0.28, 18, T.trim);
    glow.cyl(x, 1.06, 1.12, z, 0.035, 0.035, 10, rail ? T.a : T.b);
    tableLights.push({ x, y: 2, z, r: 0.9, k: 0.6, c: rail ? A : Bc });
  }

  // Exit sign over door (inside face)
  matte.box(-0.45, 0.45, 2.95, 3.25, 10.86, 10.94, 0x101010);
  signQuad(signs, REG.exit, 0, 3.1, 10.85, 0.6, 0.3, Math.PI);
  // Side wall subtitle sign by the stage (left wall), mirrored deco panel opposite
  signQuad(signs, REG.sub, -8.93, 3.2, -7.2, 3.6, 0.45, Math.PI / 2);
  mirror.box(8.96, 8.99, 1.3, 3.6, -9.6, -4.8, T.mirror);
  metal.box(8.94, 8.99, 1.25, 1.3, -9.65, -4.75, T.trim).box(8.94, 8.99, 3.6, 3.65, -9.65, -4.75, T.trim);

  yield;
  // ---------- Ceiling (cutaway) ----------
  cMatte.add(new THREE.PlaneGeometry(18, 22, 18, 22).rotateX(Math.PI / 2), mat4(0, CEIL, 0), T.ceil);
  if (rail) {
    for (let x = -9; x <= 9; x += 3) cMatte.box(Math.max(-9,x - 0.12), Math.min(9,x + 0.12), CEIL - 0.3, CEIL, -11, 11, 0x24120c);
    for (let z = -11; z <= 11; z += 2.75) cMatte.box(-9, 9, CEIL - 0.3, CEIL, Math.max(-11,z - 0.12), Math.min(11,z + 0.12), 0x24120c);
    // Chandeliers: brass hoops with amber candle bulbs
    for (const [x, z, r] of [[0, 3.3, 1.0], [0, 8.6, 0.6], [-6.4, 2.1, 0.45], [6.4, -2.3, 0.45]]) {
      cMetal.cyl(x, CEIL - 0.9, CEIL, z, 0.012, 0.012, 6, T.trim);
      for (const [rr, yy] of [[r, CEIL - 1.05], [r * 0.6, CEIL - 0.85]]) {
        cMetal.add(new THREE.TorusGeometry(rr, 0.018, 6, 40).rotateX(Math.PI / 2), mat4(x, yy, z), T.trim);
        const nB = Math.round(rr * 14);
        for (let k = 0; k < nB; k++) {
          const a = TAU * k / nB;
          cGlow.add(new THREE.SphereGeometry(0.035, 8, 6).scale(1, 1.5, 1), mat4(x + Math.cos(a) * rr, yy + 0.06, z + Math.sin(a) * rr), T.c);
        }
      }
    }
  } else {
    for (const [r, c] of [[2.7, T.a], [2.1, T.b], [1.5, T.c]]) cGlow.add(new THREE.TorusGeometry(r, 0.025, 6, 64).rotateX(Math.PI / 2), mat4(0, CEIL - 0.25, 3.3), c);
    for (const r of [2.7, 2.1, 1.5]) for (let k = 0; k < 4; k++) { const a = TAU * k / 4 + 0.4; cMetal.cyl(Math.cos(a) * r, CEIL - 0.25, CEIL, 3.3 + Math.sin(a) * r, 0.006, 0.006, 4, T.trim); }
    for (const x of [-6.4, 6.4]) cGlow.box(x - 0.03, x + 0.03, CEIL - 0.02, CEIL - 0.005, -10, 10, x < 0 ? T.b : T.a);
    for (const z of [-2.3, 2.1, 6.5]) cGlow.add(new THREE.TorusGeometry(0.5, 0.02, 6, 32).rotateX(Math.PI / 2), mat4(-7.0, CEIL - 0.6, z), T.c);
    cGlow.add(new THREE.TorusGeometry(0.5, 0.02, 6, 32).rotateX(Math.PI / 2), mat4(7.0, CEIL - 0.6, -2.3), T.c);
  }
  yield;
  // Bar pendants
  for (let z = 1.2; z < 7; z += 1.4) {
    cMetal.cyl(6.5, CEIL - 1.5, CEIL, z, 0.006, 0.006, 4, T.trim);
    if (rail) cGlow.add(new THREE.SphereGeometry(0.11, 14, 10), mat4(6.5, CEIL - 1.55, z), T.a);
    else cGlow.cyl(6.5, CEIL - 2.0, CEIL - 1.5, z, 0.025, 0.025, 8, z % 2.8 < 1.4 ? T.a : T.b);
  }
  // Stage truss with can lights
  const tz = -4.7, ty = 4.1;
  for (const [dy, dz] of [[0, -0.2], [0, 0.2], [-0.4, -0.2], [-0.4, 0.2]]) cMetal.add(new THREE.CylinderGeometry(0.025, 0.025, 10.6, 8).rotateZ(Math.PI / 2), mat4(0, ty + dy, tz + dz), 0x2a2a2e);
  for (let x = -5.2; x < 5.2; x += 0.4) for (const dz of [-0.2, 0.2]) cMetal.span(x, tz + dz, x + 0.4, tz + dz, ty - 0.38, ty - 0.02, 0.015, 0x2a2a2e);
  for (const x of [-5.1, 5.1]) cMetal.cyl(x, ty, CEIL, tz, 0.03, 0.03, 8, 0x2a2a2e);
  const cans = [];
  const canAt = (x, y, z, tx, ty2, tz2, c, radius) => {
    const dir = new THREE.Vector3(tx - x, ty2 - y, tz2 - z), len = dir.length(); dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    cMetal.add(new THREE.CylinderGeometry(0.11, 0.13, 0.3, 14).translate(0, 0.05, 0), m, 0x18181a);
    cGlow.add(new THREE.CircleGeometry(0.1, 14).rotateX(Math.PI / 2).translate(0, -0.105, 0), m, c);
    cone(add, m, len, radius, c, z > 0 ? .32 : .85);
    cans.push({ x, y, z });
  };
  NIGHTCLUB_POLES.forEach(([x, z], i) => canAt(x * 0.8, ty - 0.45, tz + 0.25, x, STAGE_Y, z, T.cone[i % 2], 1.0));
  canAt(0, ty - 0.45, tz - 0.25, 0, STAGE_Y, -8.6, T.cone[0], 1.6);
  for (const x of [-1.2, 1.2]) canAt(x, CEIL - 0.25, 3.3, x * 0.6, 0, 3.3, T.cone[1], 1.4);
  pool(add, 0, STAGE_Y + 0.006, -8.6, 1.8, T.cone[0], 0.9);
  pool(add, 0, 0.02, 3.3, 2.2, T.cone[1], 0.6);
  pool(add, 7.4, 1.0, 3.9, 1.6, T.a, 0.35);

  yield;
  // ---------- Bake ----------
  const pools = [
    { x: 0, y: 3.6, z: -6.8, r: 3.6, k: 1.1, c: col(T.cone[0]) },
    ...NIGHTCLUB_POLES.map(([x, z], i) => ({ x, y: 2.4, z, r: 1.6, k: 1.0, c: col(T.cone[i % 2]) })),
    { x: 0, y: 2.6, z: 3.3, r: 3.0, k: 0.8, c: rail ? Bc : Cc },
    { x: 7.2, y: 2.6, z: 3.9, r: 2.6, k: 0.9, c: A },
    { x: -3.86, y: 1.8, z: 9.3, r: 1.6, k: 0.8, c: rail ? A : Bc },
    { x: 0, y: 3.0, z: 10.7, r: 0.8, k: 0.5, c: col(0x40ff70) },
    { x: 0, y: 3.9, z: -3.6, r: 2.2, k: 0.7, c: Cc },
    ...tableLights,
  ];
  for (const b of [matte, gloss, metal, wall, mirror]) yield* b.bake(pools, T.amb);
  yield* cMatte.bake(pools, T.amb * 0.8); yield* cMetal.bake(pools, T.amb);

  yield;
  // ---------- Materials + meshes ----------
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const basic = (o) => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, ...o });
  const additive = (o) => basic({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...o });
  const wallTex = makeTexture(wallCanvas(style), true);
  yield;
  const signTex = makeTexture(signAtlas(T), false);
  const meshes = [
    [matte, std({ roughness: 0.85, metalness: 0 }), 'Nightclub matte'],
    [gloss, std({ roughness: 0.28, metalness: 0.05 }), 'Nightclub lacquer'],
    [metal, std({ roughness: 0.32, metalness: 0.85 }), 'Nightclub brass'],
    [wall, std({ roughness: rail ? 0.95 : 0.6, metalness: 0, map: wallTex }), 'Nightclub walls', wallTex],
    [mirror, std({ roughness: 0.06, metalness: 0.9 }), 'Nightclub mirror'],
    [glow, basic(), 'Nightclub glow'],
    [dyn, basic(), 'Nightclub animated lights'],
    [add, additive({ opacity: .32 }), 'Nightclub light volumes'],
    [signs, signTex ? basic({ vertexColors: false, map: signTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      : basic({ vertexColors: false, color: 0x2a1418, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 'Nightclub signs', signTex],
  ];
  const built = {};
  for (const [b, m, name, tex] of meshes) {
    yield;
    const mesh = b.build(m, name); if (!mesh) { tex?.dispose(); continue; }
    if (tex) mesh.userData.ownedTexture = tex;
    if (b === add || b === signs) mesh.renderOrder = 2;
    group.add(mesh); built[name] = mesh;
  }
  for (const [b, m, name] of [[cMatte, std({ roughness: 0.9 }), 'Ceiling'], [cMetal, std({ roughness: 0.35, metalness: 0.8 }), 'Ceiling fixtures'], [cGlow, basic(), 'Ceiling glow']]) {
    const mesh = b.build(m, name); if (mesh) ceiling.add(mesh);
  }
  group.add(ceiling);

  yield;
  // Sweeping beams from the truss ends (slow, no strobe)
  const sweeps = [];
  for (const [x, c] of [[-4.8, T.cone[1]], [4.8, T.cone[0]]]) {
    const b = new Batch(); cone(b, new THREE.Matrix4(), 5.2, 1.1, c, 0.8);
    const mesh = b.build(additive({opacity:.39}), 'Nightclub sweep beam');
    mesh.matrixAutoUpdate = true; mesh.position.set(x, ty - 0.3, tz + 0.1); mesh.renderOrder = 2;
    group.add(mesh); sweeps.push(mesh);
  }

  // Real lights: two stage spots + one bar fill
  const spots = [];
  for (const [x, z, c] of [[-2.2, -4.4, T.cone[0]], [2.2, -4.4, T.cone[1]]]) {
    const s = new THREE.SpotLight(c, 14, 11, 0.6, 0.55, 1.6);
    s.position.set(x, ty, z); s.target.position.set(x * 0.4, STAGE_Y, -5.6);
    s.castShadow = false; s.name = 'Nightclub stage spot';
    group.add(s, s.target); spots.push(s);
  }
  const barLight = new THREE.PointLight(T.a, 5, 6, 1.8); barLight.position.set(7.2, 2.7, 3.9); barLight.name = 'Nightclub bar light';
  group.add(barLight);

  yield;
  // Soft grounding beneath fixtures and patrons, one batch. Keep them
  // independent of the animated, unlit dance tiles and overhead stage wash.
  const positions=[],rgba=[],indices=[];
  function contact(x,z,rx,rz,strength,y=.005) {
    const start=positions.length/3;
    for(const [r,opacity] of [[0,strength],[.48,strength*.53],[1,0]]) {
      for(let j=0;j<20;j++){
        const a=TAU*j/20;
        positions.push(x+r*rx*Math.cos(a),y,z+r*rz*Math.sin(a));
        rgba.push(.006,.002,.01,opacity);
      }
    }
    for(let off=start;off<start+40;off+=20)for(let j=0;j<20;j++) {
      const k=off+j,l=off+(j+1)%20;
      indices.push(k,l,k+20,l,l+20,k+20);
    }
  }
  for(const s of [-1,1]) {
    contact(s*1.68,3.45,.54,.36,.77,.022);
    contact(s*1.68,3.7,.64,.93,.38,.021);
  }
  for (const [s,z] of NIGHTCLUB_BOOTHS)contact(s*7.26,z,1.74,1.75,.64);
  for(let z=1;z<7.2;z+=.85)contact(5.72,z,.49,.38,.74);
  for(const [x,z] of [[3.5,8.6],[5.9,9.5],[-6.3,9.9],[-6.6,-8.4],[6.6,-8.4]])contact(x,z,.7,.61,.66);
  const shadeGeo=new THREE.BufferGeometry();
  shadeGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shadeGeo.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
  shadeGeo.setIndex(indices);
  const shadows=new THREE.Mesh(shadeGeo,basic({transparent:true,depthWrite:false}));
  shadows.name='Dance floor and lounge contacts';
  group.add(shadows);

  // ---------- Animation ----------
  const dynMesh = built['Nightclub animated lights'];
  const colorAttr = dynMesh?.geometry.attributes.color;
  const addMat = built['Nightclub light volumes']?.material, signMat = built['Nightclub signs']?.material;
  const signBase = signMat ? signMat.color.clone() : null;
  const sm = (x) => 0.5 + 0.5 * Math.cos(TAU * x);
  let last = -1;
  group.userData.theme = style;
  group.userData.clubName = T.name;
  group.userData.bpm = T.bpm;
  group.userData.updateNight = (time = 0, beat, tip = 0) => {
    const t = Number.isFinite(time) ? time : 0;
    const b = Number.isFinite(beat) ? beat : t * T.bpm / 60;
    const tk = Math.max(0, Math.min(1, tip === true ? 1 : Number(tip) || 0));
    const pulse = sm(b);
    if (colorAttr && Math.abs(t - last) > 1 / 75) {
      last = t;
      const a = colorAttr.array;
      for (const g of dyn.tags) {
        let k = 1, m = 0;
        switch (g.kind) {
          case 'tile': {
            if (rail) {
              const r = Math.hypot(g.u, g.v);
              k = 0.16 + 0.84 * Math.pow(sm(r * 0.9 - b * 0.5), 2) * ((g.ix + g.iz) % 2 ? 1 : 0.7);
              m = 0.5 + 0.5 * Math.sin(b * Math.PI / 8 + g.u * 1.5);
            } else {
              const ang = Math.atan2(g.v, g.u);
              k = 0.12 + 0.88 * Math.max(Math.pow(sm(ang / Math.PI - b * 0.25), 3), Math.pow(sm((g.u + g.v) * 0.6 - b * 0.5), 4));
              m = 0.5 + 0.5 * Math.sin(ang + t * 0.3);
            }
            break;
          }
          case 'chase': k = 0.35 + 0.65 * Math.pow(sm(g.i / 6 - b * 0.25), 2); m = g.alt ? sm(g.i / g.n - t * 0.05) : 0; break;
          case 'bulb': k = 0.4 + 0.6 * Math.pow(sm(g.i / 3 - b * 0.5), 2); m = g.alt ? sm(g.i / 11 - b * 0.125) : 0; break;
          case 'pulse': k = 0.7 + 0.3 * sm(b * 0.5 + g.p); break;
          case 'ring': k = 0.55 + 0.35 * pulse + 0.6 * tk; break;
          case 'meter': {
            const level = (0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.3 + g.c * 1.7))) * (0.65 + 0.35 * pulse);
            k = 0.07 + 0.93 * Math.max(0, Math.min(1, level * g.m - g.j)); break;
          }
          case 'chev': k = 0.15 + 0.85 * Math.pow(sm(g.j * 0.11 + Math.abs(g.c - 5) * 0.09 - b * 0.25), 3); m = sm(g.c / 11 - t * 0.04); break;
          default: break;
        }
        if (g.kind !== 'ring' && g.kind !== 'meter') k *= 1 + 0.35 * tk;
        const base = g.base, alt = g.alt || base;
        const r = (base.r + (alt.r - base.r) * m) * k, gg = (base.g + (alt.g - base.g) * m) * k, bb = (base.b + (alt.b - base.b) * m) * k;
        for (let v = g.s, e = g.s + g.n; v < e; v++) { a[v * 3] = r; a[v * 3 + 1] = gg; a[v * 3 + 2] = bb; }
      }
      colorAttr.needsUpdate = true;
    }
    if (addMat) addMat.color.setScalar(0.85 + 0.12 * Math.sin(t * 0.5) + 0.1 * pulse + 0.25 * tk);
    if (signMat && signBase) signMat.color.copy(signBase).multiplyScalar(0.9 + 0.1 * Math.sin(t * 1.3));
    sweeps.forEach((s, i) => {
      s.rotation.set(-(0.3 + 0.15 * Math.cos(t * 0.27 + i)), 0, (i ? -1 : 1) * (0.45 + 0.3 * Math.sin(t * 0.35 + i * 1.7)));
      s.material.color.setScalar(0.7 + 0.2 * pulse);
    });
    spots.forEach((s, i) => { s.intensity = 14 * (0.85 + 0.15 * sm(b * 0.5 + i * 0.5)) * (1 + 0.5 * tk); });
    barLight.intensity = 5 * (0.92 + 0.08 * Math.sin(t * 0.7));
  };
  group.userData.updateNight(0, 0, 0);
  return group;
}
