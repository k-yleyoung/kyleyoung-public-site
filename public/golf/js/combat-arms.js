// The player's arms beyond pulling a trigger, for roam.js: the weapon wheel (hold Q or the
// left bumper, or the touch Gear button; slows time offline), digit and quick-swap selection,
// the fists' combination and the swings of a bat, knife or wrecking bar, throwing frag and
// tear-gas grenades, body armour, riflescopes with sway and held breath, and bullets marking
// buildings and street furniture (combat-impacts.js). Other systems add wheel items through
// addWheelSource (the fire agent's Molotovs, gas can and lighter are adapted here).
import { WEAPONS, CATEGORIES, armorAbsorb, blastDamage, fire, damageAt } from './combat.js';
import * as cmb from './roam-combat.js';
import { WheelState, WHEEL } from './combat-wheel.js';
import { nextBlow, swingFor, swingPose, carryPose } from './combat-melee.js';
import { launch, stepGrenade, blastHits, blastClear, newCloud, stepCloud, cloudShape, gasAt } from './combat-grenades.js';
import { CombatImpacts, bulletEnergy } from './combat-impacts.js';
import { ArmsView } from './combat-arms-view.js';
import { MOUSE_SENS } from './roam-core.js';
import { Shockwave } from './combat-shockwave.js';
import { buildingWalls, wallCross, damageShare, throughFixture, rayVolume } from './combat-penetration.js';
import { gunDrives } from './combat-gun-motion.js';
import { SPORTING_GOODS, sportingCounter } from './combat-shop.js';
import { sportingGoodsView } from './combat-store-view.js';
import { buildCheckoutView } from './economy-view.js';
import { ECONOMY } from './roam-economy.js';

const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));
const BREATH = 4; // seconds a breath can be held behind a scope
const PAD_HOLD = 0.26; // seconds the left bumper is held to open the wheel on foot
const GAS_DAMAGE = 3.5; // health per second in a dense cloud

/** The fire agent's kit as wheel sources: Molotovs with the thrown weapons, the gas can and lighter as specials. */
export function fireKitSources(kitOf) {
  const kit = () => kitOf() ?? null;
  return [
    { category: 'thrown', list: () => (kit()?.stock?.molotov > 0 ? [{ id: 'molotov', label: 'Molotov', count: kit().stock.molotov }] : []),
      select: (id) => kit()?.select(id), active: () => kit()?.item ?? null },
    { category: 'special', list: () => kit() ? [
      ...(kit().stock?.gas > 0.05 ? [{ id: 'gas', label: 'Gas can', count: Math.round(kit().stock.gas) }] : []),
      { id: 'lighter', label: 'Lighter', count: null }] : [],
    select: (id) => kit()?.select(id), active: () => kit()?.item ?? null },
  ];
}

export class CombatArms {
  constructor(roam) {
    this.roam = roam;
    this.wheel = new WheelState();
    this.sources = [];
    this.openedBy = null;
    this.qHold = 0;
    this.qDown = false;
    this.lbHold = 0;
    this.prev = 'fist';
    this.combo = { index: -1, at: -Infinity };
    this.lastBlow = null; // the fists' last blow: {name, left, power}
    this.swing = null; // {weapon, at, length, strike, struck}
    this.grenades = [];
    this.clouds = [];
    this.ids = 1;
    this.gasHurt = 0;
    this.gasLevel = 0;
    this.gasTick = 0;
    this.scope = { on: 0, yaw: 0, pitch: 0, breath: BREATH, holding: false, t: 0 };
    this.impacts = new CombatImpacts({ world: roam.world, fire: () => roam.blaze ?? null, rng: roam.rng ?? Math.random });
    this.shock = new Shockwave(roam);
    this.volumes = [];
    this.gun = { action: 0, charge: 0, mag: 0, open: 0 };
    this.view = new ArmsView(roam.hud, { onHover: (i) => { this.wheel.hover = i; this.drawWheel(); }, onPick: (i) => { this.wheel.hover = i; this.closeWheel(true); } });
    for (const s of fireKitSources(() => roam.blaze?.kit)) this.addWheelSource(s);
    this.poseNext = null;
    this.poseFn = (p) => { this.pose(p); this.poseNext?.(p); };
    roam.on?.('tick', (dt) => this.step(dt));
    roam.on?.('respawn', ({ reason } = {}) => { if (reason === 'down') roam.loadout.armor = 0; this.swing = null; });
    roam.on?.('enter', ({ building } = {}) => this.openSporting(building));
    roam.on?.('hit', (e) => this.confirmHit(e));
  }

  /** My shot or blow landed on a person (roam.js applyMyHit): the shooter's own confirmation sound. */
  confirmHit(e) {
    if (!e || (e.kind !== 'ped' && e.kind !== 'player') || e.weapon === 'vehicle') return;
    this.roam.combatFx?.audio?.confirm?.({ head: e.part === 'head', kill: !!e.intense });
  }

