// Lost requests at the start (steady-load.js): a server that drops every fiftieth, one that never answers, modules that
// need another start of the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { dataFiles } from './helpers.mjs';
import { readMapFiles } from '../../public/golf/js/map-files.js';
import { CITY_MODULES, ROOM_MODULES, WORLD_MODULES } from '../../public/golf/js/module-graph.js';
import { ModulesLost, ModuleWatch, fetchAhead, heard, heardOf, notDelivered, onSilence, startOver, startedWell, steadyFetch, steadyPicture } from '../../public/golf/js/steady-load.js';

/** Time by hand. The helper's own clock stops a second after its last watch, so it is let run out before and after. */
async function byHand(t, work) {
  await new Promise((done) => setTimeout(done, 1100));
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const pass = async (seconds, each = () => {}) => {
    for (let s = 0; s < seconds; s++) { each(s); t.mock.timers.tick(1000); await new Promise(setImmediate); await new Promise(setImmediate); }
  };
  try { await work(pass); } finally { await pass(25); }
}

/** A real server on this computer; `drop(n)` breaks the connection of the nth request, half of them within the file. */
async function serve(t, read, drop) {
  let asked = 0, dropped = 0;
  const server = createServer(async (request, response) => {
    const lost = drop(++asked), body = await read(request.url);
    if (lost) dropped++;
    if (lost && dropped % 2) { request.socket.destroy(); return; }
    if (!body) { response.writeHead(404).end(); return; }
    response.writeHead(200, { 'content-length': body.length });
    if (lost) { response.write(body.subarray(0, body.length >> 1), () => request.socket.destroy()); return; }
    response.end(body);
  });
  await new Promise((up) => server.listen(0, '127.0.0.1', up));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { base: `http://127.0.0.1:${server.address().port}/`, count: () => ({ asked, dropped }) };
}

test('every file of a start arrives whole from a server that drops every fiftieth request', async (t) => {
  const js = new URL('../../public/golf/js/', import.meta.url);
  const names = [...WORLD_MODULES, ...CITY_MODULES, ...ROOM_MODULES].filter((name) => name.startsWith('./')).map((name) => name.slice(2));
  const { base, count } = await serve(t, (url) => readFile(new URL('.' + url, js)), (n) => n % 50 === 0);
  // Six at a time, as a browser asks: the system itself refuses most of nine hundred connections made at once.
  const bytes = [], next = names.entries();
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (const [i, name] of next) bytes[i] = Buffer.from(await (await steadyFetch(base + name)).arrayBuffer());
  }));
  for (const [i, name] of names.entries()) assert.ok(bytes[i].equals(await readFile(new URL(name, js))), name);
  assert.ok(names.length > 800 && count().dropped >= 16, JSON.stringify(count()));
});

test('the map is read from a server that drops every fifth request, and a missing area is still only missing', async (t) => {
  const source = dataFiles();
  const { base, count } = await serve(t, async (url) => source[url.slice(1)] && Buffer.from(source[url.slice(1)]), (n) => n % 5 === 0);
  const progress = [], files = await readMapFiles(base, (f) => progress.push(f));
  const whole = await readMapFiles('/', null, async (url) => (source[url.slice(1)] ? new Response(source[url.slice(1)]) : new Response(null, { status: 404 })));
  assert.deepEqual(files, whole);
  assert.equal(progress.at(-1), 1);
  assert.ok(count().dropped >= 3);
});

test('a refusal that passes is asked again; "not found" and a lasting refusal are told', (t) => byHand(t, async (pass) => {
  const run = async (statuses) => {
    const asked = [];
    let done = null;
    steadyFetch('/f', async (url, options) => { asked.push(options.cache); return new Response('x', { status: statuses[Math.min(asked.length, statuses.length) - 1] }); })
      .then((answer) => { done = answer; });
    await pass(30);
    return { status: done?.status, asked };
  };
  assert.deepEqual(await run([503, 502, 200]), { status: 200, asked: [undefined, 'reload', 'reload'] });
  assert.deepEqual(await run([404]), { status: 404, asked: [undefined] });
  assert.equal((await run([500])).asked.length, 5);
}));

test('a request that never answers is given up once nothing arrives any more, and asked again', (t) => byHand(t, async (pass) => {
  const signals = [];
  let text = null;
  steadyFetch('/f', (url, { signal }) => { signals.push(signal); return signals.length === 1 ? new Promise(() => {}) : Promise.resolve(new Response('here')); })
    .then(async (r) => { text = Buffer.from(await r.arrayBuffer()).toString(); });
  await pass(60, (s) => { if (s % 10 === 9) heard(); }); // slow, not dead: other files go on arriving for a minute
  assert.equal(signals.length, 1);
  assert.equal(signals[0].aborted, false);
  await pass(22);
  assert.equal(signals[0].aborted, true);
  assert.equal(signals.length, 2);
  assert.equal(text, 'here');
}));

test('a file that stops halfway is given up too', (t) => byHand(t, async (pass) => {
  let asked = 0, text = null;
  steadyFetch('/f', async () => new Response(++asked > 1 ? 'whole' : new ReadableStream({ start(c) { c.enqueue(new Uint8Array(3)); } })))
    .then(async (r) => { text = Buffer.from(await r.arrayBuffer()).toString(); });
  await pass(25);
  assert.equal(text, 'whole');
}));

