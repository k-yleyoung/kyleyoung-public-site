// What makes a drive worth it beyond the car itself: the feel of speed (drive-motion.js, drive-passes.js), stunt jumps
// (stunt-jumps.js) and the small rewards for close passes and clean fast stretches (drive-rewards.js). One object on
// Roam while the player is at the wheel, called once per step and once per drawn frame. The rules live in those pure
// modules; this one joins them to the camera, the sound, the HUD and the wallet.
import { ROUGH, RideMotion } from './drive-motion.js';
import { passes, passLoudness } from './drive-passes.js';
import { DriveRewards } from './drive-rewards.js';
import { JUMP, isJump, stuntName } from './stunt-jumps.js';
import { SURFACE } from './config.js';
import { LOOSE } from './ground-grip.js';
import { looseGroundAt, vehicleSpec } from './vehicle.js';
import { KerbStrike, Kerbs } from './kerb-strike.js';
import { PadRumble, roughness } from './pad-rumble.js';
import { WHEEL_NAMES, panesGone, wheelsGone } from './crash-damage.js';

const feet = (m) => Math.round(m * 3.28084);

export class DrivePlay {
  constructor(roam) {
    this.r = roam;
    this.ride = new RideMotion();
    this.rewards = new DriveRewards();
    this.kerb = new KerbStrike();
    this.kerbs = null; // the town's kerbs, once its streets are planned
    this.rumble = new PadRumble();
    this.posts = [];
    this.flight = null; // the jump in the air
    this.landing = null; // ...and the one that still has to hold its line
  }

  /** The comfort setting "Driving bonuses". */
  get on() { return this.r.comfort?.bonus !== 'off'; }

  /** Another car, on foot, or put somewhere else: nothing carries over. */
  reset() {
    this.rewards.reset();
    this.kerb.reset();
    this.flight = this.landing = null;
  }

  surface(v) {
    const { world } = this.r;
    return world.streetSurfaceAt?.(v.x, v.z) ?? world.surfaceAt(v.x, v.z);
  }

  /** How rough the ground under the car is (ROUGH). */
  rough(v) {
    const code = looseGroundAt(this.r.world, v.x, v.z);
    if (code) return code === LOOSE.GRAVEL ? ROUGH.gravel : ROUGH.concrete;
    switch (this.surface(v)) {
      case SURFACE.ROAD: return ROUGH.asphalt;
      case SURFACE.PATH: return ROUGH.path;
      case SURFACE.SAND: return ROUGH.sand;
      default: return ROUGH.grass;
    }
  }

  /** After the car's own step. `cars` are the ones around it (roam.js othersNear), `hits` what it ran into. */
  step(v, dt, cars, hits = []) {
    const { r } = this;
    if (v.kind === 'heli') return;
    if (this.car !== v) { this.car = v; this.reset(); this.panes = panesGone(v); this.wheels = wheelsGone(v); }
    const near = passes(v, dt, { cars, posts: r.destruct?.state?.fixturesNear?.(v.x, v.z, 5, this.posts) ?? null, world: r.world });
    for (const p of near) {
      const loud = passLoudness(p);
      if (loud > 0) r.game.sound?.passBy?.(p.side, loud);
    }
    this.overKerbs(v);
    let impact = 0;
    for (const h of hits) if (h.kind !== 'ground') impact = Math.max(impact, h.kind === 'body' ? Infinity : h.absorbed ?? h.speed ?? 0, (h.scrape ?? 0) * .3);
    this.shake(v, dt, impact, hits);
    this.broken(v, hits);
    this.fly(v, dt, impact);
    if (!this.on || v.kind === 'cart') return;
    const won = this.rewards.step(v, dt, { near, impact, road: this.surface(v) === SURFACE.ROAD });
    if (!won) return;
    if (v.boost !== undefined) v.boost = Math.min(1, v.boost + won.boost);
    r.wallet?.awardCash?.(won.pay)?.then?.((earned) => { if (earned > 0) r.hud.setCash(r.wallet.cash); }, () => {});
    if (won.type !== 'near') r.sfx?.('pickup', .35);
  }

  /** The kerbs its wheels went over in this step: the car's body and tyres answer in kerb-strike.js, here they are heard and felt in the hands. The
   *  camera stays still (Kyle, 27 Dec 2026: no camera shake when driving). */
  overKerbs(v) {
    const { r } = this, items = r.view?.streetItems, s = vehicleSpec(v);
    if (!s || v.kind === 'cart' || !items) return;
    if (this.kerbs?.items !== items) this.kerbs = new Kerbs(r.world.course, items);
    const hard = this.kerb.step(v, s, this.kerbs, this.ground ??= (x, z) => r.world.heightAt(x, z));
    if (hard < .04) return;
    this.rumble.hit(.55 * hard, 1);
    r.game.sound?.kerb?.(hard);
  }

