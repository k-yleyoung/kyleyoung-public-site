import { nightclubSteps } from './nightclub-view.js';
import { createNightPatrons } from './night-patrons.js';
import { revueSteps } from './revue.js';
import { finish } from './stream-work.js';
import { buildSeasons } from './seasons-view.js';
import { buildRoller } from './roller-view.js';
import { buildBoji } from './boji-view.js';
import { evenLamps } from './interior-lights.js';
import { buildKingdom } from './kingdom-view.js';
// Interior meshes from an interiors.js layout: floors, walls, door frames and props, merged by material.
import * as THREE from 'three';
import { RIDGE_RAIL_ARMORY } from './armory-layout.js';
import { ARMORY_FINISH, armoryCeiling, armoryFloor, armoryGlass, armoryProp, armorySign } from './armory-interior-view.js';
import { CHILLICOTHE_CLUBHOUSE, INTERIOR, poolWater } from './interiors.js';
import { CLUBHOUSE_ROOMS, clubhouseCeilingRoom, clubhouseProp, clubhouseWallDetails } from './clubhouse-interior-view.js';
import { clubDisplays } from './golf-room-displays.js';
import { isGolfRoom, golfLightSteps, golfRoomMaterial } from './golf-room-light.js';
import { golfShopProp } from './golf-proshop-view.js';
import { GRAND_RIVER_GALLERIES } from './museum-campus.js';
import { MUSEUM_PROPS, museumParlorWalls, museumSign } from './museum-gallery-view.js';
import { FAST_LANE } from './venue-interiors.js';
import { FAST_LANE_PROPS, fastLaneCeiling, fastLaneFloor, fastLaneMask } from './fast-lane-view.js';
import { LIBRARY_PAINT, LIBRARY_PROPS, libraryBase, libraryCeiling, libraryFloor, libraryMillwork, librarySigns } from './youth-library-view.js';
import { DALE_INTERIOR } from './dale-interior.js';
import { daleDetails, daleDoor, daleFloor, daleProp, daleWall } from './dale-interior-view.js';
import { mainLibrarySteps } from './main-library-view.js';
import { buildMurrays } from './murrays-view.js';
import { buildSlicedBreadInterior } from './sliced-bread-view.js';
import { buildCulturalCorner } from './cultural-corner-view.js';
import { buildBlackwater } from './blackwater-view.js';
import { SWATCHES } from './park-center.js';
import { Mesher } from './vehicles-view.js';
import { Supercenter, marketFloor, marketMaterial } from './supercenter-interior.js';
import { venueCeilingRoom, venueFinish, venueProp, venueWallDetails } from './venue-interior-finishes.js';
import { serviceVenue } from './service-venues.js';
import { serviceInteriorDetails, serviceMenuBoard, serviceProp } from './service-venue-view.js';
import { placeSteps } from './place-view.js';
import { isHome } from './dwelling-view.js';
import { bakeServiceLight, serviceCeiling, serviceInteriorMaterial, serviceLights } from './service-venue-lighting.js';

const WALL_H = INTERIOR.wallHeight;
const WALL_T = 0.15; // matches interiors.js INTERIOR.wall, so walls look as thick as they collide
const DOOR_H = INTERIOR.doorHeight;

const _c = new THREE.Color();
/** sRGB hex to a linear [r, g, b] shade. */
function hex(h) { _c.setHex(h); return [_c.r, _c.g, _c.b]; }
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

const WOOD = hex(0x9a6b45);
const DARK_WOOD = hex(0x5a3a26);
const WHITE = hex(0xe9e6df);
const METAL = hex(0x8a9096);
const BLACKISH = hex(0x1b1d21);
const FABRICS = [0x5b6f8a, 0x8a5b4f, 0x6d7a55, 0x7d7268, 0x4f5f66, 0x9a8466].map(hex);
const BOOKS = [0xb5473a, 0x3f6aa0, 0xd8b44a, 0x4f8a5b, 0xe6e1d3, 0x6b4a7a].map(hex);
const HOUSE_WALLS = [0xe8dfcf, 0xe4dbc8, 0xcfd9d7, 0xdadcc8, 0xe5d2c5, 0xd5dae1];
const OAK_KITCHEN = [0xa77b4c, 0x615b4e];
const PAINTED_KITCHEN = [0xe4e2d9, 0x535758];
const BLUE_LIVING_ROOM = { seating: 0x4d5158, rug: 0x576b82 };
const RANCH_FINISH = {
  walls: [0xe8e0ce, 0xd5d9cf, 0xe8d8c7], floors: { living: [0xa98765, 'board'], kitchen: [0xd8cbb5, 'tile'] },
  kitchen: OAK_KITCHEN,
};
const HOUSE_FINISHES = {
  ranch: RANCH_FINISH,
  'raised-ranch': RANCH_FINISH,
  'split-level': {
    walls: [0xe2d7c7, 0xd9d9ca, 0xd4dbe0], floors: { living: [0xb4a494, 'plain'], hall: [0x9d7855, 'board'] },
    kitchen: PAINTED_KITCHEN, ...BLUE_LIVING_ROOM,
  },
  bungalow: {
    walls: [0xeddfd0, 0xe0d6b5, 0xcbd9d7], floors: { living: [0x996b4c, 'board'], hall: [0x996b4c, 'board'], kitchen: [0xd6cdba, 'tile'] },
    kitchen: OAK_KITCHEN,
  },
  'two-storey': {
    walls: [0xe8e1d9, 0xd9dce0, 0xe1d5ca], floors: { living: [0xb28a61, 'board'], hall: [0xb28a61, 'board'], bed: [0xc4b6a5, 'plain'] },
    kitchen: PAINTED_KITCHEN, ...BLUE_LIVING_ROOM,
  },
};
const BASIN = hex(0xb8c6ca);
const STONE = hex(0xa5a39a);

/** Floor finishes by room name: [colour, pattern] with pattern 'tile', 'board' or 'plain'. */
const FLOORS = [
  ['strength gym', 0x526165, 'tile'], ['collectibles floor', 0x967757, 'board'], ['listening corner', 0x76624f, 'board'],
  ['carhop counter', 0xb2c5b8, 'tile'], ['carryout lobby', 0xaebcc3, 'tile'],
  ['market kitchen', 0xc9bda6, 'tile'],
  ['shopping concourse', 0xcbbfaf, 'tile'], ['furniture showroom', 0xac8766, 'board'],
  ['formalwear boutique', 0xcab4ba, 'plain'],
  ['truck showroom',0xc4cbd1,'tile'], ['parts department',0x87979c,'plain'],
  ['career resource',0x8299a1,'plain'], ['workshop classroom',0x9ba8a6,'tile'],
  ['listing gallery',0xb09272,'board'], ['agent office',0xa9b6aa,'plain'],
  ['gymnasium', 0xc59b67, 'board'], ['bakery', 0xcac0a9, 'tile'], ['floral', 0x9cafa0, 'tile'],
  ['fitness', 0x68737a, 'plain'], ['shoe shop', 0xb99e83, 'board'],
  ['lanes', 0xa77b4c, 'board'], ['auditorium', 0x454354, 'plain'], ['gallery', 0xb49272, 'board'],
  ['wash', 0xc1d4cd, 'tile'], ['cafe', 0xad8a68, 'board'], ['diner', 0xcbb7a4, 'tile'], ['service bay', 0x999e9f, 'plain'],
  ['kitchen', 0xd9d4c8, 'tile'], ['bath', 0xc9d3d8, 'tile'], ['locker', 0xb9bec2, 'tile'],
  ['bed', 0xc2b49c, 'plain'], ['office', 0x8e98a3, 'plain'], ['flat', 0xb38a62, 'board'],
  ['living', 0xa9784d, 'board'], ['dining', 0x9c6f48, 'board'], ['bar', 0x6e4b33, 'board'],
  ['hall', 0xa47a52, 'board'], ['corridor', 0xa8a39a, 'plain'], ['lobby', 0xcfc9bd, 'tile'],
  ['shop', 0xd0ccc4, 'tile'], ['store', 0xd0ccc4, 'tile'], ['garage', 0x9d9b95, 'plain'],
  ['shed', 0x8f8b80, 'plain'], ['floor', 0xa9a7a1, 'plain'], ['back', 0x9a9892, 'plain'],
];

const WALLS = { house: 0xe8dfcf, apartments: 0xe3dccd, clubhouse: 0xd9dcc8, commercial: 0xe4e4e0, industrial: 0xc9ccce, civic: 0xe0ddd2, garage: 0xcfcbc2, shed: 0xc4b9a6 };

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function floorFor(name = '', finish) {
  const n = name.toLowerCase();
  const hit = FLOORS.find(([k]) => n.includes(k));
  if (hit) {
    const [colour, pattern] = finish?.floors[hit[0]] ?? hit.slice(1);
    return { colour: hex(colour), pattern };
  }
  const h = hashString(n);
  return { colour: scale(hex(0xb0a898), 0.85 + (h % 7) * 0.03), pattern: 'plain' };
}

/** A subdivided rectangle from corner a along edges u and v (so baked light varies across it). */
function panel(m, a, u, v, shade, want, cell = 1, pattern = null) {
  const lu = Math.hypot(...u), lv = Math.hypot(...v);
  const [cu, cv] = Array.isArray(cell) ? cell : [cell, cell];
  const nu = Math.max(1, Math.ceil(lu / cu)), nv = Math.max(1, Math.ceil(lv / cv));
  const at = (i, j) => [a[0] + (u[0] * i) / nu + (v[0] * j) / nv, a[1] + (u[1] * i) / nu + (v[1] * j) / nv, a[2] + (u[2] * i) / nu + (v[2] * j) / nv];
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const s = pattern ? pattern(i, j, shade) : shade;
      m.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), s, want);
    }
  }
}

/** A wall slab from (x1, z1) to (x2, z2), extended by half its thickness at each end. */
function wall(m, x1, z1, x2, z2, y0, y1, shade, top, trim = scale(shade, 0.7)) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  if (len < 1e-3) return;
  const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
  const nx = -tz, nz = tx;
  const e = WALL_T / 2;
  const ax = x1 - tx * e, az = z1 - tz * e;
  const L = len + WALL_T;
  const h = y1 - y0;
  for (const s of [-1, 1]) {
    const ox = nx * e * s, oz = nz * e * s;
    panel(m, [ax + ox, y0, az + oz], [tx * L, 0, tz * L], [0, h, 0], shade, [nx * s, 0, nz * s], 0.9);
  }
  for (const [px, pz, d] of [[ax, az, -1], [ax + tx * L, az + tz * L, 1]]) {
    m.quad([px - nx * e, y0, pz - nz * e], [px + nx * e, y0, pz + nz * e], [px + nx * e, y1, pz + nz * e], [px - nx * e, y1, pz - nz * e], shade, [tx * d, 0, tz * d]);
  }
  m.quad([ax - nx * e, y1, az - nz * e], [ax + nx * e, y1, az + nz * e], [ax + nx * e + tx * L, y1, az + nz * e + tz * L], [ax - nx * e + tx * L, y1, az - nz * e + tz * L], top, [0, 1, 0]);
  if (y0 < 0.01) {
    // Skirting board, a touch proud of the wall.
    m.geometry(new THREE.BoxGeometry(L, 0.1, WALL_T + 0.02), trim,
      new THREE.Matrix4().makeRotationY(-Math.atan2(tz, tx)).setPosition(ax + (tx * L) / 2, 0.05, az + (tz * L) / 2));
  }
}

function counterBase(m, L, D, h, colour) {
  m.box(L,h-.07,D-.06,0,(h-.07)/2,.017,colour);
  m.box(L,.07,D,0,h-.035,0,hex(0xc7c4b5));
  m.box(L*.93,.052,.043,0,.043,-D*.472,DARK_WOOD);
}

