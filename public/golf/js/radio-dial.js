// The five live radio stations as the dial, the menus and the phone see them: names, songs and what is on the air.
// The music itself (radio-songs.js, radio-synth.js) is made in a worker once somebody listens, so this file is all
// that loads with the game. Stations, bands and titles are invented.
//
// The stations run on the real clock: whoever tunes in lands in the middle of the same song as everybody else.

const GAP = 2.6; // seconds between songs, for the station's own four notes
export const SIGN = GAP - 1.1; // seconds before the end of a song's slot at which those notes begin

/**
 * `beats`: how long this station's kind of song is.
 * @type {Record<string, {name: string, dial: string, badge: string, detail: string, beats: number, songs: [title: string, band: string, bpm: number, key: number][]}>}
 */
export const LIVE = {
  bluestem: {
    name: 'Bluestem Country', dial: '101.3', badge: 'BC', beats: 53 * 4 + 3.5,
    detail: 'Flat-top guitar, banjo and steel for the gravel roads.',
    songs: [
      ['Gate Left Open', 'The Fencerow Four', 112, 55], ['Dust on the Dash', 'Marlene Tuck', 124, 57], ['Porch Light Waltzed Off', 'Dell & the Hired Hands', 98, 53],
      ['Second Cutting', 'The Fencerow Four', 118, 50], ['Slow Creek, Fast Truck', 'Wade Ollery', 132, 52], ['Letters in the Silo', 'Marlene Tuck', 92, 55],
    ],
  },
  lowbeam: {
    name: 'Low Beam', dial: '94.7', badge: 'LB', beats: 56 * 4,
    detail: 'Night-drive synthesizers with the dash lights down.',
    songs: [
      ['Grain Elevator at Midnight', 'Glass Silo', 100, 57], ['Tail Lights on 65', 'Night Harvest', 108, 52], ['Neon Soybean', 'Glass Silo', 94, 50],
      ['The Last Car Wash Open', 'Velour Interior', 112, 54], ['Radio Tower Red', 'Night Harvest', 88, 56], ['Fog on the Bypass', 'Velour Interior', 104, 53],
    ],
  },
  backlot: {
    name: 'Back Lot Beats', dial: '89.1', badge: 'BL', beats: 42 * 4,
    detail: 'Dusty drums, warm keys and a slow lean.',
    songs: [
      ['Alley Behind the Square', 'Kid Casserole', 84, 60], ['Two Dollar Coffee', 'Moth & Lantern', 78, 58], ['Laundromat Sunday', 'Kid Casserole', 88, 62],
      ['Rain on the Loading Dock', 'Moth & Lantern', 74, 57], ['Parked Sideways', 'Third Stall', 91, 63], ['Leftovers', 'Third Stall', 81, 59],
    ],
  },
  gravel: {
    name: 'Gravel 104', dial: '104.3', badge: 'G4', beats: 56 * 4 + 6,
    detail: 'Loud guitars recorded in somebody’s machine shed.',
    songs: [
      ['Loose Muffler', 'The Primer Coats', 152, 52], ['No Brakes, No Problem', 'Shed Fire', 168, 50], ['Tornado Drill', 'The Primer Coats', 144, 54],
      ['Borrowed Truck', 'Dead Batteries', 160, 52], ['Bent Guardrail', 'Shed Fire', 138, 49], ['Demolition Saturday', 'Dead Batteries', 172, 53],
    ],
  },
  polkabarn: {
    name: 'Polka Barn', dial: '1230', badge: 'PB', beats: 80 * 2 + 0.5,
    detail: 'Accordion, clarinet and a tuba that will not quit.',
    songs: [
      ['Hot Dish Hop', 'The Quilt Raffle Band', 118, 60], ['Combine in the Kitchen', 'Uncle Orrin’s Seven', 124, 58], ['Three-Legged Dog Polka', 'The Quilt Raffle Band', 128, 62],
      ['The Mayor Lost His Hat', 'Uncle Orrin’s Seven', 116, 55], ['Pickle Jar Polka', 'The Church Basement Kings', 122, 57], ['Grandma Drives Stick', 'The Church Basement Kings', 132, 60],
    ],
  },
};

export const isLive = (id) => Object.hasOwn(LIVE, id);

const slots = new Map();
/** Seconds each song of a station has on the air. */
export function schedule(id) {
  let list = slots.get(id);
  if (!list) slots.set(id, list = LIVE[id].songs.map(([, , bpm]) => (LIVE[id].beats * 60) / bpm + GAP));
  return list;
}

/** What a station plays at `seconds` on the clock. @returns {{index: number, title: string, band: string, start: number, length: number}} */
export function onAir(id, seconds = Date.now() / 1000) {
  const list = schedule(id), round = list.reduce((a, b) => a + b, 0);
  const phase = Object.keys(LIVE).indexOf(id) * 41; // the stations don't all change songs together
  // Added up from the start of the round, never from `seconds`: every piece of a song must agree on when it began.
  let start = Math.floor((seconds + phase) / round) * round - phase, index = 0;
  while (index < list.length - 1 && seconds >= start + list[index]) start += list[index++];
  const [title, band] = LIVE[id].songs[index];
  return { index, title, band, start, length: list[index] };
}
