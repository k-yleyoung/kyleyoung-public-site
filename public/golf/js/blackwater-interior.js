export const BLACKWATER_ID = 481137907;

const north = -16.56, south = 16.55, west = -10.29, east = 10.64;
const rearWest = -14.19, rearEast = 14.19, rearWestStart = 2.91, rearEastStart = 4.46;
const vestibuleWest = 7.72, vestibuleNorth = -13.20, vestibuleSouth = -8.68;
const waitingWest = 4.56, loungeNorth = 3.20, loungeWest = -4.24;
const mirrorX = .85, mirrorStart = -8.34, mirrorEnd = -4.48;
const northWindows = [-7.84,-4.05,.04,3.91,7.92];
const room = (x0,x1,z0,z1,name) => ({ x:(x0+x1)/2, z:(z0+z1)/2, w:x1-x0, d:z1-z0, name });

export function isBlackwater(building, frame) {
  return building.id === BLACKWATER_ID && building.venue === 'diner'
    && frame.L > 32 && frame.L < 35 && frame.D > 27 && frame.D < 30
    && Array.isArray(building.door) && building.door.length === 3 && building.door.every(Number.isFinite);
}

const prop = (kind,x,z,w,d,h,fixture) => ({ kind,x,z,w,d,h,fixture,rot:0 });
const props = [
  prop('waiting-bench',4.91,-11.13,.57,3.15,1.21,'long red bench'),
  prop('waiting-bench',6.87,-8.98,1.37,.49,.99,'short red bench'),
  prop('wall-mirror',mirrorX,(mirrorStart+mirrorEnd)/2,.18,mirrorEnd-mirrorStart,2.91,'three gridded panel mirrors'),
  prop('high-table',1.64,-6.21,1.22,1.70,1.14,'pedestal table and two tall stools'),
  ...[[-7.17,-13.18],[-3.64,-13.26],[.34,-13.27],[4.24,-15.32],[-7.59,-8.99],
    [-3.65,-9.22],[8.14,-6.45],[8.14,-2.38],[.48,-1.91],[4.18,-2.23]].map(([x,z]) =>
    prop('dining-set',x,z,2.10,1.94,.98,'light timber table and dark slat-back chairs')),
  ...[[-7.84,-4.48],[-7.84,-.97],[-4.11,-4.39],[-4.11,-.91]].map(([x,z]) =>
    prop('booth-pair',x,z,1.86,2.46,1.38,'high brown booth benches')),
  prop('booth-wall',-2.37,-3.35,.13,5.38,1.53,'booth half-wall and glazed transom'),
  prop('wall-booth',-9.89,-6.14,.61,2.48,1.28,'upholstered wall banquette'),
  prop('bar-counter',11.05,10.86,1.11,7.62,1.14,'black bar top and copper fascia'),
  ...Array.from({length:6},(_,i)=> prop('bar-seat',10.35,10.86+(i-2.5)*1.17,.44,.44,1.10,'tall bar seat')),
  prop('bottle-display',13.81,10.86,.55,7.20,2.48,'illuminated shelves and glass coolers'),
  ...[[-1.91,8.05],[2.45,7.59],[6.18,8.68],[-1.65,12.75],[3.99,13.15],[7.34,14.0]].map(([x,z]) =>
    prop('lounge-table',x,z,1.93,1.88,1.20,'round dark table and high chairs')),
];

export function blackwaterLayout(building, frame) {
  const angle=frame.angle-Math.PI/2;
  const doorZ=-(building.door[0]-frame.cx)*Math.sin(angle)+(building.door[1]-frame.cz)*Math.cos(angle);
  const entry={x:east,z:doorZ,width:1.20,height:2.24,heading:-Math.PI/2,exit:true};
  const inner={x:vestibuleWest,z:-11.06,width:1.77,height:2.22,heading:-Math.PI/2,exit:false};
  const dining={x:6.25,z:vestibuleNorth,width:1.58,height:2.28,heading:0,exit:false};
  const lounge={x:5.21,z:loungeNorth,width:1.83,height:2.20,heading:Math.PI,exit:false};
  const walls = [
    [west,north,east,north], [west,north,west,rearWestStart],
    [west,rearWestStart,rearWest,rearWestStart], [rearWest,rearWestStart,rearWest,south],
    [rearWest,south,rearEast,south], [rearEast,south,rearEast,rearEastStart],
    [rearEast,rearEastStart,east,rearEastStart], [east,rearEastStart,east,entry.z+entry.width/2],
    [east,entry.z-entry.width/2,east,north],
    [waitingWest,vestibuleNorth,dining.x-dining.width/2,vestibuleNorth],
    [dining.x+dining.width/2,vestibuleNorth,east,vestibuleNorth],
    [waitingWest,vestibuleNorth,waitingWest,vestibuleSouth],
    [waitingWest,vestibuleSouth,east,vestibuleSouth],
    [vestibuleWest,vestibuleNorth,vestibuleWest,inner.z-inner.width/2],
    [vestibuleWest,inner.z+inner.width/2,vestibuleWest,vestibuleSouth],
    [west,loungeNorth,lounge.x-lounge.width/2,loungeNorth],
    [lounge.x+lounge.width/2,loungeNorth,east,loungeNorth],
    [loungeWest,rearWestStart,loungeWest,south],
  ];
  return {
    id:building.id,kind:'commercial',venue:building.venue,profile:'blackwater',
    frame:{origin:[frame.cx,frame.cz],angle}, size:[2*rearEast,2*Math.abs(north)],
    floor:0,levelY:0,height:2.91,wallHeight:2.91,parking:null,houseForm:null,noWeapons:false,
    entry:[east-.70,entry.z,entry.heading],doors:[entry,inner,dining,lounge],walls,props,
    rooms:[
      room(vestibuleWest,east,vestibuleNorth,vestibuleSouth,'timber vestibule'),
      room(waitingWest,vestibuleWest,vestibuleNorth,vestibuleSouth,'stacked-stone waiting room'),
      room(west,east,north,-8.68,'main dining room'),
      room(west,mirrorX,-8.68,loungeNorth,'booth seating'),
      room(loungeWest,rearEast,loungeNorth,south,'timber bar and lounge'),
    ],
    blackwater:{north,south,west,east,rearWest,rearEast,rearWestStart,rearEastStart,vestibuleWest,
      vestibuleNorth,vestibuleSouth,waitingWest,loungeNorth,loungeWest,mirrorX,mirrorStart,mirrorEnd,northWindows},
  };
}
