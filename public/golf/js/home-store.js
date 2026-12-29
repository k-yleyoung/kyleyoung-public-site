// Browser-local record of the homes you own: which ones, where you wake up, each home's weapon stash
// and door colour. Versioned; the first run imports listed houses bought with the older Homes & land
// purchase (wallet town.property.homes). Round two adds per-home decor and owned businesses (optional
// fields, so older saves read unchanged). Pure: storage is passed in.
import { readDecor } from './home-style.js';
import { BUSINESS_ID, readBusiness } from './home-business.js';
import { WALLET_KEY, browserProgress, canSwitch, commitProgress, progressLocks, progressStatus, readProgress, writeProgress } from './progress-session.js';

export const HOMES_KEY = 'cta.homes.v1';
export const HOMES_VERSION = 1;
export const DOOR_COLOURS = Object.freeze([
  ['Oxblood', 0x6d2328], ['Forest', 0x2f4a3a], ['Navy', 0x22324a], ['Black', 0x1d1e20], ['Sage', 0x7d8f78], ['Oak', 0x8a5a33],
].map(([name, value]) => Object.freeze({ name, value })));

const HOME_ID = /^home:\d{1,12}$/;
const GUN = /^[a-z][a-z0-9-]{1,23}$/;
const MAX_HOMES = 32, MAX_BUSINESSES = 16;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const validEntry = (gun, rounds) => GUN.test(gun) && Array.isArray(rounds) && rounds.length === 2
  && int(rounds[0], 0, 999999) && int(rounds[1], 0, 999999);
// Keep the legacy reader and nonzero records compatible. Only known safe
// items can be written with no count or rounds. The test checks this list
// against the arsenal without loading gameplay modules at startup.
const SAFE_ITEMS = new Set(['bat', 'knife', 'crowbar', 'pistol', 'revolver', 'smg', 'shotgun',
  'doublebarrel', 'rimfire', 'rifle', 'compact', 'hunting', 'sniper', 'frag', 'gas']);
const validItem = (gun, rounds) => validEntry(gun, rounds)
  && (rounds[0] > 0 || rounds[1] > 0 || SAFE_ITEMS.has(gun));

export function emptyHomes() {
  return { version: HOMES_VERSION, owned: [], spawn: null, stash: {}, door: {}, decor: {}, biz: {}, slept: 0, migrated: false };
}

export function readHomes(raw) {
  const out = emptyHomes();
  if (!raw || typeof raw !== 'object') return out;
  out.owned = Array.from(new Set((Array.isArray(raw.owned) ? raw.owned : []).filter((id) => typeof id === 'string' && HOME_ID.test(id)))).slice(0, MAX_HOMES);
  out.spawn = out.owned.includes(raw.spawn) ? raw.spawn : null;
  // An interrupted tab may still need its receipt after a sale or another
  // tab's move. Only opaque operation IDs travel with homes, never gear.
  if (Array.isArray(raw.safeMoves)) {
    const ids = raw.safeMoves.filter(id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id));
    if (ids.length) out.safeMoves = ids;
  }
  for (const id of out.owned) {
    const s = raw.stash?.[id];
    if (s && typeof s === 'object') {
      const kept = {};
      for (const [gun, rounds] of Object.entries(s)) {
        if (validEntry(gun, rounds)) kept[gun] = [rounds[0], rounds[1]];
      }
      if (Object.keys(kept).length) out.stash[id] = kept;
    }
    if (int(raw.door?.[id], 0, 0xffffff)) out.door[id] = raw.door[id];
    if (raw.decor?.[id] && typeof raw.decor[id] === 'object') out.decor[id] = readDecor(raw.decor[id]);
  }
  for (const [id, b] of Object.entries(raw.biz && typeof raw.biz === 'object' ? raw.biz : {}).slice(0, MAX_BUSINESSES)) {
    if (BUSINESS_ID.test(id)) out.biz[id] = readBusiness(b);
  }
  out.slept = Number.isFinite(raw.slept) ? raw.slept : 0;
  out.migrated = raw.migrated === true;
  return out;
}

