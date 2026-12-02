// Admit the guest before requesting the city, renderer or map.
import { RoomSession, roomUrl } from './net.js';
import { NetLink, WORLD_STATUS } from './city-link.js';

const gate = document.getElementById('loading');
const label = document.getElementById('loading-text');
const retry = document.getElementById('loading-retry');
const keyStore = {
  get() { try { return sessionStorage.getItem('golf.seat'); } catch { return null; } },
  set(key) { try { sessionStorage.setItem('golf.seat', key); } catch { /* private browsing */ } },
};
let preparing = false;
let ready = false;
const link = new NetLink(null, { url: roomUrl(), RoomSession, keyStore, onStatus: showStatus });

function showStatus() {
  if (link.stopped) return;
  const online = link.status === 'online';
  gate.hidden = online && ready;
  if (online && ready) return;
  retry.hidden = !['offline', 'full'].includes(link.status);
  if (!online) {
    gate.dataset.phase = 'connection';
    label.textContent = link.status === 'queued'
      ? `City full · Your place in line is ${link.position}. Keep this tab open.`
      : WORLD_STATUS[link.status];
    return;
  }
  gate.dataset.phase = 'map';
  label.textContent = 'Loading the city map…';
  if (!preparing) prepare();
}

async function prepare() {
  preparing = true;
  try {
    const { startGame } = await import('./city.js');
    await startGame(link);
    ready = true;
    showStatus();
  } catch (err) {
    link.stop();
    gate.hidden = false;
    gate.dataset.phase = 'connection';
    label.textContent = err.message || 'The game files could not load. Try again.';
    retry.hidden = false;
    retry.onclick = () => location.reload();
  }
}

retry.onclick = () => link.start();
if (typeof WebGL2RenderingContext === 'undefined') {
  gate.dataset.phase = 'connection';
  label.textContent = 'This game needs WebGL 2. Open it in a current version of Safari, Chrome or Firefox.';
} else {
  link.start();
}
