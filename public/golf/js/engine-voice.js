// What each kind of vehicle sounds like, worked out from how its engine fires.
//
// A four-stroke engine repeats every two turns of the crank. Each cylinder adds one exhaust pulse at its own
// angle in that cycle, and the pulse train's spectrum is the sound: evenly spaced, equal pulses leave only
// multiples of the firing rate (a four's drone, a flat-plane V8's howl), while uneven spacing or strength fills in
// the orders between (a cross-plane V8's burble, a boxer's throb). `engineOrders` does that sum once per kind and
// splits it over two oscillators: `fire` runs at the firing rate and `lump` at the engine cycle.
// Also here: rpm from the shared tachometer (drive-gears.js), and the rotor, prop and electric waves.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const even = (n) => Array.from({ length: n }, (_, i) => i * 720 / n);
/** One bank of a cross-plane V8 fires 180, 90, 180 and 270 degrees apart; the other bank is further away. */
const CROSS_PLANE = [[0, 1], [180, 1], [270, 1], [450, 1], [90, 0.42], [360, 0.42], [540, 0.42], [630, 0.42]];

/**
 * idle, red: crank rpm. pulses: [angle, strength] over 720 degrees. fires: firings per cycle. edge: how sharp a pulse
 * is (the order where its spectrum bends down). open, shut: filter cutoff (Hz) at full throttle and idling.
 * pipe: exhaust and body resonances [Hz, dB, Q]. rasp: share of combustion noise, breath: its centre (Hz).
 * whine: a turbo, blower or gear train [Hz at idle, Hz at the red line, level]. level: loudness trim.
 */
