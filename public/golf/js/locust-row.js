// Desktop Locust 2174–2180, 2182. The left end, right end and a check
// point on each public wall refer to the original OSM ring. Original widths
// and party walls stay intact. Heights to parapets are visual estimates.
const sites = new Map([
  [547011969, ['ivory', 0, 1, 218.0, 1632.6, 8.12, 0xdecfb8, 2174]],
  [396332311, ['national', 0, 3, 222.1, 1632.6, 9.73, 0x758091, 2174]],
  [1036534371, ['coffee', 0, 4, 227.8, 1632.6, 8.54, 0xa45245, 2177]],
  [180556277, ['white', 0, 4, 234.7, 1614.3, 8.57, 0xeae8e4, 2177]],
  [332030351, ['stripe', 3, 2, 234.7, 1608.9, 9.27, 0x56515a, 2177]],
  [695738044, ['chucks', 0, 1, 234.6, 1571.3, 4.53, 0x8b4836, 2179]],
  [813781062, ['service', 1, 0, 255.2, 1571.1, 4.24, 0xece9e4, 2178]],
  [691970257, ['salmon', 0, 4, 255.6, 1589.8, 8.31, 0xba6a53, 2180]],
  [964922944, ['salmon2', 0, 1, 255.7, 1596.1, 8.31, 0xba6a53, 2174]],
  [243711446, ['salmon3', 0, 1, 255.7, 1602.3, 8.31, 0xba6a53, 2174]],
  [776226163, ['jewelry', 0, 1, 255.8, 1609.4, 8.54, 0xb5794d, 2174]],
  [424088805, ['stone', 0, 1, 255.9, 1617.1, 9.77, 0xd9caae, 2174]],
  [5138079, ['portico', 0, 1, 255.9, 1623.5, 9.77, 0xd9caae, 2174]],
  [782667166, ['oriels', 1, 0, 256.2, 1652.7, 13.74, 0x904b37, 2175]],
  [430161160, ['sealed', 1, 0, 256.1, 1669.7, 12.86, 0xa75242, 2175]],
  [11333234, ['striped', 1, 0, 256, 1677.8, 6.15, 0xf3eee0, 2175]],
  [934141412, ['rose', 1, 0, 255.9, 1683.5, 8.65, 0x984f3f, 2175]],
  [701122951, ['parapet', 1, 0, 255.8, 1689.9, 8.59, 0xac6049, 2175]],
  [517044497, ['cool', 1, 0, 255.7, 1701.2, 9.43, 0xbfd2c5, 2175]],
  [130558571, ['red', 1, 0, 255.7, 1708.1, 8.85, 0x98533b, 2175]],
  // West Webster pair beside the art court: two-storey red brick commercial
  // fronts on the z 1632.6 line (west end first), side return on x 195.7.
  [617705753, ['websterEast', 4, 0, 188.76, 1632.59, 8.62, 0x9a4a38, 2174]],
  [984417914, ['websterWest', 8, 0, 179.9, 1632.6, 8.18, 0xa55b43, 2174]],
]);

export function locustFit(b) {
  const site = sites.get(b.id);
  const cafeDoor = b.photoVenue === 'kingdom' && b.door?.length === 3 && b.door[0] === 231.24 && b.door[1] === 1633.35;
  if (!site || b.fit || (b.door && !cafeDoor) || b.frontage || b.venueKey || b.name || b.locustRow || b.style?.source) return;
  const [key, i, j, x, z, height, tint, ref] = site;
  const a = b.poly?.[i],
    end = b.poly?.[j];
  // The service garage and corner stores also draw on secondary edges.
  const corners = { service: 6, chucks: 4, coffee: 5, oriels: 4, portico: 4, websterEast: 5, websterWest: 9 }[key];
  if (corners && b.poly?.length !== corners) return;
  if (!end || !a || Math.hypot(a[0] - x, a[1] - z) > 0.13) return;
  if (
    z > 1630 && x < 230
      ? end[0] - x < 3 || Math.abs(end[1] - z) > 0.25
      : (end[1] - z) * (x < 244 ? -1 : 1) < 3 || Math.abs(end[0] - x) > 0.25
  )
    return;
  const roof = 'flat';
  return {
    ...b,
    kind: 'commercial',
    frontage: 'locust-row',
    height,
    ridge: key === 'national' ? 11.85 : height,
    roof,
    storeys: height > 11 ? 3 : height > 7 ? 2 : 1,
    locustRow: { i, j, key, height, tint, ref, kind: 'locustRow' },
    style: { ...b.style, wall: 'brick', form: 'commercial', roof },
    roofParts: b.roofParts?.map((r) => ({ ...r, eave: height, ridge: height, type: roof, ridgeDir: null })),
  };
}

// Returns at the parapet line. The visible saplings in 2174 and 2175
// are farther from the wall and well below the upper sills.
export const locustPeaks = [
  [227.5, 1635.5, 11.986557, 1.5],
  [237.5, 1605.5, 9.59485, 1.5, 1],
  [255.5, 1631.5, 10.417038, 2.5],
  [235.5, 1613.5, 10.91124, 3, 1],
  [255.5, 1653.5, 14.99028, 2],
  [254.5, 1622.5, 10.453064, 1.5],
  [254.5, 1597.5, 10.410278, 3],
  [235.5, 1627.5, 9.010803, 4],
  [255.5, 1662.5, 15.016693, 4],
  [254.5, 1602.5, 10.428299, 3],
  [255.5, 1669.5, 15.203339, 3],
  [254.5, 1611.5, 10.417114, 2.5],
  [266.5, 1570.5, 4.293045, 1.5],
  [260.5, 1570.5, 4.317551, 1.5],
  [264.5, 1633.5, 10.751801, 1.5],
  [271.5, 1633.5, 10.803558, 1.5],
  [275.5, 1633.5, 11.09201, 2],
  [284.5, 1633.5, 11.041534, 2],
  [237.5, 1565.5, 3.588467, 1.5],
  [234.5, 1558.5, 5.29776, 1.5, 1],
];
export const locustTrees = [
  [228.6, 1635.27, 5.21, 1.37, 0],
  [253.16, 1664.36, 6.28, 1.81, 0],
];
