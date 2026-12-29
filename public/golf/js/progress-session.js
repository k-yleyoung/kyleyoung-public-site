// One binding per game page, established before any progress consumers load.
// No storage access on import. Standalone stores (including single-record adapters
// that ignore the key) have no account protocol unless explicitly opened here.
export const CODE_KEY = 'cta.save.code';
export const JOURNAL = 'cta.save.rollback.v1';
export const PREPARING = 'cta.save.preparing.v1';
export const GENERATION = 'cta.save.generation.v1';
export const RECEIPT = 'cta.save.binding.v1';
export const TRANSACTION = 'cta.save.transaction.v1';
export const WALLET_KEY = 'cta.wallet.v1';
export const GARAGE_PENDING = Object.freeze(Array.from({ length: 4 }, (_, i) => 'cta.garage.pending.v1.' + i));
const LOCK = 'cta.progress.v1';
const owners = new WeakMap();
let admitted = false;

// Never upgrade a page that started without storage into a writer mid-game.
// Keep only weak references to the chosen browser store. Injected single-record
// adapters have no browser identity or coordination requirements.
export function browserProgress() {
  try {
    const storage = globalThis.localStorage;
    return storage && (!admitted || owners.has(storage)) && !owners.get(storage)?.detached ? storage : null;
  } catch { return null; }
}

export function beginBrowserProgress(onStop) {
  const storage = browserProgress();
  admitted = true;
  let locks;
  try { locks = globalThis.navigator?.locks; } catch { locks = null; }
  return beginProgress(storage, locks, onStop, () => globalThis.indexedDB);
}

function independent(storage) {
  if (typeof globalThis.Storage === 'function' && storage instanceof globalThis.Storage) return false;
  try { return !admitted || storage !== globalThis.localStorage; } catch { return true; }
}

export function progressLocks(storage) { return owners.get(storage)?.locks; }
export function canSwitch(storage) {
  return !!storage && (owners.has(storage) ? !!progressLocks(storage) : independent(storage));
}

// Pre-coordination local writers cannot be drained by a newer tab. Ask the
// player to close those versions before explicitly recovering their payment.
export function localPaymentPending(storage) {
  const owner = owners.get(storage);
  if (!owner?.database || owner.locks || owner.detached) return false;
  try {
    const tx = JSON.parse(storage.getItem(TRANSACTION));
    return tx?.version === 1 && !('coordinator' in tx) && sameOwner(storage, tx);
  } catch { return false; }
}

// Revision changes even on rollback. Account scopes session-only gear and
// returns to its previous value on rollback. Neither field is a private key.
export function generation(text) {
  if (text == null) return { revision: 0, account: 0 };
  const { revision, account } = JSON.parse(text);
  if (!Number.isSafeInteger(revision) || !Number.isSafeInteger(account)
    || account < 0 || account > revision) throw new Error('Invalid save generation');
  return { revision, account };
}

// A released tab may rewrite CODE_KEY long after a switch. Keep the intended
// identity separately on this device. Hash only at admission or account change.
export async function keyFingerprint(code) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function receiptFor(text, fingerprint = 'guest') {
  const { revision, account } = generation(text);
  return revision + ':' + account + ':' + fingerprint;
}

export function progressAccount(storage) {
  const owner = owners.get(storage);
  if (progressStatus(storage) !== 'ready') throw new Error('Save interrupted');
  return generation(owner ? owner.generation : storage?.getItem(GENERATION)).account;
}

function retire(owner, notify = true) {
  const first = !owner.stale;
  owner.stale = true;
  owner.release?.();
  owner.release = null;
  if (first && notify) owner.onStop?.();
}

function sameBinding(storage, owner, code = owner.code, receipt = owner.receipt) {
  return storage.getItem(CODE_KEY) === code && storage.getItem(GENERATION) === owner.generation
    && storage.getItem(RECEIPT) === receipt;
}

