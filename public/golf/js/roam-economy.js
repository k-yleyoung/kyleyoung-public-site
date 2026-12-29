// The browser owns this wallet. Nothing here modifies the shared-room protocol.
import { emptyTown, MAX_CASH, readTown, townAction } from './town-progress.js';
import { WEAPONS } from './combat.js';
import { AMMO_MAX, giveWeapon, reserveOf, setRounds } from './roam-combat.js';
import { COUNTER, applyPurchase, counterBlock } from './combat-shop.js';
import { pocketCash } from './street-encounters.js';
import { WALLET_KEY, browserProgress, canSwitch, commitProgress, progressAccount, progressLocks, progressStatus, readProgress, writeProgress } from './progress-session.js';

export const ECONOMY = Object.freeze({ startingCash: 100, payout: 160, registerSeconds: 2.4, restockMs: 90_000, reach: 1.35 });
export { WALLET_KEY };
const GEAR_KEY = 'cta.armory.v1';
const GEAR_SCOPE = 'cta.armory.scope.v1';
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

// Room requests belong to this device and account. Never put an unanswered
// request in town.bays (the collection and home garage both consume it).
function garageTransfer(wallet, slot) {
  const { storage } = wallet;
  const cached = wallet.garageRequests?.[slot];
  // Single-record adapters can ignore keys. Never write a second record there.
  let key = !wallet.memoryOnly && typeof storage?.removeItem === 'function' ? 'cta.garage.pending.v1.' + slot : null;
  const stored = key && readProgress(storage, key);
  if (stored != null && stored === readProgress(storage, WALLET_KEY)) key = null;
  const raw = (key ? stored : cached?.raw) ?? null;
  const account = key ? progressAccount(storage) : 0;
  const record = raw === null ? null : JSON.parse(raw);
  const pending = record?.account === account ? record : null;
  if (pending && (typeof pending.car?.id !== 'string' || typeof pending.worldId !== 'string' ||
      typeof pending.attempt !== 'string' || typeof pending.returning !== 'boolean' ||
      ![0, 1].includes(pending.confirmed))) throw new Error('Invalid garage check-in');
  // A positive reply can outlive a quota failure even on the receipt write.
  if (pending && cached?.raw === raw && cached.confirmed) pending.confirmed = 1;
  return { key, raw, account, pending };
}

export class LocalWallet {
  constructor(storage = browserProgress(), lock) {
    this.storage = storage;
    this.memoryOnly = !storage?.setItem;
    const locks = progressLocks(storage);
    this.lock = lock ?? (work => locks ? locks.request(WALLET_KEY, work) : work());
    this.cash = ECONOMY.startingCash;
    this.readyAt = 0;
    this.town = emptyTown();
    this.refresh();
  }

  refresh() {
    let raw, saved;
    this.raw = undefined;
    try { raw = readProgress(this.storage, WALLET_KEY); } catch { return false; }
    if (progressStatus(this.storage) !== 'ready') return false;
    this.raw = raw ?? null;
    try { saved = JSON.parse(raw ?? 'null'); } catch { saved = null; }
    if (typeof raw === 'string' && /^\d+$/.test(raw)) saved = { cash: Number(raw) };
    if (!saved) return true;
    this.town = readTown(saved.town);
    this.cash = dollars(saved.cash, MAX_CASH, ECONOMY.startingCash);
    this.readyAt = amount(saved.readyAt, Number.MAX_SAFE_INTEGER);
    return true;
  }

  save() { return this.commit([]); }

  /** Under wallet.lock, refresh, stage cash/town and pass the OTHER records
   * as [key, expectedRaw, nextRaw]. No nested lock. Discard staged changes on
   * false. A successful commit also advances this wallet's expected bytes. */
  commit(changes = [], receipts) {
    if (this.raw === undefined || !Array.isArray(changes)) return false;
    if (this.memoryOnly) return (!this.storage || !changes.length) && progressStatus(this.storage) === 'ready';
    if (!this.storage?.setItem) return false;
    try {
      // Preserve other tabs' unresolved payments across *every* wallet write.
      // Only opaque IDs travel with cash. A single record also works offline
      // without Web Locks, where a multi-key transaction isn't available.
      receipts ??= paymentIds(this.raw);
      const text = JSON.stringify({ cash: this.cash, readyAt: this.readyAt, town: this.town,
        receipts: receipts.length ? receipts : undefined });
      if (!commitProgress(this.storage, [...changes, [WALLET_KEY, this.raw, text]])) return false;
      this.raw = text;
      return true;
    } catch { return false; }
  }

