// Aim help for a gamepad and a touch screen: the view turns slower over somebody near the crosshair, keeps up with them
// a little, and is drawn gently towards them while the player is steering. Never with a mouse, never by itself, weaker
// against other players online, and switched in Settings > Controls (player-comfort.js). Pure except for aimHelp(roam).
import { lineBlocked } from './cover.js';

const DEG = Math.PI / 180;
/** `slow`: how much of the turning is taken away right over a target; `pull` degrees/s; `keep`: share of their motion followed;
 * `press`: for this long after the aim comes up the pull is `pressed` times as strong, not towards other players. */
export const AIM_HELP = Object.freeze({ zone: 7 * DEG, near: 0.9, slow: 0.45, pull: 14 * DEG, keep: 0.45, range: 70, press: 0.22, pressed: 2.4, player: 0.4, light: 0.5 });
const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * The one to help with: whoever is nearest the crosshair inside the zone, in the open.
 * @param {{x: number, y: number, z: number}} eye the camera
 * @param {{yaw: number, pitch: number}} cam pitch positive looking down
 * @param {{id: *, x: number, y: number, z: number, r?: number, h?: number, share?: number}[]} targets feet at y
 * @param {(point: number[]) => boolean} clear is nothing solid before that point
 */
export function pickTarget(eye, cam, targets, clear, keepId = null) {
  let best = null;
  for (const t of targets) {
    const dx = t.x - eye.x, dz = t.z - eye.z, flat = Math.hypot(dx, dz);
    if (flat < 1.5 || flat > AIM_HELP.range || t.share === 0) continue;
    const h = t.h ?? 1.8, yaw = wrap(Math.atan2(dx, -dz) - cam.yaw);
    if (Math.abs(yaw) > AIM_HELP.zone * 1.6) continue;
    // Up and down, anywhere on the trunk is good enough: from the hips to the neck.
    const low = Math.atan2(eye.y - (t.y + 0.5 * h), flat), high = Math.atan2(eye.y - (t.y + 0.8 * h), flat), pitch = clamp(cam.pitch, high, low) - cam.pitch;
    const body = Math.atan2((t.r ?? 0.35) * AIM_HELP.near, flat), off = Math.hypot(Math.max(0, Math.abs(yaw) - body), pitch);
    const zone = AIM_HELP.zone * clamp(14 / flat, 0.35, 1);
    if (off > zone) continue;
    const near = 1 - off / zone, score = near + (t.id === keepId ? 0.25 : 0);
    if (best && best.score >= score) continue;
    if (!clear([t.x, t.y + 0.7 * h, t.z])) continue;
    best = { id: t.id, yaw, pitch, near, score, bearing: Math.atan2(dx, -dz), share: t.share ?? 1 };
  }
  return best;
}

/**
 * This frame's view turn with the help in it.
 * @param {object} s kept between frames: {id, bearing, held}
 * @param {{dx: number, dy: number, busy: boolean}} turn radians asked for; busy: the player is steering at all
 * @returns {{dx: number, dy: number}}
 */
export function helpedTurn(s, target, turn, strength, dt) {
  if (!target || !(strength > 0)) { s.id = null; return { dx: turn.dx, dy: turn.dy }; }
  const k = strength * target.share, slow = 1 - AIM_HELP.slow * k * target.near;
  let dx = turn.dx * slow, dy = turn.dy * slow;
  // Keeping up with someone who walks past, or whom the player walks past.
  if (s.id === target.id) dx += clamp(wrap(target.bearing - s.bearing), -2.2 * dt, 2.2 * dt) * AIM_HELP.keep * k * target.near;
  s.id = target.id;
  s.bearing = target.bearing;
  if (turn.busy) {
    const most = AIM_HELP.pull * (s.held < AIM_HELP.press && target.share === 1 ? AIM_HELP.pressed : 1) * k * (0.35 + 0.65 * target.near) * dt;
    // Not against a thumb that is pushing away from them.
    if (!(turn.dx * target.yaw < 0 && Math.abs(turn.dx) > 0.4 * dt)) dx += clamp(target.yaw * 0.5, -most, most);
    if (!(turn.dy * target.pitch < 0 && Math.abs(turn.dy) > 0.4 * dt)) dy += clamp(target.pitch * 0.5, -most * 0.6, most * 0.6);
  }
  return { dx, dy };
}

/** Everyone the help may lean towards: officers and people in the street, other players less; never a child. */
export function helpTargets(roam, out = []) {
  out.length = 0;
  for (const q of roam.systems?.peds?.peds ?? []) if (!q.child && q.state !== 'down' && q.state !== 'gone') out.push({ id: q.id, x: q.x, y: q.y, z: q.z, share: 1 });
  for (const t of roam.chase?.targets() ?? []) if (t.kind !== 'vehicle') out.push({ ...t, share: 1 });
  for (const t of roam.remoteTargets ?? []) if (t.kind !== 'vehicle' && !t.protected) out.push({ id: t.id, x: t.x, y: t.y, z: t.z, r: t.r, h: t.h, share: AIM_HELP.player });
  for (const t of out) if (!Number.isFinite(t.y)) t.y = roam.world.heightAt(t.x, t.z);
  return out;
}

/** Change this frame's look (i.lookX, i.lookY) before roam.js applies it. */
export function aimHelp(roam, i, dt) {
  const s = roam.aimHelpState ??= { id: null, bearing: 0, held: 0, list: [] }, set = roam.comfort?.aim ?? 'on';
  const on = (roam.aiming || roam.hipAim > 0) && (roam.player.mode === 'foot' || roam.player.mode === 'vehicle');
  if (!on || set === 'off' || (roam.device !== 'pad' && roam.device !== 'touch') || !(dt > 0)) { s.id = null; s.held = 0; return; }
  s.held += dt;
  const eye = roam.camera.position, env = roam.footEnv ?? roam.env, me = roam.avatar, from = [me.x, me.y + 1.4, me.z];
  const target = pickTarget(eye, roam.cam, helpTargets(roam, s.list), (p) => lineBlocked(env, roam.player.mode === 'foot' ? from : [eye.x, eye.y, eye.z], p, 0.4) === null, s.id);
  const busy = !!(i.lookX || i.lookY) || Math.abs(i.forward) > 0.1 || Math.abs(i.strafe) > 0.1 || s.held < AIM_HELP.press;
  const turn = helpedTurn(s, target, { dx: i.lookX || 0, dy: i.lookY || 0, busy }, set === 'light' ? AIM_HELP.light : 1, dt);
  i.lookX = turn.dx;
  i.lookY = turn.dy;
}