  /**
   * The supercenter's sporting goods counter: placed against a side wall of the sales floor as
   * the store is entered, solid (a layout prop), and served by roam.js's armory checkout with
   * the department's own stock (combat-shop.js SPORTING_GOODS).
   */
  openSporting(building) {
    const inside = this.roam.inside;
    if (!inside || inside.b?.id !== building || inside.b.venue !== 'supercenter' || inside.checkout || !inside.env) return;
    const placed = sportingCounter(inside.layout, inside.env);
    if (!placed) return;
    inside.layout.props.push(placed.prop);
    const spot = { counter: placed.prop, x: placed.x, z: placed.z };
    inside.checkout = { ...spot, store: SPORTING_GOODS, id: building, kind: 'armory', reach: ECONOMY.reach };
    try {
      inside.group?.add(sportingGoodsView(placed.prop), buildCheckoutView(SPORTING_GOODS, spot));
    } catch (err) {
      console.warn('Sporting goods counter view failed:', err);
    }
  }

  /** Another system's items on the wheel: {category, list(): [{id, label, count?}], select(id), active?()}. */
  addWheelSource(source) {
    if (source && CATEGORIES.includes(source.category) && typeof source.list === 'function' && typeof source.select === 'function') this.sources.push(source);
    return () => { this.sources = this.sources.filter((s) => s !== source); };
  }

  // ---------- selection: the wheel, digits, quick swap ----------

  canChoose() {
    const r = this.roam, p = r.player;
    return (p.mode === 'foot' || p.mode === 'interior' || p.mode === 'vehicle') && !r.paused && !r.hud?.overlayOpen && !r.homeAccountOpen;
  }

  openWheel(by) {
    if (this.wheel.open || !this.canChoose()) return false;
    this.openedBy = by;
    this.wheel.show(this.roam.loadout, this.sources);
    this.drawWheel();
    return true;
  }

  closeWheel(choose) {
    if (!this.wheel.open) return null;
    const c = this.wheel.close();
    this.openedBy = null;
    this.view.showWheel(this.wheel, false);
    if (choose && c) this.choose(c);
    return c;
  }

  /** The touch Gear button and the HUD's equipment button. */
  toggleWheel() {
    if (this.wheel.open) { this.closeWheel(true); return true; }
    return this.openWheel('toggle');
  }

  drawWheel() { this.view.showWheel(this.wheel, this.wheel.open, this.openedBy); }

  /** Draw a wheel item: a weapon, or another system's item (the gun goes away). */
  choose(item) {
    const r = this.roam, l = r.loadout;
    if (item.source) {
      if (l.weapon !== 'fist') this.prev = l.weapon;
      cmb.selectWeapon(l, 'fist');
      item.source.select(item.id);
      r.hud?.showNotice?.(item.label, 1.4);
      return;
    }
    this.putAwayKit();
    if (item.id !== l.weapon) this.prev = l.weapon;
    if (cmb.selectWeapon(l, item.id)) r.hud?.showNotice?.(WEAPONS[item.id].label, 1.2);
  }

  putAwayKit() {
    const kit = this.roam.blaze?.kit;
    if (kit?.item) kit.select(null);
  }

  /** Digits 1-8: a category, stepping through it on repeated presses; an empty one may hold a kit item. */
  slot(n) {
    const r = this.roam, l = r.loadout;
    const before = l.weapon;
    const got = cmb.selectSlot(l, n);
    if (got) {
      this.putAwayKit();
      if (got !== before) this.prev = before;
      r.hud?.showNotice?.(WEAPONS[got].label, 1.2);
      return got;
    }
    const cat = CATEGORIES[n - 1];
    for (const s of this.sources) {
      if (s.category !== cat) continue;
      const it = s.list()[0];
      if (it) { this.choose({ ...it, source: s }); return it.id; }
    }
    return null;
  }

