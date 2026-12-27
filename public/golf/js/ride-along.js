// Riding in another player's car. The car stays its driver's in every way: a rider never holds the wheel, never
// hurts or is hurt through it, and only looks around, talks and gets out. A rider is in mode 'vehicle' with a seat
// above 0, so myVehicle(), the car I drive, is null for them (roam.js seatedIn() is the car I sit in).
// On the wire a rider goes as someone indoors at the car's position (wire()): the live relay takes that, and a
// game from before rides simply does not draw them. Which car and seat goes separately (together-wire.js 'ride').
import { VEHICLES } from './vehicle.js';
import { ANIMS } from './roam-sync.js';
import { onBike, throwRider } from './bike-ride.js';
import { getIn } from './vehicle-boarding.js';
import { transition } from './roam-core.js';
import { seatsFor } from './together-wire.js';

const REACH = 1.9; // m from the car's side
const BOARD_SPEED = 3; // m/s: a car faster than this cannot be got into
const JUMP_SPEED = 5; // m/s: getting out above this asks twice
const TAKE_SPEED = 1.5;
const DRAW_RANGE = 90;
const SITTING = ANIMS.indexOf('sit');
const seatNo = (id) => Number(String(id).slice(1));

/** The point of car `v`'s outline nearest (x, z), written to `out` {x, z}. */
export function nearestSide(v, x, z, out) {
  const s = VEHICLES[v.kind], fx = Math.sin(v.heading), fz = -Math.cos(v.heading), dx = x - v.x, dz = z - v.z;
  const a = Math.max(-s.length / 2, Math.min(s.length / 2, dx * fx + dz * fz));
  const c = Math.max(-s.width / 2, Math.min(s.width / 2, dz * fx - dx * fz));
  out.x = v.x + fx * a - fz * c;
  out.z = v.z + fz * a + fx * c;
  return out;
}

export class RideAlong {
  constructor(together) {
    this.t = together;
    this.r = together.roam;
    this.welcome = true; // others may get into my car
    /** Other riders: seat id → {v, s, body}. */
    this.riders = new Map();
    this.offers = [];
    this.sentCar = null;
    this.sentSeat = 0;
    this.jumpUntil = 0;
    this.alone = false;
    this.mine = { id: 'local-avatar', anim: 'passenger' };
  }

  get riding() { const p = this.r.player; return p.mode === 'vehicle' && p.seat > 0; }

  /** The free seat of `v` nearest (x, z), the front one first when it is close; 0 when it is full. */
  freeSeat(v, x = v.x, z = v.z) {
    const offsets = this.r.seatOffsets?.[v.kind], cs = Math.cos(v.heading), sn = Math.sin(v.heading);
    let best = 0, shortest = Infinity;
    for (let s = 1; s < seatsFor(v); s++) {
      if (this.taken(v.id, s)) continue;
      const [ox, , oz] = offsets?.[s] ?? [0, 0, 0];
      const far = Math.hypot(v.x + ox * cs - oz * sn - x, v.z + ox * sn + oz * cs - z) + (s === 1 ? 0 : 0.7);
      if (far < shortest) { shortest = far; best = s; }
    }
    return best;
  }

  taken(id, seat) {
    for (const o of this.riders.values()) if (o.v === id && o.s === seat) return true;
    return false;
  }

  /** How many others ride in car `id`. */
  aboard(id) {
    let n = 0;
    for (const o of this.riders.values()) if (o.v === id) n++;
    return n;
  }

  /** Cars of other players within reach that I may get into (roam.js candidates). */
  candidates(p, out) {
    let n = 0;
    for (const r of this.r.net.remote.values()) {
      const v = r.vehicleId ? this.r.vehicles.get(r.vehicleId) : null;
      if (!v || v.driver !== r.id || v.wrecked || Math.abs(v.speed) > BOARD_SPEED || Math.abs(v.x - p.x) > 9 || Math.abs(v.z - p.z) > 9 || Math.abs(v.y - p.y) > 2) continue;
      if (!this.t.peer(r.id)?.ride || this.t.blocked(r) || !this.freeSeat(v, p.x, p.z)) continue;
      const c = this.offers[n] ??= { kind: 'ride', id: '', x: 0, z: 0, reach: REACH, label: '' };
      n++;
      nearestSide(v, p.x, p.z, c);
      if (c.id !== v.id || c.name !== r.name) { c.id = v.id; c.name = r.name; c.label = 'Ride with ' + r.name; }
      out.push(c);
    }
  }

