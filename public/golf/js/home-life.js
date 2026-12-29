// Owning homes and cars in the running game: buy a listed house, use it as a safehouse (bed, wardrobe,
// gun safe, respawn), and keep your cars in its garage, where the door rolls up as you arrive. Owned cars
// are real vehicles in roam.vehicles with ids in the dealer licence form, so Prenger's bays can still
// paint, tune and repair them. The phone uses the methods documented in the homes NOTES.md.
import { VEHICLES, VESPER, PIONEER, newVehicle, vehicleStep, vehicleTrim } from './vehicle.js';
import { carHouse } from './driveway-parking.js';
import { layoutFor as interiorLayout, INTERIOR } from './interiors.js';
import { nearestRoadSpot, distToBox } from './roam-core.js';
import { MAX_HEALTH, WEAPONS } from './combat.js';
import { addAmmo, giveWeapon, selectWeapon } from './roam-combat.js';
import { MAX_CASH, readTown, townAction } from './town-progress.js';
import { LocalWallet, WALLET_KEY } from './roam-economy.js';
import { DAY_CYCLE, streetWeatherAt } from './street-weather.js';
import { HomeStore, DOOR_COLOURS, HOMES_KEY, readHomes } from './home-store.js';
import { commitProgress, progressStatus } from './progress-session.js';
import {
  OwnedVehicles, vehicleCatalogue, catalogueModel, quote, newRecord, recoveryFee, licence, readRecord, plateFor,
  COLOURS, MAX_OWNED, CURB_DELIVERY_MAX, VEHICLES_KEY, verifiedRaw, garageWallet, validLicence,
} from './owned-vehicles.js';
import { GARAGE_SPECS, bayAt, bayPose, insideSite, setDoorSolid, siteToWorld, worldToSite } from './home-sites.js';
import { HomeScenery, interiorDetails } from './home-garage-view.js';
import { HomePanels } from './home-view.js';
import { buildInterior, disposeInterior } from './rooms.js';
import { decorateHome } from './home-decor.js';
import { evenLamps } from './interior-lights.js';
import { STYLES, WALL_PAINTS, FLOORINGS, GARAGE_FLOORS, DECOR_PRICES, finishFor, styleOf, readDecor, decorCost } from './home-style.js';
import { BUSINESSES, BUSINESS_TYPES, businessId, accrue, safeCap, paybackDays } from './home-business.js';
import { HOME_EV, encodeHome, decodeHome, aliasNumber, isAlias, trimIdFor } from './home-net.js';

export const IMPOUND_LOT = Object.freeze({ name: 'police impound lot', pos: Object.freeze([-19.9, 1698.9]) });
const CURB_ETA = 20_000;
const MECHANIC_ETA = 30_000;
const DOOR_OPEN = 10;
const DOOR_HOLD = 14;
const DOOR_SPEED = 0.55; // of full travel per second
const TRUCK_ID = 'delivery:truck';
// The shared city installs RoamNet before admission. A missing session can
// also mean that the link is waiting to rejoin. Only solo play has no net.
const roomGarageNotice = r => r.net == null ? '' :
  'Workshop transfers and new car check-ins are available only offline. The room can’t remove the original car for everyone.';
const BIZ_STEP = 10; // seconds of play between business takings updates
const NET_HEARTBEAT = 15;
const NET_STALE = 70;
const now = () => Date.now();
const token = () => (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2))
  .replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 16);
/** Hearthline buys a home back for this share of its listed price. */
export const SELL_SHARE = 0.7;
export const sellPrice = (home) => Math.floor((home?.price ?? 0) * SELL_SHARE);
const saleProceeds = (home, cash) => Math.max(0, Math.min(sellPrice(home), MAX_CASH - cash));
const afterWrite = (result, done) => result?.then ? result.then(done) : done(result);
const sameCar = (current, observed) => !!current && JSON.stringify(current) === JSON.stringify(observed);
const healthOf = (v) => (v.wrecked ? 0 : Math.max(0, Math.min(100, Math.round((v.health * 100) / VEHICLES[v.kind].health))));

// Keep the live store unchanged even when another tab has written since
// this page opened. Never sell from a partially decoded safe or owner list.
function stageHomes(store) {
  const expected = store.memoryOnly ? null : verifiedRaw(store.storage, HOMES_KEY);
  const input = store.memoryOnly ? store.state : expected === null ? null : JSON.parse(expected);
  const draft = new HomeStore(null);
  draft.state = readHomes(input);
  if (expected !== null) {
    if (!Array.isArray(input?.owned) || input.owned.length !== draft.state.owned.length
      || ('version' in input && input.version !== draft.state.version)
      || ('stash' in input && (!input.stash || typeof input.stash !== 'object' || Array.isArray(input.stash)))) return null;
    for (const [id, safe] of Object.entries(input.stash ?? {})) {
      if (!draft.owns(id) || !safe || Array.isArray(safe) || typeof safe !== 'object'
        || Object.keys(safe).some(gun => !Object.hasOwn(draft.stash(id), gun))) return null;
    }
  }
  return { draft, expected, publish: raw => { store.raw = raw; store.state = draft.state; } };
}

// Run the usual equip/reload rules on detached maps. In particular, another
// carried weapon of the same calibre keeps its shared reserve.
function moveItem(loadout, stash, id, action) {
  if (typeof id !== 'string' || id === 'fist' || !Object.hasOwn(WEAPONS, id) || !Object.hasOwn(loadout.owned, id)) return null;
  const w = WEAPONS[id];
  const next = { ...loadout, owned: { ...loadout.owned }, clip: { ...loadout.clip },
    ammo: { ...loadout.ammo }, out: { ...loadout.out }, last: { ...loadout.last } };
  if (action === 'store' && next.owned[id]) {
    let rounds = 0;
    if (!w.melee) {
      rounds = next.clip[id];
      if (!Object.keys(next.owned).some(other => other !== id && next.owned[other] && WEAPONS[other]?.cal === w.cal)) {
        rounds += next.ammo[w.cal];
        next.ammo[w.cal] = 0;
      }
      next.clip[id] = 0;
    }
    next.owned[id] = false;
    if (next.weapon === id && !selectWeapon(next, 'fist')) return null;
    const had = stash[id] ?? [0, 0];
    stash[id] = [had[0] + (w.melee ? 1 : 0), had[1] + rounds];
  } else if (action === 'take' && !next.owned[id] && Object.hasOwn(stash, id)) {
    const [count, rounds] = stash[id];
    if (w.melee) giveWeapon(next, id, 1);
    else if (rounds > 0) {
      // giveWeapon caps the reserve before filling the clip. Use any space
      // the clip just freed, or discard this draft if the rest won't fit.
      const remaining = rounds - giveWeapon(next, id, rounds);
      if (remaining > 0 && addAmmo(next, w.cal, remaining) !== remaining) return null;
    } else { next.owned[id] = true; next.clip[id] = 0; }
    // A sale can merge several tools. Only one fits in the loadout.
    if (w.melee && count > 1) stash[id] = [count - 1, 0];
    else delete stash[id];
  } else return null;
  return next;
}

// The home and safe buttons request an immediate redraw with a success
// message. With Web Locks, wait for that write before offering the next move.
class HomeMenus extends HomePanels {
  // The original buttons call garage() immediately, including the one
  // reading requestDelivery(...).message before a Web Lock can resolve.
  garage(home, message) {
    const pending = this.vehicleAction, panel = this.t?.panel;
    message ||= roomGarageNotice(this.life.r);
    if (!pending || !panel) return super.garage(home, message);
    this.vehicleAction = null;
    panel.inert = true;
    return pending.then(result => {
      panel.inert = false;
      if (panel === this.t?.panel && panel.isConnected && progressStatus(this.life.cars.storage) === 'ready') {
        super.garage(home, result?.message ?? (result ? message : 'That change could not be saved.'));
      }
    });
  }
  redraw(message, show) {
    const store = this.life.store, panel = this.t?.panel;
    if (!message || !panel || !store.pending) return show(message);
    panel.inert = true;
    return store.pending.then(saved => {
      panel.inert = false;
      if (panel === this.t?.panel && panel.isConnected && progressStatus(store.storage) === 'ready') {
        show(saved ? message : 'That change could not be saved.');
      }
    });
  }
  home(home, message) { return this.redraw(message, text => super.home(home, text)); }
  safe(home, message) { return this.redraw(message, text => super.safe(home, text)); }
}

export class HomeLife {
  constructor(roam) {
    this.r = roam;
    this.town = roam.town;
    this.wallet = roam.wallet;
    this.hud = roam.hud;
    this.world = roam.world;
    this.store = new HomeStore(this.wallet.storage ?? null, work => this.wallet.lock(work));
    this.cars = new OwnedVehicles(this.store.storage, now, work => this.wallet.lock(work));
    const found = roam.world.homes ?? { listings: [], sites: [] };
    this.homes = found.listings;
    this.byId = new Map(this.homes.map((home) => [home.id, home]));
    this.byBuilding = new Map(this.homes.map((home) => [home.buildingId, home]));
    this.listeners = new Set();
    this.doors = new Map();
    for (const home of this.homes) {
      if (home.site?.doorSolids?.length) this.doors.set(home.id, home.site.doorSolids.map((solid) => ({ amount: 0, solid })));
    }
    this.live = new Map(); // owned car id -> last seen pose while spawned
    this.worldIds = new Map(); // licence -> id in roam.vehicles (a park: alias in a shared room)
    this.byWorld = new Map(); // id in roam.vehicles -> licence
    this.remoteHomes = new Map(); // player id -> {name, homes, cars, at} from their 'home' events
    this.remoteOwners = new Map(); // home id -> player id
    this.netKey = '';
    this.netAt = 0;
    this.netMin = 0;
    this.bizClock = 0;
    this.decor = null;
    this.dimmed = null;
    this.businesses = this.findBusinesses(roam.course);
    this.bizById = new Map(this.businesses.map((b) => [b.id, b]));
    this.markSet = new Set();
    this.slow = 0;
    this.flushAt = 0;
    this.dirty = false;
    this.bayKey = '';
    this.scene = null;
    this.spots = new Map();
    const migration = this.store.migrate(this.town?.state.property?.homes ?? [], this.homes.filter((h) => h.market).map((h) => h.id));
    migration?.then?.(changed => { if (changed && progressStatus(this.store.storage) === 'ready') this.refreshMarks(); });
    this.syncShop(true);
    this.clearDriveways();
    for (const car of this.cars.list()) this.spawn(car);
    try { this.scenery = new HomeScenery(this); } catch (error) { console.warn('Home scenery is off', error); this.scenery = null; }
    this.panels = new HomeMenus(this);
    roam.on('tick', (dt) => this.tick(dt));
    roam.on('enter', (e) => this.onEnter(e));
    roam.on('exit', (e) => this.onExit(e));
    roam.on('respawn', (e) => this.onRespawn(e));
    roam.on('remote-home', (e) => this.onRemoteHome(e));
    roam.on('exit', (e) => { if (e?.building != null) this.leftHome(); });
    this.refreshMarks();
  }

  // ---------- results and events ----------

  res(ok, status, message, extra = {}) {
    return { ok, status, message, cash: this.wallet.cash, ...extra };
  }
  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  changed(kind, id) {
    this.refreshMarks();
    for (const fn of this.listeners) {
      try { fn({ kind, id }); } catch (error) { console.error(error); }
    }
  }
  blocked() {
    const r = this.r;
    if (r.player.mode === 'golf') return 'Finish your round first.';
    if (r.heatState?.level) return 'Lose the police first.';
    return '';
  }
  /** Prepare a signed cash delta or a refusal on a private draft. No awaits inside the lock. */
  async settle(prepare, key = HOMES_KEY, includeCars = false, transfer = null) {
    const w = this.wallet;
    const { storage, memoryOnly } = this.store;
    const garage = includeCars || key === VEHICLES_KEY;
    const commit = () => {
      const mock = !('storage' in w);
      if (!mock && (storage !== w.storage || memoryOnly !== w.memoryOnly)) return 'unavailable';
      if (garage && (this.cars.storage !== storage || this.cars.memoryOnly !== memoryOnly)) return 'unavailable';
      // LocalWallet.refresh replaces the live town and clears raw on failure.
      // Include that refresh in the rollback, even for a refused preparation.
      const prior = mock ? { cash: w.cash } : { cash: w.cash, town: w.town, readyAt: w.readyAt, raw: w.raw };
      let committed = false;
      try {
        if (transfer && !transfer.available()) return 'unavailable';
        const wallet = garage && !memoryOnly && !mock ? garageWallet(storage) : null;
        if (w.refresh() === false || progressStatus(storage) !== 'ready') return 'unavailable';
        if (wallet && (wallet.raw !== w.raw || (wallet.raw === null && prior.raw != null))) return 'unavailable';
        const before = w.cash;
        const homes = stageHomes(this.store);
        if (!homes) return 'unavailable';
        const cars = garage ? this.cars.stage() : null;
        const town = garage && w.town ? readTown(w.town) : null;
        const delta = key === VEHICLES_KEY ? prepare(cars.draft, homes.draft, town)
          : prepare(homes.draft, cars?.draft, town);
        if (typeof delta === 'string' && delta !== 'paid') return delta;
        if (!Number.isSafeInteger(delta) || !Number.isSafeInteger(before) || before + delta < 0
          || before + delta > MAX_CASH) return 'unavailable';
        // Orders and parking depend on ownership even when no house changes.
        const next = key === HOMES_KEY ? JSON.stringify(homes.draft.state) : homes.expected;
        const changes = [[HOMES_KEY, homes.expected, next]];
        const fleet = cars?.encode();
        if (cars) changes.push([VEHICLES_KEY, cars.expected, fleet]);
        if (progressStatus(storage) !== 'ready' || (transfer && !transfer.available())) return 'unavailable';
        w.cash = before + delta;
        if (town) w.town = town;
        if (!memoryOnly && typeof w.commit === 'function') {
          committed = w.commit(changes) === true;
        } else if (memoryOnly || mock) {
          // A storage-less test wallet can have void refresh/save methods.
          // A persistent wallet must never fall back to separate writes.
          const saved = w.save();
          committed = (saved === true || (mock && saved === undefined))
            && progressStatus(storage) === 'ready' && (memoryOnly || commitProgress(storage, changes) === true);
        }
        if (!committed) return 'unavailable';
        if (progressStatus(storage) !== 'ready') return 'unavailable';
        homes.publish(next);
        cars?.publish(fleet);
        // Retire the solo identity before returning control to a joining room.
        transfer?.retire();
        return 'paid';
      } catch {
        // A delayed lock adapter may invoke this callback after returning
        // its promise. A failed read is still a synchronous refusal.
        return 'unavailable';
      } finally {
        if (!committed) Object.assign(w, prior);
      }
    };
    let outcome;
    try { outcome = await w.lock(commit); } catch { return 'unavailable'; }
    if (outcome === 'paid') {
      // The page may have been retired while the lock result was in flight.
      if (progressStatus(storage) !== 'ready') return 'unavailable';
      this.hud.setCash?.(w.cash);
    }
    return outcome;
  }
  pay(price, apply, key = HOMES_KEY) {
    return this.settle((draft, homes) => {
      if (!Number.isSafeInteger(price) || price < 0) return 'unavailable';
      if (this.wallet.cash < price) return 'unaffordable';
      return apply(draft, homes) === true ? -price : 'unavailable';
    }, key);
  }