  /**
   * Every frame from gatherIntent with the real dt: open, steer and close the wheel, the quick
   * swap, and a slower look behind a scope. While the wheel is open the look moves its pointer
   * and the triggers and weapon keys are held back; walking still works.
   */
  wheelFrame(intent, { keys, pressed, touch, pad, padPressed, dt = 0 } = {}) {
    const r = this.roam, p = r.player;
    const can = this.canChoose();
    const q = !!keys?.has?.('KeyQ');
    if (q && !this.qDown) this.qHold = 0;
    if (q) this.qHold += dt;
    if (q && this.qHold >= WHEEL.hold && !this.wheel.open && can) this.openWheel('key');
    if (!q && this.qDown) {
      if (this.openedBy === 'key') this.closeWheel(true);
      else if (this.qHold < WHEEL.hold && can && !this.wheel.open) this.quickSwap();
    }
    this.qDown = q;
    // The left bumper on foot (in a seat it aims drive-bys); a quick press still cycles weapons.
    if (pad?.lb && p.mode !== 'vehicle') {
      if (this.lbHold === 0) this.lbFrom = r.loadout.weapon;
      this.lbHold += dt;
      if (this.lbHold >= PAD_HOLD && !this.wheel.open && can && this.openWheel('pad') && this.lbFrom) cmb.selectWeapon(r.loadout, this.lbFrom);
    } else {
      if (this.openedBy === 'pad') this.closeWheel(true);
      this.lbHold = 0;
    }
    if (touch?.pressed?.has?.('weapon')) this.toggleWheel();
    if (this.wheel.open && (!can || intent.pause)) this.closeWheel(false);
    if (this.wheel.open) {
      if (this.openedBy === 'pad' && pad && Math.hypot(pad.rx ?? 0, pad.ry ?? 0) > 0.55) this.wheel.point((pad.rx ?? 0) * WHEEL.reach, (pad.ry ?? 0) * WHEEL.reach, true);
      else if (intent.lookX || intent.lookY) this.wheel.point(intent.lookX / MOUSE_SENS, intent.lookY / MOUSE_SENS);
      if (intent.weaponNext) this.wheel.cycle(intent.weaponNext);
      if (padPressed?.has?.('rb')) this.wheel.cycle(1);
      const click = intent.firePressed && this.openedBy !== 'pad';
      this.drawWheel();
      for (const k of ['aim', 'fire', 'firePressed', 'reload', 'driveAim', 'driveFire', 'driveFirePressed', 'jump']) intent[k] = false;
      intent.lookX = intent.lookY = 0;
      intent.weaponNext = intent.weaponSlot = 0;
      if (click) this.closeWheel(true);
      return true;
    }
    // Behind a scope the view turns slower, by the magnification.
    if (this.scope.on > 1) { intent.lookX /= this.scope.on; intent.lookY /= this.scope.on; }
    return false;
  }

  quickSwap() {
    const l = this.roam.loadout;
    const want = this.prev !== l.weapon && cmb.usable(l, this.prev) ? this.prev : 'fist';
    if (want === l.weapon) return;
    this.putAwayKit();
    this.prev = l.weapon;
    if (cmb.selectWeapon(l, want)) this.roam.hud?.showNotice?.(WEAPONS[want].label, 1.2);
  }

  /** Simulation speed while the wheel is open: slowed offline, real time in a shared room. */
  timeScale(dt) {
    return this.wheel.timeScale(dt, !this.roam.net?.online);
  }

  // ---------- attacks ----------

  /** A fist's strength in the combination (advances it); 1 for anything else. */
  blow(weapon) {
    if (weapon !== 'fist') return 1;
    this.lastBlow = nextBlow(this.combo, this.roam.time);
    return this.lastBlow.power;
  }

  /**
   * The trigger fired a melee weapon (not fists) or a grenade: start the swing or throw; the blow
   * lands, or the grenade leaves the hand, partway through (step). Null for anything else.
   */
  attack(opts = {}) {
    const r = this.roam, p = r.player, l = r.loadout;
    const w = WEAPONS[l.weapon];
    if (!w || l.weapon === 'fist' || (!w.melee && !w.thrown)) return null;
    if (p.mode === 'vehicle') return { hits: [], origin: null, dir: null };
    const a = r.avatar;
    const yaw = !opts.dir && w.melee && r.meleeHeading ? r.meleeHeading(r.cam.yaw, w.range + 0.85) : r.cam.yaw;
    const heading = opts.dir ? Math.atan2(opts.dir[0], -opts.dir[2]) : r.aiming || p.mode === 'foot' ? yaw : a.heading;
    if (p.mode === 'interior') {
      if (w.thrown) {
        r.hud?.showNotice?.('No room to throw in here', 1.6);
        l.clip[l.weapon] = Math.min(w.clip, (l.clip[l.weapon] ?? 0) + 1);
        return { hits: [], origin: null, dir: null };
      }
      return null; // indoors a swing is a punch (interior-fray.js reads the punch)
    }
    a.heading = p.heading = heading;
    const s = swingFor(l.weapon);
    this.swing = { weapon: l.weapon, at: r.time, length: s.length, strike: s.strike, struck: false, dir: opts.dir ?? null,
      pitch: r.aiming ? r.cam.pitch : -0.28 };
    if (w.thrown) r.combatFx?.audio?.effect('spoon', 0, 0.5);
    return { hits: [], origin: [a.x, a.y + 1.2, a.z], dir: [Math.sin(heading), 0, -Math.cos(heading)] };
  }

