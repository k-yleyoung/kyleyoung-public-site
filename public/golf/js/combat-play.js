// Free-roam firing that roam.js delegates to: shooting from a vehicle seat (drive-bys), shooting
// inside an interior, and the per-frame gunfire effects (combat-fx.js) for whichever space the
// player is in. Uses the Roam controller's own state; the rules live in combat.js,
// roam-combat.js and combat-driveby.js.
import * as THREE from 'three';
import { WEAPONS, fire } from './combat.js';
import { aimDir, giveWeapon, groupHits, muzzleFrom, nearestTargetT, witnessed } from './roam-combat.js';
import { coverMuzzle, lineBlocked } from './cover.js';
import { VEHICLES, seatPosition } from './vehicle.js';
import { DRIVEBY, breakOwnGlass, drivebyAim, drivebyBlock, drivebyMuzzle, drivebyPitch, drivebySway } from './combat-driveby.js';
import { bodyHeight } from './avatar.js';
import { DroppedGuns } from './combat-reaction.js';
import { castInterior } from './interior-combat.js';
import { aimStep, clearOfBody, crosshairGap, crosshairPoint, shotCone } from './combat-handling.js';

const _d = new THREE.Vector3();
const POSE_HOLD = 1.1; // seconds the arm stays out of the window after a shot

// ---------- weapons knocked out of hands ----------

/** Dropped weapons fall, lie and can be picked up by walking over them (combat-reaction.js DroppedGuns). */
export function stepDrops(roam, dt) {
  const d = roam.dropped ??= new DroppedGuns();
  if (!d.list.length) return;
  d.step(dt, (x, z) => roam.world.heightAt(x, z));
  const p = roam.player, got = p.mode === 'foot' && !p.protected ? d.take(p.x, p.z) : null;
  if (!got) return;
  const n = giveWeapon(roam.loadout, got.weapon, got.rounds || 1);
  roam.hud.toast(`${WEAPONS[got.weapon].label} +${n}`);
  roam.sfx('pickup');
}

export function drawDrops(roam, people) {
  for (const g of roam.dropped?.list ?? []) if (Math.abs(g.x - roam.player.x) < 60 && Math.abs(g.z - roam.player.z) < 60) people.looseWeapon(g.weapon, g.x, g.y, g.z, g.turn, g.roll);
}

// ---------- on foot: bringing the gun up, the cone, the line of a shot ----------

const HIP_HOLD = 1; // s the camera stays over the shoulder after a shot from the hip
const BUSY = 0.45; // s a shot or a blow holds back a sprint
const NEAR = 30; // m the crosshair looks ahead for something in the muzzle's way
const drawnGun = (roam) => { const l = roam.loadout, w = WEAPONS[l.weapon]; return w && !w.melee && !w.thrown && !l.holstered ? w : null; };

/**
 * Every step before the trigger: how far the aim is up (`roam.aimK`, 0..1), how long the camera stays
 * over the shoulder for hip fire (`roam.hipAim`, s) and how long a fight holds back a sprint
 * (`roam.fightBusy`, s); foot-moves.js reads the last two. `roam.gunUp` (0..1) raises the gun along the view.
 */
export function stepAim(roam, i, dt) {
  const id = roam.loadout.weapon, onFoot = roam.player.mode === 'foot' || roam.player.mode === 'interior';
  if (roam.aimWith !== id) { roam.aimWith = id; roam.aimK = 0; }
  roam.aimK = aimStep(roam.aimK, roam.aiming, id, dt);
  const pulling = onFoot && !roam.combatBlock && (i.fire || i.firePressed);
  roam.fightBusy = pulling ? BUSY : Math.max(0, (roam.fightBusy ?? 0) - dt);
  roam.gunUp = roam.aiming ? 1 : (roam.gunUp ?? 0) + ((roam.hipAim > 0 ? 1 : 0) - (roam.gunUp ?? 0)) * (1 - Math.exp(-18 * dt));
  roam.hipAim = !onFoot || roam.aiming || !drawnGun(roam) ? 0 : pulling ? HIP_HOLD : Math.max(0, (roam.hipAim ?? 0) - dt);
}

