import * as THREE from 'three';
import { MAT } from './houses.js';

const rgb = value => new THREE.Color(value).toArray();
const coping = rgb('#e3e0d8');
const jamb = rgb('#29282b');
const metal = rgb('#373336');
const paint = rgb('#9b4a40');
const copper = rgb('#b0714c');
const lettering = rgb('#dfe1e2');
const bevel = rgb('#63666c');
const light = rgb('#f7e7bd');
const mortarTone = rgb('#70473c');

const north = 1977.36;
const south = 1990.97;
const base = 243.24; // the paint starts at the upper string course
const top = 245.77;
const shoulder = 245.07;
const lowStep = 1980.45;
const highStep = 1987.59;

// Use the registered wall plane. Positive offsets project toward Locust Street.
const at = (z,y,depth = 0) => [237.01 + (z-north)*.11/(south-north) + depth,y,z];

function rectangle(buf, z0, z1, low, high, depth, tint, material=MAT.PLAIN) {
  buf.face([at(z1,low,depth),at(z0,low,depth),at(z0,high,depth),at(z1,high,depth)],tint,material,
    [[z1,low],[z0,low],[z0,high],[z1,high]]);
}

function parapet(buf) {
  for (const [left,right,height] of [[north,lowStep,shoulder],[lowStep,highStep,top],[highStep,south,shoulder]]) {
    rectangle(buf,left,right,base,height,.105,paint);
    rectangle(buf,left-.022,right+.022,height-.080,height+.009,.171,coping);
    buf.face([at(right+.023,height+.009,.178),at(left-.023,height+.009,.178),
      at(left-.023,height+.009,-.278),at(right+.023,height+.009,-.278)],coping,MAT.STONE);
    buf.face([at(left,base,-.265),at(right,base,-.265),at(right,height,-.265),at(left,height,-.265)],
      mortarTone,MAT.BRICK,[[left,base],[right,base],[right,height],[left,height]]);
    // The string of white bulbs along the coping.
    for (let z=left+.18;z<right-.05;z+=.36) rectangle(buf,z-.035,z+.035,height+.009,height+.075,.150,light);
    for (const z of [left,right]) {
      const outer = z===north||z===south, low = outer?base:shoulder; // the raised middle's sides show above the lower ends
      if (outer||height===top) buf.face([at(z,low,-.267),at(z,low,outer?.105:.171),at(z,height,outer?.105:.171),at(z,height,-.267)],outer?paint:coping);
    }
  }
}

/** `courses`: the heights of the rails, from the sill up. */
function glazing(buf, left,right,columns,courses,overhead) {
  const low=courses[0], high=courses.at(-1);
  rectangle(buf,left-.047,right+.047,low-.059,high+.047,.035,jamb);
  const width=right-left;
  const tint=overhead?[0,0,.42]:[0,0,.21];
  for (let row=0;row+1<courses.length;row++) {
    const y0=courses[row], y1=courses[row+1];
    for (let col=0;col<columns;col++) {
      const z0=left+width*col/columns, z1=left+width*(col+1)/columns;
      const panel=overhead&&(row===0||y1-y0<.3);
      buf.face([at(z1-.039,y0+.040,.051),at(z0+.039,y0+.040,.051),at(z0+.039,y1-.038,.051),at(z1-.039,y1-.038,.051)],
        panel?metal:tint,panel?MAT.PLAIN:MAT.GLASS,[[0,0],[1,0],[1,1],[0,1]]);
    }
  }
  for (let col=0;col<=columns;col++) {
    const z=left+width*col/columns;
    rectangle(buf,z-.031,z+.031,low,high,.068,col%2?metal:jamb);
  }
  for (const y of courses) rectangle(buf,left,right,y-.035,y+.035,.071,y===high?metal:jamb);
}

