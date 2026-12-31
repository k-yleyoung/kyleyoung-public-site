// The chop shop and the body shop, played (rules and places in car-theft-shops.js). Drive a car onto the apron in
// front of the open bay and stop:
// - Green Street Auto (the tire shop's open service bay on Green Street) looks it over and pays by model and
//   condition, more for today's list; you are left on foot and the car is gone. They will not touch a police car,
//   your own car, or anything while the police are after you.
// - Waples Street Body & Paint (the open overhead door of the body shop on Waples Street) resprays it, puts new
//   plates on and fixes it up for $40. If no officer sees you pull in, the heat is off: wanted level, pending 911
//   reports and lookouts for that car are cleared.
// Run from CarTheft.step while the player drives; holds the car still with its own intent while a shop works.
import { VEHICLES, repairTyres } from './vehicle.js';
import { ownedBike } from './bike-places.js';
import { neutralIntent } from './roam-core.js';
import { MAX_CASH } from './town-progress.js';
import { clearHeat, lineOfSight, activePolice } from './wanted.js';
import { sameVehicle } from './police-crime.js';
import { bodyShopPrice } from './street-riders.js';
import { SHOPS, TRADE, chopOffer, dailyList, listWords, dayKey, onApron, respray, swapPlate, condition } from './car-theft-shops.js';

const NEUTRAL = Object.freeze(neutralIntent());
const LIST_KEY = 'cta.chop.v1';
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function mixColour(a, b, t) {
  const ch = (c, s) => (c >> s) & 255;
  return (Math.round(lerp(ch(a, 16), ch(b, 16), t)) << 16) | (Math.round(lerp(ch(a, 8), ch(b, 8), t)) << 8) | Math.round(lerp(ch(a, 0), ch(b, 0), t));
}

export class Garages {
  constructor(theft) {
    this.theft = theft;
    this.roam = theft.roam;
    this.out = { ...NEUTRAL };
    this.still = 0;
    this.refusedAt = new Map(); // vehicle -> shop id until that vehicle leaves the apron
    this.busy = null;
    this.hinted = false;
    this.sprays = new Map(); // car id -> resprays so far (the next plate)
  }

  /** The once-a-session pointer to where hot cars go, after the first theft. */
  hint() {
    if (this.hinted) return;
    this.hinted = true;
    const day = dayKey(new Date());
    this.roam.hud?.toast?.(`Hot car: ${SHOPS.chop.name} on Green Street buys them (today: ${listWords(dailyList(day))}); ${SHOPS.spray.name} on Waples Street does new paint and plates.`);
  }