/** The cone a shot on foot leaves in now (combat-handling.js shotCone); one object, good until the next call. */
export function coneNow(roam) {
  const a = roam.avatar;
  return shotCone(roam.loadout.weapon, { aim: roam.aimK ?? 0, speed: Math.hypot(a.vx ?? 0, a.vz ?? 0), air: a.onGround === false, crouch: a.crouch ?? 0,
    blind: !!a.cover && !roam.aiming, bloom: roam.combatFx?.spread() ?? 0 }, _cone);
}
const _cone = { sway: 0, scale: 1 };

/** The weapon as this shot fires it: its own spread narrowed on a steady first shot. */
export const steadied = (w, cone) => (cone.scale < 1 ? { ...w, spread: w.spread * cone.scale } : w);

/** solidAlong walks in half metres; close the last one, so near walls and kerbs are aimed at exactly. */
function solidFrom(roam, o, f, max) {
  const t = roam.solidAlong(o, f, max);
  if (!Number.isFinite(t)) return t;
  let lo = Math.max(0, t - 0.5), hi = t;
  for (let k = 0; k < 5; k++) {
    const m = (lo + hi) / 2;
    if (roam.solidAt(o[0] + f[0] * m, o[1] + f[1] * m, o[2] + f[2] * m)) hi = m; else lo = m;
  }
  return hi;
}

/** Where the crosshair points: {point, distance}, or null while the camera looks at the player's own back. */
function underCrosshair(roam, range) {
  const cp = roam.camera.position, ro = [cp.x, cp.y, cp.z], f = aimDir(roam.cam.yaw, roam.cam.pitch);
  const { from, through } = clearOfBody(ro, f, roam.avatar, bodyHeight(roam.avatar));
  if (through && !roam.aiming) return null;
  return { f, ...crosshairPoint(ro, f, from, range, (o, max) => solidFrom(roam, o, f, max), (o, max) => nearestTargetT(o, f, roam.shotTargetsFor(o, max), max)) };
}

/** The line a shot on foot takes from `origin`: to what is under the crosshair, else level ahead (`level`: the camera pitch that counts as level). */
export function shotLine(roam, origin, range, level = 0) {
  const at = underCrosshair(roam, range + 10);
  if (!at) return aimDir(roam.cam.yaw, roam.cam.pitch - level);
  const d = [at.point[0] - origin[0], at.point[1] - origin[1], at.point[2] - origin[2]], l = Math.hypot(d[0], d[1], d[2]);
  // Something touching the muzzle: straight ahead, never back over the shoulder.
  return l > 0.3 && (d[0] * at.f[0] + d[1] * at.f[1] + d[2] * at.f[2]) / l > 0.5 ? d : at.f;
}

/** Where a shot leaves from: past the end or the top of what the player hides behind (cover.js), else the ordinary place. */
export const muzzleAt = (a, yaw) => coverMuzzle(a, yaw) ?? muzzleFrom(a, yaw);

/** Eight times a second: does a wall or a corner beside the player stop the round before what the crosshair shows? */
function muzzleBlocked(roam) {
  if (roam.time - (roam.blockedAt ?? -1) < 0.12 && roam.time >= roam.blockedAt) return !!roam.blockedNow;
  roam.blockedAt = roam.time;
  roam.blockedNow = false;
  const at = roam.player.mode === 'foot' ? underCrosshair(roam, NEAR) : null;
  if (!at) return false;
  const o = muzzleAt(roam.avatar, roam.cam.yaw), d = [at.point[0] - o[0], at.point[1] - o[1], at.point[2] - o[2]], l = Math.hypot(d[0], d[1], d[2]);
  if (!(l > 1)) return false;
  const near = Math.min(l - 0.9, 6);
  return (roam.blockedNow = near > 0.2 && lineBlocked(roam.footEnv ?? roam.env, o, o.map((v, k) => v + (d[k] / l) * near)) !== null);
}

/**
 * Someone out of view is about to fire: what they shout, and for a moment a wedge at the edge of the screen on
 * their side, which follows as the camera turns.
 */
