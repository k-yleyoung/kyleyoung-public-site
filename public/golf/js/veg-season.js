// Vegetation calendar. Pure: no three.js, no clock unless a date is passed in.
// The phase runs 0..4: 0 early April (redbuds), 1 midsummer, 2 early October,
// 3 midwinter. Named seasons are fixed points on that loop.
export const SEASON_PHASE = Object.freeze({ spring: 0.3, summer: 1.25, autumn: 2.42, fall: 2.42, winter: 3.35 });

const smooth = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Day of year (0..365) to phase. 1 April = 0, 21 June = 1, 1 October = 2, 1 January = 3. */
export function phaseForDay(day) {
  const d = ((day % 365) + 365) % 365;
  const marks = [[90, 0], [172, 1], [273, 2], [365, 3], [455, 4]];
  const x = d < 90 ? d + 365 : d;
  for (let i = 1; i < marks.length; i++) {
    const [d0, p0] = marks[i - 1], [d1, p1] = marks[i];
    if (x <= d1) return (p0 + (p1 - p0) * (x - d0) / (d1 - d0)) % 4;
  }
  return 3;
}

/** Resolve a season from a name, a phase number or 'auto' (the given date). Defaults to summer. */
export function resolveSeason(value, date = null) {
  if (value == null || value === '') return SEASON_PHASE.summer;
  const name = String(value).toLowerCase();
  if (Object.hasOwn(SEASON_PHASE, name)) return SEASON_PHASE[name];
  if (name === 'auto' && date) {
    const start = Date.UTC(date.getUTCFullYear(), 0, 1);
    return phaseForDay(Math.floor((date.getTime() - start) / 86400000));
  }
  const phase = Number(name);
  return Number.isFinite(phase) ? ((phase % 4) + 4) % 4 : SEASON_PHASE.summer;
}

/**
 * What the plants are doing at a phase. `timing` (0 early .. 1 late) shifts one
 * tree's leaf-out, colour and drop by about two weeks either way.
 */
export function seasonState(phase, timing = 0.5) {
  const p = phase - (timing - 0.5) * 0.22;
  const leaf = smooth(p, 0.1, 0.62) * (1 - smooth(p, 2.5, 2.98));
  return {
    leaf,
    turn: smooth(p, 2.02, 2.5),
    bloom: smooth(p, -0.02, 0.1) * (1 - smooth(p, 0.38, 0.55)),
    fresh: smooth(p, 0.12, 0.4) * (1 - smooth(p, 0.85, 1.3)),
    // Lawns green up in April, brown off in a dry August, go dormant after frost.
    grass: 0.22 + 0.78 * smooth(p, 0.05, 0.45) * (1 - 0.18 * smooth(p, 1.35, 1.8)) * (1 - 0.8 * smooth(p, 2.55, 3.05)),
    // Corn and soybeans: planted in May, tall by July, dry in September, harvested in October.
    crop: smooth(p, 0.35, 1.05) * (1 - smooth(p, 2.35, 2.6)),
    ripe: smooth(p, 1.6, 2.15),
  };
}

/** The phase to show when weather overrides the calendar: snow cover pulls toward midwinter. */
export function weatherPhase(phase, snow = 0) {
  const s = Math.min(1, Math.max(0, snow));
  if (s <= 0) return phase;
  // Go the short way round the loop toward winter.
  let delta = SEASON_PHASE.winter - phase;
  if (delta > 2) delta -= 4;
  if (delta < -2) delta += 4;
  return ((phase + delta * s) % 4 + 4) % 4;
}

/** Season requested by the page: ?season=spring|summer|autumn|winter|auto|0..4. */
export function pageSeason(search = globalThis.location?.search ?? '') {
  let value = null;
  try { value = new URLSearchParams(search).get('season'); } catch { value = null; }
  return resolveSeason(value, value === 'auto' ? new Date() : null);
}
