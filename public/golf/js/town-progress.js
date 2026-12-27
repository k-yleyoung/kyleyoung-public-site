import { CLUBS, MAX_DANCE, nightAction } from './nightlife.js';
import { SQUARE_VENUES } from './square-venues.js';
import { propertyAction, readProperty } from './property.js';
// The four bays, job log and scoreboards share the wallet's transaction and survive a browser restart.
import { VESPER, PIONEER } from './vehicle.js';
import { PARK_PAVILIONS } from './simpson-pavilions.js';
import { fittedParts, PERFORMANCE_PARTS } from './vehicle-parts.js';
import { GAME_NAMES } from './town-games.js';
import { readStreetJobs, recordStreetJob } from './street-jobs.js';
import { readCircuitAwards, recordCircuitAward } from './circuit-awards.js';
import { readStunts, recordStunt } from './stunt-jumps.js';
import { readRoadsideProgress, recordRoadsideAssist } from './roadside-assist.js';
import { BIKE_KINDS } from './bike-designs.js';
import { SERVICE_VENUES, venueFood } from './service-venues.js';
import { giftOpen, purseShare, rememberLeft, riderFor } from './street-riders.js';
import { CHAPTERS, DIAL, EDITION_END, RIDER_CHAPTERS, TAPE_CHAPTERS, canTuneRadio, chapterStep, freshTape, hasChapter, hasCut, matchesTake, readTape } from './town-tape.js';
import { emptyGoals, goalAction, readGoals } from './city-goals.js';
import { bump, emptyToday, golfPurse, readTally, readToday, todayAction } from './town-tally.js';

