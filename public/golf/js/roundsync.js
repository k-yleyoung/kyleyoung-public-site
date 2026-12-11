// Keeping every player's copy of the round in step: snapshots, rejoining, and checks on what
// other players send. Pure functions so they can be tested without a browser.
import { advanceHole, MAX_STROKES } from './rules.js';

const done = (c) => c.holed || c.pickedUp;

/** The part of a round worth sharing: which hole, the scorecards and where everyone lies. */
export function compactRound(round) {
  return { i: round.holeIndex, cards: round.cards, cur: round.current };
}

/**
 * Move the round to its next hole. Players who had not finished the hole get a blank for it
 * (they left or joined part-way) rather than a made-up score.
 */
export function advanceRound(round) {
  const index = round.holeIndex;
  const unfinished = round.players.filter((p) => !done(round.current[p.id])).map((p) => p.id);
  advanceHole(round);
  for (const id of unfinished) round.cards[id][index] = null;
  return round;
}

function freshState(round) {
  const tee = round.list[round.holeIndex].tee;
  return { strokes: 0, lie: [tee[0], tee[1]], holed: false, pickedUp: false };
}

function validCard(v, n) {
  return Array.isArray(v) && v.length === n && v.every((x) => x === null || (Number.isInteger(x) && x >= 1 && x <= MAX_STROKES));
}

function validState(c) {
  return !!c && typeof c === 'object' && Number.isInteger(c.strokes) && c.strokes >= 0 && c.strokes <= MAX_STROKES + 2
    && Array.isArray(c.lie) && c.lie.length === 2 && c.lie.every(Number.isFinite)
    && typeof c.holed === 'boolean' && typeof c.pickedUp === 'boolean';
}

export function cleanGolferRow(row, index, holes) {
  if (row?.i !== index || !validCard(row.card, holes) || !validState(row.current)) return null;
  const { strokes, lie, holed, pickedUp } = row.current;
  return { card: row.card.slice(), current: { strokes, lie: lie.slice(), holed, pickedUp } };
}

/**
 * Bring a local round in line with a snapshot from the room. Anything malformed in the snapshot
 * is skipped, because any player can write it.
 * @param {object} round local round (changed in place)
 * @param {*} saved value from compactRound, as received
 * @param {{keep?: string|null}} [opts] keep: a player id whose local progress wins (use on
 *   reconnect, when this client may be ahead of what the server last heard from it)
 * @returns {boolean} false when the snapshot was unusable or older than the local round
 */
export function restoreRound(round, saved, { keep = null } = {}) {
  if (!saved || typeof saved !== 'object' || !Number.isInteger(saved.i) || saved.i < 0 || saved.i >= round.list.length) return false;
  if (saved.i < round.holeIndex) return false;
  const moved = saved.i > round.holeIndex;
  const previous = round.holeIndex;
  const n = round.list.length;
  const cards = saved.cards && typeof saved.cards === 'object' ? saved.cards : {};
  const states = saved.cur && typeof saved.cur === 'object' ? saved.cur : {};
  round.holeIndex = saved.i;
  round.finished = false;
  for (const { id } of round.players) {
    if (id === keep) {
      if (moved) {
        const c = round.current[id];
        if (round.cards[id][previous] == null && done(c)) round.cards[id][previous] = c.pickedUp ? MAX_STROKES : c.strokes;
        round.current[id] = freshState(round);
      }
      continue;
    }
    if (validCard(cards[id], n)) round.cards[id] = cards[id].slice();
    else if (moved || !validCard(round.cards[id], n)) round.cards[id] = new Array(n).fill(null);
    const s = states[id];
    if (validState(s)) round.current[id] = { strokes: s.strokes, lie: [s.lie[0], s.lie[1]], holed: s.holed, pickedUp: s.pickedUp };
    else if (moved || !validState(round.current[id])) round.current[id] = freshState(round);
  }
  return true;
}

/** Each golfer publishes their own row. Simultaneous shots must survive either order of room snapshots. */
export function roundFromRoom(round, snapshot) {
  const state = snapshot?.state;
  const shared = state?.round;
  const holeCount = round.list.length;
  const validHole = (index) => Number.isInteger(index) && index >= 0 && index < holeCount;
  const announced = snapshot?.hole?.index;
  const index = Math.max(validHole(shared?.i) ? shared.i : -1, validHole(announced) ? announced : -1);
  if (index < 0) return null;
  const cards = { ...shared?.cards };
  const cur = index === shared?.i ? { ...shared.cur } : {};
  for (const { id } of round.players) {
    const seat = state?.['golfer:' + id];
    if (seat?.i !== index || !validCard(seat.card, holeCount) || !validState(seat.current)) continue;
    if (validState(cur[id]) && cur[id].strokes > seat.current.strokes) continue;
    cards[id] = seat.card;
    cur[id] = seat.current;
  }
  return { i: index, cards, cur };
}

const triple = (v, limit) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && Math.hypot(v[0], v[1], v[2]) <= limit;

/**
 * Check a shot another player says they hit. Returns a clean copy, or null if it is not a
 * believable golf shot (ball speed over 120 m/s, spin over 3000 rad/s, or broken numbers).
 */
export function cleanLaunch(l) {
  if (!l || typeof l !== 'object' || !triple(l.pos, 1e5) || !triple(l.vel, 120) || !triple(l.spin, 3000)) return null;
  return { pos: [...l.pos], vel: [...l.vel], spin: [...l.spin] };
}