  // ---------- homes ----------

  owns(id) {
    const home = this.byId.get(id);
    return !!home && (!home.market || this.store.owns(id));
  }
  ownedList() {
    return this.homes.filter((home) => this.owns(home.id));
  }
  features(home) {
    const out = [];
    if (home.garage.bays) out.push(home.garage.label + (home.garage.bays > 1 ? ' · ' + home.garage.bays + ' cars' : ''));
    if (home.acres >= 1) out.push(home.acres + ' acres');
    out.push('Bed · sleep and save', 'Wardrobe', 'Gun safe');
    return out;
  }
  publicListing(home) {
    const { id, buildingId, name, type, typeLabel, street, price, beds, baths, sqft, acres, built, blurb } = home;
    return {
      id, buildingId, name, type, typeLabel, street, price, beds, baths, sqft, acres, built,
      garage: { ...home.garage }, blurb, features: this.features(home), pos: home.pos.slice(),
      status: this.owns(id) ? 'owned' : 'for-sale',
      sellPrice: home.market && this.store.owns(id) ? saleProceeds(home, this.wallet.cash) : null,
    };
  }
  listings() {
    return this.homes.map((home) => this.publicListing(home)).sort((a, b) => a.price - b.price || a.buildingId - b.buildingId);
  }
  listing(id) {
    const home = this.byId.get(id);
    return home ? this.publicListing(home) : null;
  }
  ownedHomes() {
    return this.ownedList().map((home) => this.publicListing(home));
  }
  async buyHome(id) {
    const home = this.byId.get(id);
    if (!home) return this.res(false, 'missing', 'That home is not listed.');
    if (this.owns(id)) return this.res(false, 'owned', 'You already own this home.', { listing: this.publicListing(home) });
    if (!home.market) return this.res(false, 'invalid', 'That home is not for sale.');
    const why = this.blocked();
    if (why) return this.res(false, 'unavailable', why);
    const outcome = await this.pay(home.price, homes => !this.blocked() && homes.addOwned(id));
    if (outcome !== 'paid') {
      return this.res(false, outcome, outcome === 'unaffordable' ? 'You need $' + home.price + ' to buy this home.' : 'That home is not available.');
    }
    this.clearDriveway(home);
    this.r.sfx?.('pickup');
    this.hud.toast(home.name + ' · yours', 'good');
    this.changed('home', id);
    return this.res(true, 'purchased', home.name + ' is yours. Your keys work on the front door and the garage.', { listing: this.publicListing(home) });
  }
  /** Sell a home you bought back to Hearthline for SELL_SHARE of its price, paid into the wallet under its lock. */
  async sellHome(id) {
    const home = this.byId.get(id);
    if (!home) return this.res(false, 'missing', 'That home is not listed.');
    if (!home.market) return this.res(false, 'invalid', 'This home cannot be sold.');
    if (!this.store.owns(id)) return this.res(false, 'invalid', 'You do not own this home.');
    const saleBlock = () => this.blocked() || (this.r.player.mode === 'interior' && this.r.inside?.layout?.home === id
      ? 'Step outside before you sell it.' : '');
    const why = saleBlock();
    if (why) return this.res(false, 'unavailable', why);
    let removed, paid, blocked;
    const moves = [];
    const outcome = await this.settle((homes, cars) => {
      blocked = saleBlock();
      if (blocked || !homes.owns(id)) return 'unavailable';
      paid = saleProceeds(home, this.wallet.cash);
      if (!paid) return 'full';
      removed = homes.removeOwned(id);
      if (!removed) return 'unavailable';
      // Moving the safe between homes changes the same record as the sale.
      // Include it in the commit so a restart cannot lose the contents.
      const guns = Object.entries(removed.stash);
      const other = guns.length && this.homes.find(x => x.id !== id && (!x.market || homes.owns(x.id)));
      if (guns.length && !other) {
        blocked = 'Empty the gun safe before selling your last home.';
        return 'unavailable';
      }
      if (other) {
        if (!homes.owns(other.id) && !homes.addOwned(other.id)) return 'unavailable';
        const merged = { ...homes.stash(other.id) };
        for (const [gun, [n, rounds]] of guns) {
          const had = merged[gun] ?? [0, 0];
          merged[gun] = [had[0] + n, had[1] + rounds];
          if (merged[gun].some(value => value > 999999)) return 'unavailable';
        }
        if (!homes.setStash(other.id, merged)) return 'unavailable';
        removed.movedTo = other;
      }
      // Assign as we go so subsequent cars see every reserved bay and curb.
      // Nothing in the world moves until the wallet journal has committed.
      const reserved = [];
      for (const car of cars.list()) {
        const pos = car.status === 'delivering' && car.home !== id ? car.drop
          : ['street', 'driving'].includes(car.status) ? car.pos : null;
        if (pos) reserved.push({ x: pos[0], z: pos[1] });
      }
      for (const car of cars.list()) {
        if (car.home !== id || !['garage', 'delivering'].includes(car.status)) continue;
        if (this.veh(car)?.driver) {
          blocked = 'Wait until everyone is out of the car before selling.';
          return 'unavailable';
        }
        const pending = car.status === 'delivering';
        const patch = { home: null, bay: null, drop: null };
        if (!pending) {
          const dest = this.nearestHome(car.kind, cars, homes);
          const bay = dest ? this.freeBay(dest, car.kind, car.id, -1, cars, homes) : -1;
          if (bay >= 0) {
            Object.assign(patch, { home: dest.id, bay, pos: null, via: 'garage' });
          } else {
            const spot = this.roadSpot(home.pos[0], home.pos[1], car.kind, 80, reserved);
            if (spot && !reserved.some(o => o.x === spot[0] && o.z === spot[1])) {
              reserved.push({ x: spot[0], z: spot[1] });
              Object.assign(patch, { status: 'street', pos: [spot[0], spot[1]], heading: spot[2] });
            } else {
              Object.assign(patch, { status: 'delivering', via: 'mechanic', eta: now() + MECHANIC_ETA, pos: null });
            }
          }
        }
        if (!cars.update(car.id, patch)) return 'unavailable';
        moves.push({ id: car.id, pending });
      }
      return paid;
    }, HOMES_KEY, true);
    if (outcome === 'full') return this.res(false, 'full', 'Your wallet is full. Make room before you sell.');
    if (outcome !== 'paid' || progressStatus(this.store.storage) !== 'ready')
      return this.res(false, 'unavailable', blocked || 'That sale did not go through.');
    const notes = this.afterSale(home, removed, moves);
    this.scenery?.rebuild(id);
    this.r.sfx?.('pickup');
    this.hud.toast(home.name + ' sold · $' + paid.toLocaleString('en-US'), 'good');
    this.changed('home', id);
    return this.res(true, 'sold', [home.name + ' sold for $' + paid.toLocaleString('en-US') + '.', ...notes].join(' '), { paid, listing: this.publicListing(home) });
  }
  /** After a sale: the gun safe, the cars in its garage and curb deliveries to that address. Returns notes for the player. */
  afterSale(home, removed, moves) {
    const notes = [];
    if (removed.spawn) notes.push('It was where you wake up; pick another home for that.');
    if (removed.movedTo) notes.push('The movers took your gun safe to ' + removed.movedTo.name + '.');
    let rehomed = 0, outside = 0, coming = 0;
    for (const { id, pending } of moves) {
      const car = this.cars.get(id);
      if (pending) {
        if (this.scene?.car === id) {
          this.r.vehicles.delete(TRUCK_ID);
          this.scene = null;
        }
      } else {
        this.despawn(id);
        if (car.status !== 'delivering') this.spawn(car);
        if (car.status === 'garage') rehomed++;
        else if (car.status === 'street') outside++;
        else coming++;
      }
      this.changed('vehicle', id);
    }
    if (rehomed) notes.push((rehomed > 1 ? 'Your cars were' : 'Your car was') + ' moved to the garage at another home you own.');
    if (outside) notes.push((outside > 1 ? 'Your cars are' : 'Your car is') + ' parked on the street outside.');
    if (coming) notes.push('Dale will bring ' + (coming > 1 ? 'your cars' : 'your car') + ' round to you.');
    return notes;
  }
  setSpawnHome(id) {
    if (id != null && !this.owns(id)) return false;
    const home = id == null ? null : this.byId.get(id);
    const saved = this.store.edit(homes => {
      if (home && !homes.owns(id) && (home.market || !homes.addOwned(id))) return false;
      return homes.state.spawn === (id ?? null) || homes.setSpawn(id ?? null);
    });
    return afterWrite(saved, ok => {
      if (ok) this.changed('home', id);
      return ok;
    });
  }
  spawnHome() {
    const id = this.store.state.spawn;
    return id && this.owns(id) ? id : null;
  }
  doorColour(id) {
    return this.store.state.door[id] ?? DOOR_COLOURS[0].value;
  }
  setDoorColour(id, colour) {
    if (!this.owns(id)) return false;
    const home = this.byId.get(id);
    const saved = this.store.edit(homes => {
      if (!home.market && !homes.owns(id) && !homes.addOwned(id)) return false;
      return homes.setDoor(id, colour);
    });
    return afterWrite(saved, ok => {
      if (ok) this.changed('home', id);
      return ok;
    });
  }
  ownerName() {
    const name = this.r.player?.name;
    return name && !/^(guest|player)$/i.test(name) ? 'The ' + name + ' home' : 'Welcome home';
  }
  waypoint(id) {
    const home = this.byId.get(id);
    const biz = this.bizById.get(id);
    const pos = home ? home.pos : biz ? biz.pos : this.vehiclePos(this.carOf(id));
    if (!pos || !this.town) return false;
    this.town.waypoint = [pos[0], pos[1]];
    this.r.mapClock = 0;
    return true;
  }
  /** Open the listings (realty office, Homes & land, phone fallback). */
  market(id) {
    this.panels.market(id);
  }

  // Where a yard sign or mailbox stands: in the front yard by the walk, facing the street.
  signSpot(home) {
    if (this.spots.has(home.id)) return this.spots.get(home.id);
    const r = this.r;
    const [dx, dz] = home.pos;
    let spot = null;
    const road = nearestRoadSpot(r.course.roads, dx, dz, () => false, 60);
    if (road) {
      const tx = road[0] - dx, tz = road[1] - dz, len = Math.hypot(tx, tz) || 1;
      const ux = tx / len, uz = tz / len;
      for (const along of [len - 2.2, len - 3.2, len - 4.4, len * 0.6]) {
        for (const side of [1.4, -1.4, 2.4, -2.4]) {
          const x = dx + ux * along - uz * side, z = dz + uz * along + ux * side;
          if (along < 2 || r.env.blocked(x, z, 0.45) || this.world.waterAt(x, z) || this.inGarage(x, z, 1)) continue;
          spot = [x, this.world.heightAt(x, z), z, Math.atan2(ux, uz)];
          break;
        }
        if (spot) break;
      }
    }
    this.spots.set(home.id, spot);
    return spot;
  }
  doorPose(home) {
    const b = home.building;
    if (home.type === 'loft' || !Array.isArray(b?.door)) return null;
    const [x, z, h] = b.door;
    const ox = -Math.sin(h), oz = Math.cos(h);
    return [x + ox * 0.06, this.world.heightAt(x + ox * 0.8, z + oz * 0.8), z + oz * 0.06, Math.atan2(ox, oz)];
  }
  loftBuilding(home) {
    const b = home.building;
    return (home.loft ??= { id: b.id, kind: 'house', poly: b.poly, door: b.door, height: 3.2, style: { form: 'bungalow' }, homeLoft: true });
  }
  loftDoor(home) {
    if (home.loftDoor !== undefined) return home.loftDoor;
    const d = this.r.doorById.get(home.buildingId);
    home.loftDoor = null;
    if (!d) return null;
    const rx = Math.cos(d.heading), rz = Math.sin(d.heading);
    for (const s of [2.4, -2.4, 3.4, -3.4]) {
      const x = d.x + rx * s, z = d.z + rz * s;
      if (!this.r.env.blocked(x, z, 0.4)) { home.loftDoor = [x, z]; break; }
    }
    return home.loftDoor;
  }
  inGarage(x, z, inset = 0) {
    return this.homes.some((home) => home.site && insideSite(home.site, x, z, -inset));
  }

