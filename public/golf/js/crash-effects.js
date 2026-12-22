// What flies off a car when it hits something: sparks where metal meets a wall, flakes of paint, brick or bark, a
// breath of dust, and lamp glass. All of it goes into the town's one particle system (effect-particles.js).
import { FX } from './effect-particles.js';
import { knockedDust, strikeSparks } from './effect-recipes.js';

/** Linear colours of what is knocked off, per material hit, and of the dust it raises. */
const WOOD = { chip: [0.27, 0.13, 0.058], dust: [0.30, 0.22, 0.14] };
const STONE = { chip: [0.31, 0.29, 0.26], dust: [0.42, 0.38, 0.33] };
const PAINT = { chip: [0.17, 0.22, 0.25], dust: [0.24, 0.22, 0.19] };
const DARK = [0.03, 0.028, 0.026];
/** The most flying pieces a pile-up may ask for at once, and how fast the allowance comes back (a second). */
const LIMIT = 96, REFILL = 70;

export class CrashEffects {
  /** @param {() => import('./effect-particles.js').EffectParticles|null} particles */
  constructor(particles, heightAt, random = Math.random) {
    this.particles = particles;
    this.heightAt = heightAt;
    this.random = random;
    this.room = LIMIT;
    this.at = -Infinity;
  }

  hit(v, h, time, wetness) {
    const { x, z, nx, nz, material, absorbed, scrape } = h;
    if (![x, z, nx, nz, absorbed, scrape, v.y, time].every(Number.isFinite)) return;
    const P = this.particles(), r = this.random;
    if (!P) return;
    this.room = Math.min(LIMIT, this.room + Math.max(0, time - this.at) * REFILL);
    this.at = time;
    const wood = material === 'bark' || material === 'timber', stone = material === 'masonry';
    const look = wood ? WOOD : stone ? STONE : PAINT;
    const sign = Math.sign((v.speed * Math.sin(v.heading) + v.lat * Math.cos(v.heading)) * nz -
      (-v.speed * Math.cos(v.heading) + v.lat * Math.sin(v.heading)) * nx) || 1;
    const hot = !wood && (absorbed > 5.5 || scrape > 5.5);
    const count = Math.min(Math.floor(this.room), 48, Math.floor(1.8 * absorbed + scrape));
    if (count <= 0) return;
    this.room -= count;
    const px = x + nx * 0.08, pz = z + nz * 0.08;
    const ground = this.heightAt(px, pz, v.y), floor = Number.isFinite(ground) ? ground : v.y;
    const sparks = hot ? Math.round(count * 0.68 * (1 - 0.6 * wetness)) : 0;
    const along = sign * Math.min(8, scrape), out = 0.45 + 0.5 * Math.min(7, absorbed * 0.35);
    if (sparks) strikeSparks(P, r, px, v.y + 0.45, pz, nx * out + nz * along, 1.6, nz * out - nx * along, 4.6, sparks, time, floor);
    for (let i = sparks; i < count; i++) {
      const tangent = (2 * r() - 1) * 3 + along * 0.36, normal = 0.45 + r() * Math.min(7, absorbed * 0.35);
      const c = r() < 0.35 ? DARK : look.chip, size = 0.013 + r() * 0.034;
      P.emit(FX.CHIP, px, v.y + 0.28 + r() * 0.38, pz, nx * normal + nz * tangent, r() * 4.3, nz * normal - nx * tangent, time, 1.6 + r() * 2.8,
        size, size, 9.8, 0.15, c[0], c[1], c[2], 1, r(), floor + 0.012, 0.6 + r() * 1.8);
    }
    // A lamp or an indicator goes with a hard knock.
    const glass = absorbed > 7 ? Math.min(Math.floor(this.room), 14, Math.round(absorbed)) : 0;
    this.room -= glass;
    for (let i = 0; i < glass; i++) {
      const a = r() * Math.PI * 2, s = 0.6 + r() * 2.4;
      P.emit(FX.GLINT, px, v.y + 0.55 + r() * 0.2, pz, nx * out * 0.6 + Math.cos(a) * s, 0.6 + r() * 2.2, nz * out * 0.6 + Math.sin(a) * s, time, 2 + r() * 2.5,
        0.008 + r() * 0.012, 0.008, 9.8, 0.2, 0.8, 0.86, 0.9, 0.8, r(), floor + 0.01);
    }
    if (absorbed > 3 && wetness < 0.6) knockedDust(P, r, px, v.y + 0.3, pz, floor, time, Math.min(1.1, 0.25 + absorbed * 0.05), stone ? 0.8 : 0.5, look.dust, 0.7);
  }
}