  updateTown(action, available = () => true) {
    return this.lock(() => {
      if (!this.refresh() || !available()) return { status: 'unavailable', delta: 0 };
      const prior = this.town;
      this.town = readTown(prior);
      const result = townAction(this.town, this.cash, action);
      result.delta = Math.min(result.delta, MAX_CASH - this.cash);
      this.cash += result.delta;
      if (this.save()) return result;
      this.cash -= result.delta;
      this.town = prior;
      return { status: 'unavailable', delta: 0 };
    });
  }

  pendingCar(slot) {
    try {
      if (progressStatus(this.storage) === 'ready') return garageTransfer(this, slot).pending;
    } catch { /* keepCar rechecks under the lock and fails closed */ }
    return null;
  }

  async keepCar(slot, car, deposit, options = {}) {
    const unavailable = { status: 'unavailable', delta: 0 };
    const pending = { status: 'pending', delta: 0 };
    const worldId = options.worldId ?? car?.id;
    const ready = () => progressStatus(this.storage) === 'ready';
    const stage = vehicle => {
      const town = readTown(this.town);
      const result = townAction(town, this.cash, { type: 'store', slot, car: vehicle });
      return { town, result };
    };
    const finish = ({ town, result }, transfer) => {
      // Room admission can change while waiting for the wallet, including
      // when resuming a confirmed receipt with no live source to recheck.
      if (options.local && options.available && !options.available()) return unavailable;
      if (result.status !== 'stored' || !ready()) return transfer ? pending : unavailable;
      const prior = this.town;
      let saved = false;
      try {
        this.town = town;
        const changes = transfer?.key ? [[transfer.key, transfer.raw, null]] : [];
        saved = (this.memoryOnly ? this.save() : this.commit(changes)) === true;
      } finally {
        if (!saved) this.town = prior;
      }
      if (!saved) return transfer ? pending : unavailable;
      if (transfer) delete this.garageRequests?.[slot];
      options.retire?.();
      return result;
    };
    const settle = transfer => {
      const request = transfer.pending;
      if (!this.refresh() || !!this.town.bays[slot] !== request.returning) return pending;
      return finish(stage(request.car), transfer);
    };
    const reply = (raw, accepted, timedOut = false) => {
      if (!ready()) return unavailable;
      const transfer = garageTransfer(this, slot);
      if (transfer.raw !== raw || !transfer.pending) return unavailable;
      const { key } = transfer;
      if (accepted === false) {
        if (key && commitProgress(this.storage, [[key, raw, null]]) !== true) return pending;
        delete this.garageRequests[slot];
        return unavailable;
      }
      if (accepted !== true) return pending;
      // Save the acknowledgement separately first. A failed wallet write or
      // an interrupted final commit can then resume without a second deposit.
      this.garageRequests[slot] = { raw, confirmed: true };
      if (key) {
        const receipt = JSON.stringify({ ...transfer.pending, confirmed: 1 });
        if (commitProgress(this.storage, [[key, raw, receipt]]) === true) transfer.raw = receipt;
      }
      // A late reply can confirm the request, but only the player's next
      // visit should finish the save. Never retire a car in the background.
      return timedOut ? pending : settle(transfer);
    };
    try {
      const start = await this.lock(() => {
        if (!this.refresh() || !ready()) return unavailable;
        const staged = stage(car);
        if (staged.result.status !== 'stored') return staged.result;
        const transfer = garageTransfer(this, slot);
        const prior = transfer.pending;
        if (options.retry != null && options.retry !== prior?.attempt) return unavailable;
        if (prior) {
          if (prior.car.id !== car.id || prior.worldId !== worldId) return { status: 'occupied', delta: 0 };
          // A world id can be reused. Even an explicit retry cannot make
          // another send safe without a room-side transaction identifier.
          if (options.local && options.retry !== prior.attempt) return pending;
          return prior.confirmed === 1 ? settle(transfer) : pending;
        }
        if (this.town.bays.some((_, i) => i !== slot && this.pendingCar(i)?.car.id === car.id))
          return { status: 'occupied', delta: 0 };
        if (options.local) return deposit() === true ? finish(staged) : unavailable;
        // An admitted browser store needs Web Locks for the eventual
        // wallet + receipt commit. Independent test stores retain their
        // three-argument callback, but cannot send a durable room request
        // through a single-record adapter.
        if (!this.memoryOnly && (!canSwitch(this.storage) || typeof this.commit !== 'function' ||
            (options.worldId != null && !transfer.key))) return unavailable;
        if (options.available && !options.available()) return unavailable;

        const request = {
          account: transfer.account, worldId, car: staged.town.bays[slot], returning: !!this.town.bays[slot],
          attempt: globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random(), confirmed: 0,
        };
        const raw = JSON.stringify(request);
        const { key } = transfer;
        // Preparing or refusing a room request must not rewrite the wallet.
        if (key && commitProgress(this.storage, [[key, transfer.raw, raw]]) !== true) return unavailable;
        if (!ready()) return unavailable;
        (this.garageRequests ??= [])[slot] = { raw };
        let answer;
        try { answer = deposit(); } catch { return pending; }
        if (!answer?.then) return reply(raw, answer);
        return { raw, answer: Promise.resolve(answer).catch(() => undefined) };
      });
      if (!start.answer) return start;
      // Do not hold the wallet lock over a room round trip. Compare the exact
      // attempt on return, then apply the car to the latest wallet and town.
      let timer, timedOut = false;
      const completed = start.answer.then(accepted => this.lock(() => reply(start.raw, accepted, timedOut)));
      try {
        return await Promise.race([completed, new Promise(resolve => {
          timer = setTimeout(() => { timedOut = true; resolve(pending); }, 5000);
        })]);
      } finally {
        clearTimeout(timer);
      }
    } catch { return unavailable; }
  }

