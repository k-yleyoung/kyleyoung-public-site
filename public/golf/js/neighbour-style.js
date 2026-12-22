// Plausible finishes for the buildings that no street photo shows. Each one borrows its walls, paint, porch,
// openings and chimney from photo-matched buildings near it of a similar size and shape, and from the town-wide
// pool of that size where matched neighbours are few. The result goes in `b.likely`; houses.js reads it beneath
// `b.style`, so a measured or photographed value always wins. Everything is drawn from the building id: every
// player and every load gets the same town. Loading only notes who is matched and who is not (likelyStyles); a
// building's finish is worked out when its mesh first asks for it.
const REACH = 240, CELL = 120, KEEP = 20, SPAN = 128;
const slot = v => clamp(Math.floor(v / CELL) + 48, 2, SPAN - 3);
const HOUSE = 0, YARD = 1, WORKS = 2, SHOP = 3;
const POOL = { house: HOUSE, garage: YARD, shed: YARD, industrial: WORKS, commercial: SHOP };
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
const sizeClass = (kind, s) => kind === HOUSE ? s.trailer ? 0 : s.height >= 5 ? 1 : s.area < 95 ? 2 : s.area < 140 ? 3 : s.area < 210 ? 4 : s.area < 420 ? 5 : 6
  : kind === YARD ? s.area < 32 ? 0 : 1 : s.area < 350 ? 0 : 1;

/** True where the main roof is a steep gable whose ridge runs along the street. */
function streetSlope(b, s) {
  const main = b.roofParts?.[0];
  return s.rise >= 2.4 && main?.type === 'gable' && Math.abs(Math.sin(main.ridgeDir - b.front)) > .8;
}

