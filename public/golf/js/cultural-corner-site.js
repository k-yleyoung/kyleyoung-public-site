import { CULTURAL_CORNER_ID } from './cultural-corner-interior.js';

const front = 'front';
const stone = (start,end,y,w=.104) => ({ kind:'wall-trim',face:front,
  from:[start,y],to:[end,y],w,colour:'#c2b6a6' });

// A rectified comparison with the operator's front elevation puts the walk-in leaf at the
// north end of Locust, beside the broad window bank. The south opening is a glazed overhead leaf.
const locustEntry = [237.045,1978.31,-Math.PI/2];
const facade = [
  { kind:'door',face:front,u:.931,w:1.01,h:2.34,colour:'#2e3033',
    glazedPanel:{stile:.11,sill:.20,head:.10,frame:'#303239',hardware:'#9d9d90',tint:.36} },
  stone(.016,.106,.53), stone(.382,.883,.53), stone(.983,.998,.53),
  stone(.016,.106,2.60), stone(.382,.889,2.60), stone(.981,.999,2.60),
  stone(.009,.991,3.96,.123),
];

// The registered Missouri leaf-off orthophoto separates the sidewalk from the roadside parking
// margin and the small lot along the mural wall. The planting strip along the wall stays open.
const pavement = [
  { material:'concrete',traction:'path',colour:'#c4bcad',
    poly:[[237.02,1976.37],[241.13,1976.36],[241.30,1992.62],[239.92,1993.10],[237.13,1992.25]] },
  { material:'asphalt',traction:'path',colour:'#84817b',
    poly:[[241.12,1976.36],[245.05,1976.35],[245.07,2003.41],[241.12,2003.42],[239.93,1993.11],[241.30,1992.61]] },
  { material:'concrete',traction:'path',colour:'#9a968b',lift:.041,
    poly:[[203.50,1993.83],[236.32,1992.47],[239.93,1993.11],[241.12,2003.42],[204.25,2003.72]] },
];

const falseCrowns = new Map([
  [238.5,new Set([1979.5,1984.5,1989.5])], [221.5,new Set([1991.5])],
]);

export function filterCulturalCornerTrees(trees) {
  const keep = [];
  for (let i=0;i<trees.length;i+=5) {
    const [x,z] = trees.subarray(i,i+2);
    if (!falseCrowns.get(x)?.has(z)) keep.push(...trees.subarray(i,i+5));
  }
  return keep.length === trees.length ? trees : new Float32Array(keep);
}

export function withCulturalCornerSite(area) {
  if (!area.buildings.some(building=>building.id===CULTURAL_CORNER_ID)) return area;
  return {
    ...area,
    buildings:area.buildings.map(building => {
      if (building.id !== CULTURAL_CORNER_ID) return building;
      // Behind the façade the roof keeps its surveyed cross section. The Locust edge stops at
      // the back of the parapet, where the renderer's usual exposed eave would cover the sign.
      const parts = building.roofParts?.map(part => ({ ...part, w:part.w-.47,
        c:[part.c[0]-.235*Math.sin(part.angle),part.c[1]+.235*Math.cos(part.angle)],
        openEnd:[236.58,1984.30],
      }));
      return { ...building, door:locustEntry,
        style:{...building.style,wall:'brick',wallColour:'#8c5342',trim:'#39363a',shutters:false},
        fit:{...building.fit, parts,outlineWalls:true,blankFaces:[front,'left'],noSign:true,
          features:[...(building.fit?.features ?? []), ...facade] },
      };
    }),
    features:{...area.features,
      surveyedPavement:[...(area.features?.surveyedPavement ?? []),...pavement],
      culturalCornerFrontage:[{type:'cultural-corner-frontage',x:237.05,z:1984.21}],
    },
  };
}
