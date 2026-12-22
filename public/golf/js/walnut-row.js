// Eight street elevations on the 400 block of Walnut, colours and openings from photos 5867 to 5870. The desktop panoramas
// are references only. The first ring vertex identifies the correct extract.
// Preserve the city's survey alignment pass for the two shifted duplexes.
const plans = new Map([
  [772384786, ['gallery', 1148, 1151, -14.68, 1889.51, 7.07, 10.91, 0xf6f3e9]],
  [620407968, ['yellow', 1152, 1155, -14.54, 1923.4, 3.02, 5.54, 0xe2dccb]],
  [137629916, ['ramps', 1155, 1156, -29.93, 1941.38, 3.33, 5.71, 0xa1957e]],
  [909470855, ['brick', 1160, 1161, -16.17, 1961.13, 3.14, 5.74, 0xb3a58e]],
  [329521647, ['indigo', 1153, 1158, -65.72, 1925.25, 4.03, 7.01, 0x6b7379]],
  [174180727, ['ranch', 1157, 1158, -63.01, 1959.03, 3.08, 5.17, 0xefede3]],
  [826946724, ['hip', 1159, 1164, -66.48, 1977.2, 2.95, 4.64, 0x868a84]],
  [132074920, ['double', 1164, 1162, -65.2, 1994.34, 3.41, 5.47, 0x8f8478]],
]);
export function fitWalnutRow(b) {
  const plan = plans.get(b.id);
  if (
    !plan ||
    b.kind !== 'house' ||
    b.venueKey ||
    b.door ||
    b.fit ||
    b.frontage ||
    b.style?.source ||
    b.workshop ||
    !b.poly?.length
  )
    return;
  const [model, ref, reverse, x, z, height, ridge, tint] = plan;
  if (Math.hypot(b.poly[0][0] - x, b.poly[0][1] - z) > 0.18) return;
  return {
    ...b,
    height,
    ridge,
    storeys: model === 'gallery' ? 2 : 1,
    roof: model === 'hip' || model === 'gallery' ? 'hip' : 'gable',
    walnutRow: {
      kind: 'cherryBlock',
      key: 'walnut',
      model,
      ref,
      reverse,
      height,
      tint,
      material: 'SIDING',
    },
  };
}
// Measured roof returns over two sets of gables and a detached garage.
export const walnutRowPeaks = [
  [-64.5, 1993.5, 5.8178, 2.5],
  [-69.5, 2010.5, 5.2827, 1.5],
  [-19.5, 1958.5, 6.4333, 2],
  [-19.5, 1940.5, 6.1079, 4],
  [-6.5, 1907.5, 3.5676, 3.567],
];

const pad = (x, z, u, v, gravel = false) => ({
  material: gravel ? 'gravel' : 'concrete',
  traction: 'path',
  colour: gravel ? '#d4c9b2' : '#bcb4a4',
  poly: [
    [x, z],
    [u, z],
    [u, v],
    [x, v],
  ],
});
const walk = (x, u, z) => pad(x, z - 0.55, u, z + 0.55);
export const walnutRowStreet = {
  road: 18568176,
  from: [-43.7, 2036.4],
  to: [-44.5, 1840.7],
  paving: [
    // The walk bends around the mature trunk south of the paired garages.
    pad(-37.88, 1879.16, -36.5, 1975.3),
    { ...pad(-36.64, 1975.3, -35.26, 1985.46),
      poly: [[-37.88,1975.3],[-36.5,1975.3],[-35.26,1977.74],[-35.26,1985.46],[-36.64,1985.46],[-36.64,1977.74]] },
    walk(-36.5, -34.02, 1894.12),
    walk(-36.5, -23.67, 1904.62),
    pad(-24.2, 1901.46, -23.1, 1904.07),
    pad(-32.2, 1910.46, -0.71, 1920.61, true),
    walk(-36.5, -29.53, 1925.52),
    walk(-36.5, -29.51, 1937.41),
    walk(-36.5, -29.49, 1951.25),
    pad(-40.39, 1966.46, -31.6, 1974.31),
    pad(-51.18, 1912.66, -49.82, 2016.84),
    walk(-62.27, -51.18, 1934.3),
    pad(-82.55, 1937.13, -47.84, 1941.09, true),
    pad(-62.85, 1946.94, -47.84, 1950.23),
    walk(-62.73, -51.18, 1955.44),
    pad(-73.3, 1978.13, -47.78, 1982.78, true),
    pad(-62.73, 1998.57, -47.69, 2006.01),
    walk(-64.34, -51.18, 1998.26),
    walk(-65.52, -51.18, 2007.24),
  ],
};
