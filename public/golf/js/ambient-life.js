// The small things that make the town feel lived in, run once per outdoor frame from roam's 'draw-people'
// seam: birds and bats (town-birds.js), lightning bugs (fireflies.js) and residents out in their yards
// (yard-life.js), plus what they sound like (ambient-audio.js through audio.js). Everything is pooled,
// kept within a few dozen metres of the player and costs at most five small draw calls (birds, fireflies, chairs, mowers, dogs and their leads).
import { TownBirds } from './town-birds.js';
import { Fireflies } from './fireflies.js';
import { YardLife } from './yard-life.js';
import { DogWalkers } from './dog-walkers.js';

const BUDGET = { low: { birds: 24, fireflies: 40, dogs: 3 }, medium: { birds: 36, fireflies: 64, dogs: 5 }, high: { birds: 44, fireflies: 96, dogs: 6 } };

export class AmbientLife {
  /** @param {import('./roam.js').Roam} roam */
  constructor(roam) {
    this.r = roam;
    const budget = BUDGET[roam.tier] ?? BUDGET.medium;
    const textures = roam.view?.textures;
    const lighting = { shadows: textures?.canopyShadows ?? null, weather: textures?.weatherUniforms ?? null };
    this.birds = new TownBirds(roam.scene, roam.world, { ...lighting, limit: budget.birds });
    this.fireflies = new Fireflies(roam.scene, roam.world, { count: budget.fireflies });
    this.yards = new YardLife(roam.scene, roam.world, roam.doors, lighting);
    this.dogs = new DogWalkers(roam.scene, roam.world, { ...lighting, limit: budget.dogs });
    this.enabled = true;
    this.last = null;
    this.ms = 0; // smoothed JS cost per frame, for the perf readout
    // Reused every frame: no garbage from the per-frame bookkeeping.
    this.movers = [];
    this.pool = [];
    this.vehicles = [];
    this.focus = { x: 0, z: 0 };
    this.eye = { x: 0, z: 0, yaw: 0 };
    this.who = { x: 0, z: 0, mode: 'foot', armed: false };
    this.cue = (name, x, z, gain) => this.r.game?.sound?.ambientCue?.(name, x, z, gain);
    roam.on?.('draw-people', (people) => this.frame(people));
  }

  frame(people) {
    const t0 = performance.now();
    const r = this.r, p = r.player;
    const dt = this.last == null ? 0 : Math.min(0.25, Math.max(0, r.time - this.last));
    this.last = r.time;
    const visible = this.enabled && p && p.mode !== 'interior';
    this.birds.mesh.visible &&= visible;
    if (!visible) {
      this.fireflies.mesh.visible = this.yards.chairs.visible = this.yards.mowers.visible = this.dogs.mesh.visible = this.dogs.leads.visible = false;
      return;
    }
    const [fx, fz] = p.mode === 'golf' ? [r.camera.position.x, r.camera.position.z] : r.focusXZ();
    const focus = this.focus, eye = this.eye;
    focus.x = fx; focus.z = fz;
    eye.x = r.camera.position.x; eye.z = r.camera.position.z; eye.yaw = r.cam?.yaw ?? 0;
    const weather = r.visibleWeather;
    // Who might startle a bird or a resident: the player, cars and people walking close by.
    const movers = this.movers, vehicles = this.vehicles, pool = this.pool;
    movers.length = 0; vehicles.length = 0;
    const mover = (x, z, speed, vehicle = false) => {
      const m = pool[movers.length] ??= {};
      m.x = x; m.z = z; m.speed = speed; m.vehicle = vehicle;
      movers.push(m);
    };
    const v = r.myVehicle?.();
    const avatar = r.avatar;
    if (v) mover(v.x, v.z, Math.abs(v.speed ?? 0), true);
    else if (p.mode === 'foot') mover(p.x, p.z, Math.hypot(avatar?.vx ?? 0, avatar?.vz ?? 0));
    for (const c of r.systems?.traffic?.cars ?? []) {
      if (Math.abs(c.x - fx) < 110 && Math.abs(c.z - fz) < 110) { mover(c.x, c.z, Math.abs(c.speed ?? 0), true); vehicles.push(c); }
    }
    if (v) vehicles.push(v);
    let alarm = false;
    for (const q of r.systems?.peds?.peds ?? []) {
      if (Math.abs(q.x - fx) > 80 || Math.abs(q.z - fz) > 80) continue;
      if (q.state === 'flee') alarm = true;
      else if (q.state === 'walk') mover(q.x, q.z, 1.3);
    }
    this.birds.update(dt, { focus, eye, movers, weather, alarm, cue: this.cue });
    this.fireflies.update(dt, { focus, eye, weather });
    this.dogs.update(dt, { focus, peds: r.systems?.peds?.peds ?? [], weather, player: p.mode === 'foot' ? p : null, cue: this.cue });
    if (p.mode !== 'golf') {
      const armed = p.mode === 'foot' && r.loadout && !r.loadout.holstered && r.loadout.weapon !== 'fist';
      const who = this.who;
      who.x = p.x; who.z = p.z; who.mode = p.mode; who.armed = !!armed;
      this.yards.update(dt, { focus, player: who, weather, alarm, vehicles });
      const sources = this.yards.draw(people, r.time, focus);
      r.game?.sound?.ambientSources?.(sources);
    }
    this.ms += (performance.now() - t0 - this.ms) * 0.05;
  }

  stats() {
    return { ms: +this.ms.toFixed(3), birds: this.birds.stats(), dogs: this.dogs.mesh.count, fireflies: this.fireflies.mesh.visible ? this.fireflies.material.uniforms.uLevel.value : 0, yards: this.yards.stats() };
  }
}
