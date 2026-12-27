// A grenade's blast wave let loose on the town (the plan comes from combat-blast.js): people
// knocked flat or thrown, parked cars rocked, shoved, dented and their glass blown in, a tyre
// gone and sometimes a fire, the windows of nearby buildings broken as the wave reaches them,
// the area lit by the flash and a smoke column that hangs over the spot.
//
// Who does what in a shared world: the host moves pedestrians and unattended cars; every client
// draws glass, dents and windows for itself (as destruction is local); fires are lit only by the
// thrower's client (the fire system shares them); each client knocks down its own player.
import { blastPlan, listenerBlast, CHARGE } from './combat-blast.js';
import { canDamage } from './combat.js';
import { blastClear } from './combat-grenades.js';
import { knockAvatar } from './avatar.js';
import { puncture, VEHICLES } from './vehicle.js';
import { buildingWindows } from './fire-windows.js';

const PEOPLE_REACH = 10; // m: past this a frag only startles
const CAR_REACH = 14;
const WINDOW_REACH = 26;
const COLUMN_SECONDS = 6;

const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));

export class Shockwave {
  constructor(roam) {
    this.roam = roam;
    this.windows = new Map(); // building id -> its window openings (fire-windows.js), built once
    this.queue = []; // buildings to look at for windows: {entry, point, at}
    this.panes = []; // windows waiting for the wave: {w, at}
    this.columns = []; // smoke columns rising: {x, y, z, born, debt}
    this.near = [];
  }

  /**
   * A frag went off at `point`. `local`: thrown here (this client lights any fire). Returns the
   * plan that was applied (tests and captures read it).
   */
  blast(kind, point, { local = false } = {}) {
    const r = this.roam, charge = CHARGE[kind];
    if (!(charge > 0) || !Array.isArray(point) || !finite(...point)) return null;
    const [x, y, z] = point;
    const rng = r.rng ?? Math.random;
    const host = (r.systems?.authority ?? 'host') === 'host';
    const world = r.world;
    const from = [x, y + 0.3, z];
    const people = [];
    if (host) {
      for (const q of r.systems?.peds?.peds ?? []) {
        if (q.child || q.state === 'gone' || !canDamage(world, { x: q.x, z: q.z }) || Math.abs(q.x - x) > PEOPLE_REACH || Math.abs(q.z - z) > PEOPLE_REACH) continue;
        const qy = Number.isFinite(q.y) ? q.y : world.heightAt(q.x, q.z);
        if (!blastClear(world, from, [q.x, qy + 1, q.z])) continue;
        people.push({ id: q.id, x: q.x, y: qy, z: q.z });
      }
    }
    const p = r.player, a = r.avatar;
    if (a && p?.mode === 'foot' && !a.swimming && canDamage(world, { x: a.x, z: a.z }) && Math.hypot(a.x - x, a.z - z) < PEOPLE_REACH && blastClear(world, from, [a.x, a.y + 1, a.z])) {
      people.push({ id: 'me', x: a.x, y: a.y, z: a.z });
    }
    const cars = [];
    for (const v of r.vehicles?.values?.() ?? []) {
      if (v.kind === 'heli' || Math.abs(v.x - x) > CAR_REACH || Math.abs(v.z - z) > CAR_REACH) continue;
      const s = VEHICLES[v.kind] ?? {};
      cars.push({ id: v.id, x: v.x, z: v.z, heading: v.heading, length: s.length ?? 4.5, width: s.width ?? 1.8 });
    }
    // Traffic right beside the blast: the host takes the car over so it can be thrown and burn.
    if (host && typeof r.takeTraffic === 'function') {
      for (const c of [...(r.systems?.traffic?.cars ?? [])]) {
        if (Math.hypot(c.x - x, c.z - z) > 5) continue;
        const v = r.takeTraffic(c.id, false, true); // the driver scrambles out and runs (traffic.js takeCar)
        if (v) cars.push({ id: v.id, x: v.x, z: v.z, heading: v.heading, length: VEHICLES[v.kind]?.length ?? 4.5, width: VEHICLES[v.kind]?.width ?? 1.8 });
      }
    }
    const plan = blastPlan(kind, point, { people, cars, rng });
    for (const q of plan.people) {
      if (q.id === 'me') this.knockMe(q);
      else this.knockPed(q, point);
    }
    for (const c of plan.cars) this.rock(c, host, local);
    this.findWindows(point);
    this.light(point);
    this.smoke(point);
    return plan;
  }

