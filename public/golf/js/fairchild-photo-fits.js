// Fairchild, June 2026, views 0077 and 0078 from (-499.10, 393.68).
// Fractions run left to right as viewed from the road. Keep the original
// footprints, roof measurements and registered door positions.
const sash = (u, w, y, h, shutters, columns = 1, face = 'front') => ({
  kind: 'window', face, u, w, y, h, shutters, style: 'double-hung',
  panes: [columns, 2], projectingCasing: true, casingWidth: .065,
});

function ranch(b) {
  const shutter = '#764d39';
  // Both east slopes end at one gutter in 0077. The smaller hip's front
  // eave estimate would leave a second floating strip above it. Keep the
  // measured ridges and back eaves, and end the inner roof surfaces
  // inside the larger hip's 50 cm overhang. Only the outer roof has trim.
  const [main, wing, ...rear] = b.roofParts;
  const joinedHip = { ...wing, w: wing.w - .42, d: wing.d - .42, eaves: [wing.eaves[0], main.eaves[1]], fascia: false };
  return {
    ...b,
    style: {
      ...b.style, source: 'seen', wall: 'wood', wallColour: '#929c9b', wall2: null,
      trim: '#e1e0cd', roofColour: '#836958', shrubs: 'none', frontWindows: 3,
      windows: 'mixed', details: [], shutters: shutter, door: '#713c31',
    },
    fit: {
      ...b.fit, partsFromRoof: false, parts: [main, joinedHip, ...rear],
      outlineWalls: true, closeHipSoffits: true, openings: 'full',
      features: [
        ...b.fit.features.map(f => {
          if (f.kind === 'garage-door') return { ...f, colour: '#909898', panels: [4, 4], windows: 'fan' };
          if (f.kind === 'door') return { ...f, glazedPanel: { frame: '#6b3a2f', tint: .46, sill: .47 } };
          if (f.kind === 'porch') return {
            ...f, deckColour: '#988269', skirtColour: '#79654e', colour: '#b7a07c',
            railing: [0, 1], railPattern: 'horizontal', stepSide: 'left',
          };
          return f;
        }),
        sash(.405, 1.93, .50, 1.44, shutter, 2),
        sash(.70, 1.04, .54, 1.41, shutter),
        sash(.887, 1.07, .54, 1.41, shutter),
        { kind: 'downspout', face: 'front', u: .008 },
        { kind: 'downspout', face: 'front', u: .992 },
        { kind: 'lantern', face: 'front', u: .016, y: 1.50 },
        { kind: 'lantern', face: 'front', u: .296, y: 1.50 },
      ],
      planting: [
        { kind: 'shrub', u: .366, out: .43, h: .49, w: .60, colour: '#516c3b' },
        { kind: 'shrub', u: .457, out: .39, h: .38, w: .52, colour: '#65743a' },
        { kind: 'shrub', u: .713, out: .46, h: .53, w: .73, colour: '#586635' },
        { kind: 'shrub', u: .871, out: .43, h: .34, w: .65, colour: '#515c33' },
      ],
    },
  };
}

function splitLevel(b) {
  return {
    ...b,
    // The mapped apron stopped short of the garage, leaving a strip of lawn
    // between the garage doors and the pavement. Only extend the last station.
    driveway: {
      ...b.driveway, path: [...b.driveway.path.slice(0, -1), [-514.35, 379.72]],
    },
    style: { ...b.style, frontGable: false, wallColour: '#38485d', roofColour: '#676962' },
    fit: {
      ...b.fit,
      features: [
        ...b.fit.features.map(f => {
          if (f.kind === 'garage-door') return { ...f, windows: 4, panels: [4, 4], windowGrid: [2, 2] };
          if (f.kind === 'window' && f.style === 'picture') return { ...f, panes: [3, 2], projectingCasing: true };
          if (f.kind === 'window') return { ...f, projectingCasing: true, h: 1.28, y: 2.53 };
          if (f.kind === 'door') return { ...f, floorOffset: .66, glazedPanel: { tint: .31, sill: .21 } };
          return f;
        }),
        { kind: 'gable-vent', face: 'front', u: .266, y: 4.85, w: .63, h: .63 },
        { kind: 'lantern', face: 'front', u: .239, y: 1.63 },
        { kind: 'porch', face: 'front', u0: .495, u1: .93, depth: 1.36, columns: 0, roof: 'none',
          floorOffset: .66, colour: '#ae9470', deckColour: '#866345', skirtColour: '#684b39',
          railing: [.01, .75], railPattern: 'open', stepRails: true, treadWidth: 1.33 },
        sash(.32, .89, 2.58, 1.16, null, 1, 'left'),
        sash(.72, .89, 2.58, 1.16, null, 1, 'left'),
        sash(.32, 1.03, .41, .53, null, 1, 'left'),
        sash(.72, 1.03, .41, .53, null, 1, 'left'),
      ],
    },
  };
}

export function fairchildPhotoFit(b) {
  if (b.id === 492 && b.fit?.floor === 226.67 && b.fit.openings === 'partial'
      && b.roofParts?.[0]?.eaves?.length === 2 && b.roofParts[1]?.eaves?.length === 2) return ranch(b);
  if (b.id === 478 && b.fit?.parts?.length === 2 && b.style?.frontGable && b.driveway?.path) return splitLevel(b);
  return b;
}
