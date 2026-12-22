// The streets a car can really get down. The map draws a few service lanes and drives straight through
// walls (a building stands across them, or two leave no room for a car), so the GPS must not send a
// driver that way. Listed by road id rather than tested in the game, which would cost a long frame;
// tests/golf/drivable-streets.test.mjs measures every road against the assembled city.
const BLOCKED = new Set([
  591191965, 591191966, 591191969, 1198469039, 1177687762, 1177952013, 1177952015, 1177952023, 1177952024,
  1177952025, 845356501, 845356502, 1465410678, 18568214, 18568621, 827353107, 591191963, 1464428463, 18568281,
]);
const ON_FOOT = new Set(['footway', 'path', 'steps', 'pedestrian', 'cycleway']);

export const drivable = (road) => !BLOCKED.has(road.id) && !ON_FOOT.has(road.kind) && !road.closed;

export function drivableStreets(roads) {
  return roads.filter(drivable);
}

export const blockedStreetIds = () => [...BLOCKED];