// Check the journal last, immediately before the caller's synchronous operation.
// A failed check is permanent for this page, even if the old identity reappears.
export function progressStatus(storage) {
  const owner = owners.get(storage);
  try {
    // Transactions are short and do not replace the account. A concurrent
    // read must wait or retry, but a normal payment must not retire every tab.
    if ((owner || storage?.removeItem) && storage.getItem(TRANSACTION) != null) return 'recovery';
    if (!owner) {
      // A marked store always requires asynchronous admission, even through
      // a newly constructed adapter. Leave standalone legacy stores alone.
      return !storage || (independent(storage) && (!storage.removeItem || storage.getItem(RECEIPT) == null))
        ? 'ready' : 'storage';
    }
    const changed = !sameBinding(storage, owner);
    const pending = storage.getItem(PREPARING) != null || storage.getItem(JOURNAL) != null;
    if (changed || pending) owner.mismatch = false;
    if (owner.mismatch) return 'mismatch';
    if (!owner.stale && !changed && !pending) return owner.checking ? 'busy' : 'ready';
    retire(owner);
    return pending ? 'recovery' : 'restart';
  } catch {
    if (owner) retire(owner);
    return 'storage';
  }
}

// Old local-only builds could leave a payment journal without Web Locks.
// Serialize their recovery across documents with an empty IndexedDB store.
// A readwrite transaction owns the store while its request callback runs.
// Never hold it across an await or use it for account replacement.
function localRecovery(owner, work) {
  return new Promise((resolve, reject) => {
    const open = owner.database().open('cta.local-recovery.v1', 1);
    let waiting = true;
    const fail = () => {
      waiting = false;
      clearTimeout(timer);
      reject(new Error('Local recovery unavailable'));
    };
    const timer = setTimeout(fail, 5000);
    open.onerror = fail;
    open.onupgradeneeded = () => open.result.createObjectStore('gate');
    open.onsuccess = () => {
      const db = open.result;
      try {
        if (!waiting) return;
        const gate = db.transaction('gate', 'readwrite');
        gate.onabort = fail;
        const request = gate.objectStore('gate').get(0);
        request.onsuccess = () => {
          if (!waiting) return; // never run a late undo after timeout
          waiting = false;
          clearTimeout(timer);
          try { resolve(work()); } catch (err) { reject(err); }
        };
      } catch { fail(); }
      finally { db.close(); }
    };
  });
}

// A payment marker alone cannot distinguish a crash from a live payment.
// Recheck under the writer's lock. A timeout only means the wallet is busy.
export async function settledProgressStatus(storage) {
  const status = progressStatus(storage);
  const owner = owners.get(storage);
  if (status !== 'recovery' || !owner || owner.stale) return status;
  const check = () => progressStatus(storage);
  try {
    if (owner.locks) return await owner.locks.request(WALLET_KEY, { signal: AbortSignal.timeout(5000) }, check);
    if (localPaymentPending(storage)) return await localRecovery(owner, check);
    return check();
  } catch {
    const current = check();
    return current === 'recovery' && !owner.stale ? 'busy' : current;
  }
}

export async function beginProgress(storage, locks, onStop, database) {
  if (!storage || owners.has(storage)) return settledProgressStatus(storage);
  const owner = { locks: typeof locks?.request === 'function' ? locks : null, database, checking: true };
  owners.set(storage, owner);
  try {
    if (storage.getItem(PREPARING) != null || storage.getItem(JOURNAL) != null) {
      retire(owner);
      return 'recovery';
    }
    owner.generation = storage.getItem(GENERATION);
    owner.code = storage.getItem(CODE_KEY);
    owner.receipt = storage.getItem(RECEIPT);
    generation(owner.generation);
    if (owner.receipt != null) {
      const identity = owner.code == null ? 'guest' : await keyFingerprint(owner.code);
      owner.mismatch = !owner.stale && owner.receipt !== receiptFor(owner.generation, identity);
    }
    if (owner.locks && !owner.stale && !owner.mismatch) {
      // Other players share this lock. Only a prepared switch drains readers.
      await new Promise((admitted, reject) => {
        locks.request(LOCK, { mode: 'shared' }, () => new Promise(release => {
          owner.release = release;
          admitted();
        })).catch(reject);
      }).catch(() => {
        // A denied lock in an otherwise coordinated browser cannot safely
        // participate. Let this page play in memory until its next admission.
        owner.locks = null;
        owner.detached = true;
        retire(owner, false);
      });
      if (owner.detached) return 'ready';
    }
    owner.onStop = onStop;
    // Recheck all inputs after hashing and lock acquisition. A payment or
    // switch journal takes priority even if the current key looks wrong.
    owner.checking = false;
    const status = await settledProgressStatus(storage);
    if (status === 'recovery' || status === 'mismatch') retire(owner, false);
    return status;
  } catch {
    retire(owner);
    return 'storage';
  }
}

