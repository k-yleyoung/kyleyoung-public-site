// What the town remembers you did, and the three things on today's list. Counts that no other record
// keeps (golf holes, flights, chases shaken, three-star fares, hundreds of metres sprinted) live in the wallet's town save as `tally`;
// the daily list compares them, and the counts other modules already save, with where they stood when the
// day began. Pure rules: town-progress.js runs them inside the wallet's lock, city-goals-view.js shows them.
import { streetJobCount } from './street-jobs.js';

const TALLIES = ['clean', 'laps', 'escapes', 'heists', 'games', 'holes', 'pars', 'flights', 'sprints'];
const LIMIT = 99_999;
const whole = (n, max = LIMIT) => (Number.isSafeInteger(n) && n >= 0 ? Math.min(n, max) : 0);

export function readTally(data) {
  return Object.fromEntries(TALLIES.map((id) => [id, whole(data?.[id])]));
}

/** Add to a count, in place. */
export function bump(tally, id, by = 1) {
  if (TALLIES.includes(id) && by > 0) tally[id] = Math.min(LIMIT, (tally[id] ?? 0) + by);
}

// ---------- the golf purse ----------

/** The club pays for each hole you finish yourself: dollars by strokes against par. */
export const PURSE = Object.freeze({ ace: 200, eagle: 100, birdie: 50, par: 25, bogey: 12, finished: 6 });

export function holePay(strokes, par) {
  if (!Number.isInteger(strokes) || !Number.isInteger(par) || strokes < 1 || strokes > 20 || par < 3 || par > 6) return 0;
  if (strokes === 1) return PURSE.ace;
  const over = strokes - par;
  return over <= -2 ? PURSE.eagle : over === -1 ? PURSE.birdie : over === 0 ? PURSE.par : over === 1 ? PURSE.bogey : PURSE.finished;
}

/** `holes` is [[strokes, par], ...] for the holes played to the cup; `share` is what a friend on the committee is worth. */
export function golfPurse(tally, holes, room, share = 1) {
  if (!Array.isArray(holes) || !holes.length || holes.length > 18) return { status: 'unavailable', delta: 0 };
  let pay = 0, finished = 0, pars = 0;
  for (const hole of holes) {
    const one = Array.isArray(hole) ? holePay(hole[0], hole[1]) : 0;
    if (!one) continue;
    pay += one;
    finished++;
    if (hole[0] <= hole[1]) pars++;
  }
  if (!finished) return { status: 'unavailable', delta: 0 };
  bump(tally, 'holes', finished);
  bump(tally, 'pars', pars);
  return { status: 'purse-paid', delta: Math.max(0, Math.min(room, Math.round(pay * share))), holes: finished, pars };
}

// ---------- today's list ----------

/**
 * One thing to drive, one in town and one out of town each day. `count(c)` picks a running total from
 * dayCounts(); `where` is a place the HUD can mark (see CityGoals.where).
 */
export const DAILY = Object.freeze({
  drive: Object.freeze([
    { id: 'fares', title: 'Drive two street fares', need: 2, reward: 50, count: (c) => c.fares, where: { fare: true },
      hint: 'Any two shuttles or deliveries.' },
    { id: 'escape', title: 'Shake a police chase', need: 1, reward: 60, count: (c) => c.escapes,
      hint: 'Be seen by police, then get away: break their line of sight and leave the red search circle.' },
    { id: 'clean', title: 'Earn three stars on a fare', need: 1, reward: 45, count: (c) => c.clean, where: { fare: true },
      hint: 'Arrive on time with the rider or the cargo in good shape.' },
    { id: 'lap', title: 'Finish a time trial', need: 1, reward: 50, count: (c) => c.laps, where: { place: 'circuit' },
      hint: 'Any of the three street circuits, inside bronze time.' },
  ]),
  town: Object.freeze([
    { id: 'job', title: 'Finish a town job', need: 1, reward: 50, count: (c) => c.jobs, where: { job: true },
      hint: 'Menu → Goals → Jobs lists the nearest one first.' },
    { id: 'game', title: 'Play a game at The Fast Lane', need: 1, reward: 40, count: (c) => c.games, where: { place: 'lanes' },
      hint: 'Bowling, three-ball pool or an arcade cabinet.' },
    { id: 'heist', title: 'Crack the Moonlight Bank vault', need: 1, reward: 45, count: (c) => c.heists, where: { place: 'moonlight' },
      hint: 'The arcade heist on Washington Street: match the tiles, then catch five gold tokens.' },
  ]),
  out: Object.freeze([
    { id: 'golf', title: 'Make par on a golf hole', need: 1, reward: 50, count: (c) => c.pars, where: { place: 'firstTee' },
      hint: 'Three holes at the Country Club is enough to find one.' },
    { id: 'flight', title: 'Go up in an airplane', need: 1, reward: 50, count: (c) => c.flights, where: { place: 'airport' },
      hint: 'Menu → Town guide → Airport, or walk up to a parked plane.' },
  ]),
});
const GROUPS = Object.keys(DAILY);
export const DAY_BONUS = 75;
export const STREAK_BONUS = 15; // more for each day in a row...
export const STREAK_CAP = 6; // ...up to this many

