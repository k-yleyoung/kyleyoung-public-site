// The host's existing traffic clock supplies weather for every guest in the room.
export const WEATHER_CYCLE = 720;
export const DAY_CYCLE = 960;

const smooth = (value, lo, hi) => {
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};
const band = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));
const STORMS = [
  { delay: 0, strength: 1 },
  { delay: 32, strength: 0.69 },
  { delay: -18, strength: 0.86 },
];
const CHANNELS = ['cloud', 'rain', 'wetness', 'mist', 'windX', 'windZ', 'night', 'twilight'];

/** Sample a deterministic shower and the slower drying of pavement. */
export function streetWeatherAt(seconds, out = {}) {
  const time = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const cycle = Math.floor(time / WEATHER_CYCLE);
  const { delay, strength } = STORMS[cycle % STORMS.length];
  const t = time % WEATHER_CYCLE - delay;
  const overcast = band(t, 56, 139, 350, 477);
  const storm = band(t, 125, 161, 303, 345);
  const shower = (0.85 + 0.12 * Math.sin((t - 135) * 0.057) + 0.03 * Math.sin(t * 0.133)) * strength;
  const retained = band(t, 132, 217, 346, 472);
  const sunClock = time % DAY_CYCLE;
  const dusk = smooth(sunClock, 245, 324);
  const dawn = smooth(sunClock, 573, 665);

  out.time = time;
  out.cloud = overcast * (0.63 + 0.37 * strength);
  out.rain = storm * shower;
  out.wetness = retained * (0.56 + 0.44 * strength);
  out.mist = 0.78 * out.rain + 0.19 * out.wetness;
  const gust = 0.72 + 0.25 * Math.sin(t * 0.075) + 0.09 * Math.sin(t * 0.24);
  out.windX = 1.5 + out.cloud * (1.4 + out.rain * gust * 2.3);
  out.windZ = out.cloud * (0.55 + out.rain * gust * 1.1);
  out.night = dusk * (1 - dawn);
  out.twilight = 4 * out.night * (1 - out.night);
  return out;
}

/**
 * The town's forecast (Kyle, 27 Dec 2026: "just make it really nice weather"). Most days are fine: an open sky that a few
 * light clouds cross, dry streets, a light breeze. The shower above still passes, whole and unchanged, in the last of
 * every SHOWER_EVERY weather cycles, so a session begins with four fine ones.
 *
 * The night is short (Kyle the same day: "Shorter nights"): the sun sets from half past nine to eleven and rises from
 * one to half past two on the town's clock (noon is t = 0, an hour 40 s), so it is dark for about two minutes of the
 * sixteen. Only the light changes: the clock, the bells, the trains and how busy the streets are keep their hours.
 */
export const SHOWER_EVERY = 5;
export const FAIR_CLOUD = 0.1; // the share of the shower's cloud that crosses a fine day
export const SHORT_NIGHT = Object.freeze({ dusk: Object.freeze([380, 440]), dawn: Object.freeze([520, 580]) });

/** True while the forecast's own sky stands: no shower is building, falling or drying. */
export function fineWeatherAt(seconds) {
  const time = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return Math.floor(time / WEATHER_CYCLE) % SHOWER_EVERY !== SHOWER_EVERY - 1;
}

export function townWeatherAt(seconds, out = {}) {
  streetWeatherAt(seconds, out);
  const sunClock = out.time % DAY_CYCLE;
  out.night = smooth(sunClock, ...SHORT_NIGHT.dusk) * (1 - smooth(sunClock, ...SHORT_NIGHT.dawn));
  out.twilight = 4 * out.night * (1 - out.night);
  if (!fineWeatherAt(out.time)) return out;
  out.cloud *= FAIR_CLOUD;
  out.rain = 0;
  out.wetness = 0;
  out.mist = 0;
  out.windX = 1.5 + out.cloud * 1.4;
  out.windZ = out.cloud * 0.55;
  return out;
}

/** Positive means the automatic lamps are lit. Manual high beams can also be used in daylight. */
export function automaticHeadlights({ night, rain }) {
  return night > 0.18 || rain > 0.48 ? Math.max(night, rain * 0.65, 0.25) : 0;
}

/** Ease the view after joining or changing host at a different point in the shower. */
export function blendStreetWeather(view, actual, dt) {
  const amount = dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.12) * 4) : 1;
  view.time = actual.time;
  for (const key of CHANNELS) {
    const delta = actual[key] - view[key];
    view[key] = Math.abs(delta) < 0.0005 ? actual[key] : view[key] + delta * amount;
  }
  return view;
}
