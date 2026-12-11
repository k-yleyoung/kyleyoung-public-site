// Photo-based fixtures and surface details on CTA's authored rooms.
import { PARK_CENTER } from './venue-interiors.js';

const SPORTS_GRILL = 'sports grill';
const STRENGTH_GYM = 'strength gym';

function jerseyPanel(m, face, u, hex, colour) {
  const rim = [
    [-.31,1.88],[-.18,2.02],[-.095,2.03],[0,1.95],[.095,2.03],[.18,2.02],
    [.31,1.88],[.215,1.76],[.133,1.81],[.133,1.50],[-.133,1.50],[-.133,1.81],[-.215,1.76],
  ].map(([x,y])=>face.point(u+x,y,.133));
  const center = face.point(u,1.83,.133);
  for (let i=0; i<rim.length; i++) m.tri(center,rim[i],rim[(i+1)%rim.length],colour,face.normal);
  face.box(u,1.72,.055,.10,.009,.141,hex(0x848691));
}

function grillWall(m, glow, face, hex) {
  const { span, box } = face;
  box(span/2,1.73,span,1.70,.014,.086,hex(0x797984));
  box(span/2,.465,span,.93,.022,.088,hex(0x683d32));
  box(span/2,.936,span,.049,.060,.106,hex(0xa46a4c));
  box(span/2,.063,span,.10,.028,.109,hex(0x493132));
  if (span < 2.5) return;
  const count = Math.max(1,Math.floor(span/2.8));
  for (let i=0; i<count; i++) {
    const u=span*(i+.5)/count;
    if (i%2) {
      jerseyPanel(m,face,u,hex,hex(i%3 ? 0xf0e7d7 : 0x853a3c));
      continue;
    }
    box(u,2.0,1.05,.56,.059,.131,hex(0x24252d));
    box(u,1.26,.38,.28,.027,.125,hex(0x4b3631));
    box(u,1.26,.30,.205,.022,.142,hex(0xb1ac9e));
    const screen = (x,y)=>face.point(u+x,y,.165);
    glow.quad(screen(-.466,1.78),screen(.466,1.78),screen(.466,2.22),screen(-.466,2.22),hex(0x789770),face.normal);
    for (const x of [-.25,0,.25]) glow.quad(screen(x-.006,1.83),screen(x+.006,1.83),
      screen(x+.006,2.18),screen(x-.006,2.18),hex(0xe1e1c1),face.normal);
  }
}

function gymWall(face, hex) {
  const { span, box } = face;
  box(span/2,1.30,span,2.58,.015,.086,hex(0x353635));
  if (span < 5.5) return;
  const count=Math.min(4,Math.floor((span-1.5)/2.7));
  for (let i=0; i<count; i++) {
    const u=span*(i+.5)/count, w=Math.min(2.40,span/count-.33);
    box(u,1.23,w+.075,1.77,.048,.124,hex(0x28282c));
    box(u,1.23,w,1.66,.028,.154,hex(0x5b6469));
    box(u,1.30,w-.09,.16,.009,.170,hex(0x666d72));
    for (const side of [-1,1]) box(u+side*(w/2-.006),1.23,.024,1.73,.017,.166,hex(0x53668c));
  }
}

// Clip finish to the solid wall spans so painted trim and displays stop at doorways.
function fitRoomWalls(m, glow, layout, hex) {
  const name = layout.id === 25 ? SPORTS_GRILL : layout.profile === PARK_CENTER ? STRENGTH_GYM : null;
  const room = layout.rooms.find(r=>r.name===name);
  if (!room) return;
  for (const [x0,z0,x1,z1] of layout.walls) {
    const span=Math.hypot(x1-x0,z1-z0);
    if (span < .10) continue;
    const tx=(x1-x0)/span,tz=(z1-z0)/span;
    const angle=-Math.atan2(tz,tx);
    const horizontal = Math.abs(tx) > Math.abs(tz);
    const [origin, tangent, center, width] = horizontal ? [x0, tx, room.x, room.w] : [z0, tz, room.z, room.d];
    const boundA = (center - width / 2 - origin) / tangent;
    const boundB = (center + width / 2 - origin) / tangent;
    const start = Math.max(0, Math.min(boundA, boundB));
    const end = Math.min(span, Math.max(boundA, boundB));
    if (end - start < .10) continue;
    const mid = (start + end) / 2;
    for (const side of [-1,1]) {
      const nx=-tz*side,nz=tx*side;
      const x=x0+tx*mid+nx*.18,z=z0+tz*mid+nz*.18;
      if (Math.abs(x-room.x)>=room.w/2 || Math.abs(z-room.z)>=room.d/2) continue;
      const point=(u,y,v)=>[x0+tx*(start+u)+nx*v,y,z0+tz*(start+u)+nz*v];
      const box=(u,y,w,h,d,v,c)=>m.box(w,h,d,...point(u,y,v),c,0,angle);
      const face={ span:end-start,box,point,normal:[nx,0,nz] };
      if (name === SPORTS_GRILL) grillWall(m,glow,face,hex);
      else gymWall(face,hex);
    }
  }
}