  /** The moment a swing lands or a grenade is let go. */
  strike(s) {
    const r = this.roam, p = r.player, a = r.avatar;
    if (p.mode !== 'foot') return;
    const w = WEAPONS[s.weapon];
    const heading = a.heading;
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    if (w.thrown) {
      const from = [a.x + fx * 0.25 + Math.cos(heading) * 0.2, a.y + 1.75, a.z + fz * 0.25 + Math.sin(heading) * 0.2];
      const dir = s.dir ?? cmb.aimDir(r.cam.yaw, s.pitch);
      const g = launch(s.weapon, from, dir, { owner: 'me', id: this.ids++, carry: [a.vx ?? 0, 0, a.vz ?? 0] });
      this.grenades.push(g);
      if (this.grenades.length > 8) this.grenades.shift();
      r.addThreat?.(a.x, a.z, 14, 2, 'drawn');
      return;
    }
    const origin = [a.x, a.y + 1.25, a.z];
    const dir = [fx, 0, fz];
    const shooter = { x: p.x, z: p.z, protected: p.protected || p.mode === 'golf', interior: null };
    const raw = fire(s.weapon, origin, dir, r.world, r.shotTargetsFor(origin, w.range + 1), r.rng, { shooter });
    const hits = cmb.groupHits(raw);
    r.emit('fire', { weapon: s.weapon, origin, dir, hits, t: r.time });
    r.combatFx?.blow(s.weapon, hits[0]?.point ?? origin, hits.length > 0, r.time);
    for (const h of hits) r.applyMyHit(h, origin, s.weapon);
    // A swing at a wall, a sign or a car that missed every body.
    if (!hits.length) this.meleeWorld(s.weapon, origin, dir);
  }

  /** A melee swing that met no body: a fixture or wall within reach takes the blow. */
  meleeWorld(weapon, origin, dir) {
    const w = WEAPONS[weapon];
    const reach = w.range + 0.3;
    const fx = this.impacts.fixtureAlong(origin, dir, reach);
    if (fx) {
      const energy = weapon === 'bat' ? 420 : weapon === 'crowbar' ? 380 : 60;
      this.impacts.api.damageFixture?.(fx.fixture.id, fx.point, energy, 'melee', { dir: [dir[0], dir[2]] });
      this.roam.combatFx?.audio?.effect(fx.fixture.material === 'metal' ? 'clang' : 'thud', 0, 0.55);
    }
  }

  /** After each firearm shot: buildings and street furniture take the bullet (combat-impacts.js). */
  bullet(weapon, origin, dir, raw) {
    const out = this.impacts.bullet(weapon, origin, dir, raw);
    const f = out.fixture;
    if (f) this.roam.combatFx?.impact(f.fixture.material === 'metal' ? 'metal' : 'bark', f.point, [-dir[0], 0, -dir[2]], dir, this.roam.time, 0.8, 0);
    return out;
  }

  // ---------- what a round goes through ----------

  /**
   * After combat.js fire(), before anything is applied: what each round meets that fire() does
   * not see, in order along its path. Train cars stop it (a crew member in a cab takes it, cab
   * glass lets it on; see local/gameplay-dec12/train/NOTES.md), street furniture stops it or
   * lets it through by calibre, and a round that ends in a thin wall carries on through the
   * building to whatever is behind it (combat-penetration.js). Returns the pellets as they end.
   */
  penetrate(weapon, origin, raw, targets, shooter) {
    const w = WEAPONS[weapon];
    if (!w || w.melee || w.thrown || !Array.isArray(raw) || !raw.length || !Array.isArray(origin)) return raw;
    const vols = this.trainVolumes(origin, w.range);
    const out = [];
    for (const h of raw) {
      if (!Array.isArray(h?.point)) { out.push(h); continue; }
      const dx = h.point[0] - origin[0], dy = h.point[1] - origin[1], dz = h.point[2] - origin[2];
      const len = Math.hypot(dx, dy, dz);
      if (!(len > 1e-6)) { out.push(h); continue; }
      const d = [dx / len, dy / len, dz / len];
      let scale = 1;
      // Trains first: a car is solid steel.
      if (vols.length) {
        const met = this.trainAlong(weapon, origin, d, h.distance, vols, out);
        if (met === 'stop') continue;
        scale *= met;
      }
      // Street furniture between the muzzle and where the round ended.
      const fx = this.impacts.fixtureAlong(origin, d, h.distance - 0.05);
      if (fx) {
        const share = throughFixture(w.cal, fx.fixture.type);
        if (!(share > 0)) {
          out.push({ id: null, kind: 'world', surface: 'fixture', material: fx.fixture.material === 'metal' ? 'metal' : 'bark', point: fx.point, distance: fx.t, damage: 0 });
          continue;
        }
        scale *= share;
      }
      const hit = scale < 1 && h.damage > 0 ? { ...h, damage: h.damage * scale } : h;
      out.push(hit);
      if (hit.kind === 'world' && hit.surface === 'building') {
        const beyond = this.throughWall(weapon, origin, d, hit, targets, shooter, scale);
        if (beyond) out.push(beyond);
      }
    }
    return out;
  }

