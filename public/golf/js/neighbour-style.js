// Plausible finishes for the buildings that no street photo shows. Each one borrows its walls, paint, porch,
// openings and chimney from photo-matched buildings near it of a similar size and shape, and from the town-wide
// pool of that size where matched neighbours are few. The result goes in `b.likely`; houses.js reads it beneath
// `b.style`, so a measured or photographed value always wins. Everything is drawn from the building id: every
// player and every load gets the same town. Loading only notes who is matched and who is not (likelyStyles); a
// building's finish is worked out when its mesh first asks for it.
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
  return '#' + rgb(colour).map(v => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('');
}

/** Size and shape, in the building's own frame when its front is known. */
function shapeOf(b) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, twice = 0;
  const F = Number.isFinite(b.front) ? b.front : 0, c = Math.cos(F), s = Math.sin(F), n = b.poly.length;
  for (let i = 0; i < n; i++) {
    const [x, z] = b.poly[i], q = b.poly[(i + 1) % n], u = -x * c - z * s, v = x * s - z * c;
    twice += x * q[1] - q[0] * z;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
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

/** What a photo-matched building shows, from its fitted features or its light style row. */
function evidence(b) {
  const s = b.style, wall = WALLS[s.wall];
  if (!wall || !hex(s.wallColour)) return null;
  const e = { ...shapeOf(b), hall: hall(b), name: b.name, wall, wallColour: s.wallColour, trim: hex(s.trim) ? s.trim : '#eeeeea', metalRoof: s.roofMaterial === 'metal',
    form: s.form, wall2: ['lower', 'gables', 'upper'].includes(s.wall2?.where) && WALLS[s.wall2.material] && hex(s.wall2.colour)
      ? { where: s.wall2.where, material: WALLS[s.wall2.material], colour: s.wall2.colour } : null };
  e.slope = streetSlope(b, e);
  const front = [], features = b.fit?.features;
  let doors = 0, doorWidth = 0, doorAt = 0, full = false, stack = null, porch = null, dormers = 0;
  if (Array.isArray(features)) for (const f of features) {
    const onFront = f?.face == null || f.face === 'front';
    if (f.kind === 'window') { full = true; if (onFront) front.push(f); }
    else if (f.kind === 'door') { full = true; if (onFront && e.entry == null) { e.entry = f.u ?? .5; if (hex(f.colour)) e.door = f.colour; } }
    else if (f.kind === 'garage-door') { full = true; doors++; doorWidth += f.w ?? 2.6; doorAt += f.u ?? .5; if (hex(f.colour)) e.garageColour = f.colour; }
    else if (f.kind === 'chimney') stack ??= f;
    else if (f.kind === 'dormer') { if (onFront) dormers++; }
    else if (f.kind === 'porch' && onFront && f.roof !== 'none') {
      const wide = ((f.u1 ?? .6) - (f.u0 ?? .4)) * e.wide;
      if (!porch || wide > porch.wide) porch = { wide, roof: f.roof };
    } else if (f.kind === 'cladding' && onFront && !e.wall2 && (f.material === 'brick' || f.material === 'stone') && hex(f.colour) && wall !== f.material
      && (f.u1 ?? 1) - (f.u0 ?? 0) > .3) e.wall2 = { where: (f.y1 ?? 3) < 1.4 ? 'lower' : 'accent', material: f.material, colour: f.colour };
  }
  if (full) {
    e.garage = doors ? doorWidth : 0;
    e.garageDoors = doors;
    e.porch = porch ? porch.wide >= 4 ? 'full' : porch.roof === 'main' ? 'recessed' : 'portico' : 'stoop';
    e.shutters = front.find(f => hex(f.shutters))?.shutters ?? null;
    e.chimney = stack ? stack.material === 'stone' ? 'stone' : 'brick' : 'none';
    e.dormers = dormers;
    const lower = front.filter(f => !f.gable && (f.y ?? 1) < 2.3), free = e.wide * (doors ? Math.max(.35, 1 - doorWidth / e.wide) : 1);
    e.lights = lower.length / Math.max(3, free);
    if (lower.length) {
      const widest = Math.max(...lower.map(f => f.w ?? 1.1)), tall = lower.reduce((a, f) => a + (f.h ?? 1.3), 0) / lower.length;
      e.windows = widest >= 1.55 ? lower.length > 1 ? 'mixed' : 'picture' : tall >= 1.5 && widest < 1.1 ? 'tall' : widest <= 1 ? 'small' : 'plain';
    }
    if (e.entry != null && doors && doorWidth < e.wide * .8) {
      // Where the entry sits along the wall the garage leaves free.
      const part = doorWidth / e.wide, left = doorAt / doors < .5;
      e.entry = clamp((e.entry - (left ? part : 0)) / (1 - part), 0, 1);
    }
  } else {
    const g = s.garage?.type;
    if (g === 'none') e.garage = 0;
    else if (g === 'attached' || g === 'tuck-under') { e.garageDoors = s.garage.doors ?? 1; e.garage = s.garage.wide ? 4.9 : e.garageDoors * 2.5; }
    if (hex(s.garage?.colour)) e.garageColour = s.garage.colour;
    if (['none', 'stoop', 'portico', 'full', 'recessed'].includes(s.porch)) e.porch = s.porch === 'none' ? 'stoop' : s.porch;
    if ('shutters' in s) e.shutters = hex(s.shutters) ? s.shutters : null;
    if (typeof s.chimney === 'string') e.chimney = s.chimney;
    if (hex(s.door)) e.door = s.door;
    if (Number.isFinite(s.frontWindows)) e.lights = s.frontWindows / Math.max(3, e.wide - (e.garage ?? 0));
    if (['mixed', 'picture', 'tall', 'small'].includes(s.windows)) e.windows = s.windows;
    e.entry = { left: .2, centre: .5, right: .8 }[s.doorPos];
    e.dormers = s.dormers?.count ?? 0;
  }
  return e;
}

const NEVER = ['fit', 'frontage', 'venue', 'photoVenue', 'nightclub', 'campusExterior', 'golfClub', 'locustRow', 'washingtonSouth', 'walnutRow', 'civicBlock', 'cherryBlock'];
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
  return POOL[b.kind] !== undefined && b.poly?.length > 2 && (!b.style?.source || guessed(b)) && !NEVER.some(key => b[key]);
}

