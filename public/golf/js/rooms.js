// The inside of buildings: interior-view.js, interior-fray.js and the thirty rooms they draw. A quarter of a megabyte that
// nobody needs before the first door opens, so it loads once the city is on screen (city.js) instead of before it.
import { ROOM_MODULES } from './module-graph.js';
import { steadyFetch } from './steady-load.js';

let rooms = null;
let loading = null;
const early = new Map(); // another player -> their newest message, from before the rooms were here

export function loadRooms() {
  // The browser never asks again for a module that failed, and no door would open: so each file is fetched first, again if lost.
  loading ??= Promise.all(import.meta.url.startsWith('http') ? ROOM_MODULES.map(name => steadyFetch(new URL(name, import.meta.url).href)) : [])
    .then(() => Promise.all([import('./interior-view.js'), import('./interior-fray.js')]))
    .then(([view, fray]) => {
      rooms = { ...view, ...fray };
      for (const tell of early.values()) { try { tell(); } catch (err) { console.error(err); } }
      early.clear();
    }, err => { loading = null; throw err; });
  return loading;
}
export const roomsReady = () => rooms !== null;

/** `around`: the city outside the windows (interior-view.js). */
export const buildInterior = (layout, around) => rooms.buildInterior(layout, around);
/** buildInterior a step at a time, for a room too big for one frame. */
export const interiorSteps = (layout, around) => rooms.interiorSteps(layout, around);
export const disposeInterior = group => rooms.disposeInterior(group);
export const createFray = (roam, inside) => new rooms.InteriorFray(roam, inside);
/**
 * What other players do inside: seen in the same room, heard as muffled shots on the street. Until the rooms are here the
 * newest message of each player waits: positions come again at once, but a fall is sent a single time.
 */
export function interiorRemote(roam, e) {
  if (rooms) return rooms.interiorRemote(roam, e);
  if (e?.remote) early.set(e.remote, () => rooms.interiorRemote(roam, e));
  return false;
}

// Tests run in Node, where the files are at hand and a door opens at once.
if (globalThis.process?.versions?.node) await loadRooms();
