import { treeHome } from './tree-steps.js';
import { CORE_CROWN_FITS } from './core-crown-survey.js';
import { CIVIC_MAP } from './civic-data.js';
import { SOUTHWEST_CROWN_FITS } from './southwest-crown-survey.js';
import { FOREST_DRIVE_CROWNS } from './forest-drive-photo-fits.js';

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
  // The Locust workshop spans this run of green-roof returns in both orthophotos.
  [169.5, 1471.5, 5.74, 4.47],
  [169.5, 1477.5, 5.83, 4.5],
  [169.5, 1487.5, 5.88, 4.54],
  [173.5, 1491.5, 5.88, 4.38],
  // Registered leaf-off imagery places the short Walnut return on road
  // pavement under neighboring branches and the Cherry return on concrete.
  [-49.5, 1417.5, 4.31816, 1.5],
  [59.5, 1803.5, 10.292114, 2],
];

// The landmark tree beside the driveway is a conifer in Lambert views 0085–0086.
const LAMBERT_EVERGREEN = [-489.5, 189.5, 5.78, 2];

// The field tree's continuous crown is visible in the registered 2024 NAIP
// orthophoto. Its trunk and LiDAR top are the existing Woodrow record.
const WOODROW_CROWN = [-742.5, 1908.5, 17.58, 8.5, 13.2, 11.4, 72, 4.8];
/** Least reach of a tree of 9 m and up, as a share of its height, in the survey's points (veg-crown-survey.js). */
export const LEAST_REACH = .23;
/**
 * Where a crown's leaves start, in metres, read off a height scale on 36 open-grown trees in the street photos: 1.5 m on
 * trees of 5 to 9 m, 2.2 m at 13 m, 3.3 m at 20 m. The laser survey says up to three metres more: it was flown on
 * 20 November 2020 and saw bare branches, not the leaves that hang from them in summer.
 */
export const crownStart = height => .7 + .125 * height;
// One fitted crown in sixteen is thinner than that: the points of its outer branches were counted with a neighbour's.
// It gets the least reach, in its own proportions, and starts as low as other crowns do.
function surveyCrowns(rows, fixed = []) {
  const thin = [];
  const filled = rows.map(row => {
    const [x, z, height, radius, major, minor, degrees, base] = row, short = LEAST_REACH * height / Math.sqrt(major * minor);
    if (height < 9 || short <= 1) return row;
    thin.push(row);
    return [x, z, height, radius, major * short, minor * short, degrees, Math.min(base, crownStart(height))];
  });
  // Keep the measurements of thin crowns for trunk moves. Photo fits take precedence in both lookups.
  const full = crownsAt(filled.concat(fixed)), original = crownsAt(thin.concat(fixed));
  return { full, measured: (x, z) => original(x, z) ?? full(x, z) };
}
/** Crowns by trunk: columns by x, then by z, so that asking for every tree of the town makes no key strings. */
function crownsAt(rows) {
  const columns = new Map();
  for (const [x, z, height, radius, major, minor, degrees, base, colour] of rows) {
    const key = Math.fround(x);
    let column = columns.get(key);
    if (!column) columns.set(key, column = new Map());
    column.set(Math.fround(z), {
      height, radius, major, minor, angle: degrees * Math.PI / 180, base,
      ...(colour ? { colour } : {}),
    });
  }
  return (x, z) => columns.get(x)?.get(z);
}
const southwestCrowns = surveyCrowns(SOUTHWEST_CROWN_FITS, [WOODROW_CROWN, ...FOREST_DRIVE_CROWNS]);

// Ground views 2909–2927 and 2966–2983 show utility hardware in the
// open verge at these specific high returns. Match the original dimensions
// too, so new trees on the same grid squares survive a later survey.
const utilityReturns = indexReturns([
  [1214.5, 1769.5, 10.052], [1214.5, 1783.5, 9.418], [1214.5, 1800.5, 9.872],
  [1214.5, 1806.5, 10.164], [1215.5, 1813.5, 9.849], [1215.5, 1818.5, 9.62],
  [1215.5, 1839.5, 9.751], [1215.5, 1847.5, 10.439], [1215.5, 1873.5, 9.851],
  [1216.5, 1943.5, 10.151], [1265.5, 2133.5, 10.091], [1319.5, 2133.5, 13.034],
  [1334.5, 2132.5, 10.429], [1319.5, 2158.5, 10.105], [1319.5, 2167.5, 10.345],
  [1319.5, 2185.5, 16.527], [1321.5, 2279.5, 12.526],
].map(([x, z, h]) => [x, z, h, 2]));

// Keep the partial course and isolated tiles on their own tree surveys.
// Build the expanded index once for both the renderer and the shadow pass.
let coreCrowns;
function hasSurvey(course) {
  const origin = course?.origin;
  return course?.version === 2 && origin?.e === CIVIC_MAP.utmOrigin[0]
    && origin?.n === CIVIC_MAP.utmOrigin[1] && origin.zone === 15;
}

