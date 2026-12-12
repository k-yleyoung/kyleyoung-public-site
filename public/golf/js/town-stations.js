import { nightStations } from './nightlife.js';
import { DEALER_STOCK, VENUES } from './town-progress.js';
import { VEHICLES } from './vehicle.js';
import { TAPE_STATIONS } from './town-tape.js';
import { PARK_SHOPS } from './park-center.js';
import { GAME_NAMES } from './town-games.js';
import { CABINET_GAMES, INTERIOR } from './interiors.js';
import { serviceVenue } from './service-venues.js';
import { SERVICE_COUNTER } from './service-venue-layout.js';
import { arcadeTenant } from './retail.js';

const counters = {
  dealer: ['showroom', 'sales-desk'],
  coffee: ['cafe seating', 'bar'],
  cinema: ['cinema lobby', 'counter'],
  ymca: ['gymnasium', 'sales-desk'],
  garage: ['service bay', 'tool-bench'],
  market: ['bakery and deli', 'bakery-case'],
  lanes: ['sports grill', 'bar'],
};
export function venueKey(building) {
  return Object.keys(VENUES).find((k) => VENUES[k].type === building?.venue);
}
const inside = (p, r) => Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2;

export function floorBays(room, count) {
  const across = room.w >= room.d,
    span = (across ? room.w : room.d) / count;
  return Array.from({ length: count }, (_, i) => {
    const offset = (i + 0.5 - count / 2) * span;
    return {
      x: room.x + (across ? offset : 0),
      z: room.z + (across ? 0 : offset),
      heading: across ? 0 : Math.PI / 2,
    };
  });
}

