// Every aircraft parked at Chillicothe Municipal is a real thing in the open world: N5807R in its hangar bay and the
// visiting air-show fleet on the apron and the turf runway (airport-ground-layout.js STANDS). Walk up to the door of any
// of them and press E to board and fly it (river-air.js); the three military exhibits (Kestrel, Eclipse, Nightfall) are
// guarded, so taking one is theft of a military aircraft. An aircraft the player gets out of stays where it was left
// for the session; an empty stand gets its aircraft back only when the player is far away and cannot see it.
//
// FleetBook is the pure record (tests); AirportFleet draws it, building each model only when the player comes near.
import * as THREE from 'three';
import { FLEET, aircraft, disposeAircraft, prepare } from './airshow-fleet.js';
import { FAMILY_HANGAR, FAMILY_PLANE, STANDS } from './airport-ground-layout.js';
import { rampServiceMesh } from './municipal-flight.js';
import { project, shadow } from './municipal-ramp.js';
import { boardingReach, isMilitary } from './airport-ground-roll.js';

const rad = (d) => (d * Math.PI) / 180;

export const FLEET_RULES = Object.freeze({
  reach: 2.6, // m from the boarding line along the left of the fuselage
  respawn: 500, // m: an empty stand is refilled only with the player at least this far from it, and out of view
  keepLeft: 6, // aircraft left around the map at once; the oldest out of view goes first
  show: 3200, // m from the camera within which parked aircraft are drawn
});
export const AIRPORT_CENTRE = Object.freeze([5150, 3330]);

/** Home of each fleet aircraft: [x, z, heading (radians)]. N5807R lives in its hangar bay, the rest on their stands. */
export function homeOf(spec) {
  if (spec.id === 'sky') return [FAMILY_HANGAR.parked[0], FAMILY_HANGAR.parked[1], rad(FAMILY_HANGAR.heading)];
  const s = STANDS[spec.id];
  return s ? [s[0], s[1], rad(s[2])] : null;
}

let serial = 0;
/** The parked fleet as data: where each airframe is and whether it is parked, being flown or gone. Pure. */
export class FleetBook {
  constructor(specs = FLEET) {
    this.specs = specs.filter((s) => homeOf(s));
    this.frames = [];
    for (const spec of this.specs) this.frames.push(this.fresh(spec));
  }
  fresh(spec) {
    const [x, z, heading] = homeOf(spec);
    return { id: `${spec.id}#${++serial}`, spec, x, z, heading, home: true, state: 'parked', left: 0, military: isMilitary(spec) };
  }
  /** The parked airframe whose door the player at (px, pz) is beside, with the prompt; null when none is in reach. */
  candidate(px, pz, reach = FLEET_RULES.reach) {
    let best = null, bestD = reach;
    for (const f of this.frames) {
      if (f.state !== 'parked' || Math.abs(f.x - px) > 60 || Math.abs(f.z - pz) > 60) continue;
      const b = boardingReach(f.spec, f.x, f.z, f.heading, px, pz);
      if (b.d < bestD) { bestD = b.d; best = { frame: f, x: b.x, z: b.z, d: b.d }; }
    }
    if (!best) return null;
    const f = best.frame, name = f.spec.name;
    return { kind: 'plane', id: f.id, x: best.x, z: best.z, reach: reach + 0.4, frame: f,
      label: f.military ? `Steal ${name}` : f.spec.id === 'sky' ? `Fly ${name}` : `Board ${name}` };
  }
  /** The player climbs in: the airframe is being flown. */
  take(frame) {
    if (!frame || frame.state !== 'parked') return null;
    frame.state = 'flying';
    frame.from = [frame.x, frame.z, frame.heading];
    return frame;
  }
  /** Ended in the air or abandoned mid-flight: the airframe goes back where it was boarded. */
  restore(frame) {
    if (frame?.state !== 'flying') return;
    [frame.x, frame.z, frame.heading] = frame.from;
    frame.state = 'parked';
  }
  /** Stopped on the ground and the player got out: it stays there for the session. */
  leave(frame, x, z, heading, time = 0) {
    if (!frame) return;
    const [hx, hz, hh] = homeOf(frame.spec);
    Object.assign(frame, { x, z, heading, state: 'parked', left: time });
    frame.home = Math.hypot(x - hx, z - hz) < 6 && Math.abs(Math.atan2(Math.sin(heading - hh), Math.cos(heading - hh))) < 0.3;
  }
  /** Crashed or destroyed: the airframe is gone (the wreck is drawn by airport-life.js). */
  lose(frame) {
    if (frame) frame.state = 'gone';
  }
  /** True when an airframe of this type is parked on its home stand or is being flown from it. */
  homeTaken(spec) {
    const [hx, hz] = homeOf(spec);
    const clear = Math.max(6, spec.span * 0.6);
    return this.frames.some((f) => f.spec === spec && (f.state === 'flying' || (f.state === 'parked' && Math.hypot(f.x - hx, f.z - hz) < clear)));
  }
  /**
   * Housekeeping (cheap, any rate): refill an empty stand when the player is far from it and it is out of view, and
   * keep the number of aircraft left around the map bounded. seen(x, z, r) says whether a point is in view.
   */
  tidy(px, pz, seen = () => false, rules = FLEET_RULES) {
    let changed = false;
    if (this.frames.some((f) => f.state === 'gone')) { this.frames = this.frames.filter((f) => f.state !== 'gone'); changed = true; }
    for (const spec of this.specs) {
      if (this.homeTaken(spec)) continue;
      const [hx, hz] = homeOf(spec);
      if (Math.hypot(px - hx, pz - hz) < rules.respawn || seen(hx, hz, spec.span)) continue;
      this.frames.push(this.fresh(spec));
      changed = true;
    }
    const left = this.frames.filter((f) => f.state === 'parked' && !f.home).sort((a, b) => a.left - b.left);
    for (let i = 0; i < left.length - rules.keepLeft; i++) {
      const f = left[i];
      if (Math.hypot(px - f.x, pz - f.z) < rules.respawn || seen(f.x, f.z, f.spec.span)) continue;
      f.state = 'gone';
      changed = true;
    }
    if (changed) this.frames = this.frames.filter((f) => f.state !== 'gone');
    return changed;
  }
}

