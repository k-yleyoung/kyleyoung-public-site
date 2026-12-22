// Fire inside an interior scene (interiors.js local frame: metres, floor at 0). Petrol poured on the floor, a
// lighter or a thrown Molotov start it; it takes hold of the furniture (sofas, beds, shelves, counters; not the
// tubs, fridges and other metal or ceramic fittings), spreads from one piece to the next, and fills the rooms
// with a layer of hot black smoke that banks down from the ceiling. People inside run for the exit; the heat
// and the smoke hurt the player; and the house itself catches (FireSystem.burnBuilding), so from the street the
// windows show the rooms burning. A fire burning outside spreads in while the player is inside.
//
// The simulation (newIndoorFire .. harmAt) is pure: no DOM, no three.js, no clock; randomness through rng.
// IndoorBlaze draws it: flames, smoke and embers with the room's particles (effect-particles.js), the glow, the smoke
// layer and the light with a small FireFx of its own. Kept per browser session.
import { FireFx } from './fire-fx.js';
import { Burning } from './effect-recipes.js';
import { localToWorld } from './interiors.js';
import { crowdShot } from './interior-panic.js';

/** Tuning (metres, seconds). */
export const INDOOR = Object.freeze({
  grow: 0.24,       // flame growth per second
  burn: 0.011,      // fuel per second at full flame (a sofa burns ~2 minutes)
  spread: 0.32,     // chance per second at full flame that a spot lights a flammable piece within reach
  reach: 2.6,       // m from a burning spot to the next piece it can light
  maxSpots: 32,
  smokeIn: 0.012,   // smoke layer growth per second per unit of fire (flame x size)
  smokeOut: 0.004,  // leaking away per second
  gasReach: 1.1,    // m: petrol on the floor takes from a flame this close
  maxGas: 80,
});

// Metal, stone and ceramic fittings, appliances and sports floors do not burn.
const HARD = /toilet|tub|vanity|fridge|washer|dryer|basketball|weight|lifting|tire|planter|fireplace|pool-table|bowling|oven|soda|espresso|shake|parts|sink|lane|stage-truss|safe|armory/;

/** Can this interior prop burn? */
export function flammable(prop) {
  return !!prop && typeof prop.kind === 'string' && !HARD.test(prop.kind);
}

export function newIndoorFire() {
  return { spots: [], gas: [], smoke: 0, t: 0, total: 0, lit: new Set(), panicked: false, linked: false, reported: false };
}

function finite(...v) { return v.every(Number.isFinite); }

/** Petrol poured at (x, z): pools within 0.6 m merge. */
export function pourIndoor(fire, x, z, litres) {
  if (!finite(x, z, litres) || litres <= 0) return null;
  for (const g of fire.gas) {
    if (Math.hypot(g.x - x, g.z - z) < 0.6) { g.amount = Math.min(3, g.amount + litres); return g; }
  }
  if (fire.gas.length >= INDOOR.maxGas) return null;
  const g = { x, z, amount: Math.min(3, litres) };
  fire.gas.push(g);
  return g;
}

function addSpot(fire, x, z, y, r, fuel, flame, prop = null, gas = false) {
  if (fire.spots.length >= INDOOR.maxSpots) return null;
  // hw/hd: half the burning area across x and z (the piece of furniture, or a round pool).
  const s = { x, z, y, r, fuel, fuel0: fuel, flame, prop, gas, hw: prop ? (prop.w ?? 0.6) / 2 : r * 0.8, hd: prop ? (prop.d ?? 0.6) / 2 : r * 0.8 };
  fire.spots.push(s);
  if (prop) fire.lit.add(prop);
  return s;
}

function propNear(layout, x, z, reach, fire) {
  let best = null, bd = Infinity;
  for (const p of layout?.props ?? []) {
    if (!flammable(p) || fire.lit.has(p)) continue;
    const dx = Math.max(0, Math.abs(x - p.x) - (p.w ?? 0.6) / 2), dz = Math.max(0, Math.abs(z - p.z) - (p.d ?? 0.6) / 2);
    const d = Math.hypot(dx, dz);
    if (d <= reach && d < bd) { bd = d; best = p; }
  }
  return best;
}