  // ---------- interior ----------

  /** The enterInterior hook: owned homes get a furnished safehouse layout; everything else returns null. */
  layoutFor(b) {
    const home = this.byBuilding.get(b?.id);
    if (!home || !this.owns(home.id) || (home.type === 'loft') !== !!b.homeLoft) return null;
    try {
      return this.homeLayout(home, b);
    } catch (error) {
      console.warn('Home layout failed', error);
      return null;
    }
  }
  homeLayout(home, b = home.type === 'loft' ? this.loftBuilding(home) : home.building) {
    const layout = interiorLayout(b, (b.id ?? 0) >>> 0);
    furnishHome(layout);
    layout.home = home.id;
    layout.homeFinish = finishFor(home.type, this.store.decor(home.id)); // interior-view.js: walls, floors, kitchen, sofa, rug
    return layout;
  }
  /** Lived-in detail and lamps over an owned home's interior (on entering, and after redecorating). */
  dressInterior() {
    const inside = this.r.inside;
    const home = this.byId.get(inside?.layout?.home);
    if (!home) return;
    interiorDetails(inside);
    try {
      this.decor = decorateHome(inside, { styleId: styleOf(home.type, this.store.decor(home.id)), seed: home.buildingId >>> 0 });
      this.decor.home = home.id;
      this.decor.parent = inside.group;
      evenLamps(inside.group);
      this.lightHome(true);
    } catch (error) {
      console.warn('Home decor failed', error);
      this.decor = null;
    }
  }
  /** Lamps on after dark; the room's general light dims a little so they read. */
  lightHome(force = false) {
    const d = this.decor;
    if (!d) return;
    const night = this.r.visibleWeather?.night ?? streetWeatherAt(this.r.systems.traffic.time).night ?? 0; // the sky you see (a chosen sky included)
    const level = Math.max(0, Math.min(1, (night - 0.15) / 0.5));
    if (!force && Math.abs(level - (d.level ?? -1)) < 0.02) return;
    d.level = level;
    d.setNight(level);
    const scene = this.r.interiorScene;
    if (!scene) return;
    if (!this.dimmed) {
      this.dimmed = [];
      if (!this.r.inside?.group?.userData.baked) for (const light of scene.children) { // a baked room has its evening in its colours
        if (light.isHemisphereLight || light.isDirectionalLight) this.dimmed.push([light, light.intensity]);
      }
    }
    for (const [light, base] of this.dimmed) light.intensity = base * (1 - (light.isDirectionalLight ? 0.6 : 0.38) * level);
  }
  /** The homes you own have lamps of their own: interior-warmup.js makes their programs ready as you come near. */
  lamplit() {
    const lit = [];
    for (const home of this.homes) {
      const own = this.owns(home.id);
      (home.type === 'loft' ? this.loftBuilding(home) : home.building).lamplit = own;
      if (own) lit.push({ x: home.pos[0], z: home.pos[1], set: 'few' });
    }
    if (this.r.interiorWarmup) this.r.interiorWarmup.homes = lit;
  }
  leftHome() {
    if (this.dimmed) for (const [light, base] of this.dimmed) light.intensity = base;
    this.dimmed = null;
    this.decor = null;
  }
  /** Rebuild the interior in place after a decor change, keeping where you stand. */
  refreshInterior(homeId) {
    const r = this.r, inside = r.inside;
    if (!inside || inside.layout?.home !== homeId) return;
    const home = this.byId.get(homeId);
    const layout = this.homeLayout(home, inside.b);
    const group = buildInterior(layout, { world: this.world, exit: r.doorById.get(inside.b.id)?.exit, night: r.visibleWeather?.night ?? 0 });
    this.leftHome();
    r.interiorScene.remove(inside.group);
    disposeInterior(inside.group);
    r.interiorScene.add(group);
    Object.assign(inside.layout, layout); // the same object: roam's collision env reads its props
    inside.group = group;
    inside.ceiling = group.getObjectByName('Cutaway ceiling');
    this.dressInterior();
  }
  candidates() {
    const r = this.r, p = r.player, out = [];
    if (p.mode === 'interior') {
      for (const s of r.inside?.layout?.homeSpots ?? []) {
        out.push({ kind: 'activity', id: 'home:' + s.id, home: true, action: s.id, x: s.x, z: s.z, reach: 1.3, label: s.label });
      }
      return out;
    }
    if (p.mode !== 'foot') return out;
    for (const home of this.homes) {
      if (Math.abs(home.pos[0] - p.x) > 70 || Math.abs(home.pos[1] - p.z) > 70) continue;
      if (this.owns(home.id)) {
        if (home.type === 'loft') {
          const at = this.loftDoor(home);
          if (at) out.push({ kind: 'shelter', id: 'home-door:' + home.id, home: true, action: 'enter', homeId: home.id, x: at[0], z: at[1], reach: 1.5, label: 'Go up to your loft' });
        } else {
          const d = r.doorById.get(home.buildingId);
          if (d?.allowed) out.push({ kind: 'shelter', id: 'home-door:' + home.id, home: true, action: 'enter', homeId: home.id, x: d.x, z: d.z, reach: 1.6, label: 'Enter your home' });
        }
        const pad = this.keypad(home);
        if (pad) out.push({ kind: 'shelter', id: 'home-garage:' + home.id, home: true, action: 'garage', homeId: home.id, x: pad[0], z: pad[1], reach: 1.4, label: home.garage.label + ' · your cars' });
      } else if (home.market && !this.remoteOwners.has(home.id)) {
        const s = this.signSpot(home);
        if (s) out.push({ kind: 'shelter', id: 'home-sign:' + home.id, home: true, action: 'listing', homeId: home.id, x: s[0], z: s[2], reach: 2.2, label: 'For sale · $' + home.price.toLocaleString('en-US') + ' · view listing' });
      }
    }
    for (const biz of this.businesses) {
      if (Math.abs(biz.pos[0] - p.x) > 60 || Math.abs(biz.pos[1] - p.z) > 60) continue;
      const door = this.bizDoor(biz);
      if (!door || Math.abs(door[0] - p.x) > 20 || Math.abs(door[1] - p.z) > 20) continue;
      const own = this.store.ownsBusiness(biz.id);
      const cash = own ? this.store.business(biz.id).cash : 0;
      out.push({ kind: 'shelter', id: 'biz:' + biz.buildingId, home: true, action: 'business', bizId: biz.id, x: door[0], z: door[1], reach: 1.8,
        label: own ? biz.name + (cash > 0 ? ' · collect $' + cash.toLocaleString('en-US') : ' · the safe is empty') : biz.typeLabel + ' for sale · $' + biz.price.toLocaleString('en-US') });
    }
    out.push(...(r.town?.lotCandidates?.(p) ?? [])); // town-life.js: the sales desk on Randy’s lot
    const pick = this.pickCar(p);
    if (pick) out.push(pick);
    return out;
  }
  /**
   * In your garage, the car you face wins the prompt over its neighbour (their door points meet midway
   * between bays). Pushed before roam's own vehicle candidates, a little wider so it wins the tie.
   */
  pickCar(p) {
    if (!this.siteHomeAt(p.x, p.z) && !this.homes.some((home) => home.site && this.owns(home.id) && insideSite(home.site, p.x, p.z, -2.5))) return null;
    const fx = Math.sin(p.heading ?? 0), fz = -Math.cos(p.heading ?? 0);
    let best = null, bestScore = Infinity, near = 0;
    for (const v of this.r.vehicles.values()) {
      if (v.driver || v.wrecked || v.foreignOwner || Math.abs(v.x - p.x) > 8 || Math.abs(v.z - p.z) > 8 || !this.siteHomeAt(v.x, v.z)) continue;
      if (v.id?.startsWith('garage:') && !v.id.startsWith('garage:' + (this.r.net?.me ?? 'p1') + ':')) continue;
      const s = VEHICLES[v.kind];
      const box = { x: v.x, z: v.z, heading: v.heading, length: s.length, width: s.width };
      const d = distToBox(box, p.x, p.z);
      if (d > 1.8) continue;
      near++;
      const dx = v.x - p.x, dz = v.z - p.z, len = Math.hypot(dx, dz) || 1;
      const score = d - 0.7 * ((dx * fx + dz * fz) / len);
      if (score < bestScore) { bestScore = score; best = { v, s }; }
    }
    if (!best || near < 2) return null;
    const { v, s } = best;
    return { kind: 'vehicle', id: v.id, x: v.x, z: v.z, heading: v.heading, length: s.length + 0.3, width: s.width + 0.6, vehicleKind: v.kind, trimId: v.trimId, garagePick: true };
  }
  keypad(home) {
    const site = home.site;
    if (!site) return null;
    const spec = GARAGE_SPECS[site.spec];
    if (!spec.doors.length) return siteToWorld(site, 0, -1.0);
    const [hx, hz] = home.pos;
    let best = spec.doors[0];
    for (const o of spec.doors) {
      if (Math.hypot(...siteToWorld(site, o.u, 0).map((v, i) => v - [hx, hz][i])) < Math.hypot(...siteToWorld(site, best.u, 0).map((v, i) => v - [hx, hz][i]))) best = o;
    }
    return siteToWorld(site, best.u + best.w / 2 + 0.55, -0.55);
  }
  interact(t) {
    const home = this.byId.get(t.homeId) ?? this.byId.get(this.r.inside?.layout?.home);
    switch (t.action) {
      case 'enter': {
        if (!home) return false;
        const b = home.type === 'loft' ? this.loftBuilding(home) : home.building;
        if (!this.r.enterInterior(b)) this.hud.showNotice('The door will not open right now.');
        return true;
      }
      case 'listing': this.panels.listing(home); return true;
      case 'garage': this.panels.garage(home); return true;
      case 'bed': this.sleep(home); return true;
      case 'wardrobe':
        this.town?.close();
        this.hud.emit('appearance');
        return true;
      case 'safe': this.panels.safe(home); return true;
      case 'menu': this.panels.home(home); return true;
      case 'business': this.panels.business(this.bizById.get(t.bizId)); return true;
      case 'lot': this.r.town?.use(t); return !!this.r.town;
      default: return false;
    }
  }
  async moveSafe(home, weapon, action, open = () => true) {
    const { wallet, store, r } = this;
    const { inside, loadout, armoryGear: gear } = r;
    const id = home?.id, storage = store.storage, expected = store.raw;
    const session = gear?.storage, gearRaw = gear?.raw;
    if (!id || !loadout || !inside || expected === undefined) return false;
    const inventory = () => JSON.stringify([loadout.owned, loadout.clip, loadout.ammo, loadout.weapon,
      loadout.armor, [...(gear?.paid ?? [])]]);
    const before = inventory();
    const current = () => this.r === r && this.wallet === wallet && r.wallet === wallet && this.store === store
      && wallet.storage === storage && store.storage === storage && store.raw === expected
      && r.inside === inside && r.player.mode === 'interior' && inside.layout?.home === id
      && home.id === id && this.byId.get(id) === home && this.owns(id)
      && r.loadout === loadout && r.armoryGear === gear && gear?.storage === session && gear?.raw === gearRaw
      && inventory() === before
      && open() && progressStatus(storage) === 'ready';
    try {
      if (!current()) return false;
      const saved = await wallet.lock(() => {
        if (!current()) return false;
        const staged = stageHomes(store);
        return !!staged && store.moveSafe(staged, home, loadout, gear, weapon,
          stash => moveItem(loadout, stash, weapon, action), current);
      });
      return saved === true && progressStatus(storage) === 'ready';
    } catch { return false; }
  }
  sleep(home) {
    const r = this.r;
    if (r.heatState?.level) {
      this.hud.showNotice('You cannot sleep with the police after you.');
      return;
    }
    const sys = r.systems;
    const t = sys.traffic.time;
    const night = streetWeatherAt(t).night > 0.3;
    const skip = night ? (705 - (t % DAY_CYCLE) + DAY_CYCLE) % DAY_CYCLE : 240; // to morning, else six hours
    const host = sys.authority === 'host';
    if (host) {
      sys.traffic.time += skip;
      sys.sampleWeather();
    }
    r.player.health = MAX_HEALTH;
    const flushed = this.flush(true);
    const saved = afterWrite(flushed, ok => ok && this.store.markSlept(now()));
    r.armoryGear?.save(r.loadout);
    this.hud.setFadeText?.(night ? 'Sleeping until morning' : 'Resting');
    this.hud.setFade(1);
    setTimeout(() => { this.hud.setFade(0); this.hud.setFadeText?.(''); }, 1300);
    return afterWrite(saved, ok => {
      if (progressStatus(this.store.storage) !== 'ready') return;
      const message = host ? (night ? 'Good morning' : 'Six hours later') : 'Rested · the host keeps the clock in a shared room';
      this.hud.showNotice(ok ? 'Game saved · ' + message : 'You rested, but the game could not be saved.', 5);
    });
  }

  // ---------- cars ----------