/** What a photo-matched building shows, from its fitted features or its light style row. */
function evidence(b) {
  const s = b.style, wall = WALLS[s.wall];
  if (!wall || !hex(s.wallColour)) return null;
  const e = { ...shapeOf(b), wall, wallColour: s.wallColour, trim: hex(s.trim) ? s.trim : '#eeeeea', metalRoof: s.roofMaterial === 'metal',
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
/** A building whose look is still a guess: no photo, survey note, fitted features or named frontage. */
export function unseen(b) {
  return POOL[b.kind] !== undefined && b.poly?.length > 2 && !b.style?.source && !NEVER.some(key => b[key]);
}

// The old town grid and the subdivisions north and west of it were built decades apart, so each has its own town-wide pool.
const newer = s => s.z < 1200 || s.x < -600 ? 1 : 0;

/** The matched buildings, by place and by size, sorted the first time one is needed. */
class Evidence {
  constructor() {
    this.seen = [];
    this.houses = [];
    this.cells = null;
  }

  index() {
    this.cells = [HOUSE, YARD, WORKS, SHOP].map(() => new Array(SPAN * SPAN));
    this.pools = this.cells.map(() => [[], []]);
    this.all = this.cells.map(() => []);
    this.corners = this.houses.flatMap(b => b.poly[0]);
    for (const b of this.seen) {
      const kind = POOL[b.kind], e = evidence(b);
      if (!e) continue;
      (this.pools[kind][kind === HOUSE ? newer(e) : 0][sizeClass(kind, e)] ??= []).push(e);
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
    const pools = this.pools[kind][kind === HOUSE ? newer(s) : 0], pool = pools[sizeClass(kind, s)];
    return { near, weights, pool: pool?.length > 7 ? pool : pools.flat(), all: this.all[kind] };
  }
}

/** One matched building to copy a trait from: near and alike, or from the town-wide pool in proportion as those are few. */
function pick({ near, weights, pool, all }, id, salt, fits = null) {
  let total = 0;
  for (let i = 0; i < near.length; i++) if (!fits || fits(near[i])) total += weights[i];
  let at = chance(id, salt) * (total + .25);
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
  out.shutters = paint.shutters ?? null;
  // The build. A second donor keeps a street from repeating whole houses.
  const build = pick(around, id, 2, e => e.porch) ?? paint, two = s.height >= 5, big = s.area > 600;
  const busy = b.poly.length > 7 && s.area > 230 || b.poly.length > 9 || s.area > 340; // many walls already: fewer openings keep the mesh in budget
  // Dormers sit on a steep gable roof that slopes towards the street, so only homes with such a roof lend them.
  const dormers = !two && streetSlope(b, s) ? clamp(pick(around, id, 14, e => e.slope && e.height < 5)?.dormers ?? 0, 0, 3) : 0;
  out.form = s.trailer && build.form === 'mobile' ? 'mobile' : two ? 'two-storey' : build.form === 'duplex' && s.wide > 13 ? 'duplex'
    : dormers ? 'one-and-half' : build.form === 'bungalow' || (!build.form || build.form === 'one-and-half') && s.rise >= 2.6 ? 'bungalow' : 'ranch';
  // The wall behind a full porch would rise through a hip roof that has no measured parts.
  const narrow = b.roof === 'hip' && !b.roofParts?.length || busy && s.area > 340;
  out.porch = build.porch === 'full' && narrow ? 'portico' : build.porch ?? 'stoop';
  if (b.poly.length > 9 || s.area > 340) out.shutters = null;
  if (busy && two) { out.shutters = null; if (out.porch !== 'recessed') out.porch = 'stoop'; }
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
  if (wants && room) {
    const like = build.garage > 0 ? build : pick(around, id, 7, e => e.garage > 0), width = like?.garage ?? 4.9, at = drive >= 0 ? drive : chance(id, 8) < .5 ? 1 : 8;
    const pair = width >= 4.3 && s.wide > 9.5;
    out.garage = { type: 'attached', doors: width >= 6.9 && s.wide > 16 ? 3 : pair && (like?.garageDoors ?? 1) > 1 ? 2 : 1,
      wide: pair && !((like?.garageDoors ?? 1) === 2 && width < 5.8), side: at < 4 ? 'left' : at > 5 ? 'right' : 'centre', faces: 'street',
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
      this.#style = kind === HOUSE ? likelyHome(b, s, this.#town) : likelyOutbuilding(b, s, this.#town, kind);
    }
    return this.#style;
  }
}

/** Give every unseen house, outbuilding, works and shop a likely finish. Returns how many were given one. */
export function likelyStyles(course) {
  const town = new Evidence(), guesses = [];
  for (const b of course.buildings ?? []) {
    if (POOL[b.kind] === undefined || !(b.poly?.length > 2)) continue;
    if (b.kind === 'house') town.houses.push(b);
    if (b.style?.source === 'seen') town.seen.push(b);
    else if (unseen(b)) guesses.push(b);
  }
  if (!town.seen.length) return 0;
  for (const b of guesses) b.likely = new Likely(b, town);
  return guesses.length;
}

// Attached garages read from the drives in the aerial photos (0.33 m a pixel). A detector trained on the photo-matched
// homes found the paved strip from the road to the front wall; held-out homes agree on garage or none 82 percent of the
// time and on its side 83 percent. Each entry is a letter and the step from the last building id in base 36: A to J, the
// garage's place along the front in tenths from the viewer's left; K, hidden by trees or no road in front, so the neighbours
// decide. A house not listed shows no drive to its front wall.
let table = null;
function drives() {
  if (table) return table;
  table = new Map();
  let id = 0;
  for (const [, at, step] of DRIVES.matchAll(/([A-K])([0-9a-z]+)/g)) table.set(id += parseInt(step, 36), at === 'K' ? -1 : at.charCodeAt(0) - 65);
  return table;
}
const DRIVES = 'K6K5K1K1C1E2K6J1K4KnK3G3FaK6ImEaD5D1F1C2GdGdD4KkK2I1HcEaC3IaC2iKdHfB2H9G2B6K5G7C4C8B2HeIdD4I7J3H1B2B5D5C5A9H5G2J5A8CcCbIdA3AaC1FcC3K3K4B4C3H1B1A5B4B3' +
  'F3F2B2B3K6J3C2KoIaK1BbD3J2K3K2K1C1A4K2K3K1K1F2B5C5F2B2K9K3I3D2C7K4I1I1B1E2H1A1C1B1C1K6E1H1C2E5D7KcJgB6I6K7J1KaG4G8J4BcJ1aFaB3B2DqKwI1C5A4IhF1I4DuF7ql' +
  'I1I1J1B1B1J1J1B4B1B1J2C1B5Ks3r9A3mwgIao0B77t4A3p8oAws83HugyqJx4a5IaddfI5db80C16mt4A2kc69Bqo31H10xs4Fzl6vKhn5xKx848K1pbicK1b4byK1qbsrBpra3E12ibmB34efw' +
  'Kp5reHaoamEl7ixDvtmhK16r1lK401hrG1y6gG2p01yA3bnj0FvasoJ28a1D1endJssH8htvHg2mIlobE54jiB5up4K2v5bD1q72C1v3aK3gb9A5mm0I1xg5C455fB2jshK66dzC5kr7HvjB2ftd' +
  'HeitK4z2tH3ppIu6lK10u8E1ckxKcdeJ2brHokeB1501K1uoiA3c3pA2vl5B1oofKhomD26etH33dI1bvmKjmnA688zD20khK2sxqB1yywIe97B5f5qKg18J2rm5K2nzzF2tv4AambK2bd0Hx7v' +
  'KoerBlsrI1taqB6f80K1re6B38knC1eteD1etnA21aiCa3slC1o89B1vsfH21psB2rugK2tlaK3zw1K1gouK1wtdE1hxsB28dhF21juH1o3zK2cwdA2l0eH1hlqK4hxoH2e81I3btF1pi7K2qr7' +
  'K2axrK10dbCxxtJ15qnK13nwCchvBqlwJ4l6zK34ifK1olfH1tz2Kkz2K2ie0K2y1eKuv4JsmiF2zo7Jj8xK1vv4KczsdKebgqKvstK96jaK3ai8KvioK9giwK1jibI6napKz6cK28j1K32bhK4gaq' +
  'K71eaE3mrzA26sdK2n66K4domK1ionK4fk5K53n4C194hK17bfK55x8J7iu4K99qK7qqvH1256K5ucgK9rf6K3ibaK7kfsK67q2K5hkqJzwcK2zi5K2p3uB23uxK1owwK1lh8Kq43Abet0K1zcr' +
  'K18rqK1p6aKir7K3bvvC1n3jK2l2cK8xmK2bczJsdd8Bpnq0Kze9xK5aer1H158klH1lo9gHw57gKmop5Cdy27E20t0uC38puvJ3ff4aH2672kB79qzIh061I134goGnnz0KpefzE1xzuhK4adoy' +
  'JzevzAm5yhK3xjc4Cgy74B2re61D1lz0nCt5dnKhg5yBeeo9I4p76Kg51fK4h6tI7wh4B9lq6K9ydfF1n8goIor51Df7hK1iwkmH2hxcHggzxDqc9mB2z7gbKtjqaF2x4vrIpud2BrbkK2k8ob' +
  'K1o7mhDfy97I2fnlI1qfy0D1ktc7B19s57G266stC24i2gB1etlxKbpeeFj57xJzxpeI38zegF99rhGpgevK37kmEkskfDahewG17cpeCx6fqH3oyiI1tokKg50bC14648K1eek2K9b1gC12f4z' +
  'J1oevzE1dka3K1fhw5ItkfiB1aisaH442j0KnjsvK10hvpKut49KxipoHgc2iGu0s4J9991BflfkH4xdvrF2985Kco7sCiab8Kqte2B7micK177yfD1yqvJ40tb8K124mkB5r75H2ebe1Hm1cu' +
  'Db2ajK1vhzjIc5zaAfdkbJ15a7gIokvsA1jesyA1h6lnBd11Kn8o6Aw3faB1l5a7E4f2uC2yhltJsd4tFjmevF2s6qvEpgk9Kd6atIdpe8Krh8dH4cs4Kxj91Ikig7K2np30Boq0kIvmx6B5zdb' +
  'I8b9sA2yl6Aax3hHs741E8zz3Cyim4EorajI66n0lH88vbK1den1K10469C13xmiK3alneBcz1zoD1ywn9Kejf8KoxmdDwfy6Fd6hkBtsxjK1bu9fK1gaikGxecnI2300qFiwvtE1cf34Kh440' +
  'K2af5aE2dmbvE1sw1xJ22c3I2owk6K5e0I1h9atI5rooK1sxtnH20fqcC58bogK322t6KaxzkI2czloD1npuJ17dn8H7shgKfhgxK11fdgK44m1A2h7miGfudqK1grrjBtdk7Hte9iBe9n6K1hhq1' +
  'K15vl3H1zo91H1nuttK79ajJ7a1xJ16qlB1146gK5qcv2Afq3pG32l25E1r4wdB29uuwA13lvpB14e89DdgcyGlzz2G1pkfrExt5mC2v92nI907aK1czbgBbumkI25ellK15j2rK2irlhGxuze' +
  'F20kobG2rnh1Gd7v9A8k2rG13g5kI66zgD20jwmKb8c7IjpsaE1bd6KldxqK28feKjfq2JmwzbJ1rgekA3bczIdsw2B65xhIpqvmH1ncs8G4qprtK25qi0BccrkBq98dKa1fgK2dr01K253vG30w90' +
  'Hu3f3KaecvDt2b4K2j5l1K2ged0E13h3I836oH1zx6E26euxE280wfAky26D7bpkCggttD12mk6DgduiIk246Hcrw3KgnoyE3j2bG1r8qbKk4asK12u9qD109ocJ6yprI1jw6aH29xboAon4a' +
  'I1m11mIdefqF897gId3tjI5uv0EsadG2ubrEd4jnI4smqBrm1mAlumyH1u98vK124yCmjn3AbkfgI197m9Jn5jrCnv2tK3329A4e8sxHnguaJ16g7tH7ci0I7kyoF3hzjeIltp5D1pkw1J14hg' +
  'D3lbaHebx1Gos91Gtu4Kzv2uG6xy7I10wapC1c6dI20k7pFg7saH13rjiK2cme6K7boiH87fyKpg8vK1hmwjK3hh4KqyhzD12qoxI8nyuK1yk85B6xexDhuumHam88Kpn7gE21c57BoyvoI175tz' +
  'A7pzI553vbD3pk6kA9yqpJ14civJntzfB355cJ6nk9K25ykqKovkeHhyl9I4ch5G3mj4iFnubfKcsstB155piI8wmjK4k38H3x2iyI1f9dhCv16H1q7m0K721ofCrezlKvkmfK1jx9fGtnrgB1ti7g' +
  'I1mltyKsng2J1xvt1K1079kKlizbJ1fpjoH93uwK18qpmEdfcyDn5vpD8fviF3uk3J2judC2635wH1tk6Gdrf0H1oynxKdqzdBzqqlBm9taH2dakrBh40nK18qoBozqaKylmhA9gzaG4jrvDmp1c' +
  'CgghjK67skFjbkoC3gmlF1bu8kK7dshJdiqnJna1gE18q89FjnjvDqsp6HkvyxKmt8wHp9qgH2lvolKfrqrK9i67K1t3K16yprD18fjeK14b50D6ygvD10tr0Ht86Kmv8lK1aejfH2z08K17n8' +
  'K5m6rI1l7qjK206zxF14330A75goKqiv3K1uxiBz7y7K3fkh9K2rs6wI4ny7xK2h9s2CpmmjI8o7aK5jcqB14enyK10y9xHk4eG8xyrHe9fwG377afJ17y4lK1naz8K1audqF66ekK15ousKwz3i' +
  'Kxua2K4dgisK5k08qC1102iC4nc2rK66foE10otKt33gFg88bB317ehE1b9znBf0tqEizbcE55eqFclfpH253bkBah1jBnrkdK4b6o7Fl4b3J18vu9Hd9n2KbkkoCnrpjIzycuK1070tK1cg7c' +
  'E3pxgH33fkqBar55Gi8cH8jqpK5a69K38407B1alvuK4v9kK28phtB5g4uH1orasE1mcqtB1n207K1biljIjn3B1w3puG68f5IlqwzA17puzJv3n2A7dd4Fuvy8K164zwK1osd9I6s0xKihpmD3a51' +
  'H1zu3nJ843mH2v1o2H34w8Cgzx0G1kfwmK251uvK1z9dtKqtkfG1x84I85fbC170diK7r0fK6f9cH79ksEak9hF1bnajKe56Hj3jjB2fiifA2bd20H4oeiFg9tdKdz2sCathjKmjvwK3cj1I7re7' +
  'E1t4l5K1g02iB2ubhtFdub2C1l0ooIl0vaK1nbauC2nv5mIttetK35ssiK5zjsB1a1yuK6jq8z8K1A1Jkz9s4Ity00Hi505C1baqqH2ro9pCj68lI2ivkxF2l42Ace2fA5crchHcffjB6g5fH3azem' +
  'D17phlB1anx0IjorkI3txvfH1l1tbD6jw7A6hi0mA1f5zkG4zqyB4rb4H2pjyHxfqId5y7Ba5yaB13jbwI3ac7hHabgmI897uH1e5tbEcdndI5w99Cups3K1sn7hJhvgjHkx7bA2hwhmBcu9f' +
  'B28h72B2pf3IbcslIxgpwI1j2tjHmrxuHuik6B11sahB1mkvmH10zarD10m4sHn07fB7e8lJ1lmz4Hm7n1Ieb2gGywpiJ14gteH2f522HdxdrH1lysbI6r52A1yqlhG228mtIeuxjH1pnmgK1046l' +
  'C1g6g7K4exvkB1xslaId73B385riA15bmuH1i1hH12cnqK3njsmBa1twB4av43B2ui7rIbkvjApxxqGlizhIno9rA2nmkC10ifcHkpl2J2tgriIn50rH18w8jBg1xkC28dt1CdbmgI3cmvtBa0oq' +
  'Bc67kA5ndvrHkxmKegfjCa2nB17flmC3qtf6I1dczjI36qB1yl35H11mc1J2gp6fHm9fA1u14Ic6krI65rlH5xb7Awbq0KctqgC3wj1CwlnaC14p3qIbd7fBp02sH69czsK2ydwsJ9boeIk0bf' +
  'C2zsunAewplJ5smpG4b3vI2bj7sJ5bsiH1ebf7Ckm70oK6z9jF4i8ujE29od8I15nrhE2a7seIi78vC6s7yD1kfpaC58lngD2pmjI2szajDdkkfK21flkH1fatnC58qvyI7ug5qK4lfdoJ1uv0u' +
  'I2ut9H2wa1wD2a9p5K4g8ydC2kxwB1sr16I1axgnH2un19Il1mkH924vuG1n0q0C1fwlsI51alcH3ozlnJ528djD7nydhA6sr2C610oxB4es5gConyuIalifB12relIxs3jB8uc0oC8yurqA2iijz' +
  'H5uhu7J15bvrB131w9Bm1rrI2is7eA76mc4H3v6jeC1ig13K3tn4mB2auhsqE1hikuH1a29gK42eclD4axmaKjlstF1kfgB1ngi8K2qdv6GpwzoIvb9uC59nouK1ir7mA4zn05Keoj0K75onK269uz' +
  'H2et2nK14o80K1dp7nH1thhjB1jqbaB3rwhK1usbeK63bIkc8yK5mq5kC1jkydCwlonF12n22KrsdgE1ea01Kg7zeK2tcaK25epK5c1vK6dtgcI9x6jCiephC3jjciKw2m1KasdyK1rns5Kjlxn' +
  'K11w2K1bwlqK2c5jaKhqmaK1qz4oKnaizK332xK188qfCjinxKsju0K1e30jKm8zvK2vshbK4qyjJ2bbl7K1t8o0K8y5rKzq9wF5uaxFbfg2KepxcKl0bwK3op1I76t4Aca3rK1d1exK4x3vnK1398' +
  'BollqKsk1uK2syaK12kmdKarghEngk5K5a45K16m7cBu47wK17slzK38s8lK5ur0K276k5H3n3yK2uvabKfg6yH7uaoK13qj3Khfb2Kbgg8HlcmbKk96oK300gKhyxqKhlj0B4wfobAfe27Kiktn' +
  'Kvv60Kir23K5bgwkKrzbnK8i16K1auvqK5qe4F1wocvF1zte5Cac99K1uz5wCei3dF1sepjKqqw7K1i95CojxmK17zenK5vikHg6hkK8ec3K4zd6nE2ubpK12rmbD1aaewK100ajK2s406Bakhd' +
  'Kf768K2x54Kc6pjK11qo8K274r2J3zzshK2y2h4K72pd2K47bmK3rygaF1i8pvBai2Hq2vcE15figK1o4urKcpjvD265ayK3n2unKmyy5Eid1lK3nmz9K5tpauKlb7jK4hdooG15kpwJ27w6K1s428' +
  'Kxd0dKt5lqC6xn7A3k7i6F669gK3t7y9Keu00';