// Called even offline. Recheck live identity for delayed notifications. A clear
// can erase *all* the evidence, including a guest's generation.
export function progressChanged(storage, key) {
  const owner = owners.get(storage);
  if (!owner) return false;
  if (key == null) { owner.mismatch = false; retire(owner); }
  else if (key !== PREPARING && key !== JOURNAL && key !== GENERATION && key !== CODE_KEY && key !== RECEIPT) return false;
  return progressStatus(storage) !== 'ready';
}

export function readProgress(storage, key) {
  if (progressStatus(storage) !== 'ready') return null;
  const value = storage?.getItem(key);
  return progressStatus(storage) === 'ready' ? value : null;
}

// Pass the serialized string, or null to remove. Keep existing quota handling at
// the call site. Never cache permission across a callback, stringify or await.
export function writeProgress(storage, key, value) {
  if (progressStatus(storage) !== 'ready') return false;
  if (value === null) storage?.removeItem(key);
  else storage?.setItem(key, value);
  return true;
}

// Deliberately limited to the records participating in local purchases,
// settlements and migrations. Device settings and account metadata are never
// transaction targets. The transaction itself must never be exported.
const settlementKeys = new Set([WALLET_KEY, 'cta.bank.v1', 'cta.homes.v1', 'cta.vehicles.v1',
  'cta.portfolio.v1', 'cta.arsenal.v1', 'cta.shop-hangers.v1', 'cta.pawn-paint.v1',
  'cta.appearance.v1', 'cta.wardrobe.v1', 'cta.first-tee-favor.v1', 'cta.localFavorites.v1', ...GARAGE_PENDING]);
const raw = value => value === null || typeof value === 'string';

function validChanges(changes) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 8) return false;
  const seen = new Set();
  for (const row of changes) {
    if (!Array.isArray(row) || row.length !== 3) return false;
    const [key, before, after] = row;
    if (!settlementKeys.has(key) || seen.has(key) || !raw(before) || !raw(after)) return false;
    seen.add(key);
  }
  return true;
}

function sameOwner(storage, tx) {
  return storage.getItem(PREPARING) == null && storage.getItem(JOURNAL) == null
    && (storage.getItem(CODE_KEY) ?? null) === tx.code && (storage.getItem(GENERATION) ?? null) === tx.generation;
}

// Some providers throw after writing, or refuse a write without throwing.
// Resolve a lost acknowledgement by reading again, never by repeating a debit.
function verified(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch { /* compare the stored bytes below */ }
  try { return (storage.getItem(key) ?? null) === value; }
  catch { return (storage.getItem(key) ?? null) === value; }
}

