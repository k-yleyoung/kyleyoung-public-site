// How an ordinary home is furnished beyond its main pieces, and where its windows are. Pure: no DOM, no three.js.
// interiors.js places a home's bed, sofa, kitchen and bath; what is added here is marked `extra`, and a home the
// player owns drops it again (home-life.js), because it is furnished by its owner's style instead (home-decor.js).
const GAP = 0.105; // from a wall's middle to the back of what stands against it (interiors.js furnish)

const overlaps = (a, b, m = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;
const within = (r, room) => Math.abs(r.x - room.x) + r.w / 2 <= room.w / 2 - GAP + 1e-6 && Math.abs(r.z - room.z) + r.d / 2 <= room.d / 2 - GAP + 1e-6;
/** 0, 0.3, -0.3, 0.6 … up to `most`. */
const outward = (most, step = 0.3) => { const out = [0]; for (let k = step; k <= most + 1e-6; k += step) out.push(k, -k); return out; };
/** Something len long and depth deep against one wall of a room: `flat` the back (side 1) or front (-1), else the right or left. */
function against(room, [kind, len, depth, h], flat, side, along) {
  const at = side * ((flat ? room.d : room.w) / 2 - GAP - depth / 2);
  return { kind, x: room.x + (flat ? along : at), z: room.z + (flat ? at : along), w: flat ? len : depth, d: flat ? depth : len, h, rot: flat ? (side > 0 ? 0 : Math.PI) : -side * Math.PI / 2 };
}
const WALLS = [[true, 1], [false, -1], [false, 1], [true, -1]];

/** A sofa and a television that face each other across a living room; null when no two walls suit. */
export function facingPair(room, free, sofa, tv) {
  for (const [flat, side] of WALLS) {
    const across = (flat ? room.d : room.w) - 2 * GAP;
    if (across - sofa[2] - tv[2] < 1.5 || across > 6.8) continue;
    for (const along of outward((flat ? room.w : room.d) / 2 - GAP - sofa[1] / 2)) {
      const seat = against(room, sofa, flat, side, along);
      if (!free(seat)) continue;
      for (const o of outward(0.9)) { const set = against(room, tv, flat, -side, along + o); if (free(set)) return [seat, set]; }
    }
  }
  return null;
}

/**
 * How many of a room's doors and pieces somebody walking in by its first door can get to. Walked on a grid with the
 * room a shopper leaves around things, so that a home with everything in it is as easy to cross as a bare one.
 */
function withinReach(room, doors, props) {
  const step = 0.17, body = 0.4, W = room.w - 2 * (body + 0.075), D = room.d - 2 * (body + 0.075), nx = Math.max(1, Math.floor(W / step) + 1), nz = Math.max(1, Math.floor(D / step) + 1);
  const x0 = room.x - (nx - 1) * step / 2, z0 = room.z - (nz - 1) * step / 2, inside = props.filter((p) => overlaps(p, room)), at = new Uint8Array(nx * nz); // 0 free, 1 taken, 2 reached
  const ways = doors.filter((d) => Math.abs(d.x - room.x) < room.w / 2 + 0.05 && Math.abs(d.z - room.z) < room.d / 2 + 0.05);
  if (!ways.length) return 0;
  const range = (mid, half, from, n) => [Math.max(0, Math.ceil((mid - half - from) / step)), Math.min(n - 1, Math.floor((mid + half - from) / step))];
  for (const p of inside) { const [i0, i1] = range(p.x, p.w / 2 + body, x0, nx), [j0, j1] = range(p.z, p.d / 2 + body, z0, nz); for (let j = j0; j <= j1; j++) at.fill(1, i0 + j * nx, Math.max(i0, i1 + 1) + j * nx); }
  const cell = (d) => Math.min(nx - 1, Math.max(0, Math.round((d.x - x0) / step))) + nx * Math.min(nz - 1, Math.max(0, Math.round((d.z - z0) / step)));
  const todo = [cell(ways[0])];
  if (at[todo[0]]) return 0;
  at[todo[0]] = 2;
  while (todo.length) {
    const c = todo.pop(), i = c % nx;
    for (const n of [i + 1 < nx ? c + 1 : -1, i ? c - 1 : -1, c + nx, c - nx]) if (n >= 0 && n < at.length && !at[n]) { at[n] = 2; todo.push(n); }
  }
  const beside = (p, arm) => {
    const [i0, i1] = range(p.x, p.w / 2 + arm, x0, nx), [j0, j1] = range(p.z, p.d / 2 + arm, z0, nz);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (at[i + j * nx] === 2) return true;
    return false;
  };
  const near = (arm) => inside.filter((p) => !p.extra && beside(p, arm)).length;
  return ways.filter((d) => at[cell(d)] === 2).length + near(0.5) + near(0.75);
}

/** What people have around the main pieces: tables, lamps, chairs, a dresser, a plant. Added to `props`. */
export function homeExtras(rooms, doors, props, rng) {
  const keep = doors.map((d) => ({ x: d.x, z: d.z, w: d.h ? 2.1 : 2.3, d: d.h ? 2.3 : 2.1 })), exit = doors.find((d) => d.exit);
  if (exit) keep.push({ x: exit.x, z: exit.z + 1.5, w: 1.1, d: 2.4 });
  const roomOf = (p) => rooms.find((r) => Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2);
  const reach = new Map(rooms.map((r) => [r, withinReach(r, doors, props)]));
  const add = (p, room, gap = 0.06) => {
    if (!room || !within(p, room) || keep.some((k) => overlaps(p, k)) || props.some((q) => overlaps(p, q, gap))) return false;
    props.push({ ...p, extra: true });
    if (withinReach(room, doors, props) >= reach.get(room)) return true;
    props.pop();
    return false;
  };
  /** At (u, v) in a piece's own frame: u along it, v to its back. `turn` is added to its heading. */
  const by = (p, [kind, len, depth, h], u, v, turn = 0) => {
    const c = Math.cos(p.rot), s = Math.sin(p.rot), rot = p.rot + turn, side = Math.abs(Math.sin(rot)) > 0.5;
    return { kind, x: p.x + u * c - v * s, z: p.z + u * s + v * c, w: side ? depth : len, d: side ? len : depth, h, rot };
  };
  const size = (p) => (Math.abs(Math.sin(p.rot)) > 0.5 ? [p.d, p.w] : [p.w, p.d]);
  const somewhere = (room, piece, walls = WALLS) => {
    for (const [flat, side] of walls) {
      const most = (flat ? room.w : room.d) / 2 - GAP - piece[1] / 2;
      if (most < 0) continue;
      for (const along of outward(most)) if (add(against(room, piece, flat, side, along), room, 0.12)) return true;
    }
    return false;
  };
  const corner = (room, piece) => {
    const X = room.w / 2 - GAP - piece[1] / 2 - 0.05, Z = room.d / 2 - GAP - piece[2] / 2 - 0.05;
    for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) if (add({ kind: piece[0], x: room.x + a * X, z: room.z + b * Z, w: piece[1], d: piece[2], h: piece[3], rot: 0 }, room)) return true;
    return false;
  };
  for (const p of [...props]) {
    const [L, D] = size(p), room = roomOf(p);
    if (p.kind === 'sofa') {
      // A flat's sofa has no television of its own: one on the wall it looks at.
      const flat = Math.abs(Math.cos(p.rot)) > 0.5, side = Math.round(flat ? Math.cos(p.rot) : -Math.sin(p.rot)), across = (flat ? room.d : room.w) - 2 * GAP;
      if (across < 6.8 && !props.some((q) => q.kind === 'tv' && roomOf(q) === room)) for (const o of outward(0.9)) if (add(against(room, ['tv', 1.2, 0.4, 1.0], flat, -side, (flat ? p.x - room.x : p.z - room.z) + o), room)) break;
      for (const len of [1.15, 0.9]) if (add(by(p, ['coffee-table', len, 0.52, 0.42], 0, -(D / 2 + 0.42 + 0.26)), room, 0.3)) break;
      const s = rng() < 0.5 ? 1 : -1;
      for (const k of [s, -s]) if (add(by(p, ['lamp-table', 0.48, 0.48, 1.2], k * (L / 2 + 0.32), D / 2 - 0.28), room, 0.02)) break;
      for (const k of [-s, s]) if (add(by(p, ['armchair', 0.88, 0.88, 0.86], k * (L / 2 + 0.55), -(D / 2 + 0.75), k * Math.PI / 2), room, 0.2)) break;
    } else if (p.kind === 'table' && room?.name !== 'office') {
      const sides = L >= 1 ? [-L / 4, L / 4] : [0];
      for (const k of [-1, 1]) for (const u of sides) add(by(p, ['dining-chair', 0.44, 0.46, 0.92], u, k * (D / 2 + 0.2), k > 0 ? 0 : Math.PI), room, -0.05);
    } else if (p.kind === 'bed') {
      const has = props.find((q) => q.kind === 'nightstand' && roomOf(q) === room);
      const taken = has ? Math.sign((has.x - p.x) * Math.cos(p.rot) + (has.z - p.z) * Math.sin(p.rot)) : 0;
      for (const k of [1, -1]) if (k !== taken) add(by(p, ['nightstand', 0.46, 0.4, 0.58], k * (L / 2 + 0.31), D / 2 - 0.22), room, 0.02);
    }
  }
  for (const room of rooms) {
    const living = room.name === 'living room' || room.name === 'flat';
    const roomy = room.w * room.d > 42;
    if (living) { if (room.w * room.d > 12) somewhere(room, ['shelf', 1.05, 0.34, 1.85]); if (roomy) { somewhere(room, ['armchair', 0.88, 0.88, 0.86]); corner(room, ['plant', 0.5, 0.5, 1.25]); } if (rng() < 0.75) corner(room, ['plant', 0.5, 0.5, 1.25]); corner(room, ['floor-lamp', 0.4, 0.4, 1.7]); }
    if (room.name === 'bedroom' || room.name === 'flat') { somewhere(room, ['dresser', 1.25, 0.48, 0.86], [[true, -1], [false, 1], [false, -1], [true, 1]]); corner(room, ['hamper', 0.42, 0.4, 0.62]); }
    if (room.name === 'kitchen' || room.name === 'flat') { corner(room, ['trash', 0.34, 0.34, 0.64]); if (room.w * room.d > 15) somewhere(room, ['hutch', 1.15, 0.42, 1.95]); }
  }
  return props;
}