test('a picture that fails is loaded from bytes fetched again', async (t) => {
  const { fetch } = globalThis, loaded = [];
  t.after(() => { globalThis.fetch = fetch; });
  globalThis.fetch = async (url, { cache }) => new Response(`${url} ${cache}`);
  const load = async (address) => { loaded.push(address); if (loaded.length === 1) throw new Error('lost'); return (await fetch(address)).text(); };
  assert.equal(await steadyPicture('/a.jpg', load), '/a.jpg reload');
  assert.match(loaded[1], /^blob:/);
  globalThis.fetch = async () => new Response(null, { status: 404 });
  await assert.rejects(steadyPicture('/none.jpg', async () => { throw new Error('no such picture'); }), /no such picture/);
});

function page(t) {
  const kept = new Map(), { fetch } = globalThis, asked = [];
  globalThis.sessionStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
  globalThis.fetch = async (url) => { asked.push(url); return new Response('module', { status: url.includes('gone') ? 404 : 200 }); };
  t.after(() => { globalThis.fetch = fetch; delete globalThis.sessionStorage; });
  const watch = new ModuleWatch(), link = (href) => { const l = { href, relList: { supports: () => true } }; watch.add(l); return l; };
  let reloads = 0;
  return { watch, link, asked, again: (meanwhile) => startOver(watch, meanwhile, () => reloads++), reloads: () => reloads };
}

test('after a lost module the page starts over once the module can be had, twice at most', async (t) => {
  const { watch, link, asked, again, reloads } = page(t);
  const [a, b, c] = ['/a.js', '/b.js', '/c.js'].map(link);
  a.onload();
  b.onerror();
  let map;
  const going = again(new Promise((done) => { map = done; }));
  await new Promise(setImmediate);
  assert.equal(reloads(), 0, 'one module and the map are still coming in');
  c.onload();
  await new Promise(setImmediate);
  assert.equal(reloads(), 0, 'the map is');
  map();
  assert.equal(await going, true);
  assert.deepEqual([asked, reloads()], [['/b.js'], 1]);
  assert.deepEqual(watch.lost(), ['/b.js']);
  assert.equal(await again(), true);
  assert.equal(await again(), false, 'the third time the player is told');
  assert.equal(reloads(), 2);
  startedWell();
  assert.equal(await again(), true, 'a start that went well counts anew');
});

test('the page does not start over for files that do not come, nor where it cannot count', async (t) => {
  const { link, again, reloads } = page(t);
  link('/gone.js').onerror();
  assert.equal(await again(), false);
  delete globalThis.sessionStorage;
  assert.equal(await again(), false);
  assert.equal(reloads(), 0);
});

test('modules that never answer count as lost, but only while something is missing', (t) => byHand(t, async (pass) => {
  const { watch, link, asked, again } = page(t), one = link('/one.js'), never = link('/never.js');
  let error = null, over = null, imported;
  watch.silence(new Promise((done) => { imported = done; })).catch((err) => { error = err; });
  one.onload();
  await pass(21);
  assert.ok(error instanceof ModulesLost);
  imported();
  again().then((yes) => { over = yes; });
  await pass(2);
  assert.equal(over, true, 'the silence is not waited for a second time');
  assert.deepEqual(asked, ['/never.js']);

  error = null;
  never.onload();
  watch.silence(new Promise((done) => { imported = done; })).catch((err) => { error = err; });
  await pass(50);
  assert.equal(error, null, 'all files are here: the page is only busy putting them together');
  imported();
}));

test('only an import whose file did not come is worth another start', () => {
  for (const words of ['Failed to fetch dynamically imported module: http://x/js/world.js', 'error loading dynamically imported module: http://x/js/world.js', 'Importing a module script failed.']) {
    assert.ok(notDelivered(new TypeError(words)), words);
  }
  assert.ok(!notDelivered(new TypeError('x is not a function')) && !notDelivered(new SyntaxError('module')));
});

test('modules that load during play are fetched first, again if lost; files on disk are left to the import', async (t) => {
  let asked = 0;
  const server = createServer((req, res) => { if (++asked === 1) { req.socket.destroy(); return; } res.setHeader('Content-Type', 'text/javascript'); res.end('export {}'); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await fetchAhead([`http://127.0.0.1:${server.address().port}/late.js`, 'file:///nowhere.js']);
  assert.equal(asked, 2);
});

test('on a slow line silence may last longer, because many files arrive side by side there', (t) => byHand(t, async (pass) => {
  let lost = 0;
  heardOf([{ encodedBodySize: 1e6, responseEnd: 20000 }]); // 50 kB a second: four megabytes take 80 s
  onSilence(() => { lost++; });
  await pass(75);
  assert.equal(lost, 0);
  await pass(10);
  assert.equal(lost, 1);
  heardOf([{ encodedBodySize: 60e6, responseEnd: 30000 }]); // two megabytes a second
  onSilence(() => { lost++; });
  await pass(21);
  assert.equal(lost, 2);
}));