export function warnFrom(roam, at, words = '') {
  if (words) roam.hud?.showNotice?.(words, 1.8);
  roam.combatFx?.audio?.effect?.('shout', Math.hypot(at[0] - roam.player.x, at[2] - roam.player.z), 0.7);
  if (!roam.hud?.root || typeof document === 'undefined') return;
  let el = roam.warnEl;
  if (!el) {
    el = roam.warnEl = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:absolute;left:50%;top:50%;width:0;height:0;margin:-11px 0 0 -13px;border:13px solid transparent;border-top:0;border-bottom:22px solid #ffb43a;opacity:0;pointer-events:none;filter:drop-shadow(0 1px 3px #000a)';
    roam.hud.root.append(el);
  }
  roam.warning = { x: at[0], z: at[2], until: roam.time + 1.7 };
  turnWarning(roam);
  roam.warnFade?.cancel();
  roam.warnFade = el.animate([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }, { opacity: 0 }], { duration: 1700 });
}

/** Every frame: keep that wedge on the shooter's side. */
export function turnWarning(roam) {
  const w = roam.warning;
  if (!w) return;
  if (roam.time > w.until) { roam.warning = null; return; }
  const turn = Math.atan2(w.x - roam.player.x, roam.player.z - w.z) - roam.cam.yaw, s = roam.input?.surface;
  roam.warnEl.style.transform = `rotate(${turn.toFixed(3)}rad) translateY(${-Math.round(0.34 * Math.min(s?.clientWidth || 800, s?.clientHeight || 600))}px)`;
}

/** The crosshair for a drawn gun: {gap: px, blocked}. What it opens to is where the rounds land. */
export function crosshairNow(roam) {
  const w = drawnGun(roam), seat = roam.player.mode === 'vehicle';
  if (!w) return { gap: 4, blocked: false };
  const cone = seat ? null : coneNow(roam), v = seat ? roam.myVehicle() : null;
  const angle = seat ? w.spread + drivebySway(roam.player.seat ?? 0, v ? Math.hypot(v.speed ?? 0, v.lat ?? 0) : 0, roam.aiming) + (roam.combatFx?.spread() ?? 0)
    : cone.sway + w.spread * cone.scale;
  return { gap: crosshairGap(angle, roam.camera.fov, roam.input?.surface?.clientHeight || 720), blocked: !seat && (roam.aiming || roam.hipAim > 0) && muzzleBlocked(roam) };
}

/**
 * Seat controls: aim and fire from the mouse buttons or the pad's bumpers (its triggers drive).
 * Reuses one object per controller.
 */
export function seatIntent(roam, i) {
  const o = roam.seatIntentState ??= {};
  for (const k in i) o[k] = i[k];
  o.aim = !!i.driveAim;
  o.fire = !!i.driveFire;
  o.firePressed = !!i.driveFirePressed;
  o.weaponNext = 0;
  return o;
}

/** The occupant's seat in `v`, in world space: the drive-by camera looks over it. */
export function seatPoint(roam, v) {
  return v ? seatPosition(v, Number.isInteger(roam.player.seat) ? roam.player.seat : 0) : null;
}

/**
 * Where an occupant of `v` aims: a forced direction (scripts), through the crosshair while
 * aiming, else level along the camera. Clamped to the seat's arc and the window's pitch.
 * @returns {{yaw: number, pitch: number, side: string, clamped: boolean, at: object, target: number[]|null}}
 */
export function seatAim(roam, v, opts = {}) {
  const p = roam.player;
  const seat = Number.isInteger(p.seat) ? p.seat : 0;
  const seatAt = seatPosition(v, seat);
  const w = WEAPONS[roam.loadout.weapon] ?? WEAPONS.pistol;
  const eye = [seatAt[0], seatAt[1] + DRIVEBY.shoulder, seatAt[2]];
  let target = null;
  if (opts.dir) {
    const d = opts.dir;
    target = [eye[0] + d[0] * 40, eye[1] + d[1] * 40, eye[2] + d[2] * 40];
  } else if (roam.aiming) {
    const cp = roam.camera.position;
    roam.camera.getWorldDirection(_d);
    const ro = [cp.x, cp.y, cp.z];
    const f = [_d.x, _d.y, _d.z];
    const max = w.range + 10;
    const t = Math.min(roam.solidAlong(ro, f, max), nearestTargetT(ro, f, roam.shotTargetsFor(ro, max), max));
    const T = Number.isFinite(t) ? t : w.range;
    target = [ro[0] + f[0] * T, ro[1] + f[1] * T, ro[2] + f[2] * T];
  }
  let yaw, pitch;
  if (target) {
    const dx = target[0] - eye[0], dz = target[2] - eye[2];
    yaw = Math.atan2(dx, -dz);
    pitch = Math.atan2(target[1] - eye[1], Math.hypot(dx, dz));
  } else {
    yaw = roam.cam.yaw;
    pitch = 0;
  }
  const aim = drivebyAim(v.heading, yaw, seat);
  const e = drivebyPitch(pitch);
  const at = drivebyMuzzle(v, VEHICLES[v.kind], seatAt, aim.yaw, e, aim.side, roam.loadout.weapon);
  return { yaw: aim.yaw, pitch: e, side: aim.side, clamped: aim.clamped || e !== pitch, at, target, seat };
}