  /**
   * Train volumes near the shot: the trains side's hit volumes (cars, cabs, crew), or, until it
   * offers them, its car-physics boxes (cars only).
   */
  trainVolumes(origin, range) {
    const tr = this.roam.trains, out = this.volumes;
    out.length = 0;
    if (!tr) return out;
    if (typeof tr.hitVolumes === 'function') return tr.hitVolumes(origin[0], origin[2], Math.min(range, 400), out) ?? out;
    if (typeof tr.appendOthers !== 'function') return out;
    const boxes = tr.appendOthers({ x: origin[0], z: origin[2] }, []);
    for (const b of boxes) {
      if (!finite(b?.x, b?.z, b?.length, b?.width)) continue;
      const height = b.height ?? 4.5, base = Number.isFinite(b.y) ? b.y : this.roam.world.heightAt(b.x, b.z);
      out.push({ id: b.id, x: b.x, y: base + 0.35 + (height - 0.35) / 2, z: b.z, heading: b.heading ?? 0, length: b.length, width: b.width,
        height: height - 0.35, part: 'car', material: 'steel' });
    }
    return out;
  }

  /**
   * One round against the train volumes before `max` m: crew take it, cab glass breaks and lets
   * it on, a car stops it. Pushes the effect hits into `out`; returns 'stop' or the share of the
   * round's damage that carries on.
   */
  trainAlong(weapon, origin, d, max, vols, out) {
    const w = WEAPONS[weapon], tr = this.roam.trains;
    const crossed = [];
    for (const v of vols) {
      const c = rayVolume(origin, d, v, max);
      if (c) crossed.push({ v, t: c.t, normal: c.normal });
    }
    if (!crossed.length) return 1;
    crossed.sort((a, b) => a.t - b.t);
    let scale = 1;
    for (const c of crossed) {
      const point = [origin[0] + d[0] * c.t, origin[1] + d[1] * c.t, origin[2] + d[2] * c.t];
      const damage = damageAt(w, c.t) * scale;
      const report = { id: c.v.id, part: c.v.part, seat: c.v.seat, point, dir: d, weapon, damage, energy: bulletEnergy(weapon, c.t) * scale, from: origin, shooter: 'me' };
      if (c.v.part === 'crew') {
        tr?.hit?.(report);
        out.push({ id: null, kind: 'world', surface: 'fixture', material: 'flesh', point, distance: c.t, damage: 0, train: c.v.id });
        return 'stop';
      }
      if (c.v.part === 'cab') {
        tr?.hit?.(report);
        out.push({ id: null, kind: 'world', surface: 'fixture', material: 'glass', point, distance: c.t, damage: 0, normal: c.normal, train: c.v.id });
        scale *= 0.85;
        continue;
      }
      tr?.hit?.(report);
      out.push({ id: null, kind: 'world', surface: 'fixture', material: 'metal', point, distance: c.t, damage: 0, normal: c.normal, train: c.v.id });
      this.roam.combatFx?.hole?.(point[0], point[1], point[2], c.normal[0], c.normal[1], c.normal[2], 0.07, [0.7, 0.7, 0.72]);
      return 'stop';
    }
    return scale;
  }