// The parts of town were built decades apart, so each has its own pool for the streets where matched homes are few:
// the far north, the north, the west, the south edge, the south, the east and the old town grid.
const DISTRICTS = 7;
const district = s => s.z < -200 ? 0 : s.x < -600 ? 1 : s.z < 1200 ? 2 : s.z > 3000 ? 3 : s.z > 2300 ? 4 : s.x > 1200 ? 5 : 6;

/** The matched buildings, by place and by size, sorted the first time one is needed. */
class Evidence {
  constructor() {
    this.seen = [];
    this.houses = [];
    this.halls = [];
    this.cells = null;
  }

  index() {
    this.cells = [HOUSE, YARD, WORKS, SHOP, HALL].map(() => new Array(SPAN * SPAN));
    this.pools = this.cells.map(() => Array.from({ length: DISTRICTS }, () => []));
    this.all = this.cells.map(() => []);
    this.corners = this.houses.flatMap(b => b.poly[0]);
    for (const b of this.seen) {
      const kind = POOL[b.kind], e = evidence(b);
      if (!e) continue;
      (this.pools[kind][kind === HOUSE ? district(e) : 0][sizeClass(kind, e)] ??= []).push(e);
      this.all[kind].push(e);
      (this.cells[kind][slot(e.x) * SPAN + slot(e.z)] ??= []).push(e);
    }
  }

