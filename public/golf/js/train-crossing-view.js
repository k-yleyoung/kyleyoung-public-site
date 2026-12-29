// Grade crossing devices: crossbucks, flashing-light masts with their bells, gate mechanisms and striped arms, and
// the stop sign at Cowgill St. One mesh for all masts and one for all arms; gate arms turn; the lamps glow through TrainView.
// Device frame: x toward the road (right of the way the device faces), y up, a toward the oncoming driver.
import * as THREE from 'three';
import { Geo } from './train-geometry.js';
import { place } from './train-view.js';
import { addBatch, batchCityMesh } from './city-batches.js';
import { mergeGeometries } from './scenery.js';
import { forgetGroup, releaseGroup } from './gpu-release.js';

const paint = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b, 0]; };
const GALV = paint(0xb9b8b1), WHITE = paint(0xf1f0ea), INK = paint(0x1d1e1f), BLACK = paint(0x161617);
const RED = paint(0xb3201a), LENS = paint(0x5a1210), CONCRETE = paint(0x9c9a92), CABINET = paint(0x8e918c);
const YELLOW = paint(0xd8b21e), POST = paint(0xd9d7cf);
/** How far away a mast still covers a tenth of a pixel or two (m). */
const REACH = 2500;

// 5 x 7 letters for the crossbuck legend and the stop sign.
const LETTERS = {
  R: [30, 17, 17, 30, 20, 18, 17], A: [14, 17, 17, 31, 17, 17, 17], I: [31, 4, 4, 4, 4, 4, 31],
  L: [16, 16, 16, 16, 16, 16, 31], O: [14, 17, 17, 17, 17, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15], S: [15, 16, 16, 14, 1, 1, 30], N: [17, 25, 25, 21, 19, 19, 17],
  G: [14, 17, 16, 23, 17, 17, 15], T: [31, 4, 4, 4, 4, 4, 4], P: [30, 17, 17, 30, 16, 16, 16],
};

/** Letters on a plane: (u, v) -> [x, y, a] maps the sign's own axes. */
function legend(g, text, cell, map, col) {
  const left = -((text.length * 6 - 1) * cell) / 2;
  [...text].forEach((ch, i) => (LETTERS[ch] ?? []).forEach((row, j) => {
    for (let bit = 0; bit < 5; bit++) {
      if (!(row & (1 << (4 - bit)))) continue;
      const u = left + (i * 6 + bit) * cell, v = 3.5 * cell - j * cell;
      g.quad(map(u, v), map(u + cell, v), map(u + cell, v - cell), map(u, v - cell), col, [0, 0, 1]);
    }
  }));
}

/** Two crossed blades (1.22 x 0.23 m) at height y on the front of a mast. */
function crossbuck(g, y, a) {
  for (const [angle, text, off] of [[Math.PI / 4, 'RAILROAD', 0], [-Math.PI / 4, 'CROSSING', 0.012]]) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const map = (depth) => (u, v) => [u * c - v * s, y + u * s + v * c, a + off + depth];
    const m0 = map(0), m1 = map(0.018);
    const corners = [[-0.61, -0.115], [0.61, -0.115], [0.61, 0.115], [-0.61, 0.115]];
    g.quad(...corners.map(([u, v]) => m1(u, v)), WHITE, [0, 0, 1]);
    g.quad(...corners.map(([u, v]) => m0(u, v)), GALV, [0, 0, -1]);
    for (let i = 0; i < 4; i++) {
      const [u0, v0] = corners[i], [u1, v1] = corners[(i + 1) % 4];
      const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
      g.quad(m0(u0, v0), m0(u1, v1), m1(u1, v1), m1(u0, v0), GALV, [mu * c - mv * s, mu * s + mv * c, 0]);
    }
    // Black border and letters.
    const ink = map(0.019);
    for (const [u0, v0, u1, v1] of [[-0.61, -0.115, 0.61, -0.1], [-0.61, 0.1, 0.61, 0.115], [-0.61, -0.115, -0.595, 0.115], [0.595, -0.115, 0.61, 0.115]]) {
      g.quad(ink(u0, v0), ink(u1, v0), ink(u1, v1), ink(u0, v1), INK, [0, 0, 1]);
    }
    legend(g, text, 0.021, ink, INK);
  }
  g.box(-0.05, 0.05, y - 0.05, y + 0.05, a - 0.02, a + 0.04, GALV);
}