  /** The local player in the wave: thrown, flattened or staggered. */
  knockMe(q) {
    const a = this.roam.avatar;
    if (!a) return;
    const [vx, vy, vz] = q.velocity;
    if (q.effect === 'stagger') { a.vx = (a.vx ?? 0) + vx; a.vz = (a.vz ?? 0) + vz; return; }
    knockAvatar(a, [vx, vy, vz]);
  }

  /**
   * A pedestrian in the wave (host only). Thrown: launched along the push like a body struck by
   * something very heavy (peds.js vehicleThrow with a near-infinite mass, so the speed carries
   * over); down: knocked flat; stagger: a stumble.
   */
  knockPed(q, point) {
    const peds = this.roam.systems?.peds;
    if (!peds?.hit) return;
    const from = [point[0], point[2]];
    if (q.effect === 'thrown') {
      const speed = Math.hypot(q.velocity[0], q.velocity[2]);
      peds.hit(q.id, { from, force: 1.2, vehicle: { speed: Math.max(4.6, speed / 0.9), mass: 1e6, height: 1.5 } });
    } else if (q.effect === 'down') peds.hit(q.id, { from, force: 1 });
    else peds.hit(q.id, { from, force: 0.4, stagger: true });
  }

  /** A car in the wave: rocked on its springs and shoved (host), glass and dents (everyone), a fire (the thrower). */
  rock(c, host, local) {
    const r = this.roam, v = r.vehicles?.get(c.id);
    if (!v) return;
    const [dx, dz] = c.dir;
    const s = Math.sin(v.heading ?? 0), k = Math.cos(v.heading ?? 0);
    // The push in the car's frame: forward (sin h, -cos h), right (cos h, sin h).
    const fwd = dx * s - dz * k, right = dx * k + dz * s;
    if (host && !v.driver) {
      v.speed = (v.speed ?? 0) + fwd * c.push;
      v.lat = (v.lat ?? 0) + right * c.push;
      v.crashYaw = (v.crashYaw ?? 0) + (r.rng?.() ?? Math.random()) * 0.4 * c.push * (right >= 0 ? 1 : -1);
      if (c.rock > 0) {
        const m = v.impactMotion ??= { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 };
        m.pitchRate = Math.max(-2.1, Math.min(2.1, m.pitchRate - fwd * c.rock));
        m.rollRate = Math.max(-2.5, Math.min(2.5, m.rollRate + right * c.rock));
      }
    }
    if (c.panes.length) {
      const g = v.glassBroken && typeof v.glassBroken === 'object' && !Array.isArray(v.glassBroken) ? v.glassBroken : (v.glassBroken = {});
      for (const pane of c.panes) g[pane] = true;
      const fx = r.combatFx;
      if (fx) fx.impact('glass', [v.x, (v.y ?? 0) + 1.2, v.z], [-dx, 0.3, -dz], [dx, 0, dz], r.time, 1.4, 0);
    }
    if (c.dent > 0.01) {
      const zones = v.damageZone ??= { front: 0, rear: 0, left: 0, right: 0 };
      zones[c.side] = Math.min(1, (zones[c.side] ?? 0) + c.dent);
      v.lastHit = { x: 0, z: 0, side: c.side, energy: c.p * 1000 };
    }
    if (c.health > 0 && Number.isFinite(v.health)) {
      const max = VEHICLES[v.kind]?.health ?? 100;
      v.health = Math.max(0, v.health - c.health * max);
      if (!v.health) v.wrecked = true;
    }
    if (c.tyre) puncture(v, c.tyre, { blowout: true });
    if (local && (c.burns || v.wrecked)) r.blaze?.igniteCar?.(v, 1.2, 'me');
  }

  /** Queue the buildings near the blast: their windows are found one building a frame. */
  findWindows(point) {
    const blaze = this.roam.blaze;
    if (typeof blaze?.buildingsNear !== 'function') return;
    const list = blaze.buildingsNear(point[0], point[2], WINDOW_REACH, this.near);
    for (const entry of list) {
      if (this.queue.length < 24) this.queue.push({ entry, point, at: this.roam.time });
    }
  }

