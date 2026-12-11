// Admit the guest before requesting the city, renderer or map.
import { RoomSession, roomUrl } from './net.js';
import { NetLink, WORLD_STATUS } from './city-link.js';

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
let stage = 'Loading the city map…';
const link = new NetLink(null, { url: roomUrl(), RoomSession, keyStore, onStatus: showStatus });

function showStatus() {
  if (link.stopped) return;
  const online = link.status === 'online';
  gate.hidden = online && ready && !graphicsLost;
  if (gate.hidden) return;
  if (graphicsLost) {
    gate.dataset.phase = 'graphics';
    label.textContent = 'Graphics paused. Waiting for the 3D view to recover…';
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

async function prepare() {
  preparing = true;
  try {
    const dataUrl = document.querySelector('meta[name="golf-data"]')?.content ?? '/golf/data2/';
    // Both requests are gated by admission. Begin the map download while the rest of the game loads.
    const [{ startGame }, world] = await Promise.all([
      import('./city.js'),
      import('./world.js').then(({ loadCityWorld }) => loadCityWorld(dataUrl, fraction => progress(0.4 * fraction))),
    ]);
    await startGame(link, {
      world, dataUrl, onProgress: progress,
      onStage(text) { stage = text; showStatus(); },
      onGraphicsChange(lost) { graphicsLost = lost; showStatus(); },
    });
    ready = true;
    showStatus();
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
