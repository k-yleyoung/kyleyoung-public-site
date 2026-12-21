// Crushed-limestone lots and yards seen in the 2026 Street View captures but drawn as lawn.
// Each outline is traced from the NAIP 2024 orthophoto tiles (3 px/m) and kept clear of the
// mapped road ribbon; the photo numbers are the street-level evidence for the finish.
// Rows join `features.surveyedPavement`, so the street mesh draws them, ground grip treats them
// as loose gravel and grass stays off them (driveable rows read as paths).

export const GRAVEL_LOTS = [
  {
    name: 'McCormick Street yard south of the road',
    photos: [1834, 1835, 1836],
    colour: '#c6beae',
    poly: [[535, 3465], [612, 3464], [612, 3485], [578, 3485], [578, 3506], [535, 3506]],
  },
  {
    name: 'Truck lot south of West Old Highway 36 (US 36 Business)',
    photos: [1529, 1530],
    colour: '#c2baa8',
    poly: [[-209, 3811.5], [-152, 3810.5], [-150, 3880], [-160, 3897], [-206, 3897], [-212, 3860]],
  },
  {
    name: 'Parking lot at 1st and Cherry',
    photos: [232, 1245],
    colour: '#cfc9bc',
    poly: [[57, 2304], [73, 2304], [73, 2332.5], [57, 2332.5]],
  },
  {
    name: 'Truck yard west of International Road',
    photos: [1814],
    colour: '#c8c0b0',
    poly: [[788, 3503], [821, 3503], [823.8, 3545], [788, 3545]],
  },
];

/** The lots as surveyed pavement rows. */
export function gravelLotPavement(lots = GRAVEL_LOTS) {
  return lots.map(({ poly, colour }) => ({
    source: 'gravel-lots', material: 'gravel', colour, poly: poly.map(p => p.slice()), driveable: true,
  }));
}