/** Props in their own frame: length along X, depth along Z, front facing -Z, floor at y = 0. */
function servingCounter(m, L, D, h, desserts) {
  const steel = hex(0xb9b7ae), dark = hex(0x39352f), oak = hex(0x9a6a42);
  m.box(L - .04, .89, D - .06, 0, .445, 0, oak);
  for (let y = .19; y < .9; y += .14) m.box(L - .12, .009, .012, 0, y, -D / 2 + .024, scale(oak, .75));
  m.box(L, .075, D, 0, .914, 0, dark);
  const colours = [0xe2ae55, 0xdccc95, 0xbb5e29, 0x708045, 0x935239, 0xfdcf7c, 0xeaba7a, 0xb55328].map(hex);
  const count = desserts ? 6 : 8;
  const stride = (L - .3) / count;
  for (let k = 0; k < count; k++) {
    const x = -L / 2 + .15 + (k + .5) * stride;
    const y = desserts ? 1.02 + .09 * (k % 2) : .983;
    if (desserts) {
      m.geometry(new THREE.CylinderGeometry(.18, .145, .045, 14), steel, new THREE.Matrix4().makeTranslation(x, y, .05));
      m.geometry(new THREE.CylinderGeometry(.133, .154, .06, 16), colours[k], new THREE.Matrix4().makeTranslation(x, y + .054, .05));
      m.box(.036, y - .97, .038, x, (y + .97) / 2, .05, steel);
    } else {
      m.box(stride - .045, .049, D * .62, x, y, 0, steel);
      m.box(stride - .097, .025, D * .52, x, y + .036, 0, colours[k]);
      for (let i = 0; i < 5; i++) {
        const dx = ((i * 13 + k * 5) % 9 - 4) * .029;
        const dz = ((i * 7 + k * 3) % 11 - 5) * .031;
        m.box(.075, .026, .071, x + dx, y + .057 + .013 * (i % 3), dz, scale(colours[k], 1.06 + .045 * i));
      }
      m.box(.024, .026, .25, x + .03, y + .073, -D * .26, dark, .21);
    }
  }
  for (const side of [-1, 1]) {
    m.box(.037, h - .93, .034, side * (L / 2 - .04), (h + .93) / 2, .03, steel);
    m.box(L - .04, .028, .038, 0, h - .036, side * .18, steel);
  }
  m.box(L - .12, .017, .32, 0, h - .043, 0, hex(0xd8e4df));
}

function diningSet(m, L, D) {
  const wood = hex(0xae7047), iron = hex(0x282829), vinyl = hex(0xaa4032);
  m.box(L * .64, .053, D * .56, 0, .753, 0, wood);
  for (const side of [-1, 1]) {
    m.box(.063, .73, .063, side * L * .19, .365, 0, iron);
    m.box(.064, .032, D * .45, side * L * .19, .036, 0, iron);
    for (const chairX of [-.26, .26]) {
      const z = side * D * .37;
      m.box(.43, .055, .34, chairX, .442, z, vinyl);
      for (const legX of [-.168, .168]) {
        m.box(.033, .41, .033, chairX + legX, .205, z - side * .138, iron);
        m.box(.033, .889, .033, chairX + legX, .445, z + side * .138, iron);
      }
      for (const y of [.654, .757, .872]) m.box(.35, .038, .03, chairX, y, z + side * .138, iron);
    }
  }
  m.box(.15, .13, .105, 0, .844, 0, iron);
  m.box(.115, .018, .075, 0, .917, 0, WHITE);
  m.box(.041, .122, .038, .14, .842, 0, vinyl);
}

