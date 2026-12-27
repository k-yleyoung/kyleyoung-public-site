// Filling an outline cell by cell, a row at a time: where the row crosses the outline is worked out once, not per cell.

/** Where the line at `z` crosses the outline, in order. Points left of an odd number of crossings are inside (world.js pointInPolygon). */
export function rowCrossings(poly, z, out = []) {
  out.length = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const zi = poly[i][1], zj = poly[j][1];
    if ((zi > z) === (zj > z)) continue;
    const xi = poly[i][0], x = ((poly[j][0] - xi) * (z - zi)) / (zj - zi) + xi;
    let k = out.push(x) - 1;
    for (; k > 0 && out[k - 1] > x; k--) out[k] = out[k - 1];
    out[k] = x;
  }
  return out;
}

/** Calls visit(i) for each i from `from` up to `to` whose point x0 + (i + .5) * cell lies inside, in order. */
export function eachInside(crossings, x0, cell, from, to, visit) {
  const n = crossings.length;
  if (!n) return;
  for (let i = from, k = 0; i < to; i++) {
    const x = x0 + (i + .5) * cell;
    while (k < n && !(x < crossings[k])) k++;
    if (k === n) return;
    if ((n - k) % 2) visit(i);
  }
}
