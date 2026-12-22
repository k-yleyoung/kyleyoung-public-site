// Public rooms seen in Chillicothe photo sets. Floor dimensions and furnishing
// positions are estimates. Shop keys are separate from the Market Day café.
export const SQUARE_VENUES = Object.freeze({
  kingdom: {
    id: 1036534371, name: 'Kingdom Coffee', type: 'coffee roastery', address: '701 Webster Street',
    note: 'Espresso, lemonade and a window bar', door: [231.24, 1633.35, 0],
    food: [{ id: 'latte', name: 'Honey latte', price: 5, health: 14 },
      { id: 'lemonade', name: 'Fresh lemonade', price: 4, health: 10 },
      { id: 'roll', name: 'Cinnamon roll', price: 4, health: 12 }],
  },
  boji: {
    id: 627900820, name: 'Boji Stone Café', type: 'café and bookstore', address: '612 Washington Street',
    note: 'Browse books and order a sandwich by the square', door: [132.76, 1687.36, -Math.PI / 2],
    food: [{ id: 'melt', name: 'Turkey melt', price: 9, health: 26 },
      { id: 'cocoa', name: 'Whipped hot chocolate', price: 4, health: 12 },
      { id: 'cheesecake', name: 'Cheesecake', price: 6, health: 17 }],
  },
  roller: {
    id: 235620253, name: 'Skate-O-Rama', type: 'roller rink', address: '813 Webster Street',
    note: 'Pick up skates at the rental counter and circle the rink', door: [84.8, 1621.2, 0],
  },
  seasons: {
    id: 104326408, name: 'Joyful Seasons', type: 'event hall', address: '443 Locust Street',
    note: 'The banquet room and its illuminated photo nook', door: [256.84, 1896.5, Math.PI / 2],
  },
  // Rooms furnished by kind (place-rooms.js `place`) with a counter that sells something. `room` is where
  // the counter stands, `serve` what the clerk says. Their fronts are drawn elsewhere and stay as they are.
  courthouse: {
    id: 204437145, name: 'Livingston County Courthouse', type: 'county courthouse', address: 'Washington Street, on the square', place: 'courthouse', room: 'lobby',
    note: 'Marble hall, iron stairs and the snack machines', door: [185.42, 1687.8, Math.PI / 2], serve: 'The machines take cash.',
    food: [{ id: 'cola', name: 'Cold cola', price: 2, health: 7 }, { id: 'peanuts', name: 'Salted peanuts', price: 1, health: 5 },
      { id: 'crackers', name: 'Cheese crackers', price: 2, health: 8 }],
  },
  friends: {
    id: 309186818, name: 'Friends Clothing', type: 'clothing shop', address: 'Washington Street, on the square', place: 'boutique', room: 'shop floor',
    note: 'Sweaters, scarves and handbags. Buy an outfit and wear it out', door: [132.8, 1696.05, -Math.PI / 2], serve: 'Pick an outfit and wear it out of the shop.',
    food: [{ id: 'turtleneck', name: 'Red turtleneck and jeans', price: 24, wear: [1, 1, 0, false] },
      { id: 'gold-knit', name: 'Gold knit and brown cords', price: 28, wear: [0, 5, 2, false] },
      { id: 'forest-coat', name: 'Forest layers with a bag', price: 36, wear: [2, 3, 1, true] }],
  },
  countryCorner: {
    id: 40772028, name: 'Country Corner', type: 'gift shop', address: 'Washington Street, on the square', place: 'antiques', room: 'shop floor',
    note: 'Antiques, a window sleigh and homemade fudge', door: [133.43, 1799.95, -Math.PI / 2], serve: 'Fudge is cut fresh at the counter.',
    food: [{ id: 'fudge', name: 'Walnut fudge', price: 4, health: 12 }, { id: 'cider', name: 'Hot cider', price: 3, health: 9 },
      { id: 'brittle', name: 'Peanut brittle', price: 3, health: 9 }],
  },
  donutPalace: {
    id: 203179482, name: 'Donut Palace', type: 'donut shop', address: 'Washington Street', place: 'donuts', room: 'shop floor',
    note: 'A long glass case of donuts and kolaches', door: [123.14, 1620.9, -Math.PI / 2], shell: [98.18, 1633.08], serve: 'Everything in the case was made this morning.',
    food: [{ id: 'glazed', name: 'Glazed donut', price: 1, health: 5 }, { id: 'kolache', name: 'Sausage kolache', price: 3, health: 11 },
      { id: 'half-dozen', name: 'Half dozen assorted', price: 6, health: 22 }],
  },
  elToro: {
    id: 133910660, name: 'El Toro', type: 'mexican restaurant', address: 'South Washington Street', place: 'mexican', room: 'shop floor',
    note: 'Fajitas under the tile roof', door: [115.87, 2293.51, Math.PI], serve: 'Eat at the counter to regain health.',
    food: [{ id: 'chips', name: 'Chips and salsa', price: 4, health: 12 }, { id: 'tacos', name: 'Three tacos', price: 9, health: 26 },
      { id: 'fajitas', name: 'Steak fajitas', price: 13, health: 36 }],
  },
  chinaGarden: {
    id: 57214533, name: 'China Garden Buffet', type: 'chinese buffet', address: 'South Washington Street', place: 'buffet', room: 'shop floor',
    note: 'Two sides of hot dishes under the wooden ring', door: [263.26, 3698.54, 0], serve: 'Pay here, then help yourself.',
    food: [{ id: 'egg-roll', name: 'Two egg rolls', price: 3, health: 9 }, { id: 'lunch', name: 'Lunch buffet', price: 11, health: 32 },
      { id: 'tea', name: 'Hot tea', price: 2, health: 6 }],
  },
  images: {
    id: 658491041, name: 'Images Hair & Tanning Salon', type: 'hair salon', address: 'South Washington Street', place: 'salon', room: 'shop floor',
    note: 'A cut or a new colour at the black styling stations', door: [89.5, 2329.5, 0], shell: [81.48, 2327.55], serve: 'Take a seat and leave with a new look.',
    food: [{ id: 'cut', name: 'New haircut', price: 18, hair: 'cut' }, { id: 'colour', name: 'New hair colour', price: 30, hair: 'colour' }],
  },
});
// Street doors drawn on fronts whose outline alone would put the way in down the alley, or in the wall shared with the shop next
// door. Each stands where the front draws an entrance its street photo shows (number in the comment).
const EAST = -Math.PI / 2, WEST = Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
export const ROOM_DOORS = new Map([
  // Washington Street, the west side of the square
  [353727776, [132.57, 1657.21, EAST]], [47505043, [132.61, 1665.96, EAST]], [903212549, [132.7, 1679.27, EAST]], // 4542
  [315952429, [133.29, 1777.05, EAST]], [634797243, [133.34, 1784.73, EAST]], // 5620, 4815
  [896348714, [133.36, 1788.11, EAST]], [459755846, [133.45, 1805.76, EAST]], // 4814
  // Washington Street, north of the square: the garage's side door, and the glass door under the blue roof
  [86373853, [162.5, 1968.04, WEST]], [472827175, [162.67, 1978.8, WEST]], // 5615
  // Locust Street, the west side: the white shop; then the east side of the square
  [180556277, [235.49, 1611.66, EAST]], // 2177, 5873
  [243711446, [255, 1608.94, WEST]], [776226163, [255.05, 1615.6, WEST]], [424088805, [255.12, 1621.5, WEST]], // 5392, 5872
  [5138079, [255.16, 1630.75, WEST]], // 5606
  [782667166, [255.36, 1656.69, WEST]], // 2175
  [11333234, [255.13, 1680.35, WEST]], [934141412, [255.05, 1687.72, WEST]], [701122951, [255, 1694.52, WEST]], // 5616
  [517044497, [254.92, 1703.39, WEST]], // 5617
  // Jackson Street: the gym's eastern door, and the carved doors under the arch
  [1009731876, [308.87, 1756, NORTH]], [187463858, [316.7, 1756.01, NORTH]], // 5226
  // Webster Street
  [597931264, [165.74, 1633.41, SOUTH]], [346465686, [170.88, 1633.41, SOUTH]], [229496300, [177.08, 1633.4, SOUTH]], // 5604
  [396332311, [224.97, 1633.38, SOUTH]], // 5073
  [506056956, [309.9, 1633.07, SOUTH]], [119710342, [315.67, 1633.08, SOUTH]], [807907856, [325.27, 1633.1, SOUTH]], // 5588, 4556
  // Ann Street: plank doors under the tin lean-to
  [691161548, [288.84, 2047.74, EAST]], // 4855
]);
const byId = new Map(Object.entries(SQUARE_VENUES).map(([key, v]) => [v.id, key]));

