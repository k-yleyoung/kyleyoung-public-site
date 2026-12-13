// Culvert fills under country roads. The outer areas' elevation is bare-earth lidar, which has no culverts: where a
// creek or drainage channel crosses a county road, the channel is cut straight through the carriageway as a notch a
// few metres deep (LIV 238 east of town had one 3 m deep and 14 m across, which launched cars at road speed and
// wrecked them on the far bank). Real roads cross such channels on an embankment over a culvert. This finds notches
// narrower than CULVERT.span along each road's centre line and raises the ground under the road to the grade either
// side, with a short side slope down to the channel, which stays open beside the road. Broad valleys are left alone.
// Pure: no three.js, no DOM.

export const CULVERT = Object.freeze({
  span: 36, // m: notches up to this wide are filled (wider dips are real valleys the road follows)
  depth: 0.9, // m: and only those at least this deep (shallower dips drive fine)
  shoulder: 2.5, // m of level fill beyond each edge of the carriageway
  batter: 2, // side slope of the fill: metres out per metre down
});

/**
 * How far each sample of a road profile sits below the grade a culvert fill would give it: for every sample, the
 * highest chord over it between two samples at most `span` apart, minus its height (0 where nothing fills).
 * Notches shallower than `depth` at their deepest are dropped. h: heights every `step` metres along the road.
 */
export function culvertFills(h, step, { span = CULVERT.span, depth = CULVERT.depth } = {}) {
  const n = h.length, fill = new Float64Array(n);
  const S = Math.max(2, Math.floor(span / step));
  // cheap bound first: no sample needs work unless both sides rise above it by the depth within the span
  const candidate = new Uint8Array(n);
  let any = false;
  for (let i = 1; i < n - 1; i++) {
    let left = -Infinity, right = -Infinity;
    for (let a = Math.max(0, i - S); a < i; a++) if (h[a] > left) left = h[a];
    for (let b = i + 1; b <= Math.min(n - 1, i + S); b++) if (h[b] > right) right = h[b];
    if (Math.min(left, right) - h[i] >= depth) { candidate[i] = 1; any = true; }
  }
  if (!any) return fill;
  const near = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (candidate[i]) for (let k = Math.max(0, i - S); k <= Math.min(n - 1, i + S); k++) near[k] = 1;
  for (let i = 1; i < n - 1; i++) {
    if (!near[i]) continue;
    let best = 0;
    for (let a = Math.max(0, i - S); a < i; a++) {
      for (let b = i + 1; b <= Math.min(n - 1, a + S); b++) {
        const lift = h[a] + ((h[b] - h[a]) * (i - a)) / (b - a) - h[i];
        if (lift > best) best = lift;
      }
    }
    fill[i] = best;
  }
  // a notch is a run of filled samples; keep the deep ones
  for (let i = 0; i < n; ) {
    if (fill[i] <= 0.02) { fill[i] = 0; i++; continue; }
    let j = i, deepest = 0;
    while (j < n && fill[j] > 0.02) { deepest = Math.max(deepest, fill[j]); j++; }
    if (deepest < depth) for (let k = i; k < j; k++) fill[k] = 0;
    i = j;
  }
  return fill;
}

/** Points every `step` metres along a polyline. */
function resample(pts, step) {
  const out = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < len; d += step) out.push([ax + ((bx - ax) * d) / len, az + ((bz - az) * d) / len]);
  }
  if (pts.length) out.push(pts.at(-1));
  return out;
}

/**
 * Fill the notches under `roads` in a plane16 height grid (values: datum + scale * value, nodes every grid.cell from
 * x0, z0, starting at grid.offset) in place. Returns the fills made: [{road, x, z, depth}] at each notch's deepest.
 */
export function fillRoadNotches(heights, grid, datum, scale, roads, opts = {}) {
  const { shoulder = CULVERT.shoulder, batter = CULVERT.batter } = opts;
  const { x0, z0, cell, w, h: rows, offset = 0 } = grid;
  const node = (i, j) => offset + j * w + i;
  const sample = (x, z) => {
    const u = Math.min(Math.max((x - x0) / cell, 0), w - 1.000001), v = Math.min(Math.max((z - z0) / cell, 0), rows - 1.000001);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = node(i, j);
    return datum + scale * ((heights[k] * (1 - fu) + heights[k + 1] * fu) * (1 - fv) + (heights[k + w] * (1 - fu) + heights[k + w + 1] * fu) * fv);
  };
  const made = [];
  for (const road of roads) {
    if (!Array.isArray(road?.pts) || road.pts.length < 2) continue;
    const pts = resample(road.pts, cell);
    const profile = pts.map(([x, z]) => sample(x, z));
    const fill = culvertFills(profile, cell, opts);
    const flat = (road.width ?? 6) / 2 + shoulder;
    let deepest = null;
    for (let s = 0; s < pts.length; s++) {
      if (!(fill[s] > 0)) { if (deepest) { made.push(deepest); deepest = null; } continue; }
      const [px, pz] = pts[s], grade = profile[s] + fill[s];
      if (!deepest || fill[s] > deepest.depth) deepest = { road: road.id ?? null, x: px, z: pz, depth: fill[s] };
      const reach = flat + fill[s] * batter;
      const i0 = Math.max(0, Math.floor((px - reach - x0) / cell)), i1 = Math.min(w - 1, Math.ceil((px + reach - x0) / cell));
      const j0 = Math.max(0, Math.floor((pz - reach - z0) / cell)), j1 = Math.min(rows - 1, Math.ceil((pz + reach - z0) / cell));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(x0 + i * cell - px, z0 + j * cell - pz);
          const target = grade - Math.max(0, d - flat) / batter;
          const k = node(i, j);
          const value = Math.round((target - datum) / scale);
          if (value > heights[k]) heights[k] = Math.min(65535, value);
        }
      }
    }
    if (deepest) made.push(deepest);
  }
  return made;
}