  board(id) {
    const { r } = this, p = r.player, v = r.vehicles.get(id), driver = v && r.net.remote.get(v.driver);
    if (p.mode !== 'foot' || !driver || v.wrecked || Math.abs(v.speed) > BOARD_SPEED || !this.t.peer(driver.id)?.ride) return false;
    const seat = this.freeSeat(v, p.x, p.z);
    if (!seat) { r.hud.showNotice('No free seat.'); return false; }
    const from = [p.x, p.y, p.z];
    if (!transition(p, 'vehicle', { vehicleId: id, seat })) return false;
    r.seatMotion = getIn(v, from, r.time, seat);
    Object.assign(r.cam, { alignUntil: r.time + 0.55, idle: 9 });
    r.driveView = 0;
    this.alone = false;
    this.speed = v.speed;
    r.sfx?.('door', 0.7);
    r.hud.showNotice('Riding with ' + driver.name + (r.device === 'touch' ? '.' : r.device === 'pad' ? '. Y to get out.' : '. E to get out.'), 3);
    this.place(v);
    this.tell();
    r.net.syncPosition?.();
    return true;
  }

  /** One step in the passenger seat (roam.js stepVehicle). */
  step(i, dt) {
    const { r } = this, p = r.player, v = r.seatedIn();
    if (v?.spill || v?.fallen) { throwRider(r, v); return; } // both come off a bike
    if (!v || v.wrecked || (r.world.waterAt(v.x, v.z)?.depth ?? 0) > 1.2 && v.kind !== 'heli') {
      if (v) r.exitVehicle();
      else r.standUp(p.x, p.z);
      if (v?.wrecked) r.hud.showNotice('The car is wrecked.');
      return;
    }
    if (i.camera) r.cycleDriveView(v, (view) => !view.hood && !view.cockpit);
    if (!v.driver) {
      if (!this.alone) {
        this.alone = true;
        r.hud.showNotice(r.device === 'touch' ? 'The driver got out. Tap Gas to take the wheel.' : 'The driver got out. Accelerate to take the wheel.', 4);
      }
      if ((i.throttle > 0.5 || i.driveForward > 0.5 || i.forward > 0.5) && this.takeWheel(v)) return;
    } else this.alone = false;
    // How hard the engine sounds, from how the car moves: its pedals are the driver's.
    const pull = dt > 0 ? (v.speed - this.speed) / dt : 0;
    this.speed = v.speed;
    r.driveLoad += (Math.max(0, Math.min(1, pull / 4 + Math.abs(v.speed) / 60)) - r.driveLoad) * Math.min(1, dt * 4);
    r.driveBraking = pull < -3;
    this.place(v);
  }

  place(v) {
    const p = this.r.player, [ox, oy, oz] = this.r.seatOffsets?.[v.kind]?.[p.seat] ?? [0, 0.6, 0];
    const cs = Math.cos(v.heading), sn = Math.sin(v.heading);
    p.x = v.x + ox * cs - oz * sn;
    p.y = v.y + oy;
    p.z = v.z + ox * sn + oz * cs;
    p.heading = v.heading;
    p.anim = 'sit';
  }

  /** E in the passenger seat: out at once when slow, on the second press when not, so nobody is held in a car. */
  ask() {
    const { r } = this, v = r.seatedIn();
    if (v?.kind === 'heli' && r.vehicleExitHint(v)) { r.hud.showNotice(r.vehicleExitHint(v)); return; }
    if (v && Math.abs(v.speed) > JUMP_SPEED && r.time > this.jumpUntil) {
      this.jumpUntil = r.time + 2.5;
      r.hud.showNotice('Again to jump out.', 2.4);
      return;
    }
    this.jumpUntil = 0;
    r.exitVehicle();
  }

  /** The ground beside my own seat of car `v` {x, z, heading, width}, or null when something is in the way. */
  way(v, blocked) {
    const { r } = this, p = r.player, [ox, , oz] = r.seatOffsets?.[r.seatedIn()?.kind]?.[p.seat] ?? [0.4, 0, 0];
    const cs = Math.cos(v.heading), sn = Math.sin(v.heading), side = (ox < -0.1 ? -1 : 1) * (v.width / 2 + 1.1);
    const x = v.x + side * cs - oz * sn, z = v.z + side * sn + oz * cs;
    return blocked(x, z) ? null : [x, z];
  }

  /** Slide over once the driver has left. */
  takeWheel(v) {
    const { r } = this;
    if (v.driver || v.foreignOwner || Math.abs(v.speed) > TAKE_SPEED || String(v.id).startsWith('garage:')) return false;
    if (!transition(r.player, 'foot')) return false;
    if (!r.enterVehicle({ id: v.id })) { r.standUp(v.x, v.z); return false; }
    r.seatMotion = null;
    return true;
  }

  // ---------- with the others ----------

  /** Say which car I ride in whenever that changes, however it came about. */
  tell() {
    const p = this.r.player, v = this.riding ? p.vehicleId : null, seat = v ? p.seat : 0;
    if ((v === this.sentCar && seat === this.sentSeat) || !this.r.net.online) return;
    if (!this.t.send(v ? { a: 'ride', v, s: seat } : { a: 'ride', v: null })) return;
    this.sentCar = v;
    this.sentSeat = seat;
  }

