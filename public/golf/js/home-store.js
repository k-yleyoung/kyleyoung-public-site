// Browser-local record of the homes you own: which ones, where you wake up, each home's weapon stash
// and door colour. Versioned; the first run imports listed houses bought with the older Homes & land
// purchase (wallet town.property.homes). Round two adds per-home decor and owned businesses (optional
// fields, so older saves read unchanged). Pure: storage is passed in.
import { readDecor } from './home-style.js';
import { BUSINESS_ID, readBusiness } from './home-business.js';

export const HOMES_KEY = 'cta.homes.v1';
export const HOMES_VERSION = 1;
export const DOOR_COLOURS = Object.freeze([
  ['Oxblood', 0x6d2328], ['Forest', 0x2f4a3a], ['Navy', 0x22324a], ['Black', 0x1d1e20], ['Sage', 0x7d8f78], ['Oak', 0x8a5a33],
].map(([name, value]) => Object.freeze({ name, value })));

const HOME_ID = /^home:\d{1,12}$/;
const GUN = /^[a-z][a-z0-9-]{1,23}$/;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export function emptyHomes() {
  return { version: HOMES_VERSION, owned: [], spawn: null, stash: {}, door: {}, decor: {}, biz: {}, slept: 0, migrated: false };
}

export function readHomes(raw) {
  const out = emptyHomes();
  if (!raw || typeof raw !== 'object') return out;
  out.owned = Array.from(new Set((Array.isArray(raw.owned) ? raw.owned : []).filter((id) => typeof id === 'string' && HOME_ID.test(id)))).slice(0, 32);
  out.spawn = out.owned.includes(raw.spawn) ? raw.spawn : null;
  for (const id of out.owned) {
    const s = raw.stash?.[id];
    if (s && typeof s === 'object') {
      const kept = {};
      for (const [gun, rounds] of Object.entries(s)) {
        if (GUN.test(gun) && Array.isArray(rounds) && rounds.length === 2 && rounds.every((n) => int(n, 0, 999999))) kept[gun] = [rounds[0], rounds[1]];
      }
      if (Object.keys(kept).length) out.stash[id] = kept;
    }
    if (int(raw.door?.[id], 0, 0xffffff)) out.door[id] = raw.door[id];
    if (raw.decor?.[id] && typeof raw.decor[id] === 'object') out.decor[id] = readDecor(raw.decor[id]);
  }
  for (const [id, b] of Object.entries(raw.biz && typeof raw.biz === 'object' ? raw.biz : {}).slice(0, 16)) {
    if (BUSINESS_ID.test(id)) out.biz[id] = readBusiness(b);
  }
  out.slept = Number.isFinite(raw.slept) ? raw.slept : 0;
  out.migrated = raw.migrated === true;
  return out;
}

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export class HomeStore {
  constructor(storage = browserStorage()) {
    this.storage = storage;
    this.state = emptyHomes();
    this.refresh();
  }
  refresh() {
    let raw = null;
    try { raw = JSON.parse(this.storage?.getItem(HOMES_KEY) ?? 'null'); } catch { raw = null; }
    this.state = readHomes(raw);
    return this.state;
  }
  save() {
    try { this.storage?.setItem(HOMES_KEY, JSON.stringify(this.state)); return true; } catch { return false; }
  }
  change(fn) {
    this.refresh();
    const changed = fn(this.state);
    if (changed) this.save();
    return changed;
  }
  owns(id) { return this.state.owned.includes(id); }
  /** First run: listed houses bought through the older Homes & land desk become owned listings. */
  migrate(legacyBuildingIds, listingIds) {
    return this.change((s) => {
      if (s.migrated) return false;
      s.migrated = true;
      for (const b of legacyBuildingIds ?? []) {
        const id = 'home:' + b;
        if (listingIds.includes(id) && !s.owned.includes(id)) s.owned.push(id);
      }
      return true;
    });
  }
  /** Mark a home owned (the caller has already taken payment under the wallet lock). */
  addOwned(id) {
    return this.change((s) => {
      if (!HOME_ID.test(id) || s.owned.includes(id)) return false;
      s.owned.push(id);
      return true;
    });
  }
  /**
   * A home sold: it is no longer owned nor the place you wake up, and its door colour and decor go with it.
   * Returns {id, stash, spawn} (the safe's contents, and whether it was the respawn point), or null if not owned.
   */
  removeOwned(id) {
    let removed = null;
    this.change((s) => {
      const i = s.owned.indexOf(id);
      if (i < 0) return false;
      s.owned.splice(i, 1);
      removed = { id, stash: s.stash[id] ?? {}, spawn: s.spawn === id };
      if (s.spawn === id) s.spawn = null;
      delete s.stash[id];
      delete s.door[id];
      delete s.decor[id];
      return true;
    });
    return removed;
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
  setStash(id, contents) {
    return this.change((s) => {
      if (!s.owned.includes(id)) return false;
      const kept = {};
      for (const [gun, rounds] of Object.entries(contents ?? {})) {
        if (GUN.test(gun) && Array.isArray(rounds) && rounds.every((n) => int(n, 0, 999999)) && rounds[0] + rounds[1] > 0) kept[gun] = [rounds[0], rounds[1]];
      }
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
  /** Mark a business owned (payment already taken under the wallet lock). */
  addBusiness(id, now = 0) {
    return this.change((s) => {
      if (!BUSINESS_ID.test(id) || Object.hasOwn(s.biz, id)) return false;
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
