// Police radio chatter for the HUD feed. Pure: no DOM, no clock (dt passed in), randomness only
// through a passed-in rng.
//
// Callsigns are generic and made up ("Unit 14", "County 6", "Trooper 31", "Tactical 2", "Air 1");
// no real officers or agencies are named. Places come from the real street names of the map.
// Lines are queued and paced like real traffic on one channel: one voice at a time, urgent
// traffic first, stale chatter dropped.

import { unitType } from './wanted.js';

export const CALLSIGNS = Object.freeze({ patrol: 'Unit', sheriff: 'County', trooper: 'Trooper', tactical: 'Tactical' });

const COMPASS = ['northbound', 'northeast', 'eastbound', 'southeast', 'southbound', 'southwest', 'westbound', 'northwest'];

/** Callsign for a wanted.js unit id: stable per id. */
export function callsign(id) {
  if (id === 'air') return 'Air 1';
  const type = unitType(id);
  const n = Number(/^police-(\d+)$/.exec(String(id))?.[1] ?? 0);
  const seq = n % 100000;
  const base = { patrol: 10, sheriff: 2, trooper: 20, tactical: 1 }[type] ?? 10;
  const span = { patrol: 38, sheriff: 14, trooper: 40, tactical: 4 }[type] ?? 38;
  return `${CALLSIGNS[type] ?? 'Unit'} ${base + ((seq * 7) % span)}`;
}

