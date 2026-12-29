// Admit the guest before requesting the city, renderer or map.
import { RoomSession, roomUrl } from './net.js';
import { NetLink, WORLD_STATUS } from './city-link.js';
import * as cloud from './cloud-save.js';
import { beginBrowserProgress, browserProgress, canSwitch, localPaymentPending, progressChanged, settledProgressStatus } from './progress-session.js';
import { WORLD_MODULES, CITY_MODULES } from './module-graph.js';
import { downloading, warmAudio } from './audio-warmup.js';
import { ModuleWatch, ModulesLost, notDelivered, onTrouble, startedWell, startOver } from './steady-load.js';

const gate = document.getElementById('loading');
const label = document.getElementById('loading-text');
const retry = document.getElementById('loading-retry');
const bar = document.getElementById('loading-bar');
const percent = document.getElementById('loading-percent');
const keyStore = {
  get() { try { return sessionStorage.getItem('golf.seat'); } catch { return null; } },
  set(key) { try { sessionStorage.setItem('golf.seat', key); } catch { /* private browsing */ } },
};
let preparing = false;
let ready = false;
let graphicsLost = false;
let graphicsGone = false; // lost for longer than a phone needs to give it back
let goneTimer = null;
let stage = 'Loading the city map…';
let startingOver = false;
let recoverPayment = false;
let accountRecovery = null;
let keepLocal = false;
const modules = new ModuleWatch();
const asksAgain = () => { stage = 'Part of the game did not arrive. Asking for it again…'; showStatus(); };
onTrouble(asksAgain);
const link = new NetLink(null, { url: roomUrl(), RoomSession, keyStore, onStatus: showStatus });

function checkProgress(status) {
  if (status !== 'recovery') accountRecovery = null;
  if (status === 'ready') return true;
  if (link.net?.roam) link.net.roam.paused = true;
  if (!link.stopped) link.stop();
  gate.hidden = false;
  gate.dataset.phase = 'connection';
  label.textContent = status === 'recovery' ? 'Save recovery is pending. Close other game tabs, allow browser storage and reload. Account changes require Web Locks.'
    : status === 'busy' ? 'The wallet is still busy. Close other game tabs, allow browser storage and reload.'
    : status === 'storage' ? 'Could not check this save. Allow browser storage and reload over a secure connection.'
    : 'Saving paused. Close other game tabs and reload to continue.';
  retry.hidden = false;
  retry.textContent = 'Reload game';
  recoverPayment = status === 'recovery' && localPaymentPending(browserProgress());
  keepLocal = status === 'mismatch' && canSwitch(browserProgress());
  if (accountRecovery) {
    const interrupted = accountRecovery.kind === 'payment' ? 'payment' : 'account switch';
    label.textContent = 'The save key changed during an interrupted ' + interrupted
      + '. Close all other game tabs, including older versions. Restore the previous game and undo the key change on this device.';
    retry.textContent = 'Restore previous game';
  } else if (recoverPayment) {
    label.textContent = 'An older payment was interrupted. Close all other game tabs before recovering it.';
    retry.textContent = 'Recover payment';
  } else if (status === 'mismatch') {
    label.textContent = keepLocal
      ? 'The save key does not match. Close all other game tabs, including older versions. Disconnect the key to keep this game here. Existing online saves stay unchanged.'
      : 'The save key does not match this game. Close other game tabs and reload with browser storage and Web Locks enabled.';
    if (keepLocal) retry.textContent = 'Disconnect key';
  }
  return false;
}

