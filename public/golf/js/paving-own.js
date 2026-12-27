// One drive, one walk. Many houses matched to a photo have a drive or front walk of their own, laid from the door or the
// garage straight to the street; the aerial shows the real one a metre or more beside it. Drawn both, they made a drive half
// as wide again, or two walks side by side. The house's own one then takes the traced line from the street, and its width,
// and ends where it always did: at its door.
const BESIDE = 4.6; // from centre line to centre line, on average
const GAP = 1.2; // between the edges of two drives: further apart, the lawn between them is real
const ALONG = .6; // of the shorter one has the other at its side
const REACH = 6, STEP = .5, SAME_WAY = .9;
const STRAIGHT_ON = 3, SQUARE = .9; // metres: a drive is carried on so far to its garage; the last of a walk or drive runs square to the door

const length = path => path.reduce((sum, [x, z], i) => (i ? sum + Math.hypot(x - path[i - 1][0], z - path[i - 1][1]) : 0), 0);
/** The place `s` metres along a path. */
function placeAt(path, s) {
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az);
    if (s <= l || i === path.length - 1) { const t = l ? Math.min(1, s / l) : 0; return [ax + (bx - ax) * t, az + (bz - az) * t]; }
    s -= l;
  }
  return path[0];
}
/** The nearest place of a path: how far off, how far along, and which way the path runs there. */
function nearest(path, x, z) {
  let best = { r: Infinity }, along = 0;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], dx = path[i][0] - ax, dz = path[i][1] - az, l = Math.hypot(dx, dz);
    if (!l) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), r = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (r < best.r) best = { r, s: along + l * t, dx: dx / l, dz: dz / l };
    along += l;
  }
  return best;
}
/** How much of `a` has `b` at its side, running the same way, and how far off on average. */
function sideBySide(a, b) {
  const total = length(a), n = Math.max(2, Math.round(total / STEP));
  let hits = 0, off = 0;
  for (let i = 0; i < n; i++) {
    const s = (i + .5) * total / n, [x, z] = placeAt(a, s), here = nearest(a, x, z), there = nearest(b, x, z);
    if (there.r > REACH || Math.abs(here.dx * there.dx + here.dz * there.dz) < SAME_WAY) continue;
    hits++; off += there.r;
  }
  return { share: hits / n, off: hits ? off / hits : Infinity };
}
/** A bend of more than 70 degrees: no drive or walk turns so, the two are not the same after all. */
const sharp = (a, b, c) => { const [u, v, x, z] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]]; return u * x + v * z < .34 * Math.hypot(u, v) * Math.hypot(x, z); };
const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length;

/** Whether a traced strip and a house's own piece are the same drive or walk; how far apart they lie, or null. */
export function samePiece(use, traced, own) {
  const [a, b] = [sideBySide(traced.path, own.path), sideBySide(own.path, traced.path)], { off } = a.share >= b.share ? a : b;
  if (Math.max(a.share, b.share) < ALONG || off > BESIDE) return null;
  return use === 'drive' && off - (mean(traced.widths) + mean(own.widths)) / 2 > GAP ? null : off;
}

/** The own piece on the traced line: from the street along `traced`, then over to its own end at the door. `turned`: it was laid from the door. */
export function onTracedLine(use, traced, own) {
  const line = traced.path, first = line[0], last = line.at(-1), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const turned = use === 'walk' && far(own.path[0], first) + far(own.path.at(-1), last) > far(own.path[0], last) + far(own.path.at(-1), first);
  const path = turned ? own.path.slice().reverse() : own.path, widths = turned ? own.widths.slice().reverse() : own.widths, door = path.at(-1);
  // Where the traced line comes past the door, or its end; and the place of the own line beside that.
  const until = nearest(line, ...door).s, beside = nearest(path, ...placeAt(line, until)), whole = length(path), left = whole - beside.s;
  const out = [], wide = [];
  const put = (p, w) => { if (!out.length || far(out.at(-1), p) > .3) { out.push(p); wide.push(w); } };
  const follow = stop => { let along = 0; line.forEach((p, i) => { if (i) along += far(p, line[i - 1]); if (!i || along < stop - .3) put(p, traced.widths[i]); }); put(placeAt(line, stop), traced.widths.at(-1)); };
  const [ux, uz] = [last[0] - line.at(-2)[0], last[1] - line.at(-2)[1]].map(v => v / far(last, line.at(-2)));
  const ahead = (door[0] - last[0]) * ux + (door[1] - last[1]) * uz, aside = Math.abs((door[0] - last[0]) * uz - (door[1] - last[1]) * ux);
  if (use === 'drive' && ahead < STRAIGHT_ON && aside < traced.widths.at(-1) / 2) { // the garage stands at the end of the drive: straight on
    follow(until);
    if (ahead > 0) { out.pop(); const w = wide.pop(); put([last[0] + ux * ahead, last[1] + uz * ahead], w); }
    return { spec: { ...own, path: out, widths: wide }, turned };
  }
  // Else over to the own line, and along it: at least the last metre, so that it ends square to the door.
  const over = Math.max(1.2, 1.2 * beside.r), meet = Math.min(beside.s + over, whole - SQUARE);
  follow(Math.max(until - Math.max(0, over - (meet - beside.s)), until * .4));
  if (meet > 0) put(placeAt(path, meet), widths.at(-1));
  let along = 0;
  path.forEach((p, i) => { if (i) along += far(p, path[i - 1]); if (i && i < path.length - 1 && along > meet + .3) put(p, widths[i]); });
  while (out.length > 1 && far(out.at(-1), door) <= .3) { out.pop(); wide.pop(); }
  out.push(door); wide.push(widths.at(-1));
  if (out.length > 12 || out.some((p, i) => i > 0 && i < out.length - 1 && sharp(out[i - 1], p, out[i + 1]))) return null;
  return { spec: { ...own, path: out, widths: wide }, turned };
}

