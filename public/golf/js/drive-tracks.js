/**
 * Drives that are two concrete or gravel wheel tracks with lawn between them, common on the older streets. Found by laying
 * the street photos flat along every drive (tools/golf/paving/tracks.py) and picked by eye, nearest the square first:
 * [photo, x, z where the slab at the street ends and the tracks begin, metres from the middle to a track if not .75].
 */
export const DRIVE_TRACKS = [
  [4568, -33.6, 1595.3], [4194, 500.5, 1729.4, 0.65], [4586, 441.4, 1481.1], [6550, 422.3, 1399.6, 0.65],
  [4614, -192.6, 1750.7, 0.65], [5527, 390.3, 1351.8, 0.65], [4573, -148.6, 1467.2, 0.65], [4572, -149.7, 1451.7, 0.95],
  [4692, -247.70, 1751.41], [4699, -246.7, 1828.6, 0.85], [4592, -152.4, 1358.1], [3197, 652, 1833.9, 0.65],
  [3186, 713.2, 1831.5], [4241, 728.7, 1750.5, 0.95], [4889, -345.2, 1557.6, 0.65], [2282, 254.5, 1134, 0.65],
  [3176, 741, 1829], [1240, -13, 2331.8], [1240, -14.8, 2333.7], [4627, -484.6, 1852.4],
  [5791, -507, 1831.8], [2553, 915.7, 1422.2, 0.85], [5716, -526.815, 891.932, 0.65], [1644, -195.3, 2781.2, 0.65],
  [1883, 729.7, 2730.2], [5114, 1121.8, 823.7], [1436, -110.2, 3107.8, 0.95], [5039, 1632.7, 1425.6],
  [1449, -96.9, 3216.3, 0.65],
  // beside a house whose own row had none (tools/golf/paving/photo-fronts.mjs)
  [6550, 422.9, 1403.9, 0.65], [6573, -240.9, 1451.3], [680, -163.1, 2040.5], [1102, -38.3, 1199.7], [1928, 634.3, 2583.8, 0.65],
  [6166, 1297.8, 1175.5], [1518, -326.1, 3477.1],
];

const NEAR = 1; // m

/** The `tracks` of a drive that runs, from the street, along `path`, if a photo shows it so; `wheelTracks` (pavement.js) lays them. */
export function tracksOf(path) {
  if (!(path?.length > 1)) return null;
  for (const [photo, x, z, gap = .75] of DRIVE_TRACKS) {
    if (Math.abs(path[0][0] - x) > 60 || Math.abs(path[0][1] - z) > 60) continue;
    let along = 0, best = NEAR, from = null;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], dx = path[i][0] - a, dz = path[i][1] - b, l = Math.hypot(dx, dz) || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (l * l))), d = Math.hypot(a + dx * t - x, b + dz * t - z);
      if (d < best) { best = d; from = along + l * t; }
      along += l;
    }
    if (from != null && along - from > 2) return { from: from < 1 ? 0 : from, gap, photo };
  }
  return null;
}

/** A house with its photographed drives laid as tracks. */
export function withTracks(b) {
  const lay = spec => { const tracks = spec && !spec.tracks && tracksOf(spec.path); return tracks ? { ...spec, tracks } : spec; };
  const driveway = lay(b.driveway), driveways = b.driveways?.map(lay);
  return driveway === b.driveway && !driveways?.some((spec, i) => spec !== b.driveways[i]) ? b : { ...b, ...(driveway ? { driveway } : {}), ...(driveways ? { driveways } : {}) };
}
