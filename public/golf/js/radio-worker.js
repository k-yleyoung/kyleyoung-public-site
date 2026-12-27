// Makes the live stations' music away from the frame (town-radio.js). One listener, one station at a time.
//   in   { id, station, rate, from, count }   `from` is a sample number on the real clock
//   out  { id, from, left, right }            the last LAP samples come again at the start of the next piece
import { Studio } from './radio-synth.js';
import { programAt } from './radio-songs.js';

let studio = null, station = null, at = NaN, tail = null;

self.onmessage = ({ data }) => {
  const { id, rate, from, count, lap } = data;
  if (!studio || station !== data.station || studio.rate !== rate) {
    station = data.station;
    studio = new Studio(rate, (t) => programAt(data.station, t));
    tail = null;
  }
  const kept = tail && at === from ? tail : null;
  const [l, r] = studio.render(from + (kept ? lap : 0), count + (kept ? 0 : lap));
  let left = l, right = r;
  if (kept) {
    left = new Float32Array(count + lap); right = new Float32Array(count + lap);
    left.set(kept[0]); left.set(l, lap);
    right.set(kept[1]); right.set(r, lap);
  }
  tail = [left.slice(count), right.slice(count)];
  at = from + count;
  self.postMessage({ id, from, left, right }, [left.buffer, right.buffer]);
};