export const MAX_CASH = 999_999;
export const ROAD_CARS = ['car', 'suv', 'pickup', 'truck', 'coupe', 'rally', 'roadster', ...BIKE_KINDS];
export const DEALER_STOCK = {
  roadster: { kind: 'roadster', price: 240, colour: 0x439991, condition: 100 },
  coupe: { kind: 'coupe', price: 285, colour: 0xbc5133, condition: 100 },
  rally: { kind: 'rally', price: 215, colour: 0x456e9b, condition: 100 },
};
// Three cars on the floor, plus special orders and the motorcycles at the sales desk.
export const DEALER_CATALOG = {
  ...DEALER_STOCK,
  crawler: { kind: PIONEER.kind, id: 'dealer:crawler-display', colour: PIONEER.colour, price: 345, condition: 100 },
  vesper: { kind: VESPER.kind, id: 'dealer:vesper-display', colour: VESPER.colour, price: 425, condition: 100 },
  cruiser: { kind: 'cruiser', price: 120, colour: 0x7a1220, condition: 100 },
  sportbike: { kind: 'sportbike', price: 85, colour: 0x2350a8, condition: 100 },
  dirtbike: { kind: 'dirtbike', price: 55, colour: 0xc8201c, condition: 100 },
  standard: { kind: 'standard', price: 30, colour: 0x2f6b4a, condition: 100 },
};
export const DEMO_ID = 'park:8000';
export const PAINTS = {
  'Lake blue': 0x367998,
  Persimmon: 0xcc583e,
  'Pine green': 0x3a7260,
  Sunflower: 0xe0b143,
  Pearl: 0xe7e4d6,
  Midnight: 0x303848,
};
export const PRICES = { paint: 15, tune: 65, repair: 25, brakes: PERFORMANCE_PARTS.brakes.price, tires: PERFORMANCE_PARTS.tires.price };
export const JOBS = {
  parkPassport: {
    name: 'Park Passport', pay: 160,
    intro: 'Collect a park passport at the Job Center. Walk under all four Simpson Park pavilions and stamp the card.',
    steps: [
      ['careers', 'terminal', 'Print a Simpson Park passport at the Job Center.', 'Print park passport'],
      ...['kiwanisEast','kiwanisWest','jaycee','rotary'].map(id=>[id,'stamp','Walk to the green sign under '+PARK_PAVILIONS[id]+' and stamp the passport.']),
      ['careers', 'terminal', 'File your four-stamp passport at the Job Center.', 'File park passport'],
    ],
  },
  partsRun: {
    name: 'Parts Counter Run', pay: 145,
    intro: 'Collect a dispatch slip at the Job Center, pick up a parts crate at Max Curnow and deliver it to Prenger’s.',
    steps: [
      ['careers', 'terminal', 'Print the parts manifest at a Job Center computer.', 'Print parts manifest'],
      ['parts', 'parts', 'Collect the marked crate at the Max Curnow parts counter.', 'Collect workshop crate'],
      ['garage', 'drive', 'Drive the crate to Prenger’s forecourt and stop.'],
      ['garage', 'counter', 'Carry the crate to the workshop bench.', 'Deliver workshop crate'],
    ],
  },
  hardwood: {
    name: 'Hardwood Card', pay: 130,
    intro: 'Pick up a scorecard at the Y, make three baskets in a ten-shot round, and file the result at the Job Center.',
    steps: [
      ['ymca', 'counter', 'Pick up the scorecard at the YMCA gym desk.', 'Collect shootout card'],
      ['ymca', 'hoops', 'At the YMCA hoop, finish a ten-shot round with at least three baskets.'],
      ['careers', 'terminal', 'File the completed card at a Job Center computer.', 'File hardwood scorecard'],
    ],
  },
  floorProof: {
    name: 'Floor Plan Proof', pay: 95,
    intro: 'Help Gaslight prepare an in-game home tour. Read the floor plan and check the copy before it goes on the listing board.',
    steps: [
      ['realty', 'broker', 'Pick up the draft at the agent’s desk.', 'Collect listing draft'],
      ['realty', 'listings', 'Read the assigned sample plan at the listing board and verify its room count.'],
      ['realty', 'broker', 'Return the checked copy to the agent’s desk.', 'File checked listing'],
    ],
  },
  windowDressing: {
    name: 'Window Dressing',
    pay: 100,
    intro: 'Put together a window display with the three shops at Park Center.',
    steps: [
      ['shops', 'swatches', 'Collect a fabric sample card at Smith Furniture and More.', 'Collect sample card'],
      ['shops', 'fitting', 'Match the sample card to a gown at Clifton’s Couture.'],
      ['shops', 'shoes', 'Deliver the finished display card to the Shoe Sensation counter.', 'Deliver display card'],
    ],
  },
  dealerLoop: {
    name: 'Dealer’s Loop',
    pay: 155,
    intro:
      'Sign out a demonstration route. Drive one of the three showroom models to The Fast Lane and back.',
    steps: [
      ['dealer', 'counter', 'Pick up the demonstration route at the sales desk.', 'Collect route slip'],
      ['lanes', 'demo', 'Drive an MX-5, Roma or WRX to The Fast Lane and stop.'],
      ['dealer', 'demo', 'Return a showroom model to the dealership and stop.'],
      ['dealer', 'counter', 'Turn in the completed route slip.', 'Return route slip'],
    ],
  },
  rackNight: {
    name: 'Rack Night',
    pay: 125,
    intro: 'Collect the pool score sheet at the grill, clear a three-ball rack and return your result.',
    steps: [
      ['lanes', 'grill', 'Pick up a pool score sheet at the sports grill.', 'Collect pool sheet'],
      ['lanes', 'pool', 'Finish a game of three-ball pool at the table.'],
      ['lanes', 'grill', 'Return your result to the grill.', 'Turn in pool result'],
    ],
  },
  firstShowing: {
    name: 'First Showing',
    pay: 90,
    intro:
      'Sign in at the cinema, check the full local short in auditorium one and return to the lobby.',
    steps: [
      ['cinema', 'counter', 'Collect the projection checklist in the lobby.', 'Collect checklist'],
      ['cinema', 'film:1', 'Watch Grand Drive in Motion through the end credits in auditorium 1.'],
      ['cinema', 'counter', 'Confirm the screening at the lobby counter.', 'Sign off screening'],
    ],
  },
  firstSlice: {
    name: 'First Slice',
    pay: 105,
    intro: 'Help the bakery date its Chillicothe history card using the exhibit guide at Waystop Fuel.',
    steps: [
      [
        'market',
        'bakery',
        'Collect the blank history card at the Hy-Vee bakery.',
        'Pick up history card',
      ],
      ['fuel', 'exhibits', 'Read the local history guide at Waystop Fuel and date the card.'],
      ['market', 'bakery', 'Return the dated card to the bakery counter.', 'Deliver history card'],
    ],
  },
  lengths: {
    name: 'Two Lengths at the Y',
    pay: 120,
    intro:
      'Sign in at the gym desk, swim to the far end of the pool and back, then turn in your lap card.',
    steps: [
      ['ymca', 'counter', 'Sign the lap card at the gym desk.', 'Sign lap card'],
      ['ymca', 'laps', 'Start at either end of the YMCA pool and swim two lengths.'],
      ['ymca', 'counter', 'Turn in your lap card at the gym desk.', 'Turn in lap card'],
    ],
  },
  marquee: {
    name: 'Marquee Run',
    pay: 110,
    intro: 'Pick up the matinee posters, deliver a set to the Y, then drive the rest to the cinema.',
    steps: [
      ['coffee', 'counter', 'Collect the poster tube at the coffee counter.', 'Collect posters'],
      ['ymca', 'counter', 'Pin the first set to the YMCA noticeboard.', 'Post matinee flyers'],
      ['cinema', 'drive', 'Drive to the cinema entrance and come to a stop.'],
      ['cinema', 'counter', 'Hand the remaining posters to the lobby desk.', 'Deliver posters'],
    ],
  },
  league: {
    name: 'League Night',
    pay: 145,
    intro: 'Pick up a blank scorecard at the grill, bowl ten frames, then turn in your card.',
    steps: [
      ['lanes', 'grill', 'Collect a league scorecard at the sports grill.', 'Collect scorecard'],
      ['lanes', 'bowling', 'Finish a ten-frame game at any lane.'],
      ['lanes', 'grill', 'Return the completed card to the sports grill.', 'Turn in scorecard'],
    ],
  },
  dispatch: {
    name: 'After-Hours Dispatch',
    pay: 135,
    intro:
      'Collect the service ticket at the workshop, test an arcade cabinet, then file the ticket at the cinema.',
    steps: [
      [
        'garage',
        'counter',
        'Pick up the service ticket at the workshop bench.',
        'Collect service ticket',
      ],
      ['lanes', 'arcade', 'Finish River Relay with 100 points or clear all three Signal Box yards.'],
      ['cinema', 'counter', 'Deliver the signed ticket to the cinema lobby.', 'File service ticket'],
    ],
  },
  midnightSet: {
    name: 'The Midnight Set', pay: 150,
    intro: '21+ · Run a crate of records between two fictional strip clubs before the next set.',
    steps: [
      ['rail','dj','Pick up the record crate at The Velvet Rail DJ booth.','Pick up the record crate'],
      ['glow','drive','Drive a car to Afterglow and stop at the drop-off.'],
      ['glow','dj','Hand the crate to the DJ inside Afterglow.','Deliver the records'],
    ],
  },
  market: {
    name: 'Market Day',
    pay: 95,
    intro:
      'Collect the bakery order, bring a road vehicle to the coffeehouse, then hand over the delivery.',
    steps: [
      ['market', 'bakery', 'Collect the morning order at the bakery counter.', 'Collect bakery order'],
      ['coffee', 'drive', 'Bring a road vehicle to the coffeehouse and stop.'],
      ['coffee', 'counter', 'Deliver the bakery order at the coffee counter.', 'Deliver bakery order'],
    ],
  },
};
export const VENUES = {
  ...Object.fromEntries(Object.entries(CLUBS).map(([key,{name,type,note}])=>[key,{name,type,note}])),
  ...Object.fromEntries(Object.entries(SQUARE_VENUES).map(([id, { name, type, note, address }]) =>
    [id, { name, type, note: note + ' · ' + address }])),
  ...Object.fromEntries(Object.entries(SERVICE_VENUES).map(([id, {name, type, note, address}]) =>
    [id, {name, type, note: note + ' · ' + address}])),
  buffet: { type: 'buffet restaurant', name: 'Murray’s Buffet & Grill', note: 'Buffet, dessert counter and dining room on South Washington Street' },
  welcomeCenter: { type: 'welcome center', name: 'Home of Sliced Bread Welcome Center',
    note: 'Historic bakery, original slicer exhibit and community meeting hall' },
  library: { type: 'library', name: 'Livingston County Library', note: 'Reading room and a local history collection' },
  gallery: { type: 'art gallery', name: 'Cultural Corner Art Guild & Gallery', note: 'An exhibition of original in-game prints and a studio' },
  ...Object.fromEntries(Object.entries(PARK_PAVILIONS).map(([id,name])=>[id,{name,type:'park pavilion',note:'Walk-through picnic shelter and Park Passport stamp in Simpson Park'}])),
  careers: { type: 'employment center', name: 'Chillicothe Job Center', note: 'Job-search computers, workshop classroom and town dispatches' },
  parts: { type: 'auto parts showroom', name: 'Max Curnow Chevrolet GMC', note: 'Truck showroom, road tires, sport brakes and parts deliveries' },
  realty: { type: 'real estate office', name: 'Gaslight Real Estate', note: 'Preview furnished in-game homes and take a walk-through tour' },
  resale: { type:'resale shop', name:'Trader Jon’s', note:'Collectibles, a receiver bench and June Avery’s tape story' },
  drivein: { type:'drive-in', name:'Hicks Hometown Drive-In', note:'Carhop counter, shake mixers and a field recorder' },
  pizza: { type:'pizzeria', name:'Domino’s', note:'Carryout counter, dispatch shelf and pizza kitchen' },
  caseys: { type:'pizza market', name:'Casey’s General Store', note:'Pizza warmer, market aisles and a coffee island' },
  dealer: {
    type: 'showroom',
    name: 'Randy’s Auto Sales',
    note: 'Three floor models, an Aston Martin DB12 to order and an MX-5 demonstrator',
  },
  lanes: {
    type: 'bowling alley',
    name: 'The Fast Lane',
    note: 'Ten-pin bowling, three-ball pool, three arcade games and the sports grill',
  },
  garage: {
    type: 'service garage',
    name: 'Personal garage',
    note: 'Four bays at Prenger’s with paint, engine tuning, sport brakes, road tires and repairs',
  },
  cinema: {
    type: 'cinema',
    name: 'B&B Chillicothe Grand 6',
    note: 'Six auditoriums showing three original shorts and a lobby mission desk',
  },
  coffee: {
    type: 'coffeehouse',
    name: 'Missouri Coffee Company',
    note: 'Coffee counter and town deliveries',
  },
  walmart: {
    type: 'supercenter',
    name: 'Walmart Supercenter',
    note: 'Pick up a grocery order from the chilled aisle, bakery and floral counter',
  },
  market: {
    type: 'grocery',
    name: 'Chillicothe Hy-Vee',
    note: 'Bakery, deli, floral department and groceries',
  },
  ymca: {
    type: 'recreation hall',
    name: 'Grand River YMCA',
    note: 'Gymnasium, fitness room, 25-yard lap pool, basketball shootout and noticeboard',
  },
  fuel: {
    type: 'convenience shop',
    name: 'Waystop Fuel',
    note: 'Snacks, cold drinks and the local history guide',
  },
  shops: { type: 'shopping center', name: 'Park Center', note: 'Shoe displays and fitting benches' },
};
// A length requires a deep-water crossing between opposite end zones. Walking around the deck resets it.
export class LapSwim {
  constructor() {
    this.reset();
  }
  reset() {
    this.start = 0;
    this.crossedMiddle = false;
    this.lengths = 0;
  }
  step(fraction, swimming) {
    if (fraction === null) {
      this.reset();
      return false;
    }
    const end = Math.abs(fraction) >= 0.8 ? Math.sign(fraction) : 0;
    if (!this.start) {
      this.start = end;
      return false;
    }
    if (swimming && Math.abs(fraction) < 0.35) this.crossedMiddle = true;
    const target = this.lengths === 0 ? -this.start : this.start;
    if (!this.crossedMiddle || end !== target) return false;
    this.lengths++;
    this.crossedMiddle = false;
    return this.lengths === 2;
  }
}
export function emptyTown() {
  return { dance:Object.fromEntries(Object.keys(CLUBS).map(key=>[key,0])), moonlight:0, skyline:0, property:readProperty(), bays: Array(4).fill(null), jobs: {}, best: {}, active: null, tape: freshTape(), radio: 'bluestem',
    streetJobs: readStreetJobs(), circuits: {}, stunts: {}, roadside: {}, goals: emptyGoals(),
    tally: readTally(), today: emptyToday() };
}
const num = (v, max) => (Number.isSafeInteger(v) && v >= 0 ? Math.min(v, max) : 0);
const has = (object, key) => Object.hasOwn(object, key);
const license = (id) =>
  typeof id === 'string' && /^(?:(?:park|traffic):\d{1,9}|dealer:[a-z0-9-]{6,48})$/.test(id);
