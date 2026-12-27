// Online save: the game's progress is copied to the site's save server (/golf/api/save) under a private key
// that only this browser knows. Phone › Settings › Private key shows the key, loads a save from another browser
// by its key, or starts a new account. Saves are found by private key only, never by internet address.
// main.js starts the upload loop once the game is running. Without the `golf-save` meta tag it stays off.
const meta = globalThis.document?.querySelector?.('meta[name="golf-save"]')?.content;
export const SAVE_API = (meta || '').replace(/\/$/, '');
export const CODE_KEY = 'cta.save.code';

/** The player's progress (money, homes, cars, looks, phone, stocks, Brett's guns, unlocks and records). */
export const CLOUD_KEYS = Object.freeze([
  'cta.wallet.v1', 'cta.homes.v1', 'cta.vehicles.v1', 'cta.appearance.v1', 'cta.wardrobe.v1', 'cta.first-tee-favor.v1',
  'cta.phone.v1', 'cta.portfolio.v1', 'cta.arsenal.v1', 'cta.shop-hangers.v1', 'cta.pawn-paint.v1', 'cta.localFavorites.v1',
  'cta.park-lane-circuit.v1', 'cta.polk-street-loop.v1', 'cta.lakeview-grand-prix.v1',
  'cta.square-after-dark.v1', 'cta.harvester-loop.v1', 'cta.thirty-six-loop.v1', 'cta.north-county-gravel.v1', 'cta.river-bottom-run.v1', 'cta.driftBest',
]);
/** Progress kept one key per item: postcards found, sparring wins per level, boat-trip records. */
export const CLOUD_PREFIXES = Object.freeze(['cta.postcard.v1.', 'cta.sparring.wins.v1.', 'cta.boat.']);
/** The save server keeps at most 64 values per save; stay under it. */
export const CLOUD_MAX_KEYS = 60;
/** Keys of systems that were removed (Brett's bank, radio library and realty name, the address lookup). */
export const RETIRED_KEYS = Object.freeze(['cta.bank.v1', 'cta.stations.v1', 'cta.name', 'cta.save.fresh']);
const CODE = /^[a-z0-9_-]{8,64}$/;

export const isCloudKey = (key) => typeof key === 'string' && (CLOUD_KEYS.includes(key)
  || CLOUD_PREFIXES.some((prefix) => key.startsWith(prefix) && key.length > prefix.length && !key.endsWith('.replay')));

/** Every key in a Storage (or a test double with getItem/key/length, or a plain object of strings). */
export function storageKeys(storage) {
  if (!storage) return [];
  if (typeof storage.key === 'function' && Number.isInteger(storage.length)) {
    const out = [];
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k != null) out.push(k); }
    return out;
  }
  return Object.keys(storage);
}

/** The synced values on this browser: fixed keys first, then per-item keys, capped for the server. */
export function snapshot(storage) {
  const keys = storageKeys(storage).filter(isCloudKey)
    .sort((a, b) => (CLOUD_KEYS.includes(b) - CLOUD_KEYS.includes(a)) || a.localeCompare(b)).slice(0, CLOUD_MAX_KEYS);
  const out = {};
  for (const k of keys) {
    const v = storage.getItem(k);
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

/** Remove the synced progress (and the retired keys) from this browser. Settings and the private key stay. */
export function clearProgress(storage) {
  for (const k of storageKeys(storage)) if (isCloudKey(k) || RETIRED_KEYS.includes(k)) storage.removeItem(k);
}

/** Replace this browser's progress with a saved one: every synced key is written or removed. */
export function applySave(storage, data) {
  clearProgress(storage);
  for (const [k, v] of Object.entries(data && typeof data === 'object' ? data : {})) if (isCloudKey(k) && typeof v === 'string') storage.setItem(k, v);
}

/** A typed key as the server spells it, or null: spaces dropped, lower case. */
export function normaliseCode(text) {
  const code = String(text ?? '').replace(/\s+/g, '').toLowerCase();
  return CODE.test(code) ? code : null;
}

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

let last = '';
let busy = null;
let stopped = false;
let warned = false;
let started = false;

async function request(code, body) {
  const url = `${SAVE_API}/save${code ? '?code=' + encodeURIComponent(code) : ''}`;
  const init = body ? { method: 'PUT', body, keepalive: body.length < 60_000 } : {};
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout?.(10_000) });
  if (!res.ok) throw new Error('save server ' + res.status);
  return res.json();
}

/**
 * Upload this browser's progress when it changed. True when the server has the current values.
 * `force` uploads even an empty save (to make a key for a brand-new player). Never throws.
 */
export function push(storage = browserStorage(), { force = false } = {}) {
  if (busy) return busy.then(() => push(storage, { force }));
  if (!SAVE_API || !storage || stopped) return Promise.resolve(false);
  const upload = async () => {
    try {
      const body = JSON.stringify(snapshot(storage));
      const code = storage.getItem(CODE_KEY);
      if (body === last && code) return true;
      if (body === '{}' && !force) return false;
      const res = await request(code, body);
      if (typeof res?.code === 'string' && CODE.test(res.code)) storage.setItem(CODE_KEY, res.code);
      last = body;
      warned = false;
      return true;
    } catch (err) {
      if (!warned) { warned = true; console.warn('Online save unavailable; progress stays on this browser.', err?.message ?? err); }
      return false;
    }
  };
  // Cleared by the promise itself, after this assignment: an unchanged save ends before `upload` first waits, and
  // clearing it in there left `busy` set for good, so the next call queued behind it forever and froze the page.
  busy = upload().finally(() => { busy = null; });
  return busy;
}

export const saveCode = (storage = browserStorage()) => { try { return storage?.getItem(CODE_KEY) ?? null; } catch { return null; } };

/** This browser's private key, uploading first so the key opens the current progress. Null if unreachable. */
export async function makeKey(storage = browserStorage()) {
  const ok = await push(storage, { force: true });
  return ok ? saveCode(storage) : null;
}

/**
 * A fresh account on this browser: the current one is uploaded and stays online under its key, then the same
 * keys the cloud syncs are cleared and the game reloads. False (nothing changed) if the upload failed.
 */
export async function newAccount(storage = browserStorage(), reload = () => globalThis.location?.reload()) {
  if (!storage) return false;
  if (SAVE_API && !await makeKey(storage)) return false;
  stopped = true; // the reload must not upload the cleared values over the old account
  clearProgress(storage);
  storage.removeItem(CODE_KEY);
  reload();
  return true;
}

/** Load the save that belongs to a private key, replacing this browser's progress. {ok, status}. */
export async function loadCode(text, storage = browserStorage(), reload = () => globalThis.location?.reload()) {
  const code = normaliseCode(text);
  if (!code) return { ok: false, status: 'invalid' };
  if (!SAVE_API || !storage) return { ok: false, status: 'offline' };
  let saved;
  try { saved = await request(code); } catch { return { ok: false, status: 'unreachable' }; }
  if (!saved?.data || typeof saved.data !== 'object') return { ok: false, status: 'missing' };
  stopped = true; // the reload must not upload the old values over the ones just loaded
  applySave(storage, saved.data);
  storage.setItem(CODE_KEY, code);
  reload();
  return { ok: true, status: 'loaded' };
}

/** Start uploading changes every ten seconds and when the tab is hidden. Safe to call more than once. */
export function startCloud() {
  if (started || !SAVE_API) return false;
  started = true;
  push();
  setInterval(() => { push(); }, 10_000);
  globalThis.document?.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });
  return true;
}
