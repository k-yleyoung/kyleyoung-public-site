// Police pursuit visuals: light bars and door markings for the sheriff's SUVs, highway patrol
// interceptors and tactical SUVs (patrol cars keep their own black-and-white livery and bar in
// vehicles-view.js), red and blue strobe light thrown on the road at night, roadblock flares,
// spike strips, sparks off bare rims, and the helicopter's searchlight beam and pool.
//
// Everything is instanced or pooled and allocated once; update() writes matrices and colours.
// Markings are generic and made up: a six-point star and plain words, no real agency insignia.
import * as THREE from 'three';
import { unitType } from './wanted.js';
import { VEHICLES } from './vehicle.js';
import { lightBar } from './police-response.js';

const MAX_UNITS = 16;
const MAX_FLARES = 12;
const MAX_STRIPS = 3;
const MAX_SPARKS = 48;
const MAX_HELIS = 3;

/** A stable 0..1 flash phase per unit id, so neighbouring cars do not flash in step. */
function unitPhase(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}

/** A soft vertical streak: bright near one end, fading along its length and to the sides. */
function streakTexture() {
  const w = 32, h = 128;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w - 0.5, v = (y + 0.5) / h;
    const a = Math.exp(-(u * u) / 0.03) * Math.pow(1 - v, 1.6) * Math.min(1, v * 8);
    const i = (y * w + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, a)));
  }
  const tex = new THREE.DataTexture(data, w, h);
  tex.needsUpdate = true;
  return tex;
}

/** Livery paint by unit type (the patrol car keeps vehicles-view.js's two-tone). */
export const LIVERY = Object.freeze({
  patrol: Object.freeze({ paint: undefined, words: '' }),
  sheriff: Object.freeze({ paint: 0xe9e6dc, band: '#2f4a33', words: 'SHERIFF', ink: '#f2efe4' }),
  trooper: Object.freeze({ paint: 0x5d6772, band: '#1b2430', words: 'HIGHWAY PATROL', ink: '#e8d9a8' }),
  tactical: Object.freeze({ paint: 0x1d1f22, band: '#0d0e10', words: 'TACTICAL', ink: '#d8dade' }),
  // City patrol SUV: black with white doors, the usual black-and-white. Generic words and star only.
  city: Object.freeze({ paint: 0x151618, band: '#f4f4f1', words: 'POLICE', ink: '#121315', panel: true }),
});

/** Paint colour for a unit (roam.js passes it to vehicles-view.js). */
export function liveryColour(id) {
  return LIVERY[unitType(id)]?.paint;
}