/** A red octagon with STOP at height y (0.76 m across). */
function stopSign(g, y, a) {
  const r = 0.38 / Math.cos(Math.PI / 8);
  const ring = Array.from({ length: 8 }, (_, i) => {
    const t = Math.PI / 8 + i * Math.PI / 4;
    return [Math.cos(t) * r, y + Math.sin(t) * r];
  });
  for (let i = 0; i < 8; i++) {
    const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % 8];
    g.tri([0, y, a + 0.012], [x0, y0, a + 0.012], [x1, y1, a + 0.012], RED, [0, 0, 1]);
    g.tri([0, y, a], [x0, y0, a], [x1, y1, a], GALV, [0, 0, -1]);
  }
  legend(g, 'STOP', 0.03, (u, v) => [u, y + v, a + 0.014], WHITE);
}

/** One flashing-light unit: a black 0.6 m background with a hooded red lens, facing +a (dir 1) or -a (dir -1). */
function lampUnit(g, x, y, a, dir) {
  const ring = 16, R = 0.3, r = 0.15;
  for (let i = 0; i < ring; i++) {
    const t0 = i / ring * Math.PI * 2, t1 = (i + 1) / ring * Math.PI * 2;
    const P = (t, rad, d) => [x + Math.cos(t) * rad, y + Math.sin(t) * rad, a + dir * d];
    g.tri(P(0, 0, 0.02), P(t0, R, 0.02), P(t1, R, 0.02), BLACK, [0, 0, dir]);
    g.tri(P(0, 0, 0.028), P(t0, r, 0.028), P(t1, r, 0.028), LENS, [0, 0, dir]);
    if (t0 < Math.PI * 1.05) {
      // The hood over the top half of the lens.
      g.quad(P(t0, r + 0.03, 0.03), P(t1, r + 0.03, 0.03), P(t1, r + 0.03, 0.24), P(t0, r + 0.03, 0.24), BLACK,
        [Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2), 0]);
    }
  }
  g.box(x - 0.12, x + 0.12, y - 0.12, y + 0.12, Math.min(a, a - dir * 0.2), Math.max(a, a - dir * 0.2), BLACK);
}

/** The fixed parts of one device. Returns lamp spots [{x, y, a, dir}] in the device frame. */
function device(g, protection) {
  const lamps = [];
  const mastTop = protection === 'gates' ? 4.7 : protection === 'flashers' ? 4.45 : 3.75;
  g.box(-0.45, 0.45, -0.3, 0.12, -0.45, 0.45, CONCRETE);
  if (protection === 'crossbucks' || protection === 'stop') {
    g.box(-0.05, 0.05, 0, mastTop, -0.05, 0.05, POST);
    g.box(-0.052, 0.052, 0.6, 1.8, 0.05, 0.052, WHITE); // reflective strip
    crossbuck(g, 3.25, 0.06);
    if (protection === 'stop') stopSign(g, 2.2, 0.06);
    return lamps;
  }
  // Galvanized mast, crossbuck on top, the light crossarm, the bell and the junction box.
  g.cylY(0, 0, 0.07, 0.12, mastTop, 10, GALV);
  g.box(-0.16, 0.16, 0.12, 0.3, -0.16, 0.16, GALV);
  crossbuck(g, mastTop - 0.55, 0.09);
  const y = mastTop - 1.6;
  g.box(-0.62, 0.62, y - 0.04, y + 0.04, -0.04, 0.04, GALV);
  for (const dir of [1, -1]) {
    for (const x of [-0.42, 0.42]) {
      lampUnit(g, x, y, dir * 0.06, dir);
      lamps.push({ x, y, a: dir * 0.14, dir });
    }
  }
  g.cylY(0, 0, 0.13, mastTop + 0.02, mastTop + 0.16, 10, BLACK); // electronic bell
  g.box(-0.04, 0.04, mastTop, mastTop + 0.04, -0.04, 0.04, BLACK);
  g.box(-0.22, 0.22, 1.0, 1.55, -0.32, -0.12, CABINET);
  if (protection === 'gates') {
    // Gate mechanism on the road side of the mast, with the counterweight arm and the arm's root.
    g.box(0.18, 0.62, 0.3, 1.55, -0.2, 0.2, CABINET);
    g.box(0.2, 0.6, 1.55, 1.62, -0.22, 0.22, GALV);
  }
  return lamps;
}

