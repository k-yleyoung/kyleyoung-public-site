// A start asks for some five hundred files, and players lose a few: a phone changes networks, a lift door closes, a server
// is busy for a moment. One lost request must not end the game. Map files and pictures are asked for again. A module
// cannot be: for as long as the page lives the browser remembers that it failed. So the lost ones are fetched into the
// browser's store and the page starts over, twice at most (startOver).

const PAUSES = [500, 2000, 5000, 10000]; // ms before each further try
const PATIENCE = 45000; // ms after the first loss with no new try
const SILENCE = 20; // s in which nothing at all arrived: what is still open then has been lost
const ABREAST = 4e6, LONGEST = 90; // bytes that may come side by side, so that none is done before all are; s
const TIMES = 'golf.startover', MOST = 2;

// ---------- requests that never answer ----------

const watches = new Set();
let clock = null, listening = false;

/** Something has arrived: the connection is slow, not dead. */
export function heard() { for (const watch of watches) watch.quiet = 0; }

let bytes = 0, until = 0; // finished so far, and when the last of it was (ms)
/** Finished requests (PerformanceResourceTiming): how much came in what time tells how long silence may last here. */
export function heardOf(entries) {
  for (const { encodedBodySize = 0, responseEnd = 0 } of entries) { bytes += encodedBodySize; until = Math.max(until, responseEnd); }
  heard();
}
/** Seconds of silence that mean loss: `least`, or on a slow line the time that ABREAST takes there. */
const patience = (least) => (bytes ? Math.max(least, Math.min(LONGEST, ABREAST * until / bytes / 1000)) : least);

/**
 * Tells once nothing has arrived for `seconds`; returns how to end the watch. A request may wait its turn behind the
 * others for minutes on a slow connection, so only silence counts. It is counted in ticks: a page that was busy itself for
 * nine seconds, or asleep in a pocket, has not been waiting.
 */
export function onSilence(tell, seconds = SILENCE) {
  if (!listening && typeof document !== 'undefined') {
    listening = true;
    try { new PerformanceObserver((list) => heardOf(list.getEntries())).observe({ type: 'resource', buffered: true }); } catch { /* then only what is read here counts */ }
  }
  const watch = { quiet: 0, seconds, tell };
  watches.add(watch);
  if (clock === null) {
    clock = setInterval(() => {
      for (const w of [...watches]) if (++w.quiet >= patience(w.seconds)) { watches.delete(w); w.tell(); }
      if (!watches.size) { clearInterval(clock); clock = null; }
    }, 1000);
    clock.unref?.(); // Node
  }
  return () => { watches.delete(watch); };
}

// ---------- files and pictures ----------

let trouble = null;
/** `tell()` is called when something has been lost more than once, for the loading screen. */
export function onTrouble(tell) { trouble = tell; }

/** The time given, or less when the device finds a network again. */
const pause = (ms) => new Promise((resolve) => {
  const go = () => { clearTimeout(timer); globalThis.removeEventListener?.('online', go); resolve(); };
  const timer = setTimeout(go, ms);
  globalThis.addEventListener?.('online', go);
});

async function bodyOf(response) {
  if (!response.body?.getReader) return response.arrayBuffer();
  const reader = response.body.getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    heard();
    parts.push(value);
    size += value.byteLength;
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.byteLength; }
  return all.buffer;
}

async function once(url, fetchImpl, options) {
  const stop = new AbortController();
  let end;
  const silent = new Promise((_, lost) => {
    end = onSilence(() => { const error = new Error('No answer'); lost(error); stop.abort(error); });
  });
  silent.catch(() => {});
  try {
    const response = await Promise.race([fetchImpl(url, { ...options, signal: stop.signal }), silent]);
    heard();
    const { ok, status } = response, bytes = ok ? await Promise.race([bodyOf(response), silent]) : new ArrayBuffer(0);
    return { ok, status, type: response.headers?.get('content-type') ?? '', arrayBuffer: async () => bytes, json: () => new Response(bytes).json() };
  } finally { end(); }
}

/** An answer that may be another one in a moment; "not found" stays. */
const passing = (status) => status === 408 || status === 425 || status === 429 || status >= 500;

/**
 * fetch for a whole file, asked for again after a loss. Resolves with what a Response has ({ ok, status, arrayBuffer,
 * json }) once every byte is here; rejects, or passes on the server's refusal, after the last try.
 * `fresh`: past whatever the browser has stored of it.
 */
