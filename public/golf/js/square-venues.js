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
});
const byId = new Map(Object.entries(SQUARE_VENUES).map(([key, v]) => [v.id, key]));

// Validate the shell as well as its ID. In particular, never apply the
// storefront to an unrelated house when using an alternate map.
export function squareVenue(b) {
  const key = byId.get(b.id);
  if (!key || b.door || b.venue || b.closed || b.fit || b.venueKey) return b;
  const v = SQUARE_VENUES[key];
  const [x, z, yaw] = v.door;
  const front = b.poly?.some(([a,c],i) => {
    const [d,e] = b.poly[(i+1)%b.poly.length];
    const u = Math.max(0,Math.min(1,((x-a)*(d-a)+(z-c)*(e-c))/((d-a)**2+(e-c)**2)));
    return Math.hypot(a+u*(d-a)-x-.8*Math.sin(yaw), c+u*(e-c)-z+.8*Math.cos(yaw)) < .12;
  });
  if (!front || (key === 'kingdom' && b.locustRow?.key !== 'coffee')) return b;
  const fields = { kind: 'commercial', venue: v.type, venueName: v.name, photoVenue: key, door: [...v.door], front: yaw + Math.PI };
  if (key === 'seasons') Object.assign(fields, { roof: 'flat', roofParts: [], height: 9.3, ridge: 9.3, storeys: 2 });
  return { ...b, ...fields };
}
