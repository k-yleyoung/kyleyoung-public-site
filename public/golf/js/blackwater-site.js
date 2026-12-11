import { BLACKWATER_ID } from './blackwater-interior.js';

export const BLACKWATER_ENTRY = [286.85,2352.84,-Math.PI/2];
export const BLACKWATER_DECK = 236.52;
export const BLACKWATER_PORCH = {
  front:{ x0:265.32,x1:287.90,z0:2345.22,z1:2347.47 },
  dining:{ x0:286.66,x1:297.10,z0:2345.22,z1:2367.50 },
  glazed:{ x0:289.88,x1:297.10,z0:2367.47,z1:2380.52 },
  stair:{ x0:286.83,x1:288.96,z0:2343.68,z1:2345.22,base:235.91 },
  ramp:{ x0:297.10,x1:298.66,z0:2357.68,z1:2368.35,base:235.53 },
  landing:{ x0:295.80,x1:298.66,z0:2355.93,z1:2357.69 },
};

function step({x0,x1,z0,z1,base=BLACKWATER_DECK}) {
  return {x:(x0+x1)/2,front:z0,width:x1-x0,depth:z1-z0,floor:BLACKWATER_DECK,base};
}

const pavement = [
  {material:'concrete',traction:'path',colour:'#b2a594',lift:.04,
    poly:[[253.50,2340.22],[319.14,2340.06],[319.41,2345.72],[251.90,2345.92]]},
  {material:'concrete',traction:'path',colour:'#b6aa9b',lift:.04,
    poly:[[291.07,2345.73],[319.40,2345.60],[319.03,2387.56],[308.92,2391.30],[299.33,2384.61],[298.76,2378.83]]},
  {material:'concrete',traction:'path',colour:'#afa393',lift:.041,
    poly:[[296.89,2345.93],[299.46,2345.92],[299.33,2379.83],[296.81,2379.71]]},
];

export function withBlackwaterSite(area) {
  if (!area.buildings.some(building => building.id === BLACKWATER_ID)) return area;
  const {front,dining,glazed,stair,ramp,landing}=BLACKWATER_PORCH;
  return {
    ...area,
    buildings:area.buildings.map(building => building.id !== BLACKWATER_ID ? building : {
      ...building,kind:'commercial',venue:'diner',door:BLACKWATER_ENTRY,front:.0164,
      style:{...building.style,wall:'metal',wallColour:'#cbbd95',roof:'gable',roofMaterial:'metal',
        roofColour:'#704349',trim:'#4c3236',shutters:false,window:'none'},
      fit:{...building.fit,floor:BLACKWATER_DECK,foundation:{height:.66,colour:'#a59e8e'},
        outlineWalls:true,blankFaces:['front','left','right','rear'],noSign:true},
    }),
    entrySteps:[...(area.entrySteps ?? []),step(front),step(dining),step(glazed),step(landing),step(ramp),
      { ...step(stair),floor:stair.base,base:BLACKWATER_DECK }],
    features:{...area.features,
      surveyedPavement:[...(area.features?.surveyedPavement ?? []),...pavement],
      blackwaterFrontage:[{type:'blackwater-frontage',x:287.82,z:2356.97}],
    },
  };
}