export async function steadyFetch(url, fetchImpl = globalThis.fetch.bind(globalThis), { fresh = false } = {}) {
  let since = 0;
  for (let turn = 0; ; turn++) {
    let answer = null, error = null;
    try { answer = await once(url, fetchImpl, turn || fresh ? { cache: 'reload' } : {}); } catch (err) { error = err; }
    if (answer && !passing(answer.status)) return answer;
    since ||= performance.now();
    if (turn === PAUSES.length || performance.now() - since > PATIENCE) {
      if (answer) return answer;
      throw error;
    }
    if (turn) trouble?.();
    await pause(PAUSES[turn]);
  }
}

/** A picture by `load(address)`, a promise. If that fails or never ends, its bytes are fetched again and loaded from memory. */
export async function steadyPicture(address, load) {
  let end;
  try {
    return await Promise.race([load(address), new Promise((_, lost) => { end = onSilence(() => lost(new Error('No answer'))); })]);
  } catch (error) {
    const answer = await steadyFetch(address, undefined, { fresh: true });
    if (!answer.ok) throw error;
    const own = URL.createObjectURL(new Blob([await answer.arrayBuffer()], { type: answer.type }));
    try { return await load(own); } finally { URL.revokeObjectURL(own); }
  } finally { end?.(); }
}

// ---------- modules ----------

/** Fetches the files of modules that load during play, again if lost, before their import: a failed import stays failed. */
export const fetchAhead = (addresses) => Promise.all(addresses.filter((a) => /^https?:/.test(a)).map((a) => steadyFetch(a)));

/** The modules asked for ahead of their import, by address: true once lost, gone once here. */
export class ModuleWatch {
  open = new Map();
  waiting = [];
  silent = false; // nothing came any more (silence)
  mute = false; // an older browser: it neither fetches ahead nor says what failed

  add(link) {
    const { href } = link;
    if (!link.relList?.supports?.('modulepreload')) { this.mute = true; return; }
    this.open.set(href, false);
    link.onload = () => { this.open.delete(href); heard(); this.#tell(); };
    link.onerror = () => { this.open.set(href, true); heard(); this.#tell(); };
  }

  /** The addresses that failed; `all`: and those nothing was heard of. */
  lost(all = false) { return [...this.open].filter(([, failed]) => failed || all).map(([href]) => href); }

  #tell() { if (this.waiting.length && [...this.open.values()].every(Boolean)) for (const go of this.waiting.splice(0)) go(); }

  /** Resolves when none is on its way any more, or nothing has come for a while. */
  settled() {
    if (this.silent) return Promise.resolve(); // that wait is over already
    return new Promise((resolve) => {
      const end = onSilence(resolve);
      this.waiting.push(() => { end(); resolve(); });
      this.#tell();
    });
  }

  /** Rejects when modules stopped coming, until `done` settles. */
  silence(done) {
    return new Promise((_, lost) => {
      let end;
      const wait = () => { end = onSilence(() => { if (!this.open.size && !this.mute) return wait(); this.silent = true; lost(new ModulesLost(new Error('No answer'))); }); };
      wait();
      const stop = () => end();
      done.then(stop, stop);
    });
  }
}

export class ModulesLost extends Error {
  constructor(cause) { super('Modules did not arrive', { cause }); this.name = 'ModulesLost'; }
}

/** Whether an import() failed because a file did not come, by the words of Chrome, Firefox and Safari. */
export const notDelivered = (error) => error instanceof TypeError && /module/i.test(error.message);

const session = () => { try { return globalThis.sessionStorage ?? null; } catch { return null; } };
/** The city shows, or the player starts over by hand: the next loss has its full number of tries again. */
export function startedWell() { try { session()?.removeItem(TIMES); } catch { /* no storage, nothing counted */ } }

/**
 * Fetches the lost modules and loads the page again: same address, same seat in the room (its key is in the session). What
 * else is under way (`meanwhile`) is let in first, because the next start needs it too and finds it in the browser's store.
 * Resolves with false when starting over is of no use: done twice already, or the files still do not come.
 */
export async function startOver(watch, meanwhile = null, reload = () => location.reload()) {
  const store = session();
  let times;
  try { times = Number(store.getItem(TIMES)) || 0; } catch { return false; } // without a count it might never end
  if (times >= MOST) return false;
  await Promise.all([watch.settled(), Promise.resolve(meanwhile).catch(() => {})]);
  const lost = watch.lost(true);
  try {
    const answers = await Promise.all(lost.map((address) => steadyFetch(address, undefined, { fresh: true })));
    if (!answers.every(({ ok }) => ok)) return false;
    if (!lost.length) await pause(1500 * (times + 1)); // an older browser does not say which one it was
    store.setItem(TIMES, String(times + 1));
  } catch { return false; }
  reload();
  return true;
}
