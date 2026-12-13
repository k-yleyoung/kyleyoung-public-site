export const BOJI_ID = 627900820;
export const BOJI_PUBLIC_DEPTH = 20;

const HEIGHT = 3.6;
const prop = (kind,x,z,w,d,h,fixture) => ({ kind,x,z,w,d,h,fixture,rot:0 });
const room = (x0,x1,z0,z1,name) => ({ x:(x0+x1)/2, z:(z0+z1)/2, w:x1-x0, d:z1-z0, name });

export function isBoji(building, frame) {
  return building?.id === BOJI_ID && frame && frame.L > 30 && frame.L < 38 && frame.D > 5 && frame.D < 8
    && Array.isArray(building.door) && building.door.length === 3 && building.door.every(Number.isFinite);
}

/**
 * Public café/bookstore front of 612 on the west side of the square. Local +x is the street (east)
 * storefront, the long footprint runs back toward -x; only the front ~20 m is public.
 * @param {{id:number,door:number[],venue?:string}} building
 * @param {{cx:number,cz:number,angle:number,L:number,D:number}} frame orientedBox of the footprint
 */
export function bojiLayout(building, frame) {
  const c0 = Math.cos(frame.angle), s0 = Math.sin(frame.angle);
  const doorU = (building.door[0]-frame.cx)*c0 + (building.door[1]-frame.cz)*s0;
  const angle = frame.angle + (doorU < 0 ? Math.PI : 0);
  const c = Math.cos(angle), s = Math.sin(angle);
  const P = Math.min(BOJI_PUBLIC_DEPTH, frame.L);
  const shift = frame.L/2 - P/2;
  const origin = [frame.cx + shift*c, frame.cz + shift*s];
  const east = P/2, west = -P/2, north = -frame.D/2, south = frame.D/2;
  const rawZ = -(building.door[0]-origin[0])*s + (building.door[1]-origin[1])*c;
  const doorZ = Math.max(north+1.2, Math.min(south-1.2, rawZ));
  const entry = { x:east, z:doorZ, width:1.12, height:2.36, heading:-Math.PI/2, exit:true };
  const counterX = west+3.2, backBarX = west+.32;
  const walls = [
    [west,north,east,north], [west,south,east,south], [west,north,west,south],
    [east,north,east,entry.z-entry.width/2], [east,entry.z+entry.width/2,east,south],
  ];
  const shelfN = north+.21, shelfS = south-.21;
  const props = [
    prop('shelf',2.2,shelfN,5.6,.42,2.3,'tall oak bookcase, new and used fiction'),
    prop('shelf',-3.15,shelfS,3.7,.42,2.3,'oak bookcase, regional history and music'),
    prop('shelf',west+5.4,north+.21,1.7,.42,1.8,'children\'s picture book case'),
    prop('book-table',6.05,north+1.55,1.25,.72,.86,'staff picks display table'),
    prop('book-table',-.2,south-1.55,1.1,.7,.86,'local authors display table'),
    prop('window-display',east-.36,north+1.0,.62,1.75,.55,'book window plinth with red curtains'),
    prop('window-display',east-.36,south-1.0,.62,1.75,.55,'pastry window plinth with red curtains'),
    ...[7.0,3.7].map(x => prop('cafe-table',x,south-1.12,1.05,1.5,.98,'red and white check table, black chairs')),
    ...[-1.55,-6.0].map(x => prop('cafe-table',x,x<-3?south-1.12:north+1.15,1.05,1.5,.98,'red and white check table, black chairs')),
    prop('bar',counterX,north+1.62,.78,3.24,1.08,'order counter, register and pastry case'),
    prop('back-bar',backBarX,north+1.95,.64,3.9,2.2,'espresso machine, grinders and menu boards'),
    prop('condiment-stand',-.55,south-.3,.9,.5,1.0,'cream, sugar and lids station'),
  ];
  return {
    id:building.id, kind:'commercial', venue:building.venue ?? 'coffeehouse', profile:'boji',
    frame:{ origin, angle }, size:[P, frame.D], floor:0, levelY:0, height:HEIGHT, wallHeight:HEIGHT,
    parking:null, houseForm:null, noWeapons:false,
    entry:[east-.7, entry.z, entry.heading], doors:[entry], walls, props,
    rooms:[
      room(west+3.7,east,north,south,'café and bookstore'),
      room(west,west+3.7,north,south,'order counter and espresso bar'),
    ],
    boji:{ east, west, north, south, doorZ, counterX, backBarX, height:HEIGHT, depth:P,
      aisle:{ x0:counterX+.8, x1:east-.7, z0:doorZ-.5, z1:doorZ+.5 } },
  };
}
