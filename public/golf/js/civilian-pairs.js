// Companions walking together. Side by side on open sidewalk; when the walk
// narrows, or someone (a walker or the player) comes the other way through
// the pair's footprint, the trailing partner drops in behind the other and
// they continue single file, then step back alongside once there's room.
// Pure and deterministic: no randomness, state is the per-walker `_file` timer.

export const PAIR_LANE = .49; // each partner's offset from the shared line
export const FILE_GAP = 1.2; // follower's distance behind the leader
export const FILE_HOLD = 1.15; // seconds single file persists after the squeeze clears
export const PAIR_REACH = 2.6; // side-by-side companions further apart than this part ways
export const FILE_REACH = 4.2; // single file tolerates a longer stretch before parting

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Who walks in front once single file. The one already ahead keeps going;
// level partners settle it by id so both agree without coordination.
export function pairLeads(p, q, gap) {
  if (gap > .35) return false;
  if (gap < -.35) return true;
  return p.id < q.id;
}

// Something in the pair's way: a slower or oncoming person within the width
// two people occupy, or no room on the sidewalk for both shoulders.
export function pairSqueezed(crowd, p, q, w, rx, rz, side) {
  const ahead = Math.max(0, Math.min(w.len ?? Infinity, p._s + p._dir * 1.6));
  const at = crowd._at(w, ahead, 0);
  for (const lane of [side, -side]) {
    const x = at.x + at.nx * p._dir * lane, z = at.z + at.nz * p._dir * lane;
    if (crowd._blocked(x, z) || crowd._onStreet(x, z)) return true;
  }
  // p walks `side` from the pair's shared line; measure from that line.
  const near = (o, visitor) => {
    const dx = o.x - p.x, dz = o.z - p.z;
    if (Math.abs((o.y ?? 0) - (p.y ?? 0)) > 1.5) return false;
    const along = dx * rz - dz * rx;
    if (along < .3 || along > 5.5) return false;
    const lateral = dx * rx + dz * rz + side;
    if (Math.abs(lateral) > 1.2) return false;
    if (visitor) return true;
    // Someone strolling the same way at our pace is simply followed.
    const velocity = o.state === 'walk' ? (o.speed ?? 0) * (rz * Math.sin(o.heading) + rx * Math.cos(o.heading)) : 0;
    return velocity < p._pace * .7;
  };
  for (const o of crowd.peds) {
    if (o === p || o === q || o.state === 'down' || o.state === 'gone') continue;
    if (near(o, false)) return true;
  }
  for (const o of crowd._ctx.players) if (o?.onFoot && near(o, true)) return true;
  return false;
}

// Lane (walker-relative, as used by SidewalkFlow) and pace for one partner.
// `gap` is how far the partner is ahead along the walk, `partner` their
// lateral offset in p's frame.
export function pairFormation(p, q, gap, partner, squeezed, h, keepRight) {
  p._file = squeezed ? FILE_HOLD : Math.max(0, (p._file || 0) - h);
  const together = Math.min(p._pace, q._pace);
  const side = p.id < q.id ? PAIR_LANE : -PAIR_LANE;
  if (!(p._file > 0)) {
    // Side by side: match the slower partner, closing gaps gently. Catching
    // up after single file is a little brisker than the usual drift.
    return { lane: side, pace: together + clamp(gap * .48, -.58, gap > .8 ? .32 : .22), file: false };
  }
  if (pairLeads(p, q, gap)) {
    // Ease back a touch so the follower can fall in without a hard stop.
    return { lane: keepRight, pace: together - (gap > -FILE_GAP * .7 ? .12 : 0), file: true };
  }
  return {
    lane: clamp(partner, -.93, .93),
    pace: together + clamp((gap - FILE_GAP) * .9, -.7, .25),
    file: true,
  };
}
