// Stunt jumps: every flight that lands on its wheels counts, wherever the real ground throws a car into the air. The
// town's own crests and crossings below have a place in the list from the start (nothing was built for them); any other
// place joins it the first time you find it. Best distance per place, kept in the town save (town-progress.js `stunts`).
// Pure rules: drive-play.js flies them, city-goals-view.js shows the list.

/**
 * `at` is about where the wheels leave the road. Found by driving every street both ways at 60, 80 and 100 mph: each of
 * these flies for half a second or more and lands on its wheels, most of them only near 100 mph.
 */
export const SPOTS = Object.freeze([
  { id: 'road-232', name: 'Liv 232 hill', at: [1772, 531], clue: 'A long straight county road out east, and then the ground drops away.' },
  { id: 'road-2437', name: 'Liv 2437 crest', at: [1496, 541], clue: 'Gravel, one lane wide, north-east of town, and over before you see it.' },
  { id: 'smith', name: 'Smith Street hill', at: [-96, 3260], clue: 'South side, a block below Frederick Street. The rise is gentle, so bring speed.' },
  { id: 'leeper', name: 'Leeper Street hill', at: [207, 2562], clue: 'South of downtown, a rise you only notice when you are late.' },
  { id: 'first-west', name: '1st Street rise', at: [141, 2338], clue: '1st Street looks flat all the way. It is not.' },
  { id: 'clay', name: 'Clay Street hill', at: [-1284, 1864], clue: 'The far west end of Clay Street climbs twenty feet and falls away again.' },
  { id: 'brunswick', name: 'Brunswick Street hump', at: [809, 2372], clue: 'East side, halfway between 1st Street and Madison Street. It throws you from either end.' },
  { id: 'trenton', name: 'Trenton Road brow', at: [1716, 723], clue: 'The old road to Trenton goes over a brow just outside town.' },
  { id: 'expressway', name: 'Expressway crest', at: [2051, 3821], clue: 'Even the four-lane highway south-east of town has one, for the very fast.' },
]);

/**
 * Where a street falls into a creek or a cutting that has a bridge or a culvert in life. A hole in the street is no
 * stunt: nothing counts within `r` m of these. Take one out when its street is mended.
 */
export const HOLES = Object.freeze([[-1698, 1391, 60], [1062, 1337, 60], [-704, 670, 60], [-145, -2650, 45], [4002, 4040, 60], [206, -1821, 45], [-8, 494, 45]]);

export const JUMP = Object.freeze({
  time: .42,     // s in the air...
  metres: 9,     // ...and this far, or it was only a bump
  settle: .7,    // s on the wheels afterwards before it counts
  place: 45,     // m around a place that are the same jump
  better: 1,     // m further than the best before it is a new one
  places: 40,    // places of your own the list keeps
  found: 50, spot: 75, best: 25, again: 15, // $
});

const finite = (n, most) => Number.isFinite(n) && Math.abs(n) <= most;
const metresOf = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(400, Math.round(n * 10) / 10)) : 0);
const KEY = /^-?\d{1,5},-?\d{1,5}$/;
const isSpot = (id) => SPOTS.some((s) => s.id === id);

/** Where a saved place is: a spot of the list, or the coordinates its key holds. */
export const placeAt = (id) => SPOTS.find((s) => s.id === id)?.at ?? (KEY.test(id) ? id.split(',').map(Number) : null);

/** The saved list, safe to use: {place: best metres}. */
export function readStunts(data) {
  const out = {};
  let own = 0;
  for (const [id, m] of Object.entries(data && typeof data === 'object' && !Array.isArray(data) ? data : {})) {
    const best = metresOf(m);
    if (!best || !(isSpot(id) || (KEY.test(id) && ++own <= JUMP.places))) continue;
    out[id] = best;
  }
  return out;
}

/** The place a flight from (x, z) belongs to: a listed spot, one of your own, or a new one. */
export function stuntPlace(stunts, x, z) {
  let best = null, near = JUMP.place;
  for (const id of [...SPOTS.map((s) => s.id), ...Object.keys(stunts ?? {}).filter((k) => KEY.test(k))]) {
    const [px, pz] = placeAt(id), d = Math.hypot(px - x, pz - z);
    if (d < near) { near = d; best = id; }
  }
  return best ?? `${Math.round(x)},${Math.round(z)}`;
}

/** Whether a flight from (x, z) was one: long enough, far enough and not out of a hole. */
export const isJump = (time, metres, x = NaN, z = NaN) => time >= JUMP.time && metres >= JUMP.metres && !HOLES.some(([a, b, r]) => Math.hypot(a - x, b - z) < r);

/**
 * Write a landed jump down. Pays for finding a place, a little for going further there, and next to nothing for the
 * same jump over and over.
 * @param {object} stunts the saved list, changed here
 * @param {{x:number, z:number, metres:number, clean?:boolean}} action
 */
export function recordStunt(stunts, { x, z, metres, clean = false }, room = Infinity) {
  if (!finite(x, 1e5) || !finite(z, 1e5) || !finite(metres, 400) || metres < JUMP.metres) return { status: 'unavailable', delta: 0 };
  const id = stuntPlace(stunts, x, z), far = metresOf(metres), was = stunts[id] ?? 0, fresh = !was;
  if (fresh && !isSpot(id) && Object.keys(stunts).filter((k) => KEY.test(k)).length >= JUMP.places) return { status: 'stunt-again', delta: 0, id, best: 0 };
  const better = far >= was + JUMP.better;
  const pay = fresh ? (isSpot(id) ? JUMP.spot : JUMP.found) + Math.min(100, Math.round(far)) : better ? JUMP.best + Math.min(75, Math.round(2 * (far - was))) : JUMP.again;
  if (far > was) stunts[id] = far;
  return { status: fresh ? 'stunt-found' : better ? 'stunt-best' : 'stunt-again', delta: Math.min(Math.max(0, room), pay + (clean ? 10 : 0)), id, best: stunts[id] };
}

/** The named street nearest to a point, within 30 m, or null. */
export function streetNear(roads, x, z) {
  let name = null, near = 30;
  for (const r of roads ?? []) {
    if (!r.name) continue;
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], dx = r.pts[i][0] - ax, dz = r.pts[i][1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d < near) { near = d; name = r.name; }
    }
  }
  return name;
}

/** What a saved jump is called: its name in the list, or the street it is on. */
export function stuntName(id, roads) {
  const spot = SPOTS.find((s) => s.id === id), at = placeAt(id);
  return spot?.name ?? (at && streetNear(roads, at[0], at[1])) ?? 'Off the road';
}

/** How many of the listed spots are found, and how many places of your own. */
export function stuntCount(stunts) {
  const keys = Object.keys(stunts ?? {});
  return { spots: keys.filter(isSpot).length, own: keys.filter((k) => KEY.test(k)).length };
}