  restockSeconds(now = Date.now()) {
    return Math.max(0, Math.ceil((this.readyAt - now) / 1000));
  }

  claimRegister(available, now = Date.now) {
    return this.lock(() => {
      if (!available() || !this.refresh()) return { status: 'canceled' };
      const at = now();
      const seconds = this.restockSeconds(at);
      if (seconds > 0) return { status: 'restocking', seconds };
      const prior = this.readyAt;
      this.readyAt = at + ECONOMY.restockMs;
      const earned = Math.min(ECONOMY.payout, MAX_CASH - this.cash);
      this.cash += earned;
      if (this.save()) return { status: 'claimed', earned };
      this.readyAt = prior;
      this.cash -= earned;
      return { status: 'canceled' };
    });
  }

  collectPocketCash(pedId) {
    return this.lock(() => {
      if (!this.refresh()) return 0;
      const earned = Math.min(pocketCash(pedId), MAX_CASH - this.cash);
      this.cash += earned;
      if (!this.save()) { this.cash -= earned; return 0; }
      return earned;
    });
  }

  /** Pay a whole-dollar price and apply the purchase under the lock: 'paid', 'unaffordable' or 'unavailable'. */
  spend(price, apply = () => true) {
    return this.lock(async () => {
      if (!this.refresh()) return 'unavailable';
      const sum = Math.round(price);
      if (!(sum >= 0) || this.cash < sum) return 'unaffordable';
      if (await apply() === false || progressStatus(this.storage) !== 'ready') return 'unavailable';
      this.cash -= sum;
      if (!this.save()) { this.cash += sum; return 'unavailable'; }
      return 'paid';
    });
  }

  awardCash(sum) {
    return this.lock(() => {
      if (!this.refresh()) return 0;
      const earned = Math.max(0, Math.min(Math.round(sum), MAX_CASH - this.cash));
      this.cash += earned;
      if (earned > 0 && !this.save()) { this.cash -= earned; return 0; }
      return earned;
    });
  }

