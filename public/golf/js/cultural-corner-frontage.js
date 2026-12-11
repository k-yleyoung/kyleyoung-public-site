import * as THREE from 'three';
import { MAT } from './houses.js';

const rgb = value => new THREE.Color(value).toArray();
const brick = rgb('#835043');
const coping = rgb('#bdb3a7');
const jamb = rgb('#29282b');
const metal = rgb('#373336');
const lettering = rgb('#e7cba0');
const bevel = rgb('#946f4b');
const light = rgb('#f7e7bd');
const mortarTone = rgb('#70473c');

const north = 1977.36;
const south = 1990.97;
const base = 243.83;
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
    rectangle(buf,left,right,base,height,.105,brick,MAT.BRICK);
    rectangle(buf,left-.022,right+.022,height-.080,height+.009,.171,coping);
    buf.face([at(right+.023,height+.009,.178),at(left-.023,height+.009,.178),
      at(left-.023,height+.009,-.278),at(right+.023,height+.009,-.278)],coping,MAT.STONE);
    buf.face([at(left,base,-.265),at(right,base,-.265),at(right,height,-.265),at(left,height,-.265)],
      mortarTone,MAT.BRICK,[[left,base],[right,base],[right,height],[left,height]]);
    for (const z of [left,right]) {
      buf.face([at(z,base,-.267),at(z,base,.171),at(z,height,.171),at(z,height,-.267)],mortarTone,MAT.BRICK,
        [[0,base],[.43,base],[.43,height],[0,height]]);
    }
  }
}

function glazing(buf, left,right,low,high,columns,rows,overhead) {
  rectangle(buf,left-.047,right+.047,low-.059,high+.047,.035,jamb);
  const width=right-left,height=high-low;
  const tint=overhead?[0,0,.42]:[0,0,.21];
  for (let row=0;row<rows;row++) {
    const y0=low+height*row/rows, y1=low+height*(row+1)/rows;
    for (let col=0;col<columns;col++) {
      const z0=left+width*col/columns, z1=left+width*(col+1)/columns;
      const panel=overhead&&row===0;
      buf.face([at(z1-.039,y0+.040,.051),at(z0+.039,y0+.040,.051),at(z0+.039,y1-.038,.051),at(z1-.039,y1-.038,.051)],
        panel?metal:tint,panel?MAT.PLAIN:MAT.GLASS,[[0,0],[1,0],[1,1],[0,1]]);
    }
  }
  for (let col=0;col<=columns;col++) {
    const z=left+width*col/columns;
    rectangle(buf,z-.031,z+.031,low,high,.068,col%2?metal:jamb);
  }
  for (let row=0;row<=rows;row++) {
    const y=low+height*row/rows;
    rectangle(buf,left,right,y-.035,y+.035,.071,row===rows?metal:jamb);
  }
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
        letteringStroke(buf,a,b,.063,.147,bevel);
        letteringStroke(buf,[a[0]-.007,a[1]+.005],[b[0]-.007,b[1]+.005],.043,.160,lettering);
      }
    }
    start-=letter===' '?.360:.638;
  }
  for (const z of [1981.02,1982.56,1984.10,1985.64,1987.18]) {
    rectangle(buf,z-.066,z+.066,245.285,245.388,.124,jamb);
    buf.face([at(z-.04,245.35,.105),at(z+.042,245.35,.105),at(z+.039,245.32,.323),at(z-.043,245.32,.323)],
      metal,MAT.PLAIN);
    const caps=Array.from({length:10},(_,i)=>{
      const a=i*2*Math.PI/10;
      return [at(z+Math.cos(a)*.112,245.266,.327+Math.sin(a)*.105),
        at(z+Math.cos(a)*.061,245.354,.320+Math.sin(a)*.058)];
    });
    for(let i=0;i<caps.length;i++) {
      const next=caps[(i+1)%caps.length];
      buf.face([caps[i][0],next[0],next[1],caps[i][1]],metal,MAT.PLAIN);
    }
    buf.face(caps.map(r=>r[0]),light,MAT.PLAIN);
  }
}

export function buildCulturalCornerFrontage(buf, _world, item) {
  if (item.type !== 'cultural-corner-frontage') return;
  parapet(buf);
  glazing(buf,1985.82,1989.43,239.38,243.20,3,6,true);
  glazing(buf,1979.03,1984.51,239.85,241.79,4,3,false);
  sign(buf);
}