const letters={
  C:[[[.78,.84],[.62,.96],[.29,.96],[.11,.78],[.06,.51],[.11,.24],[.28,.05],[.62,.04],[.77,.19]]],
  U:[[[.08,.96],[.08,.28],[.16,.12],[.32,.054],[.58,.054],[.73,.17],[.79,.31],[.79,.96]],[[0,.96],[.18,.96]],[[.68,.96],[.88,.96]]],
  L:[[[.13,.96],[.13,.05],[.73,.05],[.76,.20]],[[.015,.96],[.28,.96]],[[.012,.05],[.27,.05]]],
  T:[[[.057,.82],[.057,.96],[.83,.96],[.83,.82]],[[.446,.96],[.446,.05]],[[.33,.05],[.563,.05]]],
  R:[[[.115,.05],[.115,.96],[.486,.96],[.68,.90],[.76,.78],[.76,.63],[.68,.53],[.49,.48],[.115,.48]],[[.46,.48],[.73,.08],[.85,.05]],[[.006,.05],[.243,.05]]],
  A:[[[.035,.05],[.433,.965],[.831,.05]],[[.22,.40],[.649,.40]],[[0,.05],[.151,.05]],[[.721,.05],[.90,.05]]],
  O:[[[.245,.95],[.627,.95],[.777,.80],[.84,.55],[.81,.29],[.65,.075],[.42,.034],[.227,.078],[.101,.253],[.067,.53],[.103,.76],[.245,.95]]],
  N:[[[.134,.05],[.134,.96],[.757,.053],[.757,.96]],[[.01,.05],[.247,.05]],[[.651,.96],[.879,.96]]],
  E:[[[.127,.05],[.127,.96],[.733,.96],[.73,.82]],[[.128,.52],[.61,.52]],[[.129,.05],[.782,.05],[.792,.18]],[[.025,.96],[.228,.96]]],
};

function letteringStroke(buf,a,b,thickness,depth,colour) {
  const dz=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dz,dy);
  const u=-dy/length*thickness/2, v=dz/length*thickness/2;
  const points=[at(a[0]+u,a[1]+v,depth),at(b[0]+u,b[1]+v,depth),at(b[0]-u,b[1]-v,depth),at(a[0]-u,a[1]-v,depth)];
  buf.face(points,colour,MAT.PLAIN);
}

function sign(buf) {
  let start=1988.43;
  for (const letter of 'CULTURAL CORNER') {
    for (const stroke of letters[letter]??[]) {
      const path=stroke.map(([x,y])=>[start-x*.635,244.285+y*.673]);
      for (let i=1;i<path.length;i++) {
        const a=path[i-1],b=path[i];
        letteringStroke(buf,a,b,.092,.147,bevel);
        letteringStroke(buf,[a[0]-.007,a[1]+.005],[b[0]-.007,b[1]+.005],.068,.160,lettering);
      }
    }
    start-=letter===' '?.360:.638;
  }
  // Copper shades on long black goosenecks (6202, June 2026).
  for (const z of [1981.02,1982.56,1984.10,1985.64,1987.18]) {
    rectangle(buf,z-.066,z+.066,245.24,245.40,.124,jamb);
    const arm=[[.105,245.32],[.27,245.50],[.47,245.52],[.58,245.38]];
    for (let i=1;i<arm.length;i++) for (const side of [-1,1]) {
      const [d0,y0]=arm[i-1],[d1,y1]=arm[i], edge=[at(z+side*.016,y0-.018,d0),at(z+side*.016,y1-.018,d1),at(z+side*.016,y1+.018,d1),at(z+side*.016,y0+.018,d0)];
      buf.face(side>0?edge.reverse():edge,metal,MAT.PLAIN);
    }
    const caps=Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4;
      return [at(z+Math.cos(a)*.17,245.13,.58+Math.sin(a)*.17),at(z+Math.cos(a)*.05,245.39,.58+Math.sin(a)*.05)];
    });
    for(let i=0;i<caps.length;i++) {
      const next=caps[(i+1)%caps.length];
      buf.face([caps[i][0],next[0],next[1],caps[i][1]],copper,MAT.PLAIN);
    }
    buf.face(caps.map(r=>r[0]),light,MAT.PLAIN);
  }
}

export function buildCulturalCornerFrontage(buf, _world, item) {
  if (item.type !== 'cultural-corner-frontage') return;
  parapet(buf);
  // Two rows of lights over a dark header, then the glazed overhead leaf.
  glazing(buf,1985.82,1989.43,3,[239.38,239.98,240.42,240.86,241.30,241.72,241.94,242.54,243.12],true);
  glazing(buf,1979.03,1984.51,4,[239.85,241.27,241.79],false);
  sign(buf);
}