const PROPS = {
  sofa(m, L, D, h, v, finish, prop) {
    const colour = prop?.colour ?? finish?.seating;
    const f = colour == null ? FABRICS[v % FABRICS.length] : hex(colour);
    const arm = Math.min(0.2, L * 0.12);
    m.box(L, 0.4, D, 0, 0.2, 0, scale(f, 0.85));
    m.box(L, h - 0.18, 0.22, 0, 0.18 + (h - 0.18) / 2, D / 2 - 0.11, f);
    for (const s of [-1, 1]) m.box(arm, 0.62, D, s * (L / 2 - arm / 2), 0.31, 0, scale(f, 0.9));
    const seats = L > 1.5 ? 2 : 1;
    const sw = (L - 2 * arm) / seats;
    for (let k = 0; k < seats; k++) m.box(sw - 0.03, 0.12, D - 0.26, -L / 2 + arm + sw * (k + 0.5), 0.46, -0.11, scale(f, 1.08));
  },
  table(m, L, D, h, v) {
    const w = v % 2 ? WOOD : DARK_WOOD;
    m.box(L, 0.05, D, 0, h - 0.025, 0, w);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.06, h - 0.05, 0.06, sx * (L / 2 - 0.07), (h - 0.05) / 2, sz * (D / 2 - 0.07), scale(w, 0.8));
  },
  bed(m, L, D, h, v, finish, prop) {
    const f = prop?.colour == null ? FABRICS[(v + 2) % FABRICS.length] : hex(prop.colour);
    m.box(L, 0.3, D, 0, 0.15, 0, DARK_WOOD);
    m.box(L - 0.06, h - 0.3, D - 0.1, 0, 0.3 + (h - 0.3) / 2, 0.02, WHITE);
    m.box(L, h + 0.45, 0.07, 0, (h + 0.45) / 2, D / 2 - 0.035, DARK_WOOD);
    m.box(L - 0.02, 0.07, D * 0.62, 0, h + 0.02, -D / 2 + D * 0.31 + 0.02, f);
    const pw = L > 1.2 ? (L - 0.3) / 2 : L - 0.2;
    for (let k = 0; k < (L > 1.2 ? 2 : 1); k++) m.box(pw, 0.1, 0.38, L > 1.2 ? (k ? 1 : -1) * (pw / 2 + 0.05) : 0, h + 0.04, D / 2 - 0.3, scale(WHITE, 1.05));
  },
  counter(m, L, D, h) {
    m.box(L, h - 0.04, D - 0.04, 0, (h - 0.04) / 2, 0.02, WHITE);
    m.box(L, 0.04, D, 0, h - 0.02, 0, hex(0x5d5d5a));
    for (let x = -L / 2 + 0.3; x < L / 2 - 0.1; x += 0.6) m.box(0.012, h - 0.18, 0.01, x + 0.3, (h - 0.04) / 2, -D / 2 + 0.035, scale(WHITE, 0.6));
  },
  'kitchen-counter'(m, L, D, h, v, finish) {
    const cabinet = finish?.kitchen ? hex(finish.kitchen[0]) : [WHITE, WOOD, hex(0x60736b)][v % 3];
    const worktop = finish?.kitchen ? hex(finish.kitchen[1]) : v % 2 ? STONE : hex(0x524d48);
    m.box(L - 0.04, h - 0.12, D - 0.045, 0, (h - 0.04) / 2 + 0.04, 0.012, cabinet);
    m.box(L, 0.045, D, 0, h - 0.0225, 0, worktop);
    m.box(L - 0.035, 0.09, D - 0.13, 0, 0.045, 0.035, scale(cabinet, 0.64));
    for (const x of [-0.75, -0.25, 0.25, 0.75]) {
      m.box(L / 4 - 0.02, h - 0.2, 0.018, x * L / 2, (h - 0.04) / 2 + 0.032, -D / 2 + 0.026, scale(cabinet, 0.93));
      m.box(Math.min(0.18, L / 9), 0.022, 0.026, x * L / 2, h - 0.14, -D / 2 + 0.008, METAL);
    }
    const sink = -L * 0.22;
    m.box(0.53, 0.012, 0.34, sink, h + 0.006, -0.02, METAL);
    m.box(0.435, 0.013, 0.245, sink, h + 0.009, -0.02, BASIN);
    m.beam([sink, h, 0.16], [sink, h + 0.145, 0.16], 0.019, 0.019, METAL, 8);
    m.beam([sink, h + 0.145, 0.16], [sink, h + 0.145, 0.055], 0.019, 0.015, METAL, 8);
    const cooktop = L * 0.23;
    m.box(0.55, 0.012, 0.44, cooktop, h + 0.006, 0, BLACKISH);
    for (const x of [-0.135, 0.135]) for (const z of [-0.11, 0.1]) {
      m.beam([cooktop + x, h + 0.01, z], [cooktop + x, h + 0.018, z], 0.079, 0.079, scale(METAL, 0.44), 10);
    }
  },
  vanity(m, L, D, h, v, finish, prop) {
    const cabinet = prop?.colour == null ? (v % 2 ? WHITE : WOOD) : hex(prop.colour);
    m.box(L - 0.05, h - 0.05, D - 0.035, 0, (h - 0.05) / 2, 0.012, cabinet);
    m.box(L, 0.045, D, 0, h - 0.0225, 0, WHITE);
    m.box(L * 0.54, 0.009, D * 0.55, 0, h + 0.004, -0.035, BASIN);
    m.beam([0, h, D * 0.3], [0, h + 0.13, D * 0.3], 0.017, 0.017, METAL, 8);
    m.beam([0, h + 0.13, D * 0.3], [0, h + 0.13, D * 0.14], 0.017, 0.015, METAL, 8);
    m.box(L * 0.83, 0.58, 0.045, 0, h + 0.46, D / 2 - 0.024, DARK_WOOD);
    m.box(L * 0.75, 0.51, 0.008, 0, h + 0.46, D / 2 - 0.05, hex(0xa4c3c6));
    for (const x of [-L / 4, L / 4]) m.box(0.118, 0.022, 0.025, x, h - 0.16, -D / 2, METAL);
  },
  toilet(m, L, D, h) {
    m.box(L * 0.94, h * 0.65, D * 0.32, 0, h * 0.65, D * 0.32, WHITE);
    m.box(L * 0.99, 0.042, D * 0.34, 0, h - 0.019, D * 0.32, WHITE);
    m.beam([0, 0, -D * 0.13], [0, h * 0.55, -D * 0.13], L * 0.32, L * 0.49, WHITE, 12);
    m.beam([0, h * 0.54, -D * 0.13], [0, h * 0.59, -D * 0.13], L * 0.49, L * 0.49, WHITE, 12);
    m.beam([0, h * 0.585, -D * 0.13], [0, h * 0.595, -D * 0.13], L * 0.32, L * 0.3, BASIN, 12);
    m.box(0.055, 0.017, 0.025, L / 3, h * 0.87, D * 0.15, METAL);
  },
  tub(m, L, D, h) {
    const rim = 0.065;
    m.box(L, h * 0.32, D, 0, h * 0.16, 0, WHITE);
    for (const side of [-1, 1]) {
      m.box(L, h, rim, 0, h / 2, side * (D - rim) / 2, WHITE);
      m.box(rim, h, D - 2 * rim, side * (L - rim) / 2, h / 2, 0, WHITE);
    }
    m.box(L - 2 * rim, 0.01, D - 2 * rim, 0, h * 0.32 + 0.005, 0, scale(WHITE, 0.77));
    m.beam([L * 0.4, h * 0.32, 0], [L * 0.4, h * 0.34, 0], 0.026, 0.026, METAL, 8);
    m.beam([L * 0.42, h, D * 0.4], [L * 0.42, h + 0.17, D * 0.4], 0.02, 0.02, METAL, 8);
    m.beam([L * 0.42, h + 0.17, D * 0.4], [L * 0.42, h + 0.17, D * 0.25], 0.02, 0.016, METAL, 8);
  },
  nightstand(m, L, D, h, v) {
    const w = v % 2 ? WOOD : scale(WHITE, 0.84);
    m.box(L, h - 0.06, D, 0, h / 2 + 0.03, 0, w);
    for (const y of [h * 0.36, h * 0.72]) {
      m.box(L - 0.035, h * 0.33, 0.018, 0, y, -D / 2 + 0.006, scale(w, 0.9));
      m.box(L * 0.24, 0.026, 0.024, 0, y, -D / 2 - 0.006, METAL);
    }
    m.beam([0, h, 0.056], [0, h + 0.24, 0.056], 0.038, 0.025, DARK_WOOD, 8);
    m.beam([0, h + 0.20, 0.056], [0, h + 0.38, 0.056], 0.129, 0.082, hex(0xe5d2a0), 10);
  },
  shelf(m, L, D, h, v) {
    m.box(L, h, 0.03, 0, h / 2, D / 2 - 0.015, scale(WOOD, 0.75));
    for (const s of [-1, 1]) m.box(0.03, h, D, s * (L / 2 - 0.015), h / 2, 0, WOOD);
    const levels = Math.max(2, Math.round(h / 0.42));
    for (let k = 0; k <= levels; k++) {
      const y = 0.04 + ((h - 0.06) * k) / levels;
      m.box(L - 0.06, 0.025, D - 0.03, 0, y, 0, WOOD);
      if (k === levels) continue;
      // Books or boxes standing on the shelf.
      let x = -L / 2 + 0.06;
      let n = v * 7 + k * 13;
      while (x < L / 2 - 0.12) {
        const w = 0.05 + ((n * 37) % 5) * 0.02;
        const bh = Math.min((h - 0.06) / levels - 0.06, 0.18 + ((n * 17) % 4) * 0.04);
        if ((n * 11) % 9 !== 0) m.box(w - 0.01, bh, D * 0.7, x + w / 2, y + 0.0125 + bh / 2, 0.02, BOOKS[n % BOOKS.length]);
        x += w;
        n++;
      }
    }
  },
  chair(m, L, D, h, v) {
    const w = v % 2 ? WOOD : DARK_WOOD;
    const seat = Math.min(0.46, h);
    m.box(L, 0.05, D, 0, seat - 0.025, 0, w);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.04, seat - 0.05, 0.04, sx * (L / 2 - 0.04), (seat - 0.05) / 2, sz * (D / 2 - 0.04), scale(w, 0.8));
    if (h > seat + 0.15) m.box(L, h - seat, 0.04, 0, seat + (h - seat) / 2, D / 2 - 0.02, w);
  },
  tv(m, L, D, h) {
    const stand = Math.min(0.45, h * 0.45);
    m.box(L, stand, D, 0, stand / 2, 0, DARK_WOOD);
    const sh = Math.max(0.2, h - stand - 0.05);
    m.box(L * 0.92, sh, 0.05, 0, stand + 0.05 + sh / 2, D / 2 - 0.08, BLACKISH);
    m.box(L * 0.86, sh * 0.86, 0.01, 0, stand + 0.05 + sh / 2, D / 2 - 0.11, hex(0x223042));
  },
  fridge(m, L, D, h) {
    const c = hex(0xdfe2e4);
    m.box(L, h, D, 0, h / 2, 0, c);
    m.box(L + 0.004, 0.012, 0.02, 0, h * 0.66, -D / 2, scale(c, 0.5));
    for (const y of [h * 0.82, h * 0.42]) m.box(0.025, 0.3, 0.04, L / 2 - 0.08, y, -D / 2 - 0.02, METAL);
  },
  rack(m, L, D, h, v) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.05, h, 0.05, sx * (L / 2 - 0.025), h / 2, sz * (D / 2 - 0.025), hex(0x3f6fa8));
    const levels = Math.max(2, Math.round(h / 0.6));
    for (let k = 0; k <= levels; k++) {
      const y = 0.1 + ((h - 0.12) * k) / levels;
      m.box(L, 0.03, D, 0, y, 0, METAL);
      if (k === levels) continue;
      let n = v + k * 5;
      for (let x = -L / 2 + 0.1; x < L / 2 - 0.4; x += 0.55) {
        if (n++ % 4 === 3) continue;
        const bh = Math.min(0.35, (h - 0.12) / levels - 0.08);
        m.box(0.45, bh, D * 0.8, x + 0.25, y + 0.015 + bh / 2, 0, hex(n % 2 ? 0xa98457 : 0x93714b));
      }
    }
  },
  'bowling-lane'(m, L, D) {
    m.box(L, .10, D, 0, .05, 0, hex(0xcc9b5b));
    for (const side of [-1, 1]) m.box(.10, .052, D, side * (L / 2 - .05), .112, 0, DARK_WOOD);
    m.box(L - .22, .009, .035, 0, .107, -D / 2 + .6, DARK_WOOD);
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        const x = .18 * (i - row / 2), z = D / 2 - 1.05 + row * .19;
        m.beam([x,.105,z], [x,.26,z], .049, .063, WHITE, 6);
        m.beam([x,.26,z], [x,.37,z], .063, .031, WHITE, 6);
        m.beam([x,.37,z], [x,.405,z], .032, .033, hex(0xb54443), 6);
        m.beam([x,.405,z], [x,.45,z], .034, .025, WHITE, 6);
      }
    }
  },
  'arcade-cabinet'(m, L, D, h, v, finish, prop) {
    const game = prop?.game ?? (v % 2 ? 'river' : 'signal');
    const paint = hex({river:0x386c70, signal:0x915768, hoops:0x97553b}[game]);
    m.box(L, h * .46, D * .93, 0, h * .23, 0, paint);
    m.box(L * .94, h * .43, D * .64, 0, h * .67, D * .10, BLACKISH);
    m.box(L * .76, h * .26, .025, 0, h * .68, -D * .23, hex(0x67b5b1));
    const z=-D*.23-.017, base=h*.68;
    if(game==='hoops'){
      m.box(L*.67,h*.23,.008,0,base,z,hex(0x355a57));
      m.box(L*.27,h*.088,.008,0,base+.093,z-.008,WHITE);
      m.box(L*.13,.011,.008,0,base+.045,z-.013,hex(0xd9743e));
      m.beam([-L*.18,base-.025,z-.015],[-L*.18,base-.025,z-.023],.042,.042,hex(0xf3ab63),10);
    }else if(game==='river'){
      for(const side of [-1,1]){
        m.box(.07,.09,.010,side*L*.23,base+.045,z,hex(side<0?0xce6c44:0x6a975d));
        m.box(.09,.012,.01,side*L*.23,base-.002,z-.008,WHITE);
      }
      m.box(.055,.11,.012,0,base-.09,z,hex(0x344f69));
    }else{
      for(let i=-1;i<=1;i++){
        m.box(L*.64,.016,.010,0,base+i*.09,z,hex(0x42505c));
        m.box(.016,.22,.010,i*L*.18,base,z,hex(0x42505c));
      }
      m.box(L*.18,.025,.012,-L*.09,base,z-.008,hex(0xf3bd55));
    }
    m.box(L, h * .11, D * .80, 0, h * .94, D * .05, paint);
    m.box(L, .075, D * .47, 0, h * .48, -D * .24, DARK_WOOD);
    m.box(.06, .09, .06, -L * .22, h * .48 + .08, -D * .33, METAL);
    m.box(.085, .025, .085, L * .22, h * .48 + .05, -D * .33, hex(0xe4a447));
  },
  screen(m, L, D, h) {
    m.box(L, h, D, 0, h / 2, 0, BLACKISH);
    const imageWidth = Math.min(L * .9, h * .71 * 16 / 9);
    m.box(imageWidth + .12, h * .75, .035, 0, h * .55, -D / 2, hex(0x454342));
    // Pleated curtains flank the projected image.
    const span = (L - imageWidth) / 2;
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      const x = side * (imageWidth / 2 + span * (i + .5) / 8);
      m.box(span / 8 + .001, h * .94, .07, x, h * .49, -D / 2, hex(i % 2 ? 0x632e3a : 0x773744));
    }
  },
  'seat-row'(m, L, D, h) {
    const seats = Math.max(1, Math.floor(L / .61)), spacing = L / seats;
    const fabric = hex(0x884654);
    m.box(L - .12, .24, D * .5, 0, .25, 0, BLACKISH);
    for (let i = 0; i < seats; i++) {
      const x = -L / 2 + spacing * (i + .5);
      m.box(spacing - .08, .14, D * .85, x, .45, 0, fabric);
      m.box(spacing - .07, h - .44, .12, x, .44 + (h - .44) / 2, D / 2 - .06, fabric);
      m.box(.06, .08, D * .63, x + spacing / 2 - .04, .62, 0, BLACKISH);
    }
  },
  'bread-slicer-exhibit'(m, L, D, h) {
    const enamel = hex(0x477166), brass = hex(0xb99860);
    // An original display model of the early bread machine, on a low museum plinth.
    m.box(L, 0.13, D, 0, 0.065, 0, DARK_WOOD);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      m.box(0.09, h * 0.38, 0.09, x * L * 0.35, h * 0.25, z * D * 0.3, enamel);
    }
    m.box(L * 0.85, 0.14, D * 0.77, 0, h * 0.49, 0, enamel);
    m.box(L * 0.59, h * 0.44, D * 0.59, -L * 0.08, h * 0.75, 0, enamel);
    m.box(L * 0.34, 0.08, D * 0.62, L * 0.28, h * 0.59, 0, METAL);
    for (let i = 0; i < 6; i++) {
      const x = L * (0.19 + i * 0.035);
      m.box(0.054, 0.17, 0.22, x, h * 0.62 + 0.08, 0, hex(i === 5 ? 0xbc824b : 0xe4c48d));
    }
    m.beam([-L * 0.22, h * 0.74, -D * 0.3], [-L * 0.22, h * 0.74, -D * 0.37], 0.16, 0.16, brass, 12);
  },
  'soda-fountain'(m, L, D, h) {
    m.box(L, h * 0.55, D * 0.8, 0, h * 0.275, D * 0.06, hex(0x9a5443));
    m.box(L, 0.07, D, 0, h * 0.57, 0, hex(0xe2d4ae));
    m.box(L * 0.76, h * 0.3, 0.12, 0, h * 0.76, D * 0.38, hex(0x8aab9a));
    for (const x of [-0.25, 0, 0.25]) {
      m.beam([x * L, h * 0.6, 0], [x * L, h * 0.85, 0], 0.036, 0.036, METAL, 8);
      m.beam([x * L, h * 0.85, 0], [x * L, h * 0.81, -D * 0.15], 0.035, 0.03, METAL, 8);
      m.beam([x * L, h * 0.6, -D * 0.15], [x * L, h * 0.68, -D * 0.15], 0.047, 0.062, WHITE, 8);
    }
  },
  'lifting-platform'(m,L,D,h) {
    m.box(L,.07,D,0,.036,0,BLACKISH);
    m.box(L*.47,.012,D*.91,0,.076,0,WOOD);
    for(const side of [-1,1]) {
      const x=side*L*.29;
      m.box(.07,h-.09,.08,x,h/2,D*.15,hex(0x65777b));
      m.box(.125,.075,D*.68,x,.11,D*.10,METAL);
      m.box(.15,.052,.24,x,1.24,D*.11,METAL);
      for(let i=0;i<7;i++) m.box(.028,.029,.013,x,.74+i*.15,D*.13,BLACKISH);
    }
    m.box(L*.60,.065,.08,0,h-.04,D*.15,METAL);
    m.beam([-L*.45,1.32,D*.095],[L*.45,1.32,D*.095],.027,.027,METAL,12);
    for(const side of [-1,1]) for(let i=0;i<3;i++){
      const x=side*(L*.32+i*.067), radius=.217-i*.027;
      m.beam([x-.022,1.32,D*.095],[x+.022,1.32,D*.095],radius,radius,[hex(0x3f736c),hex(0xb4864b),BLACKISH][i],16);
    }
  },
  'tabletop-receiver'(m,L,D,h) {
    counterBase(m,L,D,.73,WOOD);
    const face=-D*.33;
    m.box(L*.78,.48,D*.55,0,h-.29,0,DARK_WOOD);
    m.box(L*.37,.25,.025,-L*.15,h-.30,face+.03,hex(0xc09155));
    for(let i=0;i<9;i++) m.box(.018,.23,.03,-L*.31+i*L*.039,h-.30,face+.012,DARK_WOOD);
    m.box(L*.29,.10,.036,L*.20,h-.22,face+.03,hex(0xd9d5aa));
    for(let i=0;i<8;i++) m.box(.012,i%2?.035:.058,.037,L*.08+i*L*.035,h-.22,face+.016,BLACKISH);
    for(const x of [L*.10,L*.29]) m.beam([x,h-.39,face+.05],[x,h-.39,face-.015],.049,.044,METAL,12);
    m.beam([L*.29,h-.05,D*.12],[L*.44,h,D*.18],.014,.008,METAL);
  },
  'record-crate'(m,L,D,h) {
    counterBase(m,L,D,h*.35,DARK_WOOD);
    m.box(L,.12,D,0,h*.42,0,WOOD);
    for(const side of [-1,1]) {
      m.box(.055,h*.32,D,side*(L/2-.028),h*.57,0,WOOD);
      m.box(L,.18,.047,0,h*.5,side*(D/2-.027),WOOD);
    }
    for(let box=0;box<2;box++) for(let i=0;i<6;i++){
      const x=(box-.5)*L*.46, z=(i-2.5)*D*.113;
      const y=h*(.70+.018*(i%3));
      m.box(L*.36,h*.48,.028,x,y,z,BOOKS[(box*3+i)%BOOKS.length],-.095);
      if(i===0) {
        m.beam([x,y,z-.02],[x,y,z-.034],.128,.128,BLACKISH,16);
        m.beam([x,y,z-.033],[x,y,z-.041],.045,.045,hex(0xe3b56d),12);
      }
    }
  },
  'order-pass'(m,L,D,h) {
    counterBase(m,L,D,.92,hex(0x668f89));
    for(const s of [-1,1]) m.box(.047,h-.92,.047,s*L*.46,(h+.92)/2,D*.37,METAL);
    m.box(L,.34,.058,0,h-.17,D*.37,hex(0x9c473c));
    for(let i=0;i<3;i++) {
      const x=(i-1)*L*.31;
      m.box(L*.255,.225,.020,x,h-.17,D*.31,hex(0xf5e0b5));
      for(let j=0;j<3;j++) m.box(L*(j===2?.13:.18),.011,.014,x,h-.12-j*.045,D*.287,hex(0x965946));
    }
    m.beam([-L*.28,.96,-D*.21],[-L*.28,1.06,-D*.21],.103,.062,METAL,14);
    for(const x of [.18,.38]) m.beam([x,.95,0],[x,1.1,0],.065,.078,WHITE,12);
  },
  'shake-mixer'(m,L,D,h) {
    counterBase(m,L,D,.84,hex(0x809a91));
    for(let i=0;i<3;i++) {
      const x=(i-1)*L*.29, colour=i%2?hex(0xa95b50):hex(0x478a83);
      m.box(.35,.07,.39,x,.91,0,colour);
      m.box(.095,.48,.1,x,1.13,D*.18,colour);
      m.loft([[h-.14,.14,.14,0,x],[h-.06,.155,.15,0,x],[h,.10,.095,0,x]],12,colour);
      m.beam([x,.96,-.035],[x,1.19,-.035],.085,.105,METAL,12);
      m.beam([x,1.19,-.035],[x,h-.10,-.035],.013,.013,METAL);
    }
  },
  'pizza-pickup'(m,L,D,h) {
    for(const x of [-1,1]) for(const z of [-1,1])
      m.box(.05,h,.05,x*(L/2-.04),h/2,z*(D/2-.04),hex(0x496077));
    for(let i=0;i<3;i++) {
      const y=.23+i*(h-.4)/2;
      m.box(L,.052,D,0,y,0,METAL);
      for(let j=0;j<2;j++) for(let k=0;k<=((i+j)%3);k++){
        const x=(j-.5)*L*.45,z=(k%2)*.022;
        m.box(.57,.066,.49,x,y+.06+k*.074,z,hex(0xc5a273));
        m.box(.30,.014,.26,x,y+.098+k*.074,z,hex(0x9b5142));
      }
    }
  },
  'pizza-oven'(m,L,D,h) {
    for(const x of [-1,1]) for(const z of [-1,1])
      m.box(.09,.52,.09,x*L*.42,.26,z*D*.37,METAL);
    for(let level=0;level<2;level++){
      const y=.49+level*.62;
      m.box(L*.86,.52,D*.85,0,y+.26,.03,hex(0x7d8587));
      m.box(L*.59,.15,.03,-.04,y+.20,-D*.41,BLACKISH);
      m.box(L*.68,.045,.23,-.04,y+.12,-D*.39,METAL);
      m.box(.19,.12,.032,L*.33,y+.30,-D*.416,hex(0xaf6845));
      m.box(L*.9,.05,D*.92,0,y+.51,.02,METAL);
    }
  },
  'pizza-warmer'(m,L,D,h) {
    counterBase(m,L,D,.85,hex(0x88483f));
    for(const x of [-1,1]) for(const z of [-1,1])
      m.box(.04,.63,.04,x*L*.43,1.19,z*D*.40,METAL);
    for(const y of [.90,1.18]) {
      m.box(L*.89,.04,D*.86,0,y,0,METAL);
      for(const x of [-L*.22,L*.22]){
        m.beam([x,y+.023,0],[x,y+.055,0],.242,.228,hex(0xdca64e),16);
        for(let i=0;i<5;i++){const a=i*Math.PI*.4,xx=x+Math.cos(a)*.135,zz=Math.sin(a)*.135;
          m.beam([xx,y+.054,zz],[xx,y+.061,zz],.035,.035,hex(0xac533e),8);}
      }
    }
    m.box(L*.97,.12,D*.94,0,h-.065,0,hex(0x994e3b));
  },
  'coffee-island'(m,L,D,h) {
    counterBase(m,L,D,.84,hex(0x746656));
    for(let i=0;i<3;i++){
      const x=(i-1)*L*.28;
      m.beam([x,.89,0],[x,h-.055,0],.135,.15,METAL,14);
      m.beam([x,h-.055,0],[x,h,0],.16,.115,BLACKISH,14);
      m.box(.13,.09,.022,x,1.17,-.14,BOOKS[i]);
      m.box(.041,.068,.08,x,1.04,-.18,BLACKISH);
    }
  },
  'field-deck'(m,L,D,h) {
    counterBase(m,L,D,.72,DARK_WOOD);
    m.box(L*.71,.17,D*.63,0,.84,0,hex(0x596468));
    for(const x of [-L*.17,L*.17]){
      m.beam([x,.925,.022],[x,.956,.022],.155,.155,DARK_WOOD,20);
      m.beam([x,.956,.022],[x,.971,.022],.13,.13,METAL,16);
      for(let i=0;i<3;i++){const a=i*Math.PI*2/3,xx=x+Math.cos(a)*.07,zz=.022+Math.sin(a)*.07;
        m.beam([xx,.971,zz],[xx,.978,zz],.032,.032,BLACKISH,8);}
    }
    for(let i=0;i<4;i++) m.box(.072,.025,.077,(i-1.5)*.1,.939,-D*.225,i===3?hex(0xb54b41):WHITE);
    m.beam([L*.35,.82,D*.21],[L*.38,h,D*.22],.016,.016,METAL);
  },
  'guide-rack'(m, L, D, h) {
    m.box(L, 0.08, D, 0, 0.04, 0, DARK_WOOD);
    m.box(L, h, 0.12, 0, h / 2, D * 0.3, WOOD);
    for (let tier = 0; tier < 3; tier++) {
      const y = h * (0.25 + tier * 0.28);
      m.box(L, 0.05, D * 0.74, 0, y, 0, WOOD);
      for (let i = 0; i < 3; i++) m.box(L * 0.23, 0.21, 0.035, (i-1)*L*0.29, y+0.13, -D*0.17, BOOKS[(i+tier)%BOOKS.length]);
    }
  },
  'display-case'(m, L, D, h, v) {
    m.box(L, .69, D, 0, .345, 0, DARK_WOOD);
    m.box(L, .045, D, 0, .714, 0, hex(0xcabf9c));
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(.035, h - .74, .035, x * (L / 2 - .03), (h + .74) / 2, z * (D / 2 - .03), METAL);
    m.box(L, .035, D, 0, h, 0, hex(0xa9c3bc));
    // Miniature rolling stock on a rail plinth, an original nod to the local museum's railroad exhibit.
    m.box(L * .72, .04, .2, 0, .76, 0, BLACKISH);
    for (const x of [-.22, .17]) {
      m.box(L * .3, .17, .16, L * x, .88, 0, v % 2 ? hex(0x45635a) : hex(0x925146));
      m.box(L * .34, .035, .19, L * x, .982, 0, BLACKISH);
    }
  },
  washer(m, L, D, h) {
    for (const k of [-1, 0, 1]) {
      const x = k * L / 3;
      m.box(L / 3 - .025, h, D, x, h / 2, 0, WHITE);
      m.beam([x,h * .50,-D / 2], [x,h * .50,-D / 2 - .03], .25, .24, METAL, 14);
      m.beam([x,h * .50,-D / 2 - .03], [x,h * .50,-D / 2 - .046], .185, .185, hex(0x3a5260), 14);
      m.box(.30, .075, .017, x, h * .84, -D / 2, BLACKISH);
    }
  },
  booth(m, L, D, h) {
    const seat = hex(0x8b453b);
    for (const side of [-1, 1]) {
      m.box(L, .44, .32, 0, .22, side * (D / 2 - .16), seat);
      m.box(L, h - .4, .12, 0, .4 + (h - .4) / 2, side * (D / 2 - .06), seat);
    }
    m.box(.12, .7, .14, 0, .35, 0, METAL);
    m.box(L * .82, .07, D * .38, 0, .735, 0, hex(0xd9b58e));
  },
  fireplace(m,L,D,h){
    m.box(L,h,D,0,h/2,0,STONE);m.box(L*.62,h*.63,.035,0,h*.38,-D/2,BLACKISH);
    m.box(L*.93,.09,D,0,h*.93,0,DARK_WOOD);
    for(let i=0;i<5;i++){
      const x=(i-2)*L*.087, top=h*(i%2?.43:.55);
      m.beam([x,h*.15,-D*.57],[x+.03,top,-D*.57],.07,.012,hex(i%2?0xe48635:0xe5bb5b),6);
    }
  },
  'pool-table'(m, L, D, h) {
    m.box(L,.15,D,0,h-.075,0,DARK_WOOD); m.box(L-.13,.025,D-.13,0,h,0,hex(0x316e61));
    for(const x of [-1,1]) for(const z of [-1,1]) m.box(.12,h-.15,.12,x*L*.39,(h-.15)/2,z*D*.35,DARK_WOOD);
    for(let i=0;i<6;i++) m.box(.06,.045,.055,(i%3-1)*.08,h+.035,Math.floor(i/3)*.07,BOOKS[i]);
  },
  'bakery-case'(m,L,D,h) {
    m.box(L,h*.48,D,0,h*.24,0,WOOD);
    for(const y of [h*.5,h*.75,h*.99]) m.box(L,.035,D,0,y,0,METAL);
    for(const x of [-1,1]) for(const z of [-1,1]) m.box(.04,h*.51,.04,x*(L/2-.02),h*.75,z*(D/2-.02),METAL);
    for(let i=0;i<6;i++) for(const y of [.53,.78]) m.box(.22,.09,.19,(i-2.5)*L/7,h*y+.035,0,i%2?hex(0xc77e40):hex(0xe8b971));
  },
  'flower-stand'(m,L,D,h) {
    m.box(L,.07,D,0,h*.33,0,WOOD); m.box(L*.82,h*.32,D*.76,0,h*.16,0,DARK_WOOD);
    for(let i=0;i<4;i++){const x=(i-1.5)*L/4.6;
      m.beam([x,h*.36,0],[x,h*.58,0],.09,.14,METAL,7);
      for(const side of [-1,0,1]){const xx=x+side*.075, top=h*(side===0?.97:.84);
        m.beam([x,h*.52,0],[xx,top,0],.014,.014,hex(0x46704c),5);
        m.beam([xx,top,0],[xx,top+.055,0],.063,.04,BOOKS[(i+2)%6],6);}
    }
  },

  'tire-display'(m,L,D,h) {
    m.box(L,.12,D,0,.06,0,hex(0x254454));
    for(const side of [-1,1]) m.box(.055,h,.055,side*L*.46,h/2,D*.30,METAL);
    m.box(L,.18,.045,0,h-.09,D*.30,hex(0x385d70));
    for(const y of [h*.30,h*.73]) {
      m.box(L,.04,.25,0,y-.25,0,METAL);
      for(const i of [-1,0,1]) {
        const x=i*L*.29;
        m.beam([x,y,.13],[x,y,-.13],.245,.245,BLACKISH,16);
        m.beam([x,y,-.13],[x,y,-.145],.145,.145,METAL,12);
        m.beam([x,y,-.146],[x,y,-.152],.074,.074,hex(0x293b43),6);
      }
    }
  },
  'parts-counter'(m,L,D,h) {
    counterBase(m,L,D,.94,hex(0x456477));
    m.box(L*.79,.38,.15,0,h-.19,D*.35,hex(0x304957));
    for(const j of [-2,-1,0,1,2]) {
      const x=L*.145*j;
      m.box(L*.13,.23,.23,x,h-.225,D*.16,j%2 ? hex(0xb47d49) : hex(0xc9a16d));
      m.box(.10,.061,.012,x,h-.215,D*.16-.12,WHITE);
    }
    m.box(.31,.026,.21,-L*.32,.957,-D*.18,hex(0xe2cb8c));
    m.beam([L*.24,.947,-D*.13],[L*.24,.998,-D*.13],.15,.15,METAL,14);
  },
  'search-terminal'(m,L,D,h) {
    const desk=.765;
    m.box(L,.065,D,0,desk,0,hex(0xb79269));
    for(const side of [-1,1]) m.box(.08,desk,.62,side*L*.43,desk/2,0,hex(0x63767a));
    m.box(.32,.033,.22,0,desk+.05,D*.10,BLACKISH);
    m.box(.053,.19,.05,0,desk+.15,D*.13,METAL);
    m.box(.69,.41,.059,0,h-.205,D*.13,BLACKISH);
    m.box(.64,.355,.012,0,h-.205,D*.13-.033,hex(0x81afae));
    for(let i=0;i<3;i++) m.box(.43-i*.055,.019,.008,-.06,h-.13-i*.058,D*.13-.042,WHITE);
    m.box(.53,.024,.155,-.035,desk+.049,-D*.21,BLACKISH);
    m.box(.079,.036,.108,.33,desk+.054,-D*.21,METAL);
  },
  'listing-board'(m,L,D,h) {
    for(const s of [-1,1]) {
      m.box(.065,h,.082,s*L*.42,h/2,D*.18,DARK_WOOD);
      m.box(.21,.06,D,s*L*.42,.035,0,DARK_WOOD);
    }
    m.box(L,h*.67,.10,0,h*.64,D*.16,WOOD);
    m.box(L*.95,h*.61,.018,0,h*.64,D*.16-.056,hex(0x436158));
    for(const col of [-1,0,1]) for(const row of [0,1]){
      const x=col*L*.29, y=h*(.53+.25*row), z=D*.16-.071;
      m.box(L*.23,h*.21,.014,x,y,z,WHITE);
      m.box(L*.19,h*.105,.008,x,y+h*.023,z-.012,BOOKS[(col+1+row)%4]);
      m.box(L*.14,.012,.008,x,y-h*.063,z-.012,METAL);
    }
  },
  'house-models'(m,L,D,h) {
    PROPS.table(m,L,D,.81,1);
    for(const [i,colour] of [0xc69973,0xabb8ad,0xafa8a1].entries()) {
      const x=(i-1)*L*.30, base=.83, y=base+.112;
      m.box(L*.265,.035,D*.62,x,base,0,hex(0x728e65));
      m.box(.37,.19,.27,x,y,0,hex(colour));
      for(const side of [-1,1]) m.box(.235,.043,.32,x+side*.09,y+.13,0,hex(0x694e43),0,0,-side*.38);
      m.box(.059,.115,.01,x+.085,y-.033,-.14,DARK_WOOD);
      m.box(.08,.064,.01,x-.085,y,-.14,hex(0x9dc1c4));
    }
  },
  'weight-rack'(m,L,D,h){
    m.box(L,h*.13,D,0,h*.07,0,BLACKISH);
    for(const side of [-1,1]) m.box(.07,h,.10,side*L*.44,h*.5,D*.22,METAL);
    for(const y of [h*.47,h*.84]){m.box(L,.05,D*.69,0,y,0,METAL);
      for(let i=0;i<5;i++){const x=(i-2)*L*.17;
        m.beam([x,y+.13,-.16],[x,y+.13,.16],.028,.028,METAL,6);
        for(const z of [-.13,.13])m.beam([x,y+.13,z-.04],[x,y+.13,z+.04],.09,.09,BLACKISH,8);}
    }
  },
  'basketball-hoop'(m,L,D,h){
    const rim=h-.55, red=hex(0xc45c35);
    m.box(L*.6,.13,D*.84,0,.075,D*.03,hex(0x485b62));
    m.box(.10,h-.14,.10,0,(h-.14)/2,D*.36,METAL);
    m.box(L,.88,.065,0,h-.44,D*.25,WHITE);
    for(const side of [-1,1]) m.box(.025,.33,.025,side*.23,rim+.17,D*.18,red);
    for(const y of [rim+.01,rim+.33]) m.box(.48,.024,.025,0,y,D*.18,red);
    const center=-D*.16, radius=.23;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6, b=(i+1)*Math.PI/6;
      const edge=(angle,y,r)=>[r*Math.cos(angle),y,center+r*Math.sin(angle)];
      m.beam(edge(a,rim,radius),edge(b,rim,radius),.017,.017,red,5);
      m.beam(edge(a,rim-.01,radius),edge(b,rim-.32,.13),.008,.007,WHITE,4);
    }
  },
  'basketball-rack'(m,L,D,h){
    for(const side of [-1,1]) m.box(.055,h,.06,side*L*.46,h/2,D*.33,METAL);
    for(const shelf of [.22,.72]){
      for(const side of [-1,1]) m.box(L,.045,.05,0,shelf,side*D*.27,METAL);
      for(const i of [-1,0,1]) {
        const x=i*L*.29;
        m.geometry(new THREE.SphereGeometry(.145,12,8),hex(0xc87541),new THREE.Matrix4().makeTranslation(x,shelf+.10,0));
      }
    }
  },
  'fabric-samples'(m, L, D, h) {
    m.box(L, h, 0.06, 0, h/2, D*0.4, DARK_WOOD);
    m.box(L, 0.12, D, 0, 0.06, 0, WOOD);
    SWATCHES.forEach(({colour}, i) => {
      for (const [j, tone] of [1, 0.72, 0.46].entries()) {
        m.box(L*0.26, h*0.28, 0.04, (i-1)*L*0.3, h*(0.78-j*0.24), D*0.19-j*0.045, scale(hex(colour),tone));
      }
    });
  },
  'gown-form'(m, L, D, h, theme) {
    const cloth = hex(SWATCHES[theme % SWATCHES.length].colour);
    m.beam([0,0.01,0],[0,0.06,0],L*0.3,L*0.3,METAL,14);
    m.beam([0,0.04,0],[0,h*0.85,0],0.035,0.035,DARK_WOOD);
    m.beam([0,h*0.09,0],[0,h*0.61,0],Math.min(L,D)*0.47,L*0.14,cloth,14);
    m.beam([0,h*0.61,0],[0,h*0.81,0],L*0.14,L*0.22,cloth,12);
    m.beam([0,h*0.81,0],[0,h*0.88,0],L*0.22,L*0.09,hex(0xe6d6bf),10);
    m.beam([0,h*0.87,0],[0,h,0],0.064,0.054,WOOD,10);
    m.beam([0,h*0.61,0],[0,h*0.64,0],L*0.147,L*0.16,hex(0xdcba77),12);
  },
  'dress-rail'(m,L,D,h) {
    for (const side of [-1,1]) {
      m.box(0.11,0.07,D,side*L*0.46,0.05,0,BLACKISH);
      m.box(0.04,h,0.04,side*L*0.46,h/2,0,METAL);
    }
    m.box(L,0.045,0.045,0,h-0.035,0,METAL);
    for (let i=0; i<7; i++) {
      const x=(i-3)*L*0.115, cloth=hex(SWATCHES[i%SWATCHES.length].colour);
      m.beam([x,h-0.04,0],[x,h*0.84,0],0.015,0.035,METAL,6);
      const hem = h * (0.14 + (i%3)*0.045);
      m.loft([[hem,0.078,D*0.42,0,x],[h*0.43,0.057,D*0.32,0,x],
        [h*0.63,0.05,D*0.19,0,x],[h*0.78,0.067,D*0.3,0,x],[h*0.84,0.055,D*0.19,0,x]], 10, cloth);
    }
  },
  'fitting-mirror'(m,L,D,h) {
    m.box(L,h,0.07,0,h/2,D*0.22,DARK_WOOD);
    m.box(L-0.08,h-0.13,0.02,0,h/2,D*0.22-0.044,hex(0xbcd2d6));
    m.box(L*0.8,0.055,D,0,0.028,0,METAL);
  },
  'espresso-machine'(m,L,D,h) {
    m.box(L,h*0.57,D,0,h*0.285,0,DARK_WOOD);
    m.box(L,0.06,D,0,h*0.57,0,STONE);
    m.box(L*0.76,h*0.37,D*0.45,0,h*0.79,D*0.12,hex(0x667c7d));
    m.box(L*0.8,0.09,D*0.72,0,h*0.91,0,METAL);
    for (const x of [-L*0.19,L*0.19]) {
      m.box(0.08,0.14,0.14,x,h*0.84,-D*0.23,BLACKISH);
      m.beam([x,h*0.6,-D*0.25],[x,h*0.685,-D*0.25],0.055,0.072,WHITE,10);
    }
  },
  'stacked-dryer'(m,L,D,h) {
    m.box(L,h,D,0,h/2,0,WHITE);
    for (const x of [-L*0.25,L*0.25]) for (const level of [0.25,0.74]) {
      const y=h*level, front=-D*0.5;
      m.beam([x,y,front+0.01],[x,y,front-0.035],0.265,0.265,METAL,16);
      m.beam([x,y,front-0.033],[x,y,front-0.048],0.21,0.21,hex(0x455461),16);
      m.box(0.14,0.055,0.026,x+L*0.12,y+0.31,front,BLACKISH);
    }
  },
  'shoe-wall'(m,L,D,h){
    m.box(L,h,.06,0,h/2,D*.43,WOOD);
    for(let row=1;row<=4;row++){const y=h*row/5;m.box(L,.04,D,0,y,0,WHITE);
      for(let i=0;i<5;i++){const x=(i-2)*L*.18;m.box(.19,.09,.27,x,y+.065,0,BOOKS[(row+i)%6]);m.box(.19,.025,.3,x,y+.025,-.01,WHITE);}}
  },
  'tool-bench'(m, L, D, h) {
    m.box(L, .85, D, 0, .425, 0, hex(0x536b72));
    m.box(L, .08, D, 0, .89, 0, METAL);
    m.box(L, h - .9, .05, 0, .9 + (h - .9) / 2, D / 2 - .025, DARK_WOOD);
    for (let i = 0; i < 4; i++) m.box(L * .35, .03, .04, -L * .21, .2 + i * .15, -D / 2, METAL);
  },
  'sales-desk'(m, L, D, h) {
    m.box(L, h * .65, D, 0, h * .325, 0, WOOD);
    m.box(.12, .13, .1, 0, h * .65 + .065, 0, METAL);
    m.box(.52, .31, .06, 0, h - .14, 0, BLACKISH);
  },
  locker(m, L, D, h) {
    const c = hex(0x6d8496);
    m.box(L, h, D, 0, h / 2, 0, c);
    const n = Math.max(1, Math.round(L / 0.4));
    for (let k = 1; k < n; k++) m.box(0.012, h - 0.06, 0.012, -L / 2 + (L * k) / n, h / 2, -D / 2, scale(c, 0.45));
    for (let k = 0; k < n; k++) for (const y of [h - 0.15, h - 0.22]) m.box(L / n - 0.12, 0.012, 0.012, -L / 2 + (L * (k + 0.5)) / n, y, -D / 2, scale(c, 0.55));
  },
  bar(m, L, D, h) {
    m.box(L, h - 0.05, D - 0.08, 0, (h - 0.05) / 2, 0.04, DARK_WOOD);
    m.box(L + 0.04, 0.05, D + 0.04, 0, h - 0.025, 0, hex(0x3d2618));
    m.box(L, 0.04, 0.04, 0, 0.22, -D / 2 - 0.06, METAL);
  },
  'steam-table'(m, L, D, h) { servingCounter(m, L, D, h, false); },
  'pie-counter'(m, L, D, h) { servingCounter(m, L, D, h, true); },
  'dining-set': diningSet,
  'meeting table'(m, L, D) {
    const radius = Math.min(L, D) * .32;
    const steel = hex(0x51565b);
    m.geometry(new THREE.CylinderGeometry(radius, radius, .058, 24), WHITE,
      new THREE.Matrix4().makeTranslation(0, .756, 0));
    for (let i = 0; i < 4; i++) {
      const yaw = Math.PI * i / 2 + Math.PI / 4;
      const x = Math.sin(yaw), z = Math.cos(yaw);
      m.box(.035, .72, .035, x * radius * .76, .36, z * radius * .76, steel);
      const chair = new Mesher();
      chair.box(.37, .07, .36, 0, .43, 0, BLACKISH);
      chair.box(.37, .29, .058, 0, .73, .16, BLACKISH);
      for (const a of [-.14, .14]) for (const b of [-.13, .13]) {
        chair.box(.026, .42, .026, a, .21, b, steel);
      }
      const dist = Math.min(L, D) * .39;
      m.geometry(chair.build(), null, new THREE.Matrix4().makeRotationY(yaw).setPosition(x * dist, 0, z * dist));
    }
  },
  'catalog cabinet'(m, L, D, h) {
    m.box(L, h - .13, D, 0, h / 2 + .035, 0, DARK_WOOD);
    m.box(L + .06, .065, D + .05, 0, h - .025, 0, WOOD);
    for (let row = 0; row < 5; row++) for (let col = 0; col < 6; col++) {
      const x = ((col + .5) / 6 - .5) * L;
      const y = .32 + row * .171;
      m.box(L / 6 - .015, .150, .035, x, y, -D / 2, scale(WOOD, row % 2 ? .96 : 1.11));
      m.box(.055, .022, .025, x, y - .014, -D / 2 - .03, hex(0xc3a06b));
      m.box(.052, .034, .004, x, y + .033, -D / 2 - .021, WHITE);
    }
  },
  'library stacks'(m, L, D, h, seed) {
    for (const side of [-1, 1]) m.box(.035, h, D, side * (L / 2 - .0175), h / 2, 0, DARK_WOOD);
    m.box(L, h, .045, 0, h / 2, D / 2 - .025, scale(WOOD, .74));
    for (let row = 0; row < 5; row++) {
      const y = .19 + row * ((h - .3) / 5);
      m.box(L, .038, D, 0, y, 0, WOOD);
      for (let col = 0; col < 17; col++) {
        const x = ((col + .5) / 17 - .5) * (L - .1);
        const height = .16 + .025 * ((col * 13 + row * 5 + seed) % 6);
        const colour = BOOKS[(seed + col * 5 + row) % BOOKS.length];
        m.box((L - .13) / 18, height, .22, x, y + .02 + height / 2, -D * .16, colour);
        m.box(.044, .018, .002, x, y + height * .56, -D * .16 - .111, scale(colour, 1.32));
      }
    }
    m.box(L + .025, .038, D + .025, 0, h - .019, 0, WOOD);
  },
  'microfilm reader'(m, L, D, h) {
    PROPS.table(m, L, D, .78);
    const caseZ = D * .12;
    m.box(.55, .63, .48, 0, h - .315, caseZ, hex(0xadaba1));
    m.box(.43, .33, .028, 0, h - .235, caseZ - .246, BLACKISH);
    m.box(.38, .274, .004, 0, h - .227, caseZ - .263, hex(0xdbd5be));
    for (let row = 0; row < 8; row++) {
      m.box(.26 - (row % 3) * .023, .006, .004, 0, h - .124 - row * .024, caseZ - .266, hex(0x7a6e57));
    }
    m.box(.32, .035, .11, 0, .803, -D * .29, BLACKISH);
    m.box(.23, .035, .24, L * .29, .802, -D * .16, WHITE);
  },
  'gallery print wall'(m, L, D, h, seed) {
    m.box(L, h - .05, .13, 0, (h - .05) / 2, D * .17, hex(0xece6d9));
    for (const x of [-L * .29, L * .29]) m.box(.16, .065, D, x, .034, 0, hex(0x71695e));
    const palette = [0x244c66, 0xb15542, 0x557365, 0xcd9c48, 0x594269, 0x778699];
    const face = D * .17 - .075;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * L / 3.4;
      const y = 1.43 + (i % 2) * .17;
      m.box(.59, .66, .048, x, y, face, DARK_WOOD);
      m.box(.54, .61, .012, x, y, face - .029, WHITE);
      const colour = hex(palette[(seed + i * 3) % palette.length]);
      m.box(.40, .44, .008, x, y + .028, face - .037, colour);
      m.box(.37, .09, .004, x, y - .06, face - .043, scale(colour, .62));
      m.box(.21, .23, .004, x + .035, y + .047, face - .046, hex(palette[(seed + i + 2) % palette.length]));
      m.box(.15, .05, .006, x + .16, y - .41, face + .001, WHITE);
    }
    m.box(L - .1, .035, .12, 0, h - .13, -D * .28, hex(0x444440));
    for (const x of [-L * .29, 0, L * .29]) m.box(.10, .086, .085, x, h - .18, -D * .28, hex(0xf4deaa));
  },
  'art worktable'(m, L, D) {
    PROPS.table(m, L, D, .84);
    m.box(.47, .014, .33, -L * .19, .857, .05, WHITE);
    for (let i = 0; i < 5; i++) {
      m.box(.045, .047, .045, L * .16 + (i % 3) * .081, .868, (i < 3 ? -.11 : -.02), BOOKS[i]);
    }
    m.box(.42, .28, .042, L * .17, 1.02, D * .19, WOOD);
    m.box(.37, .23, .01, L * .17, 1.03, D * .19 - .024, WHITE);
  },
  'museum storefront'(m, L, D, h) {
    // Display frontage inspired by the museum's Main Street exhibit.
    const glass = hex(0x749185);
    m.box(L, h, .11, 0, h / 2, D * .32, hex(0x7b503b));
    m.box(L, .32, .15, 0, h - .3, -D * .22, hex(0x47605b));
    m.box(L + .08, .08, D, 0, h - .09, 0, DARK_WOOD);
    m.box(L + .08, .075, D, 0, .073, 0, DARK_WOOD);
    for (const side of [-1, 1]) {
      const x = side * L * .282;
      m.box(L * .319, 1.09, .075, x, 1.245, -D * .21, DARK_WOOD);
      m.box(L * .279, .96, .033, x, 1.26, -D * .31, glass);
      for (const dx of [-.16, .16]) m.box(.031, .96, .051, x + dx, 1.26, -D * .35, WOOD);
      m.box(L * .299, .037, .055, x, 1.28, -D * .35, WOOD);
      m.box(L * .30, .095, D * .8, x, .66, -D * .09, DARK_WOOD);
      m.box(L * .255, .38, .048, x, .41, -D * .21, scale(WOOD, .89));
    }
    m.box(L * .189, 1.92, .11, 0, .995, -D * .19, DARK_WOOD);
    m.box(L * .148, 1.23, .024, 0, 1.255, -D * .34, glass);
    m.box(.035, .12, .046, L * .062, .94, -D * .39, METAL);
    m.box(.48, .105, .019, 0, h - .31, -D * .41, hex(0xe0c6a0));
  },
};