async function enterCity() {
  const recheck = async () => {
    const status = await settledProgressStatus(browserProgress());
    // A frozen wallet holder can outlast our wait. Writes and uploads are
    // still fenced. Recheck on its next notification or return to the page.
    if (status !== 'busy') checkProgress(status);
  };
  // Listen before waiting for admission. Even local-only games can be reset.
  addEventListener('storage', event => {
    const storage = browserProgress();
    if (!storage || event.storageArea !== storage) return;
    if (event.key === cloud.TRANSACTION || progressChanged(storage, event.key)) recheck();
  });
  // A restored or frozen document may have missed the storage event.
  addEventListener('pageshow', recheck);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recheck(); });
  const status = await beginBrowserProgress(() => checkProgress('restart'));
  if (checkProgress(status)) link.start();
  else if (status === 'recovery' && canSwitch(browserProgress())) {
    // The save module reloads on success. Never hydrate the game on this page,
    // even if repair fails, is unavailable or the browser blocks navigation.
    try {
      if (await cloud.repairSave()) { checkProgress('restart'); return; }
      accountRecovery = await cloud.prepareAccountRecovery();
      if (accountRecovery) checkProgress('recovery');
    } catch { /* keep the manual retry */ }
  }
}

function showStatus() {
  if (link.stopped) return;
  const online = link.status === 'online';
  gate.hidden = online && ready && !graphicsLost;
  // Load milestones for local/play/perf/bench.mjs: cta:map-files … cta:city-shown.
  if (gate.hidden && !performance.getEntriesByName('cta:city-shown').length) performance.mark('cta:city-shown');
  if (gate.hidden) return;
  if (graphicsLost) {
    gate.dataset.phase = 'graphics';
    label.textContent = graphicsGone ? 'The 3D view stopped and did not come back. Your progress is saved: tap Reload game.'
      : 'Graphics paused. Waiting for the 3D view to recover…';
    retry.hidden = false;
    retry.textContent = 'Reload game';
    return;
  }
  retry.textContent = 'Try again';
  retry.hidden = !['offline', 'full'].includes(link.status);
  if (!online) {
    gate.dataset.phase = 'connection';
    label.textContent = link.status === 'queued'
      ? `City full · Your place in line is ${link.position}. Keep this tab open.`
      : WORLD_STATUS[link.status];
    return;
  }
  gate.dataset.phase = 'map';
  label.textContent = stage;
  if (!preparing) prepare();
}

function progress(fraction) {
  const value = Math.round(fraction * 100);
  bar.value = value;
  percent.textContent = value + '%';
}

// Keep every map and renderer request behind admission. Read the surveys
// without waiting for Three and the city geometry modules to arrive.
async function readMap(dataUrl) {
  const [{ readMapFiles, pictureFiles }, { usesPhoneMap }] = await Promise.all([bring(import('./map-files.js')), bring(import('./config.js'))]);
  const read = await readMapFiles(dataUrl, fraction => progress(0.4 * fraction), undefined, undefined, { phone: usesPhoneMap() });
  if (startingOver) return read;
  for (const [file, as] of pictureFiles(read)) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as, crossOrigin: 'anonymous', href: dataUrl + file }));
  }
  // The requests only leave the page between tasks, and assembling the map is long work.
  await new Promise(resolve => setTimeout(resolve, 60));
  return read;
}

async function assembleWorld(reading) {
  const [files, { assembleWithPauses }] = await Promise.all([reading, bring(import('./world.js'))]);
  if (startingOver) return new Promise(() => {}); // the next page puts it together
  performance.mark('cta:map-files');
  const world = await assembleWithPauses(files);
  performance.mark('cta:world-assembled');
  return world;
}

/** An import whose error says whether files are missing or wrong: only missing ones are worth another start. */
const bring = asked => asked.catch(err => { throw modules.lost().length || notDelivered(err) ? new ModulesLost(err) : err; });

// Ask for every start-up module at once instead of finding them 23 imports deep, one level per round trip: the world's
// first, the city's once those are in, so they do not queue behind the city's 460 on a six-connection HTTP/1.1 link.
function preloadModules(names) {
  for (const name of names) {
    let href;
    try { href = import.meta.resolve ? import.meta.resolve(name) : name.startsWith('.') && new URL(name, import.meta.url).href; } catch { href = null; }
    if (!href) continue;
    const link = Object.assign(document.createElement('link'), { rel: 'modulepreload', href });
    modules.add(link);
    document.head.append(link);
  }
}

