// Chillicothe Street References. Preserve the measured walls, entrance
// coordinates and pavement. Only replace features visible on these lots.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { brick, siding, sash, garage, porch, drain, lamp, cladding, row, bush, bed } = frontage;
const sand = '#dcd8bf';
const gray = '#bebba6';
const references = new Map([
  // Arcadia at Doniphan. A four-column porch beneath the pale cross gable,
  // dark casements on the east return and brown downpipes against buff brick.
  [228, {
    anchor: [-63.1, -450.4],
    streetReference: { street: 'Arcadia Road', camera: [-41.33, -466.30], views: [3234] },
    style: { ...brick('#a17d60', '#74645b', sand), wall2: { material: 'siding', colour: sand, where: 'gables' } },
    add: [
      sash(.086, .99, null, 1.07, 1.24),
      { ...sash(.435, 1.63, null, .82, 1.34), frame: '#53473e' },
      sash(.77, .84, null, .91, 1.24), sash(.925, .82, null, .91, 1.24),
      ...[.118, .35, .722].map(u => ({ ...sash(u, .86, null, .88, 1.1, 'left'), frame: '#594e42' })),
      garage(.57, 4.92, sand, 'right'),
      porch(.273, .622, 1.9, 'gable', 4, { postTrim: false, colour: sand, postWidth: .18,
        roofRise: 1.87, gableFill: true, gableMaterial: 'siding', gableColour: sand, vent: .49 }),
      drain(.012), drain(.223), drain(.784),
      { kind: 'gable-vent', shape: 'rect', face: 'left', u: .48, y: 3.94, w: .36, h: .52 },
    ],
    amend: f => f.kind === 'door' ? { colour: '#473b32', sidelights: true }
      : f.kind === 'downspout' ? { colour: '#574339' } : null,
    planting: [bed(.286, 2.13, 1, 6, '#ece1dc', 2.42), bush(.268, 1.22, .41, '#4d5b32', 2.32),
      bed(.567, 2.26, 1.24, 8, '#b098b4', 2.55), bush(.57, 1.64, .49, '#473240', 2.56),
      ...row([.93, .987], 2.39, 1.83, '#354829', 1.58)],
  }],
  // The split roof west of Thompson has pale siding on the end gables,
  // brick around the transoms and a broad masonry stack between the two.
  [242, {
    anchor: [-48.1, -400.8],
    streetReference: { street: 'Thompson Drive', camera: [-31.34, -388.40], views: [3289] },
    style: { ...siding(gray, '#474449', '#edead8'), wall2: { material: 'siding', colour: gray, where: 'gables' } },
    keep: f => f.kind !== 'cladding',
    amend: f => f.kind === 'window' && f.u === .663
      ? f.y < 1 ? { y: .48, h: 1.87 } : { y: 2.53, h: .54 } : null,
    add: [
      cladding(.522, .841, 'brick', '#946b4e', 4.15),
      { kind: 'chimney', at: 'front', u: .813, material: 'brick', colour: '#8b644b', w: 1.36, d: 1.27,
        height: 7.66, datum: 239.56, capColour: '#656059' },
      sash(.44, .79, null, .94, 1.24, 'right'), sash(.795, .82, null, .94, 1.24, 'right'),
      drain(.778), drain(.987), lamp(.452),
      { kind: 'board-fence', finish: 'panel', colour: '#e2dfd2', height: 1.61, path: [[-48, -402.66], [-45.92, -402.65]] },
      ...[0, 1, 2, 3, 4, 5].map(i => ({ kind: 'board-fence', finish: 'panel', colour: '#e2dfd2', height: 1.61,
        path: [[-45.92, -402.65 - i * 2.41], [-45.92, -402.65 - (i + 1) * 2.41]] })),
    ],
    planting: [bed(.659, 6.29, 1.38, 6, '#be9a7b'), ...row([.571, .657, .736], 1.42, 1.05, '#3e5d29', 1),
      bush(.855, 1.26, .78, '#54682b', 1.19)],
  }],
  // Looking down Thompson towards Brennan, the end of the brick ranch
  // has a gray hip rather than a vertical gable. Flower beds turn the corner.
  [245, {
    anchor: [-4.4, -389.7],
    streetReference: { street: 'Thompson Drive', camera: [-31.34, -388.40], views: [3287, 3288] },
    style: { ...brick('#965849', '#666568', '#e0dfd0'), roof: 'hip' },
    add: [sash(.223, .83, null, .82, 1.03, 'right'), sash(.824, .83, null, .82, 1.03, 'right'),
      drain(.99), drain(.978, 'right'), lamp(.565)],
    planting: [bed(.846, 8.98, 1.24, 8, '#b696d1', 1.14),
      ...row([.706, .755, .81, .869, .927, .981], .95, .61, '#4a622c', 1.1),
      ...row([.097, .226, .398, .582, .756, .928], 1.09, .79, '#4e6938', 1.1).map(b => ({ ...b, face: 'right' }))],
  }],
]);

export function fitThompsonHomes(course) {
  if (!course?.buildings) return;
  course.buildings = course.buildings.map(b => {
    const spec = references.get(b.id);
    if (!spec || b.kind !== 'house' || b.fit?.streetReference || !b.roofParts?.length ||
        b.poly?.[0]?.[0] !== spec.anchor[0] || b.poly[0][1] !== spec.anchor[1]) return b;
    if (b.id === 242) {
      if (b.fit?.parts?.length !== 2) return b;
      // Split the lower roof where the raised bay crosses it. The single
      // spanning rectangle otherwise caps the entire wall at the garage eave.
      const [low, high] = b.fit.parts;
      return applyStreetFit(b, {
        ...spec, fit: { wallEaves: 'split', parts: [
          { ...low, w: 10.16, c: [-67.165, -405.318] },
          { ...low, w: 3.86, c: [-49.925, -405.176] },
          // The eave over the transoms ends behind the chimney face.
          { ...high, d: 9.41, c: [-56.973, -405.429] },
        ] },
      });
    }
    if (b.id === 245) return applyStreetFit(b, {
      ...spec, fit: { parts: b.roofParts.map(p => ({ ...p, type: 'hip', heading: 'compass' })),
        foundation: { material: 'brick', colour: spec.style.wallColour } },
    });
    return applyStreetFit(b, spec);
  });
}
