// Stroke play for 1-4 players: the hole list, scoring, order of play, penalties and drops.
// Pure module: no DOM, no three.js. A round is a plain JSON-serialisable object (it is sent
// over the network); the functions below update it in place.
import { SURFACE } from './config.js';

/** Strokes at which a player picks up; the hole is scored as MAX_STROKES. */
export const MAX_STROKES = 10;

export function roundLength(value) {
  return value === 3 || value === 18 ? value : 9;
}

/**
 * The holes to play, in order.
 * @param {object} course parsed course.json
 * @param {3|9|18} holes Round length. The Country Club plays two tees on its original nine.
 * @param {string} [teeId] Optional tee set on a single-loop course.
 * @returns {{index:number, n:number, loop:number, par:number, yards:number, hcp:number, tee:number[], pin:number[], path:number[][]}[]}
 */
export function holeList(course, holes = 9, teeId = course.defaultTee) {
  const loops = holes >= 18 && !course.singleLoop ? [1, 2] : [1];
  const count = course.holes.length;
  const routing = course.singleLoop || holes === 3 ? course.holes.slice(0, holes) : course.holes;
  const list = [];
  for (const loop of loops) {
    for (const h of routing) {
      const selected = course.singleLoop && teeId ? h.tees.find((t) => t.set === teeId) : null;
      const tee = selected ?? h.tees.find((t) => t.loop === loop) ?? h.tees[loop - 1] ?? h.tees[0];
      const pin = h.pins[loop - 1] ?? h.pins[0];
      const path = (tee.path ?? h.path).slice(0, -1).map(([x, z]) => [x, z]);
      path.push([pin[0], pin[1]]);
      list.push({
        index: list.length,
        n: h.n + (loop - 1) * count,
        loop,
        par: tee.par,
        yards: tee.yards,
        hcp: tee.hcp,
        tee: [tee.pos[0], tee.pos[1]],
        pin: [pin[0], pin[1]],
        path,
      });
    }
  }
  return list;
}

function startHole(round) {
  const tee = round.list[round.holeIndex].tee;
  round.current = {};
  for (const p of round.players) {
    round.current[p.id] = { strokes: 0, lie: [tee[0], tee[1]], holed: false, pickedUp: false };
  }
}

/**
 * Start a round.
 * @param {{players: {id:string, name:string}[], holes: 3|9|18, course: object, teeId?: string}} opts
 * @returns {{list: object[], holeIndex: number, players: {id:string,name:string}[],
 *   cards: Object<string, (number|null)[]>, current: Object<string, {strokes:number, lie:number[], holed:boolean, pickedUp:boolean}>,
 *   finished: boolean}}
 */
export function newRound({ players, holes = 9, course, teeId }) {
  const list = holeList(course, holes, teeId);
  const round = {
    list,
    holeIndex: 0,
    players: players.map((p) => ({ id: p.id, name: p.name })),
    cards: {},
    current: {},
    finished: false,
  };
  for (const p of round.players) round.cards[p.id] = list.map(() => null);
  startHole(round);
  return round;
}

const xz = (p) => (p.length >= 3 ? [p[0], p[2]] : [p[0], p[1]]);

/**
 * Record a stroke for a player and move their ball. Updates `round` in place.
 *  'ok' +1, lie = rest; 'holed' +1; 'water' +1 and a penalty, dropped by dropFor;
 *  'ob' +1 and a penalty, replayed from `from`. Reaching MAX_STROKES without holing picks up.
 * @param {object} round
 * @param {string} playerId
 * @param {{result:'ok'|'holed'|'water'|'ob', rest:number[], waterEntry?:number[]|null, from:number[]}} shot
 *   rest may be [x, z] or [x, y, z]
 * @param {import('./world.js').World} [world] needed for water drops
 * @returns {{strokes:number, penalty:number, holed:boolean, pickedUp:boolean, lie:number[]}}
 */
export function recordStroke(round, playerId, { result, rest, waterEntry, from }, world) {
  const cur = round.current[playerId];
  if (!cur) throw new Error(`Unknown player ${playerId}`);
  const hole = round.list[round.holeIndex];
  let penalty = 0;
  cur.strokes += 1;
  if (result === 'holed') {
    cur.holed = true;
    cur.lie = [hole.pin[0], hole.pin[1]];
  } else if (result === 'water') {
    penalty = 1;
    const entry = waterEntry ?? (rest ? xz(rest) : from);
    cur.lie = world ? dropFor(world, { waterEntry: entry, pin: hole.pin, from: from && xz(from) }) : [entry[0], entry[1]];
  } else if (result === 'ob') {
    penalty = 1;
    cur.lie = xz(from);
  } else {
    cur.lie = xz(rest);
  }
  cur.strokes += penalty;
  if (cur.strokes >= MAX_STROKES && !cur.holed) {
    cur.strokes = MAX_STROKES;
    cur.pickedUp = true;
  }
  cur.strokes = Math.min(cur.strokes, MAX_STROKES);
  return { strokes: cur.strokes, penalty, holed: cur.holed, pickedUp: cur.pickedUp, lie: [...cur.lie] };
}