/** Two soft ceiling lights' worth of brightness, baked into vertex colours. */
function* bakeLight(m, W, D) {
  const along = W >= D;
  const half = (along ? W : D) / 4;
  const lights = along ? [[-half, 0], [half, 0]] : [[0, -half], [0, half]];
  const r2 = Math.max(9, ((Math.max(W, D) / 2.2) ** 2));
  const { p, c, n } = m;
  for (let i = 0; i < p.length; i += 3) {
    if (i % 6000 === 5997) yield;
    let light = 0;
    for (const [lx, lz] of lights) {
      const dx = p[i] - lx, dy = p[i + 1] - 2.5, dz = p[i + 2] - lz;
      const d2 = dx * dx + dy * dy + dz * dz;
      // Faces turned towards the light catch more of it.
      const facing = Math.max(0, -(n[i] * dx + n[i + 1] * dy + n[i + 2] * dz) / Math.sqrt(d2 + 1e-6));
      light += Math.exp(-d2 / r2) * (0.55 + 0.45 * facing);
    }
    const k = 0.72 + 0.42 * Math.min(1.2, light);
    c[i] *= k; c[i + 1] *= k; c[i + 2] *= k;
  }
}

/** Build the tiled deck, sloping pool bed, lane stripes and floating dividers. */
// The key faces the hoop wherever the layout places it along the gym wall.
function gymKey(m,room,hoop,shade = WHITE) {
  if(!hoop)return;
  const cos=Math.cos(hoop.rot),sin=Math.sin(hoop.rot);
  const world=(across,ahead)=>[hoop.x+across*cos+ahead*sin,.016,hoop.z+across*sin-ahead*cos];
  const inside=([x,,z])=>Math.abs(x-room.x)<room.w/2-.08&&Math.abs(z-room.z)<room.d/2-.08;
  const stroke=(a,b)=>{
    if(!inside(a)||!inside(b))return;
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),x=.035*dz/len,z=-.035*dx/len;
    m.quad([a[0]+x,a[1],a[2]+z],[b[0]+x,b[1],b[2]+z],[b[0]-x,b[1],b[2]-z],[a[0]-x,a[1],a[2]-z],shade,[0,1,0]);
  };
  for (const side of [-1,1]) stroke(world(side*1.6,.48),world(side*1.6,4.6));
  stroke(world(-1.6,4.6),world(1.6,4.6));
  const arc = n=>world(1.6*Math.cos(n*Math.PI/12),4.6+1.6*Math.sin(n*Math.PI/12));
  for(let i=0;i<24;i++) stroke(arc(i),arc(i+1));
}