  /** The vehicle in the world for a car record (its licence id alone, or its online alias). */
  veh(car) {
    if (!car) return null;
    return this.r.vehicles.get(this.worldIds.get(car.id) ?? car.id) ?? null;
  }
  // A personal-car change, shop sync or purchase can refresh the entire
  // fleet without respawning any cars. A pose still belongs to the record
  // that spawned it, or the last record saved by that particular live car.
  observeCar(car) {
    const v = this.veh(car);
    const live = this.live?.get(car.id);
    const record = live?.record ?? car;
    return {
      v, record, worldId: v?.id ?? this.worldIds.get(car.id) ?? car.id, net: this.r.net,
      matches: current => (!v || !live?.vehicle || live.vehicle === v) && this.veh(car) === v && sameCar(current, record),
      published: draft => {
        const live = this.live?.get(car.id);
        if (live && this.veh(car) === v) live.record = draft.get(car.id);
      },
    };
  }
  // A stale projection is safe to retire only if it is still the very
  // same idle solo car. A new spawn, rider or room takes precedence.
  idleCopy({ record, v, worldId, net }) {
    const { r } = this;
    const live = this.live?.get(record.id);
    return net == null && r.net == null && r.systems?.authority !== 'client' && r.player.vehicleId !== worldId
      && live?.record === record && this.veh(record) === v && (!v || !live.vehicle || live.vehicle === v)
      && (this.worldIds.get(record.id) ?? record.id) === worldId
      && (this.byWorld.get(worldId) ?? record.id) === record.id
      && (!v || (v.id === worldId && v.licence === record.id && !v.driver && !v.remote && !v.foreignOwner && !v.ghostOf));
  }
  // Entry is synchronous. Only veto the original solo car, never a new
  // instance with the same licence or a vehicle under room authority.
  canBoardVehicle(v) {
    const record = this.live?.get(v.licence)?.record;
    if (!record) return true;
    const source = this.observeCar(record);
    if (source.v !== v || !this.idleCopy(source)) return true;
    if (this.vehicleChecks?.has(v)) return false;
    // Another tab can change just this car between ticks. This read can
    // refuse entry, but only a fresh check under the lock can change the world.
    let current = this.cars.get(record.id);
    if (sameCar(current, record) && !this.cars.memoryOnly) {
      try { current = this.cars.stage().draft.get(record.id); }
      catch { return false; }
    }
    if (sameCar(current, record)) return ['garage', 'street', 'driving'].includes(record.status);
    this.recheckIdle([source]);
    return false;
  }
  guardBoarding(sources, result) {
    if (!result?.then) return result;
    const checks = this.vehicleChecks ??= new WeakMap();
    for (const { v } of sources) if (v) checks.set(v, result);
    return result.finally(() => {
      for (const { v } of sources) if (v && checks.get(v) === result) checks.delete(v);
    });
  }
  // Called under the wallet lock only after edit has verified the exact
  // bytes (including a read-only rejection), never on a failed read/write.
  reconcileCar(source) {
    if (!this.idleCopy(source)) return;
    const { record, worldId, v } = source;
    const car = this.cars.get(record.id);
    if (sameCar(car, record)) return;
    if (car?.status === 'garage') {
      // A sale can move a car to a home this page hasn't seen yet.
      try {
        const homes = stageHomes(this.store);
        const destination = this.byId.get(car.home);
        if (!homes || !destination?.site || (destination.market && !homes.draft.owns(car.home))) return;
        if (!this.store.memoryOnly && verifiedRaw(this.store.storage, HOMES_KEY) !== homes.expected) return;
        if (!this.idleCopy(source)) return;
        homes.publish(homes.expected);
      } catch { return; } // Retry on the next tick without failing an unrelated, already saved pose.
    }
    if (v) this.r.vehicles.delete(worldId);
    this.live.delete(record.id);
    this.dropWorld(record.id);
    if (this.town?.lastDriven === worldId) this.town.lastDriven = null;
    if (this.r.target?.target?.id === worldId) this.r.target = null;
    if (car && ['garage', 'street', 'driving'].includes(car.status)) this.spawn(car);
    this.refreshMarks();
  }
  recheckIdle(sources) {
    const idle = sources.filter(source => !this.vehicleChecks?.has(source.v) && this.idleCopy(source));
    if (!idle.length) return false;
    const check = this.cars.edit(() => idle.some(source => this.idleCopy(source)), () => {
      for (const source of idle) this.reconcileCar(source);
    });
    return this.guardBoarding(idle, check);
  }
  editObserved(source, apply) {
    let stale = false;
    const saved = this.cars.edit((draft, checks) => {
      if (source.matches(draft.get(source.record.id))) return apply(draft, checks);
      stale = true;
      // Verify a read-only draft before using it to correct the world.
      return this.idleCopy(source);
    }, draft => {
      if (stale) this.reconcileCar(source);
      else source.published(draft);
    });
    return afterWrite(this.guardBoarding([source], saved), ok => ok && !stale);
  }
  updateLive(car, patch, available) {
    return this.editObserved(this.observeCar(car), draft => available() && draft.update(car.id, patch));
  }
  /** The car record for a licence or a world id. */
  carOf(id) {
    if (typeof id !== 'string') return null;
    return this.cars.get(id) ?? (this.byWorld.has(id) ? this.cars.get(this.byWorld.get(id)) : null);
  }
  setWorld(licence, id) {
    const old = this.worldIds.get(licence);
    if (old) this.byWorld.delete(old);
    this.worldIds.set(licence, id);
    this.byWorld.set(id, licence);
  }
  dropWorld(licence) {
    const old = this.worldIds.get(licence);
    if (old) this.byWorld.delete(old);
    this.worldIds.delete(licence);
  }
  /** Alone a car uses its licence; in a shared room a relay-legal park: alias, stable per car and player. */
  wantId(car) {
    const net = this.r.net;
    if (!net?.session) return car.id;
    const cur = this.worldIds.get(car.id);
    if (cur && isAlias(cur)) return cur;
    this.buildingIds ??= new Set((this.r.course?.buildings ?? []).map((b) => b.id));
    const n = aliasNumber(car.id, net.me, (k) => {
      const id = 'park:' + k;
      return this.buildingIds.has(k - 1000000) || this.byWorld.has(id) || this.r.vehicles.has(id);
    }, car.kind);
    return n < 0 ? car.id : 'park:' + n;
  }
  /** Switch spawned cars between licence ids and online aliases when a room session starts or ends. */
  rekey() {
    const r = this.r;
    for (const car of this.cars.list()) {
      const cur = this.worldIds.get(car.id);
      const v = cur && r.vehicles.get(cur);
      if (!v || v.driver) continue;
      const want = this.wantId(car);
      if (want === cur) continue;
      r.vehicles.delete(cur);
      v.id = want;
      r.vehicles.set(want, v);
      this.setWorld(car.id, want);
      if (this.town?.lastDriven === cur) this.town.lastDriven = want;
    }
  }

  catalogue() {
    return vehicleCatalogue();
  }
  vehicleCatalogue() {
    return this.catalogue();
  }
  carName(car) {
    return catalogueModel(car.model)?.name ?? vehicleTrim(car.kind, car.id)?.name ?? VEHICLES[car.kind]?.name ?? car.kind;
  }
  vehiclePos(car) {
    if (!car) return null;
    const v = this.veh(car) ?? this.shopVehicle(car);
    if (v) return [v.x, v.z];
    if (car.status === 'shop') {
      const d = this.town?.doors.garage;
      return d ? [d.x, d.z] : null;
    }
    if (car.status === 'impounded') return IMPOUND_LOT.pos.slice();
    if (car.status === 'delivering' && car.drop) return [car.drop[0], car.drop[1]];
    if (car.status === 'garage' && car.home) {
      const home = this.byId.get(car.home);
      if (home?.site) {
        const pose = bayPose(home.site, car.bay ?? 0);
        return [pose.x, pose.z];
      }
      return home?.pos.slice() ?? null;
    }
    return car.pos ? car.pos.slice() : null;
  }
  shopVehicle(car) {
    const bays = this.town?.state.bays ?? [];
    const slot = bays.findIndex((b) => b?.id === car.id);
    return slot >= 0 ? this.r.vehicles.get(this.town.privateId(slot)) ?? null : null;
  }
  publicVehicle(car) {
    const v = this.veh(car) ?? this.shopVehicle(car);
    const driving = !!v && v.driver === 'me';
    const m = catalogueModel(car.model);
    const pos = this.vehiclePos(car);
    return {
      id: car.id, model: car.model, kind: car.kind, name: this.carName(car),
      colour: car.colour, colourName: COLOURS.find((c) => c.value === car.colour)?.name ?? (m?.colours[0].value === car.colour ? 'Factory' : null),
      plate: car.plate, parts: { ...car.parts }, condition: v ? healthOf(v) : car.condition,
      status: driving ? 'driving' : car.status, home: car.status === 'garage' ? car.home : null, bay: car.status === 'garage' ? car.bay : null,
      pos, heading: v ? v.heading : car.heading, personal: this.cars.state.personal === car.id,
      eta: car.status === 'delivering' ? Math.max(0, Math.ceil(((car.eta ?? now()) - now()) / 1000)) : null,
      fee: recoveryFee(car) || null,
      worldId: v?.id ?? null, // roam.vehicles key while it is in the world (a park: alias in a shared room)
    };
  }
  vehicles() {
    return this.cars.list().map((car) => this.publicVehicle(car));
  }
  vehicle(id) {
    const car = this.carOf(id);
    return car ? this.publicVehicle(car) : null;
  }
  personalVehicle() {
    const car = this.cars.personal;
    return car ? this.publicVehicle(car) : null;
  }
  garageResult(result) {
    if (this.panels?.stillOpen() && (result?.then || result === false)) {
      const pending = this.panels.vehicleAction = Promise.resolve(result);
      pending.then(() => { if (this.panels.vehicleAction === pending) this.panels.vehicleAction = null; });
    }
    return result;
  }
  setPersonalVehicle(id) {
    const car = this.carOf(id);
    if (!car) return this.garageResult(false);
    id = car.id;
    if (this.cars.state.personal === id) return true;
    return this.garageResult(afterWrite(this.cars.setPersonal(id), ok => {
      if (ok) this.changed('vehicle', id);
      return ok;
    }));
  }
  garages() {
    return this.ownedList().filter((home) => home.site).map((home) => {
      const cars = Array.from({ length: GARAGE_SPECS[home.site.spec].bays }, () => null);
      for (const car of this.cars.list()) {
        if (car.status === 'garage' && car.home === home.id && car.bay != null && car.bay < cars.length) cars[car.bay] = this.publicVehicle(car);
      }
      return { homeId: home.id, name: home.name, kind: home.garage.kind, bays: cars.length, cars };
    });
  }
  /** Bays taken at a home (by stored records and by any vehicle standing in the bay). */
  freeBay(home, kind, except = null, prefer = -1, cars = this.cars, homes = this.store) {
    const site = home?.site;
    if (!site || (home.market && !homes.owns(home.id))) return -1;
    const spec = GARAGE_SPECS[site.spec];
    if ((VEHICLES[kind]?.length ?? 5) > site.d - 0.3) return -1;
    const taken = new Set();
    for (const car of cars.list()) if (car.id !== except && car.status === 'garage' && car.home === home.id && car.bay != null) taken.add(car.bay);
    for (const v of this.r.vehicles.values()) {
      if ((v.licence ?? v.id) === except || !insideSite(site, v.x, v.z, -0.5)) continue;
      taken.add(bayAt(site, v.x, v.z, 0.5));
    }
    if (prefer >= 0 && !taken.has(prefer)) return prefer;
    let best = -1;
    for (let i = 0; i < spec.bays; i++) {
      if (taken.has(i)) continue;
      if (best < 0 || (prefer >= 0 && Math.abs(i - prefer) < Math.abs(best - prefer))) best = i;
    }
    return best;
  }
  nearestHome(withBay = null, cars = this.cars, homes = this.store) {
    const p = this.r.player;
    let best = null, bestD = Infinity;
    for (const home of this.homes) {
      if (home.market && !homes.owns(home.id)) continue;
      if (withBay && this.freeBay(home, withBay, null, -1, cars, homes) < 0) continue;
      const d = Math.hypot(home.pos[0] - p.x, home.pos[1] - p.z);
      if (d < bestD) { bestD = d; best = home; }
    }
    return best;
  }
  dress(v, car) {
    v.colour = car.colour;
    v.engineTune = car.parts.tune;
    v.tires = car.parts.tires;
    v.brakes = car.parts.brakes;
    v.trimId = car.id;
    v.garageFinish = true;
    v.owned = true;
    v.licence = car.id;
    v.health = (VEHICLES[v.kind].health * car.condition) / 100;
    v.wrecked = v.health <= 0;
    if (car.condition < 100 && car.damage) v.damageZone = { ...car.damage };
    else delete v.damageZone;
  }
  garagePose(car) {
    const home = this.byId.get(car.home);
    if (!home?.site || !this.owns(home.id)) return null;
    if (car.pos && insideSite(home.site, car.pos[0], car.pos[1], 0.2)) return [car.pos[0], car.pos[1], car.heading];
    const pose = bayPose(home.site, car.bay ?? Math.max(0, this.freeBay(home, car.kind, car.id)));
    return [pose.x, pose.z, pose.heading];
  }
  spawn(car, pose = null) {
    const r = this.r;
    if (this.veh(car) || !VEHICLES[car.kind] || car.condition <= 0) return null;
    let p = pose;
    if (!p && car.status === 'garage') p = this.garagePose(car);
    if (!p && (car.status === 'street' || car.status === 'driving') && car.pos) p = [car.pos[0], car.pos[1], car.heading];
    if (!p) return null;
    const id = this.wantId(car);
    if (r.vehicles.has(id)) return null;
    const v = newVehicle(car.kind, [p[0], p[1]], p[2], { id, colour: car.colour });
    this.dress(v, car);
    this.setWorld(car.id, id);
    v.y = this.world.heightAt(v.x, v.z);
    vehicleStep(v, {}, this.world, 1 / 60);
    Object.assign(v, { speed: 0, moved: car.status !== 'garage' });
    r.addVehicle(v);
    this.live.set(car.id, { x: v.x, z: v.z, heading: v.heading, record: car, vehicle: v });
    return v;
  }
  despawn(id) {
    const car = this.carOf(id);
    const v = car ? this.veh(car) : this.r.vehicles.get(id);
    if (!v || v.driver) return false;
    this.r.vehicles.delete(v.id);
    if (car) { this.live.delete(car.id); this.dropWorld(car.id); }
    if (this.town?.lastDriven === v.id) this.town.lastDriven = null;
    return true;
  }
  async purchaseVehicle(model, { colour, parts = [], deliverTo = 'auto' } = {}) {
    const q = quote(model, { colour, parts });
    if (!q.ok) return this.res(false, q.status, q.message);
    const m = q.model;
    const why = this.blocked();
    if (why) return this.res(false, 'unavailable', why);
    if (this.cars.list().length >= MAX_OWNED) return this.res(false, 'full', 'You own ' + MAX_OWNED + ' cars. Sell or lose one first.');
    let home = null, bay = -1, via = 'garage';
    if (typeof deliverTo === 'string' && deliverTo.startsWith('home:')) {
      home = this.byId.get(deliverTo);
      if (!home || !this.owns(home.id)) return this.res(false, 'invalid', 'You do not own that home.');
      bay = this.freeBay(home, m.kind);
      if (bay < 0) return this.res(false, 'full', home.name + ' has no free bay for a ' + m.name + '.');
    } else if (deliverTo === 'curb') {
      if (!m.curbDelivery) return this.res(false, 'invalid', 'Cars over $' + CURB_DELIVERY_MAX + ' are delivered to a garage.');
      via = 'curb';
    } else if (deliverTo === 'auto') {
      home = this.nearestHome(m.kind);
      if (home) bay = this.freeBay(home, m.kind);
      else if (m.curbDelivery) via = 'curb';
      else return this.res(false, 'full', 'No free garage bay. Buy a home with a garage, or choose a car under $' + CURB_DELIVERY_MAX + ' for curb delivery.');
    } else return this.res(false, 'invalid', 'Choose a garage or the curb.');
    const car = newRecord(m, { colour: q.colour, parts: q.parts, token: token(), now: now() });
    if (via === 'garage') Object.assign(car, { status: 'garage', home: home.id, bay, via: 'garage' });
    else {
      const target = this.nearestHome();
      Object.assign(car, { status: 'delivering', via: 'curb', eta: now() + CURB_ETA, home: target?.id ?? null });
    }
    const outcome = await this.pay(q.total, (cars, homes) => {
      if (this.blocked()) return false;
      if (car.home && this.byId.get(car.home)?.market && !homes.owns(car.home)) return false;
      if (via === 'garage' && this.freeBay(home, m.kind, null, bay, cars, homes) !== bay) return false;
      return cars.add(car);
    }, VEHICLES_KEY);
    if (outcome !== 'paid') return this.res(false, outcome, outcome === 'unaffordable' ? 'You need $' + q.total + ' for this order.' : 'The order did not go through.');
    const saved = this.cars.get(car.id);
    if (saved.status === 'garage') this.spawn(saved);
    this.changed('vehicle', car.id);
    this.hud.toast(m.name + ' bought · $' + q.total, 'good');
    const message = via === 'garage'
      ? 'Your ' + m.name + ' is parked in bay ' + (bay + 1) + ' at ' + home.name + '.'
      : 'A flatbed is bringing your ' + m.name + ' to ' + (saved.home ? 'the curb outside ' + this.byId.get(saved.home).name : 'the curb near you') + ' in about ' + CURB_ETA / 1000 + ' seconds.';
    return this.res(true, 'purchased', message, { vehicle: this.publicVehicle(saved), total: q.total });
  }
  requestDelivery(id) {
    const car = this.carOf(id);
    if (!car) return this.res(false, 'missing', 'That car is not yours.');
    id = car.id;
    if (car.status === 'destroyed' || car.status === 'impounded') return this.res(false, 'unavailable', 'Recover this car first ($' + recoveryFee(car) + ').');
    if (car.status === 'shop') return this.res(false, 'unavailable', 'This car is in a bay at the Prenger’s workshop. Take it out there.');
    if (car.status === 'delivering') return this.res(false, 'scheduled', 'Already on its way.', { eta: this.publicVehicle(car).eta });
    const v = this.veh(car);
    if (v?.driver) return this.res(false, 'unavailable', 'You are driving it.');
    if (this.r.player.mode === 'golf') return this.res(false, 'unavailable', 'Finish your round first.');
    const saved = this.updateLive(car, { status: 'delivering', via: 'mechanic', eta: now() + MECHANIC_ETA, home: null, bay: null, drop: null },
      () => !this.veh(car)?.driver && this.r.player.mode !== 'golf');
    return this.garageResult(afterWrite(saved, ok => {
      if (!ok) return this.res(false, 'unavailable', 'Delivery could not be scheduled.');
      if (v) this.despawn(id);
      this.changed('delivery', id);
      return this.res(true, 'scheduled', 'Mechanic here. I’ll bring your ' + this.carName(car) + ' round to you. Give me thirty seconds.', { eta: MECHANIC_ETA / 1000 });
    }));
  }
  async recoverVehicle(id) {
    const car = this.carOf(id);
    if (!car) return this.res(false, 'missing', 'That car is not yours.');
    id = car.id;
    if (car.status !== 'destroyed' && car.status !== 'impounded') return this.res(false, 'invalid', 'This car does not need recovering.');
    const fee = recoveryFee(car);
    const home = this.nearestHome(car.kind);
    const bay = home ? this.freeBay(home, car.kind) : -1;
    const patch = bay >= 0
      ? { status: 'garage', home: home.id, bay, pos: null, condition: 100, damage: null, eta: null, via: 'garage' }
      : { status: 'delivering', via: 'mechanic', eta: now() + MECHANIC_ETA, home: null, bay: null, condition: 100, damage: null, drop: null };
    const was = car.status;
    const outcome = await this.pay(fee, (cars, homes) => {
      const current = cars.get(id);
      if (current?.status !== was || recoveryFee(current) !== fee) return false;
      if (bay >= 0 && this.freeBay(home, current.kind, id, bay, cars, homes) !== bay) return false;
      return cars.update(id, patch);
    }, VEHICLES_KEY);
    if (outcome !== 'paid') return this.res(false, outcome, outcome === 'unaffordable' ? 'The fee is $' + fee + '.' : 'Recovery failed.', { fee });
    this.despawn(id);
    const saved = this.cars.get(id);
    if (saved.status === 'garage') this.spawn(saved);
    this.changed('vehicle', id);
    const where = saved.status === 'garage' ? 'It is waiting at ' + home.name + '.' : 'A mechanic will drop it near you shortly.';
    return this.res(true, 'recovered', (was === 'impounded' ? 'Impound release paid. ' : 'Insurance claim paid. ') + where, { fee, vehicle: this.publicVehicle(saved) });
  }
  impoundVehicle(id, { reason = '' } = {}) {
    const car = this.carOf(id);
    if (!car) return this.res(false, 'missing', 'Unknown vehicle.');
    id = car.id;
    if (['impounded', 'destroyed', 'shop'].includes(car.status)) return this.res(false, 'invalid', 'This car cannot be towed now.');
    const v = this.veh(car);
    if (v?.driver) return this.res(false, 'unavailable', 'Someone is in the car.');
    const saved = this.updateLive(car, { status: 'impounded', home: null, bay: null, pos: IMPOUND_LOT.pos.slice(), eta: null },
      () => !this.veh(car)?.driver);
    return afterWrite(saved, ok => {
      if (!ok) return this.res(false, 'unavailable', 'That car could not be towed.');
      if (v) this.despawn(id);
      this.changed('vehicle', id);
      this.hud.showNotice('Your ' + this.carName(car) + ' was towed to the ' + IMPOUND_LOT.name + (reason ? ' · ' + reason : ''), 5);
      return this.res(true, 'impounded', 'Towed to the ' + IMPOUND_LOT.name + '. Release fee $' + recoveryFee({ status: 'impounded' }) + '.');
    });
  }

