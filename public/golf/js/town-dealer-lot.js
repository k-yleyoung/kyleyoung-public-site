// Randy’s Auto Sales without a building: the dealer’s open-air stop (town-life.js uses it as doors.dealer).
import { VENUES } from './town-progress.js';
import { placeYard } from './town-dealer-yard.js';

/**
 * Randy’s Auto Sales is a gravel lot with display sheds on Washington Street (map-corrections.js removed
 * the old outline that the photos show as lot). Without the building, the sales desk, test drives,
 * floor models and Dealer’s Loop work from an open-air stop at the front of the lot.
 */
export function dealerLot(roam) {
  const { course, world, env } = roam;
  const place = course.places?.find((p) => p.kind === 'auto_dealer' && /^Randy/.test(p.name ?? '') && p.pos);
  if (!place) return null;
  const vacated = course.vacatedLots?.find((lot) => lot.poly?.some(([x, z]) => Math.hypot(x - place.pos[0], z - place.pos[1]) < 40));
  // Walk from the lot's middle toward Washington Street (west) and take the first clear standing spot.
  const [px, pz] = place.pos;
  for (const [dx, dz] of [[-10, -5], [-8, -5], [-12, -5], [-10, -2], [-6, -5], [-10, -8], [-4, 0], [0, 0]]) {
    const x = px + dx, z = pz + dz;
    if (!world.inBounds(x, z) || world.waterAt(x, z) || env.blocked(x, z, 0.7)) continue;
    const b = { id: 'lot:dealer', kind: 'lot', venue: VENUES.dealer.type, venueName: 'Randy’s Auto Sales', poly: vacated?.poly ?? null };
    // The gravel, sheds, office, sign and Randy (town-dealer-yard.js), once the desk spot is chosen.
    const bay = placeYard(roam, vacated?.poly)?.plan.bay;
    // Where cars arrive (town-life arrival); without it the marker would stand on the demonstrator.
    const forecourt = bay && !env.blocked(bay.x, bay.z, 2.6) ? [bay.x, bay.z, Math.PI / 2] : null;
    // heading + π (the parking side, town-life parkingSpot) points east, into the lot.
    return { b, key: 'dealer', x, z, heading: -Math.PI / 2, openAir: true, allowed: true, lot: true, ...(forecourt ? { forecourt } : {}) };
  }
  return null;
}
