import { boxGrid, boxOf } from './box-grid.js';
import { isSupercenter } from './retail-frontage.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { parkShelter } from './simpson-pavilions.js';
import { storefrontFor } from './storefronts.js';
import { museumCampusWalks } from './museum-campus.js';
import { YOUTH_LIBRARY, YOUTH_LIBRARY_ID, YOUTH_LIBRARY_NAME } from './venue-interiors.js';
import { withServiceVenue } from './service-venues.js';
import { serviceVenueCanopy, serviceVenuePavement } from './service-venue-sites.js';

// The place point must fall in exactly one eligible mapped footprint. Larger venues take
// precedence over a concessions tenant in the same building.
const SPECIALTIES = new Map([
  ['Chillicothe Job Center', 'employment center'], ['Hicks Home Town Drive-In', 'drive-in'], ["Domino's", 'pizzeria'], ["Casey's General Store", 'pizza market'],
]);
const VENUES = [
  ['bowling_alley', 'bowling alley'], ['cinema', 'cinema'], ['museum', 'museum'], ['library', YOUTH_LIBRARY],
  ['supermarket', 'grocery'], ['gas_station', 'convenience shop'], ['laundry', 'laundromat'], ['car_wash', 'service garage'],
  ['auto_dealer', 'showroom'], ['cafe', 'coffeehouse'], ['fast_food', 'diner'], ['restaurant', 'diner'],
  ['variety_store', 'general store'], ['convenience', 'general store'], ['second_hand_store', 'resale shop'],
  ['community_centre', 'recreation hall'], ['personal_or_beauty_service', 'salon'],
  ['government_office', 'public office'],
];

function venueTypes(buildings, places, contains) {
  const types = new Map(), near = boxGrid(buildings.map((b) => boxOf(b.poly)));
  for (const [category, type] of VENUES) {
    for (const place of places) {
      if (place.kind !== category || !place.pos) continue;
      const matches = near(...place.pos).map((n) => buildings[n]).filter((b) => contains(...place.pos, b.poly));
      if (matches.length !== 1) continue;
      const [b] = matches;
      if (type === YOUTH_LIBRARY && (b.id !== YOUTH_LIBRARY_ID || place.name !== YOUTH_LIBRARY_NAME)) continue;
      const store = storefrontFor(b);
      const fuelShop = store?.kind === 'fuel' && category === 'gas_station';
      if (!types.has(b.id) && ['commercial', 'civic'].includes(b.kind) && !b.closed && (!store || fuelShop)) {
        const name = type === 'cinema' && place.name === 'B&B Chillicothe Grand' ? 'B&B Chillicothe Grand 6' : place.name;
        types.set(b.id, { venue: SPECIALTIES.get(place.name) ?? type, venueName: store?.name ?? (name || '') });
      }
    }
  }
  // These two commercial footprints carry the operator name on the building itself.
  for (const [name, venue] of [['Max Curnow Chevrolet GMC', 'auto parts showroom'], ['Gaslight Real Estate', 'real estate office']]) {
    const matches = buildings.filter(b => b.name === name && b.kind === 'commercial' && !b.closed && !storefrontFor(b));
    if (matches.length === 1 && !types.has(matches[0].id)) types.set(matches[0].id, {venue, venueName:name});
  }
  // Park Center is recorded twice on the same outline, in reverse vertex order. Its shared
  // entrance serves the shopping center. The tenant's public listing confirms this location.
  const shoes = places.find(p => p.name === 'Shoe Sensation' && p.pos);
  if (shoes) {
    const shells = buildings.filter(b => b.kind === 'commercial' && !b.closed && contains(...shoes.pos, b.poly)).sort((a,b) => a.id-b.id);
    const outline = b => b.poly.map(p=>p.join(',')).sort().join('|');
    if (shells.length && shells.every(b => outline(b) === outline(shells[0]))) {
      const parkTenants = ['Smith Furniture and More', "Clifton's Couture"].every(name =>
        places.some(p => p.name === name && p.pos && contains(...p.pos, shells[0].poly)));
      const parkFitness = parkTenants && places.some(p => p.name === 'Foresight Fitness' && p.kind === 'gym'
        && p.pos && contains(...p.pos, shells[0].poly));
      types.set(shells[0].id, { venue: 'shopping center', venueName: parkTenants ? 'Park Center' : 'Park Center · Shoe Sensation', parkTenants, parkFitness });
    }
  }
  return types;
}

export function withLocalVenues(course, contains) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return course;
  const types = venueTypes(course.buildings, course.places ?? [], contains);
  const buildings = course.buildings.map(b => {
    if (isSupercenter(b) && !b.closed && !b.door) {
      return { ...b, venue: 'supercenter', venueName: b.name, door: [-38.49, 3573.81, -Math.PI / 2] };
    }
    const shop = withServiceVenue(b);
    if (shop) return shop;
    const venue = types.get(b.id);
    if (!venue) return serviceVenueCanopy(b) ?? parkShelter(b) ?? b;
    // The Springhill Street capture faces the long south wall of the resale store.
    // It shows light metal siding under a projecting red ribbed fascia. Keep surveyed roof geometry.
    if (venue.venue === 'resale shop' && (b.name === "Trader Jon's" || venue.venueName === "Trader Jon's") && b.style?.source === 'rule') {
      return { ...b, ...venue, frontage: 'resale canopy', style: { ...b.style, wall: 'metal', wallColour: '#bcba9d' } };
    }
    const tagged = { ...b, ...venue };
    const campusWalks = museumCampusWalks(tagged);
    if (campusWalks.length) {
      const existing = b.entryWalks ?? (b.entryWalk ? [b.entryWalk] : []);
      tagged.entryWalks = [...existing, ...campusWalks];
    }
    return tagged;
  });
  const venuePavement = serviceVenuePavement(buildings);
  const features = venuePavement.length ? {
    ...course.features,
    surveyedPavement: [...(course.features?.surveyedPavement ?? []).filter(spec => !spec.venueLot), ...venuePavement],
  } : course.features;
  return { ...course, buildings, features };
}