/** Chapters you can start now: the tape's next one, and those a rider who trusts you has asked for. */
export const chapterOpen = (t, id) => TAPE_CHAPTERS[t.tape.chapter] === id
  || (RIDER_CHAPTERS.includes(id) && !t.tape.extras.includes(id) && giftOpen(t.streetJobs.riders, CHAPTERS[id].rider));
export function readTown(data) {
  const t = emptyTown();
  if (!data || typeof data !== 'object') return t;
  t.bays = t.bays.map((_, i) => {
    const car = data.bays?.[i];
    if (!car || !license(car.id) || !ROAD_CARS.includes(car.kind)) return null;
    return {
      id: car.id,
      kind: car.kind,
      colour: num(car.colour, 0xffffff),
      tune: car.tune === true,
      ...fittedParts(car),
      condition: num(car.condition ?? 100, 100),
    };
  });
  for (const key of Object.keys(JOBS)) t.jobs[key] = num(data.jobs?.[key], 99999);
  for (const key of Object.keys(GAME_NAMES)) t.best[key] = num(data.best?.[key], key === 'hoops' ? 10 : 999999);
  for (const key of Object.keys(CLUBS)) t.dance[key]=num(data.dance?.[key],MAX_DANCE);
  t.property=readProperty(data.property);
  t.moonlight=num(data.moonlight,32000);
  t.skyline=num(data.skyline,16);
  t.tape = readTape(data.tape);
  t.streetJobs = readStreetJobs(data.streetJobs);
  t.circuits = readCircuitAwards(data.circuits);
  t.stunts = readStunts(data.stunts);
  t.roadside = readRoadsideProgress(data.roadside);
  t.goals = readGoals(data.goals);
  t.tally = readTally(data.tally);
  t.today = readToday(data.today);
  t.radio = canTuneRadio(data.radio, t.tape) ? data.radio : 'off';
  const a = data.active;
  if (
    a &&
    (has(JOBS, a.id) || chapterOpen(t, a.id)) &&
    Number.isInteger(a.stage) &&
    a.stage >= 0 &&
    a.stage < (JOBS[a.id] ?? CHAPTERS[a.id]).steps.length &&
    !(a.id === 'fieldRecording' && a.stage > 0 && !t.tape.side)
  )
    t.active = { id: a.id, stage: a.stage, run: typeof a.run === 'string' ? a.run : 'legacy-' + a.id };
  return t;
}
export function activeStep(t) {
  const a = t.active;
  return a ? hasChapter(a.id) ? chapterStep(a.id, a.stage, t.tape.side) : JOBS[a.id].steps[a.stage] : null;
}
function advanceJob(t) {
  const { id } = t.active;
  const chapter = hasChapter(id);
  const job = chapter ? CHAPTERS[id] : JOBS[id];
  if (++t.active.stage < job.steps.length) return { status: 'advanced', delta: 0 };
  if (RIDER_CHAPTERS.includes(id)) t.tape.extras.push(id);
  else if (chapter) {
    t.tape.chapter++;
    if (id === 'signOn') {
      if (!t.tape.aired.includes(t.tape.side)) t.tape.aired.push(t.tape.side);
      // A replayed edition ends here: back to the chapter the story had reached.
      t.tape.chapter = Math.max(t.tape.chapter, t.tape.resume ?? 0);
      delete t.tape.resume;
    }
  } else t.jobs[id] = (t.jobs[id] ?? 0) + 1;
  t.active = null;
  return { status: 'completed', delta: job.pay };
}
const matchesStage = (current, expected) =>
  !!current &&
  !!expected &&
  current.id === expected.id &&
  current.run === expected.run &&
  current.stage === expected.stage;
