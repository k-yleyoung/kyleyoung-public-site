// Northwest Chillicothe, June 2026. Views are the numbered local landscape
// references. Camera coordinates are in metres in the map's UTM frame.
// Stations on each facade increase left to right, viewed from the street.
const boyd = { street: 'Boyd', camera: [-585.67, 343.64] };
const fairchild = { street: 'Fairchild', camera: [-499.10, 393.68] };
const deringer = { street: 'Deringer', camera: [-670.24, 334.87] };
const borden = { street: 'Borden', camera: [-411.40, 384.11] };
const white = '#edece2';
const charcoal = '#353432';
const black = '#232729';
const windowAt = (u, w, y, h, shutters, columns = 1, face = 'front') => ({
  kind: 'window', face, u, w, y, h, shutters, panes: [columns, 2], style: 'double-hung',
});
const picture = (u, w, shutters) => ({
  kind: 'window', u, w, y: .68, h: 1.39, style: 'picture-group', shutters,
});
const entry = (u, colour, sill = .24) => ({
  kind: 'door', u, w: .94, h: 2.03, colour, glazedPanel: { sill, tint: .32 },
});
const garage = (u, w, windows = false, colour = white) => ({
  kind: 'garage-door', u, w, h: 2.13, windows, colour, panels: [w > 4 ? 8 : 4, 4],
});
const lantern = (u, y = 1.72) => ({ kind: 'lantern', u, y });
const spout = (u) => ({ kind: 'downspout', u });
const porch = (u0, u1, depth, options = {}) => ({
  kind: 'porch', u0, u1, depth, roof: 'none', columns: 0, colour: white, ...options,
});
const bed = (u, w, depth, clumps = 0, bloom, out = depth / 2 + .03) => ({
  kind: 'flower-bed', u, w, depth, clumps, bloom, out,
});
const shrub = (u, w, h, colour, out = .79) => ({ kind: 'shrub', u, w, h, colour, out });
const chairs = (a, b, colour) => [{ at: a, angle: -.19, colour }, { at: b, angle: .20, colour }];