const NO_DROP = new Set([SURFACE.WATER, SURFACE.BUILDING, SURFACE.GREEN, SURFACE.SAND, SURFACE.OB]);

function dropOk(world, x, z) {
  if (NO_DROP.has(world.surfaceAt(x, z))) return false;
  if (world.inBounds && !world.inBounds(x, z)) return false;
  if (!world.inProperty(x, z)) return false;
  // Keep a little dry ground around the ball.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (world.surfaceAt(x + dx, z + dz) === SURFACE.WATER) return false;
  }
  return true;
}

/**
 * Where to drop after a ball goes in the water: the nearest suitable spot to where it last
 * crossed into the hazard, no nearer the pin, on dry ground inside the property that is not
 * WATER, BUILDING, GREEN or SAND. Searches outwards in rings of 0.5 m up to 80 m.
 * @param {import('./world.js').World} world
 * @param {{waterEntry: number[], pin: number[], from?: number[]}} where [x, z] each, with `from` as the replay lie if there is no drop
 * @returns {number[]} [x, z]
 */
export function dropFor(world, { waterEntry, pin, from }) {
  const [ex, ez] = waterEntry;
  const limit = Math.hypot(ex - pin[0], ez - pin[1]) - 1e-6;
  if (dropOk(world, ex, ez)) return [ex, ez];
  for (let r = 0.5; r <= 80; r += 0.5) {
    const steps = Math.max(16, Math.ceil((2 * Math.PI * r) / 0.5));
    let best = null;
    let bestPin = Infinity;
    for (let k = 0; k < steps; k++) {
      const a = (2 * Math.PI * k) / steps;
      const x = ex + r * Math.cos(a);
      const z = ez + r * Math.sin(a);
      const toPin = Math.hypot(x - pin[0], z - pin[1]);
      if (toPin < limit || !dropOk(world, x, z)) continue;
      // Of the spots this close to the entry point, prefer the one that gives up least distance.
      if (toPin < bestPin) { bestPin = toPin; best = [x, z]; }
    }
    if (best) return [Math.round(best[0] * 100) / 100, Math.round(best[1] * 100) / 100];
  }
  return from ? [...from] : [ex, ez];
}

const done = (c) => c.holed || c.pickedUp;

/**
 * Who plays next: the unfinished player whose ball is farthest from the pin; ties go to list order.
 * @param {object} round
 * @returns {string|null} player id, or null when everyone has finished the hole (or the round)
 */
export function nextToPlay(round) {
  if (round.finished) return null;
  const pin = round.list[round.holeIndex].pin;
  let best = null;
  let bestD = -1;
  for (const p of round.players) {
    const c = round.current[p.id];
    if (done(c)) continue;
    const d = Math.hypot(c.lie[0] - pin[0], c.lie[1] - pin[1]);
    if (d > bestD + 1e-9) { bestD = d; best = p.id; }
  }
  return best;
}

/**
 * True when every player has holed out or picked up.
 * @param {object} round
 */
export function holeComplete(round) {
  return round.players.every((p) => done(round.current[p.id]));
}

/**
 * Write each player's score for the current hole to their card and move to the next tee,
 * or mark the round finished after the last hole. Updates `round` in place.
 * @param {object} round
 * @returns {object} the same round
 */
export function advanceHole(round) {
  if (round.finished) return round;
  for (const p of round.players) {
    const c = round.current[p.id];
    round.cards[p.id][round.holeIndex] = c.pickedUp ? MAX_STROKES : c.strokes;
  }
  if (round.holeIndex + 1 >= round.list.length) {
    round.finished = true;
    return round;
  }
  round.holeIndex += 1;
  startHole(round);
  return round;
}

const NAMES = { [-3]: 'Albatross', [-2]: 'Eagle', [-1]: 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };

/**
 * Name of a hole score.
 * @param {number} strokes
 * @param {number} par
 * @returns {string} 'Hole in one', 'Albatross', 'Eagle', 'Birdie', 'Par', 'Bogey', 'Double bogey', 'Triple bogey', then '+N'
 */
export function scoreName(strokes, par) {
  if (strokes === 1) return 'Hole in one';
  const diff = strokes - par;
  if (diff <= -3) return 'Albatross';
  return NAMES[diff] ?? `+${diff}`;
}

/**
 * A player's totals over the holes written to their card.
 * @param {object} round
 * @param {string} playerId
 * @returns {{strokes:number, toPar:number, thru:number}}
 */
export function totals(round, playerId) {
  let strokes = 0;
  let toPar = 0;
  let thru = 0;
  round.cards[playerId].forEach((s, i) => {
    if (s == null) return;
    strokes += s;
    toPar += s - round.list[i].par;
    thru += 1;
  });
  return { strokes, toPar, thru };
}
