// Stand-in ruin, used only when the shared destruction session is off (destruct-view.js owns the structural ruin
// otherwise): an ash-covered slab, jagged charred stubs of the walls, fallen beams and rubble, and the brick
// chimney still standing. A masonry shell keeps its walls; inside it there is only the burnt-out debris. Ruins are
// one merged mesh each, lit by the scene and the firelight, and stay for the session.
import * as THREE from 'three';
import { frontOf } from './houses.js';

const ASH = new THREE.Color(0x3a3532);
const CHAR = new THREE.Color(0x141110);
const EMBERED = new THREE.Color(0x2a1a12);
const BRICK = new THREE.Color(0x6e3b2e);
const SOOTY_BRICK = new THREE.Color(0x2e1d18);
const STONE = new THREE.Color(0x6f6860);

/** Deterministic random numbers for a ruin (so a ruin looks the same if rebuilt). */
function rand(seed) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();
const CUBE = [
  // +x, -x, +y, -y, +z, -z faces as quads (4 corners each) with normals
  [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], [1, 0, 0]],
  [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1], [-1, 0, 0]],
  [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [0, 1, 0]],
  [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [0, -1, 0]],
  [[1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1], [0, 0, 1]],
  [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1], [0, 0, -1]],
];

export class Builder {
  constructor() { this.pos = []; this.nrm = []; this.col = []; }

