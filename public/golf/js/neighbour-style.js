// Plausible finishes for the buildings that no street photo shows. Each one borrows its walls, paint, porch,
// openings and chimney from photo-matched buildings near it of a similar size and shape, and from the town-wide
// pool of that size where matched neighbours are few. The result goes in `b.likely`; houses.js reads it beneath
// `b.style`, so a measured or photographed value always wins. Everything is drawn from the building id: every
// player and every load gets the same town. Loading (likelyStyles) notes who is matched, measures how common each trait
// is among the matched homes of each district, and allots it to that share of the unseen homes there, so the shares
// follow the photos as more homes are matched. The rest of a finish is worked out when its mesh first asks for it.
const REACH = 240, CELL = 120, KEEP = 20, SPAN = 128;
const slot = v => clamp(Math.floor(v / CELL) + 48, 2, SPAN - 3);
const HOUSE = 0, YARD = 1, WORKS = 2, SHOP = 3, HALL = 4;
const POOL = { house: HOUSE, garage: YARD, shed: YARD, industrial: WORKS, commercial: SHOP, school: HALL, church: HALL, civic: HALL, hospital: HALL };
const WALLS = { siding: 'siding', wood: 'wood', board: 'wood', brick: 'brick', 'variegated-brick': 'brick', stone: 'stone', metal: 'metal',
  stucco: 'stucco', block: 'block' };