export function fittedRoomDetails(m, glow, layout, hex) {
  fitRoomWalls(m,glow,layout,hex);
  const arcade = layout.id === 25 ? layout.rooms.find(r=>r.name==='arcade') : null;
  if (arcade) {
    const swatches=[0xa27cab,0xc37a42,0x6195b0,0xb84e6b,0xaeb16c,0xc5b690].map(hex);
    const step=.27, up=[0,1,0];
    for (let i=0; i<Math.floor(arcade.w/step); i++) for (let j=0; j<Math.floor(arcade.d/step); j++) {
      const seed=(i*83+j*53+i*j*11)%37;
      const x=arcade.x-arcade.w/2+step*(i+.5)+(seed%3-1)*.065;
      const z=arcade.z-arcade.d/2+step*(j+.5)+((seed*3)%5-2)*.044;
      const cos=Math.cos(seed*.74),sin=Math.sin(seed*.74);
      const dot=(u,v)=>[x+u*cos-v*sin,.004,z+u*sin+v*cos];
      const color=swatches[seed%swatches.length];
      const w=.010+(seed%3)*.007,l=.017+(seed%4)*.009;
      m.quad(dot(-l,-w),dot(l,-w),dot(l,w),dot(-l,w),color,up);
      if (seed%7===0) {
        m.quad(dot(-.050,-.052),dot(-.035,-.060),dot(-l,.017),dot(-l-.014,.024),color,up);
        m.quad(dot(l,-.010),dot(l+.014,-.012),dot(.058,.050),dot(.042,.054),color,up);
      }
    }
  }
  const gym = layout.profile === PARK_CENTER ? layout.rooms.find(r=>r.name===STRENGTH_GYM) : null;
  if (gym) {
    const [w,d,x,z]=gym.d>gym.w ? [1.10,gym.d-.86,gym.w/2-.76,0] : [gym.w-.86,1.10,0,gym.d/2-.76];
    m.box(w,.006,d,gym.x+x,.006,gym.z+z,hex(0x55724b));
  }
}

function airHockey(m,L,D,h,hex) {
  const base=hex(0x2a2d3a), lime=hex(0x9ab43f), field=hex(0x365474), line=hex(0xc2cbd2);
  for (const x of [-L*.35,L*.35]) m.box(.16,.63,D*.67,x,.315,0,base);
  m.box(L,.21,D,0,.69,0,base);
  m.box(L-.12,.035,D-.12,0,.797,0,field);
  for (const side of [-1,1]) {
    m.box(L,.069,.069,0,.804,side*(D/2-.0345),lime);
    m.box(.063,.073,D,side*(L/2-.0315),.804,0,lime);
    m.beam([0,.772,side*D*.447],[0,h-.090,side*D*.36],.032,.023,lime,8);
    m.beam([side*L*.24,.819,side*.141],[side*L*.24,.880,side*.141],.061,.024,line,10);
  }
  m.box(.26,.073,D*.78,0,h-.055,0,base);
  m.box(.018,.005,D-.18,0,.821,0,line);
  m.beam([.20,.821,-.087],[.20,.837,-.087],.032,.032,hex(0xd9926f),10);
}

function prizeClaw(m,L,D,h,hex) {
  const frame=hex(0x3e2f52), lamp=hex(0xc693e9), cabinet=hex(0x66508b);
  m.box(L,.68,D,0,.34,0,frame);
  m.box(L,.22,D,0,h-.11,0,cabinet);
  m.box(L-.06,h-.86,.06,0,h*.60,D*.47,hex(0x514460));
  m.box(L-.12,.16,.018,0,h-.119,-D*.51,lamp);
  for (const side of [-1,1]) for (const z of [-D*.45,D*.45]) {
    m.box(.071,h-.87,.071,side*L*.455,h*.60,z,cabinet);
    m.box(.020,h-.91,.018,side*L*.456,h*.60,z-.043,lamp);
  }
  m.box(L*.85,.15,.19,0,.72,-D*.438,cabinet);
  m.box(.076,.065,.064,-L*.20,.813,-D*.48,lamp);
  for (const [i,c] of [0xde934f,0x957aba,0xe7bda2,0x8bb6b3,0xa77945,0xad6b7d].entries()) {
    const x=L*((i%3+.5)/3-.5), z=D*(i<3?-.16:.15);
    m.beam([x,.69,z],[x,.85+i%2*.09,z],.098,.078,hex(c),10);
  }
  m.beam([0,h-.23,.04],[0,h-.62,.04],.016,.016,hex(0xd2c8da),6);
  for (const side of [-1,1]) m.beam([0,h-.61,.04],[side*.073,h-.73,.04],.018,.009,lamp,6);
}

