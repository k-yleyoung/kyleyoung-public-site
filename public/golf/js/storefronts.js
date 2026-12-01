// An interior point identifies each footprint across map rebuilds that renumber buildings.
import { pointInPolygon } from './world.js';

export const STOREFRONTS = Object.freeze([
  { anchor: [72, 846], kind: 'armory', name: 'Ridge & Rail Armory', mark: 'A', colour: '#fac97a' },
  { anchor: [100, 1065], kind: 'fuel', name: 'Waystop Fuel', mark: 'F', colour: '#79e0b6' },
]);

export function storefrontFor(building) {
  if (building?.kind !== 'commercial' || !building.poly) return null;
  return STOREFRONTS.find(store => pointInPolygon(...store.anchor, building.poly)) ?? null;
}
