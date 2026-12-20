// The browser owns this wallet. Nothing here modifies the shared-room protocol.
import { emptyTown, MAX_CASH, readTown, townAction } from './town-progress.js';
import { WEAPONS } from './combat.js';
import { giveWeapon, reserveOf, setRounds } from './roam-combat.js';
import { COUNTER, applyPurchase, counterBlock } from './combat-shop.js';
import { pocketCash } from './street-encounters.js';

export const ECONOMY = Object.freeze({ startingCash: 100, payout: 160, registerSeconds: 2.4, restockMs: 90_000, reach: 1.35 });
export const WALLET_KEY = 'cta.wallet.v1';
const GEAR_KEY = 'cta.armory.v1';
// Guns, ammunition, armour and tools on the pawn counter (combat-shop.js).
export const SHOP_ITEMS = COUNTER;
const SHOP = new Map(SHOP_ITEMS.map((item) => [item.weapon, item]));
const amount = (value, max, fallback = 0) => Number.isSafeInteger(value) && value >= 0 ? Math.min(value, max) : fallback;
// The balance is whole dollars. An older save with cents in it (Brett's bank and stocks wrote them) keeps its
// dollars instead of falling back to the starting cash.
const dollars = (value, max, fallback) => Number.isFinite(value) && value >= 0 ? Math.min(Math.floor(value), max) : fallback;

function browserStorage(name) {
  try { return globalThis[name] ?? null; } catch { return null; }
}

function read(storage, key) {
  try { return JSON.parse(storage?.getItem(key) ?? 'null'); } catch { return null; }
}

function walletLock(work) {
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request(WALLET_KEY, work) : work();
}

export class LocalWallet {
  constructor(storage = browserStorage('localStorage'), lock = walletLock) {
    this.storage = storage;
    this.lock = lock;
    this.cash = ECONOMY.startingCash;
    this.readyAt = 0;
    this.town = emptyTown();
    this.refresh();
  }

  refresh() {
    const saved = read(this.storage, WALLET_KEY);
    if (!saved) return;
    this.town = readTown(saved.town);
    this.cash = dollars(saved.cash, MAX_CASH, ECONOMY.startingCash);
    this.readyAt = amount(saved.readyAt, Number.MAX_SAFE_INTEGER);
  }

  save() {
    try { this.storage?.setItem(WALLET_KEY, JSON.stringify({ cash: this.cash, readyAt: this.readyAt, town: this.town })); }
    catch { this.storage = null; }
  }

  updateTown(action, available = () => true) {
    return this.lock(() => {
      this.refresh();
      if (!available()) return { status: 'unavailable', delta: 0 };
      const result = townAction(this.town, this.cash, action);
      result.delta = Math.min(result.delta, MAX_CASH - this.cash);
      this.cash += result.delta;
      this.save();
      return result;
    });
  }

  keepCar(slot, car, deposit) {
    return this.lock(async () => {
      this.refresh();
      const town = readTown(this.town);
      const result = townAction(town, this.cash, { type: 'store', slot, car });
      if (result.status !== 'stored') return result;
      if (!await deposit()) return { status: 'unavailable', delta: 0 };
      this.town = town;
      this.save();
      return result;
    });
  }

  restockSeconds(now = Date.now()) {
    return Math.max(0, Math.ceil((this.readyAt - now) / 1000));
  }

  claimRegister(available, now = Date.now) {
    return this.lock(() => {
      if (!available()) return { status: 'canceled' };
      this.refresh();
      const at = now();
      const seconds = this.restockSeconds(at);
      if (seconds > 0) return { status: 'restocking', seconds };
      this.readyAt = at + ECONOMY.restockMs;
      const earned = Math.min(ECONOMY.payout, MAX_CASH - this.cash);
      this.cash += earned;
      this.save();
      return { status: 'claimed', earned };
    });
  }

  collectPocketCash(pedId) {
    return this.lock(() => {
      this.refresh();
      const earned = Math.min(pocketCash(pedId), MAX_CASH - this.cash);
      this.cash += earned;
      this.save();
      return earned;
    });
  }

  /** Pay a whole-dollar price and apply the purchase under the lock: 'paid', 'unaffordable' or 'unavailable'. */
  spend(price, apply = () => true) {
    return this.lock(async () => {
      this.refresh();
      const sum = Math.round(price);
      if (!(sum >= 0) || this.cash < sum) return 'unaffordable';
      if (await apply() === false) return 'unavailable';
      this.cash -= sum;
      this.save();
      return 'paid';
    });
  }

  awardCash(sum) {
    return this.lock(() => {
      this.refresh();
      const earned = Math.max(0, Math.min(Math.round(sum), MAX_CASH - this.cash));
      this.cash += earned;
      if (earned > 0) this.save();
      return earned;
    });
  }

