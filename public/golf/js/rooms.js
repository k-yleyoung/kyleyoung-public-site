// The inside of buildings: interior-view.js, interior-fray.js and the thirty rooms they draw. A quarter of a megabyte that
// nobody needs before the first door opens, so it loads once the city is on screen (city.js) instead of before it.
let rooms = null;
let loading = null;

export function loadRooms() {
  loading ??= Promise.all([import('./interior-view.js'), import('./interior-fray.js')])
    .then(([view, fray]) => { rooms = { ...view, ...fray }; }, err => { loading = null; throw err; });
  return loading;
}
export const roomsReady = () => rooms !== null;

/** `around`: the city outside the windows (interior-view.js). */
export const buildInterior = (layout, around) => rooms.buildInterior(layout, around);
/** buildInterior a step at a time, for a room too big for one frame. */
export const interiorSteps = (layout, around) => rooms.interiorSteps(layout, around);
export const disposeInterior = group => rooms.disposeInterior(group);
export const createFray = (roam, inside) => new rooms.InteriorFray(roam, inside);
/** What other players do inside; it only matters to someone who is inside too. */
export const interiorRemote = (roam, e) => rooms !== null && rooms.interiorRemote(roam, e);

// Tests run in Node, where the files are at hand and a door opens at once.
if (globalThis.process?.versions?.node) await loadRooms();