// These six Boyd fronts had only procedural estimates. The block consists
// of low hipped ranches. Even adjoining plans differ in garage width,
// porch location, trim, chair groups, garden edges and sash distribution.
// Re-anchor the inferred entrances 60 cm outside the photographed door,
// so approaching the exterior and leaving the interior still agree.
const BOYD = new Map([
  [465, { views: [73], door: [-603.09, 352.71, -1.54],
    wall: '#e0d8b8', roof: '#837a69', trim: '#e7e3cf', shutters: '#a18a6a',
    features: [
      windowAt(.107, 1.01, .95, 1.07, '#a18a6a'), windowAt(.267, .99, .95, 1.07, '#a18a6a'),
      entry(.405, white, .65), picture(.545, 2.52), { kind: 'door', u: .673, colour: white, w: .84 },
      garage(.835, 5.24, false, '#c4c1ad'), lantern(.622), spout(.987),
      porch(.337, .64, 1.76, { columns: 2, roof: 'shed', roofRise: .33, eaveDrop: .41, postWidth: .16,
        stepAt: .23, chairs: chairs(.49, .73, '#988769') }),
    ],
    planting: [bed(.17, 6.95, 1.68), shrub(.077, 2.48, 1.02, '#47532c'), shrub(.22, 2.04, .93, '#52612d')],
  }],
  [447, { views: [73, 74], door: [-604.40, 326.8, -1.552],
    wall: '#e6e4d8', roof: '#97958c', trim: white, shutters: '#34302a',
    features: [
      windowAt(.11, .98, .82, 1.24, charcoal), windowAt(.255, 1.04, .82, 1.24, charcoal),
      entry(.47, '#656359'), picture(.572, 1.84), garage(.82, 5.04, 8), lantern(.674), spout(.978),
      porch(.354, .643, 1.24, { stepAt: .4 }),
      porch(.66, .987, .53, { roof: 'gable', roofOnly: true, roofRise: 1.08 }),
      { kind: 'cladding', u0: .66, u1: 1, vertical: true, colour: '#e3e1d7' },
    ],
    planting: [shrub(.13, 2.21, 1.47, '#4c6030'), shrub(.225, 1.73, 1.25, '#39562a'),
      shrub(.313, 1.76, 1.06, '#294126'), shrub(.094, 2.66, .75, '#677538', 2.7)],
  }],
  [448, { views: [74, 75], door: [-569.45, 325.82, 1.566],
    wall: '#dbd3be', roof: '#89847d', trim: white, shutters: '#974735',
    features: [
      garage(.151, 4.98, 8), picture(.373, 2.11, '#974735'), entry(.489, '#c3c0a7', .58),
      windowAt(.673, .99, .97, 1.18, '#974735'), windowAt(.886, 1.05, .97, 1.18, '#974735'),
      windowAt(.29, .82, .94, 1.13, '#974735', 1, 'right'), windowAt(.81, .82, .94, 1.13, '#974735', 1, 'right'),
      porch(.45, .57, 1.23), spout(.015), lantern(.538),
    ],
    planting: [bed(.36, 3.37, 1.33, 5, '#e63648'), bed(.64, 2.53, 1.04, 4, '#df864a')],
  }],
  [462, { views: [75, 76], door: [-569.73, 350.09, 1.59],
    wall: '#eae9e0', roof: '#797773', trim: white, shutters: black,
    features: [
      garage(.113, 2.97), picture(.357, 2.69, black), entry(.536, '#554c3c'),
      windowAt(.70, 1.03, .94, 1.10, black), windowAt(.884, 1.04, .94, 1.10, black),
      porch(.47, .597, 1.2), lantern(.218), spout(.979),
    ],
    planting: [bed(.351, 4.27, 1.04), bed(.787, 7.18, .66)],
  }],
  [476, { views: [73, 76], door: [-605.52, 377.93, -1.556],
    wall: '#d4cdad', roof: '#8e8074', trim: white, shutters: null, blankFaces: ['right'],
    features: [
      picture(.121, 1.97), entry(.286, '#8c7956'), windowAt(.447, 1.02, .98, 1.08),
      garage(.797, 5.13), lantern(.628), spout(.981), porch(.22, .353, 1.15),
    ],
  }],
  [477, { views: [75, 76], door: [-569.13, 373.3, 1.578],
    wall: '#e5d9ad', roof: '#7e766a', trim: '#e4dfca', shutters: '#6c4836',
    features: [
      garage(.163, 5.11, 4), picture(.358, 2.03), entry(.464, '#85533b', .8),
      windowAt(.665, 1.12, .86, 1.21, '#6c4836'), windowAt(.873, 1.08, .86, 1.21, '#6c4836'),
      windowAt(.62, .82, 1.06, 1.01, null, 1, 'left'),
      lantern(.163, 2.25), spout(.009), porch(.305, .61, 1.58,
        { chairs: chairs(.68, .82, '#756858'), stepAt: .48 }),
    ],
    planting: [bed(.759, 5.54, .81, 3), shrub(.932, 1.32, .61, '#587032')],
  }],
]);

function boydRanch(b, spec) {
  const bay = spec.features.find(f => f.kind === 'garage-door');
  const garage = { type: 'attached', doors: 1, wide: bay.w > 4, faces: 'street',
    side: bay.u > .5 ? 'right' : 'left', colour: bay.colour };
  // Follow the mapped curb cut. The head of 448's apron must meet both
  // jambs of the newly measured wide door rather than end at its left side.
  const path = b.id === 448 ? [...b.driveway.path.slice(0, -2), [-573.05, 318.48], [-568.84, 319.17]]
    : b.driveway.path;
  return {
    ...b,
    driveway: { ...b.driveway, path, material: 'concrete' },
    style: {
      ...b.style, wall: 'siding', wall2: null, wallColour: spec.wall, roofColour: spec.roof,
      shutters: spec.shutters, trim: spec.trim, chimney: 'none', porch: 'none', form: 'ranch',
      bay: 'none', frontGable: false, shrubs: 'none', details: [], garage,
    },
    fit: {
      features: spec.features, planting: spec.planting ?? [], blankFaces: spec.blankFaces,
      partsFromRoof: true, outlineWalls: true, closeHipSoffits: true,
    },
  };
}

