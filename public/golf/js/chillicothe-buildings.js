import { hasChillicotheCivicMap } from './civic-geometry.js';
import { storefrontFor } from './storefronts.js';

// The place point must fall in exactly one eligible mapped footprint. Larger venues take
// precedence over a concessions tenant in the same building.
const VENUES = [
  ['bowling_alley', 'bowling alley'], ['cinema', 'cinema'], ['museum', 'museum'],
  ['supermarket', 'grocery'], ['laundry', 'laundromat'], ['car_wash', 'service garage'],
  ['auto_dealer', 'showroom'], ['cafe', 'coffeehouse'], ['fast_food', 'diner'], ['restaurant', 'diner'],
  ['variety_store', 'general store'], ['convenience', 'general store'], ['second_hand_store', 'resale shop'],
  ['community_centre', 'recreation hall'], ['personal_or_beauty_service', 'salon'],
  ['government_office', 'public office'],
];

function venueTypes(buildings, places, contains) {
  const types = new Map();
  for (const [category, type] of VENUES) {
    for (const place of places) {
      if (place.kind !== category || !place.pos) continue;
      const matches = buildings.filter((b) => contains(...place.pos, b.poly));
      if (matches.length !== 1) continue;
      const [b] = matches;
      if (!types.has(b.id) && ['commercial', 'civic'].includes(b.kind) && !b.closed && !storefrontFor(b)) {
        types.set(b.id, { venue: type, venueName: place.name || '' });
      }
    }
  }
  // Park Center is recorded twice on the same outline, in reverse vertex order. Its shared
  // entrance serves the shopping center. The tenant's public listing confirms this location.
  const shoes = places.find(p => p.name === 'Shoe Sensation' && p.pos);
  if (shoes) {
    const shells = buildings.filter(b => b.kind === 'commercial' && !b.closed && contains(...shoes.pos, b.poly)).sort((a,b) => a.id-b.id);
    const outline = b => b.poly.map(p=>p.join(',')).sort().join('|');
    if (shells.length && shells.every(b => outline(b) === outline(shells[0]))) {
      types.set(shells[0].id, { venue:'shopping center', venueName:'Park Center · Shoe Sensation' });
    }
  }
  return types;
}

export function withLocalVenues(course, contains) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return course;
  const types = venueTypes(course.buildings, course.places ?? [], contains);
  return { ...course, buildings: course.buildings.map(b => types.has(b.id) ? { ...b, ...types.get(b.id) } : b) };
}
