// Uploads the start of an instance buffer, for batches refilled every frame. three.js keeps a list of ranges per
// buffer and empties it after each upload; adding to an emptied list makes a new array and a new range every time,
// for every buffer in every frame. Here each buffer keeps one range that only changes its length.

const keepRange = () => {};

/** Upload the first `count` items of an attribute at its next draw. Such an attribute is only ever uploaded this way. */
export function uploadPrefix(attribute, count) {
  if (!count) return;
  if (attribute.clearUpdateRanges !== keepRange) {
    attribute.updateRanges = [{ start: 0, count: 0 }];
    attribute.clearUpdateRanges = keepRange;
  }
  attribute.updateRanges[0].count = count * attribute.itemSize;
  attribute.needsUpdate = true;
}