const hex = c => typeof c === 'string' && c.length === 7 && c.charCodeAt(0) === 35;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 0 to 1 from a building id and a purpose. */
function chance(id, salt) {
  let h = Math.imul(id ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ h >>> 15, 0xc2b2ae35);
  h = Math.imul(h ^ h >>> 13, 0x27d4eb2f);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

function rgb(colour) {
  const n = parseInt(colour.slice(1), 16);
  return [n >> 16, n >> 8 & 255, n & 255];
}
/** Two houses painted from the same can still weather apart: a shade of up to 3 percent. */
function weathered(colour, id) {
  const k = 1 + (chance(id, 9) - .5) * .06;
  const aged = '#' + rgb(colour).map(v => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('');
  return white(aged) === white(colour) ? aged : colour;
}
/** White or nearly so: light, with hardly any hue. */
function white(colour) {
  const n = parseInt(colour.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, high = Math.max(r, g, b), low = Math.min(r, g, b);
  return high + low > 438 && high - low < 26;
}

/** Size and shape, in the building's own frame when its front is known. */
function shapeOf(b) {
  const poly = b.poly, n = poly.length, F = Number.isFinite(b.front) ? b.front : 0, c = Math.cos(F), s = Math.sin(F);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, twice = 0;
  for (let i = 0, last = poly[n - 1]; i < n; i++) {
    const p = poly[i], x = p[0], z = p[1], u = -x * c - z * s, v = x * s - z * c;
    twice += last[0] * z - x * last[1];
    last = p;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
  }
  const height = b.height ?? 3, wide = u1 - u0, deep = v1 - v0;
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, area: Math.abs(twice / 2), size: Math.log(Math.max(4, Math.abs(twice / 2))), height,
    rise: Math.max(0, (b.ridge ?? height) - height), wide, u0,
    trailer: Math.min(wide, deep) < 6.2 && Math.max(wide, deep) > 2.4 * Math.min(wide, deep) };
}
/** Which public buildings belong together. The atlas files most churches under civic. */
const hall = b => b.kind === 'church' || /church|chapel|temple|worship|prayer/i.test(b.name ?? '') ? 'church' : b.kind;
const sizeClass = (kind, s) => kind === HALL ? 0 : kind === HOUSE ? s.trailer ? 0 : s.height >= 5 ? 1 : s.area < 95 ? 2 : s.area < 140 ? 3 : s.area < 210 ? 4 : s.area < 420 ? 5 : 6
  : kind === YARD ? s.area < 32 ? 0 : 1 : s.area < 350 ? 0 : 1;

/** True where the main roof is steep enough for dormers and slopes towards the street. */
function streetSlope(b, s) {
  const main = b.roofParts?.[0];
  return s.rise >= 2.2 && ((main?.type ?? b.roof) === 'hip' || main?.type === 'gable' && Math.abs(Math.sin(main.ridgeDir - b.front)) > .8);
}

const onFront = f => f.face == null || f.face === 'front';
/** What a photo-matched building shows, from its fitted features or its light style row: at loading only what the shares need. */
function evidence(b) {
  const s = b.style, wall = WALLS[s.wall];
  if (!wall || !hex(s.wallColour)) return null;
  const at = shapeOf(b), features = b.fit?.features;
  let full = false, garage = 0, doors = 0, stack = null, wide = -1, main = false, dormers = 0, door, shutters = null, entered = false, porch, chimney;
  if (Array.isArray(features)) for (let i = 0; i < features.length; i++) {
    const f = features[i], kind = f.kind;
    if (kind === 'window') { full = true; if (shutters === null && hex(f.shutters) && onFront(f)) shutters = f.shutters; }
    else if (kind === 'door') { full = true; if (!entered && onFront(f)) { entered = true; if (hex(f.colour)) door = f.colour; } }
    else if (kind === 'garage-door') { full = true; doors++; garage += f.w ?? 2.6; }
    else if (kind === 'chimney') stack ??= f;
    else if (kind === 'dormer') { if (onFront(f)) dormers++; }
    else if (kind === 'porch' && f.roof !== 'none' && onFront(f)) {
      const across = ((f.u1 ?? .6) - (f.u0 ?? .4)) * at.wide;
      if (across > wide) { wide = across; main = f.roof === 'main'; }
    }
  }
  if (full) {
    porch = wide >= 4 ? 'full' : wide < 0 ? 'stoop' : main ? 'recessed' : 'portico';
    chimney = stack ? stack.material === 'stone' ? 'stone' : 'brick' : 'none';
  } else {
    const g = s.garage?.type;
    garage = undefined;
    shutters = 'shutters' in s ? hex(s.shutters) ? s.shutters : null : undefined;
    if (g === 'none') garage = 0;
    else if (g === 'attached' || g === 'tuck-under') { doors = s.garage.doors ?? 1; garage = s.garage.wide ? 4.9 : doors * 2.5; }
    if (PORCHES.includes(s.porch)) porch = s.porch === 'none' ? 'stoop' : s.porch;
    if (typeof s.chimney === 'string') chimney = s.chimney;
    if (hex(s.door)) door = s.door;
    dormers = s.dormers?.count ?? 0;
  }
  // Every field at once, those lend() fills in too: thousands of these are made while loading.
  return { b, x: at.x, z: at.z, area: at.area, size: at.size, height: at.height, rise: at.rise, wide: at.wide, trailer: at.trailer, slope: streetSlope(b, at),
    wall, wallColour: s.wallColour, paint: wall === 'brick' ? 0 : wall !== 'siding' && wall !== 'wood' ? 1 : white(s.wallColour) ? 2 : 3, metalRoof: s.roofMaterial === 'metal',
    fitted: full, garage, garageDoors: doors, porch, shutters, chimney, dormers, door,
    trim: null, form: null, wall2: null, entry: null, garageColour: null, lights: 0, windows: null };
}
const PORCHES = ['none', 'stoop', 'portico', 'full', 'recessed'];
/** Write down a matched home's traits, in the order of TRAITS: 1 shown, 0 seen to be without, -1 the photo does not say. */
function note(e, to, q) {
  const { paint, porch, fitted } = e;
  to[q] = paint ? 0 : 1;
  to[q + 1] = paint ? know(paint === 1) : -1;
  to[q + 2] = paint > 1 && fitted ? know(paint === 2) : -1; // styles noted without a fit say white far more often (53 against 38 percent)
  to[q + 3] = e.door ? know(white(e.door)) : -1;
  to[q + 4] = fitted ? know(porch === 'full') : -1;
  to[q + 5] = fitted && porch !== 'full' ? know(porch === 'portico') : -1;
  to[q + 6] = porch === 'recessed' || porch === 'stoop' ? know(porch === 'recessed') : -1;
  to[q + 7] = e.shutters === undefined ? -1 : know(e.shutters);
  to[q + 8] = e.chimney ? know(e.chimney !== 'none') : -1;
  to[q + 9] = e.garage === undefined ? -1 : know(e.garage);
  to[q + 10] = know(e.metalRoof);
  to[q + 11] = know(e.dormers);
  to[q + 12] = e.slope ? know(e.dormers) : -1;
}
const know = shown => shown ? 1 : 0;

/** The rest of what a matched building lends, read the first time it is borrowed from. */
function lend(e) {
  if (!e || e.trim) return e;
  const { b, wall, garage, garageDoors: doors } = e, s = b.style, front = [], features = b.fit?.features;
  e.trim = hex(s.trim) ? s.trim : '#eeeeea';
  e.form = s.form;
  e.wall2 = ['lower', 'gables', 'upper'].includes(s.wall2?.where) && WALLS[s.wall2.material] && hex(s.wall2.colour)
    ? { where: s.wall2.where, material: WALLS[s.wall2.material], colour: s.wall2.colour } : null;
  let doorAt = 0;
  if (Array.isArray(features)) for (const f of features) {
    if (f.kind === 'window') { if (onFront(f)) front.push(f); }
    else if (f.kind === 'door') { if (onFront(f) && e.entry == null) e.entry = f.u ?? .5; }
    else if (f.kind === 'garage-door') { doorAt += f.u ?? .5; if (hex(f.colour)) e.garageColour = f.colour; }
    else if (f.kind === 'cladding' && onFront(f) && !e.wall2 && (f.material === 'brick' || f.material === 'stone') && hex(f.colour) && wall !== f.material
      && (f.u1 ?? 1) - (f.u0 ?? 0) > .3) e.wall2 = { where: (f.y1 ?? 3) < 1.4 ? 'lower' : 'accent', material: f.material, colour: f.colour };
  }
  if (e.fitted) {
    const lower = front.filter(f => !f.gable && (f.y ?? 1) < 2.3), free = e.wide * (doors ? Math.max(.35, 1 - garage / e.wide) : 1);
    e.lights = lower.length / Math.max(3, free);
    if (lower.length) {
      const widest = Math.max(...lower.map(f => f.w ?? 1.1)), tall = lower.reduce((a, f) => a + (f.h ?? 1.3), 0) / lower.length;
      e.windows = widest >= 1.55 ? lower.length > 1 ? 'mixed' : 'picture' : tall >= 1.5 && widest < 1.1 ? 'tall' : widest <= 1 ? 'small' : 'plain';
    }
    if (e.entry != null && doors && garage < e.wide * .8) {
      // Where the entry sits along the wall the garage leaves free.
      const part = garage / e.wide, left = doorAt / doors < .5;
      e.entry = clamp((e.entry - (left ? part : 0)) / (1 - part), 0, 1);
    }
  } else {
    if (hex(s.garage?.colour)) e.garageColour = s.garage.colour;
    if (Number.isFinite(s.frontWindows)) e.lights = s.frontWindows / Math.max(3, e.wide - (e.garage ?? 0));
    if (['mixed', 'picture', 'tall', 'small'].includes(s.windows)) e.windows = s.windows;
    e.entry = { left: .2, centre: .5, right: .8 }[s.doorPos] ?? null;
  }
  return e;
}
/** Traits allotted by share. The last is dormers again, among the roofs that can carry one. */
const TRAITS = ['brick', 'other', 'white', 'whiteDoor', 'full', 'portico', 'recessed', 'shutters', 'chimney', 'garage', 'metal', 'dormers', 'slopeDormers'];

/** Buildings another module draws or dresses. */
const claimed = b => b.fit || b.frontage || b.venue || b.photoVenue || b.nightclub || b.campusExterior || b.golfClub || b.locustRow || b.washingtonSouth
  || b.walnutRow || b.civicBlock || b.cherryBlock;
/**
 * Styles written by rule before there were photos. Of 205 such houses since photographed, storeys were right for 98 percent,
 * but the wall for only 51 and its colour for 38: roofs, storeys and mapped drives are kept, the finishes are drawn afresh.
 */
const guessed = b => (b.style?.source === 'rule' || b.style?.source === 'aerial') && (b.kind === 'house' || POOL[b.kind] === HALL);
const GUESSES = ['wall', 'wallColour', 'wall2', 'trim', 'roofMaterial', 'frontGable', 'porch', 'porchPosts', 'columns', 'chimney', 'chimneySide', 'chimneyDir',
  'bay', 'bayDir', 'dormers', 'door', 'shutters', 'windows', 'frontWindows', 'upperWindows', 'details'];
const HALL_GUESSES = ['wall', 'wallColour', 'wall2', 'trim', 'roofMaterial'];
function withoutGuesses(b) {
  const style = { ...b.style };
  for (const key of b.kind === 'house' ? GUESSES : HALL_GUESSES) delete style[key];
  if (b.kind === 'house' && !b.driveway && !b.driveways) delete style.garage;
  return style;
}
/** A building whose look is still a guess: no photo, survey note, fitted features or named frontage. */
export function unseen(b) {
  return POOL[b.kind] !== undefined && b.poly?.length > 2 && (!b.style?.source || guessed(b)) && !claimed(b);
}

// The parts of town were built decades apart, so each has its own pool for the streets where matched homes are few:
// the far north, the north, the west, the south edge, the south, the east and the old town grid.
const DISTRICTS = 7;
const district = s => s.z < -200 ? 0 : s.x < -600 ? 1 : s.z < 1200 ? 2 : s.z > 3000 ? 3 : s.z > 2300 ? 4 : s.x > 1200 ? 5 : 6;

/** What is known of a home no photo shows, with room for the traits it will be allotted. */
function unseenHome(b) {
  const s = shapeOf(b), corners = b.poly.length, two = s.height >= 5, big = s.area > 600;
  const busy = corners > 9 || s.area > 340 || two && s.area > 220; // many walls already: fewer openings keep the mesh in budget
  // Ten or more corners, or two large storeys, leave few triangles to spare: such homes pass on the shutters, the first the
  // full porch too, and another home in the district gets them.
  const cornered = corners > 9, intricate = cornered || busy && two;
  return { b, s, at: 0, big, busy, cornered, intricate: cornered || busy && two, drive: drives().get(b.id), slope: streetSlope(b, s),
    brick: false, other: false, white: false, whiteDoor: false, full: false, portico: false, recessed: false, shutters: false, chimney: false,
    garage: false, metal: false, dormers: false };
}

/** The matched buildings, by place and by size, sorted the first time one is needed. */
class Evidence {
  constructor() {
    this.seen = [];
    this.houses = [];
    this.halls = [];
    this.cells = [];
    this.pools = [];
    this.table = [];
    this.all = [];
    this.wide = [];
    this.at = new Int32Array(KEEP);
    this.by = new Float64Array(KEEP);
    this.sum = new Float64Array(TRAITS.length);
  }

  /** Sort the matched buildings of one kind: homes while loading, the others when the first of their kind is drawn. */
  index(kind) {
    this.pools[kind] = Array.from({ length: DISTRICTS }, () => []);
    this.cells[kind] = new Array(SPAN * SPAN);
    const all = this.all[kind] = [];
    for (const b of this.seen) {
      if (POOL[b.kind] !== kind) continue;
      const e = evidence(b);
      if (!e) continue;
      (this.pools[kind][kind === HOUSE ? district(e) : 0][sizeClass(kind, e)] ??= []).push(e);
      (this.cells[kind][slot(e.x) * SPAN + slot(e.z)] ??= []).push(all.length);
      all.push(e);
    }
    const table = this.table[kind] = new Float64Array(all.length * 6);
    for (let i = 0, q = 0; i < all.length; i++) {
      const e = all[i];
      table[q++] = e.x; table[q++] = e.z; table[q++] = e.size; table[q++] = e.height; table[q++] = e.rise; table[q++] = e.trailer ? 1 : 0;
    }
  }

  /** Every trait's share among the matched homes of each district. */
  measure() {
    this.index(HOUSE);
    const T = TRAITS.length, homes = this.all[HOUSE], traits = this.traits = new Int8Array(homes.length * T);
    const yes = new Float64Array((DISTRICTS + 1) * T), known = new Float64Array((DISTRICTS + 1) * T); // the last row is the whole town
    for (let i = 0; i < homes.length; i++) {
      note(homes[i], traits, i * T);
      const d = district(homes[i]) * T, all = DISTRICTS * T;
      for (let t = 0; t < T; t++) {
        const shown = traits[i * T + t];
        if (shown >= 0) { known[d + t]++; known[all + t]++; yes[d + t] += shown; yes[all + t] += shown; }
      }
    }
    // Where few homes are matched the town's share steadies the district's, with the weight of six homes.
    this.shares = Array.from({ length: DISTRICTS }, (_, d) => TRAITS.map((_, t) => {
      const town = yes[DISTRICTS * T + t] / Math.max(1, known[DISTRICTS * T + t]);
      return (yes[d * T + t] + 6 * town) / (known[d * T + t] + 6);
    }));
  }

  /** All matched buildings of a kind in one district. */
  flat(kind, d) {
    return this.wide[kind * DISTRICTS + d] ??= this.pools[kind][d].flat();
  }

  /** Find the matched buildings most like a shape and closest to it: their places and weights go into `at` and `by`, best first. */
  search(kind, s) {
    if (!this.cells[kind]) this.index(kind);
    const { at, by } = this, cells = this.cells[kind], table = this.table[kind], i = slot(s.x), j = slot(s.z), r = REACH / CELL;
    const { x, z, size, height, rise } = s, trailer = s.trailer ? 1 : 0;
    let found = 0;
    for (let a = i - r; a <= i + r; a++) for (let c = j - r; c <= j + r; c++) {
      const cell = cells[a * SPAN + c];
      if (cell !== undefined) for (let k = 0; k < cell.length; k++) {
        const n = cell[k], q = n * 6, dx = table[q] - x, dz = table[q + 1] - z, d2 = dx * dx + dz * dz;
        if (d2 > REACH * REACH) continue;
        const ds = (table[q + 2] - size) / .35, dh = (table[q + 3] - height) / .8, dr = (table[q + 4] - rise) / 1.3;
        const w = (table[q + 5] === trailer ? 1 : .05) / ((1 + d2 / 14400) * (1 + ds * ds) * (1 + dh * dh) * (1 + dr * dr));
        let p = found;
        if (p === KEEP) { if (w <= by[KEEP - 1]) continue; p--; } else found++;
        for (; p > 0 && by[p - 1] < w; p--) { at[p] = at[p - 1]; by[p] = by[p - 1]; }
        at[p] = n; by[p] = w;
      }
    }
    return found;
  }

  /** The same with the buildings themselves, and those to fall back on where few are near. */
  around(kind, s) {
    const found = this.search(kind, s), near = [], weights = [];
    for (let k = 0; k < found; k++) { near.push(this.all[kind][this.at[k]]); weights.push(this.by[k]); }
    const d = kind === HOUSE ? district(s) : 0, pool = this.pools[kind][d][sizeClass(kind, s)], wide = this.flat(kind, d);
    return { near, weights, pool: pool?.length > 7 ? pool : wide.length > 7 ? wide : this.all[kind], all: this.all[kind] };
  }

  /**
   * Decide the common traits of all unseen homes together. In each district a trait goes to as many homes as its share
   * among the matched ones there, to those with the best odds: how common it is on the matched homes most like them close
   * by, times a throw from the building id. Plain arithmetic throughout, so every browser ranks them alike.
   */
  allot(homes) {
    this.measure();
    const places = Array.from({ length: DISTRICTS }, () => []), T = TRAITS.length, odds = this.odds = new Float64Array(homes.length * T);
    for (let k = 0; k < homes.length; k++) {
      const h = homes[k], d = district(h.s);
      h.at = k * T;
      this.weigh(this.search(HOUSE, h.s), this.shares[d], h.at);
      places[d].push(h);
    }
    places.forEach((all, d) => {
      const share = this.shares[d];
      /** Give trait t to its share of `among`, choosing from those that can carry it; `sure` already have it. */
      const give = (t, among, can = among, also = null, sure = 0, most = Infinity) => {
        const name = TRAITS[t], want = Math.min(can.length, most, Math.round(share[t] * among.length) - sure);
        if (want <= 0) return;
        const rank = new Float64Array(can.length);
        for (let i = 0; i < can.length; i++) {
          const h = can[i], u = chance(h.b.id, 100 + t);
          rank[i] = odds[h.at + t] * (also ? also(h) : 1) * u / (1 - u);
        }
        const least = rank.slice().sort()[can.length - want];
        for (let i = 0; i < can.length; i++) if (rank[i] >= least) can[i][name] = true;
      };
      give(0, all);
      const unbricked = all.filter(h => !h.brick);
      give(1, unbricked);
      give(2, unbricked.filter(h => !h.other));
      give(3, all);
      give(4, all, all.filter(h => !h.big && !h.cornered));
      const open = all.filter(h => !h.full);
      give(5, open);
      give(6, open.filter(h => !h.portico));
      give(7, all, all.filter(h => !h.intricate));
      give(8, all);
      // Garages: every drive seen in the aerial photo first; then the share is filled up from the homes whose yard trees hide
      // and, at lower odds, those where no drive was made out.
      const room = h => h.s.wide > 6.5 && !h.big && !h.s.trailer, mapped = h => h.b.style?.garage;
      for (const h of all) h.garage = !mapped(h) && h.drive >= 0 && room(h);
      give(9, all, all.filter(h => !mapped(h) && !(h.drive >= 0) && !h.intricate && room(h)), h => h.drive === undefined ? UNPAVED : 1,
        all.filter(h => h.garage || mapped(h)?.type === 'attached').length);
      give(10, all, all.filter(h => h.b.roof !== 'flat'), h => metalOdds(h.b.style?.roofColour) * (h.other || h.s.trailer ? 6 : 1));
      // Dormers sit on a steep roof that slopes towards the street. The unseen homes have fewer of those than the matched
      // ones, so the share is filled up to twice the rate on such roofs and no further.
      const sloped = all.filter(h => h.slope);
      for (const h of sloped) odds[h.at + 11] = odds[h.at + 12];
      give(11, all, sloped, null, 0, Math.round(2 * share[12] * sloped.length));
    });
  }

  /** The odds of each trait at one home: its share among the matched homes just found, and the district's as two more of them. */
  weigh(found, share, to) {
    const T = TRAITS.length, { at, by, traits, odds, sum } = this;
    for (let t = 0; t < T; t++) { odds[to + t] = 2 * share[t] + .02; sum[t] = 2.04; }
    for (let k = 0; k < found; k++) {
      const w = by[k], q = at[k] * T;
      for (let t = 0; t < T; t++) {
        const shown = traits[q + t]; // 1, 0 or -1
        sum[t] += w * (shown >> 1) + w;
        odds[to + t] += w * (shown & ~(shown >> 1));
      }
    }
    for (let t = 0; t < T; t++) odds[to + t] /= sum[t] - odds[to + t];
  }
}

/**
 * One matched building to copy a trait from: near and alike, or from the district in proportion as those are few.
 * The district weighs as much as two identical houses next door: of the weights from .1 to 8, 1 and 2 best foretell the
 * porch, door, siding, brick, shutters and chimney of matched homes from the others around them, and 2 keeps the town's shares.
 */
function pick({ near, weights, pool, all }, id, salt, fits = null) {
  let total = 0;
  for (let i = 0; i < near.length; i++) if (!fits || fits(near[i])) total += weights[i];
  let at = chance(id, salt) * (total + 2);
  if (at < total) for (let i = 0; i < near.length; i++) {
    if (fits && !fits(near[i])) continue;
    at -= weights[i];
    if (at < 0) return lend(near[i]);
  }
  const from = Math.floor(chance(id, salt + 50) * pool.length);
  for (let i = 0; i < pool.length; i++) {
    const e = pool[(from + i) % pool.length];
    if (!fits || fits(e)) return lend(e);
  }
  return lend(all.find(e => !fits || fits(e)) ?? null);
}

/** Odds that a roof is metal, against the usual, from its lightness in the aerial photo: pale and coloured roofs mostly are. */
function metalOdds(colour) {
  if (!hex(colour)) return .6;
  const n = parseInt(colour.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, high = Math.max(r, g, b), low = Math.min(r, g, b), light = (high + low) / 510;
  return light >= .8 ? 11 : light >= .7 ? 6.5 : light >= .6 || high - low > 25 ? 2.4 : .6;
}
/** The chance of a metal roof here: that reading against the share among the neighbours, starting from the town's. */
function metalRoof({ near, weights }, colour, usual) {
  let metal = usual * .8, all = .8;
  for (let i = 0; i < near.length; i++) { all += weights[i]; if (near[i].metalRoof) metal += weights[i]; }
  const odds = metal / Math.max(.01, all - metal) * metalOdds(colour);
  return odds / (1 + odds);
}

function likelyHome(h, town) {
  const { b, s, busy, big, intricate } = h, { id } = b, around = town.around(HOUSE, s), out = {};
  const sort = h.brick ? 0 : h.other ? 1 : h.white ? 2 : 3;
  const paint = pick(around, id, 1, e => e.paint === sort) ?? pick(around, id, 1);
  if (!paint) return null;
  out.wall = paint.wall;
  out.wallColour = weathered(paint.wallColour, id);
  out.trim = paint.trim;
  out.wall2 = paint.wall2 ?? null;
  out.shutters = h.shutters ? (paint.shutters ? paint : pick(around, id, 16, e => e.shutters))?.shutters ?? null : null;
  // The build. A second donor keeps a street from repeating whole houses; one whose front was fitted, as a style noted without
  // its openings often says stoop for want of anything better.
  out.porch = h.full ? 'full' : h.portico ? 'portico' : h.recessed ? 'recessed' : 'stoop';
  const build = pick(around, id, 2, e => e.fitted && (e.porch === out.porch || h.recessed)) ?? paint, two = s.height >= 5;
  const dormers = h.dormers ? clamp(pick(around, id, 14, e => e.slope && e.dormers > 0)?.dormers ?? 1, 1, 3) : 0;
  out.form = s.trailer && build.form === 'mobile' ? 'mobile' : two ? 'two-storey' : build.form === 'duplex' && s.wide > 13 ? 'duplex'
    : dormers ? 'one-and-half' : build.form === 'bungalow' || (!build.form || build.form === 'one-and-half') && s.rise >= 2.6 ? 'bungalow' : 'ranch';
  if (intricate) out.wall2 = null;
  out.dormers = { count: dormers, style: 'gable' };
  out.frontGable = false;
  out.bay = 'none';
  const stack = e => e.chimney && e.chimney !== 'none';
  out.chimney = h.chimney ? (stack(build) ? build : pick(around, id, 3, stack))?.chimney ?? 'brick' : 'none';
  const flue = chance(id, 4);
  out.chimneySide = flue < .9 ? 'centre' : flue < .95 ? 'left' : 'right';
  const door = e => e.door && white(e.door) === Boolean(h.whiteDoor);
  out.door = (door(paint) ? paint : pick(around, id, 5, door))?.door ?? '#eeeeea';

  out.garage = { type: 'none', doors: 0, wide: false, side: 'right', faces: 'street', colour: '#eeeeea' };
  if (b.style?.garage) out.garage = b.style.garage; // it agrees with a mapped drive
  else if (h.garage) {
    const like = build.garage > 0 ? build : pick(around, id, 7, e => e.garage > 0), width = like?.garage ?? 4.9, at = h.drive >= 0 ? h.drive : chance(id, 8) < .5 ? 1 : 8;
    const pair = width >= 4.3 && s.wide > 9.5;
    out.garage = { type: 'attached', doors: width >= 6.9 && s.wide > 16 ? 3 : pair && (like?.garageDoors ?? 1) > 1 ? 2 : 1,
      wide: pair && !((like?.garageDoors ?? 1) === 2 && width < 5.8), side: at === 11 || at < 4 ? 'left' : at > 5 ? 'right' : 'centre', faces: at > 10 ? 'side' : 'street',
      colour: like?.garageColour ?? '#eeeeea' };
  }
  const entry = build.entry ?? pick(around, id, 10, e => lend(e).entry != null)?.entry ?? .5;
  out.doorPos = intricate ? 'centre' : entry < .32 ? 'left' : entry > .68 ? 'right' : 'centre';
  const glass = build.windows && build.lights > 0 ? build : pick(around, id, 11, e => lend(e).windows && e.lights > 0);
  // 'bay' without a bay keeps the ordinary 1.1 m sash. Walls just tall enough for two floors take the shorter one.
  out.windows = two && s.height < 5.35 ? 'small' : glass?.windows === 'plain' || !glass ? 'bay'
    : glass.windows === 'tall' && out.form === 'ranch' ? 'bay' : glass.windows;
  const free = s.wide - (out.garage.type === 'attached' ? out.garage.wide ? 6.4 : 3.5 : 0);
  out.frontWindows = clamp(Math.round((glass?.lights ?? .22) * free), 1, big || intricate || busy && out.porch === 'full' ? 2 : busy ? 3 : out.shutters && out.porch === 'full' ? 4 : 6);
  if (two) out.upperWindows = clamp(Math.round(.2 * s.wide), 1, busy ? 2 : 4);
  if (b.roof !== 'flat') out.roofMaterial = h.metal ? 'metal' : 'shingle';
  return out;
}

/** Schools, churches, civic buildings and clinics: the walls and trim of a matched one, and one choice for a whole campus. */
function likelyHall(b, s, town) {
  const campus = [b], rest = town.halls.filter(o => o !== b && hall(o) === hall(b));
  for (const at of campus) for (let i = rest.length; i--;) { // each building reached from the last, so all of them see the same campus
    if (Math.hypot(rest[i].poly[0][0] - at.poly[0][0], rest[i].poly[0][1] - at.poly[0][1]) < 140) campus.push(...rest.splice(i, 1));
  }
  const lead = campus.reduce((a, o) => shapeOf(o).area > shapeOf(a).area ? o : a), names = new Set(campus.map(o => o.name).filter(Boolean)), given = WALLS[b.style?.wall];
  town.around(HALL, s); // sorts the matched buildings, if nothing has yet
  const kin = town.all[HALL].filter(e => hall(e.b) === hall(b) && e.area > 200), same = kin.filter(e => e.wall === given), like = same.length ? same : kin;
  if (!like.length) return null;
  const at = shapeOf(lead), weights = like.map(e => (names.has(e.b.name) || Math.hypot(e.x - at.x, e.z - at.z) < 150 ? 25 : 1) / (1 + ((e.size - at.size) / .4) ** 4));
  let left = chance(lead.id, 1) * weights.reduce((a, w) => a + w, 0), donor = like.at(-1);
  for (let i = 0; i < like.length; i++) if ((left -= weights[i]) < 0) { donor = like[i]; break; }
  lend(donor);
  const out = { wall: donor.wall, wallColour: donor.wallColour, trim: donor.trim, wall2: null };
  if (b.roof !== 'flat' && s.area <= 600) out.roofMaterial = chance(lead.id, 12) < metalRoof({ near: [], weights: [] }, b.style?.roofColour, .25) ? 'metal' : 'shingle';
  return out;
}

function likelyOutbuilding(b, s, town, kind) {
  const { id } = b, around = town.around(kind, s), given = WALLS[b.style?.wall];
  // Keep to donors of the same wall where the survey already names it, so a brick colour never lands on steel.
  const donor = pick(around, id, 1, given ? e => e.wall === given : null);
  if (!donor) return null;
  const out = { wall: donor.wall, wallColour: weathered(donor.wallColour, id), trim: donor.trim, wall2: null };
  if (b.roof !== 'flat' && chance(id, 12) < metalRoof(around, b.style?.roofColour, kind === YARD ? .45 : kind === WORKS ? .7 : .2)) out.roofMaterial = 'metal';
  if (kind !== YARD) return out;
  out.garage = { type: 'none', doors: 0, colour: donor.garageColour ?? '#eeeeea' };
  // Four in ten matched garages wear the paint of the house they serve.
  if (donor.wall === 'siding' && chance(id, 13) < .4) {
    const { houses } = town, corners = town.corners ??= houses.flatMap(b => b.poly[0]);
    let nearest = -1, best = 36 * 36;
    for (let i = 0; i < houses.length; i++) {
      const dx = corners[2 * i] - s.x, dz = corners[2 * i + 1] - s.z, d = dx * dx + dz * dz;
      if (d < best) { best = d; nearest = i; }
    }
    const home = houses[nearest]?.likely?.style ?? houses[nearest]?.style;
    if (home?.wall === 'siding' && hex(home.wallColour)) { out.wallColour = home.wallColour; out.trim = home.trim; }
  }
  return out;
}

/** One unseen building's finish, worked out on first use and then kept. A home comes with the traits it was allotted. */
class Likely {
  #building; #town; #home; #style;
  constructor(building, town, home) { this.#building = building; this.#town = town; this.#home = home; }
  get style() {
    if (this.#style === undefined) {
      const b = this.#building, kind = POOL[b.kind], s = this.#home?.s ?? shapeOf(b);
      this.#style = kind === HOUSE ? likelyHome(this.#home, this.#town) : kind === HALL ? likelyHall(b, s, this.#town) : likelyOutbuilding(b, s, this.#town, kind);
      this.#home = null;
    }
    return this.#style;
  }
}

/** Give every unseen house, outbuilding, works, shop and public building a likely finish. Returns how many were given one. */
export function likelyStyles(course) {
  const town = new Evidence(), guesses = [];
  for (const b of course.buildings ?? []) {
    if (POOL[b.kind] === undefined || !(b.poly?.length > 2)) continue;
    if (b.kind === 'house') town.houses.push(b);
    else if (POOL[b.kind] === HALL) town.halls.push(b);
    if (b.style?.source === 'seen') town.seen.push(b);
    else if (unseen(b)) guesses.push(b);
  }
  if (!town.seen.length) return 0;
  const homes = [];
  for (const b of guesses) {
    if (guessed(b)) b.style = withoutGuesses(b);
    const home = b.kind === 'house' ? unseenHome(b) : null;
    if (home) homes.push(home);
    b.likely = new Likely(b, town, home);
  }
  town.allot(homes);
  return guesses.length;
}

// Attached garages read from the drives in the aerial photos (0.33 m a pixel) by tools/golf/driveways.py, which rebuilds
// this table. Trained on the photo-matched homes, it tells garage or none rightly for 81 percent of held-out homes and
// the garage's place for 81. Each entry is a letter and the step from the last building id in base 36: A to J, the garage's
// place along the front in tenths from the viewer's left; K, hidden by trees or no road in front, so the neighbours
// decide; L and M, a garage in the left or right side wall, each confirmed by eye. A house not listed shows no drive to its front.
// The reading misses 41 percent of the garages on held-out homes, and rightly sees none on 90 percent of homes without one, so
// a home not listed has .46 of the usual odds of a garage. driveways.py prints that figure.
const UNPAVED = .46;
let table = null;
function drives() {
  if (table) return table;
  table = new Map();
  let id = 0;
  for (const [, at, step] of DRIVES.matchAll(/([A-M])([0-9a-z]+)/g)) table.set(id += parseInt(step, 36), at === 'K' ? -1 : at.charCodeAt(0) - 65);
  return table;
}
const DRIVES = 'K6K5K1K1C1E2K6I1K4KnK3L3FaK6HmEaB9GqM1D3KkK2I1EmB3L1lK1kL2BfH9H2B6K5CbD8HgIdD4I7J3I1B2B5A5C5A9I5J7A8J10BdFdC3K3K4B4C3H1B1A5B4B3F3B4B3K6IiC1KaJaK1KjK2K' +
  '1C1K6K3K1K1B7C5KdK3I3B9G3K1J1H1C1E2B2B1B1C1K6D1C3E5KjJgC6I6K7KbG4G8BgJ18BfB2IpD1FqK6I1C5A4FiI4F7rfI1I1I1B1B1I1B6B1D3B5Hc95qKfuljA3mwgAb7psAws83HugyqJx' +
  '4a5IaddfB44m36C2fbxyB2kc69Bqo31F18nxoFrv1bKhn5xKx848K1pbicF12qvnK1yp92Jpra3E12ibmK3tk7aIaoamD1h15eK16r1lK401hrG2qy8eF46yboJ28a1C10epCe8oJssI8htvI11qxJ' +
  '2b0aC8o8cK2v5bD1q72C1v3aMotyK2rhbI7k25C455fK8q6gM1ok0C3w77HvjB2ftdHeitK4z2tH3ppIu6lK10u8E1ckxKcdeI2brHokeB1501K1uoiB3c3pA2vl5B1oofKhomH29i6K1vi9M82eiD' +
  '6eyK2sxqB1yywIe97K5v6yJ2rm5K2nzzD2tv4K2lzbL4x2HsatKoerBlsrH1taqC6f80K1re6C38knC1eteD1etnA21aiCa3slM20u2B1j6mH21psB2rugK2tlaK3zw1K1gouK1wtdE1hxsB28dhF2' +
  '1juH1o3zK2cwdA2l0eH1hlqK4hxoH2e81K4jl7K2axrK10dbL1cphJqyzK13nwCchvBqlwK7ppeK1olfH1tz2Kkz2K2ie0K3swiEsmiG2zo7Hj8xK1vv4KczsdKebgqKvstK96jaK3ai8KvioK9giw' +
  'K1jibG6napKz6cK28j1K32bhK4gaqK71eaF3mrzK4tyjK4domK1ionK4fk5K53n4C194hK17bfK55x8J7iu4K99qK7qqvH1256K5ucgK9rf6K3ibaK7kfsK67q2K5hkqJzwcK2zi5K2p3uB23uxK1o' +
  'wwK1lh8Kq43Abet0K1zcrK18rqK1p6aKir7K3bvvK485vK8xmK2bczJsdd8Dpnq0Kze9xK5aer1H158klH2htgwF2ugwKju89A5ngxwI3ff4aH2672kB79qzF1k4mpGnnz0KpefzK68djfIzevzDm5' +
  'yhK3xjc4Cgy74D2re61C2f4eaKhg5yAeeo9Kku8lK4h6tG7wh4C9lq6K9ydfCjrmkF13gu4K282x4Giyx9B3pjpxE3qom1BqlomK2k8obL41d0tD1ghsnC19s57G266stC24i2gK1qj0bEj57xB48x' +
  '3uF99rhJpgevK37kmMk8byEk8hG1hu4aI10ve8I1tokKg50bK2ikoaB1bq6fFzyqaFjvzxE1i4fvJ292bnB1aisaH442j0KnjsvK10hvpKut49KxipoJ1jm3nBflfkH4xdvrKexfxK193paK1eugrH' +
  '534ltK1s2uB5r75H2ebe1Cx3ndK1vhzjJ1wtr1IokvsF30lelEd11Kn8o6Aw3faB1l5a7E4f2uA3leqsBp2epE2s6qvIbe2xFe2hcKd6atIdpe8Krh8dG4cs4Kxj91Ekig7K2np30H1kcxqB5zdbAb' +
  '9uyH1347iC17il7ForajH3kpvbJ2lx5aK1lnicK10469C8nrxCv9ulK3alneIfp43F60uxxC65vgjD2bj4eKejf8KoxmdDwfy6B16zf3K1bu9fK1gaikJxecnD2lwwjK1tj74G6gxj2F1utdkIw5ip' +
  'K5e0I1h9atB5rooK1sxtnH20fqcC58bogK3d0sqI2czloE1npuG17dn8Kn9ydK11fdgK44m1C2x208Bxra5C15takB6kr1Ite9iK1vrd7I35ju4H1nuttK79ajJ7a1xI16qlA77757E4tpyiA29uuw' +
  'J9yhwAtndtB14e89CdgcyGlzz2I33zhF2k9lwB2v92nK1lziqBbumkI25ellK15j2rF5h796F2rnh1Alry0D3a71mKb8c7HjpsaKmpawK28feKjfq2JmwzbI1rgekB3bczGdsw2C65xhIpqvmH1ncs' +
  '8G4qprtA38chxKa1fgK2dr01F331cvK4gpo3K2ged0Hb6kxE26euxD30ao5CggttD12mk6H1d7urEk6r9K2bd13K12u9qJ109ocJ6yprI1jw6aG29xboAon4aH1m11mIdefqIr7vzFgr5rI4smqH37' +
  'pxfK124yCmjn3DbkfgC1wd60Bnv2tK3329I685v0I7ci0F3pki2Hltp5J1qpdhD3lbaHebx1Fos91Gtu4I27pbqI1c6dH20k7pEg7saK3gdxoK7boiH87fyKpg8vK1hmwjK3hh4KqyhzI1benrK1yk' +
  '85K1p1p7E21c57I1w4pnA7pzE8uo1vB9yqpJ14civIntzfC9splK25ykqH1b6msK4n68qB155piI8wmjK4k38B3sk5jI4idfI1f9dhK8t4blK1mzm0K1jx9fFtnrgD1ti7gK2f9a0B1xvt1K1079kK' +
  'lizbC1fpjoI93uwE1m62kH39wvpGdrf0H1oynxKdqzdJ1m0jvI2dakrKicrbK1nlcrB9gzaHr8t7CgghjK67skDjbkoC3gmlH1bu8kK7dshD3jz9dIkvyxKmt8wHp9qgK3b5ljK1t3K16yprK2cqoe' +
  'E6ygvD10tr0Ft86Kmv8lH1ddjnK17n8K5m6rK3leqgA1b8joKqiv3K1uxiBz7y7K67co5J4ny7xF2byyzK5at3K13u6jD14enyK10y9xHk4eGn7enC377afI17y4lK2y5cyK1bv9cK1utdkK4dgisK' +
  '5k08qC1102iK4tiifE10otKt33gDg88bI2y4gC2y9a1F1b9znDf0tqJ10q5rB2fkd3AnrkdK4b6o7J1u05cHd9n2KbkkoBnrpjK205dnK1cg7cJ3pxgF33fkqAar55Kec5aK38407B1alvuK2dkrdB' +
  '5g4uF1orasE1mcqtB1n207K1biljIjn3C1w3puHrzc4J22ti1K3x6ohI6s0xKihpmD3a51H1zu3nJ843mH2v1o2H34w8D1nighGdxd5K44b8oC27wlcBsr8K6y97K6f9cH79ksFak9hF1bnajKe56H' +
  'j3jjC2fiifA2bd20KyxanCathjKpwexI7re7E1t4l5K1g02iI1gv13I1dggqFdub2J261jyK1nbauD2nv5mK3zm7bK5zjsB1a1yuK6jq8z8K1F1I1Jkz9s3Ity00Hi505C1baqqH2ro9pBj68lA2xu' +
  'reA5crchHcffjCorzrH2snkaD17phlB1anx0IjorkI3txvfI1l1tbG887nbA4rb4B1ui81I3ac7hHabgmI897uH1e5tbHi9wmCups3K1sn7hH12snuA2hwhmAcu9fI3k04mI1j2tjHmrxuHuik6A11' +
  'sahH2nk6dD10m4sHn07fC7e8lH27um5Ieb2gHywpiJ14gteH2f522HdxdrI1lysbI6r52A1yqlhH3g4gkHqmq8K1046lD1g6g7K4exvkI1y5sdB385riI16tobI12cnqK3njsmAa1twI7gy7dBpxxq' +
  'GlizhIno9rC1361wHkpl2I3gls9H18w8jC2ofqlCdbmgC1n31wI1pjtxBa0oqA5zk3bHkxmKegfjIawvqB4nm7pI1dczjH30alwJ2gp6fHm9fIk6dgG5xb7Awbq0Cgq9hDwlnaC14p3qJbd7fBp02s' +
  'K97qwkItbztC2zsunJkpcaH2fubnJ5bsiCm0ifvK6z9jF6rx7rH15nrhC2a7seIi78vC6s7yD1kfpaC58lngD2pmjD36juyK21flkH1fatnC58qvyH7ug5qK4lfdoI1xpu3H2wa1wD2a9p5K4g8ydC' +
  '2kxwC1sr16I1axgnH2un19I9n6ieI1n0q0Mk0m4pA32k64Cb4gt7IalifC12relIbdnjHmeg0B8uc0oBbhdbpH5uhu7J15bvrB131w9Bm1rrI2is7eHb1sviC1ig13K3tn4mB2auhsqH2rkuaK42ec' +
  'lK4ujf3F1kfgK4dudeGpwzoIvb9uC59nouK1ir7mA4zn05Keoj0K75onK269uzH2et2nK14o80K1dp7nH1thhjK3iaj5K63bHkc8yK5mq5kC1jkydCwlonD12n22KrsdgE1ea01Kg7zeK2tcaK25ep' +
  'K5c1vA2u39eK3jq6yH9x6jBiephK4flyjKasdyK1rns5KjlxnK11w2K1bwlqK2c5jaK28pqyKnaizK332xK188qfJdf3mC63kbKsju0K1e30jKm8zvK2vshbK4qyjJ2bbl7K1t8o0K8y5rKzq9wEh9' +
  'qzKepxcKl0bwK3op1I76t4Fca3rK1d1exK4x3vnK1398H939jAfic7Ksk1uK2syaK12kmdKarghEngk5K5a45K16m7cK21wtvK38s8lK5ur0K276k5H3n3yK2uvabE4h4zKaz1zH7uaoK13qj3Khfb' +
  '2Kbgg8HlcmbKk96oK300gKhyxqKhlj0F3veynK1yzliKvv60Kir23K5bgwkKrzbnK8i16K1auvqK5qe4F1wocvE1zte5Bac99K1uz5wCei3dF1sepjKqqw7K1i95CojxmK17zenK5vikKoktnK4zd6' +
  'nE2ubpK12rmbC1aaewM8qfmKr9uxK2s406KprnlK2x54Kc6pjK11qo8K274r2I3zzshK2y2h4K72pd2K47bmK3rygaB1ij7xF1vidsK1o4urKcpjvC265ayK3n2unKmyy5Cid1lK3nmz9K5tpauKlb' +
  '7jK4hdooG15kpwK27w6K1s428Kxd0dKt5lqF3xbetK3t7y9Keu00';