function lightProp(fire, p, flame = 0.15) {
  const size = Math.max(0.4, Math.min(1.6, Math.hypot(p.w ?? 0.6, p.d ?? 0.6) * 0.45));
  return addSpot(fire, p.x, p.z, Math.min(1.4, p.h ?? 0.5), size, 0.6 + size * 0.5, flame, p);
}

/**
 * A flame at (x, z): petrol close by goes up, a piece of furniture it touches catches, otherwise a small fire on
 * the floor (rug, boards) that may or may not take. Returns the spots lit.
 */
export function igniteIndoor(fire, layout, x, z, strength = 0.5) {
  if (!finite(x, z)) return 0;
  let lit = 0;
  for (const g of fire.gas) {
    if (g.amount > 0.02 && Math.hypot(g.x - x, g.z - z) < INDOOR.gasReach) {
      if (addSpot(fire, g.x, g.z, 0.02, 0.55, 0.25 + g.amount * 0.4, 0.6, null, true)) lit++;
      g.amount = 0;
    }
  }
  const p = propNear(layout, x, z, 0.8, fire);
  if (p && lightProp(fire, p, 0.12 + strength * 0.3)) lit++;
  if (!lit && addSpot(fire, x, z, 0.02, 0.4, 0.12 + strength * 0.2, 0.1 + strength * 0.3)) lit++;
  return lit;
}

/** Advance the fire by dt seconds. */
export function stepIndoor(fire, layout, dt, rng = Math.random) {
  if (!(dt > 0)) return fire;
  dt = Math.min(dt, 0.5);
  fire.t += dt;
  let total = 0;
  for (const s of fire.spots) {
    if (s.flame <= 0) continue;
    const cap = Math.max(0, Math.min(1, s.fuel / (0.15 * s.fuel0)));
    s.flame = Math.max(0, Math.min(1, s.flame + INDOOR.grow * s.flame * (1 - s.flame / Math.max(0.05, cap)) * dt));
    s.fuel = Math.max(0, s.fuel - INDOOR.burn * s.flame * dt * (s.gas ? 4 : 1));
    if (s.fuel <= 0.003) s.flame = Math.max(0, s.flame - 0.3 * dt);
    total += s.flame * s.r;
  }
  // Fire jumps to the next piece of furniture, and runs along spilt petrol.
  const n = fire.spots.length;
  for (let i = 0; i < n; i++) {
    const s = fire.spots[i];
    if (s.flame < 0.35) continue;
    if (rng() < INDOOR.spread * s.flame * dt) {
      const p = propNear(layout, s.x + (rng() - 0.5) * 2, s.z + (rng() - 0.5) * 2, INDOOR.reach, fire);
      if (p) lightProp(fire, p);
    }
    for (const g of fire.gas) {
      if (g.amount > 0.02 && Math.hypot(g.x - s.x, g.z - s.z) < INDOOR.gasReach + s.r) {
        addSpot(fire, g.x, g.z, 0.02, 0.55, 0.25 + g.amount * 0.4, 0.5, null, true);
        g.amount = 0;
      }
    }
  }
  // Hot smoke collects under the ceiling and banks down as the fire grows; it slowly leaks out once it dies.
  fire.smoke = Math.max(0, Math.min(1, fire.smoke + (total * INDOOR.smokeIn - INDOOR.smokeOut) * dt));
  fire.total = total;
  return fire;
}

/** Height (m) of the bottom of the smoke layer in a room `height` tall. */
export function smokeBase(fire, height = 2.6) {
  return height - fire.smoke * (height - 0.25);
}

/** What the fire does to someone at (x, z): radiant heat (0 cold .. >1 in the flames) and choking smoke (0..1). */
export function harmAt(fire, x, z, height = 2.6, head = 1.6) {
  let heat = 0;
  for (const s of fire.spots) {
    if (s.flame <= 0.02) continue;
    const d = Math.max(0, Math.hypot(s.x - x, s.z - z) - s.r * 0.6);
    heat += (s.flame * s.r) / (1 + d * d / 1.2);
  }
  const base = smokeBase(fire, height);
  const choke = base < head ? Math.min(1, (head - base) / head) : 0;
  return { heat, choke };
}