/** How high a piece hides the wall behind it. */
const TOP = { 'kitchen-counter': 2.2, tv: 1.4, vanity: 1.8, tub: 2, bed: 0.85, dresser: 1.75, sofa: 0.8 };
const WINDOW = { living: { w: 1.0, sill: 0.8 }, bed: { w: 0.95, sill: 0.86 }, kitchen: { w: 0.9, sill: 1.12 }, bath: { w: 0.56, sill: 1.38 } };
const HEAD = 2.1;

/**
 * A home's windows, on every outside wall, clear of the door and of tall furniture. Everything is in the frame
 * place-view.js draws in (front wall at -z), `A` wide and `B` deep.
 * @returns {{x, z, tx, tz, fx, fz, w, sill, head, room}[]} as interior-lights.js storefront, with the room's use and number
 */
export function homeWindows(rooms, doors, props, A, B) {
  const out = [], exit = doors.find((d) => d.exit);
  for (const [at, room] of rooms.entries()) {
    const use = /living|flat|dining/.test(room.name) ? 'living' : /bed/.test(room.name) ? 'bed' : /kitchen/.test(room.name) ? 'kitchen' : /bath/.test(room.name) ? 'bath' : null;
    if (!use) continue;
    const { w: usual, sill } = WINDOW[use];
    for (const [flat, side] of [[true, -1], [true, 1], [false, -1], [false, 1]]) {
      const edge = (flat ? room.z : room.x) + side * (flat ? room.d : room.w) / 2;
      if (Math.abs(edge - side * (flat ? B : A) / 2) > 0.06) continue; // an inside wall
      const len = flat ? room.w : room.d, big = use === 'living' && flat && side < 0 && len > 4.6, n = big ? 1 : use === 'bath' ? 1 : Math.min(3, Math.max(len > 1.7 ? 1 : 0, Math.floor((len - 0.6) / 2.3)));
      const mid = flat ? room.x : room.z, made = [];
      const clear = (u, w) => Math.abs(u) + w / 2 < len / 2 - 0.28 && !made.some((v) => Math.abs(v - u) < w + 0.35)
        && !(exit && flat && side < 0 && Math.abs(exit.x - mid - u) < w / 2 + (exit.width ?? 1.2) / 2 + 0.18)
        && !props.some((p) => (TOP[p.kind] ?? p.h) > sill + 0.02 && Math.abs((flat ? p.z : p.x) - edge) < (flat ? p.d : p.w) / 2 + 0.35 && Math.abs((flat ? p.x : p.z) - mid - u) < (flat ? p.w : p.d) / 2 + w / 2 + 0.04);
      for (let i = 0; i < n; i++) for (const w of big ? [1.9, usual, 0.7] : [usual, 0.7].filter((v, k) => !k || v < usual)) {
        const u = outward(big ? len / 2 : len / n / 2, 0.25).map((o) => (i + 0.5 - n / 2) * len / n + o).find((v) => clear(v, w));
        if (u === undefined) continue;
        made.push(u);
        out.push({ x: flat ? mid + u : edge, z: flat ? edge : mid + u, tx: flat ? 1 : 0, tz: flat ? 0 : 1, fx: flat ? 0 : -side, fz: flat ? -side : 0, w, sill, head: HEAD, room: use, at });
        break;
      }
    }
  }
  return out;
}
