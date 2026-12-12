// Skate-O-Rama skating rules: pure math, no three.js, so node tests can import it directly.
export const GLIDE = { push: 1.7, coast: .32, brake: 3.2, turn: 2.4, max: 1, margin: .45 };

/** Clear skating oval inside the rink boards (long axis runs north-south). */
export function rinkOval(rink, inset = 1.5) {
  const cx = (rink.x0 + rink.x1) / 2, cz = (rink.z0 + rink.z1) / 2;
  return { cx, cz, ax: Math.max(1, (rink.x1 - rink.x0) / 2 - inset), az: Math.max(1, (rink.z1 - rink.z0) / 2 - inset) };
}

/** True on the maple floor north of the rental-strip half wall. */
export function onRink(x, z, layout) {
  const r = layout.rink, bz = layout.roller?.barrierZ ?? r.z1 + .6;
  return x > r.x0 - GLIDE.margin && x < r.x1 + GLIDE.margin && z > r.z0 - GLIDE.margin && z < bz;
}

/**
 * Advance glide momentum m = {x, z} (move-vector units, 0..1) toward the stick.
 * Pushing builds speed slowly; releasing coasts with low rolling friction; brake or a
 * reversed stick stops quickly (a T-stop).
 */
export function glide(m, move, brake, dt) {
  const mx = move?.[0] ?? 0, mz = move?.[1] ?? 0, ml = Math.hypot(mx, mz);
  const sp = Math.hypot(m.x, m.z);
  const against = sp > .05 && ml > .1 && (mx * m.x + mz * m.z) / (sp * ml) < -.35;
  if (brake || against) {
    const k = Math.max(0, 1 - GLIDE.brake * dt);
    m.x *= k; m.z *= k;
  } else if (ml > .05) {
    const k = Math.min(1, GLIDE.push * dt);
    m.x += (mx - m.x) * k; m.z += (mz - m.z) * k;
  } else {
    const k = Math.max(0, 1 - GLIDE.coast * dt);
    m.x *= k; m.z *= k;
  }
  const s = Math.hypot(m.x, m.z);
  if (s > GLIDE.max) { m.x *= GLIDE.max / s; m.z *= GLIDE.max / s; }
  if (s < .012 && ml < .05) m.x = m.z = 0;
  return m;
}

/**
 * Lap counter: accumulate angle around the oval centre; a full 2π in one direction is a lap.
 * Reversing direction (net turn flips sign) or leaving the rink resets the attempt.
 */
export function lapStep(lap, oval, x, z, now) {
  // A turn around the centre spot is not a circuit of the rink.
  const radius = Math.hypot((x-oval.cx)/oval.ax, (z-oval.cz)/oval.az);
  if (radius < .6 || radius > 1.55) { resetLap(lap); return null; }
  const ang = Math.atan2((z - oval.cz) / oval.az, (x - oval.cx) / oval.ax);
  if (lap.ang == null) { lap.ang = ang; lap.sum = 0; lap.start = now; return null; }
  let d = ang - lap.ang;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  lap.ang = ang;
  if (lap.sum && Math.sign(d) && Math.sign(d) !== Math.sign(lap.sum) && Math.abs(d) > .002) {
    lap.sum = d; lap.start = now; return null;
  }
  lap.sum += d;
  if (Math.abs(lap.sum) + 1e-8 < Math.PI * 2) return null;
  const time = now - lap.start;
  lap.sum -= Math.sign(lap.sum) * Math.PI * 2;
  lap.start = now;
  const best = !(lap.best <= time);
  if (best) lap.best = time;
  lap.laps = (lap.laps | 0) + 1;
  return { time, best, laps: lap.laps };
}

export function resetLap(lap) { lap.ang = null; lap.sum = 0; }

/** NPC skater k of n on the oval: counter-clockwise from above, own lane and pace. */
export function skaterAt(oval, k, t) {
  const lane = [0, .55, -.45, .9, .25][k % 5], pace = [.21, .2, .24, .19, .2][k % 5];
  const th = k * 1.37 - t * pace;                    // decreasing angle = CCW seen from +y in x/z
  const ax = oval.ax + lane, az = oval.az + lane;
  const x = oval.cx + ax * Math.cos(th), z = oval.cz + az * Math.sin(th);
  const dx = ax * Math.sin(th), dz = -az * Math.cos(th);  // d/dθ · (-1)
  const speed = pace * Math.hypot(dx, dz);
  return { x, z, heading: Math.atan2(dx, -dz), speed, lean: -Math.min(.25, speed * speed / (9.8 * Math.min(ax, az))) };
}
