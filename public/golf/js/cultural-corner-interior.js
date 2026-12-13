export const CULTURAL_CORNER_ID = 724276401;
const WEST = -16.73;
const EAST = 16.77;
const HALF_DEPTH = 6.515;
const SPRING = 4.93;
const CROWN = 6.18;

const room = (x0,x1,z0,z1,name) => ({ x:(x0+x1)/2, z:(z0+z1)/2, w:x1-x0, d:z1-z0, name });

// The operator identifies the gallery as 2,500 square feet. Its width comes from the registered
// shell. The front gift area and rear class transition are fitted from the public reference views.
const HALL_FRONT = 10.64;
const HALL_BACK = -7.21;
const STUDIO_Z = 2.83;
const STUDIO_OPENING = 2.30;

const fixtures = [
  { kind:'shelf', fixture:'woven textile cabinet', x:12.88, z:-5.97, w:2.57, d:.72, h:2.08, rot:Math.PI },
  { kind:'display-case', fixture:'gift display island', x:13.64, z:.17, w:1.98, d:.81, h:.88, rot:0 },
  { kind:'sales-desk', fixture:'front reception', x:14.66, z:4.82, w:2.30, d:.77, h:1.01, rot:0 },
  { kind:'gallery print wall', fixture:'movable display', x:5.23, z:.89, w:2.29, d:.30, h:2.56, rot:0 },
  { kind:'chair', fixture:'wide gallery bench', x:1.44, z:-1.68, w:2.17, d:.58, h:.45, rot:0 },
  { kind:'chair', fixture:'small gallery bench', x:-3.99, z:2.01, w:1.55, d:.57, h:.45, rot:0 },
  { kind:'display-case', fixture:'wood sculpture plinth', x:-4.88, z:-5.00, w:.77, d:.74, h:1.26, rot:0 },
  { kind:'display-case', fixture:'glazed ceramics plinth', x:2.14, z:-5.04, w:.68, d:.71, h:1.11, rot:0 },
  { kind:'display-case', fixture:'print browsing rack', x:7.7, z:5.71, w:1.62, d:.73, h:1.08, rot:0 },
  { kind:'art worktable', fixture:'north art table', x:-11.34, z:-2.53, w:3.4, d:1.41, h:1.35, rot:0 },
  { kind:'art worktable', fixture:'south art table', x:-11.45, z:2.42, w:3.4, d:1.41, h:1.35, rot:0 },
  { kind:'shelf', fixture:'studio materials cabinet', x:-15.68, z:-4.96, w:1.42, d:.72, h:2.15, rot:Math.PI },
  { kind:'counter', fixture:'studio wash counter', x:-16.34, z:.35, w:.67, d:4.34, h:.91, rot:-Math.PI/2 },
];

export function isCulturalCorner(building, frame) {
  return building.id === CULTURAL_CORNER_ID && building.venue === 'art gallery'
    && frame.L > 33 && frame.L < 36 && frame.D > 13 && frame.D < 14.5
    && building.door?.length === 3 && building.door.every(Number.isFinite);
}

export function culturalCornerLayout(building, frame) {
  const dx = building.door[0] - frame.cx, dz = building.door[1] - frame.cz;
  const doorZ = -dx*Math.sin(frame.angle) + dz*Math.cos(frame.angle);
  const entryWidth = 1.04;
  const entry = { x:EAST, z:doorZ, heading:-Math.PI/2, width:entryWidth, height:2.36, exit:true };
  const studio = { x:HALL_BACK, z:STUDIO_Z, heading:-Math.PI/2, width:STUDIO_OPENING, height:2.68, exit:false };
  const walls = [
    [EAST,-HALF_DEPTH,EAST,doorZ-entryWidth/2], [EAST,doorZ+entryWidth/2,EAST,HALF_DEPTH],
    [EAST,-HALF_DEPTH,WEST,-HALF_DEPTH], [WEST,-HALF_DEPTH,WEST,HALF_DEPTH],
    [WEST,HALF_DEPTH,EAST,HALF_DEPTH],
    [HALL_BACK,-HALF_DEPTH,HALL_BACK,STUDIO_Z-STUDIO_OPENING/2],
    [HALL_BACK,STUDIO_Z+STUDIO_OPENING/2,HALL_BACK,HALF_DEPTH],
  ];
  return {
    id:building.id, kind:'commercial', venue:building.venue, profile:'cultural-corner',
    frame:{origin:[frame.cx,frame.cz],angle:frame.angle}, size:[33.54,13.03],
    floor:0, levelY:0, height:CROWN, wallHeight:SPRING, parking:null, houseForm:null, noWeapons:false,
    entry:[EAST-.80,doorZ,entry.heading], doors:[entry,studio], walls, props:fixtures,
    rooms:[room(HALL_FRONT,EAST,-HALF_DEPTH,HALF_DEPTH,'Locust entrance and gift shop'),
      room(HALL_BACK,HALL_FRONT,-HALF_DEPTH,HALF_DEPTH,'exhibition gallery'),
      room(WEST,HALL_BACK,-HALF_DEPTH,HALF_DEPTH,'art workshop')],
    culturalCorner:{ west:WEST, east:EAST, halfDepth:HALF_DEPTH, spring:SPRING, crown:CROWN,
      hallFront:HALL_FRONT, hallBack:HALL_BACK, matchWindows:[4.08,-1.45],
      trussStations:[-14.19,-10.06,-5.93,-1.80,2.33,6.46,10.59,14.72] },
  };
}
