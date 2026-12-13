// Who is inside an ordinary shop, office, restaurant or workshop when nobody else is drawn there:
// a clerk behind the main counter (keeping the till where the store has a register) and a few
// adult customers browsing the shelves or waiting at the counter. Browsers get a short route to a
// shelf or two nearby, to drift between. Positions are deterministic per building and
// always clear of furniture. The photographed venues, the supercenter, the resale
// shop, the clubs and the rink draw their own people (shop-visitors.js, night-patrons.js,
// rink-session.js), and homes stay private, so they get none.
// Pure module: no DOM, no three.js, no clock.

const COUNTERS = new Set(['counter', 'sales-desk', 'parts-counter', 'service counter', 'bar-counter', 'depot-counter',
  'library-desk', 'curved circulation desk', 'order-pass', 'bar', 'pie-counter', 'bakery-case', 'display-case']);
const BROWSE = new Set(['shelf', 'rack', 'retail-shelf', 'display-case', 'shoe-wall', 'dress-rail', 'guide-rack', 'record-crate',
  'flower-stand', 'tire-display', 'book shelving', 'library-stack', 'bakery-case', 'fridge', 'listing-board', 'house-models',
  'golf-merchandise-rack', 'weight-rack', 'tool-bench', 'fabric-samples', 'display island', 'gift table', 'book-table']);
const OPEN_KINDS = new Set(['commercial', 'industrial', 'civic']);
const STAFF_TINTS = [0x2d5f8a, 0x8a3b32, 0x2f6a4c, 0x3b3f47, 0x7a5a2e];

/** Deterministic 0..1 sequence for a building. */
function seeded(seed) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/** Interiors that get generic occupants. */
export function wantsOccupants(layout) {
  if (!layout || layout.nightclub || layout.rink || layout.roller || layout.kingdom || layout.boji || layout.seasons) return false;
  if (layout.venue === 'supercenter' || layout.profile === 'ridge-rail-armory') return false;
  return OPEN_KINDS.has(layout.kind);
}

/** The point and facing just off one side of a prop: side +1 is its front (the way it faces). */
function besideProp(p, side, gap) {
  const fx = Math.sin(p.rot ?? 0), fz = -Math.cos(p.rot ?? 0);
  const depth = (Math.abs(fx) * p.w + Math.abs(fz) * p.d) / 2;
  const r = depth + gap;
  return [p.x + fx * r * side, p.z + fz * r * side];
}

/** The cells of the floor a person can walk to from the entrance (a breadth-first fill). */
function walkable(layout, blocked, entry, cell = 0.4, radius = 0.28) {
  const [W, D] = layout.size ?? [8, 8];
  const nx = Math.max(1, Math.ceil(W / cell)), nz = Math.max(1, Math.ceil(D / cell));
  const seen = new Uint8Array(nx * nz);
  const at = (x, z) => {
    const i = Math.floor((x + W / 2) / cell), j = Math.floor((z + D / 2) / cell);
    return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i;
  };
  const centre = (k) => [(k % nx + 0.5) * cell - W / 2, (Math.floor(k / nx) + 0.5) * cell - D / 2];
  // Start from the free cell nearest the doorway.
  let start = -1, best = Infinity;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, [x, z] = centre(k), d = Math.hypot(x - entry[0], z - entry[1]);
    if (d < best && d < 2.5 && !blocked(x, z, radius)) { best = d; start = k; }
  }
  if (start < 0) return () => true; // no way to tell: trust the blocked test alone
  const queue = [start];
  seen[start] = 1;
  for (let h = 0; h < queue.length; h++) {
    const k = queue[h], i = k % nx, j = (k - i) / nx;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = b * nx + a;
      if (seen[n]) continue;
      const [x, z] = centre(n);
      if (blocked(x, z, radius)) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  return (x, z) => {
    const k = at(x, z);
    if (k < 0) return false;
    if (seen[k]) return true;
    // A spot right beside furniture can sit in a cell whose centre is blocked: ask its neighbours.
    const i = k % nx, j = (k - i) / nx;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < nx && b < nz && seen[b * nx + a]) return true;
    }
    return false;
  };
}