  // ---------- parking, tracking and Prenger's ----------

  siteHomeAt(x, z) {
    for (const home of this.homes) if (home.site && this.owns(home.id) && insideSite(home.site, x, z, -0.4)) return home;
    return null;
  }
  onEnter(e) {
    if (e?.vehicleId) {
      const car = this.carOf(e.vehicleId);
      const v = car && this.veh(car);
      if (v && this.live && !this.live.has(car.id)) this.live.set(car.id, { x: v.x, z: v.z, heading: v.heading, record: car, vehicle: v });
      if (car && car.status === 'garage') this.dirty = true;
      return;
    }
    const inside = this.r.inside;
    if (e?.building != null && inside?.layout?.home) {
      this.dressInterior();
      const home = this.byId.get(inside.layout.home);
      this.hud.showNotice((home?.name ?? 'Home') + ' · bed saves the game · wardrobe · gun safe', 6);
    }
  }
  onExit(e) {
    if (!e?.vehicleId) return;
    const r = this.r;
    const v = r.vehicles.get(e.vehicleId);
    if (!v || v.kind === 'heli') return;
    const home = this.siteHomeAt(v.x, v.z);
    const car = this.carOf(v.id);
    const last = this.live?.get(this.byWorld.get(v.id) ?? v.id)?.record;
    if (last && !sameCar(car, last)) {
      const check = this.recheckIdle([this.observeCar(last)]);
      return afterWrite(check, () => false);
    }
    if (!home) {
      if (car) {
        const saved = this.updateLive(car, { status: v.wrecked ? 'destroyed' : 'street', home: null, bay: null, pos: [v.x, v.z], heading: v.heading, condition: healthOf(v), damage: v.damageZone ?? null },
          () => !v.driver && this.veh(car) === v && ['garage', 'street', 'driving'].includes(car.status));
        return afterWrite(saved, ok => {
          if (!ok) { this.dirty = true; return; }
          this.changed('vehicle', car.id);
        });
      }
      return;
    }
    if (v.wrecked) return;
    return this.keepAtHome(v, home, car);
  }
  /** Keep a car that stopped in one of your garages. */
  async keepAtHome(v, home, car) {
    const r = this.r;
    const { id: old, kind, licence: previousLicence, trimId } = v;
    // Parking an existing home car preserves its world id. Claiming any
    // other vehicle would leave its old id on the host and other clients.
    const net = r.net;
    const needsTransfer = !car || car.status === 'shop' || old.startsWith('garage:');
    const roomBlocked = () => needsTransfer && (r.net !== net || r.net != null);
    const explain = () => {
      if (progressStatus(this.store.storage) === 'ready')
        this.hud.showNotice(roomGarageNotice(r) || 'The connection changed. Park again in solo play.', 5);
    };
    if (roomBlocked()) { explain(); return; }
    // Checked-out bikes use park: ids, so consult the actual issued slot.
    const slot = this.town?.slotFor?.(old) ?? -1;
    const shop = slot >= 0 ? this.town.state.bays[slot] : null;
    const source = shop?.id;
    const observed = car && this.observeCar(car);
    const prefer = bayAt(home.site, v.x, v.z, 0.5);
    const parked = () => !roomBlocked() && !v.driver && !v.wrecked && !v.burnt && !v.remote && !v.foreignOwner && !v.ghostOf
      && v.id === old && v.kind === kind && v.licence === previousLicence && v.trimId === trimId
      && r.vehicles.get(old) === v && prefer >= 0 && bayAt(home.site, v.x, v.z, 0.5) === prefer
      && (!shop || (this.town.issued.get(slot) === v && this.town.lastDriven === old && Math.abs(v.speed ?? 0) < 2));
    const available = () => {
      if (!parked() || (this.town?.slotFor?.(old) ?? -1) !== slot) return false;
      if (shop) {
        const bay = this.town.state.bays[slot];
        return !car && bay?.id === source && bay.kind === kind && this.town.privateId(slot, 'p1') === old
          && trimId === source && (previousLicence == null || previousLicence === source);
      }
      if (old.startsWith('garage:') || slot >= 0) return false;
      if (car) return ['garage', 'street', 'driving'].includes(car.status) && this.carOf(old)?.id === car.id && this.veh(car) === v;
      return !previousLicence && !v.garageFinish && !this.carOf(old);
    };
    if (!available()) return;
    if (this.freeBay(home, v.kind, car?.id ?? v.licence ?? old, prefer) < 0) {
      this.hud.showNotice('Your ' + home.garage.label.toLowerCase() + ' is full.', 4);
      return;
    }
    if (!car && !this.cars.get(shop?.id) && this.cars.list().length >= MAX_OWNED) {
      this.hud.showNotice('You own ' + MAX_OWNED + ' cars already.', 4);
      return;
    }
    if (!car && !shop && !this.catalogue().some((m) => m.kind === v.kind)) {
      this.hud.showNotice('This vehicle cannot be kept at home.', 3);
      return;
    }
    const trim = vehicleTrim(v.kind, v.trimId ?? v.id);
    const model = trim === VESPER ? 'vesper' : trim === PIONEER ? 'crawler' : v.kind;
    const id = car?.id ?? (validLicence(source) ? source : licence(model, token()));
    const park = (cars, homes, town) => {
      if (!available()) return false;
      const bay = this.freeBay(home, v.kind, car?.id ?? v.licence ?? old, prefer, cars, homes);
      if (bay < 0) return false;
      const known = cars.get(id);
      const parking = { status: 'garage', home: home.id, bay, slot: null, pos: [v.x, v.z], heading: v.heading,
        condition: healthOf(v), damage: v.damageZone ? { ...v.damageZone } : null };
      if (car) return cars.update(id, parking);
      const current = town?.bays[slot];
      if (shop) {
        if (current?.id !== source || current.kind !== v.kind || this.veh({ id })
          || this.wallet.pendingCar?.(slot) || (known && (known.kind !== v.kind || known.status !== 'shop'
            || (known.slot != null && known.slot !== slot))))
          return false;
      } else if (known) return false;
      const record = readRecord({
        ...known, id, kind: v.kind, model, colour: current?.colour ?? v.colour ?? 0x8a8f94,
        parts: { tune: !!(current?.tune ?? v.engineTune), brakes: !!(current?.brakes ?? v.brakes), tires: !!(current?.tires ?? v.tires) },
        ...parking, price: known?.price ?? catalogueModel(model)?.price ?? 0,
        purchased: known?.purchased ?? now(), plate: known?.plate ?? plateFor(id),
      });
      if (!record || !(known ? cars.update(id, record) : cars.add(record))) return false;
      return !shop || townAction(town, this.wallet.cash, { type: 'release', slot, id: source }).status === 'released';
    };
    const retire = () => {
      if (!parked()) return;
      if (shop) {
        this.town.issued.delete(slot);
        r.vehicles.delete(old);
        r.mapClock = 0;
      } else {
        this.town?.depositVehicle(old); // a town car returns to its space; a traffic car retires
        if (r.vehicles.get(old) === v) r.vehicles.delete(old);
      }
      const saved = this.cars.get(id);
      v.id = id;
      this.dress(v, saved);
      v.moved = false;
      r.vehicles.set(id, v);
      this.setWorld(id, id);
      if (this.town?.lastDriven === old) this.town.lastDriven = id;
      this.live.set(id, { x: v.x, z: v.z, heading: v.heading, record: saved, vehicle: v });
      this.bayKey = '';
    };
    // A workshop release changes the wallet itself. Ordinary parking just
    // depends on the exact owner list and does not need a cash operation.
    const parkAtHome = (cars, checks) => {
      if (this.cars.storage !== this.store.storage) return false;
      const homes = stageHomes(this.store);
      if (!homes) return false;
      checks.push([HOMES_KEY, homes.expected, homes.expected]);
      return park(cars, homes.draft);
    };
    const action = shop ? this.settle((cars, homes, town) => park(cars, homes, town) ? 0 : 'unavailable',
      VEHICLES_KEY, false, { available, retire })
      : observed ? this.editObserved(observed, parkAtHome) : this.cars.edit(parkAtHome);
    const result = action?.then ? await action : action;
    if (progressStatus(this.store.storage) !== 'ready') return;
    if (shop ? result !== 'paid' : result !== true) {
      if (roomBlocked()) explain();
      return;
    }
    if (!shop && !available()) return;
    if (car) {
      v.moved = false;
      this.changed('vehicle', id);
      this.hud.showNotice(this.carName(car) + ' stored · ' + home.name, 3);
      return;
    }
    if (!shop) retire();
    if (this.veh({ id }) !== v) return;
    this.changed('vehicle', id);
    this.hud.toast(this.carName(this.cars.get(id)) + ' is yours · stored at ' + home.name, 'good');
  }
  syncShop(force = false) {
    if (this.syncingShop) return this.syncingShop;
    if (this.wallet.storage !== this.cars.storage && !this.cars.memoryOnly) return false;
    const bays = this.town?.state.bays ?? [];
    const outside = current => {
      const ids = new Set();
      current.forEach((car, slot) => {
        if (!car || !this.town) return;
        const issued = this.town.issued?.get(slot);
        const v = this.r.vehicles.get(issued?.id ?? this.town.privateId(slot));
        if (v && (v.trimId ?? this.town.state.bays[slot]?.id) === car.id) ids.add(car.id);
      });
      return ids;
    };
    const key = (current, ids) => JSON.stringify(current) + '|' + [...ids].join(',');
    if (!force && key(bays, outside(bays)) === this.bayKey) {
      try {
        if (this.cars.memoryOnly || verifiedRaw(this.cars.storage, WALLET_KEY) === this.bayWallet) return false;
      } catch { return false; }
    }
    this.bayKey = '';
    let refreshed, previous;
    const result = this.cars.syncBays(bays, (current, raw) => {
      if (raw !== undefined && this.wallet.raw !== raw) {
        // Refresh privately. A dropped fleet write must not change the
        // workshop shown by this tab, and a later payment takes precedence.
        previous = this.wallet.raw;
        const wallet = new LocalWallet(this.wallet.storage);
        if (wallet.raw !== raw) throw new Error('Workshop changed');
        refreshed = { raw, cash: wallet.cash, readyAt: wallet.readyAt, town: wallet.town };
      }
      return outside(current);
    }, (current, ids, changed, raw) => {
      if (refreshed && this.wallet.raw === previous) Object.assign(this.wallet, refreshed);
      this.bayKey = key(current, ids);
      this.bayWallet = raw;
      // A checked-in car leaves the street only after verified persistence.
      for (const bay of current) {
        const v = bay && this.veh({ id: bay.id });
        if (v?.owned && !v.driver) this.despawn(bay.id);
      }
      if (changed) this.changed('vehicle', null);
    });
    if (!result?.then) return result;
    this.syncingShop = result.finally(() => { this.syncingShop = null; });
    return this.syncingShop;
  }
  /** Remove the occupants' cars parked on the drives and inside the garages of listed homes. */
  clearDriveways() {
    for (const home of this.homes) this.clearDriveway(home);
  }
  clearDriveway(home) {
    const r = this.r;
    for (const v of [...r.vehicles.values()]) {
      if (!v.id.startsWith('park:') || v.driver || v.licence || v.foreignOwner) continue;
      const own = carHouse(r.world?.course, Number(v.id.slice(5))) === home.buildingId;
      if (own || (home.site && insideSite(home.site, v.x, v.z, -2))) r.vehicles.delete(v.id);
    }
  }
  flush(force = false) {
    if (!this.dirty && !force) return true;
    this.dirty = false;
    // A sale may publish records while this request waits, before its
    // despawn/respawn runs. Bind each pose to the car it came from.
    const observed = new Map();
    for (const car of this.cars.list()) {
      const source = this.observeCar(car);
      if (source.v) observed.set(car.id, source);
    }
    const written = [], stale = [];
    const saved = this.cars.edit(draft => {
      for (const [id, source] of observed) {
        const { v } = source;
        const car = draft.get(id);
        // Leave a newer record untouched, including when this page still
        // has the previous car in its world. Other cars can save normally.
        if (!source.matches(car)) { stale.push(source); continue; }
        if (!['garage', 'street', 'driving'].includes(car.status) || v.wrecked || v.burnt) continue;
        const condition = healthOf(v);
        const status = v.driver === 'me' ? 'driving' : car.status === 'garage' && this.siteHomeAt(v.x, v.z)?.id === car.home ? 'garage' : 'street';
        if (Math.hypot((car.pos?.[0] ?? Infinity) - v.x, (car.pos?.[1] ?? Infinity) - v.z) > 0.3 || car.condition !== condition || car.status !== status) {
          const next = readRecord({ ...car, pos: [v.x, v.z], heading: v.heading, condition, status, damage: v.damageZone ?? null,
            ...(status === 'garage' ? {} : { home: null, bay: null }) });
          if (!next) return false;
          Object.assign(car, next);
          written.push(source);
        }
      }
      return true;
    }, draft => {
      for (const source of written) source.published(draft);
      for (const source of stale) this.reconcileCar(source);
    });
    return afterWrite(saved, ok => {
      if (!ok) this.dirty = true;
      return ok && (!observed.size || stale.length < observed.size);
    });
  }
  track() {
    const r = this.r;
    const p = r.player;
    const stale = [];
    for (const [id, live] of this.live) {
      const car = this.cars.get(id);
      if (live.record && car !== live.record && !sameCar(car, live.record)) stale.push(this.observeCar(live.record));
    }
    for (const car of this.cars.list()) {
      if (stale.some(source => source.record.id === car.id)) continue;
      const v = this.veh(car);
      if (!v) {
        if (this.live.has(car.id) && ['garage', 'street', 'driving'].includes(car.status)) {
          // Gone from the world without being stored anywhere: it was towed.
          const saved = this.updateLive(car, { status: 'impounded', home: null, bay: null, pos: IMPOUND_LOT.pos.slice() },
            () => !this.veh(car) && this.live.has(car.id));
          afterWrite(saved, ok => {
            if (!ok) return;
            this.live.delete(car.id);
            this.dropWorld(car.id);
            this.changed('vehicle', car.id);
          });
        }
        continue;
      }
      if ((v.wrecked || v.burnt) && ['garage', 'street', 'driving'].includes(car.status)) {
        const saved = this.updateLive(car, { status: 'destroyed', condition: 0, pos: [v.x, v.z], home: null, bay: null },
          () => this.veh(car) === v && (v.wrecked || v.burnt));
        afterWrite(saved, ok => {
          if (!ok) return;
          this.hud.showNotice('Your ' + this.carName(car) + ' was destroyed. Your insurer can replace it for $' + recoveryFee({ ...car, status: 'destroyed' }) + '.', 6);
          this.changed('vehicle', car.id);
        });
        continue;
      }
      if (car.status === 'destroyed') {
        if (Math.hypot(v.x - p.x, v.z - p.z) > 220 && !v.driver) { r.vehicles.delete(v.id); this.live.delete(car.id); this.dropWorld(car.id); }
        continue;
      }
      const last = this.live.get(car.id);
      if (!last || Math.hypot(last.x - v.x, last.z - v.z) > 0.3 || v.driver) {
        this.live.set(car.id, { x: v.x, z: v.z, heading: v.heading, record: last?.record ?? car, vehicle: last?.vehicle ?? v });
        this.dirty = true;
      }
    }
    if (stale.length) return this.recheckIdle(stale);
  }

