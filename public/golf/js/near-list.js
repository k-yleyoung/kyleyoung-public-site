// What stands still near the player. The list of all doors in town is thousands long, and the game asks every frame
// which of them are within a few metres. This keeps the few around one spot, and looks through all of them again only
// when the player has gone SLACK metres from there.
const SLACK = 12;

export class NearList {
  /** @param {Array<{x: number, z: number}>} items they never move @param {number} reach m, along x and along z */
  constructor(items, reach) {
    this.items = items;
    this.reach = reach;
    this.close = [];
    this.x = this.z = NaN;
  }

  /** Every item within `reach` of (x, z), in the order of the full list, and a few beyond it. Reused by the next call. */
  around(x, z) {
    if (Math.abs(x - this.x) <= SLACK && Math.abs(z - this.z) <= SLACK) return this.close;
    this.x = x; this.z = z;
    const r = this.reach + SLACK;
    this.close.length = 0;
    for (const item of this.items) if (Math.abs(item.x - x) <= r && Math.abs(item.z - z) <= r) this.close.push(item);
    return this.close;
  }
}