// The local gym photograph shows wood, dark court paint and a navy wall band.
function ymcaGym(m, room, layout) {
  const ink = hex(0x343538), blue = hex(0x374c63);
  const lineY = .014;
  const w = room.w - 2.25, d = room.d - 1.9;
  for (const side of [-1, 1]) {
    m.box(w, .003, .062, room.x, lineY, room.z + side * d / 2, ink);
    m.box(.062, .003, d, room.x + side * w / 2, lineY, room.z, ink);
  }
  if (w >= d) m.box(.055, .003, d, room.x, lineY, room.z, ink);
  else m.box(w, .003, .055, room.x, lineY, room.z, ink);
  for (let i = 0; i < 24; ++i) {
    const p = (k, r) => [room.x + r * Math.cos(k * Math.PI / 12), .016,
      room.z + r * Math.sin(k * Math.PI / 12)];
    m.quad(p(i, 1.57), p(i + 1, 1.57), p(i + 1, 1.64), p(i, 1.64), ink, [0, 1, 0]);
  }
  for (const [ax, az, bx, bz] of layout.walls) {
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    const across = Math.abs(bx - ax) > Math.abs(bz - az);
    const edge = across ? z : x, c = across ? room.z : room.x, half = (across ? room.d : room.w) / 2;
    if (Math.abs(Math.abs(edge - c) - half) > .002) continue;
    const limit = (across ? room.w : room.d) / 2;
    const center = across ? room.x : room.z;
    const a = Math.max(center - limit, Math.min(across ? ax : az, across ? bx : bz));
    const b = Math.min(center + limit, Math.max(across ? ax : az, across ? bx : bz));
    if (b <= a) continue;
    const finish = (across ? z : x) + Math.sign(across ? room.z - z : room.x - x) * (WALL_T / 2 + .007);
    m.box(across ? b - a : .012, .24, across ? .012 : b - a,
      across ? (a + b) / 2 : finish, 2.29, across ? finish : (a + b) / 2, blue);
  }
}