  // ---------- deliveries ----------

  roadSpot(x, z, kind, reach = 200, reserved = []) {
    const r = this.r;
    const half = (VEHICLES[kind]?.length ?? 5) / 2 + 0.4;
    const blocked = (px, pz) => r.env.blocked(px, pz, 1.2) || this.world.waterAt(px, pz) || this.inGarage(px, pz, 1)
      || [...r.vehicles.values(), ...r.systems.traffic.cars, ...reserved].some((o) => Math.hypot(o.x - px, o.z - pz) < half + 2.6);
    const spot = nearestRoadSpot(r.course.roads, x, z, blocked, reach);
    return spot && !blocked(spot[0], spot[1]) ? spot : null;
  }
  dropFor(car) {
    const p = this.r.player;
    const home = car.via === 'curb' && car.home ? this.byId.get(car.home) : null;
    if (home) {
      const spot = this.roadSpot(home.pos[0], home.pos[1], car.kind, 80);
      if (spot) return spot;
    }
    const yaw = this.r.cam?.yaw ?? p.heading;
    for (const back of [24, 34, 16, 46]) {
      const spot = this.roadSpot(p.x - Math.sin(yaw) * back, p.z + Math.cos(yaw) * back, car.kind, 120);
      if (spot && Math.hypot(spot[0] - p.x, spot[1] - p.z) > 8) return spot;
    }
    return null;
  }
  deliveries() {
    if (this.r.player.mode === 'golf') return;
    for (const car of this.cars.list()) {
      if (car.status !== 'delivering' || (car.eta ?? 0) > now() || this.scene?.car === car.id || this.loadingTruck === car.id) continue;
      const drop = this.dropFor(car);
      if (!drop) { this.cars.update(car.id, { eta: now() + 5000 }, current => sameCar(current, car)); continue; }
      const p = this.r.player;
      if (car.via === 'curb' && !this.scene && !this.loadingTruck && Math.hypot(drop[0] - p.x, drop[1] - p.z) < 170 && p.mode !== 'interior') {
        if (this.startTruck(car, drop)) continue;
      }
      this.arrive(car.id, drop);
    }
  }
  arrive(id, drop) {
    // The truck can outlive the original curb destination. A sale in
    // another tab must not redirect its old drop to a refreshed delivery.
    const car = this.scene?.car === id ? this.scene.record : this.cars.get(id);
    if (car?.status !== 'delivering') return false;
    const saved = this.cars.update(id, { status: 'street', pos: [drop[0], drop[1]], heading: drop[2], eta: null, drop: null, home: null, bay: null },
      current => sameCar(current, car) && !this.veh(car));
    return afterWrite(saved, ok => {
      if (!ok) return false;
      const v = this.spawn(this.cars.get(id), drop);
      if (v) v.moved = true;
      this.changed('delivery', id);
      this.hud.toast(this.carName(car) + (car.via === 'curb' ? ' delivered to the curb' : ' dropped off nearby'), 'good');
      return true;
    });
  }
  /** A box truck brings the car down the street, stops at the curb, and drives on. */
  startTruck(car, drop) {
    const path = truckPath(this.r.course.roads, drop);
    if (!path) return false;
    this.loadingTruck = car.id;
    const record = readRecord({ ...car, drop: [drop[0], drop[1], drop[2]] });
    const saved = this.cars.update(car.id, { drop: record.drop }, current => sameCar(current, car) && !this.veh(car));
    afterWrite(saved, ok => {
      this.loadingTruck = null;
      if (!ok || this.scene || !sameCar(this.cars.get(car.id), record)) return;
      const truck = newVehicle('truck', path.at(path.from), 0, { id: TRUCK_ID, colour: 0xe9e6dc });
      Object.assign(truck, { driver: 'npc', moved: false, lights: true });
      this.scene = { car: car.id, record, drop, path, truck, t: 0, phase: 'in', s: path.from };
      this.r.addVehicle(truck);
      this.hud.showNotice('Your delivery is pulling up', 3);
    });
    return true;
  }
  stepScene(dt) {
    const sc = this.scene;
    if (!sc) return;
    const { path, truck } = sc;
    sc.t += dt;
    let s;
    if (sc.phase === 'in') {
      const k = Math.min(1, sc.t / path.inTime);
      s = path.from + (path.stop - path.from) * (1 - (1 - k) * (1 - k));
      if (k >= 1) { sc.phase = 'unload'; sc.t = 0; }
    } else if (sc.phase === 'unload') {
      s = path.stop;
      if (sc.t > 1.6 && !sc.dropped) { sc.dropped = true; this.arrive(sc.car, sc.drop); }
      if (sc.t > 4) { sc.phase = 'out'; sc.t = 0; }
    } else {
      const k = Math.min(1, sc.t / path.outTime);
      s = path.stop + (path.to - path.stop) * k * k;
      if (k >= 1) {
        this.r.vehicles.delete(TRUCK_ID);
        this.scene = null;
        return;
      }
    }
    const [x, z] = path.at(s);
    const [x2, z2] = path.at(s + path.dir * 0.5);
    truck.speed = Math.abs(s - sc.s) / Math.max(dt, 1e-3);
    sc.s = s;
    truck.x = x;
    truck.z = z;
    truck.heading = Math.atan2(x2 - x, -(z2 - z));
    truck.y = this.world.heightAt(x, z);
    truck.pitch = truck.roll = truck.steer = 0;
  }

