// The telephone exchange has a west-facing limestone and brick curtain wall.
// Its position and flat roof datum are carried by the mapped building footprint.
export function withCherryExchange(course) {
  const index = course.buildings?.findIndex(({ id, poly }) => id === 625987948
    && Math.abs(poly?.[0]?.[0] - 60.37) < 0.5 && Math.abs(poly[0][1] - 1829.78) < 0.5);
  if (index == null || index < 0) return course;
  const buildings = course.buildings.slice();
  const building = buildings[index];
  // The outdoor corner rays put the west face in front of the old mapped wall.
  // Keep the ortho and LiDAR ends of the building, and move only the street face.
  const poly = building.poly.map(([x, z]) => [x < 61 ? x - 1.25 : x, z]);
  buildings[index] = { ...building, poly, kind: 'commercial', frontage: 'telephone exchange' };
  return { ...course, buildings };
}

export function buildCherryExchange(W, { u0, u1, v0, v1, base, floor, roof, detail, signs }, MAT, lin) {
  const cream = lin('#e6d4b8');
  const terracotta = lin('#bd8069');
  const stone = lin('#b9b7ab');
  const brownGlass = lin('#797065');
  const greenGlass = lin('#8aa99a');
  const metal = lin('#8c8a80');
  const roofEdge = roof + 0.28;
  const head = floor + (roof - floor) * 0.32;
  const entrance = u1 - 11.25;
  const band = (low, high, a = u0, b = u1, front = v1, colour = terracotta, material = MAT.BRICK) => {
    W.wall([a, front], [b, front], low, high, colour, material, a - u0, floor);
  };

  W.wall([u0, v0], [u0, v1], base, roofEdge, terracotta, MAT.BRICK, 0, floor);
  W.wall([u1, v1], [u1, v0], base, roofEdge, terracotta, MAT.BRICK, 0, floor);
  W.wall([u1, v0], [u0, v0], base, roofEdge, terracotta, MAT.BRICK, 0, floor);
  W.box3(u0 - 0.08, u1 + 0.08, roofEdge - 0.14, roofEdge, v0 - 0.08, v1 + 0.09, stone, MAT.CONCRETE, { top: false });
  W.face([[u0, roof, v0], [u0, roof, v1], [u1, roof, v1], [u1, roof, v0]], lin('#d9d7d1'), MAT.MEMBRANE);

  if (detail) {
    // Tall upper window in the red end wall, near the street corner (5896).
    const high = floor + (roof - floor) * 0.56, side = (d, a, b, y0, y1, colour, material) => W.wall([u0 - d, v1 - a], [u0 - d, v1 - b], y0, y1, colour, material);
    side(0.05, 2.5, 1.2, high, high + 2.1, lin('#ece7da'), MAT.PLAIN); side(0.07, 2.36, 1.34, high + 0.14, high + 1.96, lin('#4b5358'), MAT.PLAIN); side(0.09, 2.36, 1.34, high + 1.02, high + 1.09, lin('#ece7da'), MAT.PLAIN);
  }

  // The red-brick wing projects over an open entry and a separate glazed room.
  band(head, roofEdge, entrance, u1);
  const glazing = (a, b, inset, bottom) => {
    band(bottom, head, a, b, v1 - inset, metal, MAT.PLAIN);
    const divisions = Math.max(2, Math.round((b - a) / 1.14));
    for (let i = 0; i < divisions; i++) {
      const left = a + (b - a) * i / divisions + 0.035;
      const right = a + (b - a) * (i + 1) / divisions - 0.035;
      W.face([[left, bottom + 0.055, v1 - inset + 0.015], [right, bottom + 0.055, v1 - inset + 0.015],
        [right, head - 0.044, v1 - inset + 0.015], [left, head - 0.044, v1 - inset + 0.015]],
      [0, 0.04, 0.31], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    if (detail) band(bottom + 1.02, bottom + 1.08, a, b, v1 - inset + 0.026, metal, MAT.PLAIN);
  };
  const partition = entrance + 4.35;
  glazing(entrance + 0.25, partition - 0.17, 1.48, floor - 0.03);
  glazing(partition + 0.16, u1 - 0.28, 0.33, floor + 0.18);
  W.box3(partition - 0.17, partition + 0.16, base, head, v1 - 1.52, v1 + 0.045, stone, MAT.CONCRETE);
  W.box3(u1 - 0.28, u1, base, head, v1 - 0.34, v1 + 0.045, stone, MAT.CONCRETE);
  W.box3(entrance, partition, floor - 0.21, floor - 0.03, v1 - 1.5, v1 + 0.12, stone, MAT.CONCRETE);
  W.face([[entrance, head, v1], [partition, head, v1], [partition, head, v1 - 1.5],
    [entrance, head, v1 - 1.5]], stone, MAT.CONCRETE);

  const bayWidth = (entrance - u0) / 4;
  const glassRows = [[0.10, 0.31, greenGlass], [0.55, 0.76, brownGlass]];
  for (let i = 0; i < 4; i++) {
    const left = u0 + i * bayWidth + 0.15;
    const right = left + bayWidth - 0.3;
    const midpoint = (left + right) / 2;
    let bottom = base;
    for (const [low, high, tint] of glassRows) {
      const sill = floor + (roof - floor) * low;
      const lintel = floor + (roof - floor) * high;
      band(bottom, sill, left, right, v1, cream);
      band(sill, lintel, left + 1.22, right - 1.22, v1, cream);
      for (const [a, b] of [[left, left + 1.22], [right - 1.22, right]]) {
        const vent = i === 3 && tint === brownGlass && a === left;
        band(sill, lintel, a, b, v1 - 0.17, vent ? lin('#3c4141') : tint, MAT.PLAIN);
        band(lintel - 0.05, lintel, a, b, v1 - 0.09, metal, MAT.PLAIN);
        W.wall([a, v1 - 0.17], [a, v1], sill, lintel, stone, MAT.CONCRETE);
        W.wall([b, v1], [b, v1 - 0.17], sill, lintel, stone, MAT.CONCRETE);
        if (vent && detail) {
          for (let y = sill + 0.085; y < lintel - 0.06; y += 0.11) {
            band(y, y + 0.027, a, b, v1 - 0.148, metal, MAT.PLAIN);
          }
        }
      }
      band(sill - 0.042, sill, left, right, v1 + 0.023, stone, MAT.PLAIN);
      bottom = lintel;
    }
    band(bottom, roofEdge - 0.32, left, right, v1, cream);
    if (detail) band(floor, roofEdge - 0.32, midpoint - 0.022, midpoint + 0.022, v1 + 0.009, stone, MAT.PLAIN);
  }
  for (let i = 0; i <= 4; i++) {
    const x = u0 + i * bayWidth;
    W.box3(x - 0.18, x + 0.18, base, roofEdge - 0.08, v1 - 0.18, v1 + 0.21, stone, MAT.CONCRETE);
  }
  W.box3(u0, entrance, roofEdge - 0.34, roofEdge - 0.08, v1 - 0.1, v1 + 0.1, stone, MAT.CONCRETE);
  if (detail) {
    const signDepth = v1 + 0.07;
    const signY = head + 0.28;
    const signX = entrance + 2.15;
    const signCorner = (u, y) => W.w([u, y, signDepth]);
    signs.push({ text: 'AT&T', painted: true, corners: [signCorner(signX, signY), signCorner(signX + 0.93, signY),
      signCorner(signX + 0.93, signY + 0.35), signCorner(signX, signY + 0.35)] });
    const emblem = Array.from({ length: 14 }, (_, index) => {
      const angle = index / 14 * Math.PI * 2;
      return [signX - 0.24 + Math.cos(angle) * 0.22, signY + 0.17 + Math.sin(angle) * 0.22, signDepth];
    });
    W.face(emblem, lin('#8cbbc9'), MAT.PLAIN);
    W.box3(u1 - 6.6, u1 - 3.4, roof, roof + 0.73, v0 + 13.6, v0 + 15.8, metal, MAT.METAL);
    W.box3(u1 - 8.3, u1 - 7.0, roof, roof + 0.54, v0 + 9.1, v0 + 10.8, metal, MAT.METAL);
  }
}