// Existing survey models keep their roof parts, floors, porch stations and
// driveway data. Only change visible details. A side view adds no information
// about the rear of a house or the contents of a garage.
const SURVEYS = new Map([
  [485, { ...fairchild, views: [79],
    // The brick-red entry is just to the right of the two red chairs.
    // The earlier partial front had guessed an entry left of the window.
    door: [-483.80, 391.95, 1.595],
    style: { wallColour: '#e6e3d9', roofColour: '#636466', trim: white, shutters: null },
    replace: [
      { ...garage(.111, 2.85), openDepth: 2.6, shelving: true, wallAt: [-482.96, 383.76] },
      picture(.397, 2.73), { kind: 'door', u: .554, colour: '#a04934', w: .97 },
      windowAt(.664, 1.64, .89, 1.24, null, 2), windowAt(.89, .88, .89, 1.24),
      porch(.205, .616, 1.95, { chairs: chairs(.40, .535, '#bd4a36'), stepAt: .84, concreteColour: '#bda787' }),
      spout(.988), lantern(.60),
    ],
    planting: [bed(.797, 6.57, .84), bed(.932, 2.01, .85, 3, '#d36a71', 1.15)],
  }],
  [473, { ...fairchild, views: [78, 79],
    style: { wallColour: '#e7e5df', trim: white },
    amend: f => f.kind === 'door' && f.u > .5 ? { glazedPanel: { sill: .52 } } : {},
    add: [spout(.991), lantern(.49), windowAt(.33, .82, 1.01, 1.09, '#627487', 1, 'right'),
      windowAt(.728, .82, 1.01, 1.09, '#627487', 1, 'right')],
    planting: [bed(.326, 5.28, 1.12, 5), bed(.795, 6.94, 1.26, 5),
      shrub(.69, .63, .47, '#566746'), shrub(.943, .62, .39, '#647c4a')],
  }],
  [496, { ...fairchild, views: [79, 80],
    style: { wallColour: '#e4d6b9', roofColour: '#9f7060', roofMaterial: 'metal' },
    amend: f => f.kind === 'garage-door' ? { panel: 'flush', colour: '#694739' }
      : f.kind === 'door' ? { glazedPanel: { sill: .43 } } : {},
    add: [spout(.984), lantern(.034), windowAt(.437, .86, 1.03, 1.08, '#4c4135', 1, 'left'),
      { kind: 'door', face: 'left', u: .72, w: .89, colour: '#664f3f', glazedPanel: { sill: .8 } }],
    planting: [bed(.764, 8.74, .67)],
  }],

  // Deringer. Red brick over a driveway descending into the left basement,
  // strap hinges on the cream house, white porch rails opposite.
  [446, { ...deringer, views: [82, 83],
    style: { wallColour: '#e6e6dc', roofColour: '#9a8b75', trim: white },
    amend: f => f.kind === 'window' ? { panes: [2, 2] }
      : f.kind === 'garage-door' ? { panel: 'flush', colour: white } : {},
    add: [spout(.015), spout(.987), porch(.413, .591, 1.28, { stepRailColour: '#63564d', railing: [0, .23] }),
      { kind: 'cladding', y0: -1, y1: -.22, colour: '#955c43', material: 'variegated-brick' },
      windowAt(.27, 1.16, .98, .96, null, 2, 'left'), windowAt(.27, 1.23, -1.08, .67, null, 2, 'left')],
  }],
  [466, { ...deringer, views: [83, 84],
    style: { wallColour: '#e3ddc8', roofColour: '#9d978a', trim: white, shutters: charcoal },
    amend: f => f.kind === 'garage-door' ? { straps: true, panel: 'flush', colour: white }
      : f.kind === 'window' ? { shutters: charcoal, panes: [2, f.u < .5 ? 2 : 1], w: f.u < .5 ? 1.68 : 1.51 }
      : f.kind === 'door' ? { glazedPanel: { sill: .16, tint: .24 }, colour: '#aea797' } : {},
    add: [lantern(.018), lantern(.194), lantern(.472, 1.78), spout(.992), porch(.476, .60, 1.14),
      windowAt(.236, .81, .99, 1.08, null, 1, 'left'), windowAt(.66, .83, .99, 1.08, null, 1, 'left')],
    planting: [bed(.33, 5, 1.7), bed(.795, 7.37, .95), shrub(.625, .51, .44, '#859348')],
  }],
  [445, { ...deringer, views: [81, 82],
    style: { wallColour: '#806050', roofColour: '#665f57' },
    amend: f => f.kind === 'door' ? { colour: white, glazedPanel: { sill: .63 }, coveredByPorch: true }
      : f.kind === 'porch' ? { ramp: { side: 'front', length: 1.46, width: 1.17, deckColour: '#856448' },
        colour: '#774831', postColour: white } : {},
    add: [lantern(.443), lantern(.563), spout(.029), spout(.968),
      { kind: 'cladding', face: 'left', material: 'siding', colour: '#dad9cd' }],
    planting: [bed(.223, 5.07, .82, 2, '#866ca1', 1.95), bed(.78, 5.01, .87, 3, '#925d9c', 2.05),
      shrub(.375, 1.25, .74, '#4e5a34', 2.10), shrub(.913, .78, .52, '#3c532a', 2.08)],
  }],
  [460, { ...deringer, views: [81, 84],
    geometry: () => ({ outlineWalls: true, partsFromRoof: true }),
    style: { wallColour: '#e2d5a5', roofColour: '#695e55' },
    amend: f => f.kind === 'garage-door' ? { windows: 4, panels: [4, 4], windowGrid: [2, 2] }
      : f.kind === 'porch' ? { gableSiding: true, vent: .63, postWidth: .134, postTrim: false, columns: 2, stepSide: 'left' }
      : f.kind === 'door' ? { glazedPanel: { sill: .29 } }
      : f.kind === 'window' ? { shutters: '#ddd4bd' } : {},
    add: [spout(.987), lantern(.641), lantern(.209)],
    planting: [bed(.844, 4.74, 1.14, 0, null, 2.38), shrub(.771, 1.47, 1.26, '#52612e', 2.48),
      shrub(.852, 1.91, 1.23, '#4c6435', 2.35), shrub(.954, .86, .84, '#44602b', 1.4)],
  }],

  // Borden. Board-and-batten wall with dark window frames opposite a
  // small gabled stoop with stairs to the right and an open garage.
  [486, { ...borden, views: [71, 72],
    amend: f => f.kind === 'window' ? { frame: '#35332d', panes: [f.u < .5 ? 3 : f.u < .8 ? 2 : 1, 2] }
      : f.kind === 'door' ? { glazedPanel: { sill: .66, tint: .39 } }
      : f.kind === 'garage-door' ? { panel: 'flush' } : {},
    add: [lantern(.494), lantern(.132, 2.27), spout(.986)],
    planting: [bed(.358, 4.67, .83), bed(.797, 6.42, .77), shrub(.955, 1.66, 1.07, '#576534')],
  }],
  [472, { ...borden, views: [69, 72],
    amend: f => f.kind === 'garage-door' ? { panel: 'flush', w: 3.06 }
      : f.kind === 'window' && f.gable ? { panes: [2, 2] }
      : f.kind === 'window' ? { style: 'picture-group' } : {},
    add: [windowAt(.698, 1.49, .95, 1.08, null, 2), windowAt(.90, 1.66, .95, 1.08, null, 2),
      windowAt(.78, .68, .21, 1.01, null, 1, 'left'), windowAt(.78, 1.25, 2.49, .91, null, 2, 'left'),
      lantern(.052, 1.56), lantern(.268, 1.56), lantern(.517), spout(.99),
      { kind: 'chimney', at: 'ridge', u: .853, material: 'brick', colour: '#774832' }],
    planting: [shrub(.38, 1.94, 1.05, '#4b532e'), shrub(.462, 1.66, 1.12, '#45582f'),
      shrub(.67, 2.35, 1.03, '#374f28'), shrub(.773, 2.35, 1.02, '#425730'),
      shrub(.886, 2.19, 1.09, '#47572d'), { kind: 'flagpole', u: .62, out: 8.35, h: 6.16 }],
  }],
  [484, { ...borden, views: [70, 71],
    // The upper box ended 17 cm short of the face. Join it at the
    // opening so a second ground-floor wall does not fill the garage.
    geometry: b => ({ outlineWalls: true, partsFromRoof: false,
      parts: [b.roofParts[0], { ...b.roofParts[1], w: 5.72, wallBase: 229.175 }] }),
    amend: f => f.kind === 'garage-door' ? { openDepth: 2.3, shelving: true, wallAt: [-392.442, 397.22] }
      : f.kind === 'window' ? { panes: f.w > 2 ? [3, 3] : [2, 2] }
      : f.kind === 'porch' ? { stepRailColour: white, stepMaterial: 'brick', concreteColour: '#9d6c59' }
      : f.kind === 'door' ? { glazedPanel: { sill: .87, frame: '#d7c3a4' } } : {},
    add: [spout(.012), lantern(.881, 1.87), windowAt(.638, .97, -.48, .32, null, 2)],
    planting: [shrub(.451, .77, .53, '#7b9146', 2.41), bed(.32, 3.34, .67, 2)],
  }],
  [471, { ...borden, views: [69, 70],
    amend: f => f.kind === 'window' ? { shutters: null, ...(f.w > 2 ? { style: 'picture-group' } : { panes: [2, 2] }) }
      : f.kind === 'porch' ? { u0: .381, u1: .622, railing: [0, .59], deckColour: '#8d795c',
        skirtColour: '#826b53', stepRailColour: '#9e8a67', colour: '#ab9a7d' }
      : f.kind === 'door' ? { glazedPanel: { sill: .51 } } : {},
    add: [lantern(.889, 2.25), lantern(.606), spout(.985), windowAt(.205, .97, .93, .78, null, 2, 'right')],
    planting: [bed(.72, 3.06, .99, 4, '#9080af')],
  }],
  [498, { ...borden, views: [71, 72],
    // Close the exposed gable cheek from just below the lower eave.
    geometry: b => ({ partsFromRoof: false,
      parts: [b.roofParts[0], { ...b.roofParts[1], wallBase: 228.43 }] }),
    amend: f => f.kind === 'window' && !f.gable ? { panes: [2, 2] }
      : f.kind === 'door' ? { glazedPanel: { sill: .47, tint: .52 } } : {},
    add: [spout(.99), lantern(.553), windowAt(.345, .94, .86, 1.14, null, 1, 'right')],
    planting: [.292, .37, .585, .65, .716, .782, .852, .92].map((u, i) =>
      shrub(u, 1.41, .81 + i * .009, '#465b33', u < .4 ? 1.65 : .76)),
  }],
]);