  // ---------- respawn and map ----------

  onRespawn(e) {
    if (e?.reason !== 'down') return;
    const id = this.spawnHome();
    const home = id && this.byId.get(id);
    const d = home && this.r.doorById.get(home.buildingId);
    if (!d?.exit) return;
    // After every other respawn handler (fees, police) has run.
    Promise.resolve().then(() => {
      const r = this.r;
      if (r.player.mode !== 'foot' || !r.respawnAt([d.exit[0], d.exit[1], d.exit[2]], 'home')) return;
      if (r.enterInterior(home.type === 'loft' ? this.loftBuilding(home) : home.building)) this.hud.showNotice('You came to at ' + home.name, 5);
    });
  }
  personalPos() {
    const car = this.cars.personal;
    if (!car) return null;
    const v = this.veh(car);
    if (v?.driver === 'me') return null;
    return this.vehiclePos(car);
  }
  refreshMarks() {
    this.lamplit();
    const marks = this.hud?.marks;
    if (!marks) return;
    for (const m of this.markSet) {
      const i = marks.indexOf(m);
      if (i >= 0) marks.splice(i, 1);
    }
    this.markSet.clear();
    const add = (m) => { marks.push(m); this.markSet.add(m); };
    const p = this.r.player;
    for (const home of this.homes) {
      if (this.owns(home.id)) add({ pos: home.pos, kind: 'home', colour: '#8fd694', mark: 'H', priority: 2 });
      else if (home.market && Math.hypot(home.pos[0] - p.x, home.pos[1] - p.z) < 300) add({ pos: home.pos, kind: 'listing', colour: '#e9c46a', mark: '$' });
    }
    for (const biz of this.businesses) {
      if (this.store.ownsBusiness(biz.id)) add({ pos: biz.pos, kind: 'business', colour: '#f4a261', mark: 'B', priority: 2 });
      else if (Math.hypot(biz.pos[0] - p.x, biz.pos[1] - p.z) < 400) add({ pos: biz.pos, kind: 'listing', colour: '#e9c46a', mark: '$' });
    }
    const pos = this.personalPos();
    if (pos) add({ pos, kind: 'car', colour: '#7cc4ff', mark: 'C', priority: 2 });
  }

  // ---------- decor ----------

  /** What can be changed in a home and what each costs: furniture style, wall paint, flooring, garage floor. */
  decorOptions(homeId) {
    const home = this.byId.get(homeId);
    if (!home || !this.owns(homeId)) return null;
    const cur = this.store.decor(homeId);
    const style = styleOf(home.type, cur);
    return {
      homeId, current: { ...cur, style },
      styles: Object.entries(STYLES).map(([id, st]) => ({ id, name: st.name, price: st.price, current: id === style })),
      walls: WALL_PAINTS.map((w, index) => ({ index, name: w.name, colour: w.value, price: DECOR_PRICES.wall, current: cur.wall === index })),
      floors: FLOORINGS.map((f, index) => ({ index, name: f.name, colour: f.living[0], price: DECOR_PRICES.floor, current: cur.floor === index })),
      garageFloors: home.site && GARAGE_SPECS[home.site.spec].kind !== 'stall'
        ? GARAGE_FLOORS.map((g, index) => ({ index, name: g.name, colour: g.value, price: DECOR_PRICES.garageFloor, current: (cur.garageFloor ?? 0) === index }))
        : [],
    };
  }
  /** Buy a change: patch {style?, wall?, floor?, garageFloor?}. You see it at once if you are home. */
  async setDecor(homeId, patch = {}) {
    const home = this.byId.get(homeId);
    if (!home || !this.owns(homeId)) return this.res(false, 'invalid', 'You do not own that home.');
    const cur = this.store.decor(homeId);
    const { total, decor } = decorCost(cur, patch);
    if (JSON.stringify(decor) === JSON.stringify(cur)) return this.res(false, 'unchanged', 'That is how it looks already.');
    const outcome = await this.pay(total, homes => {
      if (JSON.stringify(homes.decor(homeId)) !== JSON.stringify(cur)) return false;
      if (!home.market && !homes.owns(homeId) && !homes.addOwned(homeId)) return false;
      return homes.setDecor(homeId, decor);
    });
    if (outcome !== 'paid') return this.res(false, outcome, outcome === 'unaffordable' ? 'That costs $' + total + '.' : 'The decorators could not come.');
    try { this.refreshInterior(homeId); } catch (error) { console.warn('Home refresh failed', error); }
    this.scenery?.rebuild(homeId);
    this.changed('decor', homeId);
    this.r.sfx?.('pickup');
    return this.res(true, 'decorated', 'Done · $' + total + '.', { total, decor: this.decorOptions(homeId).current });
  }
  garageFloor(homeId) {
    const i = this.store.state.decor[homeId]?.garageFloor;
    return i == null ? null : GARAGE_FLOORS[i];
  }

  // ---------- businesses ----------

  findBusinesses(course) {
    const out = [];
    const buildings = course?.buildings ?? [];
    for (const row of BUSINESSES) {
      let b = buildings.find((x) => x.id === row.building);
      if (!b) {
        let best = 60;
        for (const x of buildings) {
          if (x.kind !== row.kind || !x.poly?.length) continue;
          const [cx, cz] = x.poly.reduce((a, q) => [a[0] + q[0] / x.poly.length, a[1] + q[1] / x.poly.length], [0, 0]);
          const d = Math.hypot(cx - row.near[0], cz - row.near[1]);
          if (d < best) { best = d; b = x; }
        }
      }
      if (!b) continue;
      const pos = b.poly?.length ? b.poly.reduce((a, q) => [a[0] + q[0] / b.poly.length, a[1] + q[1] / b.poly.length], [0, 0]) : row.near.slice();
      const type = BUSINESS_TYPES[row.type];
      out.push({ ...row, id: businessId(row.id), buildingId: b.id, building: b, pos, typeLabel: type.label, earns: type.earns, staff: type.staff, door: b.id === row.building ? row.door?.slice() ?? null : null });
    }
    return out;
  }
  bizDoor(biz) {
    if (biz.door) return biz.door;
    const d = this.r.doorById?.get(biz.buildingId);
    if (d) {
      // Beside the entrance, so the door itself still lets you in.
      const rx = Math.cos(d.heading ?? 0), rz = Math.sin(d.heading ?? 0);
      for (const k of [1.9, -1.9, 2.6, -2.6, 0]) {
        const x = d.x + rx * k, z = d.z + rz * k;
        if (!this.r.env.blocked(x, z, 0.4)) { biz.door = [x, z]; break; }
      }
    } else {
      const road = nearestRoadSpot(this.r.course.roads, biz.pos[0], biz.pos[1], () => false, 60);
      if (road) {
        // The building's side facing the road.
        const dx = road[0] - biz.pos[0], dz = road[1] - biz.pos[1], len = Math.hypot(dx, dz) || 1;
        for (let k = 2; k < len; k += 0.5) {
          const x = biz.pos[0] + (dx / len) * k, z = biz.pos[1] + (dz / len) * k;
          if (!this.r.env.blocked(x, z, 0.4)) { biz.door = [x, z]; break; }
        }
      }
    }
    return biz.door;
  }
  publicBusiness(biz) {
    const own = this.store.ownsBusiness(biz.id);
    const st = own ? this.store.business(biz.id) : null;
    return {
      id: biz.id, buildingId: biz.buildingId, name: biz.name, type: biz.type, typeLabel: biz.typeLabel, street: biz.street,
      price: biz.price, incomePerDay: biz.income, dayMinutes: 16, paybackDays: paybackDays(biz), safeCap: safeCap(biz),
      sqft: biz.sqft, built: biz.built, blurb: biz.blurb, earns: biz.earns, staff: biz.staff, pos: biz.pos.slice(),
      status: own ? 'owned' : 'for-sale', safe: st ? st.cash : 0,
    };
  }
  businessList() {
    return this.businesses.map((biz) => this.publicBusiness(biz));
  }
  business(id) {
    const biz = this.bizById.get(id);
    return biz ? this.publicBusiness(biz) : null;
  }
  async buyBusiness(id) {
    const biz = this.bizById.get(id);
    if (!biz) return this.res(false, 'missing', 'That business is not for sale.');
    if (this.store.ownsBusiness(id)) return this.res(false, 'owned', 'You already own it.', { business: this.publicBusiness(biz) });
    const why = this.blocked();
    if (why) return this.res(false, 'unavailable', why);
    const outcome = await this.pay(biz.price, homes => !this.blocked() && homes.addBusiness(id, now()));
    if (outcome !== 'paid') return this.res(false, outcome, outcome === 'unaffordable' ? 'You need $' + biz.price + ' to buy it.' : 'That business is not available.');
    this.r.sfx?.('pickup');
    this.hud.toast(biz.name + ' · yours', 'good');
    this.changed('business', id);
    return this.res(true, 'purchased', biz.name + ' is yours. It earns about $' + biz.income + ' a game day; collect the takings at the door.', { business: this.publicBusiness(biz) });
  }
  /** Take the takings out of the safe. You have to be at the business (or pass {remote: true} for a phone transfer with a 10% fee). */
  async collectBusiness(id, { remote = false } = {}) {
    const biz = this.bizById.get(id);
    if (!biz || !this.store.ownsBusiness(id)) return this.res(false, 'missing', 'You do not own that business.');
    let here, paid;
    const outcome = await this.settle(homes => {
      const door = this.bizDoor(biz);
      const p = this.r.player;
      here = door && p.mode === 'foot' && Math.hypot(door[0] - p.x, door[1] - p.z) < 25;
      if (!here && !remote) return 'away';
      const safe = homes.business(id);
      if (!safe) return 'missing';
      if (safe.cash <= 0) return 'empty';
      paid = here ? safe.cash : Math.floor(safe.cash * 0.9);
      if (!paid) return 'fee';
      if (paid > MAX_CASH - this.wallet.cash) return 'full';
      return homes.updateBusiness(id, () => ({ cash: 0 })) ? paid : 'unavailable';
    });
    if (outcome === 'away') return this.res(false, 'unavailable', 'Go to ' + biz.name + ' to collect.');
    if (outcome === 'missing') return this.res(false, 'missing', 'You do not own that business.');
    if (outcome === 'empty') return this.res(false, 'empty', 'The safe is empty.');
    if (outcome === 'fee') return this.res(false, 'unavailable', 'Collect at the door or wait for more takings.');
    if (outcome === 'full') return this.res(false, 'full', 'Make room in your wallet for the takings.');
    if (outcome !== 'paid') return this.res(false, 'unavailable', 'Try again.');
    this.r.sfx?.('pickup');
    this.changed('business', id);
    return this.res(true, 'collected', '$' + paid + ' collected from ' + biz.name + (here ? '.' : ' (10% transfer fee).'), { amount: paid });
  }
  stepBusinesses(dt) {
    this.bizClock += dt;
    if (this.bizClock < BIZ_STEP || this.bizPending) return;
    const step = this.bizClock;
    this.bizClock = 0;
    if (!this.businesses.some(biz => this.store.ownsBusiness(biz.id))) return;
    // Queue elapsed time, never a computed balance. Refresh all safes together
    // after any earlier collection and write them under the same wallet lock.
    const saved = this.store.edit(homes => {
      let any = false;
      for (const biz of this.businesses) {
        if (homes.updateBusiness(biz.id, cur => accrue(cur, biz, step))) any = true;
      }
      return any;
    });
    this.bizPending = !!saved?.then;
    return afterWrite(saved, changed => {
      this.bizPending = false;
      if (changed && progressStatus(this.store.storage) === 'ready') {
        for (const fn of this.listeners) { try { fn({ kind: 'business', id: null }); } catch (error) { console.error(error); } }
      }
      return changed;
    });
  }

  // ---------- shared rooms ----------