/**
 * One shot from a vehicle seat (the trigger rules already passed). The first shot out of each
 * window breaks the vehicle's own glass. Hits are applied and reported like any shot.
 */
export function shootFromSeat(roam, v, opts = {}) {
  const p = roam.player;
  const l = roam.loadout;
  const w = WEAPONS[l.weapon];
  const aim = seatAim(roam, v, opts);
  if (!w || w.melee || drivebyBlock(v.kind, aim.seat, l.weapon)) return { hits: [], origin: null, dir: null };
  const origin = aim.at.muzzle;
  let dir;
  if (aim.target && !aim.clamped) {
    dir = [aim.target[0] - origin[0], aim.target[1] - origin[1], aim.target[2] - origin[2]];
  } else {
    const c = Math.cos(aim.pitch);
    dir = [Math.sin(aim.yaw) * c, Math.sin(aim.pitch), -Math.cos(aim.yaw) * c];
  }
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  dir = dir.map((d) => d / len);
  const speed = Math.hypot(v.speed ?? 0, v.lat ?? 0);
  const sway = drivebySway(aim.seat, speed, roam.aiming) + roam.combatFx.spread();
  const shooter = { x: p.x, z: p.z, protected: p.protected || p.mode === 'golf', interior: null };
  const targets = roam.shotTargetsFor(origin, w.range);
  let raw = fire(l.weapon, origin, dir, roam.world, targets, roam.rng, { shooter, sway });
  if (roam.arms) raw = roam.arms.penetrate(l.weapon, origin, raw, targets, shooter); // fixtures, thin walls, trains
  const hits = groupHits(raw);
  roam.emit('fire', { weapon: l.weapon, origin, dir, hits, t: roam.time, seat: aim.seat });
  if (breakOwnGlass(v, v.kind, aim.side)) {
    roam.combatFx.shatter(aim.at.glass, dir, roam.time);
    roam.emit('glass', { vehicleId: v.id, side: aim.side });
  }
  const end = endOf(raw, origin, dir, Math.min(w.range, 120), roam);
  roam.combatFx.shot({ weapon: l.weapon, origin, dir, end, hits: raw, time: roam.time, local: true, aiming: roam.aiming, device: roam.device });
  roam.arms?.bullet(l.weapon, origin, dir, raw); // walls, glass and street furniture (combat-impacts.js)
  roam.seatPose = { at: roam.time, yaw: aim.yaw, pitch: aim.pitch, hand: aim.at.hand, shoulder: aim.at.shoulder, vehicle: v.id };
  roam.addThreat(p.x, p.z, 35, 5);
  if (witnessed(roam.systems.peds.peds, roam.systems.police.units, p.x, p.z, 60)) roam.reportHeat('shot');
  for (const h of hits) roam.applyMyHit(h, origin, l.weapon);
  return { hits, origin, dir };
}

/** Where the nearest pellet stopped, or the end of the reach along `dir`. */
function endOf(raw, origin, dir, reach, roam) {
  let first = null;
  for (const h of raw) if (!first || h.distance < first.distance) first = h;
  if (first) return first.point;
  const stop = Math.min(reach, roam.solidAlong(origin, dir, reach));
  return [origin[0] + dir[0] * stop, origin[1] + dir[1] * stop, origin[2] + dir[2] * stop];
}

/**
 * Where a ray inside an interior first meets a wall, the floor or the ceiling, in the
 * interior's local frame: `{point, distance, normal}` or null within `max`.
 */
