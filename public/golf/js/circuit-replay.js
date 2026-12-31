import { VEHICLES } from './vehicle.js';

const FRAME_INTERVAL_MS = 100;
const MAX_REPLAY_MS = 10 * 60 * 1000;
const MAX_FRAMES = MAX_REPLAY_MS / FRAME_INTERVAL_MS + 2;
const POSE_FIELDS = ['x', 'y', 'z', 'heading', 'pitch', 'roll', 'steer'];

export function roadVehicleKind(kind) {
  return Object.hasOwn(VEHICLES, kind) && kind !== 'cart' && kind !== 'heli';
}

export function replaySignature(gates) {
  return JSON.stringify(gates.map(({ pos, y, forward, halfWidth }) =>
    [...pos, y, ...forward, halfWidth].map((value) => Math.round(value * 100))));
}

export function interpolatePose(a, b, t) {
  const mix = (key, wrap = false) => {
    if (t === 0) return a[key];
    if (t === 1) return b[key];
    let delta = b[key] - a[key];
    if (wrap && Math.abs(delta) > Math.PI) delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    return a[key] + delta * t;
  };
  // Roll accumulates turns in flight. Only unwrap the jump back to upright on landing.
  const rollReset = Math.abs(a.roll) > Math.PI && Math.abs(b.roll) <= Math.PI;
  return {
    x: mix('x'), y: mix('y'), z: mix('z'),
    heading: mix('heading', true),
    pitch: mix('pitch'), roll: mix('roll', rollReset), steer: mix('steer'),
  };
}

export function appendReplayFrame(replay, ms, pose, finish = false) {
  if (!replay || ms > MAX_REPLAY_MS) return null;
  const frames = replay.frames;
  const previous = frames.at(-1);
  if (previous && !finish && ms - previous.ms < FRAME_INTERVAL_MS) return replay;
  const frame = { ms };
  for (const key of POSE_FIELDS) frame[key] = Math.round(pose[key] * 1000) / 1000;
  if (!POSE_FIELDS.every((key) => Number.isFinite(frame[key]))) return null;
  if (previous?.ms === ms) frames[frames.length - 1] = frame;
  else frames.push(frame);
  return replay;
}

export function readCircuitReplay(storage, key, signature, gateCount) {
  try {
    const json = storage()?.getItem(key);
    if (!json || json.length > 1024 * 1024) return null;
    const { version, course, kind, splits, frames } = JSON.parse(json);
    if (version !== 1 || course !== signature || !roadVehicleKind(kind) ||
        !Array.isArray(splits) || splits.length !== gateCount ||
        !Array.isArray(frames) || frames.length < 2 || frames.length > MAX_FRAMES) return null;
    const validTime = (ms) => Number.isSafeInteger(ms) && ms >= 0 && ms <= MAX_REPLAY_MS;
    if (splits[0] !== 0 || !splits.every((ms, i) => validTime(ms) && (i === 0 || ms > splits[i - 1]))) return null;
    if (frames[0]?.ms !== 0 || frames.at(-1)?.ms !== splits.at(-1)) return null;
    if (!frames.every((frame, i) => frame && validTime(frame.ms) &&
        (i === 0 || frame.ms > frames[i - 1].ms) &&
        POSE_FIELDS.every((key) => Number.isFinite(frame[key])))) return null;
    return { version, course, kind, splits, frames };
  } catch {
    return null;
  }
}

export function replayPose(replay, ms) {
  const frames = replay.frames;
  let low = 0;
  let high = frames.length - 1;
  const finish = frames[high].ms;
  // Summing 0.3x steps at 600 Hz drifts about 11 ns over ten minutes.
  // Snap playback within 20 ns of the recorded finish.
  if (Math.abs(ms - finish) <= 2e-5) ms = finish;
  if (ms > finish) return null;
  if (ms <= 0) return frames[0];
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (frames[middle].ms <= ms) low = middle;
    else high = middle;
  }
  const a = frames[low];
  const b = frames[high];
  return interpolatePose(a, b, (ms - a.ms) / (b.ms - a.ms));
}
