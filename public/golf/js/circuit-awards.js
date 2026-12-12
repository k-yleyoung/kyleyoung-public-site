// Targets were timed with the stock sedan on the existing gate routes.
// The wallet records the highest paid medal per course, so replays and other tabs
// cannot award the same milestones twice.
const medals = (times) => Object.freeze([
  Object.freeze({ tier: 1, name: 'Bronze', targetMs: times[0], pay: 24 }),
  Object.freeze({ tier: 2, name: 'Silver', targetMs: times[1], pay: 32 }),
  Object.freeze({ tier: 3, name: 'Gold', targetMs: times[2], pay: 44 }),
]);

const TARGETS = Object.freeze({
  'park-lane-circuit': medals([125_000, 100_000, 79_000]),
  'lakeview-grand-prix': medals([275_000, 198_000, 156_000]),
  'polk-street-loop': medals([94_000, 74_000, 59_000]),
});
const validTime = (ms) => Number.isSafeInteger(ms) && ms >= 1_000 && ms <= 3_600_000;

export function circuitTargets(id) {
  return Object.hasOwn(TARGETS, id) ? TARGETS[id] : null;
}

export function circuitMedal(id, ms) {
  if (!validTime(ms)) return null;
  return circuitTargets(id)?.findLast(target => ms <= target.targetMs) ?? null;
}

export function nextCircuitMedal(id, earnedTier = 0) {
  return circuitTargets(id)?.[earnedTier] ?? null;
}

export function readCircuitAwards(data) {
  const out = {};
  for (const id of Object.keys(TARGETS)) {
    const tier = data?.[id]?.tier;
    if (Number.isInteger(tier) && tier >= 1 && tier <= TARGETS[id].length) out[id] = { tier };
  }
  return out;
}

export function recordCircuitAward(progress, { id, elapsedMs }, walletRoom) {
  const medal = circuitMedal(id, elapsedMs);
  if (!medal) return { status: 'unavailable', delta: 0 };
  const oldTier = progress[id]?.tier ?? 0;
  if (medal.tier <= oldTier) return { status: 'medal-recorded', delta: 0, medal };
  const payout = TARGETS[id].slice(oldTier, medal.tier).reduce((sum, target) => sum + target.pay, 0);
  const delta = Math.min(Math.max(0, walletRoom), payout);
  progress[id] = { tier: medal.tier };
  return { status: 'medal-earned', delta, medal };
}