function publicCeiling(layout, museum, serviceFixtures) {
  const cover = new Mesher();
  const ivory = hex(0xe4dfcf), frame = hex(0xb6b0a5), light = hex(0xf7f1d9);
  const clubhouse = layout.profile === CHILLICOTHE_CLUBHOUSE;
  const photographedVenue = venueFinish(layout);
  if (serviceFixtures) serviceCeiling(cover, layout, serviceFixtures, hex, panel);
  if (layout.library) libraryCeiling(cover, layout, hex, panel);
  for (const room of layout.rooms) {
    if (layout.profile === FAST_LANE && room.name === 'lanes') {
      fastLaneCeiling(cover, room, hex, panel);
      continue;
    }
    if (clubhouse) { clubhouseCeilingRoom(cover, room, WALL_H + .012, hex, panel); continue; }
    if (layout.profile === RIDGE_RAIL_ARMORY) { armoryCeiling(cover, room, WALL_H + .012, panel); continue; }
    if (photographedVenue) { venueCeilingRoom(cover, layout, room, WALL_H + .012, hex, panel); continue; }
    const athletic = room.name === 'gymnasium' || room.name === 'lap pool';
    if (!museum && !athletic) continue;
    const y = athletic ? (room.name === 'gymnasium' ? 5.75 : 4.15) : WALL_H + 0.012;
    const x0 = room.x - room.w / 2, z0 = room.z - room.d / 2;
    const x1 = x0 + room.w, z1 = z0 + room.d;
    panel(cover, [x0, y, z0], [room.w, 0, 0], [0, 0, room.d], ivory, [0, -1, 0],
      [2.1, 1.5], (a, b, shade) => scale(shade, (a + b) % 3 ? 0.98 : 0.94));
    if (athletic) {
      const h = y - WALL_H;
      for (const z of [z0, z1]) cover.box(room.w, h, .10, room.x, y - h / 2, z, ivory);
      for (const x of [x0, x1]) cover.box(.10, h, room.d, x, y - h / 2, room.z, ivory);
      for (let z = z0 + 2.5; z < z1 - 1; z += 3.8) cover.box(room.w, .16, .14, room.x, y - .09, z, frame);
    }
    const fixtures = Math.max(1, Math.floor(room.w / 4.2));
    for (let i = 0; i < fixtures; i++) {
      const x = x0 + room.w * (i + .5) / fixtures;
      for (const z of [room.z - room.d * .23, room.z + room.d * .23]) {
        cover.box(1.31, .065, .48, x, y - .032, z, frame);
        cover.box(1.20, .014, .42, x, y - .071, z, light);
      }
    }
  }
  const mesh = new THREE.Mesh(cover.build(), publicCeilingMaterial());
  mesh.name = 'Public room ceilings and lights';
  return mesh;
}