/** Room for a person all the way along a straight walk. */
function clearWalk(blocked, a, b, radius = 0.3) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1));
  for (let i = 1; i < n; i++) if (blocked(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, radius)) return false;
  return true;
}

/** Nothing but open floor between two points (furniture `except` aside): no wall between a clerk and the counter. */
function openBetween(blocked, a, b, except = null) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08));
  for (let i = 1; i < n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n;
    if (except && Math.abs((x - except.x) * Math.cos(except.rot ?? 0) + (z - except.z) * Math.sin(except.rot ?? 0)) < except.w / 2
      && Math.abs(-(x - except.x) * Math.sin(except.rot ?? 0) + (z - except.z) * Math.cos(except.rot ?? 0)) < except.d / 2) continue;
    if (blocked(x, z, 0)) return false;
  }
  return true;
}

/**
 * Generic occupants for a layout. `blocked(x, z, r)` is interiors.js interiorEnv(layout).blocked;
 * `checkout` the store's checkout ({x, z, counter}) when it has one; `seed` the building id.
 * @returns {Array<{id, role, x, z, heading, till?, counter?, look, tint?, anim, route?: number[][]}>}
 *   route: [x, z, heading] browsing spots nearby (the first is where they start)
 */
export function genericOccupants(layout, blocked, { checkout = null, seed = 0, limit = 4 } = {}) {
  if (!wantsOccupants(layout) || typeof blocked !== 'function') return [];
  const rng = seeded((seed >>> 0) || (layout.id ?? 1));
  const exit = (layout.doors ?? []).find((d) => d.exit);
  const entry = layout.entry ?? [exit?.x ?? 0, exit?.z ?? 0];
  const out = [];
  const taken = [];
  const reach = walkable(layout, blocked, entry);
  const free = (x, z, r = 0.34) => Number.isFinite(x) && Number.isFinite(z) && !blocked(x, z, r) && reach(x, z)
    && Math.hypot(x - entry[0], z - entry[1]) > 2.2 && taken.every(([a, b]) => Math.hypot(a - x, b - z) > 1.1);
  const base = 9100 + ((seed >>> 0) % 997) * 8;
  const look = () => [Math.floor(rng() * 6), Math.floor(rng() * 10), Math.floor(rng() * 6), Math.floor(rng() * 25)];
  // The clerk: behind the checkout counter, else the counter nearest the entrance.
  const counters = layout.props.filter((p) => COUNTERS.has(p.kind));
  counters.sort((a, b) => Math.hypot(a.x - entry[0], a.z - entry[1]) - Math.hypot(b.x - entry[0], b.z - entry[1]));
  const desk = checkout?.counter ?? counters[0] ?? null;
  if (desk) {
    // Behind it, facing the customers; where the counter stands against a wall, at one end of it.
    const rot = desk.rot ?? 0, fx = Math.sin(rot), fz = -Math.cos(rot), rx = Math.cos(rot), rz = Math.sin(rot);
    const spots = [0.42, 0.55, 0.7].map((gap) => {
      const [x, z] = besideProp(desk, -1, gap);
      return { x, z, heading: rot, from: [desk.x, desk.z] };
    });
    for (const [out, ahead] of [[0.42, 0.1], [0.42, 0.3], [0.6, 0.2]]) for (const side of [1, -1]) {
      const r = desk.w / 2 + out;
      spots.push({ x: desk.x + rx * r * side + fx * ahead, z: desk.z + rz * r * side + fz * ahead,
        heading: Math.atan2(-rx * side + fx, rz * side - fz), from: [desk.x + rx * (desk.w / 2 - 0.1) * side, desk.z + rz * (desk.w / 2 - 0.1) * side] });
    }
    for (const { x, z, heading, from } of spots) {
      if (!free(x, z, 0.3) || !openBetween(blocked, from, [x, z], desk)) continue;
      out.push({ id: base, role: 'staff', x, z, heading, counter: true, till: !!checkout,
        look: look(), tint: STAFF_TINTS[Math.floor(rng() * STAFF_TINTS.length)], anim: 'chat' });
      taken.push([x, z]);
      break;
    }
  }
  // A worker in a workshop or warehouse without a counter.
  if (!out.length && layout.kind === 'industrial') {
    const bench = layout.props.find((p) => p.kind === 'tool-bench' || p.kind === 'rack' || p.kind === 'shelf');
    if (bench) {
      const [x, z] = besideProp(bench, 1, 0.55);
      if (free(x, z)) { out.push({ id: base, role: 'staff', x, z, heading: (bench.rot ?? 0) + Math.PI, look: look(), tint: 0x5b5f66, anim: 'browse' }); taken.push([x, z]); }
    }
  }
  // Customers: one waiting at the counter, the rest browsing.
  const [W, D] = layout.size ?? [8, 8];
  const room = Math.max(1, Math.min(limit - out.length, Math.round((W * D) / 60)));
  let n = 0;
  if (desk && out.length && n < room && rng() < 0.75) {
    const [x, z] = besideProp(desk, 1, 0.75);
    const off = (rng() - 0.5) * Math.min(1.2, desk.w * 0.4);
    const cx = x + Math.cos(desk.rot ?? 0) * off, cz = z + Math.sin(desk.rot ?? 0) * off;
    if (free(cx, cz) && !(checkout && Math.hypot(cx - checkout.x, cz - checkout.z) < 1.2)) {
      out.push({ id: base + 1, role: 'patron', x: cx, z: cz, heading: (desk.rot ?? 0) + Math.PI, look: look(), anim: 'idle' });
      taken.push([cx, cz]);
      n++;
    }
  }
  const fixtures = layout.props.filter((p) => BROWSE.has(p.kind) && p !== desk);
  for (let tries = 0; tries < 24 && n < room && fixtures.length; tries++) {
    const p = fixtures[Math.floor(rng() * fixtures.length)];
    const side = rng() < 0.5 ? 1 : -1;
    const [x, z] = besideProp(p, side, 0.55);
    const along = (rng() - 0.5) * Math.max(0, Math.max(p.w, p.d) - 0.8);
    const ax = Math.abs(Math.cos(p.rot ?? 0)) > 0.5 ? along : 0, az = ax ? 0 : along;
    const px = x + ax, pz = z + az;
    if (!free(px, pz)) continue;
    const heading = Math.atan2(p.x + ax - px, pz - (p.z + az));
    const route = [[px, pz, heading]];
    // A shelf or two nearby to drift on to, each a straight walk from the last.
    const near = [];
    for (const f of fixtures) for (const sd of [1, -1]) {
      const [fx, fz] = besideProp(f, sd, 0.55);
      near.push([fx, fz, Math.atan2(f.x - fx, fz - f.z), Math.hypot(fx - px, fz - pz)]);
    }
    near.sort((u, v) => u[3] - v[3]);
    for (const [sx, sz, h, d] of near) {
      if (route.length >= 3) break;
      const last = route[route.length - 1];
      const step = Math.hypot(sx - last[0], sz - last[1]);
      if (d < 0.9 || step < 0.9 || step > 6 || !free(sx, sz) || route.some(([u, v]) => Math.hypot(u - sx, v - sz) < 0.9)
        || !clearWalk(blocked, last, [sx, sz])) continue;
      route.push([sx, sz, h]);
    }
    out.push({ id: base + 2 + n, role: 'patron', x: px, z: pz, heading, look: look(), anim: 'browse', ...(route.length > 1 ? { route } : {}) });
    for (const [u, v] of route) taken.push([u, v]);
    n++;
  }
  return out;
}