/** Does this door stand 0.8 m outside one of the building's walls, facing it? */
function atWall(b, [x, z, yaw]) {
  return !!b.poly?.some(([a,c],i) => {
    const [d,e] = b.poly[(i+1)%b.poly.length];
    const u = Math.max(0,Math.min(1,((x-a)*(d-a)+(z-c)*(e-c))/((d-a)**2+(e-c)**2)));
    return Math.hypot(a+u*(d-a)-x-.8*Math.sin(yaw), c+u*(e-c)-z+.8*Math.cos(yaw)) < .12;
  });
}

/** A place with a counter: the tags its room and station need, with the outside of the building untouched. */
function placeVenue(b, key) {
  const v = SQUARE_VENUES[key];
  // Later passes set two of them on their surveyed ground (civic-block.js the Donut Palace, dec21b-midwest-sites.js the salon): those are known by their mapped corner.
  const here = v.shell ? Math.hypot((b.poly?.[0]?.[0] ?? 0) - v.shell[0], (b.poly?.[0]?.[1] ?? 0) - v.shell[1]) < .15 : atWall(b, v.door);
  if (b.door || b.venue || !here) return b;
  return { ...b, venue: v.type, venueName: v.name, serviceVenue: key, placeKind: v.place, roomDoor: [...v.door] };
}

// Validate the shell as well as its ID. In particular, never apply the
// storefront to an unrelated house when using an alternate map.
export function squareVenue(b) {
  const key = byId.get(b.id), door = ROOM_DOORS.get(b.id);
  if (door && !b.door && atWall(b, door)) return { ...b, roomDoor: [...door] };
  if (key && SQUARE_VENUES[key].place) return placeVenue(b, key);
  if (!key || b.door || b.venue || b.closed || b.fit || b.venueKey) return b;
  const v = SQUARE_VENUES[key];
  const yaw = v.door[2];
  if (!atWall(b, v.door) || (key === 'kingdom' && b.locustRow?.key !== 'coffee')) return b;
  const fields = { kind: 'commercial', venue: v.type, venueName: v.name, photoVenue: key, door: [...v.door], front: yaw + Math.PI };
  if (key === 'seasons') Object.assign(fields, { roof: 'flat', roofParts: [], height: 9.3, ridge: 9.3, storeys: 2 });
  return { ...b, ...fields };
}