export const VOICES = Object.freeze({
  // Two-litre four: thin and buzzy, a drone at cruise.
  car: { idle: 740, red: 6200, fires: 4, pulses: even(4).map((a, i) => [a, [1, 0.93, 0.97, 0.9][i]]), edge: 7, open: 3300, shut: 520, pipe: [[290, 5, 1.1], [1250, 5, 1.3]], rasp: 0.5, breath: 1500, level: 1 },
  // V6: smoother and lower, a hint of one bank against the other.
  suv: { idle: 680, red: 5900, fires: 6, pulses: even(6).map((a, i) => [a, i % 2 ? 0.86 : 1]), edge: 6, open: 2500, shut: 430, pipe: [[210, 5, 1], [880, 4, 1.2]], rasp: 0.42, breath: 1150, level: 0.95 },
  // Truck V8 through one tailpipe: the slow burble.
  pickup: { idle: 610, red: 5300, fires: 8, pulses: CROSS_PLANE, edge: 9, open: 2300, shut: 420, pipe: [[125, 6, 1.1], [520, 5, 1.1]], rasp: 0.5, breath: 850, level: 1.05 },
  // Twelve-litre diesel six: slow, hard knock, turbo whistle.
  truck: { idle: 620, red: 2150, fires: 6, pulses: even(6).map((a, i) => [a, [1, 0.9, 0.97, 0.88, 1, 0.92][i]]), edge: 26, open: 1950, shut: 900, pipe: [[95, 6, 1], [640, 7, 1.2]], rasp: 0.95, breath: 1050, whine: [1900, 6400, 0.05], level: 0.95 },
  // Pursuit V8: the pickup's layout, freer and faster.
  police: { idle: 650, red: 6100, fires: 8, pulses: CROSS_PLANE, edge: 11, open: 3400, shut: 560, pipe: [[165, 6, 1.1], [760, 5, 1.2]], rasp: 0.55, breath: 1300, level: 0.98 },
  // Straight six sports car: a clean rising howl.
  coupe: { idle: 780, red: 7200, fires: 6, pulses: even(6).map((a, i) => [a, i % 3 ? 0.97 : 1]), edge: 10, open: 4300, shut: 700, pipe: [[340, 5, 1.2], [1500, 6, 1.4]], rasp: 0.42, breath: 1900, level: 0.76 },
  // Small high-revving four with a short pipe.
  roadster: { idle: 870, red: 7400, fires: 4, pulses: even(4).map((a, i) => [a, [1, 0.88, 0.95, 0.9][i]]), edge: 12, open: 4500, shut: 760, pipe: [[430, 6, 1.3], [1750, 6, 1.4]], rasp: 0.6, breath: 2100, level: 0.74 },
  // Turbo boxer with unequal pipes: pairs of pulses, so it throbs at half the firing rate.
  rally: { idle: 800, red: 6800, fires: 4, pulses: [[0, 1], [152, 0.78], [360, 1], [512, 0.78]], edge: 9, open: 3700, shut: 600, pipe: [[230, 6, 1.1], [1100, 5, 1.3]], rasp: 0.6, breath: 1600, whine: [2600, 8200, 0.035], level: 0.86 },
  // Flat-plane V8: even, twice a four's rate, bright to the red line.
  exotic: { idle: 1000, red: 8700, fires: 8, pulses: even(8).map((a, i) => [a, i % 2 ? 0.95 : 1]), edge: 15, open: 6800, shut: 950, pipe: [[620, 6, 1.2], [2300, 7, 1.5]], rasp: 0.38, breath: 2700, level: 0.78 },
  // Big air-cooled V-twin, both rods on one crankpin: fires, waits 315 degrees, fires, waits 405. The uneven gallop
  // needs its cycle order far more than its firing order, so the pulses are sharp and the pipes barely quiet them.
  cruiser: { idle: 820, red: 5500, fires: 2, pulses: [[0, 1], [315, 0.92]], edge: 30, open: 3000, shut: 780, pipe: [[88, 7, 1.1], [430, 5, 1.1]], rasp: 0.62, breath: 900, level: 1.05 },
  // One big cylinder and a short pipe: a hard bark on every second turn.
  dirtbike: { idle: 1500, red: 9200, fires: 1, pulses: [[0, 1]], edge: 34, open: 4600, shut: 900, pipe: [[165, 6, 1.1], [980, 6, 1.3]], rasp: 0.7, breath: 1700, level: 0.95 },
  // A small four that sings to its red line: even pulses, short pipes, all top.
  sportbike: { idle: 1200, red: 13200, fires: 4, pulses: even(4).map((a, i) => [a, [1, 0.94, 0.98, 0.92][i]]), edge: 13, open: 6400, shut: 900, pipe: [[470, 6, 1.3], [2100, 7, 1.5]], rasp: 0.45, breath: 2600, level: 0.76 },
  // Old parallel twin, both cylinders a half cycle apart: a steady, mellow putter.
  standard: { idle: 1150, red: 9000, fires: 2, pulses: [[0, 1], [360, 0.95]], edge: 20, open: 3400, shut: 760, pipe: [[140, 6, 1.1], [760, 5, 1.2]], rasp: 0.55, breath: 1300, level: 0.92 },
  // Light aircraft: a big slow flat four turning a two-blade propeller, so blades and exhaust beat together.
  plane: { idle: 760, red: 2650, fires: 4, pulses: [[0, 1], [184, 0.9], [360, 0.97], [536, 0.88]], edge: 20, open: 2100, shut: 750, pipe: [[110, 6, 1], [560, 5, 1.1]], rasp: 0.6, breath: 780, level: 1.0 },
  // Outboard: a four that breathes out under water, so the top is gone and it gurgles.
  boat: { idle: 720, red: 5700, fires: 4, pulses: even(4).map((a, i) => [a, [1, 0.72, 0.94, 0.68][i]]), edge: 6, open: 1500, shut: 380, pipe: [[180, 6, 1.1], [720, 5, 1.2]], rasp: 0.75, breath: 620, level: 0.92 },
});

export const ORDERS = 160;
const SMEAR = 0.5; // how far the exhaust spreads a pulse; takes 5 dB off the peaks at the same loudness

/**
 * Harmonics of one engine cycle, split by oscillator. `fire` is indexed by multiples of the firing rate and `lump`
 * by multiples of the cycle rate (zero where `fire` has them). Both are scaled together to a steady power, so
 * a sharp pulse and a soft one come out equally loud.
 */
