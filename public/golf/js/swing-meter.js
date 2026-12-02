// Power follows the backswing. Every downswing has its own readable beat, including a tap-in.
export const CLEAN_STRIKE_MS = 27;
const MISS_MS = 145;
const MAX_POWER = 1.1;

export function createMeter(target = null) {
  return { phase: 0, cursor: 0, power: 0, target, started: 0, locked: 0, riseMs: 0, beatMs: 0 };
}

function lockPower(m, now) {
  m.power = Math.min(MAX_POWER, Math.max(0.035, (now - m.started) / m.riseMs));
  m.phase = 2;
  m.locked = now;
  m.cursor = -1;
}

/** Sample at the input timestamp or animation clock. A completed sweep yields one shot. */
export function advanceMeter(m, now) {
  if (m.phase === 1) {
    const top = m.started + MAX_POWER * m.riseMs;
    if (now < top) { m.cursor = Math.max(0, (now - m.started) / m.riseMs); return null; }
    lockPower(m, top);
  }
  if (m.phase !== 2) return null;
  m.cursor = Math.max(-1, Math.min(1, (now - m.locked) / m.beatMs - 1));
  return m.cursor >= 1 ? takeStrike(m, now) : null;
}

function takeStrike(m, now) {
  const offset = now - (m.locked + m.beatMs);
  const miss = Math.max(0, Math.abs(offset) - CLEAN_STRIKE_MS) / (MISS_MS - CLEAN_STRIKE_MS);
  const raw = -Math.sign(offset) * Math.min(1, miss);
  m.phase = 0;
  return { power: m.power, raw, timing: Math.abs(offset) <= CLEAN_STRIKE_MS ? 'Clean' : offset < 0 ? 'Early' : 'Late' };
}

export function tapMeter(m, now, putting, touch) {
  if (m.phase === 0) {
    m.phase = 1;
    m.started = now;
    m.power = m.cursor = 0;
    m.riseMs = 1000 / ((putting ? 0.72 : 0.95) * (touch ? 0.9 : 1));
    m.beatMs = (putting ? 480 : 435) * (touch ? 1.10 : 1);
    return null;
  }
  const elapsed = advanceMeter(m, now);
  if (elapsed) return elapsed;
  if (m.phase === 1) { lockPower(m, now); return null; }
  return takeStrike(m, now);
}