async function prepare() {
  preparing = true;
  let reading = null;
  try {
    const dataUrl = document.querySelector('meta[name="golf-data"]')?.content ?? '/golf/data2/';
    preloadModules(WORLD_MODULES);
    const city = import('./world.js').catch(() => {}).then(() => {
      preloadModules(CITY_MODULES);
      // The trees' pictures need nothing of the map: a worker paints them while the map files are still coming in.
      Promise.all([import('./veg-trees.js'), import('./config.js')])
        .then(([{ speciesKit }, { QUALITY, graphicsQuality }]) => speciesKit((QUALITY[graphicsQuality()].terrainDetail ?? 1) < 1))
        .catch(() => {}); // createWorldView asks again
      return bring(import('./city.js'));
    });
    reading = readMap(dataUrl);
    const worldReady = assembleWorld(reading);
    // A first visit waits here for its downloads: make the page's first AudioContext (audio-warmup.js) once the map
    // requests are out, rather than while the shader programs link.
    if (downloading(import.meta.url)) import('./map-files.js').then(() => setTimeout(warmAudio, 0), () => {});
    const [world, { startGame }] = await Promise.race([Promise.all([worldReady, city]), modules.silence(city)]);
    if (!checkProgress(await settledProgressStatus(browserProgress()))) return;
    await startGame(link, {
      world, dataUrl, onProgress: progress,
      onStage(text) { stage = text; showStatus(); },
      onGraphicsChange(lost) {
        graphicsLost = lost;
        graphicsGone = false;
        clearTimeout(goneTimer);
        if (lost) goneTimer = setTimeout(() => { graphicsGone = true; showStatus(); }, 6000);
        showStatus();
      },
    });
    if (!checkProgress(await settledProgressStatus(browserProgress()))) return;
    ready = true;
    startedWell();
    showStatus();
    if (!browserProgress()) link.net?.roam?.hud?.toast?.('Storage is unavailable. Progress lasts only until you reload or close this tab.');
    cloud.startCloud(); // the online save (cloud-save.js): uploads progress under this browser's private key
  } catch (err) {
    console.error(err);
    if (err instanceof ModulesLost) {
      startingOver = true;
      asksAgain();
      if (await startOver(modules, reading)) return;
    }
    link.stop();
    gate.hidden = false;
    gate.dataset.phase = 'connection';
    label.textContent = err?.name === 'WorldLoadError'
      ? `Could not load part of the map (${err.file}). Check your connection and try again.`
      : err?.name === 'GraphicsError' ? err.message : 'The game files could not load. Check your connection and try again.';
    retry.hidden = false;
    retry.textContent = 'Try again';
  }
}

retry.onclick = async () => {
  if (accountRecovery) {
    const offer = accountRecovery;
    accountRecovery = null;
    retry.disabled = true;
    try {
      if (await offer.recover()) { checkProgress('restart'); return; }
    } catch { /* keep the page paused if navigation is blocked */ }
    finally { retry.disabled = false; }
    checkProgress('restart');
    label.textContent = 'Could not verify recovery. Close other game tabs, allow browser storage and reload.';
  } else if (keepLocal) {
    keepLocal = false;
    retry.disabled = true;
    try { await cloud.keepLocalGame(); }
    catch { /* keep the page paused even if reload is blocked */ }
    finally { retry.disabled = false; }
    checkProgress('restart');
  } else if (recoverPayment && localPaymentPending(browserProgress())) {
    recoverPayment = false;
    retry.disabled = true;
    try {
      if (await cloud.repairSave()) { checkProgress('restart'); return; }
    } catch { /* leave the recovery guard in place */ }
    finally { retry.disabled = false; }
    label.textContent = 'Could not finish recovery. Close other game tabs, allow browser storage and reload.';
    retry.textContent = 'Reload game';
  } else if (link.stopped || graphicsLost) { startedWell(); location.reload(); }
  else link.start();
};
if (typeof WebGL2RenderingContext === 'undefined') {
  gate.dataset.phase = 'connection';
  label.textContent = 'This game needs WebGL 2. Open it in a current version of Safari, Chrome or Firefox.';
} else {
  enterCity();
}