  /** Say it again: somebody new is listening. */
  retell() { if (this.riding) this.sentCar = ''; }

  /** `remote` says which car they ride in, or that they got out. */
  receive(msg, remote) {
    const { r } = this, was = this.riders.get(remote.id), before = was?.v;
    if (msg.v === null) {
      if (!was) return;
      this.riders.delete(remote.id);
      if (r.myVehicle()?.id === was.v) r.hud.toast(remote.name + ' got out');
      return;
    }
    const v = r.vehicles.get(msg.v);
    if (!v || msg.s >= seatsFor(v)) return;
    if (was) { was.v = msg.v; was.s = msg.s; } else this.riders.set(remote.id, { v: msg.v, s: msg.s, at: r.time, body: { id: 'rider:' + remote.id, anim: 'passenger' } });
    const p = r.player;
    if (this.riding && p.vehicleId === msg.v && p.seat === msg.s && seatNo(remote.id) < seatNo(r.net.me)) {
      // Both took the seat at once: the lower player number keeps it, the other one moves over or gets out.
      const free = this.freeSeat(v);
      if (free) p.seat = free;
      else { r.exitVehicle(); r.hud.showNotice('No free seat.'); }
    }
    if (r.myVehicle()?.id !== msg.v || before === msg.v) return; // not my car, or already told
    if (!this.welcome || this.t.blocked(remote)) this.t.send({ a: 'off', to: remote.id });
    else r.hud.toast(remote.name + ' is riding with you', 'good');
  }

  /** The driver does not want riders. Only the driver of the car I sit in can say so. */
  off(remote) {
    if (!this.riding || this.r.seatedIn()?.driver !== remote.id) return;
    this.r.exitVehicle();
    this.r.hud.showNotice(remote.name + ' isn’t taking riders.');
  }

  setWelcome(on) {
    this.welcome = on;
    this.t.hello();
    const v = this.r.myVehicle();
    if (on || !v) return;
    for (const [id, o] of this.riders) if (o.v === v.id) this.t.send({ a: 'off', to: id });
  }

  forget(id) { this.riders.delete(id); }

  /** My position row (roam-net.js myWire): a rider travels as someone indoors, at the car's place. */
  wire(row) {
    if (!this.riding && !this.r.phone?.cab?.riding) return false;
    row[4] = 3;
    row[5] = SITTING;
    row[6] = null;
    row[7] = this.riding ? this.r.player.seat : -1;
    row[9] &= ~2; // nothing drawn from a passenger seat
    return true;
  }

  /** People in passenger seats, and their name tags. */
  draw(people, tags) {
    const { r } = this, eye = r.camera?.position ?? r.player, mine = r.seatedIn();
    for (const [id, o] of this.riders) {
      const remote = r.net.remote.get(id), v = r.vehicles.get(o.v);
      if (!remote?.connected || !v) continue;
      if (v !== mine) tags.push({ id, name: remote.name, color: remote.color, x: v.x, y: v.y + 2.4 + 0.42 * o.s, z: v.z });
      if (Math.abs(v.x - eye.x) > DRAW_RANGE || Math.abs(v.z - eye.z) > DRAW_RANGE) continue;
      if (v === mine && r.cam.cockpitActive) continue;
      const b = o.body;
      if (b.style !== remote.wardrobe) Object.assign(b, remote.wardrobe, { style: remote.wardrobe, id: 'rider:' + id });
      people.add(this.seat(b, v, o.s, remote.look));
    }
  }

  /** My own body in the passenger seat (roam.js render). */
  drawMe(people, v, look, wardrobe) {
    const b = this.mine;
    if (b.style !== wardrobe) Object.assign(b, wardrobe, { style: wardrobe, id: 'local-avatar' });
    people.add(this.seat(b, v, this.r.player.seat, look));
  }

  seat(b, v, s, look) {
    b.swing = undefined;
    const saddle = onBike(v, s, this.r.time);
    if (saddle) { b.t = this.r.time; b.look = look; return Object.assign(b, saddle); }
    b.anim = 'passenger';
    const [ox, oy, oz] = this.r.seatOffsets?.[v.kind]?.[s] ?? [0, 0.6, 0], cs = Math.cos(v.heading), sn = Math.sin(v.heading);
    b.x = v.x + ox * cs - oz * sn;
    b.y = v.y + oy;
    b.z = v.z + ox * sn + oz * cs;
    b.heading = v.heading;
    b.lowSeat = VEHICLES[v.kind].seatHeight < 0.4;
    b.t = this.r.time;
    b.look = look;
    return b;
  }
}
