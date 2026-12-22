// Poles, lamps, signs, hydrants and mailboxes were placed beside the streets as the road map has them. Where a street is
// wider (street-widths.js, kerb-parking.js) they step out of it, with their lamps, and the wires hang between the poles
// where they stand now.
export const POSTS = new Set(['light', 'pole', 'steel-pole', 'hydrant', 'road-sign', 'stop-fixture', 'mailbox']);

/** The props with every post at `to(x, z, type)`, or where it was if that is null. Items that change are copies. */
export function movePosts(props, to) {
  const copies = new Map();
  const copy = (item) => {
    if (!item || typeof item !== 'object') return item;
    const known = copies.get(item);
    if (known) return known;
    const next = { ...item };
    copies.set(item, next);
    const at = Number.isFinite(item.x) && to(item.x, item.z, item.type ?? 'pole');
    if (at) [next.x, next.z] = at;
    if (item.prev) next.prev = copy(item.prev); // the pole its wire comes from
    return next;
  };
  return props.map((item) => (POSTS.has(item?.type) ? copy(item) : item));
}
