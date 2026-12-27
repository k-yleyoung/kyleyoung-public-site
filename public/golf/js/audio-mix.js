// The mixing desk: every sound in the game ends here.
//
//   world  things outside (traffic, trains, birds, bells) ── wall ──┐
//   own    what the player does (engine, steps, golf, doors) ───────┼─ bed (ducks) ─ ear (flinches) ─┐
//   alert  phone, police radio, sirens, mission cues ────────────────────────────────────────────────┼─ master ─ limiter ─ out
//   shots and blasts (combat-audio.js, its own limiter) ─────────────────────────────────────────────┘
//
// A wall or a car body takes the top off the world and turns it down; an alert dips the bed for a moment so it
// is heard at once; a shot close by does the same for an instant, because a bang is over before a louder one could
// be told from an engine; the limiter keeps the sum of everything under full scale. The rules are plain functions
// so they can be tested without a browser.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const MIX = Object.freeze({
  master: 0.5,
  limit: { threshold: -9, knee: 0, ratio: 20, attack: 0.002, release: 0.16 },
  open: 20000, // Hz: no wall in the way
  duck: 0.5, // the bed under an alert
  flinch: { depth: 0.28, attack: 0.004, hold: 0.09, release: 0.17 }, // the bed under a shot from my own gun, and how it comes back
  shots: 30, // one-shot voices at once from noise() and tone()
  quietShot: 0.12, // under this a one-shot is the first to be dropped when the pool is busy
});

/** The browsers' compressor adds make-up gain, (1 / full-range gain) ^ 0.6. This undoes it, so a limiter only limits. */
export function limiterTrim({ threshold, ratio }) {
  return 10 ** (0.6 * threshold * (1 - 1 / ratio) / 20);
}

/**
 * What stands between the listener and the street.
 * @param {{cabin?: boolean, indoors?: boolean, depth?: number, thick?: number}|null} place depth: metres in from
 *   the door; thick: 0 a shop with glass doors, 1 a windowless hall
 * @returns {{gain: number, cutoff: number}}
 */
export function occlusion(place) {
  if (place?.indoors) {
    const deep = smooth(place.depth ?? 6, 0, 14), thick = clamp(place.thick ?? 0.3, 0, 1);
    return { gain: (0.5 - 0.26 * deep) * (1 - 0.5 * thick), cutoff: (1500 - 950 * deep) * (1 - 0.45 * thick) };
  }
  if (place?.cabin) return { gain: 0.62, cutoff: 2300 };
  return { gain: 1, cutoff: MIX.open };
}

/**
 * Room for one more one-shot? `ends` holds the finish times of those playing and is tidied here. The quiet ones
 * are refused first, and everything is refused at the limit.
 */
export function admit(ends, now, end, gain, limit = MIX.shots) {
  let n = 0;
  for (let i = 0; i < ends.length; i++) if (ends[i] > now) ends[n++] = ends[i];
  ends.length = n;
  if (n >= limit || (n >= limit * 0.6 && gain < MIX.quietShot)) return false;
  ends.push(end);
  return true;
}

/** Build the desk on a context. Contexts without a compressor (tests, very old browsers) go straight to the speakers. */
export function createDesk(ctx) {
  const master = ctx.createGain();
  master.gain.value = MIX.master;
  const limiter = ctx.createDynamicsCompressor?.();
  if (limiter) {
    for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release']) limiter[key].value = MIX.limit[key];
    const trim = ctx.createGain();
    trim.gain.value = limiterTrim(MIX.limit);
    master.connect(limiter).connect(trim).connect(ctx.destination);
  } else master.connect(ctx.destination);

  const bed = ctx.createGain(), ear = ctx.createGain();
  bed.connect(ear).connect(master);
  const world = ctx.createGain(), wall = ctx.createBiquadFilter(), own = ctx.createGain(), alert = ctx.createGain();
  wall.type = 'lowpass';
  wall.frequency.value = MIX.open;
  wall.Q.value = 0.4;
  world.connect(wall).connect(bed);
  own.connect(bed);
  alert.connect(master);

  let was = null, held = { until: -1, loud: 0 };
  return {
    master, bed, ear, world, wall, own, alert, limiter,
    /** Put a wall (or nothing) between the listener and the world bus. */
    place(place) {
      const { gain, cutoff } = occlusion(place), key = Math.round(gain * 100) * 1e5 + Math.round(cutoff);
      if (key === was) return;
      was = key;
      world.gain.setTargetAtTime(gain, ctx.currentTime, 0.12);
      wall.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.12);
    },
    /** Dip everything but the alerts for `seconds`. */
    duck(seconds = 0.5, depth = MIX.duck) {
      const now = ctx.currentTime, g = bed.gain;
      g.cancelScheduledValues?.(now);
      g.setTargetAtTime(depth, now, 0.03);
      g.setTargetAtTime(1, now + seconds, 0.3);
    },
    /** A bang: for a moment nothing else is heard. `loud` 0 to 1, `delay` until it arrives. A faint one never lifts a loud one's dip. */
    flinch(loud, delay = 0) {
      const { depth, attack, hold, release } = MIX.flinch, at = ctx.currentTime + delay, g = ear.gain;
      if (!(loud > 0.08) || (at < held.until && loud < held.loud * 0.8)) return;
      held = { until: at + hold + release, loud };
      g.cancelScheduledValues?.(at);
      g.setTargetAtTime(1 - (1 - depth) * Math.min(1, loud), at, attack);
      g.setTargetAtTime(1, at + hold, release);
    },
  };
}
