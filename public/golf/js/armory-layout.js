export const RIDGE_RAIL_ARMORY = 'ridge-rail-armory';

// Authored fixtures inside the existing shop and stockroom. `place` applies the standard clearances.
export function armoryFixtures(room, place) {
  const fixture = (kind, w, d, h, x, z, heading = 0) => place(room, [kind, w, d, h], x, z, heading);
  if (room.name === 'shop floor') {
    const far = room.d * 0.36, aisle = Math.min(3.8, room.w * 0.17);
    const check = Math.min(2.8, room.w * 0.16);
    fixture('counter', 3.15, 0.82, 0.94, check, room.d * 0.15);
    fixture('armory-feature-wall', 3.65, 0.47, 2.32, check, far);
    for (const side of [-1, 1]) {
      fixture('pawn-guitars', 2.23, .57, 2.015, side * room.w * .216, far);
      fixture('pawn-records', 2.315, .87, .968, side * room.w * .23, -room.d * .16);
      fixture('armory-wall-display', 2.75, 0.51, 2.22, side * room.w * 0.315, far);
      fixture('armory-showcase', 2.25, 0.91, 1.21, side * aisle, -room.d * 0.085);
      fixture('armory-stock-shelf', 2.08, 0.57, 1.52, side * room.w * 0.365,
        -room.d * 0.13, side * Math.PI / 2);
    }
  } else if (room.name === 'back room') {
    for (const side of [-1, 1]) {
      fixture('armory-stock-shelf', 2.60, 0.58, 1.72, side * room.w * 0.23, room.d * 0.26);
    }
  }
}