function finish(storage, tx, text, undo, disputed = null) {
  const owns = () => sameOwner(storage, disputed ?? tx) && storage.getItem(TRANSACTION) === text
    && (!disputed || storage.getItem(RECEIPT) === disputed.receipt);
  if (!owns()) return false;
  // A crash may have interrupted either the original writes or their undo.
  // Never overwrite a third value left by a different writer.
  const writes = [];
  for (const [key, before, after] of tx.changes) {
    const current = storage.getItem(key) ?? null;
    const value = undo ? before : after;
    if (current !== before && (!undo || current !== after)) return false;
    if (current !== value) writes.push([key, value, (value?.length ?? 0) - (current?.length ?? 0)]);
  }
  // Free space first on both paths, including restoration under quota.
  for (const [key, value] of writes.sort((a, b) => a[2] - b[2])) {
    if (!owns() || !verified(storage, key, value)) return false;
  }
  if (!tx.changes.every(row => (storage.getItem(row[0]) ?? null) === row[undo ? 1 : 2])) return false;
  if (!owns()) return false;
  // A confirmed recovery restores the verified key last, with the transaction
  // still in place. An interruption here can resume through ordinary undo.
  if (disputed && (!verified(storage, CODE_KEY, tx.code) || !sameOwner(storage, tx)
    || storage.getItem(RECEIPT) !== disputed.receipt || storage.getItem(TRANSACTION) !== text)) return false;
  return verified(storage, TRANSACTION, null);
}

function undoTransaction(storage, text, legacyOnly = false) {
  try {
    const tx = JSON.parse(text);
    if (tx?.version !== 1 || !raw(tx.code) || !raw(tx.generation) || !validChanges(tx.changes)) return false;
    if ('coordinator' in tx && (legacyOnly || tx.coordinator !== 'web-locks')) return false;
    const owner = owners.get(storage);
    if (owner && (owner.mismatch || tx.code !== (owner.code ?? null) || tx.generation !== (owner.generation ?? null)
      || storage.getItem(RECEIPT) !== owner.receipt)) return false;
    generation(tx.generation);
    return finish(storage, tx, text, true);
  } catch { return false; }
}

/** Called under the wallet lock, or acquire local exclusion for legacy undo.
 * A local-only page cannot undo a payment made under another coordinator. */
export function recoverTransaction(storage, text) {
  if (canSwitch(storage)) return undoTransaction(storage, text);
  if (!localPaymentPending(storage)) return false;
  return localRecovery(owners.get(storage), () => undoTransaction(storage, text, true));
}

// Only a stopped page with an independent receipt can offer this exception.
// Capture each row before hashing. Even a change from one legal endpoint to
// the other while the player decides invalidates the offer.
export async function preparePaymentRecovery(storage, text) {
  const owner = owners.get(storage);
  if (!owner?.locks || !owner.stale || !owner.mismatch || !owner.receipt) return null;
  const tx = JSON.parse(text);
  const validCode = code => typeof code === 'string' && /^[a-z0-9_-]{8,64}$/.test(code);
  if (tx?.version !== 1 || tx.coordinator !== 'web-locks' || !validChanges(tx.changes)
    || tx.generation !== owner.generation || tx.code === owner.code
    || !validCode(owner.code) || (tx.code !== null && !validCode(tx.code))) return null;
  const rows = tx.changes.map(([key]) => storage.getItem(key));
  if (!tx.changes.every(([, a, b], i) => rows[i] === a || rows[i] === b)) return null;
  // A marked guest predates first-key assignment. Only an explicit null
  // with the corresponding guest receipt can authorize removing a stray key.
  const identity = tx.code === null ? 'guest' : await keyFingerprint(tx.code);
  if (owner.receipt !== receiptFor(tx.generation, identity)) return null;
  const current = () => owner.mismatch && sameOwner(storage, owner) && storage.getItem(RECEIPT) === owner.receipt
    && storage.getItem(TRANSACTION) === text && tx.changes.every(([key], i) => storage.getItem(key) === rows[i]);
  return current() ? () => current() && finish(storage, tx, text, true, owner) : null;
}

/**
 * Call synchronously inside the existing wallet lock, after refreshing all
 * affected records. Each row is [key, expectedRaw, nextRaw], with null for
 * absence/removal. Never write a staged value separately. Publish in-memory
 * results only on true. On false discard them and refresh before retrying.
 * A lost acknowledgement may require reload to learn whether the debit took.
 * Removal of the verified transaction record commits a journaled payment.
 * Without coordination only an atomic single-key write is supported.
 */
