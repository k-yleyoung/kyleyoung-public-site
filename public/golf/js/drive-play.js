// What makes a drive worth it beyond the car itself: the feel of speed (drive-motion.js, drive-passes.js) while the
// player is at the wheel. One object on Roam, called once per step and once per drawn frame. Rules live in the pure
// modules; this one only joins them to the camera, the sound and the HUD.
import { ROUGH, RideMotion } from './drive-motion.js';
import { passes, passLoudness } from './drive-passes.js';
import { SURFACE } from './config.js';
import { LOOSE } from './ground-grip.js';
import { looseGroundAt } from './vehicle.js';

export class DrivePlay {
  constructor(roam) {
    this.r = roam;
    this.ride = new RideMotion();
    this.posts = [];
  }

  /** How rough the ground under the car is (ROUGH). */
  rough(v) {
    const { world } = this.r, code = looseGroundAt(world, v.x, v.z);
    if (code) return code === LOOSE.GRAVEL ? ROUGH.gravel : ROUGH.concrete;
    switch (world.streetSurfaceAt?.(v.x, v.z) ?? world.surfaceAt(v.x, v.z)) {
      case SURFACE.ROAD: return ROUGH.asphalt;
      case SURFACE.PATH: return ROUGH.path;
      case SURFACE.SAND: return ROUGH.sand;
      default: return ROUGH.grass;
    }
  }

  /** After the car's own step. `cars` are the ones around it (roam.js othersNear). */
  step(v, dt, cars) {
    const { r } = this;
    if (v.kind === 'heli') return;
    const near = passes(v, dt, { cars, posts: r.destruct?.state?.fixturesNear?.(v.x, v.z, 5, this.posts) ?? null, world: r.world });
    for (const p of near) {
      const loud = passLoudness(p);
      if (loud > 0) r.game.sound?.passBy?.(p.side, loud);
    }
  }

  /** The small camera movements of the drive, on top of the placed camera. */
  frame(dt) {
    const { r } = this, v = r.player.mode === 'vehicle' ? r.seatedIn() : null;
    if (!v || v.kind === 'heli' || r.reducedMotion?.matches) { this.ride.still(); return; }
    this.ride.step(v, dt, this.rough(v));
    const { cockpitActive, hoodActive } = r.cam, share = r.aiming ? 0 : cockpitActive ? .55 : hoodActive ? .8 : 1;
    if (!share) return;
    r.camera.rotateX(this.ride.pitch * share);
    // The driver's-eye view already leans with the car (cockpit-view.js).
    r.camera.rotateZ(this.ride.roll * share - (cockpitActive ? 0 : this.ride.bank * share));
  }
}
