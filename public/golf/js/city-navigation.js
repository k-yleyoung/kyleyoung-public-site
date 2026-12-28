// Shortest paths follow the mapped road geometry, with one-way restrictions for driving.
import { drivableStreets } from './drivable-streets.js';

const metres = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const distanceText = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m');
const REUSE_DISTANCE = 18;
const STREET_CORRIDOR = 9;
const canLeaveAtA = from => !from.segment.oneWay || from.t < 1e-7;
const canEnterAtB = to => !to.segment.oneWay || to.t > 1 - 1e-7;
const direct = (from, to) => from.segment === to.segment && (!from.segment.oneWay || from.t <= to.t);
const sameProjection = (a, b) => a && a.segment === b.segment && a.t === b.t;

// Match the near end of the route. A later section can cross the same spot on a different deck.
function streetLocation(street, x, z, horizon = REUSE_DISTANCE * 2) {
  let nearest = null, distance = 0;
  for (let i = 1; i < street.length && distance < horizon; i++) {
    const [ax, az] = street[i - 1], [bx, bz] = street[i];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    const limit = Math.min(1, (horizon - distance) / length);
    const t = Math.max(0, Math.min(limit, ((x - ax) * dx + (z - az) * dz) / (length * length)));
    const gap = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (!nearest || gap < nearest.gap) {
      nearest = { gap, distance: distance + t * length, dx: dx / length, dz: dz / length };
    }
    distance += length;
  }
  return nearest;
}

function leftStreet(journey, x, z, moved) {
  if (moved < 6 || metres(journey.route[0], journey.street[0]) > STREET_CORRIDOR) return false;
  const location = streetLocation(journey.street, x, z);
  return location && location.gap > STREET_CORRIDOR;
}

export function drivingInstruction(journey, x, z, heading, fixedLeg = false) {
  if (!journey) return null;
  // A race keeps a single measured leg until the next gate. Unlike a live
  // route, its origin won't move as the driver approaches the turn.
  const location = streetLocation(journey.street, x, z, fixedLeg ? Infinity : undefined);
  if (!location || location.gap > STREET_CORRIDOR) return null;
  const facing = Math.sin(heading) * location.dx - Math.cos(heading) * location.dz;
  if (facing < -.72 && journey.streetDistance - location.distance > 20) return { kind: 'around' };
  const turn = journey.turns.find(step => step.distance + 1 >= location.distance);
  return turn ? { ...turn, distance: Math.max(0, turn.distance - location.distance) } : null;
}

function streetTurns(street, ways) {
  let distance = 0;
  const turns = [];
  for (let i = 1; i < street.length - 1; i++) {
    const [ax, az] = street[i - 1], [x, z] = street[i], [bx, bz] = street[i + 1];
    const dx = x - ax, dz = z - az, outX = bx - x, outZ = bz - z;
    distance += Math.hypot(dx, dz);
    const incoming = ways[i - 1], outgoing = ways[i];
    // A bend within one road gives no cue, even when the survey split that road at a junction.
    if (incoming === outgoing || (incoming.id != null && incoming.id === outgoing.id)
        || (incoming.name && incoming.name === outgoing.name)) continue;
    const angle = Math.atan2(dx * outZ - dz * outX, dx * outX + dz * outZ);
    if (Math.abs(angle) < Math.PI / 6) continue;
    // Keep the junction and departure bearing with the cue. Cached routes and
    // long race legs can then share the same turn without a second road scan.
    turns.push({ kind: angle > 0 ? 'right' : 'left', street: outgoing.name, distance,
      pos: street[i], heading: Math.atan2(outX, -outZ) });
  }
  return turns;
}

class Frontier {
  items = [];
  push(node, cost) {
    const items = this.items;
    let i = items.length;
    while (i) {
      const parent = (i - 1) >> 1;
      if (items[parent][1] <= cost) break;
      items[i] = items[parent];
      i = parent;
    }
    items[i] = [node, cost];
  }
  pop() {
    const items = this.items,
      first = items[0],
      tail = items.pop();
    if (!items.length) return first;
    let i = 0;
    while (2 * i + 1 < items.length) {
      let child = 2 * i + 1;
      if (child + 1 < items.length && items[child + 1][1] < items[child][1]) child++;
      if (items[child][1] >= tail[1]) break;
      items[i] = items[child];
      i = child;
    }
    items[i] = tail;
    return first;
  }
}