export function commitProgress(storage, changes) {
  let text;
  try {
    if (!validChanges(changes) || progressStatus(storage) !== 'ready') return false;
    if (!storage) return true; // wholly in-memory guest
    const matches = () => changes.every(([key, value]) => (storage.getItem(key) ?? null) === value);
    if (!matches()) return false;
    const owner = owners.get(storage);
    // No sequence of marker checks excludes another uncoordinated publisher.
    // Single-key guest writes need no undo record or startup recovery.
    if (owner && !owner.locks) {
      if (changes.length !== 1 || progressStatus(storage) !== 'ready') return false;
      try { return verified(storage, changes[0][0], changes[0][2]); }
      catch { retire(owner); return false; }
    }
    // A standalone single-record adapter cannot host an undo record.
    if (!storage.removeItem) return !owner && changes.length === 1 && changes[0][2] !== null
      && verified(storage, changes[0][0], changes[0][2]);
    const tx = { version: 1, code: storage.getItem(CODE_KEY) ?? null,
      generation: storage.getItem(GENERATION) ?? null, changes: changes.map(([k, a, b]) => [k, a, b]) };
    if (owner) tx.coordinator = 'web-locks';
    generation(tx.generation);
    text = JSON.stringify(tx);
    if (!sameOwner(storage, tx) || !matches() || progressStatus(storage) !== 'ready') return false;
    if (!verified(storage, TRANSACTION, text)) return false;
    if (finish(storage, tx, text, false)) return true;
  } catch { /* only the still-present matching journal authorizes undo */ }
  if (text && !undoTransaction(storage, text)) {
    const owner = owners.get(storage);
    if (owner) retire(owner);
  }
  return false;
}

function bindingIntact(storage, owner, code, receipt) {
  return sameBinding(storage, owner, code, receipt) && storage.getItem(TRANSACTION) == null
    && storage.getItem(PREPARING) == null && storage.getItem(JOURNAL) == null;
}

// Only the tab that received the first upload acknowledgement may promote its
// guest in place. Publish the intended identity FIRST. A crash between writes
// then leaves a recoverable mismatch, never a newly trusted unmarked key.
export function assignFirstCode(storage, code, fingerprint) {
  if (!canSwitch(storage) || !code || storage.getItem(CODE_KEY) != null || storage.getItem(JOURNAL) != null
    || progressStatus(storage) !== 'ready') return false;
  const owner = owners.get(storage);
  let receipt = null;
  if (owner && fingerprint != null) {
    receipt = receiptFor(owner.generation, fingerprint);
    if (!verified(storage, RECEIPT, receipt)) return false;
    if (!bindingIntact(storage, owner, null, receipt)) { retire(owner); return false; }
  } else if (!independent(storage) || owner?.receipt != null) return false; // legacy standalone caller only
  if (!verified(storage, CODE_KEY, code)) {
    if (owner && receipt) retire(owner);
    return false;
  }
  if (owner) { owner.code = code; owner.receipt = receipt; }
  return storage.getItem(JOURNAL) == null && progressStatus(storage) === 'ready';
}

// Explicit recovery under save -> wallet -> exclusive gameplay. Only a fresh
// admission that actually compared the fingerprint can authorize this. Keep
// every game record and its account scope, even if either write is interrupted.
export function detachMismatchedCode(storage) {
  if (!canSwitch(storage) || progressStatus(storage) !== 'mismatch') return false;
  const owner = owners.get(storage);
  const guest = receiptFor(owner.generation);
  owner.mismatch = false;
  return verified(storage, RECEIPT, guest) && bindingIntact(storage, owner, owner.code, guest)
    && verified(storage, CODE_KEY, null) && bindingIntact(storage, owner, null, guest);
}

// Called under the save and wallet locks. PREPARING contains no undo data.
// Keep exclusion through the synchronous comparison, journal, install and commit.
export function drainProgress(storage, work) {
  if (!canSwitch(storage)) throw new Error('Coordination unavailable');
  const owner = owners.get(storage);
  if (!owner) return work();
  retire(owner);
  return owner.locks.request(LOCK, { mode: 'exclusive', signal: AbortSignal.timeout(5000) }, work);
}