function shoeIsland(m,L,D,h,hex) {
  const wood=hex(0xaf8e67), rail=hex(0x3f3b38);
  const boxes=[0x62646d,0x764a3a,0x505777,0x856344,0x646d61].map(hex);
  for (const side of [-1,1]) m.box(.056,h-.044,D,side*(L/2-.032),(h-.044)/2,0,rail);
  for (const y of [.132,.39,.65,h-.064]) m.box(L,.050,D,0,y,0,wood);
  for (const side of [-1,1]) for (let i=0; i<7; i++) {
    const x=L*((i+.5)/7-.5);
    for (let j=0; j<3; j++) {
      const y=.216+j*.26;
      m.box(L/7-.038,.113,D*.42,x,y,side*D*.24,boxes[(j+i+1)%boxes.length]);
      m.box(.055,.031,.012,x-L*.026,y,side*D*.454,hex(0xc9c1ad));
    }
    m.box(L/7-.091,.034,.151,x,h-.02,side*D*.24,hex(0xc2bfb1));
    m.box(L/7-.106,.061,.124,x,h+.021,side*D*.237,boxes[(i+2)%boxes.length],0,side*.16);
    m.box(L/7-.132,.046,.099,x+.048,h+.066,side*D*.237,rail);
  }
}

function legPress(m,L,D,h,hex) {
  const steel=hex(0x4e555e), black=hex(0x252525), shaft=hex(0x96989b);
  for (const x of [-L*.34,L*.34]) {
    m.box(.084,.076,D,x,.042,0,steel);
    m.beam([x,.12,D*.40],[x,h*.84,-D*.33],.038,.036,steel,6);
    m.beam([x,.11,-D*.38],[x,h*.82,-D*.33],.035,.039,steel,6);
    m.beam([x,.09,D*.41],[x,.54,D*.20],.041,.037,steel,6);
  }
  m.box(L*.62,.11,D*.28,0,.40,D*.20,black,-.25);
  m.box(L*.65,.115,D*.20,0,.527,D*.37,black,-.63);
  m.box(L*.76,.085,.43,0,h*.67,-D*.170,steel,-.65);
  m.beam([-L*.47,.79,-D*.10],[L*.47,.79,-D*.10],.033,.033,shaft,8);
  for (const side of [-1,1]) {
    const x=side*L*.435;
    m.beam([x-side*.037,.79,-D*.10],[x+side*.034,.79,-D*.10],.216,.216,black,14);
    m.beam([x+side*.043,.79,-D*.10],[x+side*.062,.79,-D*.10],.135,.135,steel,12);
  }
}

export function fittedProp(m, layout, prop, width, depth, height, hex) {
  if (prop.kind==='air-hockey-table') { airHockey(m,width,depth,height,hex); return true; }
  if (prop.kind==='prize-claw') { prizeClaw(m,width,depth,height,hex); return true; }
  if (prop.kind==='shoe-island') { shoeIsland(m,width,depth,height,hex); return true; }
  if (prop.kind==='plate-loaded-press') { legPress(m,width,depth,height,hex); return true; }
  if (layout.id!==25 || (prop.kind!=='table' && prop.kind!=='bar')) return false;
  const grill=layout.rooms.find(r=>r.name===SPORTS_GRILL && Math.abs(r.x-prop.x)<r.w/2 && Math.abs(r.z-prop.z)<r.d/2);
  if (!grill) return false;
  const blue=hex(0x365272), wood=hex(0x845239), foot=hex(0x2e2d34);
  if (prop.kind==='bar') {
    m.box(width,height-.076,depth-.035,0,(height-.076)/2,0,wood);
    m.box(width,.076,depth,0,height-.039,0,blue);
    m.box(width,.046,depth,0,height-.092,0,hex(0x936043));
    m.beam([-width*.46,.22,-depth*.46],[width*.46,.22,-depth*.46],.026,.026,hex(0x97896f),9);
  } else {
    m.box(width,.060,depth,0,height-.030,0,blue);
    m.box(.093,height-.06,.093,0,(height-.06)/2,0,foot);
    m.box(width*.54,.048,depth*.63,0,.026,0,foot);
  }
  return true;
}

export function fittedCeiling(m, layout, room, y, hex, panel) {
  const [x,z]=[room.x-room.w/2,room.z-room.d/2];
  if (layout.profile === PARK_CENTER && room.name===STRENGTH_GYM) {
    const frame=hex(0x555859), deck=hex(0x55585b), lamp=hex(0xe8ece6);
    panel(m,[x,y+.12,z],[room.w,0,0],[0,0,room.d],deck,[0,-1,0],.57,
      (i,j,c)=>c.map(v=>v*(i%3===0 ? .75 : .96)));
    for (let j=z+.64;j<z+room.d;j+=2.4) m.box(room.w,.12,.077,room.x,y+.026,j,frame);
    for (const side of [-1,1]) for (let j=z+1.5;j<z+room.d-1;j+=3.2)
      m.box(.085,.034,2.6,room.x+side*room.w*.26,y-.032,j,lamp);
    return true;
  }
  return false;
}
