// Which bikes stand about town, and which bike a vehicle on the network is.
//
// The relay knows ten vehicle kinds and refuses any other, so a bike travels as one of those (`wireKind`) and every
// client works out from its id which bike it really is (`modelOf`). An old client draws the stand-in, a small car. Once
// the relay takes codes of their own (10 to 15 are kept for bikes), add them to roam-sync.js VEHICLE_KINDS and let
// `wireKind` return the kind itself: nothing else has to change.
import { isBike } from './bike-designs.js';

/** The last digit of a parked bike's number says which it is. Never reorder: old and new clients must agree. */
const MODELS = ['cruiser', 'dirtbike', 'sportbike', 'standard', 'mountainbike', 'bicycle'];
/** Numbers no parked car has: the surveyed bays use 0 to 95000, the streets and lots 600000 on (parked-streets.js). */
const FIRST = 96000, LAST = 96999, STAND_IN = 'roadster';
/**
 * A bike somebody owns goes online as park:996xxxxxm: their room seat, a hash of its papers and the model, in a
 * stretch of numbers that no house's driveway car has (driveway-parking.js: 1,000,000 + the building's number).
 */
const OWNED = 996_400_000, SEAT = 10_000, SEATS = 50;

/** [place, x, z, heading, kind, colour]: the number is park:(96000 + 10 * place + model). */
const PLACES = [
  // The country club's car park, in two free bays by the start.
  [0, 159.4, 220, 2.6, 'cruiser', 0x7a1220],
  [0, 154.6, 223, 5.74, 'dirtbike', 0xc8201c],
  // American Legion Hall, on the paving south of the building.
  [1, 132.3, 890.7, 1.56, 'cruiser', 0x14161a],
  [1, 132.3, 893.0, 1.56, 'standard', 0x1f4d3a],
  // Two bicycles beside Kingdom Coffee.
  [2, 237.2, 1631.6, 1.58, 'bicycle', 0x9c1f26],
  [2, 237.2, 1632.7, 1.62, 'mountainbike', 0x2a5fb8],
  // Outside Afterglow.
  [3, 333.6, 1633.9, 1.85, 'sportbike', 0x1c3f9e],
];

/** The number of a bike that belongs to a fixed place: 0 to 3 in the list above, 5 Randy's lot. */
export const bikeId = (place, kind) => `park:${FIRST + 10 * place + MODELS.indexOf(kind)}`;
export const DEALER_PLACE = 5;

/** The bikes parked about town as [id, x, z, heading, kind, colour]. */
export const parkedBikes = () => PLACES.map(([place, x, z, heading, kind, colour]) => [bikeId(place, kind), x, z, heading, kind, colour]);

/** The kind to send for a vehicle. */
export const wireKind = (kind) => (isBike(kind) ? STAND_IN : kind);

const bikeLane = seat => OWNED + (seat % SEATS) * SEAT;

/** Move an issued bike to another seat without losing its collision-resolved number. */
export const reseatBike = (n, seat) => bikeLane(seat) + n % SEAT;

/** The online number of an owned bike; `taken(n)` turns down numbers in use. -1 when it is no bike or none is free. */
export function bikeNumber(kind, hash, seat, taken = () => false) {
  const model = MODELS.indexOf(kind), lane = bikeLane(seat);
  if (model < 0) return -1;
  for (let k = 0, n = hash % 997; k < 64; k++, n = (n + 613) % 997) if (!taken(lane + 10 * n + model)) return lane + 10 * n + model;
  return -1;
}

/** Whether park:n is a bike somebody owns. */
export const ownedBike = (n) => Number.isInteger(n) && n >= OWNED && n < OWNED + SEATS * SEAT && n % 10 < MODELS.length;

/**
 * The motorcycle traffic number `n` is, or null for a car: about one in thirty. The traffic rows on the network know cars
 * only, so such a bike goes out as a 'car' and every client works it out from the number (traffic.js).
 */
export function trafficBike(n) {
  const h = Math.imul((n | 0) ^ 0x5bd1e995, 2654435761) >>> 0;
  return h % 30 ? null : ['cruiser', 'standard', 'cruiser', 'sportbike'][(h >>> 12) & 3];
}

/** What a vehicle the network calls `kind` really is, from its id. */
export function modelOf(id, kind) {
  if (typeof id === 'string' && id.startsWith('traffic:')) return (kind === STAND_IN && trafficBike(Number(id.slice(8)))) || kind;
  const n = typeof id === 'string' && id.startsWith('park:') ? Number(id.slice(5)) : NaN;
  return kind === STAND_IN && ((n >= FIRST && n <= LAST) || ownedBike(n)) ? MODELS[n % 10] ?? kind : kind;
}
