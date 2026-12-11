import { CIVIC_MAP } from './civic-data.js';

// Match individual 2020 lidar returns by position, height and radius. The May
// 2026 Woodrow views (0041–0042) show an open lawn in front of the brick building.
const OBSOLETE_TREE_RETURNS = [
  [-731.5, 1968.5, 12, 5],
  [-730.5, 1945.5, 11.55, 5],
  [-727.5, 1943.5, 11.57, 4.5],
  [-707.5, 1939.5, 9.94, 6],
  // June 2026 Borden views (0071–0072) show one west-verge trunk.
  // Retain the return at (-419.5, 390.5) that lines up with that trunk.
  [-420.5, 395.5, 19.85, 9],
  // The east Meadowlane lawn has a stump in June 2026 views 0103–0104.
  [-497.5, 26.5, 14.9, 6],
];

// The landmark tree beside the driveway is a conifer in Lambert views 0085–0086.
const LAMBERT_EVERGREEN = [-489.5, 189.5, 5.78, 2];

function sameReturn(x, z, height, radius, [a, b, h, r]) {
  return x === a && z === b && Math.abs(height - h) < 0.05 && Math.abs(radius - r) < 0.05;
}

/** Keep the foliage variation of retained trees when correcting the surveyed returns. */
export function applyResidentialPhotoTrees(course, vegetation) {
  const { trees, treeSourceIds } = vegetation;
  const { origin } = course;
  if (course.version !== 2 || origin?.e !== CIVIC_MAP.utmOrigin[0]
      || origin?.n !== CIVIC_MAP.utmOrigin[1] || origin.zone !== 15 || !trees?.length) return vegetation;

  const kept = [];
  let evergreen = -1;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1], height = trees[i + 2], radius = trees[i + 3];
    if (trees[i + 4] === 0) {
      if (OBSOLETE_TREE_RETURNS.some(row => sameReturn(x, z, height, radius, row))) continue;
      if (sameReturn(x, z, height, radius, LAMBERT_EVERGREEN)) evergreen = kept.length;
    }
    kept.push(i / 5);
  }
  if (kept.length * 5 === trees.length && evergreen < 0) return vegetation;

  const correctedTrees = new Float32Array(kept.length * 5);
  const correctedIds = new Uint32Array(kept.length);
  kept.forEach((source, target) => {
    correctedTrees.set(trees.subarray(source * 5, source * 5 + 5), target * 5);
    correctedIds[target] = treeSourceIds?.[source] ?? source;
  });
  if (evergreen >= 0) correctedTrees[evergreen * 5 + 4] = 1;
  return { trees: correctedTrees, treeSourceIds: correctedIds };
}
