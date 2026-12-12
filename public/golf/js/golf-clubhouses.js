// Matched to the two specific surveyed buildings. Keep the original rings for
// land, collision and interior dimensions. Both porches face the parking circle.
import { COUNTRY_CLUB, GREEN_HILLS_COURSE } from './golf-courses.js';

export function clubBuilding(b) {
  if (b.golfClub || !b.poly?.length) return b;
  const [x,z] = b.poly[0];
  if (b.id === 382 && b.kind === 'clubhouse' && b.poly.length === 12 &&
      Math.hypot(x-115.4,z-179.3) < .05) {
    return { ...b, name:'Chillicothe Country Club', golfClub: COUNTRY_CLUB };
  }
  if (b.id !== 254834908 || b.kind !== 'house' || b.door || b.fit || b.poly.length !== 6 ||
      Math.hypot(x-574.89,z+990.77) > .05) return b;
  // The OSM record was classified as residential. The Mohawk Road photo
  // shows glazing on the short west wall, just to the left of the portico.
  return { ...b, kind:'clubhouse', golfClub:GREEN_HILLS_COURSE, name:'Green Hills Clubhouse',
    front:Math.PI + 1.043, door:[573.58,-998.3,1.043],
    driveway: { material:'concrete', widths:[10.4,10.4,10.4],
      path:[[573.48,-996.74],[570.37,-994.93],[563.66,-991.02]] },
    entryWalk: { material:'concrete', widths:[2.18,2.18], path:[[573.55,-998.34],[565.14,-993.44]] },
    style:{ ...b.style, wall:'metal', wallColour:'#e8e8df', trim:'#ecede5', roof:'hip',
      roofColour:'#305349', roofMaterial:'metal', source:'seen' } };
}