  windowsOf(entry) {
    let w = this.windows.get(entry.id);
    if (w) return w;
    const r = this.roam;
    w = entry.b ? buildingWindows(entry.b, r.view?.buildingInfo?.(entry.id), (x, z) => r.world.heightAt(x, z)) : [];
    this.windows.set(entry.id, w);
    if (this.windows.size > 64) this.windows.delete(this.windows.keys().next().value);
    return w;
  }

  /** The fire system's flash lights the street (its two big lights); nothing when it is missing. */
  light(point) {
    const blaze = this.roam.blaze;
    if (Array.isArray(blaze?.flashes)) blaze.flashes.push({ x: point[0], y: point[1] + 1.6, z: point[2], t: this.roam.time, life: 0.55, size: 20 });
  }

  /** The column of dark smoke that hangs over the spot: the fire system's plume puffs, fed for a few seconds. */
  smoke(point) {
    const fx = this.roam.blaze?.burn;
    if (typeof fx?.spawnSmoke !== 'function') return false;
    const [x, y, z] = point;
    const t = this.roam.time;
    for (let k = 0; k < 8; k++) fx.spawnSmoke(x + (Math.random() - 0.5) * 2, y + 1.2, z + (Math.random() - 0.5) * 2, 1.4, 7, t, 22, 0, 3.2, 0, 0.8, true);
    this.columns.push({ x, y, z, born: t, debt: 0 });
    if (this.columns.length > 4) this.columns.shift();
    return true;
  }

  /** Whether the fire system's plume can carry the column (combat-fx then keeps its own smoke short). */
  get plume() { return typeof this.roam.blaze?.burn?.spawnSmoke === 'function'; }

  /** Every simulation step: feed the columns, look at one queued building, break panes the wave has reached. */
  step(dt) {
    const r = this.roam, t = r.time;
    if (this.columns.length) {
      const fx = r.blaze?.burn;
      let live = 0;
      for (const c of this.columns) {
        const age = t - c.born;
        if (age > COLUMN_SECONDS || !fx) continue;
        this.columns[live++] = c;
        c.debt += dt * 2.6 * (1 - age / COLUMN_SECONDS);
        while (c.debt >= 1) {
          c.debt -= 1;
          fx.spawnSmoke(c.x + (Math.random() - 0.5) * 1.5, c.y + 0.8, c.z + (Math.random() - 0.5) * 1.5, 0.8, 4.2, t, 11, 0, 1.4, 0, 0.32);
        }
      }
      this.columns.length = live;
    }
    const job = this.queue.shift();
    if (job) {
      const [bx, by, bz] = job.point;
      const rng = r.rng ?? Math.random;
      const charge = CHARGE.frag;
      for (const w of this.windowsOf(job.entry)) {
        const d = Math.hypot(w.x - bx, w.y - by, w.z - bz);
        if (d > WINDOW_REACH) continue;
        // A pane facing away from the blast is sheltered by its own building.
        if ((bx - w.x) * w.nx + (bz - w.z) * w.nz < -0.3) continue;
        const p = listenerBlast(d, charge).p;
        const chance = p < 1.5 ? 0 : Math.min(1, (p - 1.5) / 5.5);
        if (rng() < chance) this.panes.push({ w: { ...w, key: `${job.entry.id}:${w.x.toFixed(1)},${w.y.toFixed(1)},${w.z.toFixed(1)}` }, at: job.at + d / 343 });
      }
    }
    if (this.panes.length) {
      let live = 0;
      const view = r.combatFx?.blasts;
      for (const q of this.panes) {
        if (q.at > t) { this.panes[live++] = q; continue; }
        if (view?.breakPane(q.w)) {
          const w = q.w;
          r.combatFx.impact('glass', [w.x, w.y, w.z], [w.nx, 0, w.nz], [-w.nx, -0.3, -w.nz], t, 1 + Math.min(2, w.w * w.h * 0.4), 0);
        }
      }
      this.panes.length = live;
    }
  }

  clear() {
    this.queue.length = 0;
    this.panes.length = 0;
    this.columns.length = 0;
  }
}