  /** A box centred at (x, y, z), size (sx, sy, sz), turned by yaw then tilted by pitch/roll. topShade darkens the top. */
  box(x, y, z, sx, sy, sz, color, { yaw = 0, pitch = 0, roll = 0, top = null } = {}) {
    _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
    _m.compose(_v.set(x, y, z), _q, _s.set(sx / 2, sy / 2, sz / 2));
    for (const [a, b, c, d, n] of CUBE) {
      _n.set(n[0], n[1], n[2]).applyQuaternion(_q);
      const corners = [a, b, c, d].map(p => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(_m));
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const p = corners[i];
        this.pos.push(p.x, p.y, p.z);
        this.nrm.push(_n.x, _n.y, _n.z);
        const k = top && [a, b, c, d][i][1] > 0 ? top : color;
        this.col.push(k.r, k.g, k.b);
      }
    }
  }

  /** A flat polygon at height y (triangulated), coloured with a little noise. */
  slab(poly, y, color, r) {
    const pts = poly.map(([x, z]) => new THREE.Vector2(x, z));
    const tris = THREE.ShapeUtils.triangulateShape(pts, []);
    for (const t of tris) {
      for (const i of [t[0], t[2], t[1]]) {
        this.pos.push(pts[i].x, y, pts[i].y);
        this.nrm.push(0, 1, 0);
        _c.copy(color).multiplyScalar(0.85 + 0.3 * r());
        this.col.push(_c.r, _c.g, _c.b);
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** Point in polygon (x, z). */
function inside(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/**
 * Build a ruin's geometry. info: {id, poly (original outline), floor, eave, ridge, style, kind}; style: 'rubble' | 'shell'.
 * @returns {{geometry: THREE.BufferGeometry, chimney: number[]|null, embers: number[][]}}
 */
export function ruinGeometry(info, style = 'rubble') {
  const poly = info.poly;
  const r = rand((typeof info.id === 'number' ? info.id : String(info.id).length * 977) * 31 + poly.length * 7 + Math.round(poly[0][0] * 13));
  const B = new Builder();
  const floor = info.floor;
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const height = Math.max(2.5, (info.eave ?? floor + 3) - floor);
  // Ash over the slab.
  B.slab(poly, floor + 0.06, ASH, r);
  const embers = [];
  if (style !== 'shell') {
    // Charred wall stubs: jagged posts and boards along each edge, taller at corners.
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3) continue;
      const yaw = -Math.atan2(bz - az, bx - ax);
      const steps = Math.max(1, Math.round(len / 0.9));
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        const corner = Math.min(t, 1 - t) * len < 1.2;
        const h = corner && r() < 0.6 ? 1.2 + r() * Math.min(2.2, height * 0.6) : r() < 0.3 ? 0.15 : 0.25 + r() * 1.1;
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        B.box(x, floor + h / 2, z, len / steps + 0.02, h, 0.16, CHAR, { yaw, roll: (r() - 0.5) * 0.06, top: EMBERED });
        if (r() < 0.25) B.box(x, floor + h + 0.25, z, 0.12, 0.6 + r() * 0.8, 0.12, CHAR, { yaw, roll: (r() - 0.5) * 0.5 });
      }
    }
  }
  // Fallen beams and rubble heaps inside the outline.
  const area = Math.max(10, (maxX - minX) * (maxZ - minZ));
  const beams = Math.min(60, Math.round(area / 3.5));
  for (let k = 0, tries = 0; k < beams && tries < beams * 6; tries++) {
    const x = minX + r() * (maxX - minX), z = minZ + r() * (maxZ - minZ);
    if (!inside(x, z, poly)) continue;
    k++;
    const len = 1.5 + r() * 3.8;
    const lift = r() * 0.6;
    B.box(x, floor + 0.15 + lift * 0.5, z, len, 0.18 + r() * 0.1, 0.16 + r() * 0.08, r() < 0.2 ? EMBERED : CHAR,
      { yaw: r() * Math.PI, pitch: (r() - 0.5) * 0.25, roll: (r() - 0.5) * 0.7 });
    if (r() < 0.45) {
      const s = 0.4 + r() * 1.2;
      B.box(x + (r() - .5), floor + s * 0.2, z + (r() - .5), s * 1.6, s * 0.45, s * 1.3, r() < 0.5 ? ASH : CHAR, { yaw: r() * 3, roll: (r() - .5) * .3 });
    }
    if (embers.length < 10 && r() < 0.3) embers.push([x, floor + 0.3, z]);
  }
  // The chimney stands.
  let chimney = null;
  const S = info.style ?? {};
  const residential = info.kind === 'house' || info.kind == null || info.kind === 'residential';
  const has = S.chimney && S.chimney !== 'none' ? S.chimney : residential && r() < 0.65 ? 'brick' : null;
  if (has && style !== 'shell') {
    const F = frontOf({ poly, front: info.front ?? undefined, door: info.door });
    const ru = [-Math.cos(F), -Math.sin(F)], fv = [Math.sin(F), -Math.cos(F)];
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of poly) {
      const u = (x - cx) * ru[0] + (z - cz) * ru[1], v = (x - cx) * fv[0] + (z - cz) * fv[1];
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const side = S.chimneySide ?? 'left';
    const u = side === 'centre' ? (u0 + u1) / 2 + (u1 - u0) * 0.12 : side === 'left' ? u0 - 0.25 : u1 + 0.25;
    const v = (v0 + v1) / 2 + (v1 - v0) * 0.15;
    const x = cx + u * ru[0] + v * fv[0], z = cz + u * ru[1] + v * fv[1];
    const top = Math.max(floor + height + 1.6, (info.ridge ?? floor + height) + 0.8);
    const w = side === 'centre' ? 0.9 : 1.1;
    const brick = has === 'stone' ? STONE : BRICK;
    const yaw = -Math.atan2(ru[1], ru[0]);
    const tall = top - floor;
    // Blackened above where the roof burned around it, cleaner near the ground.
    B.box(x, floor + tall * 0.3, z, side === 'centre' ? 0.9 : 0.7, tall * 0.6, w, brick, { yaw });
    B.box(x, floor + tall * 0.75, z, side === 'centre' ? 0.86 : 0.66, tall * 0.5, w - 0.04, SOOTY_BRICK, { yaw });
    B.box(x, top + 0.06, z, side === 'centre' ? 1 : 0.8, 0.12, w + 0.1, SOOTY_BRICK, { yaw });
    // Firebox opening facing in, with charred hearth.
    B.box(x - ru[0] * 0.3 * (side === 'left' ? -1 : 1), floor + 0.45, z - ru[1] * 0.3 * (side === 'left' ? -1 : 1), 0.2, 0.8, 0.7, CHAR, { yaw });
    chimney = [x, floor, z, top];
  }
  return { geometry: B.geometry(), chimney, embers };
}

export class FireRuins {
  constructor(scene) {
    this.scene = scene;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.group = new THREE.Group();
    this.group.name = 'fire ruins';
    scene.add(this.group);
    this.byId = new Map();
  }

  /** Add (once) the ruin of a building. Returns the record. */
  add(info, style) {
    if (this.byId.has(info.id)) return this.byId.get(info.id);
    const { geometry, chimney, embers } = ruinGeometry(info, style);
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.name = `ruin ${info.id}`;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    const rec = { id: info.id, mesh, chimney, embers, style };
    this.byId.set(info.id, rec);
    return rec;
  }

  dispose() {
    this.group.removeFromParent();
    for (const r of this.byId.values()) r.mesh.geometry.dispose();
    this.material.dispose();
    this.byId.clear();
  }
}
