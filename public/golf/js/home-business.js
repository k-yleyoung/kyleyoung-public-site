// Businesses you can buy, like GTA: generic, unnamed buildings already in the city. No real business is sold:
// tests/golf/home-business.test.mjs fails if one of these buildings gets a sign. Each earns while you play and
// keeps the takings in its office safe until you collect them.
// Pure: no DOM, no three.js, no clock (callers pass seconds).
//
// Scale: 1 game $ ~ US$100. A game day is 960 s of play. Takings pay a business back in about twenty game
// days (five to six hours of play), and the safe holds three days, so an absent owner stops earning.
export const DAY_SECONDS = 960;
export const SAFE_DAYS = 3;

export const BUSINESS_TYPES = Object.freeze({
  autoshop: { label: 'Auto shop', icon: 'A', staff: 'two mechanics', earns: 'Repairs, tyres and state inspections.' },
  bar: { label: 'Bar', icon: 'B', staff: 'a bartender and a cook', earns: 'Bar sales, the kitchen and weekend bands.' },
  storefront: { label: 'Storefront', icon: 'S', staff: 'a retail tenant', earns: 'Monthly rent from a long lease.' },
  carwash: { label: 'Car wash', icon: 'W', staff: 'an attendant', earns: 'Washes, waxes and the vacuum bays.' },
});

// `id` is the key in every save (biz:<id>) and never changes, so a business can move to another building and
// its owner keeps it, the safe and the income. `building` is where it stands now; `near` locates that building
// if the map shifts (nearest building of the same kind within 60 m). `door` is where you do business when that is
// not beside the way in.
export const BUSINESSES = Object.freeze([
  { id: 1002702879, building: 1002702879, near: [402, 2262], kind: 'industrial', type: 'autoshop', price: 3200, income: 155,
    name: 'Four-bay auto shop', street: '2nd Street', sqft: 2200, built: 1978,
    blurb: 'A detached block garage with four roll-up doors, lifts and a parts room. Two mechanics come with it.' },
  { id: 153006745, building: 153006745, near: [305, 1677], kind: 'commercial', type: 'bar', price: 2600, income: 125,
    name: 'Corner tavern', street: 'Elm Street', sqft: 2900, built: 1910,
    blurb: 'A two-storey brick corner bar off the square, with a long back bar, booths and a kitchen.' },
  // Was 6309284, now the Elkhorn Steakhouse.
  { id: 6309284, building: 737084055, near: [299, 1773], door: [298.7, 1755.6], kind: 'commercial', type: 'storefront', price: 1800, income: 85,
    name: 'Storefront on Jackson Street', street: 'Jackson Street', sqft: 2400, built: 1905,
    blurb: 'A two-storey brick shop under a great arched window, leased to a steady retail tenant who pays on time.' },
  // Was 485216769, now Axiom.
  { id: 485216769, building: 777151688, near: [318, 1709], kind: 'commercial', type: 'carwash', price: 2200, income: 105,
    name: 'Three-bay car wash', street: 'Elm Street', sqft: 4650, built: 1950,
    blurb: 'A white corner building with three wash bays on its own forecourt, brushes, blowers and a pay station. Busy every weekend.' },
]);

export const businessId = (id) => 'biz:' + id;
export const BUSINESS_ID = /^biz:\d{1,12}$/;

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** Safe capacity for a business: three days of takings. */
export function safeCap(biz) {
  return Math.round(biz.income * SAFE_DAYS);
}

/** Add `seconds` of trade to a stored safe; returns the new state {cash, carry} (carry keeps fractions). */
export function accrue(state, biz, seconds) {
  const cap = safeCap(biz);
  const cash = int(state?.cash, 0, 999999) ? state.cash : 0;
  const carry = Number.isFinite(state?.carry) && state.carry >= 0 && state.carry < 1 ? state.carry : 0;
  if (!(seconds > 0) || cash >= cap) return { cash: Math.min(cash, cap), carry: cash >= cap ? 0 : carry };
  const earned = carry + (biz.income * Math.min(seconds, DAY_SECONDS)) / DAY_SECONDS;
  const whole = Math.floor(earned);
  const next = Math.min(cap, cash + whole);
  return { cash: next, carry: next >= cap ? 0 : earned - whole };
}

/** A validated business record for the save: {cash, carry, bought}. */
export function readBusiness(raw) {
  if (!raw || typeof raw !== 'object') return { cash: 0, carry: 0, bought: 0 };
  return {
    cash: int(raw.cash, 0, 999999) ? raw.cash : 0,
    carry: Number.isFinite(raw.carry) && raw.carry >= 0 && raw.carry < 1 ? raw.carry : 0,
    bought: Number.isFinite(raw.bought) ? raw.bought : 0,
  };
}

/** Days of play for a business to pay for itself. */
export function paybackDays(biz) {
  return Math.round(biz.price / biz.income);
}