  /**
   * A round that ended in a building wall. The wall takes it at its real energy (the destruction
   * model's impactAt: a hole, a shattered pane) and says whether it carried on and with how much;
   * if so, across the rooms to the far wall, which takes it the same way, and out to whatever is
   * behind at the damage left. Without a destruction session the same rule runs here
   * (combat-penetration.js wallCross). Marks `hit.walled` (combat-impacts.js bullet skips it).
   * Returns the hit beyond, or null.
   */
  throughWall(weapon, origin, d, hit, targets, shooter, scale = 1) {
    const r = this.roam, world = r.world, w = WEAPONS[weapon];
    const [px, py, pz] = hit.point;
    const b = world.buildingAt?.(px + d[0] * 0.3, pz + d[2] * 0.3) ?? world.buildingAt?.(px, pz);
    const e0 = bulletEnergy(weapon, hit.distance) * scale;
    const walls = b ? buildingWalls(b) : 'masonry';
    const live = typeof this.impacts.api?.impactAt === 'function';
    hit.walled = live;
    const first = live ? this.impacts.wallRound(hit.point, d, e0) : null;
    let e1;
    if (first) e1 = first.penetrated ? first.residual : 0;
    else {
      // As destruct-state.js bulletHit decides: a storefront is glass, a garage door its own
      // class, any other section (a plain wall, a door) the building's wall class.
      const id0 = b ? b.id ?? world.course?.buildings?.indexOf(b) : null;
      const part = b ? this.impacts.sectionAt(id0, px, pz)?.kind : null;
      e1 = wallCross(e0, !b ? 'masonry' : part === 'storefront' || part === 'garage-door' ? part : walls);
    }
    if (!b || !(e1 > 0)) return null;
    // Across the inside to the far wall.
    let depth = 0;
    for (let s = 0.25; s <= 60; s += 0.25) {
      const x = px + d[0] * s, y = py + d[1] * s, z = pz + d[2] * s;
      const there = world.buildingAt(x, z);
      if (there !== b || y >= (world.roofHeightAt?.(x, z) ?? Infinity) || y < world.heightAt(x, z)) { depth = s; break; }
    }
    if (!(depth > 0)) return null;
    const far = [px + d[0] * (depth - 0.2), py + d[1] * (depth - 0.2), pz + d[2] * (depth - 0.2)];
    const second = live ? this.impacts.wallRound(far, d, e1) : null;
    const e2 = second ? (second.penetrated ? second.residual : 0) : wallCross(e1, walls);
    if (!(e2 > 0)) return null;
    const travelled = hit.distance + depth + 0.1;
    if (!(travelled < w.range)) return null;
    const exit = [origin[0] + d[0] * travelled, origin[1] + d[1] * travelled, origin[2] + d[2] * travelled];
    const D0 = damageAt(w, travelled);
    const share = damageShare(e2 / Math.max(1, bulletEnergy(weapon, travelled)));
    if (!(D0 > 0) || !(share > 0.05)) return null;
    // Out the far side: a spray of splinters or plaster along the bullet's path.
    r.combatFx?.impact?.(walls === 'metal' ? 'metal' : walls === 'frame' ? 'siding' : 'plaster', exit, d, d, r.time, 0.6, 0);
    const rest = { ...w, pellets: 1, spread: 0, range: w.range - travelled, near: 0, damage: D0 * share,
      minFactor: Math.min(1, (w.damage * (w.minFactor ?? 0.3)) / D0) };
    const [next] = fire(rest, exit, d, world, targets, r.rng ?? Math.random, { shooter });
    if (!next) return null;
    const id = b.id ?? world.course?.buildings?.indexOf(b);
    return { ...next, distance: next.distance + travelled, through: id ?? true, walled: true };
  }

  // ---------- grenades ----------

  /** A grenade goes off here (local ones do the damage; remote ones are drawn and break walls). */
  detonate(g, local = true) {
    const r = this.roam, p = r.player;
    const point = [g.x, g.y, g.z];
    const w = WEAPONS[g.kind];
    if (g.kind === 'gas') {
      this.clouds.push(newCloud(point, 'gas', g.id));
      if (this.clouds.length > 6) this.clouds.shift();
      r.combatFx?.audio?.effect('hiss', this.listenerDistance(point), 0.5);
      if (local) r.emit('fire', { weapon: 'gas', origin: point, dir: [0, 1, 0], hits: [], t: r.time });
      r.addThreat?.(point[0], point[2], w.radius + 6, 4, 'explosion');
      return;
    }
    r.combatFx?.explosion(point, r.time, { column: !this.shock.plume });
    if (local) {
      // Fragments and blast damage first, while everyone is still standing (people already
      // knocked down are not targets), then the wave throws the living and the dead alike.
      this.impacts.blast(g.kind, point, 'me');
      const targets = r.shotTargetsFor(point, w.radius + 2);
      const hits = blastHits(g.kind, point, r.world, targets).sort((a, b) => a.distance - b.distance);
      const rows = hits.slice(0, 8).map((h) => ({ ...h, pellets: 1 }));
      r.emit('fire', { weapon: g.kind, origin: point, dir: [0, 1, 0], hits: rows, t: r.time });
      for (const h of hits) r.applyMyHit(h, point, g.kind);
      // The thrower is not one of the targets: their own blast hurts them too.
      this.selfBlast(g.kind, point);
      r.reportHeat?.('shot', [point[0], point[2]]);
    } else {
      this.impacts.api.explodeAt?.(point, 1e6, { radius: w.radius, source: 'grenade' });
    }
    this.shock.blast(g.kind, point, { local }); // people, cars, windows, the flash and the smoke column (combat-shockwave.js)
    r.addThreat?.(point[0], point[2], 45, 8, 'explosion');
  }

  selfBlast(kind, point) {
    const r = this.roam, p = r.player, a = r.avatar;
    if (p.mode !== 'foot' && p.mode !== 'swim') return;
    const w = WEAPONS[kind];
    const mid = [a.x, a.y + 1, a.z];
    const d = Math.max(0, Math.hypot(mid[0] - point[0], mid[1] - point[1], mid[2] - point[2]) - 0.5);
    if (d >= w.radius || !blastClear(r.world, [point[0], point[1] + 0.15, point[2]], mid)) return;
    const raw = blastDamage(w, d);
    if (!(raw > 0)) return;
    r.damage(raw, 'explosion', point, { part: 'torso', weapon: kind });
  }