export function northwestPhotoFit(b) {
  const ranch = BOYD.get(b.id);
  const survey = ranch ?? SURVEYS.get(b.id);
  if (!survey || b.fit?.streetReference || !b.roofParts?.length) return b;
  const location = ranch ? boyd : survey;
  // Only the matching 2026 footprint. Do not transfer a fit to a reused ID.
  const [x, z] = location.camera;
  if (!b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39)) return b;
  if (survey.geometry && b.id !== 460 && b.roofParts.length !== 2) return b;
  if (ranch ? b.fit || !b.driveway || b.entryWalk : !b.fit?.features) return b;
  const source = ranch ? boydRanch(b, ranch) : b;
  const front = survey.replace ?? source.fit.features.map(f => ({ ...f, ...survey.amend?.(f) }));
  const features = [...front, ...(survey.add ?? [])].map(f => {
    if (f.kind === 'window') return { ...f, projectingCasing: true, casingWidth: .065 };
    if (f.kind === 'garage-door') return { panels: [4, 4], ...f };
    return f;
  });
  return {
    ...source, door: survey.door ?? b.door,
    style: { ...source.style, ...survey.style, source: 'seen' },
    fit: {
      ...source.fit, ...survey.geometry?.(b), features, openings: 'full', planting: survey.planting ?? source.fit.planting,
      streetReference: { street: location.street, camera: location.camera, views: survey.views },
    },
  };
}