function publicCeilingMaterial() {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  // Preserve the overhead cutaway used for play and the museum guide.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif (cameraPosition.y > 2.61) discard;');
  };
  return material;
}

/** The special materials more than a room or two of those below use, for interior-warmup.js. */
export const roomMaterials = () => ({ ceiling: publicCeilingMaterial(), service: serviceInteriorMaterial({}, { size: [1, 2] }), market: marketMaterial() });

function poolDeck(m, room, pool) {
  const x0 = room.x - room.w / 2,
    x1 = room.x + room.w / 2;
  const z0 = room.z - room.d / 2,
    z1 = room.z + room.d / 2;
  const w = pool.alongX ? pool.length : pool.width,
    d = pool.alongX ? pool.width : pool.length;
  const left = pool.x - w / 2,
    right = pool.x + w / 2,
    near = pool.z - d / 2,
    far = pool.z + d / 2;
  for (const [x, z, width, depth] of [
    [x0, z0, room.w, near - z0],
    [x0, far, room.w, z1 - far],
    [x0, near, left - x0, d],
    [right, near, x1 - right, d],
  ]) {
    panel(m, [x, 0.002, z], [width, 0, 0], [0, 0, depth], hex(0xd9d1bd), [0, 1, 0], 0.55, (i, j, s) =>
      (i + j) % 2 ? s : scale(s, 0.975)
    );
  }
  const half = pool.length / 2,
    side = pool.width / 2;
  const point = (s, t, y) => (pool.alongX ? [pool.x + s, y, pool.z + t] : [pool.x + t, y, pool.z + s]);
  const bottom = (s) => {
    const [x, , z] = point(s, 0, 0);
    return pool.level - (poolWater(pool, x, z)?.depth ?? 0);
  };
  // The shallow inclines follow the avatar's collision floor, including the deep lane markings.
  const breaks = [-half, -half + 1.8 / 0.66, half - 1.8 / 0.66, half];
  for (let i = 1; i < breaks.length; i++) {
    const a = breaks[i - 1],
      b = breaks[i],
      ya = bottom(a),
      yb = bottom(b);
    m.quad(
      point(a, -side, ya),
      point(b, -side, yb),
      point(b, side, yb),
      point(a, side, ya),
      hex(0x83c1ca),
      [0, 1, 0]
    );
    for (let lane = 0; lane < 4; lane++) {
      const center = -side + ((lane + 0.5) * pool.width) / 4;
      m.quad(
        point(a, center - 0.07, ya + 0.012),
        point(b, center - 0.07, yb + 0.012),
        point(b, center + 0.07, yb + 0.012),
        point(a, center + 0.07, ya + 0.012),
        hex(0x25454c),
        [0, 1, 0]
      );
    }
    for (const t of [-side, side]) {
      const inward = pool.alongX ? [0, 0, -Math.sign(t)] : [-Math.sign(t), 0, 0];
      m.quad(point(a, t, ya), point(b, t, yb), point(b, t, 0.002), point(a, t, 0.002), hex(0x9ac9c2), inward);
    }
  }
  for (let lane = 1; lane < 4; lane++) {
    const t = -side + (lane * pool.width) / 4;
    for (let i = 0; i < 38; i++) {
      const a = -half + (pool.length * i) / 38,
        b = -half + (pool.length * (i + 1)) / 38;
      m.beam(
        point(a, t, pool.level + 0.03),
        point(b - 0.03, t, pool.level + 0.03),
        0.045,
        0.045,
        i % 3 ? WHITE : hex(0x376e90),
        6
      );
    }
  }
  // End T marks, overhead blue and white pennants, and the shallow stainless side ladders
  // are visible in the May 2020 photograph of this pool.
  const flagBlue = hex(0x326da6), steel = hex(0xa6b6b8), mark = hex(0x25454c);
  for (const sign of [-1, 1]) {
    const end = sign * (half - 0.72);
    for (let lane = 0; lane < 4; lane++) {
      const t = -side + ((lane + .5) * pool.width) / 4;
      const a = end - .10, b = end + .10;
      m.quad(point(a, t - .40, bottom(a) + .016), point(b, t - .40, bottom(b) + .016),
        point(b, t + .40, bottom(b) + .016), point(a, t + .40, bottom(a) + .016), mark, [0, 1, 0]);
    }
    const s = sign * (half - 3.0);
    m.beam(point(s, -side - .25, 2.49), point(s, side + .25, 2.49), .009, .009, steel, 4);
    const n = Math.floor(pool.width / .42);
    for (let i = 0; i < n; i++) {
      const t = ((i + .5) / n - .5) * pool.width;
      const a = point(s, t - .15, 2.48), b = point(s, t + .15, 2.48), c = point(s, t, 2.21);
      m.tri(a, b, c, i % 2 ? WHITE : flagBlue);
      m.tri(c, b, a, i % 2 ? WHITE : flagBlue);
    }
  }
  const s = -half + 1.20;
  for (const dx of [-.24, .24]) {
    for (const [a, b] of [
      [point(s + dx, side - .14, -.68), point(s + dx, side - .14, .62)],
      [point(s + dx, side - .14, .62), point(s + dx, side + .19, .76)],
      [point(s + dx, side + .19, .76), point(s + dx, side + .34, .04)],
    ]) m.beam(a, b, .024, .024, steel, 8);
  }
  for (const y of [-.52, -.31, -.10]) m.beam(point(s - .24, side - .14, y),
    point(s + .24, side - .14, y), .021, .021, steel, 7);
}

/**
 * Meshes for an interior layout from interiors.js `layoutFor`, in the layout's local frame
 * (origin at the centre, floor at y = 0); place the returned group with the layout's frame.
 * Includes lit furniture and room surfaces, the glowing exit frame, and water when present.
 * @param {{size: number[], kind?: string, rooms: {x: number, z: number, w: number, d: number, name: string}[],
 *   walls: number[][], doors: {x: number, z: number, heading: number, width?: number, exit: boolean}[],
 *   props: {kind: string, x: number, z: number, w: number, d: number, h: number, rot: number}[],
 *   pool?: {x: number, z: number, alongX: boolean, length: number, width: number, level: number},
 *   parking?: {x: number, z: number, w: number, d: number}|null}} layout
 * @param {{world?: object, night?: number, exit?: number[]}} around the city outside (place-view.js draws it in the windows)
 * @returns {THREE.Group}
 */
export function buildInterior(layout, around) { return finish(interiorSteps(layout, around)); }

/** buildInterior a step at a time, each a few milliseconds at most in the big rooms (interior-warmup.js opens doors with it). */
export function* interiorSteps(layout, around = {}) {
  const group = yield* roomSteps(layout, around);
  yield;
  return evenLamps(group);
}

