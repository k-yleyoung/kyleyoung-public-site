// The two loops the map areas are joined with, over millions of height samples each: plain, and with one check per
// copy instead of one per sample, because a phone goes through them while the player waits.

/** The lowest of a survey's height samples (Infinity if it has none). */
export function lowestSample(samples) {
  let lowest = Infinity;
  for (let i = 0; i < samples.length; i++) if (samples[i] < lowest) lowest = samples[i];
  return lowest;
}

/** Copy `count` height samples from `from[start]` to `to[at]`, `shift` steps higher; throws `complaint` if one leaves the 16 bits. */
export function copyRaised(from, start, count, shift, to, at, complaint) {
  if (!shift) { to.set(from.subarray(start, start + count), at); return; }
  let highest = 0;
  for (let i = 0; i < count; i++) {
    const sample = from[start + i];
    if (sample > highest) highest = sample;
    to[at + i] = sample + shift;
  }
  if (highest + shift > 65535) throw new Error(complaint);
}
