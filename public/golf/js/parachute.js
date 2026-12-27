// A bail-out from a hand-flown aircraft (river-air.js eject): freefall, then a ram-air canopy steered down.
// Freefall builds toward a belly-to-earth terminal velocity of about 55 m/s (123 mph); the canopy glides at about
// 10 m/s and sinks at about 5 m/s. A canopy takes about 2.5 s and 100 m to fill, so open it high; like a sport
// rig's automatic activation device, it opens by itself at 230 m (750 ft) if the jumper is still falling fast. Controls come through the game's intent (roam-core.js):
// Space / E / A / Y or the touch Open canopy button opens it, A / D or the stick steers, W / S or the stick sets the glide.
import * as THREE from 'three';
import { chuteStrip } from './flight-instruments.js';
import { fallDamage } from './combat.js';

export const CHUTE = {
  gravity: 9.81,
  terminal: 55, // m/s down in freefall
  sink: 5, // m/s down under the canopy
  glide: { slow: 4, trim: 10, fast: 16 }, // m/s forward under the canopy
  track: { still: 12, flat: 40 }, // m/s forward in freefall
  turn: 1.4, // rad/s at full steering
  opener: { height: 230, speed: 35 }, // automatic opener: below this height, falling faster than this
  inflate: 2.5, // s from the pilot chute to a full canopy
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A jumper leaving an aircraft at (x, y, z) on `heading` (radians, 0 north, clockwise) at `speed` m/s. */
export function newJumper(x, y, z, heading, speed = 50) {
  return { x, y, z, heading, speed: Math.min(60, Math.max(0, speed) * 0.3), vy: 0, open: false, auto: false, fill: 0 };
}

/**
 * One step of the jumper `c`. `turn` and `forward` are -1..1; `open` asks for the canopy; `height` is the
 * jumper's height above the ground under them. Mutates and returns `c`.
 */
export function jumperStep(c, dt, { turn = 0, forward = 0, open = false } = {}, height = Infinity) {
  if (!c.open && (open || (height < CHUTE.opener.height && c.vy < -CHUTE.opener.speed))) {
    c.open = true;
    c.auto = !open;
  }
  turn = clamp(turn, -1, 1);
  forward = clamp(forward, -1, 1);
  c.heading += turn * CHUTE.turn * dt;
  const { slow, trim, fast } = CHUTE.glide;
  const want = c.open
    ? forward >= 0 ? trim + (fast - trim) * forward : trim + (trim - slow) * forward
    : CHUTE.track.still + (CHUTE.track.flat - CHUTE.track.still) * Math.max(0, forward);
  c.speed += (want - c.speed) * Math.min(1, dt * 1.2);
  if (c.open) {
    // the canopy fills over a couple of seconds, its drag growing with it
    c.fill = Math.min(1, c.fill + dt / CHUTE.inflate);
    c.vy += (-CHUTE.sink - c.vy) * Math.min(1, dt * 3 * c.fill * c.fill);
  } else {
    // weight against air drag that grows with the square of the speed
    const g = CHUTE.gravity * (1 - (c.vy / CHUTE.terminal) ** 2);
    c.vy = Math.max(-CHUTE.terminal, c.vy - g * dt);
  }
  c.x += Math.sin(c.heading) * c.speed * dt;
  c.z -= Math.cos(c.heading) * c.speed * dt;
  c.y += c.vy * dt;
  return c;
}

export class Parachute {
  constructor(r) {
    this.r = r;
    this.c = null;
    this.diver = null;
  }
  get active() {
    return !!this.c;
  }
  ground(x, z) {
    return this.r.world.heightAt(x, z);
  }
  start(x, y, z, heading, speed = 50) {
    const r = this.r;
    this.c = newJumper(x, y, z, heading, speed);
    this.strip?.remove();
    this.strip = globalThis.document ? chuteStrip(r, this.c) : null;
    r.wantLock = false;
    r.input?.unlock?.();
    r.input?.keys?.clear?.();
    r.touch?.release?.();
    r.touch?.setCombat?.({ show: false });
    if (r.hud) r.hud.visible = false; // the strip carries the readout, as in flight
    if (r.cam) Object.assign(r.cam, { hideAvatar: true, fresh: true });
    this.carry(x, z);
    if (r.scene) this.person().visible = true;
  }
  /** The town loads around the player, so keep them on the ground under the jumper. */
  carry(x, z) {
    const r = this.r, y = this.ground(x, z);
    if (r.avatar) Object.assign(r.avatar, { x, z, y, vx: 0, vz: 0, onGround: false, stuck: false }); // no footsteps while carried
    Object.assign(r.player, { x, z, y });
  }
  step(dt, i) {
    const r = this.r, c = this.c;
    if (!c) return;
    if (i.pause) {
      r.setPaused?.(true);
      return;
    }
    dt = Math.min(dt, 0.1);
    jumperStep(c, dt, { turn: (i.strafe || 0) + (i.dpadSteer || 0), forward: i.forward || 0, open: !!(i.jump || i.interact) },
      c.y - this.ground(c.x, c.z));
    this.carry(c.x, c.z);
    r.touch?.setMode?.('chute', c.open ? null : 'Open canopy'); // the stick steers; this button opens it
    const height = c.y - this.ground(c.x, c.z);
    this.strip?.update(c, height);
    r.systems?.update?.(dt, r.systems.authority === 'host' ? r.systemsContext() : { idle: r.vehicles.values() });
    if (height <= 0) this.land();
  }
  /** Down: hard landings hurt by the game's own fall rule (combat.js); a building under the canopy moves you to its edge. */
  land() {
    const r = this.r, c = this.c;
    this.c = null;
    if (this.diver) this.diver.visible = false;
    this.strip?.remove();
    this.strip = null;
    if (r.hud) r.hud.visible = true;
    if (r.cam) Object.assign(r.cam, { hideAvatar: false, fresh: true });
    let { x, z } = c;
    for (let d = 0; d < 200 && r.world.buildingAt?.(x, z, true); d += 5) {
      x += Math.sin(c.heading) * 5;
      z -= Math.cos(c.heading) * 5;
    }
    const wet = !!r.world.waterAt?.(x, z);
    const harm = wet ? 0 : fallDamage(0, -c.vy);
    Promise.resolve(r.teleport?.(x, z, c.heading)).then(() => {
      if (harm > 0) r.damage?.(harm, 'fall');
    }).catch(() => {});
    r.hud?.toast?.(wet ? 'Splashdown.' : harm >= 100 ? 'The canopy opened too late.' : harm > 0 ? 'Hard landing.' : 'Landed.', harm ? undefined : 'good');
    this.landed = { x, z, impact: -c.vy, harm, open: c.open, auto: c.auto };
    return this.landed;
  }
  /** The camera behind and above the jumper. Called from roam.js updateCamera; true while descending. */
  camera() {
    const c = this.c;
    if (!c) return false;
    const r = this.r, cam = r.camera, d = this.person();
    d.position.set(c.x, c.y, c.z);
    d.rotation.set(c.open ? 0 : 1.2, -c.heading, 0, 'YXZ');
    d.userData.canopy.visible = c.open;
    d.userData.canopy.scale.setScalar(0.25 + 0.75 * c.fill);
    r.cam.hideAvatar = true;
    const fx = Math.sin(c.heading), fz = -Math.cos(c.heading);
    cam.up.set(0, 1, 0);
    cam.position.set(c.x - fx * 14, c.y + 6, c.z - fz * 14);
    cam.lookAt(c.x + fx * 6, c.y + 1, c.z + fz * 6);
    r.setRoamFov?.(72);
    return true;
  }
  /** The jumper, made once and kept (river-air.js asks for it while the engine starts, so a bail-out waits for nothing). */
  person() {
    if (this.diver) return this.diver;
    this.diver = jumperModel();
    this.diver.visible = false;
    this.r.scene?.add(this.diver);
    return this.diver;
  }
}

/** A simple jumper in a gold jumpsuit under a red and white canopy (Brett's model). */
export function jumperModel() {
  const g = new THREE.Group(),
    canopy = (g.userData.canopy = new THREE.Group());
  g.name = 'Parachutist';
  const part = (to, geo, colour, x, y, z) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };
  part(g, new THREE.BoxGeometry(0.5, 0.7, 0.3), 0xc89a2a, 0, 1.15, 0);
  part(g, new THREE.SphereGeometry(0.17, 16, 12), 0xc99a77, 0, 1.68, 0);
  for (const s of [-1, 1]) {
    part(g, new THREE.BoxGeometry(0.18, 0.8, 0.2), 0x22262d, s * 0.14, 0.4, 0);
    part(g, new THREE.BoxGeometry(0.14, 0.65, 0.14), 0xc89a2a, s * 0.36, 1.3, 0).rotation.z = s * 0.7;
  }
  for (let i = 0; i < 7; i++)
    part(canopy, new THREE.SphereGeometry(3.4, 6, 8, (i * Math.PI) / 3.5, Math.PI / 3.6, 0, Math.PI / 3), i % 2 ? 0xffffff : 0xe8361f, 0, 3.2, 0)
      .scale.set(1.35, 0.75, 0.8);
  for (const x of [-3.6, -1.2, 1.2, 3.6])
    canopy.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(x, 4.6, 0)]),
      new THREE.LineBasicMaterial({ color: 0x222222 })));
  g.add(canopy);
  return g;
}
