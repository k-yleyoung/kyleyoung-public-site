// Close-up detail for the 11th Street / Trenton Street homes, from street views
// 2339, 2346, 2349 and 2353. Existing surveyed footprints, roof parts, entries
// and openings are retained; this only appends photo-matched trim, cladding and
// planting, and (via trentonYards) the pole line and canopy seen in 2349/2353.

// 850: north gable is cream siding behind the small railed deck (2339), with a
// service door and a single sash; red brick front with the sided garage bay.
function house850(fit) {
  return {
    ...fit,
    features: [
      // From the west sidewalk the north gable is on the viewer's left.
      ...fit.features.map(f => f.kind === 'porch' ? { ...f, face:'left', u0:1-f.u1, u1:1-f.u0 }
        : f.kind === 'cladding' && f.face === 'left' ? { ...f, u1:1, fullHeight:true, colour:'#ece5d2' } : f),
      { kind: 'door', face: 'left', u: 0.83, w: 0.86, h: 2.03, colour: '#e9e5da', glazedPanel: { width: 0.5, height: 0.56, bottom: 1.2 } },
      { kind: 'window', face: 'left', u: 0.64, w: 1.02, h: 1.22, y: 0.92, style: 'double-hung', panes: [1, 1], frame: '#e3ded1' },
      { kind: 'gable-vent', face: 'left', u: 0.5, y: 3.95, w: 0.62, h: 0.62, colour: '#e3ded1' },
      { kind: 'lantern', face: 'front', u: 0.345, y: 1.78 },
      { kind: 'downspout', face: 'front', u: 0.006 },
      { kind: 'downspout', face: 'front', u: 0.994 },
    ],
    planting: [
      ...(fit.planting ?? []),
      { kind: 'shrub', face: 'front', u: 0.05, w: 1.0, h: 0.7, colour: '#4b6531', out: 0.85 },
      { kind: 'shrub', face: 'front', u: 0.93, w: 1.1, h: 0.75, colour: '#4b6531', out: 0.85 },
    ],
    streetReference: { camera: [498.48, 1030.85], views: [2339], street: 'Trenton Street' },
  };
}

// 874: west gable end and first bay are pale siding, the rest pale brick/stone
// under the central entry gable (2346). Maple and blue spruce east of the drive.
function house874(fit) {
  const features = fit.features.map(f => f.kind === 'cladding' && f.face === 'front' && f.u0 === 0
    ? { ...f, u0: 0.165 } : f);
  return {
    ...fit,
    features: [
      ...features,
      { kind: 'cladding', face: 'front', u0: 0, u1: 0.165, material: 'siding', colour: '#e4dcc6', fullHeight: true },
      { kind: 'cladding', face: 'left', u0: 0, u1: 1, material: 'siding', colour: '#e4dcc6', fullHeight: true },
      { kind: 'window', face: 'front', u: 0.075, w: 1.42, h: 1.2, y: 0.9, style: 'double-hung', panes: [2, 2], frame: '#d0c4ad' },
      { kind: 'window', face: 'front', u: 0.33, w: 1.08, h: 1.2, y: 0.9, style: 'double-hung', panes: [2, 2], frame: '#c8bda7' },
      { kind: 'lantern', face: 'front', u: 0.455, y: 1.76 },
      { kind: 'downspout', face: 'front', u: 0.004 },
      { kind: 'downspout', face: 'front', u: 0.166 },
    ],
    planting: [
      ...(fit.planting ?? []),
      { kind: 'shrub', face: 'front', u: 0.3, w: 1.15, h: 0.85, colour: '#45602f', out: 0.9 },
      { kind: 'shrub', face: 'front', u: 0.49, w: 0.9, h: 0.7, colour: '#4c6633', out: 0.9 },
      { kind: 'cone', face: 'front', u: .979, w: 2.5, h: 4.3, colour: '#5f7b77', out: 4.1, detail: true },
    ],
    streetReference: { camera: [498.03, 1111.16], views: [2346], street: '10th Street' },
  };
}

// 877: hipped bungalow behind the full brick-red porch (2349/2353).
function house877(fit) {
  return {
    ...fit,
    features: [
      ...fit.features,
      { kind: 'lantern', face: 'front', u: 0.553, y: 1.76 },
      { kind: 'downspout', face: 'front', u: 0.008 },
      { kind: 'downspout', face: 'front', u: 0.992 },
    ],
    planting: [
      ...(fit.planting ?? []),
      { kind: 'shrub', face: 'front', u: 0.12, w: 1.0, h: 0.75, colour: '#4a6431', out: 2.6 },
      { kind: 'shrub', face: 'front', u: 0.88, w: 1.0, h: 0.75, colour: '#4a6431', out: 2.6 },
    ],
    streetReference: { camera: [523.59, 1118.68], views: [2349, 2353], street: '10th Street' },
  };
}

const DETAILS = new Map([[850, [house850,513.4,1042.6]], [874, [house874,530.3,1091.8]], [877, [house877,555.15,1090.6]]]);

export function trentonDetails(b) {
  const detail = b?.kind === 'house' && DETAILS.get(b.id);
  if (!detail || b.trentonDetail || !Array.isArray(b.fit?.features)) return b;
  const [apply, x, z] = detail;
  if (!b.poly?.length || Math.hypot(b.poly[0][0]-x, b.poly[0][1]-z) > .2 || b.fit.streetReference) return b;
  return { ...b, trentonDetail: true, fit: apply(b.fit) };
}

// Pole line on the north verge of 10th Street (2349 east to 2353/2354) and
// the canopy between 874 and 877: east-side maple (2346) and tall cedar (2349).
// The second and third poles are measured where 2353 and 2354 stand them; both views are clear at 579 and 615.5.
export const TRENTON_POLES = [[542.4, 1112.3, 'transformers'], [567.95, 1113.2], [600.99, 1112.81]];
export const TRENTON_TREES = [[534.6, 1097.5, 11, 4.2, 0], [548, 1080, 14, 3.2, 0]];

// The wire continues through the Easton junction. Attach the complete run
// once to its western segment so the middle pole stays connected.
export function trentonYards(course) {
  if (!course?.buildings?.some(b => b.trentonDetail) || course.trentonYards) return course;
  const target = course.roads?.find(r => r.id === 18568184 && !r.utilityPoles &&
    Math.hypot(r.pts[0][0]-499,r.pts[0][1]-1117.6) < .2);
  return {
    ...course,
    trentonYards: true,
    roads: target ? course.roads.map(r => r === target ? { ...r, utilityPoles: TRENTON_POLES } : r) : course.roads,
    photoTrees: [...(course.photoTrees ?? []), ...TRENTON_TREES],
    // Photo 2346 has an unobstructed west lawn up to the first porch.
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), [502.5,1108.5,11.23355,5]],
  };
}
