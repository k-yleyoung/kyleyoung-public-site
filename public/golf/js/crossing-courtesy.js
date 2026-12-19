// A visual response to a driver leaving room. Only a witnessed approach,
// stop and release onto that same path count. No changes to right of way,
// player reputation or the eleven fields in a shared pedestrian snapshot.
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t*t*(3 - 2*t);
const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));

// Intersect a driver's heading with each segment of the pending path.
// Ignore a car pointed along the sidewalk, behind it, or on another deck.
function room(path, car, length, ped) {
  if (!car || car.wrecked || car.abandoned || car.kind === 'heli' || !(car.speed >= -.1)
      || Math.abs(car.y - ped.y) > 2.4 || Math.abs(car.x - ped.x) > 24 || Math.abs(car.z - ped.z) > 24) return Infinity;
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  for (let i = 1; i < path.n; ++i) {
    const x = path.xs[i-1] - car.x, z = path.zs[i-1] - car.z;
    const dx = path.xs[i] - path.xs[i-1], dz = path.zs[i] - path.zs[i-1];
    const cross = fx*dz - fz*dx;
    if (Math.abs(cross) < .5 * (path.cum[i] - path.cum[i-1]) || !cross) continue;
    const u = (x*fz - z*fx) / cross;
    if (u < 0 || u > 1) continue;
    const gap = (x*dz - z*dx) / cross - length / 2;
    if (gap > .65) return gap;
  }
  return Infinity;
}

export class CrossingCourtesy {
  constructor() {
    this.waits = new Map();
  }

  begin(time, vehicle, length, cars) {
    this.time = time;
    this.vehicle = vehicle;
    this.length = length;
    this.cars = cars;
    for (const [id, cue] of this.waits) {
      if (cue.seen > time || time - cue.seen > .45) this.waits.delete(id);
    }
  }

  // Key by id so a guest can see the same movement through snapshot replacement.
  sample(p, paths) {
    const now = this.time;
    let cue = this.waits.get(p.id);
    const waiting = p.state === 'stand' && p._pending >= 0 && !p._react;
    if (waiting) {
      const path = paths[p._pending >> 1];
      if (!path?.crossing) return;
      let best = room(path, this.vehicle, this.length, p);
      let driver = this.vehicle;
      for (const car of this.cars) {
        if (car.driver) continue; // traffic driver already on foot
        const gap = room(path, car, car.length, p);
        if (gap < best) { driver = car; best = gap; }
      }
      if (best > 18) { this.waits.delete(p.id); return; }
      const local = driver === this.vehicle;
      if (!cue || cue.path !== path || cue.id !== driver.id || cue.local !== local || cue.start != null) {
        cue = { path, id:driver.id, local, speed:0, since:now };
        this.waits.set(p.id, cue);
      }
      cue.speed = Math.max(cue.speed, driver.speed);
      cue.seen = now;
      return;
    }
    if (!cue) return;
    const car = cue.local ? this.vehicle : this.cars.find(c => c.id === cue.id);
    if (p.state !== 'walk' || p._hurry > 0 || p._pace > 2 || p._react || p.memorySeconds ||
        cue.path !== paths[p._w] || car?.id !== cue.id || (!cue.local && car?.driver) ||
        !(room(cue.path, car, cue.local ? this.length : car?.length, p) < 8.5) ||
        cue.speed < 1.2 || car.speed > .65 || now - cue.since < .22) {
      this.waits.delete(p.id);
      return;
    }
    cue.start ??= now;
    cue.seen = now;
    const t = now - cue.start;
    if (t >= 1.34) { this.waits.delete(p.id); return; }
    const angle = Math.atan2(car.x - p.x, p.z - car.z) - p.heading;
    const turn = clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), 1.14);
    const focus = ease((1.34-t)/.56);
    cue.glance = (p.glance || 0) + (turn - (p.glance || 0)) * focus * ease((t+.08)/.26);
    cue.nod = ease((t-.13)/.22) * ease((.62-t)/.27);
    cue.hand = ease((t-.08)/.37) * ease((1.17-t)/.46);
    return cue;
  }
}