export class CityNavigation {
  constructor(roads = [], { walking = false } = {}) {
    this.walking = walking;
    this.nodes = [];
    this.edges = [];
    this.segments = [];
    const junctions = new Map();
    const vertex = (point, id) => {
      const shared = Number.isInteger(id) && id >= 0;
      if (shared && junctions.has(id)) return junctions.get(id);
      const index = this.nodes.length;
      this.nodes.push(point);
      this.edges.push([]);
      if (shared) junctions.set(id, index);
      return index;
    };
    for (const road of roads) {
      if (!road.pts || road.pts.length < 2) continue;
      const oneWay = !walking && !!road.oneway;
      const way = { id: road.id, name: road.name || '' };
      let a = vertex(road.pts[0], road.a);
      for (let i = 1; i < road.pts.length; i++) {
        if (i < road.pts.length - 1 && metres(road.pts[i], this.nodes[a]) < 0.01) continue;
        const b = vertex(road.pts[i], i === road.pts.length - 1 ? road.b : -1);
        const len = metres(this.nodes[a], this.nodes[b]);
        if (a !== b) {
          this.edges[a].push([b, len, way]);
          if (!oneWay) this.edges[b].push([a, len, way]);
          if (len > 0) this.segments.push({ a, b, len, name: way.name, oneWay, way });
        }
        a = b;
      }
    }
  }

  snap(point, segments = this.segments) {
    let best = null,
      shortest = Infinity;
    for (const segment of segments) {
      const { a, b, len } = segment,
        from = this.nodes[a],
        to = this.nodes[b];
      const dx = to[0] - from[0],
        dz = to[1] - from[1];
      const t = Math.max(
        0,
        Math.min(1, ((point[0] - from[0]) * dx + (point[1] - from[1]) * dz) / (len * len))
      );
      const x = from[0] + dx * t,
        z = from[1] + dz * t,
        d2 = (point[0] - x) ** 2 + (point[1] - z) ** 2;
      if (d2 < shortest) {
        shortest = d2;
        best = { segment, t, pos: [x, z] };
      }
    }
    return best;
  }

  /**
   * The way ahead along the streets from the one nearest (x, z), for `metres`: straight on at most junctions, sometimes
   * into a side street (`turn`: how readily, 0 to 1), never back. `against`: one-way streets do not matter.
   * @returns {{pts: number[][], ways: Set<number>, length: number}} pts from the point on that street on
   */
  ahead(x, z, heading, metresLong, { turn = 0, rng = Math.random, against = false } = {}) {
    const from = this.snap([x, z]);
    if (!from) return null;
    const { segment } = from, a = this.nodes[segment.a], b = this.nodes[segment.b], fx = Math.sin(heading), fz = -Math.cos(heading);
    const along = (b[0] - a[0]) * fx + (b[1] - a[1]) * fz >= 0 || (segment.oneWay && !against);
    let last = along ? segment.a : segment.b, at = along ? segment.b : segment.a;
    const pts = [from.pos], ways = new Set([segment.way.id]);
    let length = 0;
    for (let n = 0; n < 400; n++) {
      const p = this.nodes[at], q = pts.at(-1), leg = metres(p, q);
      if (leg > 0.01) { pts.push(p); length += leg; }
      if (length >= metresLong) break;
      const o = this.nodes[last], len = metres(o, p) || 1, dx = (p[0] - o[0]) / len, dz = (p[1] - o[1]) / len;
      let best = null, most = -Infinity;
      for (const s of this.around(at)) {
        const next = s.a === at ? s.b : s.a;
        if (next === last || next === at || (s.oneWay && s.b === at && !against)) continue;
        const e = this.nodes[next], cos = ((e[0] - p[0]) * dx + (e[1] - p[1]) * dz) / (s.len || 1);
        if (cos < -0.35) continue;
        const score = cos + turn * 3 * rng();
        if (score > most) { most = score; best = [next, s]; }
      }
      if (!best) break;
      last = at;
      [at] = best;
      ways.add(best[1].way.id);
    }
    return { pts, ways, length };
  }

  /** The street segments that meet at a node. */
  around(id) {
    if (!this.touching) {
      this.touching = this.nodes.map(() => []);
      for (const s of this.segments) { this.touching[s.a].push(s); this.touching[s.b].push(s); }
    }
    return this.touching[id];
  }