/** The local calendar day as a whole number. */
export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/** The three picks for a day: the same for everybody in town, and none of them two days running. */
export function dayPicks(day) {
  return GROUPS.map((group, i) => DAILY[group][(day + i) % DAILY[group].length]);
}

/** Running totals the list is measured against, from the town save. */
export function dayCounts(t) {
  const { clean, laps, escapes, heists, games, pars, flights } = t.tally;
  return { clean, laps, escapes, heists, games, pars, flights, fares: streetJobCount(t.streetJobs),
    jobs: Object.values(t.jobs).reduce((sum, n) => sum + (n || 0), 0) };
}

export function emptyToday() {
  return { day: 0, base: {}, paid: [], streak: 0 };
}

export function readToday(data) {
  const today = emptyToday();
  today.day = whole(data?.day);
  if (!today.day) return today;
  const picks = dayPicks(today.day).map((pick) => pick.id);
  for (const id of picks) if (Number.isSafeInteger(data.base?.[id])) today.base[id] = whole(data.base[id]);
  today.paid = Array.isArray(data.paid) ? picks.filter((id) => data.paid.includes(id)) : [];
  today.streak = whole(data.streak, 9999);
  return today;
}

export function dayProgress(today, counts) {
  if (!today.day) return [];
  return dayPicks(today.day).map((pick) => ({
    pick,
    paid: today.paid.includes(pick.id),
    have: Math.max(0, Math.min(pick.need, pick.count(counts) - (today.base[pick.id] ?? pick.count(counts)))),
  }));
}

/** Wallet actions: 'day-open' {day} starts a list, 'day-claim' {id} pays a finished line and the bonus for the third. */
export function todayAction(t, action, room) {
  const { today } = t;
  if (action.type === 'day-open') {
    const { day } = action;
    if (!Number.isSafeInteger(day) || day < 1 || day > 100_000) return { status: 'unavailable', delta: 0 };
    if (day === today.day) return { status: 'unchanged', delta: 0 };
    const kept = day === today.day + 1 && today.paid.length === GROUPS.length;
    const counts = dayCounts(t);
    t.today = { day, base: Object.fromEntries(dayPicks(day).map((pick) => [pick.id, pick.count(counts)])), paid: [],
      streak: kept ? today.streak : 0 };
    return { status: 'day-opened', delta: 0 };
  }
  const line = dayProgress(today, dayCounts(t)).find((l) => l.pick.id === action.id);
  if (!line || line.have < line.pick.need) return { status: 'unavailable', delta: 0 };
  if (line.paid) return { status: 'already-paid', delta: 0 };
  today.paid.push(line.pick.id);
  const all = today.paid.length === GROUPS.length;
  const bonus = all ? DAY_BONUS + STREAK_BONUS * Math.min(STREAK_CAP, today.streak) : 0;
  if (all) today.streak++;
  return { status: 'day-paid', delta: Math.max(0, Math.min(room, line.pick.reward + bonus)), all, bonus, streak: today.streak };
}