  /** The matched buildings most like a shape and closest to it, each with its weight. */
  around(kind, s) {
    if (!this.cells) this.index();
    const near = [], weights = [], cells = this.cells[kind], i = slot(s.x), j = slot(s.z), r = REACH / CELL;
    for (let a = i - r; a <= i + r; a++) for (let c = j - r; c <= j + r; c++) {
      const cell = cells[a * SPAN + c];
      if (cell) for (let k = 0; k < cell.length; k++) {
        const e = cell[k], dx = e.x - s.x, dz = e.z - s.z, d2 = dx * dx + dz * dz;
        if (d2 > REACH * REACH) continue;
        const size = (e.size - s.size) / .35, height = (e.height - s.height) / .8, rise = (e.rise - s.rise) / 1.3;
        const w = (e.trailer === s.trailer ? 1 : .05) / ((1 + d2 / 14400) * (1 + size * size) * (1 + height * height) * (1 + rise * rise));
        let at = near.length;
        if (at === KEEP) { if (w <= weights[KEEP - 1]) continue; at--; }
        for (; at > 0 && weights[at - 1] < w; at--) { near[at] = near[at - 1]; weights[at] = weights[at - 1]; }
        near[at] = e; weights[at] = w;
      }
    }
    const pools = this.pools[kind][kind === HOUSE ? district(s) : 0], pool = pools[sizeClass(kind, s)];
    const wide = pools.flat();
    return { near, weights, pool: pool?.length > 7 ? pool : wide.length > 7 ? wide : this.all[kind], district: wide, all: this.all[kind] };
  }
}

/**
 * One matched building to copy a trait from: near and alike, or from the district in proportion as those are few.
 * The district weighs as much as one identical house next door: of the weights from .1 to 8, about 1 best foretells the
 * porch, door, siding, brick, shutters and chimney of matched homes from the others around them.
 */
function pick({ near, weights, pool, all }, id, salt, fits = null) {
  let total = 0;
  for (let i = 0; i < near.length; i++) if (!fits || fits(near[i])) total += weights[i];
  let at = chance(id, salt) * (total + 1);
  if (at < total) for (let i = 0; i < near.length; i++) {
    if (fits && !fits(near[i])) continue;
    at -= weights[i];
    if (at < 0) return near[i];
  }
  const from = Math.floor(chance(id, salt + 50) * pool.length);
  for (let i = 0; i < pool.length; i++) {
    const e = pool[(from + i) % pool.length];
    if (!fits || fits(e)) return e;
  }
  return all.find(e => !fits || fits(e)) ?? null;
}

/** Odds that a roof is metal, against the usual, from its lightness in the aerial photo: pale and coloured roofs mostly are. */
function metalOdds(colour) {
  if (!hex(colour)) return .6;
  const c = rgb(colour), high = Math.max(...c), low = Math.min(...c), light = (high + low) / 510;
  return light >= .8 ? 11 : light >= .7 ? 6.5 : light >= .6 || high - low > 25 ? 2.4 : .6;
}
/** The chance of a metal roof here: that reading against the share among the neighbours, starting from the town's. */
function metalRoof({ near, weights }, colour, usual) {
  let metal = usual * .8, all = .8;
  for (let i = 0; i < near.length; i++) { all += weights[i]; if (near[i].metalRoof) metal += weights[i]; }
  const odds = metal / Math.max(.01, all - metal) * metalOdds(colour);
  return odds / (1 + odds);
}