export function townAction(t, cash, action) {
  const result = (status, delta = 0) => ({ status, delta });
  const { type, id, slot } = action;
  if (type === 'moonlight' && !t.active && Number.isInteger(action.elapsed) && action.elapsed >= 6000 && action.elapsed <= 32000) {
    t.moonlight = Math.min(t.moonlight || Infinity, action.elapsed);
    bump(t.tally, 'heists');
    return result('escaped', Math.min(MAX_CASH - cash, 75));
  }
  if (type === 'skyline' && Number.isInteger(action.count) && action.count>=0 && action.count<=16) {
    t.skyline=Math.max(t.skyline,action.count);
    return result('escaped',action.count*5);
  }
  if (type === 'property') return propertyAction(t.property,cash,action);
  if (type === 'street-job-result') {
    const paid = recordStreetJob(t.streetJobs, action, MAX_CASH - cash);
    if (paid.status === 'street-job-paid' && paid.stars === 3) bump(t.tally, 'clean');
    return paid;
  }
  if (type === 'circuit-finish') {
    const award = recordCircuitAward(t.circuits, action, MAX_CASH - cash);
    if (award.medal) bump(t.tally, 'laps');
    return award;
  }
  if (type === 'stunt') return recordStunt(t.stunts, action, MAX_CASH - cash);
  if (type === 'rider-left') return result(rememberLeft(t.streetJobs.riders, riderFor(id), action.reason) ? 'logged' : 'unavailable');
  if (type === 'golf-purse') return golfPurse(t.tally, action.holes, MAX_CASH - cash, purseShare(t));
  if (type === 'flight-log' || type === 'police-shaken') {
    bump(t.tally, type === 'flight-log' ? 'flights' : 'escapes');
    return result('logged');
  }
  if (type === 'sprinted') { // stamina.js, hundreds of metres
    const n = Number.isInteger(action.n) ? Math.max(0, Math.min(20, action.n)) : 0;
    bump(t.tally, 'sprints', n);
    return result(n ? 'logged' : 'unavailable');
  }
  if (type === 'day-open' || type === 'day-claim') return todayAction(t, action, MAX_CASH - cash);
  if (type === 'roadside-assist') return recordRoadsideAssist(t.roadside, id, MAX_CASH - cash);
  if (type === 'goal-reward' || type === 'landmark-found' || type === 'goal-track') return goalAction(t.goals, action, MAX_CASH - cash);
  if (type === 'dance-result' || type === 'stage-tip') return nightAction(t,cash,action);
  if (type === 'venue-food') {
    const order = venueFood(action.venue, id);
    if (!order) return result('unavailable');
    return cash < order.price ? result('insufficient') : result('served', -order.price);
  }
  if (type === 'radio') {
    if (!canTuneRadio(id, t.tape)) return result('unavailable');
    t.radio = id;
    return result('tuned');
  }
  if (type === 'job-start' || type === 'new-edition') {
    if (t.active) return result('unavailable');
    if (type === 'new-edition') {
      if (t.tape.chapter < EDITION_END || id !== 'fieldRecording') return result('unavailable');
      if (t.tape.chapter > EDITION_END) t.tape.resume = t.tape.chapter;
      t.tape.chapter = 1;
    }
    if (!has(JOBS, id) && !chapterOpen(t, id)) return result('unavailable');
    if (id === 'fieldRecording') t.tape.side = null;
    t.active = {
      id,
      stage: 0,
      run: globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random(),
    };
    return result('started');
  }
  if (type === 'job-cancel') {
    if (!t.active || t.active.id !== id || t.active.run !== action.run) return result('unavailable');
    t.active = null;
    return result('canceled');
  }
  if (type === 'job-step' || (typeof type === 'string' && type.startsWith('tape-'))) {
    if (!matchesStage(t.active, action)) return result('unavailable');
    if (hasChapter(id)) {
      const station = activeStep(t)[1];
      if (station === 'receiver') {
        if (type !== 'tape-tune' || action.frequency !== DIAL.target) return result('unavailable');
      } else if (station === 'choose-side') {
        if (type !== 'tape-choose' || !hasCut(action.side)) return result('unavailable');
        t.tape.side = action.side;
      } else if (station === 'take') {
        if (type !== 'tape-record' || !matchesTake(t.tape.side, action.take)) return result('unavailable');
      } else if (station === 'air') {
        if (type !== 'tape-air') return result('unavailable');
      } else if (type !== 'job-step') return result('unavailable');
    } else if (type !== 'job-step' || activeStep(t)[1] === 'hoops') return result('unavailable');
    return advanceJob(t);
  }
  if (type === 'score') {
    if (!has(GAME_NAMES, id) || !Number.isSafeInteger(action.score) || action.score < 0 || (id === 'hoops' && action.score > 10))
      return result('unavailable');
    t.best[id] = Math.max(t.best[id] ?? 0, Math.min(999999, action.score));
    if (['bowling', 'pool', 'river', 'signal'].includes(id)) bump(t.tally, 'games');
    if (matchesStage(t.active, action.job)) {
      const activity = activeStep(t)[1];
      if (
        (activity === 'bowling' && id === 'bowling') ||
        (activity === 'pool' && id === 'pool') ||
        (activity === 'hoops' && id === 'hoops' && action.venue === 'ymca' && action.score >= 3) ||
        (activity === 'arcade' && (id === 'signal' || (id === 'river' && action.score >= 100)))
      )
        return advanceJob(t);
    }
    return result('scored');
  }
  if (!Number.isInteger(slot) || slot < 0 || slot >= t.bays.length) return result('unavailable');
  const car = t.bays[slot];
  if (type === 'buy-car') {
    if (car || !has(DEALER_CATALOG, action.kind)) return result('unavailable');
    const offer = DEALER_CATALOG[action.kind];
    if (cash < offer.price) return result('insufficient');
    const token =
      globalThis.crypto?.randomUUID?.() ??
      Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    t.bays[slot] = {
      id: (offer.id ? 'dealer:' + action.kind + '-' : 'dealer:') + token,
      kind: offer.kind,
      colour: offer.colour,
      condition: 100,
      tune: false,
    };
    return result('purchased', -offer.price);
  }
  if (type === 'store') {
    const v = action.car;
    if (
      !v ||
      !license(v.id) ||
      !ROAD_CARS.includes(v.kind) ||
      !Number.isInteger(v.colour) ||
      v.colour < 0 ||
      v.colour > 0xffffff
    )
      return result('unavailable');
    if ((car && car.id !== v.id) || t.bays.some((c, i) => i !== slot && c?.id === v.id))
      return result('occupied');
    t.bays[slot] = {
      id: v.id,
      kind: v.kind,
      colour: car?.colour ?? v.colour,
      tune: car?.tune ?? v.tune === true, // a fresh bay keeps the parts the car arrived with (owned cars)
      ...fittedParts(car ?? v),
      condition: num(v.condition, 100),
    };
    return result('stored');
  }
  if (!car || car.id !== id) return result('unavailable');
  if (type === 'release') {
    t.bays[slot] = null;
    return result('released');
  }
  if (type === 'condition') {
    if (!Number.isInteger(action.value) || action.value < 0 || action.value > 100)
      return result('unavailable');
    car.condition = action.value;
    return result('updated');
  }
  if (!has(PRICES, type)) return result('unavailable');
  if (
    (type === 'paint' && (!has(PAINTS, action.paint) || car.colour === PAINTS[action.paint])) ||
    (has(PERFORMANCE_PARTS, type) && car[type]) ||
    (type === 'tune' && car.tune) ||
    (type === 'repair' && car.condition === 100)
  )
    return result('unchanged');
  if (cash < PRICES[type]) return result('insufficient');
  if (type === 'paint') car.colour = PAINTS[action.paint];
  if (type === 'tune') car.tune = true;
  if (has(PERFORMANCE_PARTS, type)) car[type] = true;
  if (type === 'repair') car.condition = 100;
  return result('serviced', -PRICES[type]);
}
