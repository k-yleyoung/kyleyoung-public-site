// The breath a sprint takes, and how it grows with use. Out of breath the sprint only gets slower, by a sixth: it is
// never refused, and stays faster than a run. Every 100 m sprinted counts in the wallet's town save (town-tally.js
// `sprints`), and lengthens the sprint a little. Pure, but for `stamina`, which roam.js calls once a step on foot.

export const STAMINA = Object.freeze({
  seconds: 20, more: 14, // s of flat-out sprinting for a newcomer, and what a town full of running adds
  half: 80, // hundreds of metres sprinted for half of that
  back: 11, backRunning: 26, wait: 0.7, // s from empty to full at a walk and at a run, and before it starts
  fade: 0.25, slow: 1.6, // below this share the pace eases off, by this much (m/s) when empty
  unit: 100, save: 500, // m that count as one, and between saves while still sprinting
});
const clamp = (v) => Math.max(0, Math.min(1, v));

/** Seconds of sprinting in a full breath after `sprints` hundreds of metres. */
export const sprintSeconds = (sprints) => STAMINA.seconds + STAMINA.more * sprints / (sprints + STAMINA.half);

export const newStamina = () => ({ left: 1, rest: 0, metres: 0, told: false, at: null });

/** How much slower a sprint is now, in m/s. */
export const sprintLoss = (s) => STAMINA.slow * (1 - clamp((s?.left ?? 1) / STAMINA.fade));

/** One step of breathing: `sprinting` flat out, `running`, or slower. `sprints` is what the save counts. */
export function breathe(s, { sprinting, running, speed, sprints }, dt) {
  if (sprinting) {
    s.left = clamp(s.left - dt / sprintSeconds(sprints));
    s.rest = STAMINA.wait;
    s.metres += speed * dt;
  } else if (s.rest > 0) s.rest -= dt;
  else s.left = clamp(s.left + dt / (running ? STAMINA.backRunning : STAMINA.back));
  return s;
}

/** The hundreds of metres to write down now, taken off the count: every 500 m, or once the sprint is over. */
export function dueSprints(s, sprinting) {
  const n = Math.floor(s.metres / STAMINA.unit);
  if (!n || (sprinting && s.metres < STAMINA.save)) return 0;
  s.metres -= n * STAMINA.unit;
  return n;
}

/** Breathing for the player's own body, its bar under the radar, and its place in the save. */
export function stamina(roam, input, dt) {
  const s = roam.stamina ??= newStamina(), a = roam.avatar, speed = Math.hypot(a.vx, a.vz);
  // Time spent off the feet, in a car or down, is rest as well.
  const away = s.at == null ? 0 : roam.time - s.at; s.at = roam.time ?? null;
  if (away > 0.5) s.left = clamp(s.left + away / STAMINA.back);
  const sprinting = !!input.sprint && a.onGround && !a.cover && !a.slide && !a.knocked && speed > 7;
  breathe(s, { sprinting, running: speed > 4, speed, sprints: roam.town?.wallet.town.tally.sprints ?? 0 }, dt);
  if (!s.left && !s.told) { s.told = true; roam.hud.showNotice('Out of breath. Ease off for a moment to get it back.', 2.5); }
  const n = dueSprints(s, sprinting);
  if (n) void roam.town?.update({ type: 'sprinted', n });
}

/** What the bar shows: a whole percentage in fives, or -1 while there is nothing to tell. */
export const staminaBar = (s) => (!s || s.left >= 1 ? -1 : Math.round(s.left * 20) * 5);
