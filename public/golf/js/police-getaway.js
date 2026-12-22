// Getting away: what the HUD tells someone the police are after, new plates at Prenger's, and what an
// arrest or a hospital stay costs. Pure rules plus the HUD card; police-chase.js calls them.
import { distanceText, drivingInstruction } from './city-navigation.js';
import { timeToClearHeat } from './wanted.js';

/** The most an arrest or a hospital bill takes from what you carry; the tables in CHASE are the ceiling. */
export const LOSS_SHARE = Object.freeze({ fine: 0.3, hospital: 0.2 });
export const LOSS_FLOOR = 40;

/** A fee as charged: the listed amount, but never more than a share of the wallet (or the floor, if that is more). */
export function feeFor(listed, cash, share) {
  return Math.min(listed, Math.max(LOSS_FLOOR, Math.round(Math.max(0, cash) * share)));
}

export const PLATES = Object.freeze({
  maxStars: 4, // the city is watching every garage at five
  reach: 9, // m from Prenger's forecourt
  unseen: 3, // s out of sight before anyone will touch the car
  hold: 1.6, // s stopped
  price: Object.freeze([0, 30, 60, 100, 150, 0]),
});

/** One step of standing at Prenger's: { hold, status: 'no'|'seen'|'poor'|'working'|'done' }. */
export function platesStep(hold, dt, { stars, distance, speed, unseen, cash }) {
  if (!(stars > 0) || stars > PLATES.maxStars || !(distance <= PLATES.reach) || Math.abs(speed) > 1.2) return { hold: 0, status: 'no' };
  if (unseen < PLATES.unseen) return { hold: 0, status: 'seen' };
  if (cash < PLATES.price[stars]) return { hold: 0, status: 'poor' };
  const now = hold + dt;
  return now >= PLATES.hold ? { hold: 0, status: 'done' } : { hold: now, status: 'working' };
}

const COLOUR = '#ff7d6b';

/** The HUD card during a chase. `chase` is the PoliceChase; `shop` is [x, z] of Prenger's forecourt or null. */
export function getawayCard(chase, shop) {
  const r = chase.roam, p = r.player, stars = chase.stars;
  const seen = !!r.seenByPolice || chase.heliSees;
  const v = p.mode === 'vehicle' ? r.myVehicle() : null;
  const card = { title: 'Lose the police · ' + '★'.repeat(Math.max(1, stars)), active: true, personalRoute: true, colour: COLOUR };
  if (seen) {
    chase.coldFrom = 0;
    return { ...card, detail: chase.heliSees && !r.seenByPolice ? 'Helicopter' : 'In sight',
      text: chase.heliSees ? 'The helicopter has you. Get under trees or between buildings.'
        : v ? 'Break their line of sight: turn often, use alleys and parking lots.' : 'Get around a corner or into a car.' };
  }
  const left = timeToClearHeat(r.heatState);
  chase.coldFrom = Math.max(chase.coldFrom ?? 0, left);
  const inside = chase.search.contains(p.x, p.z);
  const meter = { key: 'Going cold', value: Math.round(100 * (1 - left / Math.max(1, chase.coldFrom))), tone: inside ? 'even' : 'ahead' };
  const text = inside ? 'Out of sight. Leave the red circle and they give up twice as fast.' : 'You are outside the search. Keep away from patrol cars.';
  const plates = shop && v && v.kind !== 'heli' && !v.wrecked && stars <= PLATES.maxStars && r.wallet.cash >= PLATES.price[stars];
  if (!plates) return { ...card, text, detail: Math.ceil(left) + ' s', meter };
  const direct = Math.hypot(p.x - shop[0], p.z - shop[1]);
  const navigation = direct > 12 ? chase.shopRoute(shop) : null;
  return { ...card, meter, pos: shop, distance: direct, navigation, route: navigation?.route, detail: Math.ceil(left) + ' s',
    guidance: navigation?.street ? drivingInstruction(navigation, p.x, p.z, v.heading) : null,
    pace: { text: 'New plates at Prenger’s · $' + PLATES.price[stars] + ' · ' + distanceText(navigation?.distance ?? direct), tone: 'even' },
    text: direct < PLATES.reach ? 'Stop here for new plates.' : text };
}
