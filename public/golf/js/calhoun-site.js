// The white Calhoun tank also appears in the source atlas as a tree and
// an Overture house. Match both records by survey signature so a future
// resurvey can supply a new footprint or a real tree at this location.
const ring = [[989.2,1567.21],[989.58,1580.23],[1000.36,1579.93],[999.99,1566.89]];
const tankReturn = [1004.5,1577.5,40,7,0];

export function hasCalhounSite(course) {
  return course?.version === 2 && course.origin?.e === 452450 && course.origin.n === 4406715
    && course.origin.zone === 15 && !!(course.outerEastAtlas && course.outerSouthAtlas && course.outerWestAtlas);
}

export function withCalhounSite(course) {
  if (!hasCalhounSite(course) || course.calhounSite) return course;
  const house = course.buildings?.find(b => b.id === 71810723);
  const duplicate = house?.kind === 'house' && house.src === 'overture' && !house.fit && !house.venue
    && !house.door && !house.name && !house.roofParts?.length && house.poly?.length === ring.length
    && ring.every(([x,z],i) => Math.hypot(x-house.poly[i][0],z-house.poly[i][1]) < .05);
  return { ...course, calhounSite: { cleared:duplicate ? house.poly : null },
    buildings: duplicate ? course.buildings.filter(b => b !== house) : course.buildings,
    photoTreeExclusions:[...(course.photoTreeExclusions ?? []), tankReturn] };
}