  /** The controller's motors, while one is what the player drives with (pad-rumble.js). */
  shake(v, dt, impact, hits) {
    if (this.r.device !== 'pad' || this.r.comfort?.rumble === 'off') return;
    if (impact > 1) this.rumble.hit(Math.min(1, .15 + impact / 14));
    for (const h of hits) if (h.kind === 'ground' && h.id === 'landing') this.rumble.hit(Math.min(.9, h.absorbed / 9), .3);
    this.rumble.step(dt, v, roughness(this.r.world, v, this.surface(v)));
  }

  /** Glass and wheels that went in this step: heard, seen and said once. */
  broken(v, hits) {
    const { r } = this, panes = panesGone(v), wheels = wheelsGone(v);
    if (panes > this.panes) {
      const h = hits.find((q) => Number.isFinite(q.x) && Number.isFinite(q.nx));
      const s = Math.sin(v.heading), c = Math.cos(v.heading);
      r.combatFx?.shatter?.([v.x + s * .8, v.y + 1.1, v.z - c * .8], h ? [h.nx, .2, h.nz] : [s, .2, -c], r.time);
    }
    if (wheels > this.wheels && !v.wrecked) r.hud.showNotice(`${WHEEL_NAMES[v.deflation.findIndex((d) => d > 1)]} wheel is gone. A body shop puts it back`, 2.8);
    this.panes = panes; this.wheels = wheels;
  }

  /** Follow a flight from the lip to the landing, and write it down once the car has held its line. */
  fly(v, dt, impact) {
    if (v.air > 0) {
      const f = this.flight ??= { x: v.x, z: v.z, time: 0 };
      f.time += dt;
      return;
    }
    if (this.flight) {
      const { x, z, time } = this.flight, metres = Math.hypot(v.x - x, v.z - z);
      this.flight = null;
      if (isJump(time, metres, x, z)) this.landing = { x, z, time, metres, clean: !!v.cleanly, wait: JUMP.settle };
    }
    const done = this.landing;
    if (!done) return;
    if (v.wrecked || impact > 5 || Math.abs(v.tip || 0) > .7) { this.landing = null; return; }
    if ((done.wait -= dt) > 0) return;
    this.landing = null;
    if (!this.on) return;
    if (v.boost !== undefined) v.boost = Math.min(1, v.boost + .45);
    void this.note(done);
  }

  async note({ x, z, metres, time, clean }) {
    const { r } = this;
    let kept = null;
    try { kept = await r.town?.update({ type: 'stunt', x, z, metres, clean }); } catch { /* storage is off: nothing to show */ }
    if (!kept?.id) return;
    const what = kept.status === 'stunt-found' ? 'New stunt jump' : kept.status === 'stunt-best' ? 'Best jump yet' : 'Stunt jump';
    r.hud.showNotice([what, stuntName(kept.id, r.course?.roads), `${feet(metres)} ft in ${time.toFixed(1)} s`, clean ? 'clean landing' : '',
      kept.delta ? `+$${kept.delta}` : ''].filter(Boolean).join(' · '), kept.status === 'stunt-again' ? 2.2 : 3.6);
    r.sfx?.('pickup', .45);
  }

  /** The small readout under the speed: the drift chain first, else a near miss or a clean run. */
  view() {
    if (!this.on) return null;
    return this.r.driftChain.view() ?? this.rewards.view();
  }

  /** The small camera movements of the drive, on top of the placed camera. */
  frame(dt) {
    const { r } = this, v = r.player.mode === 'vehicle' ? r.seatedIn() : null;
    if (!v || v.kind === 'heli' || r.reducedMotion?.matches) { this.ride.still(); return; }
    this.ride.step(v, dt, this.rough(v));
    const { cockpitActive, hoodActive } = r.cam, share = r.aiming ? 0 : cockpitActive ? .55 : hoodActive ? .8 : 1;
    if (!share) return;
    r.camera.rotateX(this.ride.pitch * share);
    // The driver's-eye view already leans with the car (cockpit-view.js), and a rider's with the motorcycle.
    r.camera.rotateZ(this.ride.roll * share - (cockpitActive || vehicleSpec(v)?.bike ? 0 : this.ride.bank * share));
  }
}
