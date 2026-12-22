// Getting away: what the HUD tells someone the police are after, with the way to the body shop that
// clears the heat (car-theft-garage.js), and what an arrest or a hospital stay costs. police-chase.js calls these.
import { bodyShopPrice } from './street-riders.js';
import { distanceText, drivingInstruction } from './city-navigation.js';
import { TRADE } from './car-theft-shops.js';
import { timeToClearHeat } from './wanted.js';

/** The most an arrest or a hospital bill takes from what you carry; the tables in CHASE are the ceiling. */
export const LOSS_SHARE = Object.freeze({ fine: 0.3, hospital: 0.2 });
export const LOSS_FLOOR = 40;

/** A fee as charged: the listed amount, but never more than a share of the wallet (or the floor, if that is more). */
export function feeFor(listed, cash, share) {
  return Math.min(listed, Math.max(LOSS_FLOOR, Math.round(Math.max(0, cash) * share)));
}

/** Farther than this the body shop is no help: hiding is quicker. */
const SHOP_WORTH = 1800; // m
const COLOUR = '#ff7d6b';

/** The HUD card during a chase. `chase` is the PoliceChase; `shop` is [x, z] of the body shop's apron. */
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
  const price = bodyShopPrice(r.wallet.town, TRADE.resprayCost);
  const direct = shop ? Math.hypot(p.x - shop[0], p.z - shop[1]) : Infinity;
  if (!v || v.kind === 'heli' || v.kind === 'police' || v.wrecked || direct > SHOP_WORTH || r.wallet.cash < price) return { ...card, text, detail: Math.ceil(left) + ' s', meter };
  const navigation = direct > 12 ? chase.shopRoute(shop) : null;
  return { ...card, meter, pos: shop, distance: direct, navigation, route: navigation?.route, detail: Math.ceil(left) + ' s',
    guidance: navigation?.street ? drivingInstruction(navigation, p.x, p.z, v.heading) : null,
    pace: { text: 'Body shop: new paint and plates · $' + price + ' · ' + distanceText(navigation?.distance ?? direct), tone: 'even' },
    text: direct < 14 ? 'Stop at the open door for new paint and plates.' : text };
}
