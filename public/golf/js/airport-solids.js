// Aircraft on the ground as solids: parked, taxiing and wrecked airframes become a few boxes each, in the form the
// vehicle model takes as `others` (vehicle.js vehicleStep: x, z, heading, length, width, mass, protected) and the
// player on foot takes as parked boxes (roam.js stepFoot: x, z, heading, length, width, top). A car meets them like a
// protected vehicle (rigid, never shoved), so it takes the crash on the existing impact path and airport-life.js
// turns the reported hit into damage to the aircraft. Only what is low enough to meet is solid: the fuselage to the
// ground (gear and belly), engines and tailplanes slung under head height, and wings only for what is tall enough to
// reach them (a truck, or anyone under the smaller types traffic draws scaled down). Pure: no three.js, no DOM.

/**
 * Boxes per fleet model, measured from the parked models of airshow-fleet.js: [right, aft, half width, half length,
 * bottom, top] in metres in the model frame (nose toward -aft). bottom and top are heights above the ground.
 */
export const SOLID_PARTS = Object.freeze({
  sky: [[0, 0.75, 0.62, 4.5, 0, 1.9], [0, -0.25, 1.65, 0.5, 0, 1.0], [0, -1.25, 3.0, 0.3, 0.8, 2.0],
    [0, -0.75, 5.9, 0.85, 1.95, 2.4], [0, 4.25, 2.0, 0.75, 1.15, 1.5]],
  twin: [[0, -1.75, 2.0, 17.75, 0, 4.4], [-6.5, -1.5, 1.5, 3.5, 0.9, 3.0], [6.5, -1.5, 1.5, 3.5, 0.9, 3.0], [0, 3, 4.0, 1.0, 0, 2.5],
    [-5.5, 0, 2.5, 4.5, 3.1, 3.7], [5.5, 0, 2.5, 4.5, 3.1, 3.7], [-11, 2, 3.0, 3.0, 3.4, 4.0], [11, 2, 3.0, 3.0, 3.4, 4.0],
    [-16.5, 4.5, 2.5, 1.8, 3.6, 4.8], [16.5, 4.5, 2.5, 1.8, 3.6, 4.8], [0, 13.5, 8.0, 2.5, 5.8, 6.5]],
  cargo: [[0, -1.5, 2.9, 13.5, 0, 5.0], [0, 3, 4.0, 1.0, 0, 2.5], [-5, -3.5, 2.0, 3.0, 2.8, 4.5], [5, -3.5, 2.0, 3.0, 2.8, 4.5],
    [-10.5, -3.5, 2.5, 3.0, 2.8, 4.5], [10.5, -3.5, 2.5, 3.0, 2.8, 4.5], [-12, -1.25, 9.0, 3.75, 4.2, 5.5], [12, -1.25, 9.0, 3.75, 4.2, 5.5],
    [0, 13.5, 8.0, 2.5, 5.8, 6.6]],
  jumbo: [[0, -7, 3.3, 29, 0, 9], [-11, -5.5, 2.0, 2.5, 1.7, 4.2], [11, -5.5, 2.0, 2.5, 1.7, 4.2],
    [-21, 1, 1.2, 2.2, 2.5, 4.5], [21, 1, 1.2, 2.2, 2.5, 4.5], [-5.5, 4, 1.5, 2.0, 0, 4], [5.5, 4, 1.5, 2.0, 0, 4]],
  falcon: [[0, -0.25, 1.0, 8.75, 0, 3.0], [0, 3, 2.0, 4.5, 0, 2.5], [-4.5, 1, 2.5, 2.25, 2.0, 2.6],
    [4.5, 1, 2.5, 2.25, 2.0, 2.6], [0, 6.5, 4.0, 1.5, 1.5, 2.5]],
  wing: [[0, -2, 3.0, 6.5, 0, 3.5], [-3.75, 2, 0.8, 0.9, 0, 1.5], [3.75, 2, 0.8, 0.9, 0, 1.5],
    [-7, 0, 4.0, 3.0, 2.0, 2.6], [7, 0, 4.0, 3.0, 2.0, 2.6]],
  dart: [[0, 0.5, 1.2, 15, 0, 3.0], [-5, 3.75, 2.0, 11.25, 0, 2.0], [5, 3.75, 2.0, 11.25, 0, 2.0],
    [-9.5, 9, 3.0, 4.5, 1.6, 2.4], [9.5, 9, 3.0, 4.5, 1.6, 2.4]],
});

/** Mass (kg) a car is told it hit; protected, so it only labels the obstacle. */
const MASS = { sky: 800, twin: 42000, cargo: 36000, jumbo: 180000, falcon: 9000, wing: 70000, dart: 80000 };
export const SOLID = Object.freeze({
  near: 40, // m beyond an aircraft's half span within which it is handed to a car or a walker
  head: 1.75, // m: parts whose bottom is lower than this stop a walker
  wreck: 0.55, // wrecks lie flattened: their parts' heights shrink by this
});

/**
 * Write the boxes of one aircraft into `list`, reusing objects from `pool` (pool.n counts the ones used this build).
 * owner names the airframe (a fleet frame id, `air:<id>` for traffic, `wreck:<n>`, `me` for the player's plane);
 * y is the ground under it; scale sizes the drawn model (traffic draws some types smaller).
 */
export function placeSolids(list, pool, owner, model, x, z, heading, y, scale = 1, squash = 1) {
  const parts = SOLID_PARTS[model];
  if (!parts) return 0;
  const c = Math.cos(heading), s = Math.sin(heading);
  for (let i = 0; i < parts.length; i++) {
    const [right, aft, hw, hl, bottom, top] = parts[i];
    const o = pool[pool.n] ??= { kind: 'plane', protected: true };
    pool.n++;
    o.id = `plane:${owner}:${i}`;
    o.owner = owner;
    o.x = x + (right * c - aft * s) * scale;
    o.z = z + (right * s + aft * c) * scale;
    o.y = y;
    o.heading = heading;
    o.length = 2 * hl * scale;
    o.width = 2 * hw * scale;
    o.bottom = y + bottom * scale * squash;
    o.top = y + Math.max(0.6, top * scale * squash);
    o.mass = (MASS[model] ?? 20000) * scale ** 3;
    list.push(o);
  }
  return parts.length;
}

/** Which solids in `list` a vehicle of height `height` at (x, z) can meet. Appends to out. */
export function solidsNear(list, x, z, height, out) {
  for (const o of list) {
    const r = (o.length + o.width) / 2 + SOLID.near;
    if (o.bottom - o.y >= height || Math.abs(o.x - x) > r || Math.abs(o.z - z) > r) continue;
    out.push(o);
  }
  return out;
}

/** The airframe owner of a solid's id (`plane:<owner>:<part>`), or null for anything else. */
export function solidOwner(id) {
  if (typeof id !== 'string' || !id.startsWith('plane:')) return null;
  return id.slice(6, id.lastIndexOf(':'));
}

/**
 * Damage to an aircraft from a car meeting it at `speed` m/s (closing speed reported by the vehicle model): nothing
 * from a nudge, a dent at town speed, a light single wrecked by a hard hit. Scales with the car's mass.
 */
export function ramDamage(speed, carMass = 1500) {
  if (!(speed > 3)) return 0;
  return 0.25 * (speed * speed - 9) * Math.min(6, Math.max(0.3, carMass / 1500));
}