// Match exact LiDAR returns only. The old scans split some broad canopies
// into multiple trunks. The June views also show clear garage approaches.
export function northwestYards(course) {
  return {
    ...course,
    mownLawns: [...(course.mownLawns ?? []),
      { bounds: [-603, 317, -590, 381], spacing: 1.52 }, { bounds: [-581, 316, -570, 350], spacing: 1.2 },
      { bounds: [-493, 359, -484, 424], spacing: 1.33 }, { bounds: [-683, 313, -675, 358], spacing: 1.52 },
      { bounds: [-665, 314, -657, 358], spacing: 1.38 }, { bounds: [-427, 358, -416, 424], spacing: 1.55 }],
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []),
      // 0073–0076, paired broad crowns beside the white and tan ranches.
      [-597.5, 348.5, 17.339, 6], [-599.5, 325.5, 13.182, 5], [-576.5, 322.5, 18.959, 7.5],
      [-575.5, 359.5, 22.957, 8], [-576.5, 376.5, 15.511, 5],
      // 0083, the concrete ramp to the basement garage is unobstructed.
      [-660.5, 327.5, 11.509, 4], [-654.5, 320.5, 15.991, 3],
      // 0071, no foreground trunks on the south approach to Borden.
      [-421.5, 418.5, 21.077, 7], [-417.5, 414.5, 20.177, 6]],
    treeCrownProfiles: [...(course.treeCrownProfiles ?? []),
      [-592.5, 351.5, 15.574, 3.5, 6.22, 5.71, 18, 3.34, '#455d30'],
      [-575.5, 350.5, 21.915, 6, 8.12, 7.46, 61, 4.6, '#445934'],
      [-490.5, 389.5, 10.344, 5, 5.88, 5.19, 15, 2.48, '#543e3a'],
      [-679.3, 349.4, 3.44, 2.32, 2.57, 2.03, 81, .62, '#654042']],
    photoTrees: [...(course.photoTrees ?? []), [-679.3, 349.4, 3.44, 2.32, 0]],
  };
}