/** The biggest fire, or null. */
export function biggestSpot(fire) {
  let best = null;
  for (const s of fire.spots) if (s.flame > 0.05 && (!best || s.flame * s.r > best.flame * best.r)) best = s;
  return best;
}

// ---------- drawing and the link to the game ----------

const SMOKE_TILE = 2.4;

export class IndoorBlaze {
  /** @param {import('./fire-system.js').FireSystem} sys */
  constructor(sys) {
    this.sys = sys;
    this.roam = sys.roam;
    this.fires = new Map(); // building id:floor -> fire
    this.fx = null;
    this.burn = new Burning(() => this.roam.combatFx?.indoors ?? null);
    // Nothing else in a room burns: the fire may take most of its small store.
    Object.assign(this.burn.part, { flame: 0.55, smoke: 0.3 });
    Object.assign(this.burn.life, { smoke: 3.6 });
    this.inside = null;
    this.projectiles = [];
    this.linkAt = 0;
    this._fires = [];
    this._slots = [];
  }

  /** The current interior's fire, created on demand (null outside). */
  current(create = false) {
    const inside = this.roam.player?.mode === 'interior' ? this.roam.inside : null;
    if (!inside?.b) return null;
    const key = `${inside.b.id}:${inside.layout?.floor ?? 0}`;
    let f = this.fires.get(key);
    if (!f && create) this.fires.set(key, (f = newIndoorFire()));
    return f ?? null;
  }

  get height() { return this.roam.inside?.layout?.height ?? 2.6; }

  pour(x, z, litres) {
    const f = this.current(true);
    return f ? pourIndoor(f, x, z, litres) : null;
  }

  ignite(x, z, strength = 0.5, owner = 'me') {
    const f = this.current(true);
    if (!f) return 0;
    const n = igniteIndoor(f, this.roam.inside.layout, x, z, strength);
    if (n && owner) f.owner = owner;
    return n;
  }

  /** A Molotov thrown indoors: it flies until it hits the floor, a wall or the edge of the room, then bursts. */
  launch(o, v, owner = 'me') {
    this.projectiles.push({ x: o[0], y: o[1], z: o[2], vx: v[0], vy: v[1], vz: v[2], t: 0, owner });
  }