/** A striped gate arm along +x from its pivot, with its three lamps; counterweights behind the pivot. */
function armGeometry(length) {
  const g = new Geo();
  const stripe = 0.41;
  for (let x = 0.25, k = 0; x < length; x += stripe, k++) {
    const x1 = Math.min(length, x + stripe);
    const t = 0.075 * (1 - 0.45 * x / length);
    g.box(x, x1, -t, t, -0.05, 0.05, k % 2 ? WHITE : RED);
  }
  g.box(-0.1, 0.25, -0.12, 0.12, -0.08, 0.08, GALV);
  g.box(-0.95, -0.1, -0.05, 0.05, -0.06, 0.06, GALV);
  g.box(-1.05, -0.7, -0.22, 0.12, -0.1, 0.1, BLACK); // counterweight
  for (const f of [0.38, 0.68, 0.98]) {
    const x = f * length;
    g.box(x - 0.08, x + 0.08, 0.07, 0.21, -0.07, 0.07, BLACK);
    g.box(x - 0.055, x + 0.055, 0.085, 0.195, 0.07, 0.075, LENS);
    g.box(x - 0.055, x + 0.055, 0.085, 0.195, -0.075, -0.07, LENS);
  }
  return g.geometry();
}

/** One local shape per protection per build. Arm length and placement belong to the individual device. */
function mastType(types, protection) {
  if (!types.has(protection)) {
    const g = new Geo(), lamps = device(g, protection);
    types.set(protection, { geometry: g.geometry(), lamps });
  }
  return types.get(protection);
}

/** A device's mast where it stands, with its own lamp spots for adoption. */
function mastMesh(spot, y, { geometry, lamps }, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(spot.x, y, spot.z);
  mesh.rotation.y = -spot.facing;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  return { mesh, lamps: lamps.map(l => ({ ...l })) };
}

/** One mesh with a piece for each of `meshes` (city-batches.js). */
function joinedMesh(meshes, material = meshes[0].material) {
  // Transform only the final copies. Geo emits unindexed triangles, so vertex and index ranges coincide.
  const geometry = mergeGeometries(meshes.map(m => m.geometry), ['position', 'normal', 'color']);
  const { position, normal } = geometry.attributes, turn = new THREE.Matrix3(), pieces = [];
  for (const m of meshes) {
    const start = pieces.at(-1)?.end ?? 0, end = start + m.geometry.attributes.position.count;
    const slice = a => new THREE.BufferAttribute(a.array.subarray(start * 3, end * 3), 3);
    slice(position).applyMatrix4(m.matrix);
    slice(normal).applyNormalMatrix(turn.getNormalMatrix(m.matrix));
    addBatch(pieces, end, 0, 0, REACH);
  }
  const mesh = new THREE.Mesh(geometry, material);
  batchCityMesh(mesh, pieces);
  mesh.matrixAutoUpdate = false;
  return { mesh, pieces };
}

/** Keep only the original placements, in batch order. Live spots can change after the boxes are measured. */
function releaseMasts(mesh, plans) {
  releaseGroup(mesh, () => {
    const types = new Map();
    const parts = plans.map(({ protection, matrix }) => ({ geometry: mastType(types, protection).geometry, matrix }));
    const rebuilt = joinedMesh(parts, mesh.material);
    for (const { geometry } of types.values()) geometry.dispose();
    return rebuilt.mesh;
  });
}

/** The view owns the geometry, even if drawn before join. TrainView owns the material. */
function clearMeshes(group) {
  const geometries = new Set(group.children.map(m => m.geometry));
  group.clear();
  for (const geometry of geometries) geometry.dispose();
}

export class CrossingView {
  /**
   * @param {THREE.Scene} scene
   * @param {Array<{crossing:object, protection:string, spots:Array<{x,z,facing,arm}>}>} sites
   * @param {(x:number, z:number) => number} ground
   */
  constructor(scene, sites, material, ground) {
    this.group = new THREE.Group();
    this.group.name = 'train-crossings';
    scene.add(this.group);
    const types = new Map();
    this.sites = sites.map((site) => {
      const devices = site.spots.map((spot) => {
        const y = ground(spot.x, spot.z), { mesh, lamps } = mastMesh(spot, y, mastType(types, site.protection), material);
        this.group.add(mesh);
        const out = { spot, y, mesh, lamps, arm: null, angle: Math.PI / 2 - 0.02 };
        if (site.protection === 'gates') {
          const arm = new THREE.Mesh(armGeometry(spot.arm), material);
          arm.matrixAutoUpdate = false;
          this.group.add(arm);
          out.arm = arm;
          this.setArm(out, 0);
        }
        return out;
      });
      return { ...site, devices };
    });
    this.B = new Float64Array(9);
    this.p = [0, 0, 0];
    this.arms = this.masts = null;
  }