const alike = (s, t) => s.path.length === t.path.length && s.path.every(([x, z], i) => x === t.path[i][0] && z === t.path[i][1]);
/** The drives or front walks a house has of its own. */
export const ownOf = (b, use) => (use === 'drive' ? b.driveways ?? [b.driveway] : [...(b.entryWalks ?? []), b.entryWalk]).filter((s, i, all) => all.findIndex(t => t?.path && s?.path && alike(s, t)) === i && s?.path?.length > 1 && Array.isArray(s.widths) && s.streetEntrance !== false && !s.branches?.length);
/** The building with one of its own drives or walks put in another's place, or taken out. */
export function withPiece(b, use, old, spec) {
  const [one, many] = use === 'drive' ? ['driveway', 'driveways'] : ['entryWalk', 'entryWalks'], same = s => !!s?.path && alike(s, old);
  const next = { ...b };
  if (b[many]) next[many] = b[many].flatMap(s => (same(s) ? spec ? [spec] : [] : [s]));
  if (b[one] && same(b[one])) { if (spec) next[one] = spec; else delete next[one]; }
  return next;
}

export const reversed = spec => ({ ...spec, path: spec.path.slice().reverse(), widths: spec.widths.slice().reverse() });

/** Whether two walks of a house are one, cut where the sidewalk crosses it. */
const inLine = (a, b) => b.path.every(([x, z]) => { const [p, q] = [a.path[0], a.path.at(-1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return Math.abs((x - p[0]) * (q[1] - p[1]) - (z - p[1]) * (q[0] - p[0])) < .5 * l; });

/**
 * Pairs of a traced strip that has no owner and a house's own piece, the closest first; each is used once. `rest` are
 * further pieces of the same walk, which the traced line replaces too.
 */
export function ownPieces(buildings, strips) {
  const box = path => [Math.min(...path.map(p => p[0])), Math.min(...path.map(p => p[1])), Math.max(...path.map(p => p[0])), Math.max(...path.map(p => p[1]))];
  const pieces = { drive: [], walk: [] }, pairs = [];
  buildings.forEach((b, index) => { for (const use of ['drive', 'walk']) for (const spec of ownOf(b, use)) pieces[use].push({ index, spec, box: box(spec.path) }); });
  strips.forEach((strip, i) => {
    if (strip.house !== undefined) return;
    const [a, b, c, d] = box(strip.spec.path);
    for (const piece of pieces[strip.use]) {
      const [e, f, g, h] = piece.box;
      if (e > c + REACH || g < a - REACH || f > d + REACH || h < b - REACH) continue;
      const off = samePiece(strip.use, strip.spec, piece.spec);
      if (off !== null) pairs.push({ i, piece, off });
    }
  });
  const taken = new Set();
  return pairs.sort((p, q) => p.off - q.off).filter(({ i, piece }) => !taken.has(i) && !taken.has(piece) && taken.add(i) && taken.add(piece)).map(({ i, piece }) => {
    const street = strips[i].spec.path[0], far = ({ spec }) => Math.max(...spec.path.map(([x, z]) => Math.hypot(x - street[0], z - street[1])));
    const parts = strips[i].use === 'walk' ? pairs.filter(p => p.i === i && p.piece.index === piece.index && (p.piece === piece || (!taken.has(p.piece) && inLine(piece.spec, p.piece.spec)))).map(p => p.piece) : [piece];
    parts.sort((p, q) => far(q) - far(p)).forEach(p => taken.add(p));
    return { i, index: piece.index, spec: parts[0].spec, rest: parts.slice(1).map(p => p.spec) };
  });
}