export function interiorRay(env, height, ro, rd, max) {
  const step = 0.06;
  for (let t = 0.12; t <= max; t += step) {
    const x = ro[0] + rd[0] * t, y = ro[1] + rd[1] * t, z = ro[2] + rd[2] * t;
    const floor = env.floorAt(x, z);
    if (Number.isFinite(floor) && y <= floor) return { point: [x, floor, z], distance: t, normal: [0, 1, 0] };
    if (y >= height) return { point: [x, height, z], distance: t, normal: [0, -1, 0] };
    if (env.blocked(x, z, 0.02)) {
      // Axis-aligned walls: whichever axis stepping back clears is the wall's facing.
      const bx = x - rd[0] * step, bz = z - rd[2] * step;
      const normal = !env.blocked(bx, z, 0.02) ? [-Math.sign(rd[0]) || 1, 0, 0]
        : !env.blocked(x, bz, 0.02) ? [0, 0, -Math.sign(rd[2]) || 1] : [-rd[0], 0, -rd[2]];
      return { point: [x, y, z], distance: t, normal };
    }
  }
  return null;
}

/**
 * One shot inside an interior (local coordinates; nothing outdoors can be hit). Effects, sound
 * and a 'fire' event with `interior` set, for the interior's own people to react to.
 */
export function shootIndoors(roam, opts = {}) {
  const a = roam.avatar;
  const l = roam.loadout;
  const w = WEAPONS[l.weapon];
  const inside = roam.inside;
  // Aiming turns to the camera; hip fire goes where the avatar faces (the overhead camera's
  // forward is not the player's).
  const heading = opts.dir ? Math.atan2(opts.dir[0], -opts.dir[2]) : roam.aiming ? roam.cam.yaw : a.heading;
  a.heading = heading;
  roam.player.heading = heading;
  const origin = muzzleFrom(a, heading);
  let dir = opts.dir ? [...opts.dir] : aimDir(heading, 0);
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  dir = dir.map((d) => d / len);
  const height = inside.layout?.height ?? 3.2;
  // Rays start at the shoulder, inside the body, so a muzzle pushed through a wall still meets that
  // wall; through the crosshair of the interior's aim camera, or at the person ahead from the hip
  // (interior-fray.js aimCenter), then the sway and the weapon's spread.
  const from = [a.x + Math.cos(heading) * SHOULDER, origin[1], a.z + Math.sin(heading) * SHOULDER];
  const aimed = !opts.dir && inside.fray?.aimCenter ? inside.fray.aimCenter(from, dir, w) : dir;
  const cone = coneNow(roam), sway = cone.sway, spread = (w.spread ?? 0) * cone.scale;
  const pellets = [];
  const n = Math.max(1, Math.floor(w.pellets ?? 1));
  const center = jitter(aimed, sway, roam.rng);
  const reach = Math.min(w.range, 60);
  for (let i = 0; i < n; i++) {
    const rd = jitter(center, spread, roam.rng);
    if (inside.layout) {
      // Walls, doors, furniture, the floor (or pool) and ceiling (interior-combat.js).
      const hit = castInterior(inside.layout, from, rd, reach);
      if (hit && hit.kind !== 'outside') pellets.push({ kind: 'world', id: null, damage: 0, point: hit.point, distance: hit.t, normal: hit.normal,
        material: hit.material, surface: hit.kind, dir: rd });
      else pellets.push({ kind: 'world', id: null, damage: 0, point: from.map((o, k) => o + rd[k] * 250), distance: 250, normal: null, surface: 'outside', dir: rd, miss: true });
    } else {
      const hit = interiorRay(inside.env, height, from, rd, reach);
      if (hit) pellets.push({ kind: 'world', id: null, damage: 0, ...hit, dir: rd });
    }
  }
  const landed = pellets.filter((h) => !h.miss);
  const first = landed.reduce((m, h) => (!m || h.distance < m.distance ? h : m), null);
  const end = first?.point ?? origin.map((o, k) => o + center[k] * 30);
  // pellets: one point per pellet; normals and materials in the same order (null where it left the room).
  roam.emit('fire', { weapon: l.weapon, origin, dir: center, hits: [], t: roam.time, interior: inside.b?.id ?? true, end,
    pellets: pellets.map((h) => h.point), normals: pellets.map((h) => h.normal ?? null), materials: pellets.map((h) => h.material ?? null),
    from, cast: true });
  roam.combatFx.shot({ weapon: l.weapon, origin, dir: center, end, hits: landed, time: roam.time, local: true, aiming: roam.aiming, aim: roam.aimK, crouch: roam.avatar.crouch, device: roam.device, indoor: true });
  return { hits: [], origin, dir: center };
}