  /**
   * Once every surveyed mast is adopted: one mesh for the masts and one for the arms, with a piece for each
   * (city-batches.js). An arm that moves writes its corners anew.
   */
  join() {
    const devices = this.sites.flatMap((s) => s.devices), arms = devices.filter((d) => d.arm);
    if (!devices[0]?.mesh) return; // empty or already joined, including a fully adopted site
    const masts = this.sites.flatMap(s => s.devices.filter(d => !d.adopted).map(d => ({ mesh: d.mesh, protection: s.protection })));
    if (masts.length) {
      this.masts = joinedMesh(masts.map((m) => m.mesh)).mesh;
      releaseMasts(this.masts, masts.map(({ mesh, protection }) => ({ matrix: mesh.matrix.clone(), protection })));
    }
    const joined = arms.length ? joinedMesh(arms.map(d => d.arm)) : null;
    // Detached arms still supply CPU positions and normals to place(), but need no GPU buffers of their own.
    clearMeshes(this.group);
    for (const d of devices) d.mesh = null;
    if (this.masts) this.group.add(this.masts);
    if (!joined) return;
    const { mesh, pieces } = joined, { boundingBox, boundingSphere } = mesh.geometry;
    this.group.add(mesh);
    arms.forEach((d, i) => {
      d.at = pieces[i].start;
      const [x, y, z] = this.pivotOf(d), reach = d.spot.arm + 1.1; // wherever it turns
      pieces[i].box.set(new THREE.Vector3(x - reach, y - reach, z - reach), new THREE.Vector3(x + reach, y + reach, z + reach));
      boundingBox.union(pieces[i].box);
    });
    boundingBox.getBoundingSphere(boundingSphere);
    for (const name of ['position', 'normal']) mesh.geometry.attributes[name].setUsage(THREE.DynamicDrawUsage);
    this.arms = mesh.geometry.attributes;
  }

  /** Put the arm's corners in the joined mesh where its matrix has them. */
  place(d) {
    const { position, normal } = d.arm.geometry.attributes, m = d.arm.matrix.elements;
    for (const [from, to, w] of [[position.array, this.arms.position, 1], [normal.array, this.arms.normal, 0]]) {
      const out = to.array;
      for (let i = 0, o = d.at * 3; i < from.length; i += 3, o += 3) {
        const x = from[i], y = from[i + 1], z = from[i + 2];
        out[o] = m[0] * x + m[4] * y + m[8] * z + m[12] * w;
        out[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13] * w;
        out[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14] * w;
      }
      to.addUpdateRange(d.at * 3, from.length);
      to.needsUpdate = true;
    }
  }

  /** World pivot of a device's gate arm. */
  pivotOf(d) {
    if (d.pivot) return d.pivot;
    const h = d.spot.facing, ch = Math.cos(h), sh = Math.sin(h);
    d.pivot = [d.spot.x + ch * 0.4 + sh * 0.32, d.y + 1.25, d.spot.z + sh * 0.4 - ch * 0.32];
    return d.pivot;
  }

  /**
   * Animate a device the street kit already draws at this spot (its mast, lights and crossbuck stay; the caller takes
   * away its fixed raised arm): hide this module's own mast there and move the arm and the lamp glows onto it.
   * @param {{x:number, z:number, facing:number, y:number, pivot:number[], arm:number, lamps:Array<{x,y,a,dir}>}} at
   */
  adopt(siteIndex, deviceIndex, at) {
    const d = this.sites[siteIndex]?.devices[deviceIndex];
    if (!d?.mesh || d.adopted) return false; // or joined already
    d.adopted = true;
    d.mesh.visible = false;
    d.spot = { ...d.spot, x: at.x, z: at.z, facing: at.facing, arm: at.arm ?? d.spot.arm };
    d.y = at.y;
    d.lamps = at.lamps ?? d.lamps;
    d.pivot = at.pivot;
    if (d.arm) {
      d.arm.geometry.dispose();
      d.arm.geometry = armGeometry(d.spot.arm);
      d.angle = NaN;
      this.setArm(d, 0);
    }
    return true;
  }