  /** Another player's grenade, from their 'fire' event: its blast or cloud here. */
  receiveThrown(shot) {
    const o = shot?.origin;
    if (!Array.isArray(o) || !finite(...o)) return false;
    this.detonate({ kind: shot.weapon, x: o[0], y: o[1], z: o[2], id: this.ids++ }, false);
    return true;
  }

  listenerDistance(point) {
    const c = this.roam.camera?.position;
    return c ? Math.hypot(point[0] - c.x, point[1] - c.y, point[2] - c.z) : 0;
  }

  // ---------- armour ----------

  /** Damage that reaches the body after the vest (mutates the loadout's armour); roam.damage calls it for shots and blasts. */
  absorb(amount, part = 'torso', weapon = null) {
    const l = this.roam.loadout;
    if (!(l.armor > 0)) return amount;
    const r = armorAbsorb(l.armor, amount, { part, weapon });
    l.armor = r.armor;
    return r.damage;
  }

  // ---------- per simulation step ----------

  step(dt) {
    const r = this.roam;
    if (r.paused || !(dt > 0)) return;
    const s = this.swing;
    if (s) {
      const t = (r.time - s.at) / s.length;
      if (!s.struck && t >= s.strike) { s.struck = true; this.strike(s); }
      if (t >= 1 || r.loadout.weapon !== s.weapon) this.swing = null;
    }
    // The last grenade gone: back to the weapon before it.
    const l = r.loadout;
    if (WEAPONS[l.weapon]?.thrown && !this.swing && !cmb.usable(l, l.weapon)) cmb.selectWeapon(l, this.prev !== l.weapon && cmb.usable(l, this.prev) ? this.prev : 'fist');
    for (const g of this.grenades) {
      const ev = stepGrenade(g, r.world, dt, r.rng ?? Math.random);
      if (ev === 'bounce' && Math.hypot(g.vx, g.vy, g.vz) > 2) r.combatFx?.audio?.effect('clink', this.listenerDistance([g.x, g.y, g.z]), 0.35);
      if (ev === 'fuse') this.detonate(g, g.owner === 'me');
    }
    if (this.grenades.length) this.grenades = this.grenades.filter((g) => !g.done || (g.kind === 'gas' && g.age < g.fuse + 20));
    // Gas: clouds drift; people nearby run from them; the player coughs and loses a little health.
    this.gasTick -= dt;
    for (const c of this.clouds) stepCloud(c, dt, [0.4, 0.15]);
    if (this.clouds.length) this.clouds = this.clouds.filter((c) => c.age < c.lasts + 4);
    const p = r.player, a = r.avatar;
    const exposed = this.clouds.length && (p.mode === 'foot' || p.mode === 'vehicle' || p.mode === 'swim')
      ? gasAt(this.clouds, p.x, (a?.y ?? 0) + 1.6, p.z) * (p.mode === 'vehicle' ? 0.45 : 1) : 0;
    this.gasLevel += (exposed - this.gasLevel) * (1 - Math.exp(-dt * (exposed > this.gasLevel ? 3 : 0.6)));
    if (exposed > 0.25 && p.mode !== 'golf' && p.mode !== 'down') {
      this.gasHurt += GAS_DAMAGE * exposed * dt;
      if (this.gasHurt >= 1) { const n = Math.floor(this.gasHurt); this.gasHurt -= n; r.damage(n, 'gas', null); }
    }
    if (this.gasTick <= 0) {
      this.gasTick = 0.5;
      for (const c of this.clouds) {
        const { size, density } = cloudShape(c);
        if (density > 0.2) r.addThreat?.(c.x, c.z, size + 5, 0.8, 'explosion');
      }
    }
    this.shock.step(dt);
    this.stepScope(dt);
  }

  // ---------- scopes ----------

  /** The scope's magnification now, or 0. */
  scoped() {
    const r = this.roam, l = r.loadout, p = r.player;
    const w = WEAPONS[l.weapon];
    return r.aiming && p.mode === 'foot' && w?.scope && !l.holstered && !(l.reload > 0) ? w.scope : 0;
  }

