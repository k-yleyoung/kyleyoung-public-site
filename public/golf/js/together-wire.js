// What two players' games tell each other about things done together: a horn, a crash, an emote, who rides in whose car,
// a street race, a crew's shared mark. Everything travels as one kind of live event, {k: 'tg', a: <action>, …}.
// A relay that does not know it passes it to everyone, and a game that does not know it ignores it. A newer relay
// (server.mjs relayTogether) delivers one with `to` only to that player, and a mark only to the crew. Text never travels here.
import { VEHICLES } from './vehicle.js';

export const TOGETHER = 1; // version, sent with 'hi'
export const EMOTES = ['wave', 'cheer', 'clap', 'dance', 'point', 'thumbs'];
export const RACE_MAX = 8;
export const PAY_MAX = 200; // dollars one shared job can bring a rider
const SEAT = /^p\d{1,2}$/;
const VEHICLE = /^(?:(?:park|cart|heli|traffic):\d{1,9}|garage:p[1-9]\d?:[0-3]|exotic:[a-z0-9]{1,16})$/;
const RACE = /^p\d{1,2}-[a-z0-9]{1,8}$/;
const COURSE = /^[a-z0-9-]{1,40}$/;
const RIVALS = 7; // race-rivals.js RIVALS.max
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** Whether a car can carry somebody besides its driver: every seat but the first. */
export const seatsFor = (v) => (v && !String(v.id).startsWith('golf:') ? VEHICLES[v.kind]?.seats ?? 0 : 0);

/** A checked copy of what arrived, or null. Only these fields are ever read. */
export function cleanTogether(msg) {
  if (!msg || typeof msg !== 'object' || msg.k !== 'tg') return null;
  const to = msg.to === undefined ? null : SEAT.test(msg.to) ? msg.to : undefined;
  if (to === undefined) return null;
  switch (msg.a) {
    case 'hi': return int(msg.v, 1, 99) && int(msg.ride, 0, 1) ? { a: 'hi', to, v: msg.v, ride: msg.ride } : null;
    case 'horn': return { a: 'horn', to };
    case 'em': return int(msg.e, 0, EMOTES.length - 1) ? { a: 'em', to, e: msg.e } : null;
    case 'ride':
      if (msg.v === null) return { a: 'ride', to, v: null, s: 0 };
      return typeof msg.v === 'string' && VEHICLE.test(msg.v) && int(msg.s, 1, 7) ? { a: 'ride', to, v: msg.v, s: msg.s } : null;
    case 'off': return to ? { a: 'off', to } : null;
    case 'met': return to ? { a: 'met', to } : null;
    case 'bump': return to && typeof msg.v === 'string' && VEHICLE.test(msg.v) && int(msg.s, 30, 900) && int(msg.n, -3142, 3142) ? { a: 'bump', to, v: msg.v, s: msg.s, n: msg.n } : null;
    case 'pay': return to && int(msg.s, 1, PAY_MAX) ? { a: 'pay', to, s: msg.s } : null;
    case 'mark':
      if (msg.p === null) return { a: 'mark', to, p: null };
      return Array.isArray(msg.p) && msg.p.length === 2 && msg.p.every((n) => Number.isFinite(n) && Math.abs(n) < 20000) ? { a: 'mark', to, p: [msg.p[0], msg.p[1]] } : null;
    case 'race': return cleanRace(msg, to);
    default: return null;
  }
}

/** One rival's car (race-field.js rows): slot and kind, colour, dm east, dm south, rad/100, dm/s, next gate, ms or -1. */
const rivalRow = (p) => Array.isArray(p) && p.length === 8 && int(p[0], 0, 15_999) && int(p[1], 0, 0xffffff) && int(p[2], -200_000, 200_000)
  && int(p[3], -200_000, 200_000) && int(p[4], -315, 315) && int(p[5], -200, 900) && int(p[6], 0, 99) && int(p[7], -1, 3_600_000);

function cleanRace(msg, to) {
  if (typeof msg.id !== 'string' || !RACE.test(msg.id)) return null;
  const base = { a: 'race', to, r: msg.r, id: msg.id };
  if (msg.r === 'in' || msg.r === 'out' || msg.r === 'end') return base;
  if (msg.r === 'offer') return typeof msg.c === 'string' && COURSE.test(msg.c) ? { ...base, c: msg.c, again: msg.again === 1, b: msg.b === 1 } : null;
  if (msg.r === 'go') {
    const g = msg.g;
    return typeof msg.c === 'string' && COURSE.test(msg.c) && Array.isArray(g) && g.length >= 2 && g.length <= RACE_MAX && g.every((id) => SEAT.test(id))
      && new Set(g).size === g.length ? { ...base, c: msg.c, g: g.slice(), f: int(msg.f, 1, RIVALS) ? msg.f : 0, b: msg.b === 1 } : null;
  }
  if (msg.r === 'ai') return Array.isArray(msg.p) && msg.p.length <= RIVALS && msg.p.every(rivalRow) ? { ...base, p: msg.p.map((row) => row.slice()) } : null;
  if (msg.r === 'at') return int(msg.n, 0, 99) && int(msg.ms, 0, 3600000) ? { ...base, n: msg.n, ms: msg.ms } : null; // `t` is the frame's own type
  if (msg.r === 'fin') return int(msg.ms, 1000, 3600000) ? { ...base, ms: msg.ms } : null;
  return null;
}
