// Kingdom Coffee, Chillicothe — public café floor. Local frame: X east, Z south, origin at the
// oriented-box centre, storefront (+Z) on the south face. Dimensions estimated where undocumented.
export const KINGDOM_ID = 1036534371;
export const KINGDOM_HEIGHT = 3.48;

const prop = (kind,x,z,w,d,h,fixture,extra={}) => ({ kind,x,z,w,d,h,fixture,rot:0,...extra });
const room = (x0,x1,z0,z1,name) => ({ x:(x0+x1)/2, z:(z0+z1)/2, w:x1-x0, d:z1-z0, name });

export function isKingdom(building, frame) {
  return building?.id === KINGDOM_ID && Array.isArray(building.door) && building.door.length >= 2
    && Number.isFinite(frame?.L) && Number.isFinite(frame?.D);
}

export function kingdomLayout(building, frame) {
  const alongZ = Math.abs(Math.sin(frame.angle)) > Math.SQRT1_2;
  const hx = (alongZ ? frame.D : frame.L) / 2, hz = (alongZ ? frame.L : frame.D) / 2;
  const west = -hx, east = hx, north = -hz, south = hz;
  const [dx, dz] = building.door;
  const doorX = Math.max(west + .9, Math.min(east - .9, dx - frame.cx));
  const door = { x:doorX, z:south, width:1.08, height:2.30, heading:0, exit:true, worldDoor:[dx,dz] };
  const barX = east - 1.88, barZ = north + 5.55, barD = 4.70;
  const props = [
    prop('bar',barX,barZ,.72,barD,1.07,'reclaimed plank coffee counter, soapstone top, pastry case',
      { order:{ x:barX - .95, z:barZ + .35, heading:-Math.PI/2 } }),
    prop('back-bar',east - .29,barZ - .1,.58,barD + .7,1.0,'espresso machine, grinders and mug shelves'),
    prop('banquette',west + .29,north + 7.6,.58,9.0,1.02,'tufted brown leather wall banquette'),
    ...[-6.6,-4.6,-2.6,-.6].map(z => prop('cafe-set',west + 1.24,z + (north + 9.18),1.30,.78,.78,
      'round walnut table and bentwood chairs')),
    prop('communal-table',west + 1.55,south - 4.4,1.25,2.6,.78,'long farmhouse table and benches'),
    prop('window-bar',(west + doorX - .55) / 2 - .05,south - .44,Math.max(1.2,doorX - .66 - west),.88,1.06,
      'oak window rail and iron stools'),
    prop('lounge',east - .9,south - 2.05,1.62,2.0,.92,'pair of leather club chairs and low table'),
    prop('condiments',east - .3,barZ + barD / 2 + .9,.56,.92,.98,'cream, lids and sleeve station'),
    prop('retail-shelf',west + .42,north + .3,.82,.46,1.86,'whole-bean retail shelving'),
    prop('planter',east - .35,south - .35,.5,.5,1.3,'potted fig by the storefront'),
  ];
  const walls = [
    [west,north,east,north], [west,north,west,south], [east,north,east,south],
    [west,south,door.x - door.width/2,south], [door.x + door.width/2,south,east,south],
  ];
  return {
    id:building.id, kind:'commercial', venue:building.venue ?? 'coffeehouse', profile:'kingdom',
    frame:{ origin:[frame.cx,frame.cz], angle:0 }, size:[2*hx,2*hz],
    floor:0, levelY:0, height:KINGDOM_HEIGHT, wallHeight:KINGDOM_HEIGHT, parking:null, houseForm:null, noWeapons:false,
    entry:[door.x,south - .8,0], doors:[door], walls, props,
    rooms:[
      room(west,east,south - 2.6,south,'storefront and window rail'),
      room(west,east,north + 2.6,south - 2.6,'brick-wall seating and coffee bar'),
      room(west,east,north,north + 2.6,'retail and roastery wall'),
    ],
    kingdom:{ west,east,north,south,door:door.x,barX,barZ,barD },
  };
}