  between(start, finish) {
    return this.#route(start, finish, this.snap(start), this.snap(finish));
  }

  #search(from, to) {
    const source = from.segment,
      target = to.segment;
    let best = Infinity,
      last = -1;
    const count = this.nodes.length;
    const costs = new Float64Array(count).fill(Infinity);
    const prev = new Int32Array(count).fill(-1);
    const via = [];
    const queue = new Frontier();
    const relax = (id, cost, parent, way) => {
      if (cost >= costs[id]) return;
      costs[id] = cost;
      prev[id] = parent;
      via[id] = way;
      queue.push(id, cost);
    };
    relax(source.b, (1 - from.t) * source.len, -1, source.way);
    if (canLeaveAtA(from)) relax(source.a, from.t * source.len, -1, source.way);
    while (queue.items.length) {
      const [u, cost] = queue.pop();
      if (cost >= best) break;
      if (cost !== costs[u]) continue;
      let tail = Infinity;
      if (u === target.a) tail = to.t * target.len;
      if (u === target.b && canEnterAtB(to))
        tail = Math.min(tail, (1 - to.t) * target.len);
      if (cost + tail < best) {
        best = cost + tail;
        last = u;
      }
      for (const [v, d, way] of this.edges[u]) relax(v, cost + d, u, way);
    }
    if (!Number.isFinite(best)) return null;
    const middle = [];
    for (let id = last; id >= 0; id = prev[id]) middle.push([this.nodes[id], via[id]]);
    // Any node cheaper than best was settled before the search stopped.
    // For the opposite approach, keep just a lower bound on its cost.
    const viaA = last === target.a;
    return { best, middle, last, cost: costs[last], other: Math.min(best, costs[viaA ? target.b : target.a]) };
  }

  #route(start, finish, from, to, cache) {
    if (!from || !to) return null;
    // A legal straight leg is already shortest. Don't allocate a city-sized
    // search for each position of a vehicle moving along the same segment.
    const path = direct(from, to)
      ? { best: Math.abs(to.t - from.t) * from.segment.len, middle: [] }
      : this.#search(from, to);
    if (!path) return null;
    const { best, middle, last } = path;
    const street = [from.pos];
    const streetWays = [];
    middle.reverse();
    middle.push([to.pos, to.segment.way]);
    for (const [point, way] of middle) {
      if (metres(point, street.at(-1)) <= 0.01) continue;
      street.push(point);
      streetWays.push(way);
    }
    if (cache && last != null && street.at(-1) === to.pos) {
      // At an exact junction start, duplicate suppression kept from.pos
      // instead of the node. Verify the shared graph endpoint explicitly.
      const atStart = street.at(-2) === from.pos &&
        ((from.t === 0 && last === from.segment.a) || (from.t === 1 && last === from.segment.b));
      if (atStart || street.at(-2) === this.nodes[last]) {
        cache.approach = { viaA: last === to.segment.a, cost: path.cost, other: path.other };
      }
    }
    return {
      street,
      streetNames: streetWays.map(way => way.name),
      streetDistance: best,
      turns: this.walking ? [] : streetTurns(street, streetWays),
      route: [start, ...street, finish],
      distance: best + metres(start, from.pos) + metres(finish, to.pos),
    };
  }

  // Within r metres the old street can get at most r farther away and
  // a competitor at most r closer. Keep survey order for equal distances.
  #nearby(point, area, center, snap, r) {
    if (area && metres(point, area.center) < r) return area;
    if (metres(point, center) >= r) return null;
    const [x, z] = center;
    const reach = Math.hypot(x - snap.pos[0], z - snap.pos[1]) + 2 * r;
    const segments = this.segments.filter(({ a, b }) => {
      const p = this.nodes[a], q = this.nodes[b];
      return Math.min(p[0], q[0]) <= x + reach && Math.max(p[0], q[0]) >= x - reach &&
        Math.min(p[1], q[1]) <= z + reach && Math.max(p[1], q[1]) >= z - reach;
    });
    return { center, segments };
  }

  // A tracked vehicle can drift a little every frame. If the same approach
  // still wins, only the final straight segment and off-street leg change.
  #movePin(last, destination, to) {
    const { approach, value } = last;
    if (!approach || to.segment !== last.to.segment || to.t === last.to.t || direct(last.from, to)) return null;
    const a = to.t * to.segment.len, b = canEnterAtB(to) ? (1 - to.t) * to.segment.len : Infinity;
    const tail = approach.viaA ? a : b;
    const streetDistance = approach.cost + tail;
    if (tail <= 0.01 || streetDistance >= approach.other + (approach.viaA ? b : a)) return null;
    const street = value.street.slice();
    street[street.length - 1] = to.pos;
    const start = value.route[0], finish = destination.slice();
    const distance = streetDistance + metres(start, street[0]) + metres(finish, to.pos);
    const route = value.route.slice();
    route[route.length - 2] = to.pos;
    route[route.length - 1] = finish;
    last.end = finish;
    last.to = to;
    last.value = { ...value, street, streetDistance, route, distance };
    return last.value;
  }

  directions(x, z, destination, driving = false) {
    const last = this.last;
    const refreshDistance = this.walking ? 4 : REUSE_DISTANCE;
    const sameEnd = last && destination[0] === last.end[0] && destination[1] === last.end[1];
    const moved = last ? Math.hypot(x - last.x, z - last.z) : Infinity;
    let from = moved === 0 ? last.from : null;
    let to = sameEnd ? last.to : null;
    // Candidate lists depend on geometry alone, so a new route can retain
    // them even if its approach changes or the pin becomes unreachable.
    if (!sameEnd && last?.to) {
      last.endArea = this.#nearby(destination, last.endArea, last.end, last.to, REUSE_DISTANCE);
      if (last.endArea) to = this.snap(destination, last.endArea.segments);
    }
    if (moved < refreshDistance && last.from && to) {
      const shifted = !sameEnd || last.end !== last.anchor;
      // Passing a fixed pin on a one-way street can turn a short direct
      // trip into a loop. Only recheck once the driver could have crossed it.
      const mayPassPin = sameEnd && to.segment.oneWay && last.from.segment === to.segment &&
        moved >= Math.abs(to.t - last.from.t) * to.segment.len;
      if (moved && (shifted || !last.value || mayPassPin)) {
        const start = [x, z];
        last.startArea = this.#nearby(start, last.startArea, [last.x, last.z], last.from, refreshDistance);
        from = this.snap(start, last.startArea.segments);
      }
      const sameExit = !from || from === last.from || (from.segment === last.from.segment &&
        canLeaveAtA(from) === canLeaveAtA(last.from) && direct(from, to) === direct(last.from, to));
      // A miss only rules out the same exits and entrances. Moving past
      // the pin on a one-way segment can also open a direct route.
      if (!last.value && sameExit && to.segment === last.to.segment &&
          canEnterAtB(to) === canEnterAtB(last.to) && !direct(from, to)) {
        if (!sameEnd) {
          last.end = destination.slice();
          last.to = to;
        }
        return null;
      }
      // Pin updates must not reset the half-metre budget for a moving
      // player. Measure from the pin used to plan this approach.
      const refresh = moved && shifted && metres(destination, last.anchor) >= 0.5;
      if (last.value && sameExit && !refresh && !(driving && leftStreet(last.value, x, z, moved))) {
        if (sameEnd && (!moved || !from)) return last.value;
        const updated = this.#movePin(last, destination, to);
        if (updated) return updated;
      }
    }
    const start = [x, z], end = destination.slice();
    from ??= this.snap(start);
    to ??= this.snap(end);
    const cache = { x, z, anchor: end, end, from, to,
      startArea: moved < refreshDistance ? last.startArea : null, endArea: last?.endArea };
    // Both access legs can change without changing the street problem.
    // Recheck the actual snaps even when the half-metre refresh was due.
    if (last?.value && sameProjection(from, last.from) && sameProjection(to, last.to)) {
      const route = last.value.route.slice();
      route[0] = start;
      route[route.length - 1] = end;
      const distance = last.value.streetDistance + metres(start, from.pos) + metres(end, to.pos);
      cache.value = { ...last.value, route, distance };
      cache.approach = last.approach;
      cache.anchor = last.anchor;
    } else {
      cache.value = this.#route(start, end, from, to, cache);
    }
    this.last = cache;
    return cache.value;
  }
}

const streets = new WeakMap();
/** The city's drivable streets, worked out once for everything that finds a way along them. */
export function cityStreets(course) {
  let nav = streets.get(course);
  if (!nav) streets.set(course, nav = new CityNavigation(drivableStreets(course.roads)));
  return nav;
}