/** Direction of travel for a heading (0 = north, -z; clockwise). */
export function compass(heading) {
  const k = Math.round((((heading % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8;
  return COMPASS[k];
}

const COLOURS = [
  ['white', 0xf0f0ec], ['silver', 0xb0b4b8], ['gray', 0x6c7076], ['black', 0x1c1d20], ['red', 0x9c2220],
  ['maroon', 0x5a1a1c], ['blue', 0x24427a], ['navy', 0x1a2440], ['green', 0x2f5a36], ['tan', 0xb59c74],
  ['brown', 0x5a4030], ['yellow', 0xd8b22c], ['orange', 0xc8641e], ['gold', 0xa8894a],
];
const BODY = { car: 'sedan', police: 'sedan', suv: 'SUV', coupe: 'coupe', truck: 'box truck', pickup: 'pickup',
  van: 'van', cart: 'golf cart', heli: 'helicopter', crawler: 'tracked vehicle', bike: 'motorcycle' };

/** "a gray sedan" from a vehicle kind and an 0xRRGGBB paint colour. */
export function describeVehicle(kind, colour) {
  let best = 'dark', bd = Infinity;
  if (Number.isFinite(colour)) {
    const r = (colour >> 16) & 255, g = (colour >> 8) & 255, b = colour & 255;
    for (const [name, c] of COLOURS) {
      const d = (r - ((c >> 16) & 255)) ** 2 + (g - ((c >> 8) & 255)) ** 2 + (b - (c & 255)) ** 2;
      if (d < bd) { bd = d; best = name; }
    }
  }
  const body = BODY[kind] ?? 'vehicle';
  return `${/^[aeiou]/.test(best) ? 'an' : 'a'} ${best} ${body}`;
}

/** "speeds 70" from metres a second (rounded to 5 mph), or '' below 25 mph. */
export function speedCall(ms) {
  const mph = Math.round((Math.abs(ms) * 2.23694) / 5) * 5;
  return mph >= 25 ? `speeds ${mph}` : '';
}

/**
 * Message templates. {unit} {place} {street} {cross} {dir} {vehicle} {plate} {speed} {label} {eta} are
 * filled in; an empty field drops out with its comma. Plain-language radio (no ten-codes beyond
 * "code 3" for lights and siren), short street names ("Washington and Cherry").
 */
const LINES = Object.freeze({
  call: ['Dispatch: units, 911 caller reports {label} at {place}.', 'Dispatch: any unit, caller advising {label}, {place}.'],
  radioed: ['{unit}: {label} right in front of me, {place}. I am out with it.', '{unit}: just witnessed {label} at {place}. Show me in pursuit.'],
  alarm: ['Dispatch: alarm company reports {label} at {place}. Units to respond.'],
  discovery: ['Dispatch: report of {label}, {place}. No suspect description.'],
  respond: ['{unit}: responding, code 3.', '{unit}: show me en route.', '{unit}: copy, coming from the south side.'],
  pursuit: ['{unit}: in pursuit {dir} on {street}, {vehicle}, {speed}.', '{unit}: vehicle failing to yield, {dir} on {street}, {speed}.',
    '{unit}: I am behind {vehicle}, {dir} on {street}. Not stopping.'],
  update: ['{unit}: still {dir} on {street}, {speed}.', '{unit}: coming up on {cross}, {speed}.', '{unit}: {dir} on {street} now, {speed}.',
    '{unit}: just ran the stop at {cross}.'],
  // First sight of a suspect sitting in a car that is not moving (not yet a pursuit).
  stopped: ['{unit}: eyes on {vehicle}, stopped on {street}. Approaching.', '{unit}: I have {vehicle} sitting on {street}. Moving in.'],
  footPursuit: ['{unit}: driver bailed! Foot pursuit {dir} from {street}.', '{unit}: suspect is out and running, {dir} on {street}.'],
  onFoot: ['{unit}: suspect on foot, {dir} on {street}.', '{unit}: I have one on foot, {street}, {dir}.'],
  lost: ['{unit}: lost visual near {street}.', '{unit}: I lost them, last seen {dir} on {street}.'],
  lostAlley: ['{unit}: suspect cut into the alley off {street}. Lost visual.', '{unit}: went down the alley behind {street}, I do not have a visual.'],
  lostLot: ['{unit}: pulled into the lot at {place}, lost the vehicle in the parked cars.', '{unit}: lost the vehicle in the parking lot off {street}.'],
  search: ['Dispatch: all units, search the area around {place}.', 'Dispatch: units, check the alleys off {street}.'],
  regained: ['{unit}: I have the suspect again, {street}, {dir}.', '{unit}: back on the suspect, {street}.'],
  pit: ['{unit}: attempting a PIT.', '{unit}: lining up a PIT on the suspect.'],
  pitDone: ['{unit}: PIT successful, vehicle spun out.'],
  ram: ['{unit}: ramming the vehicle.', '{unit}: making contact.'],
  block: ['{unit}: blocking the intersection at {street}.', '{unit}: cutting them off at {street}.'],
  box: ['{unit}: boxing them in, boxing them in.'],
  roadblock: ['{unit}: roadblock up on {place}.', 'Dispatch: units setting a roadblock, {place}.'],
  spikes: ['{unit}: spikes out on {place}.', '{unit}: deploying stop sticks, {place}.'],
  spiked: ['{unit}: suspect hit the spikes, tires are going.', '{unit}: stop sticks good, losing tires now.'],
  heli: ['Air 1: overhead, spotlight on the suspect.', 'Air 1: on scene, I have the vehicle.'],
  heliLost: ['Air 1: lost the vehicle under cover.', 'Air 1: no visual, holding over {street}.'],
  shots: ['{unit}: shots fired! Shots fired!', '{unit}: taking fire, {street}!'],
  weaponsFree: ['Dispatch: suspect is armed and dangerous. Use of force authorized.'],
  officerHurt: ['{unit}: officer hit, we are pulling back at {place}. Send me another car!', '{unit}: officer hurt, falling back. I need help at {place}!'],
  officerDown: ['{unit}: officer down! Officer down, {place}!', 'Dispatch: officer down, all available units to {place}.'],
  escalate4: ['Dispatch: requesting highway patrol assistance.', 'Dispatch: highway patrol is joining the pursuit.'],
  escalate5: ['Dispatch: tactical team is rolling.', 'Dispatch: tactical units en route, all units hold a perimeter.'],
  busted: ['{unit}: suspect in custody.', '{unit}: one in custody, scene is secure.'],
  wasted: ['{unit}: suspect is down. Send EMS to {place}.', '{unit}: shots fired, suspect down. EMS to {place}.'],
  cleared: ['Dispatch: all units, suspect not located. Resume patrol.', 'Dispatch: units clear the perimeter, back in service.'],
  reckless: ['{unit}: vehicle just blew past me, {dir} on {street}, {vehicle}, {speed}.'],
  ramCop: ['{unit}: suspect rammed my unit, {street}!', '{unit}: suspect struck a patrol car, {street}.'],
  callCar: ['Dispatch: units, 911 caller reports {label} at {place}. Suspect vehicle is {vehicle}, {plate}.',
    'Dispatch: any unit, {label}, {place}. Suspect left in {vehicle}, {plate}.'],
  radioedCar: ['{unit}: {label} at {place}, suspect in {vehicle}, {plate}. In pursuit.'],
  describe: ['Dispatch: update on the {label}, caller describes the vehicle as {vehicle}, {plate}.'],
  bolo: ['{unit}: I have eyes on the {vehicle} from the {label}, {dir} on {street}. Lighting them up.',
    '{unit}: that is the vehicle from the {label}, {street}. Attempting a stop.'],
  // Calls for service: 911 with no suspect.
  callUrgent: ['Dispatch: any unit, 911 call, {label} at {place}. Code 3.', 'Dispatch: units, caller reports {label}, {place}. Respond code 3.'],
  callRoutine: ['Dispatch: any unit for {label} at {place}.', 'Dispatch: need a unit for {label}, {place}.'],
  callTake: ['{unit}: I will take it, show me en route.', '{unit}: copy, en route, {eta} out.'],
  callOnScene: ['{unit}: on scene.', '{unit}: I am out at {place}.'],
  callClear: ['{unit}: area checked, nothing found. Back in service.', '{unit}: unable to locate, clearing {place}.', '{unit}: all quiet here. Clear.'],
  tow: ['{unit}: requesting a wrecker for the suspect vehicle.', 'Dispatch: wrecker is en route for the abandoned vehicle.'],
});

/** Dispatch acknowledging a unit (said right after, most of the time). Same fields as the line. */
const FOLLOW = Object.freeze({
  bolo: ['Dispatch: copy {unit}, units start that way.'],
  pursuit: ['Dispatch: copy {unit}. All units, pursuit {dir} on {street}.', 'Dispatch: copy. {unit} is primary, units keep the channel clear.'],
  lost: ['Dispatch: copy. Units set a perimeter around {place}.', 'Dispatch: copy {unit}. Air 1, can you check {street}?'],
  lostAlley: ['Dispatch: copy. Units check the alleys off {street}.'],
  lostLot: ['Dispatch: copy. Somebody sit on the exits of that lot.'],
  footPursuit: ['Dispatch: copy, foot pursuit. Units set up a perimeter.'],
  spiked: ['Dispatch: copy, spikes good.'],
  shots: ['Dispatch: shots fired, all units use caution.'],
  busted: ['Dispatch: copy, one in custody.'],
  callOnScene: ['Dispatch: copy, {unit} on scene.'],
  callClear: ['Dispatch: copy {unit}.'],
  roadblock: ['Dispatch: copy, roadblock at {place}.'],
});

/** Lower is more urgent. */
const PRIORITY = Object.freeze({ officerDown: 0, officerHurt: 0, shots: 0, wasted: 0, busted: 0, weaponsFree: 1, call: 1, radioed: 1, alarm: 1,
  callUrgent: 1, callCar: 1, radioedCar: 1, bolo: 1, describe: 2, pursuit: 2, stopped: 2, footPursuit: 2, pitDone: 2, spiked: 2, escalate4: 2, escalate5: 2, roadblock: 2, heli: 2, discovery: 2,
  ramCop: 2, callRoutine: 2, callTake: 2, lost: 3, lostAlley: 3, lostLot: 3, regained: 3, pit: 3, ram: 3, block: 3, box: 3, spikes: 3,
  heliLost: 3, reckless: 3, cleared: 3, update: 3, callOnScene: 3, callClear: 3, tow: 3, search: 4, respond: 4, onFoot: 4 });

const fill = (pick, ctx) => pick.replace(/\{(\w+)\}/g, (_, k) => {
  const v = k === 'unit' ? (ctx.unit ? callsign(ctx.unit) : 'Unit 12') : ctx[k];
  return v == null || v === '' ? (k === 'street' || k === 'place' ? 'the area' : k === 'cross' ? 'the next intersection' : '') : String(v);
}).replace(/,\s*(?=[.!?,])/g, '').replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').replace(/\s+([.!?])/g, '$1');

export const SCANNER = Object.freeze({ gap: 1.9, perChar: 0.04, stale: 12, queue: 6, repeat: 7, ack: 0.7 });

export class Scanner {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.time = 0;
    this.busyUntil = 0;
    this.queue = [];
    this.last = new Map(); // kind -> time last said
    this.lines = []; // spoken lines, newest last: {text, t, kind}
  }

  /**
   * Queue a line. Returns the text, or null when it was dropped (repeated too soon, queue full).
   * @param {string} kind a LINES key
   * @param {{unit?: string, place?: string, street?: string, dir?: string, vehicle?: string, label?: string}} [ctx]
   */
  say(kind, ctx = {}) {
    const list = LINES[kind];
    if (!list) return null;
    const urgent = (PRIORITY[kind] ?? 4) <= 1;
    if (!urgent && this.time - (this.last.get(kind) ?? -Infinity) < SCANNER.repeat) return null;
    const pick = list[Math.floor(this.rng() * list.length) % list.length];
    const text = fill(pick, ctx);
    this.last.set(kind, this.time);
    const item = { kind, text, at: this.time, priority: PRIORITY[kind] ?? 4 };
    this.queue.push(item);
    // Dispatch acknowledges most unit traffic straight after it.
    const ack = FOLLOW[kind];
    if (ack && this.rng() < SCANNER.ack) item.ack = fill(ack[Math.floor(this.rng() * ack.length) % ack.length], ctx);
    this.queue.sort((a, b) => a.priority - b.priority || a.at - b.at);
    if (this.queue.length > SCANNER.queue) this.queue.length = SCANNER.queue;
    return text;
  }

  /** Advance; returns the line that starts now, or null. */
  step(dt) {
    if (dt > 0) this.time += dt;
    if (this.time < this.busyUntil || !this.queue.length) return null;
    while (this.queue.length && this.time - this.queue[0].at > SCANNER.stale && this.queue[0].priority > 1) this.queue.shift();
    const next = this.queue.shift();
    if (!next) return null;
    this.busyUntil = this.time + SCANNER.gap + next.text.length * SCANNER.perChar;
    // Dispatch answers next, before anything else on the channel.
    if (next.ack) this.queue.unshift({ kind: 'ack', text: next.ack, at: this.time, priority: -1 });
    const line = { text: next.text, t: this.time, kind: next.kind };
    this.lines.push(line);
    if (this.lines.length > 6) this.lines.shift();
    return line;
  }

  clear() {
    this.queue.length = 0;
  }
}