const SHOULDER = 0.22; // m right of the spine: where indoor shots are cast from (as interior-fray.js)

/** A direction jittered uniformly within a cone of half-angle `spread`. */
function jitter(d, spread, rng) {
  if (!(spread > 0)) return d;
  const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let ux = d[1] * up[2] - d[2] * up[1], uy = d[2] * up[0] - d[0] * up[2], uz = d[0] * up[1] - d[1] * up[0];
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  const vx = d[1] * uz - d[2] * uy, vy = d[2] * ux - d[0] * uz, vz = d[0] * uy - d[1] * ux;
  const r = Math.sqrt(rng()) * Math.tan(spread), ang = rng() * Math.PI * 2;
  const a = Math.cos(ang) * r, b = Math.sin(ang) * r;
  const out = [d[0] + ux * a + vx * b, d[1] + uy * a + vy * b, d[2] + uz * a + vz * b];
  const l = Math.hypot(out[0], out[1], out[2]) || 1;
  return out.map((x) => x / l);
}

/**
 * Every rendered frame: put the gunfire effects in the player's space (outdoors or the current
 * interior), point the drive-by arm and run the effects. `inside` is roam.inside when drawing an interior.
 */
export function frameGunfire(roam, inside = null) {
  const fx = roam.combatFx;
  if (!fx) return;
  const p = roam.player;
  const l = roam.loadout;
  if (inside) fx.space(`interior:${inside.b?.id ?? ''}`, roam.interiorScene, inside.env.floorAt);
  else fx.space('outdoors', roam.combatGroup, null);
  const weapon = l.weapon !== 'fist' && !l.holstered ? l.weapon : null;
  const people = inside ? roam.interiorPeople : roam.people;
  const onFoot = p.mode === 'foot' || p.mode === 'interior';
  const held = weapon && onFoot && !roam.cam.hideAvatar ? { mesh: people?.parts?.[weapon], index: 0, weapon } : null;
  // Drive-by: the arm and gun out of the window while aiming and briefly after each shot.
  const v = !inside && p.mode === 'vehicle' ? roam.myVehicle() : null;
  let pose = null;
  if (v && weapon && !roam.cam.cockpitActive && !drivebyBlock(v.kind, p.seat ?? 0, weapon)) {
    if (roam.aiming) {
      const aim = seatAim(roam, v);
      pose = { weapon, hand: aim.at.hand, shoulder: aim.at.shoulder, yaw: aim.yaw, pitch: aim.pitch };
    } else if (roam.seatPose?.vehicle === v.id && roam.time - roam.seatPose.at < POSE_HOLD) {
      const aim = seatAim(roam, v, { dir: aimDir(roam.seatPose.yaw, -roam.seatPose.pitch) });
      pose = { weapon, hand: aim.at.hand, shoulder: aim.at.shoulder, yaw: aim.yaw, pitch: aim.pitch };
    }
  }
  fx.driveby(pose);
  fx.frame(roam.time, roam.camera, { cam: roam.cam, held, loadout: l, night: roam.visibleWeather?.night ?? 0,
    reducedMotion: !!roam.reducedMotion?.matches, around: inside ? null : roam.effectLight() });
}

// ---------- where people were hit (flinches: impact-motion.js hitFlinch) ----------

const HIT_MEMORY = 0.6; // seconds a hit is remembered for its flinch

/** Remember where a bullet struck `id`: the part, the bullet's travel and the point. */
export function recordHit(map, id, part, from, point, time) {
  if (!map || !part || !Array.isArray(point) || !Array.isArray(from)) return;
  const dx = point[0] - from[0], dz = point[2] - from[2], l = Math.hypot(dx, dz) || 1;
  map.set(id, { part, dx: dx / l, dz: dz / l, px: point[0], pz: point[2], at: time, age: 0 });
  if (map.size > 64) for (const [k, h] of map) if (time - h.at > HIT_MEMORY) map.delete(k);
}

/** A remembered hit on `id` with its age, while its flinch lasts; else null. */
export function hitFor(map, id, time) {
  const h = map?.get(id);
  if (!h) return null;
  h.age = time - h.at;
  if (h.age > HIT_MEMORY || h.age < 0) { map.delete(id); return null; }
  return h;
}