  /** Gate arm at `down` (0 vertical .. 1 across the road). */
  setArm(d, down) {
    const angle = (Math.PI / 2 - 0.035) * (1 - down);
    if (Math.abs(angle - d.angle) < 1e-4) return;
    d.angle = angle;
    const { spot } = d, h = spot.facing, ch = Math.cos(h), sh = Math.sin(h);
    // Device frame: x right of facing = (cos h, 0, sin h); a facing = (sin h, 0, -cos h). The arm turns about a.
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const [px, py, pz] = this.pivotOf(d);
    const m = d.arm.matrix.elements;
    // Arm local x -> x*cos + y*sin ; local y -> -x*sin + y*cos ; local z -> -a
    m[0] = ch * ca; m[1] = sa; m[2] = sh * ca; m[3] = 0;
    m[4] = -ch * sa; m[5] = ca; m[6] = -sh * sa; m[7] = 0;
    m[8] = -sh; m[9] = 0; m[10] = ch; m[11] = 0;
    m[12] = px; m[13] = py; m[14] = pz; m[15] = 1;
    d.arm.matrixWorldNeedsUpdate = true;
    if (this.arms) this.place(d);
  }

  /**
   * Apply each site's warning ({flash, gate}) and add lamp glows through `glow(x, y, z, size, r, g, b, strength)`.
   * @param {Array<{flash:boolean, gate:number}>} states per site
   */
  update(states, time, night, camera, glow) {
    const cam = camera.position;
    const phase = Math.floor(time * 0.95 * 2) % 2; // 55 flashes a minute, alternating
    for (let i = 0; i < this.sites.length; i++) {
      const site = this.sites[i], st = states[i];
      for (const d of site.devices) {
        if (d.arm) this.setArm(d, st?.gate ?? 0);
        if (!st?.flash) continue;
        const dx = d.spot.x - cam.x, dz = d.spot.z - cam.z;
        if (dx * dx + dz * dz > 700 * 700) continue;
        const h = d.spot.facing, ch = Math.cos(h), sh = Math.sin(h);
        for (let k = 0; k < d.lamps.length; k++) {
          const l = d.lamps[k];
          const on = (l.x < 0) === (phase === 0);
          const wx = d.spot.x + ch * l.x + sh * l.a, wz = d.spot.z + sh * l.x - ch * l.a;
          // Facing the camera: lamps are strongly directional.
          const fx = sh * l.dir, fz = -ch * l.dir, tx = cam.x - wx, tz = cam.z - wz, tl = Math.hypot(tx, tz) || 1;
          const facing = Math.max(0, (fx * tx + fz * tz) / tl);
          glow(wx, d.y + l.y, wz, 0.55 + 0.9 * night, 1, 0.12, 0.05, on ? (0.25 + 0.75 * facing * facing) * (0.75 + 0.25 * night) : 0.03);
        }
        if (d.arm && st.gate > 0.02) {
          // Gate arm lamps: the tip burns steady, the other two alternate.
          const ca = Math.cos(d.angle), sa = Math.sin(d.angle), len = d.spot.arm, [px, py, pz] = this.pivotOf(d);
          for (let k = 0; k < 3; k++) {
            const f = [0.38, 0.68, 0.98][k];
            const on = k === 2 || (k === 0) === (phase === 0);
            const ax = f * len * ca, ay = f * len * sa + 0.14;
            const wx = px + ch * ax + sh * 0.04, wz = pz + sh * ax - ch * 0.04;
            glow(wx, py + ay, wz, 0.32 + 0.45 * night, 1, 0.1, 0.04, on ? 0.85 : 0.04);
          }
        }
      }
    }
  }

  /** Bell positions (mast tops) for the audio. */
  bells(i, out) {
    out.length = 0;
    for (const d of this.sites[i].devices) if (d.lamps.length) out.push(d);
    return out;
  }

  dispose() {
    if (this.masts) forgetGroup(this.masts);
    clearMeshes(this.group);
    this.group.removeFromParent();
    this.sites = [];
    this.masts = this.arms = null;
  }
}

export { place };