  /** My homes and cars for the room (home-net.js). */
  netMessage() {
    const homes = this.homes.filter((home) => home.market && this.store.owns(home.id));
    const rows = [];
    for (const car of this.cars.list()) {
      const v = this.veh(car);
      if (!v || !isAlias(v.id)) continue;
      const home = car.status === 'garage' ? this.byId.get(car.home) : null;
      rows.push({ alias: Number(v.id.slice(5)), home: home?.buildingId ?? null, bay: car.bay ?? 0, kind: v.kind, colour: v.colour ?? car.colour,
        trim: car.model === 'vesper' || car.model === 'crawler' ? car.model : '', condition: healthOf(v), garage: !!home });
    }
    rows.sort((a, b) => Number(b.garage) - Number(a.garage));
    const withCars = new Set(rows.map((c) => c.home));
    homes.sort((a, b) => Number(withCars.has(b.buildingId)) - Number(withCars.has(a.buildingId)));
    return encodeHome(homes.map((home) => ({ buildingId: home.buildingId, door: this.doorColour(home.id) })), rows);
  }
  netTick() {
    const net = this.r.net;
    if (!net?.session || !net.online) { this.netKey = ''; return; }
    const msg = this.netMessage();
    if (!msg.h.length && !msg.c.length && !this.netKey) return;
    const key = JSON.stringify(msg) + '|' + net.remote.size;
    const t = this.r.time;
    if ((key === this.netKey && t < this.netAt) || t < this.netMin) return;
    if (net.sendLiveEv(msg)) {
      this.netKey = key;
      this.netAt = t + NET_HEARTBEAT;
      this.netMin = t + 1;
    }
  }
  onRemoteHome(e) {
    const pid = e?.remote?.id;
    const data = decodeHome(e?.msg);
    if (!data || typeof pid !== 'string') return;
    this.remoteHomes.set(pid, { name: String(e.remote.name ?? 'Player').slice(0, 24), homes: data.homes, cars: data.cars, at: this.r.time });
    this.applyRemote(pid);
  }
  /** Another player's cars stand in their garages here too, locked to everyone else. */
  applyRemote(pid) {
    const r = this.r;
    const entry = this.remoteHomes.get(pid);
    if (!entry) return;
    const keep = new Set();
    for (const c of entry.cars) {
      let v = r.vehicles.get(c.id);
      if (v?.licence) continue; // one of mine
      const home = c.home != null ? this.byBuilding.get(c.home) : null;
      const parked = home?.site && !this.owns(home.id) && c.condition > 0;
      if (!v && parked) {
        const pose = bayPose(home.site, Math.min(c.bay, GARAGE_SPECS[home.site.spec].bays - 1));
        if ([...r.vehicles.values()].some((o) => Math.hypot(o.x - pose.x, o.z - pose.z) < 2)) continue;
        try { v = newVehicle(c.kind, [pose.x, pose.z], pose.heading, { id: c.id, colour: c.colour }); } catch { continue; }
        v.y = this.world.heightAt(v.x, v.z);
        vehicleStep(v, {}, this.world, 1 / 60);
        Object.assign(v, { speed: 0, moved: false, ghostOf: pid });
        r.addVehicle(v);
      }
      if (!v) continue;
      keep.add(c.id);
      v.foreignOwner = pid;
      v.trimId = trimIdFor(c.trim, c.id);
      v.garageFinish = true;
      if (!v.driver) {
        v.colour = c.colour;
        if (parked) {
          const pose = bayPose(home.site, Math.min(c.bay, GARAGE_SPECS[home.site.spec].bays - 1));
          if (Math.hypot(v.x - pose.x, v.z - pose.z) > 2.5 && !insideSite(home.site, v.x, v.z, 0.3)) Object.assign(v, { x: pose.x, z: pose.z, heading: pose.heading, speed: 0 });
        }
        v.health = (VEHICLES[v.kind].health * c.condition) / 100;
        v.wrecked = v.health <= 0;
      }
    }
    for (const v of [...r.vehicles.values()]) {
      if (v.foreignOwner === pid && !keep.has(v.id) && !v.driver) {
        if (v.ghostOf === pid) r.vehicles.delete(v.id); else delete v.foreignOwner;
      }
    }
    this.ownersChanged();
  }
  dropRemote(pid) {
    const r = this.r;
    for (const v of [...r.vehicles.values()]) if (v.foreignOwner === pid && !v.driver && !v.licence) r.vehicles.delete(v.id);
    this.remoteHomes.delete(pid);
    this.ownersChanged();
  }
  pruneRemote() {
    const net = this.r.net;
    for (const [pid, entry] of this.remoteHomes) {
      const rp = net?.session ? net.remote?.get(pid) : null;
      if (!rp?.connected || this.r.time - entry.at > NET_STALE) this.dropRemote(pid);
    }
  }
  ownersChanged() {
    this.remoteOwners.clear();
    for (const [pid, entry] of this.remoteHomes) {
      for (const h of entry.homes) {
        const home = this.byBuilding.get(h.buildingId);
        if (home && !this.owns(home.id)) this.remoteOwners.set(home.id, pid);
      }
    }
  }
  /** {name, door} of another player who owns this home, or null. */
  remoteOwner(homeId) {
    const pid = this.remoteOwners.get(homeId);
    const entry = pid && this.remoteHomes.get(pid);
    if (!entry) return null;
    const home = this.byId.get(homeId);
    const h = entry.homes.find((x) => x.buildingId === home?.buildingId);
    return { id: pid, name: entry.name, door: h?.door ?? DOOR_COLOURS[0].value };
  }

  // ---------- per frame ----------

  tick(dt) {
    const r = this.r;
    if (r.paused || !(dt > 0)) return;
    const p = r.player;
    this.stepDoors(dt, p);
    this.stepScene(dt);
    this.scenery?.update(p.x, p.z);
    if (this.decor && (p.mode !== 'interior' || r.inside?.group !== this.decor.parent)) this.leftHome();
    this.slow -= dt;
    if (this.slow > 0) return;
    this.slow = 0.5;
    this.lightHome();
    this.stepBusinesses(0.5);
    this.rekey();
    this.pruneRemote();
    this.netTick();
    this.syncShop();
    this.track();
    this.deliveries();
    if (r.time >= this.flushAt) {
      this.flushAt = r.time + 4;
      this.flush();
    }
    this.refreshMarks();
  }
  doorState(id) {
    return this.doors.get(id) ?? null;
  }
  doorwayBusy(site, o, p) {
    const r = this.r;
    const [cx, cz] = siteToWorld(site, o.u, 0);
    if (p.mode === 'foot') {
      const [u, v] = worldToSite(site, p.x, p.z);
      if (Math.abs(u - o.u) < o.w / 2 + 0.5 && Math.abs(v) < 0.9) return true;
    }
    for (const veh of r.vehicles.values()) {
      if (Math.abs(veh.x - cx) > 12 || Math.abs(veh.z - cz) > 12) continue;
      const [u, v] = worldToSite(site, veh.x, veh.z);
      const half = (VEHICLES[veh.kind]?.length ?? 5) / 2 + 0.4;
      if (Math.abs(u - o.u) < o.w / 2 + 1 && v > -half && v < half) return true;
    }
    return false;
  }
  stepDoors(dt, p) {
    const away = p.mode === 'interior' || p.mode === 'golf' || p.mode === 'down';
    for (const [id, doors] of this.doors) {
      const home = this.byId.get(id);
      const site = home.site;
      const spec = GARAGE_SPECS[site.spec];
      const owned = this.owns(id);
      const pid = owned ? null : this.remoteOwners.get(id);
      const other = pid ? this.r.net?.remote?.get(pid)?.state : null;
      doors.forEach((d, i) => {
        const o = spec.doors[i];
        const [cx, cz] = siteToWorld(site, o.u, 0);
        const range = d.amount > 0 ? DOOR_HOLD : DOOR_OPEN;
        const near = (owned && !away && Math.hypot(p.x - cx, p.z - cz) < range)
          || (!!other && other.mode <= 1 && Math.hypot(other.x - cx, other.z - cz) < range); // the owner, in another player's game
        const target = near || (d.amount > 0 && this.doorwayBusy(site, o, p)) || d.hold ? 1 : 0;
        if (d.amount !== target) {
          d.amount = target > d.amount ? Math.min(1, d.amount + dt * DOOR_SPEED) : Math.max(0, d.amount - dt * DOOR_SPEED);
        }
        const open = d.amount > 0.8;
        if (open !== !!d.solid.open) setDoorSolid(d.solid, open);
      });
    }
  }
}

/** Points along the road nearest `drop`, offset into the curb lane, as an arc-length path. */
export function truckPath(roads, drop) {
  let best = null, bestD = 40;
  for (const road of roads ?? []) {
    const pts = road.pts ?? [];
    if (road.kind === 'service' || pts.length < 2) continue;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      if (!(l2 > 0)) continue;
      const t = Math.max(0, Math.min(1, ((drop[0] - ax) * dx + (drop[1] - az) * dz) / l2));
      const d = Math.hypot(drop[0] - ax - dx * t, drop[1] - az - dz * t);
      if (d < bestD) { bestD = d; best = { road, i, t }; }
    }
  }
  if (!best) return null;
  const pts = best.road.pts;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum.at(-1);
  const sDrop = cum[best.i - 1] + (cum[best.i] - cum[best.i - 1]) * best.t;
  const [ax, az] = pts[best.i - 1], [bx, bz] = pts[best.i];
  const len = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / len, uz = (bz - az) / len;
  const qx = ax + (bx - ax) * best.t, qz = az + (bz - az) * best.t;
  // Drive on the right: travel so that the drop lies on the right-hand side.
  const dir = (drop[0] - qx) * -uz + (drop[1] - qz) * ux >= 0 ? 1 : -1;
  const lane = Math.max(1.6, (best.road.width ?? 7) / 4);
  const at = (s) => {
    const c = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < c) i++;
    const k = (c - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i];
    const l = Math.hypot(x1 - x0, z1 - z0) || 1;
    const tx = (x1 - x0) / l * dir, tz = (z1 - z0) / l * dir;
    return [x0 + (x1 - x0) * k - tz * lane, z0 + (z1 - z0) * k + tx * lane];
  };
  const from = Math.max(0, Math.min(total, sDrop - dir * 55));
  const stop = Math.max(0, Math.min(total, sDrop + dir * 4));
  const to = Math.max(0, Math.min(total, sDrop + dir * 70));
  if (Math.abs(stop - from) < 8) return null;
  return { at, from, stop, to, dir, inTime: Math.max(5, Math.abs(stop - from) / 8), outTime: Math.max(4, Math.abs(to - stop) / 9) };
}

// ---------- safehouse furnishing (layout local frame; see interiors.js furnish) ----------

const GAP = INTERIOR.wall / 2 + 0.03;
const overlaps = (a, b, m = 0) => Math.abs(a.x - b.x) * 2 < a.w + b.w + 2 * m && Math.abs(a.z - b.z) * 2 < a.d + b.d + 2 * m;
const front = (p) => [Math.sin(p.rot), -Math.cos(p.rot)];

function placeAgainstWall(layout, room, kind, len, depth, h) {
  const keep = layout.doors.map((d) => ({ x: d.x, z: d.z, w: 2.5, d: 2.5 }));
  const exit = layout.entry;
  if (exit) keep.push({ x: exit[0], z: exit[1], w: 1.6, d: 1.6 });
  const x0 = room.x - room.w / 2, x1 = room.x + room.w / 2, z0 = room.z - room.d / 2, z1 = room.z + room.d / 2;
  const walls = [
    { horizontal: true, at: z1 - GAP - depth / 2, from: x0, to: x1, rot: 0 },
    { horizontal: false, at: x0 + GAP + depth / 2, from: z0, to: z1, rot: Math.PI / 2 },
    { horizontal: false, at: x1 - GAP - depth / 2, from: z0, to: z1, rot: -Math.PI / 2 },
    { horizontal: true, at: z0 + GAP + depth / 2, from: x0, to: x1, rot: Math.PI },
  ];
  for (const wall of walls) {
    const lo = wall.from + GAP + len / 2 + 0.05, hi = wall.to - GAP - len / 2 - 0.05;
    for (let c = lo; c <= hi + 1e-6; c += 0.25) {
      const p = wall.horizontal
        ? { kind, x: c, z: wall.at, w: len, d: depth, h, rot: wall.rot }
        : { kind, x: wall.at, z: c, w: depth, d: len, h, rot: wall.rot };
      if (keep.some((k) => overlaps(p, k)) || layout.props.some((q) => overlaps(p, q, 0.12))) continue;
      // The spot in front must be free to stand in.
      const [fx, fz] = front(p);
      const reach = (Math.abs(fx) > 0.5 ? p.w : p.d) / 2 + 0.55;
      const stand = { x: p.x + fx * reach, z: p.z + fz * reach, w: 0.75, d: 0.75 };
      if (layout.props.some((q) => overlaps(stand, q)) || Math.abs(stand.x - room.x) > room.w / 2 - 0.3 || Math.abs(stand.z - room.z) > room.d / 2 - 0.3) continue;
      layout.props.push(p);
      return p;
    }
  }
  return null;
}

function spotFor(p, id, label) {
  const [fx, fz] = front(p);
  const reach = (Math.abs(fx) > 0.5 ? p.w : p.d) / 2 + 0.5;
  return { id, label, x: p.x + fx * reach, z: p.z + fz * reach };
}

/** Wardrobe, gun safe and bed in a home layout, plus the spots you use them from. */
export function furnishHome(layout) {
  layout.props = layout.props.filter((p) => !p.extra); // an owned home has its owner's things instead (home-decor.js)
  const rooms = [...layout.rooms].sort((a, b) => b.w * b.d - a.w * a.d);
  const sleeping = rooms.filter((r) => r.name === 'bedroom' || r.name === 'flat');
  const living = rooms.filter((r) => r.name === 'living room' || r.name === 'flat' || r.name === 'hall');
  let bed = layout.props.find((p) => p.kind === 'bed');
  if (!bed) for (const room of [...sleeping, ...rooms]) if ((bed = placeAgainstWall(layout, room, 'bed', 1.6, 2.0, 0.6))) break;
  let wardrobe = null;
  for (const room of [...sleeping, ...rooms]) if ((wardrobe = placeAgainstWall(layout, room, 'wardrobe', 1.2, 0.6, 2.05))) break;
  let safe = null;
  for (const room of [...sleeping.slice().reverse(), ...living, ...rooms]) if ((safe = placeAgainstWall(layout, room, 'gun-safe', 0.78, 0.62, 1.55))) break;
  const menu = layout.props.find((p) => p.kind === 'sofa') ?? layout.props.find((p) => p.kind === 'table') ?? layout.props.find((p) => p.kind === 'kitchen-counter');
  layout.homeSpots = [
    bed && spotFor(bed, 'bed', 'Sleep · save game'),
    wardrobe && spotFor(wardrobe, 'wardrobe', 'Wardrobe'),
    safe && spotFor(safe, 'safe', 'Gun safe'),
    menu && spotFor(menu, 'menu', 'Home · garage, cars and settings'),
  ].filter(Boolean);
  if (!menu && layout.entry) {
    const [x, z, h] = layout.entry;
    layout.homeSpots.push({ id: 'menu', label: 'Home · garage, cars and settings', x: x + Math.sin(h) * 1.4, z: z - Math.cos(h) * 1.4 });
  }
  return layout;
}