// All hotspots use standing positions on the public side of the fixture, in the same room.
export function townStations(building, layout, env) {
  if (layout.nightclub) return nightStations();
  const key = venueKey(building);
  const tenant = arcadeTenant(building);
  if (!key && !tenant) return [];
  const points = [];
  function add(room, prop, id, label, index = 0) {
    if (!room) return;
    let x = room.x,
      z = room.z;
    if (prop) {
      const dx = Math.sin(prop.rot),
        dz = -Math.cos(prop.rot);
      x = prop.x + dx * (prop.w / 2 + 0.64);
      z = prop.z + dz * (prop.d / 2 + 0.64);
    }
    let best = null,
      distance = Infinity;
    for (let dx = -2; dx <= 2; dx += 0.25)
      for (let dz = -2; dz <= 2; dz += 0.25) {
        const p = { x: x + dx, z: z + dz },
          d = dx * dx + dz * dz;
        if (d >= distance || !inside(p, room) || env.blocked(p.x, p.z, INTERIOR.avatarRadius + 0.025))
          continue;
        best = p;
        distance = d;
      }
    if (best) {
      if (tenant || key === 'shops') best.fixture = prop;
      points.push({ ...best, id, label, index, room: room.name, kind: 'activity', reach: 1.48 });
    }
  }
  if (building.photoVenue) {
    // Approach the public side of the counter, regardless of prop orientation.
    const spot = (p, dx, dz, id, label, index = 0) => {
      if (!p) return;
      const x = p.x + dx, z = p.z + dz;
      const room = stationRoom(layout, x, z);
      if (room && !env.blocked(x,z,INTERIOR.avatarRadius + .025))
        points.push({ x,z,id,label,index,room,kind:'activity',reach:1.52 });
    };
    const find = kind => layout.props.find(p => p.kind === kind);
    if (key === 'kingdom') spot(find('bar'), -.98, .35, 'service-counter', 'Order coffee or a pastry');
    if (key === 'boji') {
      spot(find('bar'), 1.18, .45, 'service-counter', 'Order at Boji Stone');
      const shelves = layout.props.filter(p => p.kind === 'shelf');
      shelves.forEach((p,i) => spot(p, 0, p.z > 0 ? -1.08 : 1.08, 'books', 'Browse the shelves', i));
    }
    if (key === 'roller') spot(find('counter'), 1.06, .2, 'skates', 'Pick up rental skates');
    if (key === 'seasons') spot(find('bench'), -1.1, 0, 'portrait', 'Take a souvenir portrait');
    return points;
  }
  if (tenant) {
    const room = layout.rooms.find(r => r.name === 'shop floor');
    const find = kind => room && layout.props.find(p => p.kind === kind && inside(p, room));
    const counter = find('counter'), rack = find('rack');
    if (counter) add(room, counter, 'retail-arcade', 'Store robbery · ' + tenant.game);
    if (rack) add(room, rack, 'retail-fitting', 'Try on outfits · ' + tenant.name);
    return points;
  }
  for (const [roomName, fixture, id, label] of TAPE_STATIONS[key] ?? []) {
    const room = layout.rooms.find(r => r.name === roomName);
    const prop = room && layout.props.find(p => p.kind === fixture && inside(p,room));
    if (prop) add(room, prop, id, label);
  }
  const service = serviceVenue(building.serviceVenue);
  if (service) {
    const room = layout.rooms.find(r => r.name === service.room);
    for (const prop of layout.props) {
      if (prop.kind === SERVICE_COUNTER)
        add(room, prop, 'service-counter', service.food ? 'Order at the counter' : 'Visit the reception desk');
      else if (prop.kind === 'order screen') add(room, prop, 'service-counter', 'Use the order screen');
    }
  }
  const desks = {
    careers: [['career resource room', 'search-terminal', 'terminal', 'Browse town jobs']],
    parts: [['parts department', 'parts-counter', 'parts', 'Visit the parts counter']],
    realty: [['listing gallery', 'listing-board', 'listings', 'Browse home tours'],
      ['agent office', 'sales-desk', 'broker', 'Visit the agent desk']],
    ymca: [['gymnasium', 'basketball-hoop', 'hoops', 'Play Around the Key']],
  };
  for (const [name, fixture, id, prompt] of desks[key] ?? []) {
    const room = layout.rooms.find(r => r.name === name);
    for (const prop of layout.props.filter(p => p.kind === fixture && room && inside(p, room)))
      add(room, prop, id, prompt);
  }
  if (key === 'lanes') {
    let cabinet = 0,
      lane = 0;
    for (const prop of layout.props) {
      const room = layout.rooms.find((r) => inside(prop, r));
      if (prop.kind === 'pool-table') add(room, prop, 'pool', 'Play three-ball pool');
      if (prop.kind === 'bowling-lane')
        add(room, prop, 'bowling', 'Bowl ten frames · lane ' + ++lane, lane);
      if (prop.kind === 'arcade-cabinet') {
        const id = prop.game ?? CABINET_GAMES[cabinet % CABINET_GAMES.length];
        add(room, prop, id, 'Play ' + GAME_NAMES[id], ++cabinet);
      }
    }
  }
  if (key === 'dealer') {
    const room = layout.rooms.find((r) => r.name === 'showroom');
    if (room) {
      const cars = Object.values(DEALER_STOCK),
        positions = floorBays(room, cars.length);
      cars.forEach(({ kind }, i) => {
        const p = positions[i],
          spec = VEHICLES[kind],
          across = room.w >= room.d;
        add(
          room,
          {
            ...p,
            w: across ? spec.width : spec.length,
            d: across ? spec.length : spec.width,
            rot: across ? Math.PI / 2 : 0,
          },
          'offer:' + kind,
          'View ' + spec.name
        );
      });
    }
  }
  if (key === 'cinema') {
    for (const room of layout.rooms.filter((r) => r.name.startsWith('auditorium '))) {
      const screen = layout.props.find((p) => p.kind === 'screen' && inside(p, room));
      const seats = layout.props.filter((p) => p.kind === 'seat-row' && inside(p, room));
      const n = Number(room.name.split(' ')[1]);
      // Approach the middle seating row from its public aisle.
      add(
        room,
        seats[Math.floor(seats.length / 2)] ?? screen,
        'film:' + n,
        'Watch a film · auditorium ' + n,
        n
      );
    }
  }
  if (key === 'shops' && building.parkTenants) {
    for (const [id, shop] of Object.entries(PARK_SHOPS)) {
      const room = layout.rooms.find(r => r.name === shop.room);
      const display = room && layout.props.find(p => p.kind === shop.fixture && inside(p, room));
      if (display) add(room, display, id, shop.prompt);
    }
  }
  if (key === 'fuel' || key === 'museum') {
    const prop = layout.props.find((p) => p.kind === 'guide-rack');
    const room = prop && layout.rooms.find((r) => inside(prop, r));
    if (room) add(room, prop, 'exhibits', key === 'museum' ? 'Browse the museum guide' : 'Read local exhibit guide');
  }
  if (key === 'walmart') {
    for (const [fixture, id, prompt] of [
      ['fridge', 'chilled', 'Collect milk'],
      ['bakery-case', 'bakery', 'Collect bread'],
      ['flower-stand', 'floral', 'Collect flowers'],
      ['counter', 'checkout', 'Check the pickup order'],
    ]) {
      const prop = layout.props.find(p => p.kind === fixture && (id !== 'checkout' || p.checkout === 1));
      if (prop) add(layout.rooms.find(room => inside(prop, room)), prop, id, prompt);
    }
  }
  if (counters[key]) {
    const [name, type] = counters[key],
      room = layout.rooms.find((r) => r.name === name);
    const prop = layout.props.find((q) => q.kind === type && room && inside(q, room));
    add(
      room,
      prop,
      key === 'market' ? 'bakery' : key === 'lanes' ? 'grill' : 'counter',
      key === 'garage' ? 'Open personal garage' : key === 'dealer' ? 'Open sales desk' : 'Town jobs'
    );
  }
  return points;
}
export function stationRoom(layout, x, z) {
  return layout.rooms.find((r) => inside({ x, z }, r))?.name ?? '';
}
