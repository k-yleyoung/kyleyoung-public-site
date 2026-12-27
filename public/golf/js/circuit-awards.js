// Targets were timed with the stock sedan on the existing gate routes. For the newer courses gold is 1.5 to 1.6 times
// what a driver at the car's limit takes (tools/golf/race-bench.mjs --alone); for the first three it is 1.6 to 1.8 times.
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
  'square-after-dark': medals([181_000, 145_000, 114_000]),
  'harvester-loop': medals([280_000, 222_000, 175_000]),
  'thirty-six-loop': medals([390_000, 310_000, 245_000]),
  'north-county-gravel': medals([495_000, 395_000, 312_000]),
  'river-bottom-run': medals([185_000, 148_000, 117_000]),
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