function* roomSteps(layout, around) {
  if (layout.mainLibrary) return yield* mainLibrarySteps(layout);
  if (layout.murrays) return buildMurrays(layout);
  if (layout.nightclub) {
    const club=yield* nightclubSteps(layout);
    yield;
    const revue=yield* revueSteps(layout), crowd=createNightPatrons(layout);
    club.add(revue.group,crowd.group);
    club.userData.revue=revue;
    club.userData.crowd=crowd;
    return club;
  }
  if (layout.slicedBread) return buildSlicedBreadInterior(layout);
  if (layout.culturalCorner) return buildCulturalCorner(layout);
  if (layout.profile === 'kingdom') return buildKingdom(layout);
  if (layout.profile === 'boji') return buildBoji(layout);
  if (layout.profile === 'roller') return buildRoller(layout);
  if (layout.profile === 'seasons') return buildSeasons(layout);
  if (layout.blackwater) return buildBlackwater(layout);
  if (layout.place || isHome(layout)) return yield* placeSteps(layout, around, PROPS);
  const [W, D] = layout.size ?? [8, 8];
  const m = new Mesher();
  const glow = new Mesher();
  const armory = layout.profile === RIDGE_RAIL_ARMORY;
  const clubPanes = isGolfRoom(layout) ? new Mesher() : null;
  const armoryPanes = armory ? new Mesher() : null;
  const theme = hashString(String(layout.id ?? ''));
  const home = layout.kind === 'house' || layout.kind === 'apartments';
  const museum = layout.profile === GRAND_RIVER_GALLERIES;
  const clubhouse = layout.profile === CHILLICOTHE_CLUBHOUSE;
  const library = layout.library;
  const fastLane = layout.profile === FAST_LANE;
  const lanes = fastLane ? layout.props.filter(p => p.kind === 'bowling-lane') : [];
  const wallHeight = layout.wallHeight ?? WALL_H;
  const dale = layout.profile === DALE_INTERIOR;
  const finish = layout.homeFinish ?? (Object.hasOwn(HOUSE_FINISHES, layout.houseForm) ? HOUSE_FINISHES[layout.houseForm] : null); // homeFinish: an owned home's chosen decor (home-style.js)
  const interiorWalls = finish?.walls ?? HOUSE_WALLS;
  const photographedVenue = venueFinish(layout);
  const market = layout.venue === 'supercenter' ? new Supercenter(layout) : null;
  const publicFinish = armory ? ARMORY_FINISH : photographedVenue;
  const service = serviceVenue(layout.serviceVenue);
  const serviceFixtures = service ? serviceLights(layout, service) : null;
  const wallShade = hex(home ? interiorWalls[theme % interiorWalls.length]
    : service?.colours[0] ?? publicFinish?.wall ?? WALLS[layout.kind] ?? WALLS.house);
  const top = hex(0x3a3836);

  // Base slab under everything, so the edges read as a cut-away model.
  if (library) libraryBase(m, library, hex(0x4a4744));
  else if (!dale) m.box(W + 0.5, 0.2, D + 0.5, 0, layout.pool ? -2.05 : -0.1, 0, hex(0x4a4744));

  // Floors.
  for (const [index, room] of (layout.rooms ?? []).entries()) {
    yield;
    if (library) { libraryFloor(m, room, layout, hex); continue; }
    if (market && room.name === 'market aisles') { marketFloor(m,room,layout,hex,panel); continue; }
    if (fastLane && fastLaneFloor(m, room, lanes[0], hex, panel)) continue;
    if (dale) { daleFloor(m, room, hex, scale, panel); continue; }
    if (room.name === 'lap pool' && layout.pool) { poolDeck(m, room, layout.pool); continue; }
    const roomType = room.name?.startsWith('auditorium') ? 'auditorium' : room.name;
    const localFloor = service ? [service.colours[3], 'plain']
      : clubhouse ? CLUBHOUSE_ROOMS[room.name]?.floor : publicFinish?.floors[roomType];
    const { colour, pattern } = localFloor ? { colour: hex(localFloor[0]), pattern: localFloor[1] }
      : museum ? { colour: hex(0xceba93), pattern: 'plain' } : floorFor(room.name, finish);
    const v = (theme + hashString(room.name ?? '')) % 5;
    const tint = scale(colour, 0.96 + v * 0.02);
    const pat = pattern === 'tile' ? (i, j, s) => ((i + j) % 2 ? s : scale(s, 0.9))
      : pattern === 'board' ? (i, j, s) => scale(s, 0.87 + (((j * 7 + v) * 13) % 5) * 0.04 + (i % 3) * 0.015)
        : pattern === 'carpet' ? (i, j, s) => scale(s, .94 + ((i * 19 + j * 13 + v) % 7) * .016) : null;
    const cell = service ? 0.67 : pattern === 'tile' ? 0.6 : pattern === 'board' ? [1.35, 0.18] : pattern === 'carpet' ? .37 : 1;
    const x0 = room.x - room.w / 2, z0 = room.z - room.d / 2;
    // Boards run along the room's long side.
    if (pattern === 'board' && room.d > room.w) panel(m, [x0, 0.002, z0], [0, 0, room.d], [room.w, 0, 0], tint, [0, 1, 0], cell, pat);
    else panel(m, [x0, 0.002, z0], [room.w, 0, 0], [0, 0, room.d], tint, [0, 1, 0], cell, pat);
    if (room.name === 'gymnasium') {
      const hoop = layout.props.find(p => p.kind === 'basketball-hoop' &&
        Math.abs(p.x - room.x) < room.w / 2 && Math.abs(p.z - room.z) < room.d / 2);
      const localGym = layout.profile === 'ymca';
      gymKey(m, room, hoop, localGym ? hex(0x343538) : WHITE);
      if (localGym) ymcaGym(m, room, layout);
    }
    if (home && ['living room', 'bedroom', 'flat'].includes(room.name) && room.w >= 2.7 && room.d >= 2.5) {
      const w = Math.min(2.5, room.w * 0.65), d = Math.min(1.85, room.d * 0.6);
      const rug = room.name === 'living room' && finish?.rug ? hex(finish.rug) : FABRICS[(theme + index) % FABRICS.length];
      m.box(w, 0.006, d, room.x, 0.006, room.z, scale(rug, 0.61));
      m.box(w - 0.15, 0.003, d - 0.15, room.x, 0.009, room.z, rug);
      for (const s of [-1, 1]) m.box(w - 0.22, 0.002, 0.04, room.x, 0.012, room.z + s * (d / 2 - 0.13), scale(rug, 1.45));
    }
  }
  if (armory) armoryFloor(m, layout);
  if (layout.parking) {
    const { x, z, w, d } = layout.parking;
    const line = hex(0xe8e2c8);
    m.box(0.08, 0.004, d, x - w / 2, 0.005, z, line);
    m.box(0.08, 0.004, d, x + w / 2, 0.005, z, line);
  }

  yield;
  // Walls (the layout already leaves the door gaps).
  for (const [index, coords] of (layout.walls ?? []).entries()) {
    if (dale) daleWall(m, coords, layout.wallFinishes[index], hex, wall, top);
    else wall(m, ...coords, 0, wallHeight, library ? hex(LIBRARY_PAINT[layout.wallFinishes[index]]) : wallShade, top);
  }
  yield;
  if (museum) museumParlorWalls(m, layout, WALL_T, hex);
  if (clubhouse) clubhouseWallDetails(m, glow, layout, WALL_T, hex);
  if (photographedVenue) venueWallDetails(m, glow, layout, hex);
  if (library) libraryMillwork(m, layout, hex);
  if (lanes.length) fastLaneMask(m, lanes, hex);

  yield;
  // Doorways: a header over every gap, a wooden frame on inner doors, a glowing frame on the exit.
  const glowShade = hex(0x9dffc8);
  for (const d of layout.doors ?? []) {
    const width = d.width ?? 1.2;
    const height = d.height ?? DOOR_H;
    const h = Number.isFinite(d.heading) ? d.heading : 0;
    const fx = Math.sin(h), fz = -Math.cos(h); // crossing direction
    const tx = Math.cos(h), tz = Math.sin(h); // along the wall
    const ax = d.x - (tx * width) / 2, az = d.z - (tz * width) / 2;
    const bx = d.x + (tx * width) / 2, bz = d.z + (tz * width) / 2;
    wall(m, ax + tx * WALL_T / 2, az + tz * WALL_T / 2, bx - tx * WALL_T / 2, bz - tz * WALL_T / 2, height, wallHeight,
      library ? hex(LIBRARY_PAINT.white) : wallShade, top);
    if (dale && daleDoor(m, d, hex)) continue;
    const target = d.exit && !library && !dale ? glow : m;
    const shade = library ? hex(0x626c71) : d.exit && !dale ? glowShade : d.kind === 'white' ? WHITE : DARK_WOOD;
    const rot = new THREE.Matrix4().makeRotationY(-h);
    const inner = width - WALL_T - 0.02;
    for (const s of [-1, 1]) {
      target.geometry(new THREE.BoxGeometry(0.07, height, WALL_T + 0.05), shade, rot.clone().setPosition(d.x + tx * s * (inner / 2 - 0.035), height / 2, d.z + tz * s * (inner / 2 - 0.035)));
    }
    target.geometry(new THREE.BoxGeometry(inner, 0.07, WALL_T + 0.05), shade, rot.clone().setPosition(d.x, height - 0.035, d.z));
    if (d.exit) {
      // A glowing mat just inside, so the way out is easy to spot from above.
      glow.geometry(new THREE.BoxGeometry(inner - 0.1, 0.01, 0.7), scale(glowShade, 0.75), rot.clone().setPosition(d.x + fx * 0.5, 0.008, d.z + fz * 0.5));
    }
  }

  // Props.
  for (const [n, pr] of (layout.props ?? []).entries()) {
    yield;
    const rot = Number.isFinite(pr.rot) ? pr.rot : 0;
    // w and d are the footprint on the layout's axes; rot says which way the front faces.
    const sideways = Math.abs(Math.sin(rot)) > 0.5;
    const L = sideways ? pr.d : pr.w;
    const Dp = sideways ? pr.w : pr.d;
    const sub = new Mesher();
    const panes = clubPanes ? new Mesher() : null;
    const make = PROPS[pr.kind];
    const makeExhibit = museum && MUSEUM_PROPS[pr.kind];
    const makeVenueProp = (library && LIBRARY_PROPS[pr.kind]) || (fastLane && FAST_LANE_PROPS[pr.kind]);
    const h = pr.h ?? 0.8;
    const variation = theme + n + hashString(pr.kind);
    const transform = new THREE.Matrix4().makeRotationY(-rot).setPosition(pr.x, 0, pr.z);
    const modeled = dale ? daleProp(sub, pr, L, Dp, h, hex, scale)
      : golfShopProp(sub, layout, pr, L, Dp, h, variation, hex, panes) ? true
      : clubhouse ? clubhouseProp(sub, pr, L, Dp, h, variation, hex)
      : armory ? armoryProp(sub, armoryPanes, glow, pr, L, Dp, h, n, transform)
      : service ? serviceProp(sub, service, pr.kind, L, Dp, h, hex)
      : market?.prop(sub,pr,L,Dp,h,hex) || (photographedVenue && venueProp(sub, layout, pr, L, Dp, h, hex));
    if (!modeled) {
      if (makeExhibit) makeExhibit(sub, L, Dp, h, hex);
      else if (makeVenueProp) makeVenueProp(sub, L, Dp, h, hex, pr, theme + n);
      else if (make) make(sub, L, Dp, h, variation, finish, pr);
      else sub.box(L, h, Dp, 0, h / 2, 0, WOOD);
    }
    m.geometry(sub.build(), null, transform);
    if (panes?.p.length) clubPanes.geometry(panes.build(), null, transform);
  }

  yield;
  const group = new THREE.Group();
  if (clubPanes?.p.length) {
    const glass = new THREE.Mesh(clubPanes.build(), new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: .21, depthWrite: false, toneMapped: false,
    }));
    glass.name = 'Golf display glass';
    group.add(glass);
  }
  group.name = 'interior';
  group.position.y = layout.levelY ?? 0;
  if (dale) daleDetails(m, glow, group, layout, hex, scale);
  yield;
  if (market) yield* market.finish(m,group,hex);
  if (isGolfRoom(layout)) clubDisplays(group,m,glow,layout,hex);
  if (service) {
    serviceInteriorDetails(m, glow, layout, service, hex, serviceFixtures);
    yield;
    serviceMenuBoard(group, layout, service);
    yield* bakeServiceLight(m, layout, serviceFixtures);
  }
  else yield* bakeLight(m, W, D);
  yield;
  if (isGolfRoom(layout)) yield* golfLightSteps(m,layout);
  yield;
  const lit = new THREE.Mesh(m.build(), market ? marketMaterial() : service ? serviceInteriorMaterial(service, layout)
    : isGolfRoom(layout) ? golfRoomMaterial(layout) : new THREE.MeshLambertMaterial({ vertexColors: true }));
  lit.name = 'interior-lit';
  group.add(lit);
  yield;
  if (armory) {
    const glass = armoryGlass(armoryPanes);
    if (glass) group.add(glass);
    armorySign(group, layout);
  }
  if (layout.pool) {
    const p = layout.pool;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(p.alongX ? p.length : p.width, p.alongX ? p.width : p.length),
      new THREE.MeshPhongMaterial({ color: 0x46aabd, transparent: true, opacity: 0.48, depthWrite: false, shininess: 80 }));
    water.name = 'YMCA pool surface';
    water.rotation.x = -Math.PI / 2;
    water.position.set(p.x, p.level, p.z);
    group.add(water);
  }
  if (glow.p.length) {
    const g = new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    g.name = 'interior-exit';
    group.add(g);
  }
  if (museum) museumSign(group, layout);
  if (library) librarySigns(group, layout);
  yield;
  if (museum || layout.profile === 'ymca' || clubhouse || publicFinish || library || fastLane || serviceFixtures) {
    group.add(publicCeiling(layout, museum, serviceFixtures));
  }
  return group;
}

/**
 * Free the GPU resources of a group made by buildInterior (remove it from the scene first).
 * @param {THREE.Object3D} group
 */
export function disposeInterior(group) {
  group.traverse((o) => {
    o.userData.ownedTexture?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) o.geometry.dispose();
    if (o.material) for (const mat of [].concat(o.material)) mat.dispose();
  });
}