  stepScope(dt) {
    const r = this.roam, sc = this.scope;
    const zoom = this.scoped();
    if (!zoom) {
      sc.on = 0;
      sc.holding = false;
      sc.breath = Math.min(BREATH, sc.breath + dt * 0.8);
      return;
    }
    sc.on = zoom;
    sc.t += dt;
    const keys = r.input?.keys;
    const want = !!(keys?.has?.('ShiftLeft') || keys?.has?.('ShiftRight'));
    sc.holding = want && sc.breath > 0;
    sc.breath = sc.holding ? Math.max(0, sc.breath - dt) : Math.min(BREATH, sc.breath + dt * (want ? 0 : 0.6));
    // A slow figure eight from breathing and pulse, worse after a held breath runs out and while moving.
    const a = r.avatar;
    const moving = Math.min(1, Math.hypot(a?.vx ?? 0, a?.vz ?? 0) / 2);
    const winded = sc.breath < 0.6 && !sc.holding ? 1.8 : 1;
    const amp = (zoom >= 8 ? 0.0034 : 0.0042) * (sc.holding ? 0.12 : winded) * (1 + 2.5 * moving);
    const yaw = amp * Math.sin(sc.t * 0.83) + amp * 0.25 * Math.sin(sc.t * 5.1);
    const pitch = amp * 0.7 * Math.sin(sc.t * 1.66 + 0.6);
    r.cam.yaw += yaw - sc.yaw;
    r.cam.pitch += pitch - sc.pitch;
    sc.yaw = yaw;
    sc.pitch = pitch;
  }

  /** Looking through a scope: the eye at the stock's comb, the view narrowed by the magnification. */
  scopeCamera() {
    const r = this.roam, zoom = this.scoped();
    if (!zoom) return false;
    const a = r.avatar, c = r.cam;
    c.hideAvatar = true;
    c.fresh = true;
    r.camera.position.set(a.x + Math.cos(c.yaw) * 0.06, a.y + 1.6, a.z + Math.sin(c.yaw) * 0.06);
    r.camera.rotation.set(-c.pitch, -c.yaw, 0, 'YXZ');
    const base = r.baseFov ?? 60;
    r.setRoamFov(2 * Math.atan(Math.tan((base * Math.PI) / 360) / zoom) * 180 / Math.PI);
    return true;
  }

  // ---------- the body ----------

  /**
   * The drawn gun's moving parts now (combat-gun-motion.js gunDrives: slide or bolt after a
   * shot, magazine and action through a reload), for people.js; null without a firearm.
   */
  gunState() {
    const r = this.roam, l = r.loadout, id = l.weapon;
    const w = WEAPONS[id];
    if (!w || w.melee || w.thrown || id === 'fist') return null;
    const last = r.combatFx?.lastShot;
    return gunDrives(id, { reload: cmb.reloadProgress(l), sinceShot: last?.weapon === id ? r.time - last.time : Infinity,
      empty: (l.clip?.[id] ?? 1) <= 0 && !(l.reload > 0 && l.reloadEnd < 1), bare: !!l.out?.[id] }, this.gun);
  }

  /**
   * The avatar's people.js ringPose while a melee weapon or grenade is out, run before `next`
   * (another hook, such as the phone's); otherwise `next` itself.
   */
  ringPose(next) {
    const l = this.roam.loadout;
    const w = WEAPONS[l.weapon];
    if (!w || l.weapon === 'fist' || !(w.melee || w.thrown) || l.holstered) return next;
    this.poseNext = next ?? null;
    return this.poseFn;
  }

  pose(p) {
    const r = this.roam, l = r.loadout;
    carryPose(p, l.weapon);
    const s = this.swing;
    if (s && s.weapon === l.weapon) swingPose(p, s.weapon, (r.time - s.at) / s.length);
  }

  /**
   * The ringPose of another player with a bat, knife, bar or grenade in hand (roam-net.js reads
   * `remote.carry` off the wire): carried, and swung when their 'fire' event said so. Cached on
   * the remote record.
   */
  remotePose(remote) {
    return remote.carryPose ??= (p) => {
      const item = remote.carry;
      if (!item) return;
      carryPose(p, item);
      const s = swingFor(item);
      const t = (this.roam.time - (remote.swingAt ?? -Infinity)) / s.length;
      if (t >= 0 && t < 1) swingPose(p, item, t);
    };
  }

  // ---------- per rendered frame ----------

  frame() {
    const r = this.roam;
    const fx = r.combatFx;
    const outdoors = r.player.mode !== 'interior';
    if (fx) {
      fx.grenades(outdoors ? this.grenades : null); // spent frags leave the list in step(); a gas canister lies hissing
      const dt = Math.max(0, Math.min(0.1, r.time - (this.lastFrame ?? r.time)));
      if (outdoors) for (const c of this.clouds) fx.gas(c, cloudShape(c), r.time, dt);
    }
    this.lastFrame = r.time;
    this.view.setArmor(r.loadout.armor ?? 0);
    this.view.setScope(this.scope.on);
    this.view.setGas(this.gasLevel);
    if (this.wheel.open && !this.canChoose()) this.closeWheel(false);
  }
}