  // Other players can move a refused car while we are on foot or driving another one.
  #clearDepartures() {
    if (!this.refusedAt.size) return;
    for (const [car, id] of this.refusedAt) {
      const shop = SHOPS[id];
      if ((this.roam.vehicles && this.roam.vehicles.get(car.id) !== car)
          || Math.hypot(car.x - shop.at[0], car.z - shop.at[1]) > shop.radius) {
        this.refusedAt.delete(car);
      }
    }
  }

  /** On foot: nothing to do (a sequence ends if the player got out). */
  idle() {
    this.#clearDepartures();
    if (this.busy) this.#finish(false);
    this.still = 0;
  }

  step(dt, intent) {
    this.#clearDepartures();
    const r = this.roam;
    const v = r.myVehicle?.();
    if (this.busy) return this.#run(dt, intent, v);
    if (!v || v.kind === 'heli' || VEHICLES[v.kind]?.cart) return intent;
    let shop = null;
    for (const s of Object.values(SHOPS)) if (Math.abs(v.x - s.at[0]) < 12 && Math.abs(v.z - s.at[1]) < 12) shop = s;
    if (!shop || Math.hypot(v.x - shop.at[0], v.z - shop.at[1]) > shop.radius) {
      this.refusedAt.delete(v);
      this.still = 0;
      return intent;
    }
    if (this.refusedAt.get(v) === shop.id || !onApron(shop, v)) { this.still = 0; return intent; }
    this.still += dt;
    if (this.still < TRADE.settle) return intent;
    this.still = 0;
    if (shop.id === 'chop') this.#chop(shop, v);
    else this.#spray(shop, v);
    return this.busy ? this.#hold(intent) : intent;
  }

  // ---------- the chop shop ----------

  #chop(shop, v) {
    const r = this.roam, t = this.theft;
    const st = t.cars.get(v.id);
    const day = dayKey(new Date());
    const list = this.#list(day);
    // Workshop bikes keep their reserved park: numbers even on another player's screen.
    const registeredBike = typeof v.id === 'string' && v.id.startsWith('park:') && ownedBike(Number(v.id.slice(5)));
    const own = registeredBike || !/^(park|traffic):/.test(v.id) || !!r.homes?.vehicle?.(v.id) || (r.town?.slotFor?.(v.id) ?? -1) >= 0;
    const offer = chopOffer(v, { day, sold: list.sold, hot: t.hot.isHot(v.id, r.time), glassBroken: !!(st?.glass.left || st?.glass.right), own });
    const say = (text) => { r.hud?.showNotice?.(`${shop.name}: ${text}`, 3.2); this.refusedAt.set(v, shop.id); };
    if (!offer.ok) {
      say({ police: 'not a squad car. Get it out of here.', own: registeredBike ? 'registered bike. No deal.' : 'that one\'s yours. We only buy hot ones.', wrecked: 'that\'s scrap. Not worth the tow.', notCar: 'we don\'t take those.' }[offer.reason] ?? 'no deal.');
      return;
    }
    if ((r.chase?.stars ?? 0) > 0 || r.heatState?.level > 0) { say('lose the cops first. Not with them on your tail.'); return; }
    this.busy = { kind: 'chop', shop, v, t: 0, offer, day, seconds: 1.6 };
    t.view.cue(`${shop.name}: $${offer.price}${offer.wanted ? ' (on today\'s list)' : ''}`, 0);
  }

  #list(day) {
    let saved = null;
    try { saved = JSON.parse(globalThis.localStorage?.getItem(LIST_KEY) ?? 'null'); } catch { saved = null; }
    return saved?.day === day && Array.isArray(saved.sold) ? saved : { day, sold: [] };
  }

  #sold(day, kind) {
    const list = this.#list(day);
    if (!list.sold.includes(kind)) list.sold.push(kind);
    try { globalThis.localStorage?.setItem(LIST_KEY, JSON.stringify(list)); } catch { /* private mode */ }
  }

  // ---------- the body shop ----------

  #spray(shop, v) {
    const r = this.roam, t = this.theft;
    const say = (text) => { r.hud?.showNotice?.(`${shop.name}: ${text}`, 3.2); this.refusedAt.set(v, shop.id); };
    if (v.kind === 'police') { say('we don\'t paint squad cars.'); return; }
    const cash = r.wallet?.cash ?? 0;
    const price = bodyShopPrice(r.wallet?.town, TRADE.resprayCost);
    if (cash < price) { say(`a respray and plates is $${price}. Come back with the money.`); return; }
    // Pulled in under an officer's nose: the door stays shut.
    if (this.#seen(v)) { say('the cops saw you pull in. Not today.'); return; }
    const n = (this.sprays.get(v.id) ?? 0) + 1;
    const paint = respray(v.colour ?? 0x8a8f94, v.id, n);
    this.busy = { kind: 'spray', shop, v, t: 0, n, from: (v.colour ?? 0x8a8f94) >>> 0 & 0xffffff, paint, seconds: TRADE.spraySeconds, puff: 0, hiss: 0, before: t.describe(v) };
  }

  /** Does any police unit or officer have eyes on the car right now? */
  #seen(v) {
    const r = this.roam;
    if (r.seenByPolice || r.chase?.sees?.()) return true;
    const near = (x, z) => Math.hypot(x - v.x, z - v.z) < TRADE.sightRange && lineOfSight(r.world, x, z, v.x, v.z);
    for (const u of r.systems?.police?.units ?? []) if (activePolice(u) && u.vehicle && near(u.vehicle.x, u.vehicle.z)) return true;
    for (const o of r.chase?.crews?.officers ?? []) if (!o.down && near(o.x, o.z)) return true;
    return false;
  }

  // ---------- while a shop works ----------

  /** The car held still on the apron (brakes on, no exit). */
  #hold(intent) {
    const out = this.out;
    Object.assign(out, NEUTRAL);
    out.brake = 1;
    out.handbrake = true;
    out.pause = intent.pause;
    out.lookX = intent.lookX;
    out.lookY = intent.lookY;
    out.zoom = intent.zoom;
    out.camera = intent.camera;
    return out;
  }

  #run(dt, intent, v) {
    const b = this.busy, t = this.theft;
    if (!v || v !== b.v || v.wrecked) { this.#finish(false); return intent; }
    b.t += dt;
    const k = clamp(b.t / b.seconds, 0, 1);
    if (b.kind === 'spray') {
      t.view.cue(`${b.shop.name}: respraying`, k);
      // The paint goes on over the middle of it, in puffs from a gun working round the car.
      const e = clamp((k - 0.15) / 0.7, 0, 1);
      v.colour = mixColour(b.from, b.paint.value, e * e * (3 - 2 * e));
      b.puff -= dt;
      if (b.puff <= 0 && k < 0.9) {
        b.puff = 0.12;
        const a = b.t * 2.1, sp = VEHICLES[v.kind] ?? { length: 4.6, width: 1.8, height: 1.45 };
        const lx = Math.cos(a) * (sp.width / 2 + 0.2), lz = Math.sin(a) * (sp.length / 2 + 0.2);
        const c = Math.cos(v.heading), s = Math.sin(v.heading);
        const x = v.x + lx * c - lz * s, z = v.z + lx * s + lz * c;
        t.view.mist([x, (v.y ?? 0) + sp.height * 0.6, z], [(x - v.x) / 3, (z - v.z) / 3], b.paint.value, 2);
      }
      b.hiss -= dt;
      if (b.hiss <= 0 && k < 0.9) { b.hiss = 0.55; t.audio.spray(v.x, v.z, 0.5); }
    } else t.view.cue(`${b.shop.name}: $${b.offer.price}${b.offer.wanted ? ' (on today\'s list)' : ''}`, k);
    if (k >= 1) { this.#finish(true); return intent; }
    return this.#hold(intent);
  }

  #finish(done) {
    const b = this.busy;
    this.busy = null;
    this.theft.view.cue(null);
    if (!b) return;
    if (!done) { if (b.kind === 'spray') b.v.colour = b.from; return; }
    if (b.kind === 'chop') this.#sell(b);
    else this.#resprayed(b);
  }

  #sell(b) {
    const r = this.roam, t = this.theft, v = b.v;
    if (!r.exitVehicle?.()) return;
    const st = t.car(v.id, v.kind);
    st.gone = true;
    t.net.mark(st);
    r.vehicles.delete(v.id);
    r.stolen?.delete?.(v.id);
    t.hot.cars.delete(v.id);
    if (b.offer.wanted) this.#sold(b.day, v.kind);
    this.#pay(b.offer.price).then((paid) => {
      const what = b.offer.name.toLowerCase().replace(/^suv$/, 'SUV');
      r.hud?.toast?.(`Sold the ${what} to ${b.shop.name}: $${paid}${b.offer.wanted ? ', on today\'s list' : ''} (condition ${Math.round(b.offer.condition * 100)}%)`, 'good');
    });
  }

  #resprayed(b) {
    const r = this.roam, t = this.theft, v = b.v;
    const before = b.before;
    this.sprays.set(v.id, b.n);
    v.colour = b.paint.value;
    v.plate = swapPlate(v.id, b.n);
    // Put right while it was in: body, tyres, the broken window.
    const spec = VEHICLES[v.kind];
    if (spec?.health) v.health = spec.health;
    if (v.damageZone && typeof v.damageZone === 'object') for (const key of Object.keys(v.damageZone)) if (Number.isFinite(v.damageZone[key])) v.damageZone[key] = 0;
    repairTyres(v);
    const st = t.car(v.id, v.kind);
    st.glass.left = 0; st.glass.right = 0; st.broken = false;
    st.sprayed = true; st.colour = v.colour; st.plate = v.plate;
    t.net.mark(st);
    // The heat is off: no wanted level, no 911 calls still to come, nobody looking out for this car.
    const heat = r.heatState?.value > 0 || (r.chase?.stars ?? 0) > 0;
    if (r.heatState) clearHeat(r.heatState);
    r.chase?.desk?.clear?.(r.playerId);
    if (Array.isArray(r.chase?.bolo)) r.chase.bolo = r.chase.bolo.filter((q) => !sameVehicle(q.car, before) && q.car.id !== v.id);
    t.hot.cars.delete(v.id);
    this.#pay(-bodyShopPrice(r.wallet?.town, TRADE.resprayCost)).then((paid) => {
      r.hud?.toast?.(`${b.shop.name}: ${b.paint.name.toLowerCase()} paint, plates ${v.plate}, fixed up. $${-paid}.${heat ? ' The heat is off.' : ''}`, 'good');
    });
  }

  /** Cash in (+) or out (-) through the wallet (roam-economy.js), as the police fines do. Resolves to what moved. */
  #pay(delta) {
    const r = this.roam, w = r.wallet;
    if (!w?.lock) return Promise.resolve(0);
    return Promise.resolve(w.lock(() => {
      w.refresh?.();
      const moved = delta >= 0 ? Math.min(delta, MAX_CASH - w.cash) : -Math.min(-delta, Math.max(0, w.cash));
      w.cash += moved;
      w.save?.();
      return moved;
    })).then((moved) => { r.hud?.setCash?.(w.cash); return moved; }).catch(() => 0);
  }

  /** Debug and test state. */
  state() {
    const b = this.busy;
    const v = this.roam.myVehicle?.();
    return { busy: b ? { kind: b.kind, t: +b.t.toFixed(2), shop: b.shop.id } : null, refused: this.refusedAt.get(v) ?? null, still: +this.still.toFixed(2), condition: v ? +condition(v).toFixed(2) : null };
  }
}