  purchase(weapon, loadout, available, gear) {
    return this.lock(() => {
      if (!available() || !this.refresh()) return { status: 'canceled' };
      const item = SHOP.get(weapon);
      if (!item) return { status: 'missing' };
      const block = counterBlock(item, loadout);
      if (block) return { status: block };
      if (this.cash < item.price) return { status: 'unaffordable' };
      // Standalone callers and guests with neither store have no session leg.
      if (!gear || (this.memoryOnly && !gear.storage && !gear.progress)) {
        this.cash -= item.price;
        if (!this.save()) { this.cash += item.price; return { status: 'canceled' }; }
        applyPurchase(item, loadout);
        return { status: 'bought', item };
      }

      const unavailable = { status: 'unavailable' };
      const { storage, raw, cash } = this;
      if ((gear.progress ?? null) !== storage || gear.unread !== false) return unavailable;
      let move, receipts, paid = false;
      try {
        receipts = paymentIds(raw).filter(id => id !== gear.payment);
        // Never evict a different tab's outstanding proof of payment.
        if (receipts.length >= 64) return unavailable;
        move = gear.stagePurchase(item, loadout, raw);
        if (!move || !available() || this.storage !== storage || this.raw !== raw || !move.current()) return unavailable;
        this.cash = cash - item.price;
        paid = this.memoryOnly ? move.saveSession() : this.commit([], [...receipts, move.id]) === true;
      } catch { return unavailable; }
      finally {
        if (move && !paid) {
          this.cash = cash;
          move.cancel();
        }
      }
      if (!paid) return unavailable;
      // Cleanup is optional. A crash or refusal here leaves either a
      // complete loadout or the verified pair plus its payment ID.
      const debit = this.raw;
      if (move.publish() && !this.memoryOnly && this.storage === storage && this.raw === debit) this.commit([], receipts);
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
export async function closeLegacyBank(wallet, storage = browserProgress()) {
  let raw = null;
  try { raw = readProgress(storage, LEGACY_BANK_KEY); } catch { raw = null; }
  if (raw == null || !wallet || wallet.memoryOnly || wallet.storage !== storage) return 0;
  let saved = null;
  try { saved = JSON.parse(raw); } catch { saved = null; }
  const savings = Number.isFinite(saved?.savings) && saved.savings > 0 ? saved.savings : 0;
  const owed = Number.isFinite(saved?.owed) && saved.owed > 0 ? saved.owed : 0;
  const net = Math.max(0, Math.floor(savings) - Math.ceil(owed));
  const run = () => {
    if (readProgress(storage, LEGACY_BANK_KEY) !== raw || wallet.refresh() === false) return 0;
    const paid = Math.min(net, MAX_CASH - wallet.cash);
    const changes = [[LEGACY_BANK_KEY, raw, null]];
    if (paid <= 0) { commitProgress(storage, changes); return 0; }
    wallet.cash += paid;
    if (!wallet.commit(changes)) { wallet.cash -= paid; return 0; }
    return paid;
  };
  return typeof wallet.lock === 'function' ? wallet.lock(run) : run();
}

// Paid and explicitly reclaimed gear survive a same-tab reload. Ordinary
// pickups are still omitted. Keep the session record out of local/cloud saves.
const receiptId = id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);
const newReceipt = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');

function paymentIds(raw) {
  if (!raw?.includes('"receipts"')) return [];
  const ids = JSON.parse(raw).receipts ?? [];
  if (!Array.isArray(ids) || !ids.every(receiptId)) throw new Error('Invalid payment receipts');
  return ids;
}

function gearRecord(gear, loadout, paid, safeReceipt = gear.receipt, boxes = gear.boxes) {
  // Cleanup can fail after the final gear write. Keep the operation ID
  // across ordinary saves and reloads so this tab can retire it later.
  const saved = { account: gear.account, scope: gear.scope, safeReceipt, payment: gear.payment };
  for (const weapon of paid) {
    if (!loadout.owned[weapon]) continue;
    // A safe can contain items outside the shop catalogue. Never treat
    // unrecognised top-level fields in an older purchase record as items.
    const items = SHOP.has(weapon) ? saved : (saved.reclaimed ??= {});
    if (WEAPONS[weapon]?.melee) items[weapon] = [0, 0];
    else if (Object.hasOwn(loadout.clip, weapon)) items[weapon] = [loadout.clip[weapon], reserveOf(loadout, weapon)];
  }
  // Boxes can be bought before a gun. Keep only the purchased reserve,
  // without promoting a pickup of the same calibre into paid gear.
  for (const [cal, count] of Object.entries(boxes)) {
    const left = Math.min(count, loadout.ammo[cal]);
    if (left > 0) (saved.boxes ??= {})[cal] = left;
  }
  if (loadout.armor > 0) saved.armor = Math.round(loadout.armor);
  return saved;
}

export class ArmoryGear {
  constructor(storage, progress) {
    if (storage === undefined) {
      storage = browserStorage('sessionStorage');
      progress = browserProgress();
    }
    this.storage = storage;
    this.progress = progress;
    // Pin the owner now so a late pagehide cannot write for a new player.
    // Untagged legacy gear belongs to the original account.
    try {
      this.account = progressAccount(progress);
      // A site-data clear can remove the generation while this tab's session
      // survives. Never recycle a previous browser's account-zero equipment.
      if (progress && storage) {
        this.scope = readProgress(progress, GEAR_SCOPE);
        if (!this.scope) {
          this.scope = globalThis.crypto.getRandomValues(new Uint32Array(3)).join('-');
          if (!writeProgress(progress, GEAR_SCOPE, this.scope) || readProgress(progress, GEAR_SCOPE) !== this.scope) this.storage = null;
        }
      }
    } catch { this.storage = null; }
    this.paid = new Set();
    this.boxes = {};
  }

  #current(raw) {
    try {
      return !!this.storage && (this.storage.getItem(GEAR_KEY) ?? null) === raw
        && (!this.progress || readProgress(this.progress, GEAR_SCOPE) === this.scope)
        && progressAccount(this.progress) === this.account;
    } catch { return false; }
  }

  #replace(expected, text) {
    if (!this.#current(expected)) return false;
    if (expected === text) return true;
    try {
      if (text === null) this.storage.removeItem(GEAR_KEY);
      else this.storage.setItem(GEAR_KEY, text);
    } catch { /* a provider can throw after writing */ }
    return this.#current(text);
  }

  restore(loadout) {
    // A failed read is not an empty inventory. Don't let pagehide replace
    // unread gear, especially while the progress journal still needs repair.
    this.unread = true;
    try {
      const raw = this.storage.getItem(GEAR_KEY) ?? null;
      let saved = JSON.parse(raw);
      if (raw !== null && (!saved || typeof saved !== 'object' || Array.isArray(saved))) return false;
      // A detached guest cannot establish whose scoped session this is.
      // Leave it alone, including on pagehide, and play entirely in memory.
      if (!this.progress && saved && ('scope' in saved || saved.account > 0)) {
        this.storage = null;
        return false;
      }
      if (saved && ((saved.account ?? 0) !== this.account || ('scope' in saved && saved.scope !== this.scope))) saved = null;
      let receipt;
      if (saved?.purchase) {
        const { id, before, after, first } = saved.purchase;
        if (!this.progress || !receiptId(id) || saved.account !== this.account || saved.scope !== this.scope) return false;
        // The wallet journal has already committed or been undone. Never
        // replay the debit or infer payment from a later cash balance.
        // readProgress also returns null for a busy wallet. Only a confirmed
        // missing record can select the pre-purchase side of a first payment.
        if (progressStatus(this.progress) !== 'ready') return false;
        const wallet = this.progress.getItem(WALLET_KEY) ?? null;
        if (wallet === null && first !== true) return false;
        saved = paymentIds(wallet).includes(id) ? after : before;
        if (saved?.account !== this.account || saved.scope !== this.scope) return false;
      } else if (saved?.safeMove) {
        const { id, before, after, first } = saved.safeMove;
        if (!this.progress || !receiptId(id)
          || saved.account !== this.account || saved.scope !== this.scope) return false;
        const text = readProgress(this.progress, 'cta.homes.v1');
        const homes = JSON.parse(text);
        if (!(text === null && first === true) && (!Array.isArray(homes?.owned)
          || ('safeMoves' in homes && !Array.isArray(homes.safeMoves)))) return false;
        // The journal either committed the homes + receipt together, or
        // restored both. Later sales and other tabs keep outstanding IDs.
        if (homes?.safeMoves?.includes(id)) receipt = id;
        saved = receipt ? after : before;
        if (saved?.account !== this.account || saved.scope !== this.scope) return false;
      }
      if (!this.#current(raw)) return false;
      this.raw = raw;
      // A finalized receipt is only a cleanup hint. Only a pending move
      // above can use a matching home receipt to choose a loadout.
      if (!receipt && this.progress && saved?.account === this.account && saved.scope === this.scope
        && receiptId(saved.safeReceipt)) receipt = saved.safeReceipt;
      this.receipt = receipt;
      this.payment = receiptId(saved?.payment) ? saved.payment : undefined;
      if (saved) {
        const restoreItem = (weapon, rounds) => {
          if (weapon === 'fist' || !Object.hasOwn(WEAPONS, weapon) || !Array.isArray(rounds)) return;
          this.paid.add(weapon);
          giveWeapon(loadout, weapon, 1);
          if (!WEAPONS[weapon].melee) setRounds(loadout, weapon, amount(rounds[0], WEAPONS[weapon].clip), amount(rounds[1], 999_999));
        };
        // giveWeapon draws the first item. Preserve the counter's order.
        for (const { weapon, kind } of SHOP_ITEMS) {
          if (kind === 'gun' || kind === 'melee') restoreItem(weapon, saved[weapon]);
        }
        for (const [weapon, rounds] of Object.entries(saved.reclaimed ?? {})) {
          if (!SHOP.has(weapon)) restoreItem(weapon, rounds);
        }
        for (const [cal, count] of Object.entries(saved.boxes ?? {})) {
          if (!Object.hasOwn(AMMO_MAX, cal)) continue;
          this.boxes[cal] = amount(count, AMMO_MAX[cal]);
          loadout.ammo[cal] = Math.max(loadout.ammo[cal], this.boxes[cal]);
        }
        if (Number.isFinite(saved.armor)) loadout.armor = Math.max(loadout.armor ?? 0, amount(saved.armor, 100));
      }
      this.unread = false;
      return true;
    } catch { return false; }
  }

  recordPurchase(weapon, loadout) {
    if (this.unread) return false;
    this.paid.add(weapon);
    return this.save(loadout);
  }

  save(loadout) {
    if (this.unread) return false;
    const saved = gearRecord(this, loadout, this.paid);
    const text = JSON.stringify(saved);
    if (!this.#replace(this.raw ?? null, text)) return false;
    this.raw = text;
    this.boxes = saved.boxes ?? {};
    for (const weapon of this.paid) if (!loadout.owned[weapon]) this.paid.delete(weapon);
    return true;
  }

  stagePurchase(item, loadout, walletRaw) {
    const { raw: prior, storage, progress } = this;
    if (this.unread !== false || !this.#current(prior)) return null;
    const next = structuredClone(loadout);
    const added = applyPurchase(item, next);
    const paid = new Set(this.paid), boxes = { ...this.boxes };
    if (item.kind === 'ammo') boxes[item.cal] = (boxes[item.cal] ?? 0) + added;
    if (item.kind === 'gun' || item.kind === 'melee') paid.add(item.weapon);
    const id = this.progress ? newReceipt() : undefined;
    const before = gearRecord(this, loadout, this.paid);
    const after = gearRecord(this, next, paid, this.receipt, boxes);
    after.payment = id;
    const pending = progress ? JSON.stringify({ account: this.account, scope: this.scope,
      purchase: { id, before, after, first: walletRaw === null } }) : prior;
    const done = JSON.stringify(after);
    if (!this.#replace(prior, pending)) return null;
    return {
      id,
      current: () => !this.unread && this.raw === prior && this.storage === storage
        && this.progress === progress && this.#current(pending),
      saveSession: () => this.#replace(prior, done),
      cancel: () => {
        if (!progress || this.progress !== progress || this.storage !== storage) return;
        // A lost acknowledgement can mean the debit actually committed.
        try {
          if (progressStatus(progress) === 'ready' && (progress.getItem(WALLET_KEY) ?? null) === walletRaw)
            this.#replace(pending, prior);
        } catch { /* leave the pair for reload */ }
      },
      publish: () => {
        Object.assign(loadout, next);
        this.paid = new Set([...paid].filter(key => next.owned[key]));
        this.boxes = after.boxes ?? {};
        this.payment = id;
        this.raw = pending;
        if (this.progress && !this.#replace(pending, done)) return false;
        this.raw = done;
        return true;
      },
    };
  }

  // The session and local stores cannot share a Web Storage write. Prepare
  // both possible loadouts in ONE session write before committing the home.
  stageSafe(loadout, next, weapon, first) {
    const prior = this.raw ?? null;
    if (this.unread || !this.#current(prior)) return null;
    const id = newReceipt();
    const paid = new Set(this.paid);
    paid.add(weapon);
    const before = gearRecord(this, loadout, paid);
    const after = gearRecord(this, next, paid, id);
    const pending = JSON.stringify({ account: this.account, scope: this.scope, safeMove: { id, before, after, first } });
    const done = JSON.stringify(after);
    return {
      id, previous: this.receipt,
      prepare: () => this.#replace(prior, pending),
      cancel: () => this.#replace(pending, prior),
      current: () => this.#current(pending),
      publish: () => {
        this.paid = new Set([...paid].filter(key => next.owned[key]));
        this.boxes = after.boxes ?? {};
        this.receipt = id;
        this.raw = pending;
        if (!this.#replace(pending, done)) return false;
        this.raw = done;
        return true;
      },
    };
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
