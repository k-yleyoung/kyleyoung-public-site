import { CLUBS } from './nightlife.js';
import { SQUARE_VENUES } from './square-venues.js';
// These surveyed OSM outlines are already in the south extension. Contacts,
// finishes and service layouts are authored for the game.
export const SERVICE_VENUES = Object.freeze({
  codes: {
    building: 647178996, name: 'CODES Dispensary', sign: 'CODES DISPENSARY', type: 'dispensary',
    address: '941 Washington Street', note: 'Reception and display cases on Washington Street',
    exterior: ['metal', '#25282c', '#412376', '#fff9f2'], colours: [0xe4ddd9, 0x4d337a, 0x8378a7, 0xa7a8ad],
    service: 'display', room: 'dispensary showroom',
    // The customer door is on the parking side, right of the windows (1790).
    door: [251.25, 3614.35, 0],
  },
  sonic: {
    building: 818711154, name: 'Sonic Drive-In', sign: 'SONIC DRIVE-IN', type: 'drive-in restaurant',
    address: '400 South Washington Street', note: 'Carhop counter, shake station and walk-up orders',
    exterior: ['brick', '#8f4e3c', '#245078', '#fffadf'], colours: [0xe9e4d1, 0x2376a0, 0xba3938, 0xa8acaa],
    service: 'carhop', room: 'carhop counter',
    // In the stone tower at the patio end of the north wall (2064).
    door: [145.7, 3005.89, 3.1298525],
    food: [{ id: 'shake', name: 'Vanilla shake', price: 4, health: 12 },
      { id: 'carhop-combo', name: 'Carhop burger and tots', price: 8, health: 24 }],
  },
  pizzaHut: {
    building: 917774644, name: 'Pizza Hut', sign: 'PIZZA HUT', type: 'pizza restaurant',
    address: '340 South Washington Street', note: 'Brick dining room, pizza oven and carryout counter',
    exterior: ['brick', '#967662', '#9f2e30', '#ffedcc'], colours: [0xe7d5bd, 0x9c3336, 0x574035, 0xae8c74],
    service: 'pizza', room: 'pizza dining room',
    food: [{ id: 'slice', name: 'Pepperoni slice', price: 4, health: 12 },
      { id: 'personal-pizza', name: 'Personal pan pizza', price: 8, health: 24 }],
  },
  tacoBell: {
    building: 390120954, name: 'Taco Bell', sign: 'TACO BELL', type: 'taco restaurant',
    address: '1029 South Washington Street', note: 'Purple-trimmed dining room with a taco line and pickup counter',
    exterior: ['stone', '#c3bcac', '#51417b', '#faf4f1'], colours: [0xded5c8, 0x745384, 0x4b887f, 0xa49788],
    service: 'taco', room: 'taco dining room',
    food: [{ id: 'taco', name: 'Crunchy taco', price: 3, health: 10 },
      { id: 'taco-combo', name: 'Two-taco combo', price: 7, health: 22 }],
  },
  burgerKing: {
    building: 440034075, name: 'Burger King', sign: 'BURGER KING', type: 'burger restaurant',
    address: '599 East Business 36', note: 'Flame-grill counter with booths and takeout',
    exterior: ['brick', '#9b715c', '#ac492b', '#fff0c7'], colours: [0xebd7ba, 0xa74729, 0x91412f, 0xa1907f],
    service: 'grill', room: 'grill dining room',
    food: [{ id: 'fries', name: 'Fries', price: 3, health: 10 },
      { id: 'grill-combo', name: 'Grilled burger combo', price: 8, health: 24 }],
  },
  mcdonalds: {
    building: 836400790, name: 'McDonald’s', sign: 'McDONALD’S', type: 'quick service restaurant',
    address: '810 Business Highway 36 West', note: 'Glazed dining room with pickup shelves and self-order screens',
    exterior: ['brick', '#605850', '#332b27', '#ffd66c'], colours: [0xe6dfcf, 0xb2493e, 0xd6a846, 0x96938b],
    service: 'burger', room: 'burger dining room',
    food: [{ id: 'nuggets', name: 'Chicken bites', price: 5, health: 14 },
      { id: 'burger-combo', name: 'Burger, fries and a drink', price: 8, health: 24 }],
  },
});

const buildingKeys = new Map(Object.entries(SERVICE_VENUES).map(([key, venue]) => [venue.building, key]));

export function serviceVenue(key) {
  if (Object.hasOwn(SERVICE_VENUES, key ?? '')) return SERVICE_VENUES[key];
  return Object.hasOwn(SQUARE_VENUES, key ?? '') && SQUARE_VENUES[key].place ? SQUARE_VENUES[key] : null;
}

export function counterVenue(key) {
  if (Object.hasOwn(CLUBS,key)) return CLUBS[key];
  return serviceVenue(key) ?? (Object.hasOwn(SQUARE_VENUES, key) ? SQUARE_VENUES[key] : null);
}

export function venueFood(key, id) {
  return counterVenue(key)?.food?.find(item => item.id === id) ?? null;
}

function venueDoor(building) {
  const poly = building.poly;
  let signedArea = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x, z] = poly[i], [nx, nz] = poly[(i + 1) % poly.length];
    signedArea += x * nz - nx * z;
  }
  const winding = Math.sign(signedArea);
  const frontX = Math.sin(building.front), frontZ = -Math.cos(building.front);
  let best = null, longest = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x, z] = poly[i], [nx, nz] = poly[(i + 1) % poly.length];
    const length = Math.hypot(nx - x, nz - z);
    if (length < 2.5) continue;
    const outX = winding * (nz - z) / length, outZ = winding * (x - nx) / length;
    if (outX * frontX + outZ * frontZ < 0.85 || length <= longest) continue;
    longest = length;
    best = [(x + nx) / 2 + outX * 0.78, (z + nz) / 2 + outZ * 0.78, Math.atan2(-outX, outZ)];
  }
  return best;
}

export function withServiceVenue(building) {
  const key = buildingKeys.get(building.id);
  if (!key || building.closed || !building.poly) return null;
  const site = SERVICE_VENUES[key];
  const [wall, wallColour] = site.exterior;
  const door = building.door ?? site.door ?? venueDoor(building);
  return {
    ...building,
    kind: 'commercial',
    venue: site.type,
    venueName: site.name,
    serviceVenue: key,
    ...(door ? { door } : {}),
    style: { ...building.style, form: 'commercial', wall, wallColour, porch: 'none', details: [], trim: '#ada9a0' },
  };
}