/** Resolve the original tree record so an atlas update cannot attach a fit to another trunk. */
export function residentialCrownLookup(course, { measured = false } = {}) {
  if (!hasSurvey(course)) return null;
  const assembled = course.outerEastAtlas && course.outerWestAtlas && course.outerSouthAtlas;
  if (assembled) coreCrowns ??= surveyCrowns(CORE_CROWN_FITS);
  const mode = measured ? 'measured' : 'full';
  const southwest = southwestCrowns[mode], core = assembled && coreCrowns[mode];
  const surveyed = crownsAt(course.treeCrownProfiles ?? []);
  const home = treeHome(course);
  return (atX, atZ, height, radius, kind) => {
    if (kind > 0.5) return null;
    const [x, z] = home(atX, atZ);
    const crown = surveyed(x, z) ?? southwest(x, z) ?? (core && core(x, z));
    return crown && Math.abs(crown.height - height) < 0.05 && Math.abs(crown.radius - radius) < 0.05 ? crown : null;
  };
}

/**
 * Growth since the laser flight of 20 November 2020. 2,167 street photos (2023 to 2026, nearly all of June 2026) show surveyed
 * broadleaf trees standing alone against the sky. They are 1.6 m taller there than in the survey, in every height class, and
 * .88 m wider to each side; the trees placed from such photos fit as they are (+.25 m, +.12 m). Conifers were not measured.
 */
export const GROWTH = { height: 1.4, reach: .85, conifer: .3 };

/** Size and measured crown of a tree as it stands today. Survey trees grow; one sized from a photo does not. The list keeps the survey's numbers. */
export function grownTree(id, h, r, kind, fit = null) {
  if (id >= 0x40000000 && id < 0x7c000000 || fit?.colour) return { h, r, fit };
  const tall = h + GROWTH.height * Math.min(1, h / 7), wide = r + (kind > .5 ? GROWTH.conifer : GROWTH.reach) * Math.min(1, r / 3);
  return { h: tall, r: wide, fit: fit && { ...fit, height: tall, radius: wide, major: fit.major * wide / r, minor: fit.minor * wide / r } };
}

function sameReturn(x, z, height, radius, [a, b, h, r]) {
  return x === a && z === b && Math.abs(height - h) < 0.05 && Math.abs(radius - r) < 0.05;
}

// Most trunks share no easting with a correction. Bucket on the exact survey
// coordinate so the common miss needs neither a string key nor a full scan.
function indexReturns(rows) {
  const byX = new Map();
  for (const row of rows) {
    const list = byX.get(row[0]);
    if (list) list.push(row);
    else byX.set(row[0], [row]);
  }
  return byX;
}

function matchesReturn(index, x, z, height, radius, kind) {
  const candidates = index.get(x);
  if (!candidates) return false;
  for (const row of candidates) {
    if (kind === (row[4] ?? 0) && sameReturn(x, z, height, radius, row)) return true;
  }
  return false;
}

/** Keep the foliage variation of retained trees when correcting the surveyed returns. */
export function applyResidentialPhotoTrees(course, vegetation) {
  const { trees, treeSourceIds } = vegetation;
  if (!hasSurvey(course) || !trees?.length) return vegetation;

  const obsolete = indexReturns([...OBSOLETE_TREE_RETURNS, ...(course.photoTreeExclusions ?? [])]);
  const assembled = course.outerEastAtlas && course.outerWestAtlas && course.outerSouthAtlas;
  const removed = [];
  let evergreen = -1;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1], height = trees[i + 2], radius = trees[i + 3];
    const kind = trees[i + 4];
    if ((assembled && kind === 0 && radius === 2 && matchesReturn(utilityReturns, x, z, height, radius, kind))
      || matchesReturn(obsolete, x, z, height, radius, kind)) {
      removed.push(i / 5);
      continue;
    }
    if (kind === 0 && sameReturn(x, z, height, radius, LAMBERT_EVERGREEN)) evergreen = i / 5 - removed.length;
  }
  // A placed tree the photos later ruled out stays in its module's list at height 0: nothing is planted, and
  // the trees after it keep the ids that pick their species.
  const added = (course.photoTrees ?? []).map((tree, slot) => ({ tree, slot })).filter(({ tree }) => tree[2] > 0);
  if (!removed.length && evergreen < 0 && !added.length) return vegetation;

  // Removals are sparse. Copy the runs between them with one view per run,
  // keeping input buffers intact and maintaining original source indices.
  const kept = trees.length / 5 - removed.length;
  const correctedTrees = new Float32Array((kept + added.length) * 5);
  const correctedIds = new Uint32Array(kept + added.length);
  let start = 0;
  for (let n = 0; n <= removed.length; n++) {
    const end = removed[n] ?? trees.length / 5;
    if (end > start) {
      correctedTrees.set(trees.subarray(start * 5, end * 5), (start - n) * 5);
      for (let i = start; i < end; i++) correctedIds[i - n] = treeSourceIds?.[i] ?? i;
    }
    start = end + 1;
  }
  if (evergreen >= 0) correctedTrees[evergreen * 5 + 4] = 1;
  added.forEach(({ tree, slot }, index) => {
    const target = kept + index;
    correctedTrees.set(tree, target * 5);
    correctedIds[target] = 0x50000000 + slot;
  });
  return { trees: correctedTrees, treeSourceIds: correctedIds };
}