export function engineOrders({ pulses, fires, edge }) {
  const fire = { real: new Float32Array(ORDERS + 1), imag: new Float32Array(ORDERS + 1) };
  const lump = { real: new Float32Array(ORDERS + 1), imag: new Float32Array(ORDERS + 1) };
  let power = 0;
  for (let n = 1; n <= ORDERS * fires; n += n < ORDERS ? 1 : fires - (n % fires)) {
    const main = n % fires === 0;
    let re = 0, im = 0;
    for (const [angle, strength] of pulses) {
      const a = TAU * n * angle / 720;
      re += strength * Math.cos(a);
      im -= strength * Math.sin(a);
    }
    const k = n / fires;
    // A pulse with a fast front and a slow tail: rises to its first orders, then falls 6 to 12 dB per octave past `edge`.
    const shape = k ** 0.25 / (1 + k * 0.55) / Math.hypot(1, k / edge);
    // Pipes and silencer smear each pulse: the high orders arrive later than the low ones, so it thuds without a tall spike.
    const late = SMEAR * k * Math.log(1 + k), c = Math.cos(late) * shape / fires, d = Math.sin(late) * shape / fires;
    [re, im] = [re * c + im * d, im * c - re * d];
    const into = main ? fire : lump, at = main ? k : n;
    into.real[at] = re; into.imag[at] = im;
    power += (re * re + im * im) / 2;
  }
  const scale = 0.3 / Math.sqrt(power);
  for (const w of [fire, lump]) for (let i = 1; i <= ORDERS; i++) { w.real[i] *= scale; w.imag[i] *= scale; }
  return { fire, lump };
}

/** A wave from sine amplitudes (rotors, motors), at the same power as the engines. */
export function sineOrders(amps) {
  const imag = Float32Array.of(0, ...amps), power = amps.reduce((s, a) => s + a * a / 2, 0);
  return { real: new Float32Array(imag.length), imag: imag.map((a) => a * 0.3 / Math.sqrt(power)) };
}

/** Two broad blades slapping past: every harmonic to 300 Hz, strongest from 25 to 80 Hz. */
export const ROTOR = sineOrders(Array.from({ length: 26 }, (_, i) => (i + 1) ** 0.6 * Math.exp(-i / 6.5)));
/** Tail rotor, prop or belt: a blunt buzz. */
export const BLADES = sineOrders([1, 0.6, 0.42, 0.3, 0.2, 0.14, 0.1, 0.07]);
/** A turbine's shaft tone, faint under its own roar. */
export const TURBINE = sineOrders([1, 0.3, 0.55, 0.12, 0.3]);
/** Traction motor and its reduction gear. */
export const ELECTRIC = sineOrders([0.35, 1, 0.12, 0.42, 0.08, 0.2, 0.05, 0.1]);

/** The voice for a vehicle: tracked carriers are diesels and the exotics are coupes with their own engine. */
export function voiceOf(vehicle) {
  if (Number.isFinite(vehicle?.trackYaw)) return VOICES.truck;
  if (typeof vehicle?.id === 'string' && vehicle.id.startsWith('exotic:')) return VOICES.exotic;
  return VOICES[vehicle?.kind] ?? VOICES.car;
}

/** Crank rpm for a tachometer reading from 0 (idle) to 1 (red line). */
export const engineRpm = (voice, tach) => voice.idle + (voice.red - voice.idle) * clamp(tach, 0, 1.06);
/** Firings per second at an rpm: each cylinder fires once in two turns. */
export const firingRate = (voice, rpm) => rpm * voice.fires / 120;

const waves = new WeakMap(); // context -> Map(orders -> PeriodicWave)

/** A PeriodicWave for a set of orders, made once per context. */
export function waveFor(ctx, orders) {
  let made = waves.get(ctx);
  if (!made) waves.set(ctx, (made = new Map()));
  let wave = made.get(orders);
  if (!wave) made.set(orders, (wave = ctx.createPeriodicWave(orders.real, orders.imag, { disableNormalization: true })));
  return wave;
}

const engines = new Map();
/** The two waves of an engine, worked out once. */
export function engineWaves(ctx, voice) {
  let orders = engines.get(voice);
  if (!orders) engines.set(voice, (orders = engineOrders(voice)));
  return { fire: waveFor(ctx, orders.fire), lump: waveFor(ctx, orders.lump) };
}

const loops = new WeakMap();
/** One four-second loop of white noise per context, shared by every tyre, wind and rasp lane. */
export function whiteNoise(ctx) {
  let buffer = loops.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    loops.set(ctx, buffer);
  }
  return buffer;
}