  step(dt) {
    const r = this.roam;
    const inside = r.player?.mode === 'interior' ? r.inside : null;
    if (inside !== this.inside) this.enter(inside);
    if (!inside) return;
    const layout = inside.layout, env = inside.env;
    // Bottles in flight.
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.vy -= 9.8 * dt;
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      p.y += p.vy * dt; p.t += dt;
      // Walls, shut doors and furniture (a bottle bursts on the sofa it hits).
      const wall = env?.blocked ? env.blocked(nx, nz, 0.08) : false;
      if (!wall) { p.x = nx; p.z = nz; }
      if (wall || p.y <= 0.05 || p.y >= this.height - 0.05 || p.t > 3) {
        this.projectiles.splice(i, 1);
        const f = this.current(true);
        pourIndoor(f, p.x, p.z, 0.6);
        igniteIndoor(f, layout, p.x, p.z, 1);
        f.owner = p.owner;
        this.sys.audio?.play?.('smash', 0, 1);
        this.sys.audio?.play?.('whoosh', 0, 0.8);
      }
    }
    let f = this.current(false);
    // A fire outside spreads into the rooms.
    const rec = this.sys.structures?.get(inside.b.id);
    if (rec?.s?.burning && Math.random() < Math.min(0.6, (rec.intensity ?? 0) * 0.5) * dt) {
      f ??= this.current(true);
      const props = (layout.props ?? []).filter(flammable);
      const p = props[Math.floor(Math.random() * props.length)];
      if (p && !f.lit.has(p)) lightProp(f, p, 0.3);
    }
    if (!f) return;
    stepIndoor(f, layout, dt);
    if (f.total > 0.4) this.react(f, inside);
  }

  /** People run, someone calls it in, and the house catches from inside. */
  react(f, inside) {
    const crowd = inside.fray?.crowd;
    if (!f.panicked && crowd) {
      f.panicked = true;
      try { crowdShot(crowd, null, Math.random); } catch (err) { this.sys.warnOnce?.('panic', err); }
    }
    const b = inside.b, layout = inside.layout;
    const big = biggestSpot(f);
    if (!big) return;
    const [wx, wz] = localToWorld(layout, big.x, big.z);
    if (!f.reported && f.owner === 'me') {
      f.reported = true;
      const exit = inside.exit;
      this.sys.report?.('arson', exit?.[0] ?? wx, exit?.[1] ?? wz, 1);
    }
    // The building catches: ignite it once, then keep feeding heat at the room that burns.
    const time = this.sys.time;
    if (!f.linked && f.total > 0.9) {
      const y = (this.sys.world?.heightAt?.(wx, wz) ?? 0) + 1 + (layout.floor ?? 0) * 3;
      f.linked = !!this.sys.burnBuilding?.(b.id, { strength: 0.6, at: [wx, y, wz], owner: f.owner ?? null });
    } else if (f.linked && time - this.linkAt > 1) {
      this.linkAt = time;
      this.sys.heatFromInside?.(b.id, wx, wz, (layout.floor ?? 0), Math.min(2, f.total) * 0.06);
    }
  }

  /** Into or out of an interior: move the kit's held items with the player and hide the indoor drawing. */
  enter(inside) {
    this.inside = inside;
    this.projectiles.length = 0;
    const kit = this.sys.kit;
    const scene = inside ? this.roam.interiorScene : this.roam.scene;
    if (kit?.group && scene && kit.group.parent !== scene) scene.add(kit.group);
    if (this.fx) this.fx.group.visible = !!inside;
  }

  /** Draw the current interior's fire (called every frame while inside). */
  frame(dt) {
    const r = this.roam, inside = this.inside;
    if (!inside) return;
    const f = this.current(false);
    if (!f && !this.sys.kit?.item) return;
    if (!this.fx) {
      try { this.fx = new FireFx(r.interiorScene, 'low'); } catch (err) { this.sys.warnOnce?.('indoor fx', err); return; }
    }
    const fx = this.fx, burn = this.burn, t = r.time;
    fx.group.visible = true;
    fx.frame(t, { camera: r.camera, height: r.renderer?.domElement?.height ?? 800 });
    fx.glows.begin();
    fx.decals.begin();
    const fires = this._fires;
    fires.length = 0;
    if (f) {
      for (const s of f.spots) {
        if (s.flame <= 0.02) continue;
        const k = s.flame;
        // Flames over the whole piece, licking higher as it takes; a soft glow round them. Kept under the ceiling
        // (a sprite through it shows a hard edge): the rise and the size shrink with the headroom.
        const room = Math.max(0.4, this.height - s.y - 0.15);
        const big = Math.min(0.35 + 0.55 * k * Math.min(1.2, s.r), room * 0.42);
        const rise = Math.min(0.7 + 0.6 * k, (room - big * 0.6) / 0.75);
        for (let n = this.sys.count(k * (14 + s.r * 22) * dt); n > 0; n--) {
          burn.spawnFlame(s.x + (Math.random() * 2 - 1) * s.hw, s.y - 0.1 + Math.random() * 0.2, s.z + (Math.random() * 2 - 1) * s.hd,
            Math.min(big * 0.6, 0.2 + 0.25 * k * Math.min(1.2, s.r)), big, t, 0.75, 0, Math.max(0.2, rise), 0, s.gas ? -0.5 : 1);
        }
        fx.glows.add(s.x, s.y + 0.4 + 0.3 * k, s.z, 0.8 + 1.2 * k * s.r, 1, 0.5, 0.16, 0.35 * k, 0, 0, 0, (s.x * 0.37) % 1);
        for (let n = this.sys.count(k * 1.1 * dt); n > 0; n--) {
          burn.spawnSmoke(s.x, s.y + 0.6, s.z, 0.25, 1.3, t, 3.2, (Math.random() - .5) * 0.6, 0.7, (Math.random() - .5) * 0.6, 0.9);
        }
        if (Math.random() < k * 2 * dt) burn.spawnEmber(s.x, s.y + 0.4, s.z, t, 1.5, 1, 1.5);
        fx.glows.add(s.x, 0.04, s.z, 1.4 + 2.2 * k * s.r, 1, 0.42, 0.12, Math.min(1, 0.25 + 0.5 * k), 1, 0, 0, s.x % 1);
        // A room is small: the firelight is a fraction of an outdoor fire's.
        if (fires.length < 4) {
          const slot = this._slots[fires.length] ??= { x: 0, y: 0, z: 0, power: 0, light: 0.22 };
          slot.x = s.x; slot.y = s.y + 0.6; slot.z = s.z; slot.power = 6 + k * s.r * 14;
          fires.push(slot);
        }
      }
      // The smoke layer: overlapping soft tiles under the ceiling, lower and darker as it banks down; thinner
      // when the camera is above the cut-away ceiling so the overhead view stays playable.
      if (f.smoke > 0.02) {
        const H = this.height, base = smokeBase(f, H);
        const [W, D] = inside.layout.size ?? [10, 10];
        const ey = r.camera.position.y, over = ey > H - 0.35 ? 0.35 : 1;
        for (let L = 0; L < 2; L++) {
          const y = L === 0 ? base : (base + H) / 2;
          // A flat layer seen edge-on is a hard line across the screen: fade it as it nears eye height.
          const edge = Math.min(1, Math.max(0, (Math.abs(ey - y) - 0.06) / 0.4));
          const a = Math.min(0.85, (0.25 + f.smoke * 0.8) * over) * (L === 0 ? 1 : 0.7) * edge * edge * (3 - 2 * edge);
          if (a < 0.01) continue;
          for (let x = -W / 2 + SMOKE_TILE / 2; x < W / 2; x += SMOKE_TILE) {
            for (let z = -D / 2 + SMOKE_TILE / 2; z < D / 2; z += SMOKE_TILE) {
              fx.decals.add(x, y, z, SMOKE_TILE * 0.95, 0.07, 0.064, 0.058, a, 1, 0, 0, ((x * 0.37 + z * 0.61 + L * 0.5) % 1 + 1) % 1);
            }
          }
        }
      }
    }
    // Head in the smoke: a dark haze drifts round the camera, thicker the deeper it is.
    if (f && f.smoke > 0.02) {
      const H = this.height, deep = (r.camera.position.y - smokeBase(f, H)) / 0.6;
      if (deep > 0) {
        const c = r.camera.position;
        for (let n = this.sys.count(Math.min(1, deep) * 6 * dt); n > 0; n--) {
          const ang = Math.random() * Math.PI * 2, d = 0.8 + Math.random() * 1.6;
          burn.spawnSmoke(c.x + Math.cos(ang) * d, c.y + (Math.random() - .5) * 0.5, c.z + Math.sin(ang) * d, 0.9, 1.8, t, 4,
            (Math.random() - .5) * 0.2, 0.05, (Math.random() - .5) * 0.2, 0.9);
        }
      }
    }
    // The player alight.
    const a = r.avatar;
    if (this.sys.playerFire > 0 && a) {
      for (let n = this.sys.count(22 * dt); n > 0; n--) {
        burn.spawnFlame(a.x + (Math.random() - .5) * 0.4, (a.y ?? 0) + 0.4 + Math.random() * 1.2, a.z + (Math.random() - .5) * 0.4, 0.25, 0.45, t, 0.55);
      }
    }
    this.sys.kit?.render(fx, t, burn);
    fx.glows.end();
    fx.decals.end();
    fx.setFires(fires, t);
    fx.flush(t);
    burn.balance(dt);
    const P = burn.particles();
    if (P) for (let i = 0; i < 4; i++) { const at = fires[i]; if (at) P.fire(i, at.x, at.y, at.z, at.power); else P.fire(i, 0, 0, 0, 0); }
  }

  dispose() {
    this.fx?.dispose();
    this.fx = null;
  }
}
