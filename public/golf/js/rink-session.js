// Skate-O-Rama rental skates: glide physics on the rink, NPC skaters, instanced quad skates.
import * as THREE from 'three';
import { avatarStep } from './avatar.js';
import { glide, lapStep, onRink, resetLap, rinkOval, skaterAt } from './rink-motion.js';
import { SKATE_DECK, skateFoot } from './rink-stride.js';

const NPCS = [
  { look: [1, 6, 1, 18], boot: 0xf2eee6 }, { look: [3, 2, 0, 7], boot: 0x1c1b1f },
  { look: [0, 8, 1, 11], boot: 0xc79a62 }, { look: [2, 1, 0, 2], boot: 0xf2eee6 },
];
const MAX = (NPCS.length + 1) * 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), _o = new THREE.Vector3();
const _foot = {}, IDLE = { phase: 0, push: 0, lean: 0, turn: 0 };

function skateMeshes(group) {
  const boot = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .13, .26),
    new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX);
  const wheelGeo = new THREE.CylinderGeometry(.03, .03, .026, 10).rotateZ(Math.PI / 2);
  const wheels = new THREE.InstancedMesh(wheelGeo, new THREE.MeshLambertMaterial({ color: 0xe8513a }), MAX * 4);
  for (const m of [boot, wheels]) {
    m.name = 'Skate-O-Rama rental quad skates'; m.frustumCulled = false; m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group?.add(m);
  }
  for (let i = 0; i < MAX; i++) boot.setColorAt(i, _c.set(0xffffff));
  return { boot, wheels };
}

export class RinkSession {
  constructor(inside) {
    this.inside = inside;
    this.layout = inside.layout;
    this.oval = rinkOval(this.layout.rink);
    this.rented = false;
    this.skating = false;
    this.m = { x: 0, z: 0 };
    this.lap = { sum: 0, best: undefined, laps: 0 };
    this.clock = 0;
    this.roll = 0; this.turn = 0; this.push = 0; this.phase = 0; this.still = false;
    this.pose = { phase: 0, push: 0, lean: 0, turn: 0 };
    this.npcPose = NPCS.map(() => ({ phase: 0, push: 0, lean: 0, turn: 0 }));
    this.mesh = skateMeshes(inside.group);
    if (inside.group) inside.group.userData.rinkSkates = this.mesh;
  }

  toggle() {
    this.rented = !this.rented;
    this.m.x = this.m.z = 0;
    this.skating = false;
    resetLap(this.lap);
    return this.rented ? 'Rental skates laced · glide onto the rink, Space to stop'
      : 'Skates returned · thanks for skating Skate-O-Rama';
  }

  step(a, input, dt) {
    if (!this.rented || !(dt > 0) || !onRink(a.x, a.z, this.layout)) {
      if (this.skating) { this.skating = false; this.m.x = this.m.z = 0; resetLap(this.lap); }
      return false;
    }
    if (!this.skating) {   // carry walking speed onto the floor, no jump
      this.skating = true;
      const v = Math.hypot(a.vx || 0, a.vz || 0) / 5;
      this.m.x = (a.vx || 0) / 5; this.m.z = (a.vz || 0) / 5;
      if (v > 1) { this.m.x /= v; this.m.z /= v; }
    }
    this.clock += dt;
    glide(this.m, input?.move, !!input?.jump, dt);
    const sp = Math.hypot(this.m.x, this.m.z);
    avatarStep(a, { move: [this.m.x, this.m.z], run: sp > .55, jump: false }, this.inside.env, dt);
    if (!input?.move || Math.hypot(input.move[0], input.move[1]) < .05) a.anim = 'idle'; // coasting glide stance
    this.#advance(a, input, dt);
    const r = lapStep(this.lap, this.oval, a.x, a.z, this.clock);
    if (!r) return true;
    const t = r.time.toFixed(1) + 's';
    return r.best && r.laps > 1 ? `New best lap ${t}!` : `Lap ${r.laps} · ${t}`;
  }

