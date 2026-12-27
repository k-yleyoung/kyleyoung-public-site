// Admit the guest before requesting the city, renderer or map.
import { RoomSession, roomUrl } from './net.js';
import { NetLink, WORLD_STATUS } from './city-link.js';
import { startCloud } from './cloud-save.js';
import { WORLD_MODULES, CITY_MODULES } from './module-graph.js';
import { downloading, warmAudio } from './audio-warmup.js';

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
const link = new NetLink(null, { url: roomUrl(), RoomSession, keyStore, onStatus: showStatus });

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
async function prepareWorld(dataUrl) {
  const [files, { assembleWithPauses }] = await Promise.all([
    Promise.all([import('./map-files.js'), import('./config.js')]).then(async ([{ readMapFiles, pictureFiles }, { usesPhoneMap }]) => {
      const read = await readMapFiles(dataUrl, fraction => progress(0.4 * fraction), undefined, undefined, { phone: usesPhoneMap() });
      for (const [file, as] of pictureFiles(read)) {
        document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as, crossOrigin: 'anonymous', href: dataUrl + file }));
      }
      // The requests only leave the page between tasks, and assembling the map is long work.
      await new Promise(resolve => setTimeout(resolve, 60));
      return read;
    }),
    import('./world.js'),
  ]);
  performance.mark('cta:map-files');
  const world = await assembleWithPauses(files);
  performance.mark('cta:world-assembled');
  return world;
}

// Ask for every start-up module at once instead of finding them 23 imports deep, one level per round trip: the world's
// first, the city's once those are in, so they do not queue behind the city's 460 on a six-connection HTTP/1.1 link.
function preloadModules(names) {
  for (const name of names) {
    let href;
    try { href = import.meta.resolve ? import.meta.resolve(name) : name.startsWith('.') && new URL(name, import.meta.url).href; } catch { href = null; }
    if (href) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href }));
  }
}

async function prepare() {
  preparing = true;
  try {
    const dataUrl = document.querySelector('meta[name="golf-data"]')?.content ?? '/golf/data2/';
    preloadModules(WORLD_MODULES);
    const city = import('./world.js').catch(() => {}).then(() => {
      preloadModules(CITY_MODULES);
      // The trees' pictures need nothing of the map: a worker paints them while the map files are still coming in.
      Promise.all([import('./veg-trees.js'), import('./config.js')])
        .then(([{ speciesKit }, { QUALITY, graphicsQuality }]) => speciesKit((QUALITY[graphicsQuality()].terrainDetail ?? 1) < 1))
        .catch(() => {}); // createWorldView asks again
      return import('./city.js');
    });
    const worldReady = prepareWorld(dataUrl);
    // A first visit waits here for its downloads: make the page's first AudioContext (audio-warmup.js) once the map
    // requests are out, rather than while the shader programs link.
    if (downloading(import.meta.url)) import('./map-files.js').then(() => setTimeout(warmAudio, 0));
    const [world, { startGame }] = await Promise.all([worldReady, city]);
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
    ready = true;
    showStatus();
    startCloud(); // the online save (cloud-save.js): uploads progress under this browser's private key
  } catch (err) {
    console.error(err);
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

retry.onclick = () => {
  if (link.stopped || graphicsLost) location.reload();
  else link.start();
};
if (typeof WebGL2RenderingContext === 'undefined') {
  gate.dataset.phase = 'connection';
  label.textContent = 'This game needs WebGL 2. Open it in a current version of Safari, Chrome or Firefox.';
} else {
  link.start();
}