  purchase(weapon, loadout, available) {
    return this.lock(() => {
      if (!available()) return { status: 'canceled' };
      this.refresh();
      const item = SHOP.get(weapon);
      if (!item) return { status: 'missing' };
      const block = counterBlock(item, loadout);
      if (block) return { status: block };
      if (this.cash < item.price) return { status: 'unaffordable' };
      applyPurchase(item, loadout);
      this.cash -= item.price;
      this.save();
      return { status: 'bought', item };
    });
  }
}

/** Brett's separate bank (removed) kept savings and a credit card beside the wallet in this key. */
export const LEGACY_BANK_KEY = 'cta.bank.v1';

/**
 * Close the old bank once: its savings, less any card debt, are paid into the wallet under its lock (a larger debt
 * is forgiven, never taken from cash), and the old record is removed. Resolves to the dollars paid in.
 */
export async function closeLegacyBank(wallet, storage = browserStorage('localStorage')) {
  let raw = null;
  try { raw = storage?.getItem(LEGACY_BANK_KEY) ?? null; } catch { raw = null; }
  if (raw == null || !wallet) return 0;
  let saved = null;
  try { saved = JSON.parse(raw); } catch { saved = null; }
  const savings = Number.isFinite(saved?.savings) && saved.savings > 0 ? saved.savings : 0;
  const owed = Number.isFinite(saved?.owed) && saved.owed > 0 ? saved.owed : 0;
  const net = Math.max(0, Math.floor(savings) - Math.ceil(owed));
  const run = () => {
    if (storage.getItem(LEGACY_BANK_KEY) == null) return 0; // another tab closed it first
    wallet.refresh();
    const paid = Math.min(net, MAX_CASH - wallet.cash);
    if (paid > 0) { wallet.cash += paid; wallet.save(); }
    storage.removeItem(LEGACY_BANK_KEY);
    return paid;
  };
  return typeof wallet.lock === 'function' ? wallet.lock(run) : run();
}

// Paid gear survives a same-tab reload with its actual ammo. Pickups keep their ordinary lifetime.
export class ArmoryGear {
  constructor(storage = browserStorage('sessionStorage')) {
    this.storage = storage;
    this.paid = new Set();
  }

  restore(loadout) {
    const saved = read(this.storage, GEAR_KEY);
    for (const { weapon, kind } of SHOP_ITEMS) {
      const rounds = saved?.[weapon];
      if ((kind !== 'gun' && kind !== 'melee') || !Array.isArray(rounds)) continue;
      this.paid.add(weapon);
      giveWeapon(loadout, weapon, 1);
      if (kind === 'gun') setRounds(loadout, weapon, amount(rounds[0], WEAPONS[weapon].clip), amount(rounds[1], 999_999));
    }
    if (Number.isFinite(saved?.armor)) loadout.armor = Math.max(loadout.armor ?? 0, amount(saved.armor, 100)); // the vest's armour left
  }

  recordPurchase(weapon, loadout) {
    this.paid.add(weapon);
    this.save(loadout);
  }

  save(loadout) {
    const saved = {};
    for (const weapon of this.paid) {
      if (loadout.owned[weapon] && WEAPONS[weapon]?.melee) saved[weapon] = [0, 0]; // a bat, knife or bar bought here
      else if (loadout.owned[weapon] && Object.hasOwn(loadout.clip, weapon)) saved[weapon] = [loadout.clip[weapon], reserveOf(loadout, weapon)];
      else this.paid.delete(weapon);
    }
    if (loadout.armor > 0) saved.armor = Math.round(loadout.armor);
    try { this.storage?.setItem(GEAR_KEY, JSON.stringify(saved)); } catch { /* detached or disabled storage */ }
  }
}

/** The checkout trigger sits on the customer side of the existing solid counter. */
export function storeCheckout(layout, env) {
  const room = layout.rooms.find((r) => r.name === 'shop floor');
  const counter = layout.props.find((p) => p.kind === 'counter' && room &&
    Math.abs(p.x - room.x) < room.w / 2 && Math.abs(p.z - room.z) < room.d / 2);
  if (!counter) return null;
  const alongX = Math.cos(counter.rot);
  const alongZ = Math.sin(counter.rot);
  const depth = (Math.abs(alongX) * counter.d + Math.abs(alongZ) * counter.w) / 2;
  const front = depth + 0.74;
  for (const offset of [0, -0.6, 0.6]) {
    const x = counter.x + alongZ * front + alongX * offset;
    const z = counter.z - alongX * front + alongZ * offset;
    if (!env.blocked(x, z)) return { x, z, counter };
  }
  return null;
}