function likelyHome(b, s, town) {
  const { id } = b, around = town.around(HOUSE, s), out = {};
  const paint = pick(around, id, 1);
  if (!paint) return null;
  out.wall = paint.wall;
  out.wallColour = weathered(paint.wallColour, id);
  out.trim = paint.trim;
  out.wall2 = paint.wall2 ?? null;
  out.shutters = (paint.shutters !== undefined ? paint : pick(around, id, 16, e => e.shutters !== undefined))?.shutters ?? null;
  // The build. A second donor keeps a street from repeating whole houses.
  const build = pick(around, id, 2, e => e.porch) ?? paint, two = s.height >= 5, big = s.area > 600;
  const busy = b.poly.length > 9 || s.area > 340; // many walls already: fewer openings keep the mesh in budget
  // Dormers sit on a steep roof that slopes towards the street, so only homes with such a roof lend them.
  const dormers = streetSlope(b, s) ? clamp(pick(around, id, 14, e => e.slope && e.dormers !== undefined)?.dormers ?? 0, 0, 3) : 0;
  out.form = s.trailer && build.form === 'mobile' ? 'mobile' : two ? 'two-storey' : build.form === 'duplex' && s.wide > 13 ? 'duplex'
    : dormers ? 'one-and-half' : build.form === 'bungalow' || (!build.form || build.form === 'one-and-half') && s.rise >= 2.6 ? 'bungalow' : 'ranch';
  // The wall behind a full porch would rise through a hip roof that has no measured parts.
  const narrow = b.roof === 'hip' && !b.roofParts?.length || big;
  out.porch = build.porch === 'full' && narrow ? 'portico' : build.porch ?? 'stoop';
  out.dormers = { count: dormers, style: 'gable' };
  out.frontGable = false;
  out.bay = 'none';
  out.chimney = build.chimney ?? pick(around, id, 3, e => e.chimney)?.chimney ?? 'none';
  const flue = chance(id, 4);
  out.chimneySide = flue < .9 ? 'centre' : flue < .95 ? 'left' : 'right';
  out.door = paint.door ?? pick(around, id, 5, e => e.door)?.door ?? '#eeeeea';

  // Garage: the drive in the aerial photo says whether and where; neighbours decide only where trees hide it.
  const drive = drives().get(id), room = s.wide > 6.5 && !big && out.form !== 'mobile';
  const wants = drive === undefined ? false : drive >= 0 ? true : (pick(around, id, 6, e => e.garage != null)?.garage ?? 0) > 0;
  out.garage = { type: 'none', doors: 0, wide: false, side: 'right', faces: 'street', colour: '#eeeeea' };
  if (b.style?.garage) out.garage = b.style.garage; // it agrees with a mapped drive
  else if (wants && room) {
    const like = build.garage > 0 ? build : pick(around, id, 7, e => e.garage > 0), width = like?.garage ?? 4.9, at = drive >= 0 ? drive : chance(id, 8) < .5 ? 1 : 8;
    const pair = width >= 4.3 && s.wide > 9.5;
    out.garage = { type: 'attached', doors: width >= 6.9 && s.wide > 16 ? 3 : pair && (like?.garageDoors ?? 1) > 1 ? 2 : 1,
      wide: pair && !((like?.garageDoors ?? 1) === 2 && width < 5.8), side: at === 11 || at < 4 ? 'left' : at > 5 ? 'right' : 'centre', faces: at > 10 ? 'side' : 'street',
      colour: like?.garageColour ?? '#eeeeea' };
  }
  const entry = build.entry ?? pick(around, id, 10, e => e.entry != null)?.entry ?? .5;
  out.doorPos = entry < .32 ? 'left' : entry > .68 ? 'right' : 'centre';
  const glass = build.windows && build.lights > 0 ? build : pick(around, id, 11, e => e.windows && e.lights > 0);
  // 'bay' without a bay keeps the ordinary 1.1 m sash. Walls just tall enough for two floors take the shorter one.
  out.windows = two && s.height < 5.35 ? 'small' : glass?.windows === 'plain' || !glass ? 'bay'
    : glass.windows === 'tall' && out.form === 'ranch' ? 'bay' : glass.windows;
  const free = s.wide - (out.garage.type === 'attached' ? out.garage.wide ? 6.4 : 3.5 : 0);
  out.frontWindows = clamp(Math.round((glass?.lights ?? .22) * free), 1, s.area > 600 ? 2 : busy ? 3 : 6);
  if (two) out.upperWindows = clamp(Math.round(.2 * s.wide), 1, busy ? 2 : 4);
  if (b.roof !== 'flat' && (out.form === 'mobile' || out.wall === 'metal' && paint.metalRoof || chance(id, 12) < metalRoof(around, b.style?.roofColour, .13))) out.roofMaterial = 'metal';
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
  const kin = town.all[HALL].filter(e => e.hall === hall(b) && e.area > 200), same = kin.filter(e => e.wall === given), like = same.length ? same : kin;
  if (!like.length) return null;
  const at = shapeOf(lead), weights = like.map(e => (names.has(e.name) || Math.hypot(e.x - at.x, e.z - at.z) < 150 ? 25 : 1) / (1 + ((e.size - at.size) / .4) ** 4));
  let left = chance(lead.id, 1) * weights.reduce((a, w) => a + w, 0), donor = like.at(-1);
  for (let i = 0; i < like.length; i++) if ((left -= weights[i]) < 0) { donor = like[i]; break; }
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
    const { houses, corners } = town;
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

/** One unseen building's finish, worked out on first use and then kept. */
class Likely {
  #building; #town; #style;
  constructor(building, town) { this.#building = building; this.#town = town; }
  get style() {
    if (this.#style === undefined) {
      const b = this.#building, kind = POOL[b.kind], s = shapeOf(b);
      this.#style = kind === HOUSE ? likelyHome(b, s, this.#town) : kind === HALL ? likelyHall(b, s, this.#town) : likelyOutbuilding(b, s, this.#town, kind);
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
  for (const b of guesses) {
    if (guessed(b)) b.style = withoutGuesses(b);
    b.likely = new Likely(b, town);
  }
  return guesses.length;
}

// Attached garages read from the drives in the aerial photos (0.33 m a pixel) by tools/golf/driveways.py, which rebuilds
// this table. Trained on the photo-matched homes, it tells garage or none rightly for 83 percent of held-out homes and
// the garage's place for 82. Each entry is a letter and the step from the last building id in base 36: A to J, the garage's
// place along the front in tenths from the viewer's left; K, hidden by trees or no road in front, so the neighbours decide;
// L and M, a garage in the left or right side wall, each confirmed by eye. A house not listed shows no drive to its front wall.
let table = null;
function drives() {
  if (table) return table;
  table = new Map();
  let id = 0;
  for (const [, at, step] of DRIVES.matchAll(/([A-M])([0-9a-z]+)/g)) table.set(id += parseInt(step, 36), at === 'K' ? -1 : at.charCodeAt(0) - 65);
  return table;
}
const DRIVES = 'K6K5K1K1C1E2K6J1K4KnK3L3GaK6HmFaD5G2B2FdGdM1I3KkK2I1HcEaC3HaL1bB17KdL2GdB2H9G2A6K5H7C4I5C3C2HeIdD4I7J3H1B2J1B4A5B5A9I5G2J5A8CnIdA3BaC1GcC3K3K4B4B3H1B1' +
  'B5B4C3F3G2B2B3K6J3IfC1KaIaK1BbD3K5K2K1B1F4K2K3K1K1E2B5F7B2K9K3I3D2B7K4J1H1B1E2H1A1C1C1C1H1K5D1H1C2E5D7KcBmI6K7J1M2K8G4G8BgJ1aEaA3B2DqFqK6I1C5EmI4FuF7q' +
  'lJ1J1I1B1B1J2B4B1B1C1J1C1B5Ic95qKfuljA3mwgIao0B77t4A3p8oAws83HugyqFv617HcbmdI8of1I1z1b6H1wwczC2fbxyB2kc69Cqo31H10xs4G7q5kFrv1bKhn5xKx848K1pbicK1b4byK1' +
  'qbsrJpra3E12ibmC34efwKp5reHaoamIchv8D14ja6K16r1lK401hrD1xx6tGt11lF46yboJ28a1C1endIssI8htvIg2mIlobE54jiB5up4K2v5bD1q72C1v3aMotyK2rhbI7k25C455fB2jshK66d' +
  'zM1ok0B3w77IvjB2ftdHeitK4z2tH3ppJu6lB2y2Kxw6E1ckxKcdeI2brHokeB1501K1uoiA3c3pA2vl5B1oofKhomE26etH33dK1vi9A688zM1u5jC6eyK2sxqB1yywIe97B5f5qKg18C1fswJ1bt' +
  '9K2nzzF2tv4AambK2bd0L4x2HsatKoerBlsrI1taqB6f80K1re6B38knC1eteD1etnA21aiE4yacC55i9C1o89McltA1j6mH21psC2rugK2tlaK3zw1K1gouK1wtdE1hxsC28dhF21juH1o3zK2cwd' +
  'A2l0eH1hlqK4hxoI2e81F1su0K2qr7K2axrK10dbL1cphJqyzK13nwCchvAqlwJ4l6zK34ifK1olfH1tz2Kkz2K2ie0K2y1eKuv4JsmiG2zo7Ij8xK1vv4KczsdKebgqKvstC3izdK5njxDjwyK2ql' +
  'aKvioK9giwK1jibH6napKz6cK28j1K32bhK4gaqK71eaG3mrzK4tyjK4domK1ionK4fk5K53n4C194hK17bfK55x8J7iu4K99qK7qqvI1256K5ucgK9rf6K3ibaK7kfsK67q2K5hkqJzwcK2zi5K2p' +
  '3uB23uxK1owwK1lh8Kq43Abet0K1zcrK18rqK1p6aKir7K3bvvD1n3jK2l2cK8xmK2bczJsdd8Dpnq0Kze9xD3vlzeK1esrnH158klH2htgwE2ugwKju89A5ngxwH252n8H8x3jG37mg3B79qzIh06' +
  '1Gw9ktG6uvvFnnz0I3yv0KlfkzMrhx3E16hxeJ7goqK42x08IzevzIm5yhK3xjc4Cgy74C2re61HwtqqDp59xCt5dnKhg5yJeeo9I4p76Kg51fK4h6tH7wh4D9lq6K9ydfC1n8goJor51Df7hK1iwk' +
  'mH2hxcJ13wcmC2wwxA2z7gbKtjqaBa54bA1ssf2Au7ceBqlomK2k8obK1o7mhDfy97H1svllL4bjkC1ghsnC19s57C1tz0jI7wc9G4bg1Ek3ekC1kenwA1etlxKbpeeFj57xJzxpeA38zegF99rhJp' +
  'gevK37kmMk8byFk8hBahewAxdk0G9z5eCx6fqI3oyiI1tokKg50bB14648B1atzeK3kkoK9b1gB12f4zIyaqvG1nzfJog5pC1dka3J292bnD1aisaH442j0KnjsvK10hvpKut49KxipoHgc2iJ13a1' +
  '5BflfkI4dpb9H35n0HgixiB2985Kco7sK193paK1eugrC1yqvJ40tb8K124mkA5r75I2ebe1Gm1cuBb2ajK1vhzjIc5zaAfdkbJ15a7gA3p6adEd11Kn8o6Aw3faB1l5a7E4f2uH15m14C1svkpBmx' +
  '4zJ5fzuFjmevE164y9A1m1smEpgk9Kd6atIdpe8Krh8dG4cs4Kxj91Ekig7K2np30Hoq0kHvmx6B5zdbG8b9sA2yl6H1347iC17il7ForajFlvnlH2yu7qJ104hrJ1lsnjH88vbK1den1K10469B8n' +
  'rxHjyjwCbbapK3alneHfp43G8gapdB43268D1ywn9Kejf8KoxmdCwfy6E16zf3K1bu9fK1gaikGxecnI2300qIiwvtE1cf34Kh440K2af5aF2dmbvD1sw1xJ22c3E1sr1hHw5ipK5e0J1h9atB5roo' +
  'K1sxtnI20fqcC58bogK322t6KaxzkF2y0iyJo0fsH7shgKfhgxJn70wKe8ckK44m1H11mfsA1fl6qGfudqCxra5Kj0heBtdk7HqphyG2orkAe9n6K1hhq1K15vl3H27j4kH1fzyaK79ajJ7a1xI16q' +
  'lF1146gK5qcv2Afq3pG32l25E1r4wdI2jtcsFtndtF14e89FdgcyAlzz2E33zhH1mggaAxt5mA2v92nI907aK1czbgBbumkI25ellK15j2rK2irlhC2yfnpF2rnh1Hd7v9A8k2rG13g5kI66zgCkaj' +
  'fF1g9d7C6068K585zK16f36K28feKjfq2Bazl6Jbxe5I14rh5ImoxfB3bczHdsw2C65xhJpqvmI1ncs8Axo5zG3t1luK25qi0A12lzxKa1fgK2dr01G331cvEu3f3KaecvK3c7w5K2ged0E13h3I83' +
  '6oH1zx6E26euxD280wfBky26D7bpkCggttD12mk6C10fyoIcrw3KgnoyE3j2bB270fG1p1pwKk4asHz3ryK3qhsJ109ocI6yprI1jw6aC29xboAon4aH1m11mIdefqGld0zI5uv0FsadG2ubrEd4jn' +
  'I4smqBrm1mBlumyI16efcFnutjK124yCmjn3DbkfgH197m9Jn5jrBnv2tK3329D45ga8Hw9czI16g7tH7ci0D15xrpF2jmqdHltp5E1pkw1J14hgE3lbaHebx1Gos91Ftu4Kzv2uH17u8wD1c6dH20' +
  'k7pEg7saH13rjiK2cme6K7boiI87fyKpg8vK1hmwjK3hh4KqyhzK39yvwB6xexFhuumHygkiK1sv6E21c57CoyvoI175tzA7pzF22hkjI32masE3pk6kJ1eb9kJntzfH292stK6ohiKovkeHhyl9G3' +
  'qvlnFnubfKcsstA155piJ8wmjK4k38A3sk5jI1jrqwH1r2n6Dyq3dK63bl2GrezlKvkmfK1jx9fGtnrgE1ti7gK2f9a0J1xvt1JxsknK2eoxKlizbJ1fpjoH93uwGscttKgdvtEdfcyDn5vpH8fviJ' +
  '6eegC2635wH1tk6Ddrf0H1oynxKdqzdBsjd3C77diIm9taG2dakrKicrbBozqaKylmhB9gzaG4jrvImp1cCgghjK67skCjbkoC3gmlF1bu8kK7dshI10ss3G1sds4Dqsp6IkvyxKmt8wHp9qgH2lvo' +
  'lKfrqrK9i67K1t3BbuvsKv3tzD18fjeJku9aKjgvqD17s7vFt86Kmv8lK1aejfG2z08K17n8K5m6rJ1kna3IkggK206zxK21rerK1uxiIz7y7H1f0v6K4sbszJ4ny7xF2byyzK5at3CpmmjI8o7aK5' +
  'jcqAbaq5K1u27qHk4eH8xyrIe9fwD377afK2v93tK1audqK1bv9cKwz3iKxua2K4dgisK5k08qC1102iC4nc2rK66foE10otKt33gDg88bD2y4gC2y9a1E1b9znBf0tqDizbcE55eqIclfpH253bkH' +
  'ah1jAnrkdK4b6o7Dl4b3B18vu9Hd9n2KbkkoCnrpjHzycuK1070tK1cg7cG375i6Bar55Kec5aK38407B1alvuK4v9kK28phtB5g4uF1orasE1mcqtB1n207H83jhK13f22Ijn3D1axrvBl5xzE68f' +
  '5IlqwzJ22ti1A7dd4Euvy8K164zwK1osd9I6s0xKihpmD3a51H1zu3nB843mH2v1o2H34w8Agzx0C16ijhDdxd5K251uvK1z9dtI10w7uC170diBsr8K6y97K6f9cH79ksFak9hF1bnajKe56Ij3jj' +
  'C2fiifB2bd20I4oeiEg9tdKdz2sCathjKmjvwK3cj1I7re7Ehb5gD1btfpK1g02iI1gv13A1dggqDdub2C1l0ooJl0vaK1nbauC2nv5mIttetK35ssiK5zjsB1a1yuE16cr6Ghvu4K6i20dyK1A1Ik' +
  'z9s4Hty00Hi505C1baqqG2ro9pBj68lI2ivkxF2l42Ace2fA5crchHcffjB6g5fJ27bvyH13nioE17phlB1anx0IjorkA3txvfH1l1tbD6jw7B6hi0mA1f5zkG4zqyB4rb4H2pjyHxfqId5y7Aa5ya' +
  'B13jbwH3ac7hHabgmH897uH1e5tbFcdndH5w99Bups3K1sn7hJhvgjHkx7bA2hwhmAcu9fD1e9heCu7poB2pf3GbcslIxgpwJb23wI180pnHmrxuHuik6A11sahB1mkvmG10zarD10m4sHn07fB7e8' +
  'lJ1lmz4Hm7n1Heb2gGywpiJ14gteC18rfmH16dmgHdxdrI16r3iHf7otI6r52A1yqlhG228mtHeuxjHz0w8Hqmq8K1046lE1g6g7K4exvkB1xslaId73B385riA15bmuH1i1hH12cnqK3njsmBa1tw' +
  'C4av43B2ui7rIbkvjApxxqGlizhIno9rA2nmkC10ifcHkpl2I3gls9H18w8jC2ofqlCdbmgJ3cmvtBa0oqBc67kC21d5nB3m0q4Kf1d5Ca2nIamt3BwssjC3qtf6H1dczjI36qB1yl35I11mc1C132' +
  'gvJ1dmpkHm9fIe0lvI65rlH5xb7Awbq0KctqgC3wj1DwlnaC14p3qJbd7fBp02sH69czsK2ydwsItbztC2zsunIkpcaG4b3vH2bj7sJ5bsiH1ebf7Ckm70oK6z9jF4i8ujF29od8H15nrhE2a7seHi' +
  '78vC6s7yD1kfpaC58lngD2pmjH2szajDdkkfK21flkI1fatnC58qvyH7ug5qK4lfdoJ1uv0uI2ut9H2wa1wHtectCmaavEul1hK4g8ydC2kxwC1sr16I1axgnH2un19Il1mkI924vuI1n0q0C1fwls' +
  'I51alcI3ozlnI528djM4s6yfC2vrf2A6sr2C610oxB4es5gConyuB1dcx0Hxs3jB8uc0oC8yurqB2iijzH5uhu7I15bvrB131w9Bm1rrI2is7eIb1sviC1ig13K3tn4mA2auhsqE1hikuH1a29gK42' +
  'eclJ1bdelK3j60iG1kfgD548tB1ic9fK2qdv6GpwzoIvb9uC59nouK1ir7mA4zn05Keoj0K75onK269uzI2et2nK14o80K1dp7nH1thhjB1jqbaC3rwhK1usbeK63bHkc8yK5mq5kD13yprBfm8mCw' +
  'lonK1uffiE1ea01Kg7zeK2tcaK25epK5c1vK6dtgcI9x6jBiephC3jjciKw2m1KasdyK1rns5KjlxnK11w2K1bwlqK2c5jaKhqmaK1qz4oKnaizK332xK188qfHdf3mC63kbKsju0K1e30jKm8zvK2' +
  'vshbK4qyjJ2bbl7Aph1oK13rmcK8y5rKzq9wF5uaxCbfg2KepxcKl0bwK3op1I76t4Fca3rK1d1exK4x3vnK1398AollqKsk1uK2syaK12kmdKarghEngk5K5a45K16m7cK21wtvK38s8lK5ur0K27' +
  '6k5H3n3yK2uvabE4h4zKaz1zK1bktrKhfb2Kbgg8IlcmbKk96oK300gKhyxqKhlj0F3veynC110poJfe27KiktnKvv60Kir23K5bgwkKrzbnK8i16K1auvqK5qe4E1wocvF1zte5Cac99K1uz5wCei' +
  '3dF1sepjKqqw7K1i95CojxmK17zenK5vikKoktnK4zd6nE2ubpK12rmbC1aaewM8qfmKr9uxK2s406KprnlK2x54Kc6pjK11qo8K274r2I3zzshK2y2h4K72pd2K47bmK3rygaF1i8pvF1vsvuK1o4' +
  'urKcpjvD265ayK3n2unKmyy5K4600uK5tpauKlb7jK4hdooG15kpwK27w6K1s428Kxd0dKt5lqB6xn7F3qdrmK3t7y9Keu00';