  /** Advance the local skater's stride, push effort and curve lean from the latest physics step. */
  #advance(a, input, dt) {
    const sp = Math.hypot(a.vx || 0, a.vz || 0);
    const turn = this.prevHeading == null ? 0 : Math.atan2(Math.sin(a.heading - this.prevHeading), Math.cos(a.heading - this.prevHeading));
    this.prevHeading = a.heading;
    const rate = Math.max(-3, Math.min(3, turn / dt));
    const target = Math.max(-.25, Math.min(.25, -rate * sp * .05));
    const e = Math.min(1, dt * 6);
    this.roll += (target - this.roll) * e;
    this.turn += (Math.max(-1, Math.min(1, -rate * .6)) - this.turn) * e;
    const driving = !!input?.move && Math.hypot(input.move[0], input.move[1]) >= .05;
    this.push += ((driving ? Math.min(1, .35 + sp * .15) : 0) - this.push) * Math.min(1, dt * 4);
    this.phase += dt * (1.6 + sp * .5) * Math.min(1, this.push * 3);
  }

  /** Skate data for people.add({skate}) on the local avatar; undefined when not skating. */
  playerPose() {
    if (!this.rented || !this.skating) return undefined;
    const q = this.pose;
    q.phase = this.phase; q.push = this.still ? 0 : this.push;
    q.lean = this.still ? 0 : this.roll; q.turn = this.still ? 0 : this.turn;
    return q;
  }

  #skates(i, x, y, z, heading, sk, boot) {
    const { boot: B, wheels: W } = this.mesh;
    const cs = Math.cos(heading), sn = Math.sin(heading), lean = sk.lean || 0;
    for (let f = 0; f < 2; f++) {
      const st = skateFoot(_foot, sk, f), lat = st.lat, fwd = st.forward;
      // heading 0 faces -z; right = (cos, sin), forward = (sin, -cos)
      const fx = x + cs * lat + sn * fwd, fz = z + sn * lat - cs * fwd, fy = y + st.lift;
      _e.set(0, -heading, lean * .35 + st.edge);
      _q.setFromEuler(_e);
      const k = i * 2 + f;
      B.setMatrixAt(k, _m.compose(_p.set(0, SKATE_DECK + .065, 0).applyQuaternion(_q).add(_o.set(fx, fy, fz)), _q, _s));
      B.setColorAt(k, _c.set(boot));
      for (let w = 0; w < 4; w++) {
        const ox = (w & 1 ? .045 : -.045), oz = (w & 2 ? .085 : -.085);
        _p.set(ox, .03, oz).applyQuaternion(_q);
        W.setMatrixAt(k * 4 + w, _m.compose(_p.add(_o.set(fx, fy, fz)), _q, _s));
      }
    }
  }

  draw(ip, a, dt, still) {
    const L = this.layout, n = 0, y0 = L.floor ?? 0;
    this.still = !!still;
    const t = (this.t = (this.t || 0) + (still ? 0 : dt || 0));
    let i = n;
    for (let k = 0; k < NPCS.length; k++) {
      const s = skaterAt(this.oval, k, t + 40), sk = this.npcPose[k];
      sk.phase = t * (2.2 + k * .2) + k;
      sk.push = still ? 0 : .7 + .15 * Math.sin(t * .31 + k * 1.7);
      sk.lean = still ? 0 : s.lean;
      sk.turn = still ? 0 : Math.max(-1, Math.min(1, s.lean * 3));
      ip.add({ x: s.x, z: s.z, y: y0, heading: s.heading, anim: 'idle', t: still ? 0 : t + k,
        look: NPCS[k].look, id: 'rink-skater-' + k, skate: sk });
      this.#skates(i++, s.x, y0, s.z, s.heading, sk, NPCS[k].boot);
    }
    const me = a && !a.hidden ? this.playerPose() : undefined;
    if (me) this.#skates(i++, a.x, a.y, a.z, a.heading, me, 0xc79a62);
    else if (this.rented && a && !a.hidden) this.#skates(i++, a.x, a.y, a.z, a.heading, IDLE, 0xc79a62);
    this.mesh.boot.count = i * 2;
    this.mesh.wheels.count = i * 8;
    this.mesh.boot.instanceMatrix.needsUpdate = this.mesh.wheels.instanceMatrix.needsUpdate = true;
    if (this.mesh.boot.instanceColor) this.mesh.boot.instanceColor.needsUpdate = true;
  }
}