function star(g, cx, cy, r, fill) {
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.55 : r;
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

/** A door panel: a coloured band, a star badge and the words, on a transparent canvas. */
function doorTexture(spec) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  g.fillStyle = spec.band;
  if (spec.panel) {
    // Whole white doors with a seam between front and rear, words across both.
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(262, 0, 3, 128);
    star(g, 64, 64, 44, '#c9a64a');
    star(g, 64, 64, 28, spec.band);
    star(g, 64, 64, 15, '#c9a64a');
    g.fillStyle = spec.ink;
    g.font = '800 62px Helvetica, Arial, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(spec.words, 140, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  g.fillRect(0, 34, 512, 60);
  star(g, 64, 64, 46, '#c9a64a');
  star(g, 64, 64, 30, spec.band);
  star(g, 64, 64, 16, '#c9a64a');
  g.fillStyle = spec.ink;
  g.font = `700 ${spec.words.length > 9 ? 38 : 48}px Helvetica, Arial, sans-serif`;
  g.textBaseline = 'middle';
  g.fillText(spec.words, 124, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function additive(map, opacity = 1) {
  return new THREE.MeshBasicMaterial({ map, color: 0xffffff, transparent: true, opacity, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
}

export class PoliceView {
  constructor(roam) {
    this.roam = roam;
    const g = this.group = new THREE.Group();
    g.name = 'police-chase';
    this._m = new THREE.Matrix4();
    this._t = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();

    // Light bars for SUVs, interceptors and trucks: a low black base with the red and blue lens
    // domes on it, which make up most of the bar seen from the street.
    const bar = new THREE.BoxGeometry(1.24, 0.04, 0.3);
    this.bars = new THREE.InstancedMesh(bar, new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.4, metalness: 0.3 }), MAX_UNITS);
    const lens = new THREE.BoxGeometry(0.58, 0.09, 0.27);
    this.lenses = new THREE.InstancedMesh(lens, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), MAX_UNITS * 2);
    this.lenses.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_UNITS * 2 * 3), 3);
    // Door markings, one plane per side.
    this.doors = {};
    for (const type of ['sheriff', 'trooper', 'tactical', 'city']) {
      const mat = new THREE.MeshBasicMaterial({ map: doorTexture(LIVERY[type]), transparent: true, alphaTest: 0.05, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2 });
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.25), mat, MAX_UNITS * 2);
      this.doors[type] = m;
    }
    // Red and blue light thrown on the road round a unit at night.
    const glow = radialTexture();
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), additive(glow, 0.55), MAX_UNITS * 2);
    this.pools.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_UNITS * 2 * 3), 3);
    // On a wet road each lit lens throws a long streak toward the viewer (the WebGL path; the
    // hybrid renderer's WebGPU pass reflects bright lights in wet ground itself).
    this.streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), additive(streakTexture(), 0.8), MAX_UNITS * 2);
    this.streaks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_UNITS * 2 * 3), 3);
    this._bar = [0, 0];
    this._flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    this._yaw = new THREE.Quaternion();
    this._up = new THREE.Vector3(0, 1, 0);
    // Flares on the road in front of a roadblock.
    this.flares = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), additive(glow, 0.9), MAX_FLARES);
    this.flares.material.color.setHex(0xff4a1e);
    this.flareSticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 6), new THREE.MeshBasicMaterial({ color: 0xff3a1c, toneMapped: false }), MAX_FLARES);
    // Spike strips: a folding accordion of dark segments with steel spikes.
    this.strips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.7 }), MAX_STRIPS);
    const spike = new THREE.ConeGeometry(0.025, 0.09, 4);
    spike.translate(0, 0.07, 0);
    this.spikes = new THREE.InstancedMesh(spike, new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.8, roughness: 0.3 }), MAX_STRIPS * 24);
    // Sparks from rims.
    this.sparkMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.5), additive(null, 1), MAX_SPARKS);
    this.sparkMesh.material.color.setHex(0xffb347);
    this.sparks = Array.from({ length: MAX_SPARKS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }));
    this.sparkNext = 0;
    // The searchlight: a soft cone from the helicopter and a bright pool on the ground.
    const cone = new THREE.CylinderGeometry(0.06, 1, 1, 24, 1, true);
    cone.translate(0, -0.5, 0);
    const beamTex = (() => {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 128;
      const x = c.getContext('2d');
      const grad = x.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, 'rgba(255,255,255,0.9)');
      grad.addColorStop(1, 'rgba(255,255,255,0.15)');
      x.fillStyle = grad;
      x.fillRect(0, 0, 4, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    // One light per helicopter: mine and up to two other players' (police-net.js).
    const beamMat = additive(beamTex, 0.08);
    beamMat.side = THREE.FrontSide;
    beamMat.color.setHex(0xfff4d8);
    const poolMat = additive(glow, 0.85);
    poolMat.color.setHex(0xfff2d0);
    const lampGeo = new THREE.SphereGeometry(0.22, 10, 8);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.lights = Array.from({ length: MAX_HELIS }, () => {
      const beam = new THREE.Mesh(cone, beamMat);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolMat);
      pool.rotation.x = -Math.PI / 2;
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      beam.frustumCulled = pool.frustumCulled = false;
      beam.visible = pool.visible = lamp.visible = false;
      return { beam, pool, lamp };
    });
    this.beamMat = beamMat;
    this.poolMat = poolMat;
    for (const m of [this.bars, this.lenses, ...Object.values(this.doors), this.pools, this.streaks, this.flares, this.flareSticks, this.strips, this.spikes, this.sparkMesh]) {
      m.count = 0;
      m.frustumCulled = false;
      g.add(m);
    }
    this.pools.renderOrder = 2;
    this.streaks.renderOrder = 2;
    for (const l of this.lights) g.add(l.beam, l.pool, l.lamp);
    roam.scene.add(g);
  }

  /** Root transform of a vehicle like vehicles-view.js (heading, pitch, roll). */
  _root(v) {
    this._e.set(v.pitch ?? 0, -v.heading, -(v.roll ?? 0), 'YXZ');
    this._q.setFromEuler(this._e);
    return this._m.compose(this._p.set(v.x, v.y ?? 0, v.z), this._q, this._s.set(1, 1, 1));
  }

  _place(mesh, i, root, x, y, z, rx, ry, rz, sx, sy, sz) {
    this._e.set(rx, ry, rz, 'XYZ');
    this._q.setFromEuler(this._e);
    this._t.compose(this._p.set(x, y, z), this._q, this._s.set(sx, sy, sz));
    mesh.setMatrixAt(i, this._t.premultiply(root));
  }

  update(chase) {
    const r = this.roam;
    const inside = r.player.mode === 'interior';
    this.group.visible = !inside;
    if (inside) return;
    const t = r.time;
    const night = Math.max(0, Math.min(1, Math.max(r.visibleWeather?.night ?? 0, r.sky === 'night' ? 1 : 0)));
    const [fx, fz] = r.player.mode === 'golf' ? [r.camera.position.x, r.camera.position.z] : r.focusXZ();
    const units = r.systems?.police?.units ?? [];
    // Strobe light on the ground shows at night, and faintly under heavy cloud and rain.
    const dim = Math.max(night, 0.3 * (r.visibleWeather?.rain ?? 0));
    const wet = r.systems?.weather?.wetness ?? 0;
    const ssr = r.renderer?.domElement?.dataset?.renderer === 'webgl+webgpu';
    const cam = r.camera?.position;
    let nb = 0, nl = 0, np = 0, nw = 0;
    const nd = { sheriff: 0, trooper: 0, tactical: 0, city: 0 };
    const id4 = this._t.identity();
    for (const u of units) {
      const v = u.vehicle;
      if (!v || Math.abs(v.x - fx) > 320 || Math.abs(v.z - fz) > 320) continue;
      const type = unitType(u.id);
      const spec = VEHICLES[v.kind] ?? VEHICLES.police;
      const root = this._root(v);
      const wrecked = !!v.wrecked || v.burnt;
      // Each department's flash pattern, out of step from unit to unit.
      const bar = u.siren && !wrecked ? lightBar(type, t, unitPhase(u.id), this._bar) : (this._bar[0] = this._bar[1] = 0, this._bar);
      if (type !== 'patrol' && nb < MAX_UNITS && !wrecked) {
        // Bar on the roof, a little forward of centre.
        const along = -0.15;
        const top = spec.height + 0.02;
        this._place(this.bars, nb++, root, 0, top + 0.02, along, 0, 0, 0, 1, 1, 1);
        for (let k = 0; k < 2; k++) {
          const on = bar[k] === 1;
          this._place(this.lenses, nl, root, (k ? 0.31 : -0.31), top + 0.085, along, 0, 0, 0, 1, 1, 1);
          // Lit: a hot red or blue; dark: the smoked lens, faintly tinted.
          this.lenses.setColorAt(nl++, on ? (k ? this._c.setRGB(0.3, 0.5, 3) : this._c.setRGB(3, 0.25, 0.2))
            : k ? this._c.setRGB(0.05, 0.07, 0.22) : this._c.setRGB(0.22, 0.05, 0.05));
        }
      }
      if (type !== 'patrol' && !wrecked) {
        const door = this.doors[type];
        const n = nd[type];
        if (n + 2 <= MAX_UNITS * 2) {
          const w = 1.75;
          const panel = !!LIVERY[type].panel; // white doors, front and rear
          const y = type === 'trooper' ? 0.66 : panel ? 0.8 : 0.82;
          const z = -0.1;
          const hgt = panel ? 0.56 : w * 0.25;
          // Right side faces +x, left side faces -x (planes face +z by default).
          this._place(door, n, root, spec.width / 2 + 0.012, y, z, 0, Math.PI / 2, 0, w, hgt, 1);
          this._place(door, n + 1, root, -spec.width / 2 - 0.012, y, z, 0, -Math.PI / 2, 0, w, hgt, 1);
          nd[type] = n + 2;
        }
      }
      // Strobes on the road, strongest at night, flashing with the bar.
      if (u.siren && dim > 0.05 && np + 2 <= MAX_UNITS * 2 && !wrecked) {
        for (let k = 0; k < 2; k++) {
          const level = (0.12 + 0.88 * bar[k]) * dim;
          const side = k ? 2.2 : -2.2;
          const gx = v.x + Math.cos(v.heading) * side, gz = v.z + Math.sin(v.heading) * side;
          const gy = (r.world.heightAt(gx, gz) ?? v.y ?? 0) + 0.12;
          this._e.set(-Math.PI / 2, 0, 0, 'XYZ');
          this._q.setFromEuler(this._e);
          this.pools.setMatrixAt(np, id4.compose(this._p.set(gx, gy, gz), this._q, this._s.set(11, 11, 1)));
          this.pools.setColorAt(np++, k ? this._c.setRGB(0.05 * level, 0.18 * level, 0.95 * level) : this._c.setRGB(0.95 * level, 0.06 * level, 0.04 * level));
        }
      }
      // Wet road: a streak from each lit lens toward the camera.
      if (!ssr && cam && u.siren && wet > 0.12 && nw + 2 <= MAX_UNITS * 2 && !wrecked) {
        const dx = cam.x - v.x, dz = cam.z - v.z;
        const d = Math.hypot(dx, dz);
        if (d > 3 && d < 140) {
          const ux = dx / d, uz = dz / d;
          const len = Math.min(16, d * 0.55) * (0.5 + 0.5 * wet);
          this._yaw.setFromAxisAngle(this._up, Math.atan2(-ux, -uz)).multiply(this._flat);
          for (let k = 0; k < 2; k++) {
            if (!bar[k]) continue;
            const side = k ? 0.33 : -0.33;
            const sx = v.x + Math.cos(v.heading) * side, sz = v.z + Math.sin(v.heading) * side;
            const cx = sx + ux * (len / 2 + 0.6), cz = sz + uz * (len / 2 + 0.6);
            const gy = (r.world.heightAt(cx, cz) ?? v.y ?? 0) + 0.05;
            this.streaks.setMatrixAt(nw, id4.compose(this._p.set(cx, gy, cz), this._yaw, this._s.set(0.75, len, 1)));
            const lv = wet * (0.35 + 0.65 * dim);
            this.streaks.setColorAt(nw++, k ? this._c.setRGB(0.08 * lv, 0.25 * lv, 1.2 * lv) : this._c.setRGB(1.2 * lv, 0.08 * lv, 0.05 * lv));
          }
        }
      }
    }
    this.bars.count = nb;
    this.lenses.count = nl;
    this.pools.count = np;
    this.streaks.count = nw;
    for (const [type, m] of Object.entries(this.doors)) { m.count = nd[type]; m.instanceMatrix.needsUpdate = true; }
    for (const m of [this.bars, this.lenses, this.pools, this.streaks]) m.instanceMatrix.needsUpdate = true;
    if (this.lenses.instanceColor) this.lenses.instanceColor.needsUpdate = true;
    if (this.pools.instanceColor) this.pools.instanceColor.needsUpdate = true;
    if (this.streaks.instanceColor) this.streaks.instanceColor.needsUpdate = true;

    // Roadblock flares and spike strips.
    let nf = 0, ns = 0, nk = 0;
    const flicker = 0.75 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7.1);
    for (const b of chase.allRoadblocks?.() ?? chase.roadblocks) {
      for (const [x, z] of b.flares) {
        if (nf >= MAX_FLARES) break;
        const y = r.world.heightAt(x, z) + 0.1;
        this.flareSticks.setMatrixAt(nf, id4.compose(this._p.set(x, y, z), this._q.identity(), this._s.set(1, 1, 1)));
        const s = (0.55 + 3.2 * night) * flicker;
        this.flares.setMatrixAt(nf++, id4.compose(this._p.set(x, y + 0.2, z), this._q.copy(r.camera.quaternion), this._s.set(s, s, 1)));
      }
    }
    for (const s of chase.drawnStrips?.() ?? chase.allStrips?.() ?? chase.strips) {
      if (ns >= MAX_STRIPS) break;
      const y = r.world.heightAt(s.x, s.z) + 0.1;
      this._e.set(0, -s.heading + Math.PI / 2, 0, 'XYZ');
      this._q.setFromEuler(this._e);
      const root = this._m.compose(this._p.set(s.x, y, s.z), this._q, this._s.set(1, 1, 1));
      this._place(this.strips, ns++, root, 0, 0, 0, 0, 0, 0, s.length, 1, 1);
      const n = Math.min(24, Math.floor(s.length / 0.32));
      for (let k = 0; k < n && nk < MAX_STRIPS * 24; k++) {
        const lx = -s.length / 2 + (k + 0.5) * (s.length / n);
        this._place(this.spikes, nk++, root, lx, 0.02, (k % 2 ? 0.07 : -0.07), 0, 0, 0, 1, 1, 1);
      }
    }
    this.flares.count = this.flareSticks.count = nf;
    this.strips.count = ns;
    this.spikes.count = nk;
    for (const m of [this.flares, this.flareSticks, this.strips, this.spikes]) m.instanceMatrix.needsUpdate = true;

    this._sparks(chase, r);
    this._searchlight(chase, r, night);
  }

  _sparks(chase, r) {
    const v = r.myVehicle?.();
    const dt = Math.min(0.05, Math.max(0, r.time - (this._sparkT ?? r.time)));
    this._sparkT = r.time;
    if (v && chase.sparks > 0) {
      const spec = VEHICLES[v.kind] ?? VEHICLES.car;
      const n = Math.min(4, Math.ceil(chase.sparks / 6));
      for (let k = 0; k < n; k++) {
        const s = this.sparks[this.sparkNext++ % MAX_SPARKS];
        const side = (k & 1 ? 1 : -1) * spec.width * 0.42;
        const along = (k & 2 ? -1 : 1) * (spec.length / 2 - 0.95);
        s.x = v.x + Math.sin(v.heading) * along + Math.cos(v.heading) * side;
        s.z = v.z - Math.cos(v.heading) * along + Math.sin(v.heading) * side;
        s.y = r.world.heightAt(s.x, s.z) + 0.05;
        const back = -(4 + Math.random() * 6);
        s.vx = Math.sin(v.heading) * back + (Math.random() - 0.5) * 3 + Math.sin(v.heading) * v.speed * 0.6;
        s.vz = -Math.cos(v.heading) * back + (Math.random() - 0.5) * 3 - Math.cos(v.heading) * v.speed * 0.6;
        s.vy = 1 + Math.random() * 2.5;
        s.life = 0.25 + Math.random() * 0.3;
      }
    }
    let n = 0;
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vy -= 9.8 * dt;
      s.x += s.vx * dt;
      s.y = Math.max(r.world.heightAt(s.x, s.z) + 0.02, s.y + s.vy * dt);
      s.z += s.vz * dt;
      if (s.life <= 0) continue;
      this.sparkMesh.setMatrixAt(n++, this._t.compose(this._p.set(s.x, s.y, s.z), this._q.copy(r.camera.quaternion), this._s.set(1, 0.4 + s.life, 1)));
    }
    this.sparkMesh.count = n;
    this.sparkMesh.instanceMatrix.needsUpdate = true;
  }

  _searchlight(chase, r, night) {
    const helis = chase.helicopters?.() ?? (chase.heli ? [chase.heli] : []);
    const spot = 9;
    this.beamMat.opacity = 0.035 + 0.05 * night;
    this.poolMat.opacity = 0.55 + 0.4 * night;
    for (let i = 0; i < this.lights.length; i++) {
      const { beam, pool, lamp } = this.lights[i];
      const h = helis[i];
      const on = !!h && !h.leaving && (h.lit ?? true) && night > 0.12;
      beam.visible = pool.visible = on;
      lamp.visible = !!h;
      if (!h) continue;
      // The lamp under the nose.
      const lx = h.x + Math.sin(h.heading) * 2.6, lz = h.z - Math.cos(h.heading) * 2.6, ly = h.y - 0.6;
      lamp.position.set(lx, ly, lz);
      if (!on) continue;
      const gy = r.world.heightAt(h.sx, h.sz) + 0.15;
      const dx = h.sx - lx, dy = gy - ly, dz = h.sz - lz;
      const len = Math.max(1, Math.hypot(dx, dy, dz));
      beam.position.set(lx, ly, lz);
      beam.scale.set(spot * 0.8, len, spot * 0.8);
      beam.quaternion.setFromUnitVectors(this._p.set(0, -1, 0), this._s.set(dx / len, dy / len, dz / len));
      pool.position.set(h.sx, gy, h.sz);
      pool.scale.set(spot * 2.6, spot * 2.6, 1);
    }
  }

  /** The helicopter body through vehicles-view.js (called between vv.begin and vv.end). */
  drawVehicles(vv) {
    const chase = this.roam.chase;
    if (!vv || !chase) return;
    const helis = chase.helicopters?.() ?? (chase.heli ? [chase.heli] : []);
    for (let i = 0; i < helis.length && i < MAX_HELIS; i++) {
      const h = helis[i];
      vv.add({ kind: 'heli', x: h.x, y: h.y, z: h.z, heading: h.heading, pitch: h.pitch ?? 0, roll: h.bank ?? 0, rotor: h.rotor ?? 1,
        colour: 0x1d2738, lights: true, siren: true, id: i ? `police-air-${h.from ?? i}` : 'police-air', health: 100, maxHealth: 100 });
    }
  }
}