export class HomeStore {
  constructor(storage = browserProgress(), lock) {
    this.storage = storage;
    this.memoryOnly = !storage?.setItem;
    this.lock = lock;
    this.state = emptyHomes();
    this.refresh();
  }
  refresh() {
    if (progressStatus(this.storage) !== 'ready') return false;
    if (this.memoryOnly && this.raw !== undefined) return this.state;
    try {
      const raw = readProgress(this.storage, HOMES_KEY) ?? null;
      const state = readHomes(JSON.parse(raw ?? 'null'));
      if (progressStatus(this.storage) !== 'ready') return false;
      this.raw = raw;
      this.state = state;
      return state;
    } catch { return false; }
  }
  // A payment uses the same mutations as regular play, on a detached copy.
  // Keep the exact source string for the wallet's comparison inside its lock.
  stage() {
    if (!this.refresh()) return null;
    const draft = new HomeStore(null);
    draft.state = readHomes(this.state);
    return {
      draft, expected: this.raw,
      publish: raw => { this.raw = raw; this.state = draft.state; },
    };
  }
  // All writers replace the entire record, including the business safes.
  // Queue the read and mutation together with the write. Wallet transactions
  // already hold this lock and only mutate private, synchronous memory drafts.
  #write(work, failure = false) {
    if (progressStatus(this.storage) !== 'ready') return failure;
    if (this.memoryOnly) return work();
    const locks = progressLocks(this.storage);
    try {
      const result = this.lock ? this.lock(work) : locks ? locks.request(WALLET_KEY, work) : work();
      if (!result?.then) return result;
      const pending = result.then(value => progressStatus(this.storage) === 'ready' ? value : failure, () => failure);
      this.pending = pending;
      pending.then(() => { if (this.pending === pending) this.pending = null; });
      return pending;
    } catch { return failure; }
  }
  #save(next, expected) {
    if (expected === undefined || progressStatus(this.storage) !== 'ready') return false;
    if (!this.memoryOnly) {
      try {
        const text = JSON.stringify(next);
        if ((readProgress(this.storage, HOMES_KEY) ?? null) !== expected
          || !writeProgress(this.storage, HOMES_KEY, text)
          || readProgress(this.storage, HOMES_KEY) !== text) return false;
        this.raw = text;
      } catch { return false; }
    }
    this.state = next;
    return true;
  }
  save(next = this.state) {
    // A direct save represents the snapshot at request time. Never pair an
    // old object with newer bytes installed while it waited for the lock.
    const expected = this.raw, snapshot = readHomes(next);
    return this.#write(() => this.#save(snapshot, expected));
  }
  /** Batch ordinary changes under one lock. Returns a promise on Web Locks. */
  edit(apply, failure = false) {
    return this.#write(() => {
      const staged = this.stage();
      if (!staged) return failure;
      const result = apply(staged.draft);
      return result && !result.then && this.#save(staged.draft.state, staged.expected) ? result : failure;
    }, failure);
  }
  change(fn, failure = false) {
    return this.edit(draft => fn(draft.state), failure);
  }
  owns(id) { return this.state.owned.includes(id); }
  /** First run: listed houses bought through the older Homes & land desk become owned listings. */
  migrate(legacyBuildingIds, listingIds) {
    return this.change((s) => {
      if (s.migrated) return false;
      s.migrated = true;
      for (const b of legacyBuildingIds ?? []) {
        if (s.owned.length >= MAX_HOMES) break;
        const id = 'home:' + b;
        if (listingIds.includes(id) && !s.owned.includes(id)) s.owned.push(id);
      }
      return true;
    });
  }
  /** Paid ownership changes are made on a draft under the wallet lock. */
  addOwned(id) {
    return this.change((s) => {
      if (typeof id !== 'string' || !HOME_ID.test(id) || s.owned.includes(id) || s.owned.length >= MAX_HOMES) return false;
      s.owned.push(id);
      return true;
    });
  }
  /**
   * A home sold: it is no longer owned nor the place you wake up, and its door colour and decor go with it.
   * Returns {id, stash, spawn} (the safe's contents, and whether it was the respawn point), or null if not owned.
   */
  removeOwned(id) {
    return this.change((s) => {
      const i = s.owned.indexOf(id);
      if (i < 0) return false;
      s.owned.splice(i, 1);
      const removed = { id, stash: s.stash[id] ?? {}, spawn: s.spawn === id };
      if (s.spawn === id) s.spawn = null;
      delete s.stash[id];
      delete s.door[id];
      delete s.decor[id];
      return removed;
    }, null);
  }
  setSpawn(id) {
    return this.change((s) => {
      const next = id && s.owned.includes(id) ? id : null;
      if (s.spawn === next) return false;
      s.spawn = next;
      return true;
    });
  }
  stash(id) { return this.state.stash[id] ?? {}; }
  // Called synchronously under the wallet lock, with the same validated
  // homes draft as a sale. No wallet debit or second queued home edit.
  moveSafe(staged, home, loadout, gear, weapon, update, current) {
    const { draft, expected } = staged;
    const { storage } = this;
    if (!current() || (!this.memoryOnly && expected !== this.raw)
      || JSON.stringify(draft.stash(home.id)) !== JSON.stringify(this.stash(home.id))) return false;
    if (!draft.owns(home.id) && (home.market || !draft.addOwned(home.id))) return false;
    const stash = { ...draft.stash(home.id) };
    // The startup save reader must not import the gameplay loadout code.
    const next = update(stash);
    if (!next || (Object.hasOwn(stash, weapon) && !validItem(weapon, stash[weapon]))
      || !draft.setStash(home.id, stash)) return false;
    if (!storage && !gear?.storage) {
      staged.publish(null);
      Object.assign(loadout, next);
      return true;
    }
    if (!canSwitch(storage) || !gear?.storage || gear.progress !== storage || gear.storage === storage) return false;
    const session = gear.stageSafe(loadout, next, weapon, expected === null);
    if (!session || draft.state.safeMoves?.includes(session.id)) return false;
    const clean = draft.state;
    // A tab that had to recover can retire its own old receipt on this
    // move, even if session cleanup keeps failing. Leave other tabs alone.
    if (clean.safeMoves?.includes(session.previous)) {
      clean.safeMoves = clean.safeMoves.filter(id => id !== session.previous);
      if (!clean.safeMoves.length) delete clean.safeMoves;
    }
    draft.state = { ...clean, safeMoves: [...(clean.safeMoves ?? []), session.id] };
    const text = JSON.stringify(draft.state);
    if (!session.prepare()) return false;
    if (!current() || !session.current() || !commitProgress(storage, [[HOMES_KEY, expected, text]])) {
      // A lost acknowledgement or an unfinished rollback needs recovery.
      // Never erase the prepared session unless the old home is certain.
      if (readProgress(storage, HOMES_KEY) === expected) session.cancel();
      return false;
    }
    if (!session.current()) return false;
    staged.publish(text);
    Object.assign(loadout, next);
    // Either cleanup can fail. Keep the receipt until the final session
    // record has been read back. Both sides are already recoverable.
    if (session.publish()) this.#save(clean, text);
    return true;
  }
  setStash(id, contents) {
    const kept = {};
    for (const [gun, rounds] of Object.entries(contents ?? {})) {
      if (validItem(gun, rounds)) kept[gun] = [rounds[0], rounds[1]];
    }
    return this.change((s) => {
      if (!s.owned.includes(id)) return false;
      if (Object.keys(kept).length) s.stash[id] = kept; else delete s.stash[id];
      return true;
    });
  }
  setDoor(id, colour) {
    return this.change((s) => {
      if (!s.owned.includes(id) || !int(colour, 0, 0xffffff)) return false;
      s.door[id] = colour;
      return true;
    });
  }
  decor(id) { return readDecor(this.state.decor[id]); }
  setDecor(id, decor) {
    return this.change((s) => {
      if (!s.owned.includes(id)) return false;
      s.decor[id] = readDecor(decor);
      return true;
    });
  }
  ownsBusiness(id) { return Object.hasOwn(this.state.biz, id); }
  business(id) { return this.state.biz[id] ?? null; }
  /** Mark a business owned, subject to the same limit as the save reader. */
  addBusiness(id, now = 0) {
    return this.change((s) => {
      if (typeof id !== 'string' || !BUSINESS_ID.test(id) || Object.hasOwn(s.biz, id)
        || Object.keys(s.biz).length >= MAX_BUSINESSES) return false;
      s.biz[id] = { cash: 0, carry: 0, bought: now };
      return true;
    });
  }
  /** Replace a business's safe state with `fn(current)`; false when not owned or unchanged. */
  updateBusiness(id, fn) {
    return this.change((s) => {
      const cur = s.biz[id];
      if (!cur) return false;
      const next = readBusiness({ ...cur, ...fn(cur) });
      if (next.cash === cur.cash && next.carry === cur.carry) return false;
      s.biz[id] = next;
      return true;
    });
  }
  markSlept(now) {
    return this.change((s) => { s.slept = now; return true; });
  }
}