/** Draws the FleetBook: lazily built parked models with a ground shadow; N5807R at home is the hangar's own model. */
export class AirportFleet {
  /** @param {{scene, groundAt(x, z), family?: THREE.Object3D}} deps */
  constructor({ scene, groundAt, family = null }) {
    this.scene = scene;
    this.groundAt = groundAt;
    this.family = family ?? scene.getObjectByName(FAMILY_PLANE) ?? null;
    this.book = new FleetBook();
    this.group = new THREE.Group();
    this.group.name = 'Airport fleet';
    scene.add(this.group);
    this.views = new Map(); // frame -> { model, shade, key }
    this.clock = 0;
  }
  candidate(p) { return this.book.candidate(p.x, p.z); }
  frameById(id) { return this.book.frames.find((f) => f.id === id) ?? null; }
  /** Ground height for a parked airframe (the same datum river-air.js flies from). */
  level(x, z) {
    const g = this.groundAt?.(x, z);
    return (Number.isFinite(g) ? g : 239) + 0.07;
  }
  /** Show, hide and place models; tidy the book every couple of seconds. cam: the camera (position and frustum). */
  update(dt, focus, seen) {
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 2;
      this.family ??= this.scene.getObjectByName(FAMILY_PLANE) ?? null; // the hangar's N5807R may load after us
      this.book.tidy(focus[0], focus[1], seen);
    }
    const live = this.book.frames;
    let builds = 1; // one new model a frame, once its shape is there
    for (const [frame, v] of this.views) if (!live.includes(frame)) this.drop(frame, v);
    for (const f of live) {
      const athome = f.spec.id === 'sky' && f.home && this.family;
      const want = f.state === 'parked' && Math.abs(f.x - focus[0]) < FLEET_RULES.show && Math.abs(f.z - focus[1]) < FLEET_RULES.show;
      if (athome) {
        const v = this.views.get(f);
        if (v) this.drop(f, v);
        continue;
      }
      let v = this.views.get(f);
      if (!want) { if (v) v.model.root.visible = v.shade.visible = false; continue; }
      if (!v) {
        if (!prepare(f.spec.id) || builds-- <= 0) continue;
        v = this.build(f); this.views.set(f, v);
      }
      v.model.root.visible = v.shade.visible = true;
      if (v.x !== f.x || v.z !== f.z || v.heading !== f.heading) this.place(f, v);
    }
    // N5807R taken from its bay: the hangar's model hides while the airframe is anywhere else
    if (this.family) this.family.visible = live.some((f) => f.spec.id === 'sky' && f.home && f.state === 'parked');
  }
  build(f) {
    const model = aircraft(f.spec, true), shade = shadow(model);
    if (f.spec.id === 'jumbo' && f.home) model.root.add(rampServiceMesh(model));
    if (f.spec.id === 'sky') Object.assign(model.rig, { pitch: -0.35, dirty: true }); // the elevator hangs with nobody at the yoke
    model.update(0, 0, 0, true);
    model.root.name = `${f.spec.name} parked`;
    model.root.userData.frame = f.id;
    this.group.add(model.root, shade);
    return { model, shade, x: NaN, z: NaN, heading: NaN };
  }
  place(f, v) {
    const y = this.level(f.x, f.z) - 0.025;
    v.model.root.rotation.set(0, -f.heading, 0);
    v.model.root.position.set(f.x, y, f.z);
    // the paving falls away a little under a big aircraft: lay the shadow along it
    const r = Math.min(12, f.spec.span * 0.3), at = (x, z) => this.level(f.x + x, f.z + z);
    project(v.shade, v.model, y, [(at(r, 0) - at(-r, 0)) / (2 * r), (at(0, r) - at(0, -r)) / (2 * r)]);
    v.x = f.x; v.z = f.z; v.heading = f.heading;
  }
  drop(frame, v) {
    this.group.remove(v.model.root, v.shade);
    disposeAircraft(v.model.root);
    v.shade.material.dispose();
    this.views.delete(frame);
  }
  dispose() {
    for (const [f, v] of this.views) this.drop(f, v);
    this.scene.remove(this.group);
    if (this.family) this.family.visible = true;
  }
}
