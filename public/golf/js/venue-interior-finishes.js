import { clubhouseProp } from './clubhouse-interior-view.js';
import { GREEN_HILLS_CLUBHOUSE } from './interiors.js';
import { FAST_LANE, PARK_CENTER } from './venue-interiors.js';
import { fittedCeiling, fittedProp, fittedRoomDetails } from './fitted-venue-rooms.js';
import { parkCenterProp } from './park-center-view.js';
import { fastLaneBar, fastLaneRoomDetails, fastLaneScoring } from './fast-lane-view.js';

// Finishes observed in public photos of these specific venues. Positions
// for décor are derived from CTA's authored rooms and existing fixtures.
const CINEMA = { wall: 0x957763,
  floors: { 'cinema lobby': [0x62545c, 'carpet'], 'cinema corridor': [0x58474a, 'carpet'], auditorium: [0x4d4448, 'carpet'] } };
const BOWLING = { wall: 0xa8aaa6,
  floors: { lanes: [0x897d76, 'carpet'], 'sports grill': [0x55524f, 'carpet'], arcade: [0x383542, 'carpet'] } };

const SUPERCENTER = { wall: 0xe0e1dc, floors: {
  'market aisles': [0xb3a897, 'tile'], 'bakery and deli': [0xc0b69e, 'tile'], 'floral department': [0xb4b3a8, 'tile'],
} };
const COFFEEHOUSE = { wall: 0xd7cfc1, floors: {} };
// The local club documents a shop and snack bar. Their finishes are imagined.
const GREEN_HILLS = { wall: 0xd8cbbb, floors: { 'pro shop': [0x655d53, 'carpet'],
  'snack bar': [0xa2937e, 'tile'], 'club room': [0x756d64, 'carpet'], hall: [0xa2937e, 'tile'] } };
const PARK_CENTER_FINISH = { floors: { 'furniture showroom': [0xcbbca6, 'tile'],
  'formalwear boutique': [0x72655b, 'carpet'], 'strength gym': [0x4b4d4a, 'tile'],
  'shoe shop': [0x807264, 'carpet'] } };

export function venueFinish(layout) {
  if (layout.venue === 'supercenter') return SUPERCENTER;
  if (layout.id === 25 && layout.venue === 'bowling alley') return BOWLING;
  if (layout.id === 18 && layout.venue === 'cinema') return CINEMA;
  if (layout.id === 428 && layout.venue === 'coffeehouse') return COFFEEHOUSE;
  if (layout.profile === GREEN_HILLS_CLUBHOUSE) return GREEN_HILLS;
  if (layout.profile === PARK_CENTER) return PARK_CENTER_FINISH;
  return null;
}

function laneArtwork(m, glow, layout, hex) {
  const lanes = layout.props.filter(p=>p.kind==='bowling-lane');
  const bands = [0x18364a,0x375c79,0x45697d,0x88717a,0xae9f82,0x4e546e];
  for (const [i,p] of lanes.entries()) {
    const sideways = Math.abs(Math.sin(p.rot)) > .5;
    const run = sideways ? p.w : p.d;
    const a = Math.cos(p.rot), b = Math.sin(p.rot);
    const world = (u,y,v) => [p.x+a*u-b*v,y,p.z+b*u+a*v];
    const box = (target,u,y,v,w,h,d,col) => target.box(w,h,d,...world(u,y,v),hex(col),0,-p.rot);
    const rear = run/2+.014;
    const cx = i % 2 ? .09 : -.11;
    box(m,0,1.46,rear,1.55,1.70,.038,i%2 ? 0x29485d : 0x21394d);
    const face = rear-.026;
    m.quad(world(-.78,.62,face),world(.78,.62,face),world(.78,1.10,face),world(-.78,1.32,face),hex(bands[i%bands.length]),[b,0,-a]);
    m.quad(world(-.78,1.53,face),world(.78,1.95,face),world(.78,2.29,face),world(-.78,2.29,face),hex(bands[(i+3)%bands.length]),[b,0,-a]);
    const r = .29+(i%3)*.034;
    m.beam(world(cx,1.53,face),world(cx,1.53,face-.012),r,r,hex(bands[(i+1)%bands.length]),18);
    for (const [u,y] of [[cx-.08,1.59],[cx+.02,1.62],[cx-.018,1.51]]) {
      m.beam(world(u,y,face-.013),world(u,y,face-.022),.026,.026,hex(0x93a6a7),6);
    }
    // The paired scoring monitors frame the view of the pin decks.
    if (i%2===0) {
      const front = -run/2-.65;
      const x = .70, y = 2.19;
      box(m,x,y,front,1.23,.46,.18,0x353b3f);
      box(glow,x,y,front-.096,1.09,.35,.02,0x2b6490);
      for (let j=0;j<5;j++) box(glow,x-.39+j*.19,y-.01+(j%2)*.055,front-.111,.13,.026,.008,0xd6e3de);
      box(m,x,y+.32,front,.054,.25,.055,0x686660);
    }
  }
}

function cinemaPanels(m, layout, hex) {
  for (const room of layout.rooms.filter(r=>r.name.startsWith('auditorium'))) {
    const acrossX = room.w < room.d;
    const span = acrossX ? room.d : room.w;
    const between = acrossX ? room.w : room.d;
    const direction = acrossX ? Math.PI/2 : 0;
    const count = Math.max(1,Math.floor((span-2.1)/2.05));
    for (const side of [-1,1]) {
      for (let i=0;i<count;i++) {
        const offset = span*((i+.5)/count-.5);
        const edge = side*(between/2-.112);
        const x = room.x+(acrossX ? edge : offset);
        const z = room.z+(acrossX ? offset : edge);
        const width = Math.min(1.92,span/count-.12);
        const intersectsDoor = layout.doors.some(d => (
          (acrossX ? Math.abs(d.x-x) : Math.abs(d.z-z)) < .25
          && (acrossX ? Math.abs(d.z-z) : Math.abs(d.x-x)) < (d.width + width)/2 + .08
        ));
        if (intersectsDoor) continue;
        m.box(width,2.23,.027,x,1.38,z,hex(i%2 ? 0x284c47 : 0x34302e),0,direction);
        if(i%2) {
          const inset=side*.063;
          m.box(.096,.33,.087,x-(acrossX ? inset : 0),1.77,z-(acrossX ? 0 : inset),hex(0xc8a578),0,direction);
        }
      }
    }
  }
}

function cinemaLobby(m, glow, layout, hex) {
  const room = layout.rooms.find(r=>r.name==='cinema lobby');
  if (!room) return;
  const contains = (x,z)=>Math.abs(x-room.x)<room.w/2 && Math.abs(z-room.z)<room.d/2;
  const counter = layout.props.find(p=>p.kind==='counter' && contains(p.x,p.z));
  if (counter) {
    const a=Math.cos(counter.rot), b=Math.sin(counter.rot);
    const depth=Math.abs(b)>.5?counter.w:counter.d;
    const point=(u,y,v)=>[counter.x+a*u-b*v,y,counter.z+b*u+a*v];
    const back=depth/2-.025;
    const box=(target,u,y,v,w,h,d,color)=>target.box(w,h,d,...point(u,y,v),hex(color),0,-counter.rot);
    box(m,0,2.22,back,3.5,.53,.09,0x31535d);
    box(m,0,1.95,back,3.50,.04,.10,0x795541);
    for (const u of [-1.08,0,1.08]) {
      box(m,u,1.78,back,.88,.28,.045,0x242a32);
      box(glow,u,1.78,back-.027,.78,.214,.021,0x7e7775);
      for (let i=0;i<4;i++) box(glow,u+(i-.5)*.147,1.785-.039*(i%2),back-.041,.112,.023,.011,0xd3ba9c);
    }
  }
  // Framed screen art and wall trim follow existing solid lobby wall runs.
  for (const [x0,z0,x1,z1] of layout.walls) {
    const length=Math.hypot(x1-x0,z1-z0);
    if (length<3) continue;
    const tx=(x1-x0)/length, tz=(z1-z0)/length;
    const yAngle=-Math.atan2(tz,tx);
    for (const side of [-1,1]) {
      const nx=-tz*side, nz=tx*side;
      if (!contains((x0+x1)/2+nx*.14,(z0+z1)/2+nz*.14)) continue;
      const box=(u,y,w,h,offset,color)=>m.box(w,h,.031,x0+tx*u+nx*offset,y,z0+tz*u+nz*offset,hex(color),0,yAngle);
      box(length/2,.13,length,.055,.093,0xa88b70);
      const frames=Math.min(4,Math.floor(length/4.3));
      for(let i=0;i<frames;i++) {
        const u=length*(i+.5)/frames;
        if (counter && Math.hypot(x0+tx*u-counter.x,z0+tz*u-counter.z)<2.35) continue;
        box(u,1.62,.63,.88,.112,0x2d292b);
        box(u,1.62,.54,.78,.135,[0x34424f,0x814c48,0x586865][i%3]);
        box(u,1.53,.38,.095,.156,0xc7a484);
        box(u,1.41,.22,.031,.156,0xe5d2b4);
      }
    }
  }
}

export function venueWallDetails(m, glow, layout, hex) {
  if (layout.profile === FAST_LANE) {
    fastLaneRoomDetails(m,glow,layout,hex);
    fastLaneScoring(m,glow,layout.props.filter(prop => prop.kind === 'bowling-lane'),hex);
    return;
  }
  if (venueFinish(layout) === SUPERCENTER) {
    const front = layout.rooms[0];
    const z = front.z-front.d/2+.11, navy = hex(0x12487b);
    for (let i=0; i<9; i++) {
      const x = front.x-front.w/2+3.4+i*3;
      m.box(2.93,1.32,.042,x,1.27,z,hex(0x344759));
      for (const dx of [-1.48,0,1.48]) m.box(.049,1.45,.078,x+dx,1.27,z,hex(0xa6b6c1));
      m.box(3,.24,.084,x,2.05,z,navy);
      m.box(3,.13,.083,x,.54,z,navy);
      m.box(3,.038,.084,x,1.06,z,hex(0xbcc5c5));
    }
  }
  fittedRoomDetails(m,glow,layout,hex);
  if (venueFinish(layout) === BOWLING) laneArtwork(m,glow,layout,hex);
  if (venueFinish(layout) === CINEMA) {
    cinemaPanels(m,layout,hex);
    cinemaLobby(m,glow,layout,hex);
  }
}

function coffeeCounter(m, L, D, h, hex) {
  const timber = hex(0x886449), top = hex(0x322f2a), panel = hex(0x292c2b);
  m.box(L,h-.085,D-.022,0,(h-.085)/2,0,timber);
  m.box(L,.084,D,0,h-.042,0,top);
  for(let i=0;i<5;i++) {
    const shade=hex([0x5e706d,0x926744,0x55584d,0x7e5b48,0x8b7150][i]);
    m.box(L*.97,(h-.18)/5,.028,0,.068+(h-.15)*(i+.5)/5,-D*.49,shade);
  }
  // Chalk menu and counter samples. The photographed graphics are not used as textures.
  const width=Math.min(1.82,L*.79), z=D/2-.05;
  m.box(width+.08,.70,.065,0,h+.64,z,timber);
  m.box(width,.62,.032,0,h+.64,z-.045,panel);
  for (const x of [-width*.29,width*.28]) {
    m.box(width*.29,.03,.012,x,h+.84,z-.068,hex(0xb99775));
    for(let i=0; i<4; i++) m.box(width*(.24+(i%2)*.075),.012,.012,x,h+.73-i*.093,z-.068,hex(0xc6c5b1));
  }
  for(let i=0;i<3;i++) {
    const x=L*.33-.107*i, color=hex([0xb09565,0x906e4c,0xad885b][i]);
    m.beam([x,h,-.03],[x,h+.17,-.03],.04,.037,color,8);
    m.beam([x,h+.17,-.03],[x,h+.19,-.03],.023,.025,top,8);
  }
}

function golfMerchandise(m, L, D, h, hex) {
  const frame = hex(0x716459), oak = hex(0x987b5b), rail = hex(0xacaca2);
  m.box(L,.065,D,0,.034,0,oak);
  m.box(L,.044,D,0,h*.30,0,oak);
  for (const x of [-L*.455,L*.455]) m.box(.061,h,.077,x,h/2,0,frame);
  m.box(L,.051,D*.90,0,h-.026,0,oak);
  m.box(L-.14,.041,.047,0,h*.865,0,rail);
  const swatches = [0x435975,0x748579,0xb5afa3,0x743c43,0x57545e].map(hex);
  for (let i=0; i<7; i++) {
    const x = L*((i+.5)/7-.50);
    const cloth = swatches[(i*3)%swatches.length];
    m.beam([x,h*.857,0],[x,h*.77,0],.013,.015,frame,6);
    m.box(.15,h*.29,D*.36,x,h*.625,0,cloth);
    m.box(.16,h*.103,D*.49,x,h*.735,0,cloth);
    m.box(.094,.040,D*.30,x,h*.804,0,cloth);
    const carton=hex(i%2 ? 0xe0decc : 0xab9d84);
    m.box(.15,.077,D*.55,x,h*.30+.061,-D*.12,carton);
    m.box(.12,.018,.014,x,h*.30+.066,-D*.402,swatches[(i+1)%swatches.length]);
  }
}

export function venueProp(m, layout, prop, L, D, h, hex) {
  const finish = venueFinish(layout);
  if (layout.profile === FAST_LANE && prop.kind === 'bar') {
    const room = layout.rooms.find(r => r.name === 'sports grill');
    if (room && Math.abs(prop.x - room.x) < room.w / 2 && Math.abs(prop.z - room.z) < room.d / 2) {
      fastLaneBar(m,L,D,hex);
      return true;
    }
  }
  if (fittedProp(m,layout,prop,L,D,h,hex)) return true;
  if (finish === SUPERCENTER && supercenterProp(m, prop, L, D, h, hex)) return true;
  if (finish === PARK_CENTER_FINISH && parkCenterProp(m,layout,prop,L,D,h,hex)) return true;
  if (finish === GREEN_HILLS && prop.kind === 'golf-merchandise-rack') {
    golfMerchandise(m,L,D,h,hex);
    return true;
  }
  if (finish === GREEN_HILLS && prop.kind === 'rack') return clubhouseProp(m,prop,L,D,h,Math.round(prop.x+50),hex);
  if (finish === COFFEEHOUSE && prop.kind === 'bar') {
    coffeeCounter(m,L,D,h,hex);
    return true;
  }
  if (finish !== CINEMA) return false;
  if (prop.kind === 'seat-row') {
    const count = Math.max(1, Math.floor(L/.71)), width = L/count;
    const leather = hex(0x352d2c), seam = hex(0x4a3c37), arm = hex(0x2a2425);
    for (let i=0;i<count;i++) {
      const x=L*((i+.5)/count-.5);
      m.box(width-.07,.27,D*.67,x,.23,.025,arm);
      m.box(width-.10,.125,D*.83,x,.46,-.016,leather);
      m.box(width-.12,h-.43,.16,x,(h+.43)/2,D*.30,leather,-.12);
      m.box(width-.14,.14,.18,x,h-.092,D*.32,seam,-.12);
      m.box(width-.11,.09,D*.66,x,.335,-D*.22,seam,-.14);
      m.box(.084,.10,D*.71,x+width/2-.047,.61,0,arm);
      m.beam([x+width/2-.047,.662,-D*.22],[x+width/2-.047,.67,-D*.22],.032,.033,hex(0x5e514c),9);
    }
    return true;
  }
  if (prop.kind === 'counter') {
    const metal=hex(0x989a96), graphite=hex(0x48464b), trim=hex(0x354e58);
    m.box(L,h-.076,D-.036,0,(h-.076)/2,.012,graphite);
    m.box(L,.075,D,0,h-.037,0,metal);
    for (const side of [-1,1]) m.box(L*.23,h*.75,.019,side*L*.30,h*.42,-D*.49,trim);
    const c=Math.min(.66,L*.3), top=h+.54;
    m.box(c,.055,.34,0,top,.015,metal);
    m.box(c,.29,.055,0,h+.158,-.013,hex(0xc7ac70));
    m.box(c,.43,.023,0,h+.3,.18,hex(0xeee2b7));
    for (const side of [-1,1]) for (const z of [-.155,.18]) m.box(.034,.51,.034,side*c/2,h+.275,z,metal);
    m.box(.38,.204,.039,L*.34,h+.13,.019,graphite);
    return true;
  }
  return false;
}

export function venueCeilingRoom(m, layout, room, y, hex, panel) {
  const finish = venueFinish(layout);
  if (fittedCeiling(m,layout,room,y,hex,panel)) return;
  const retail = finish === PARK_CENTER_FINISH;
  if (retail && !['furniture showroom', 'formalwear boutique', 'shoe shop'].includes(room.name)) return;
  const theatre = finish === CINEMA, auditorium = room.name.startsWith('auditorium');
  const grill = finish === BOWLING && room.name === 'sports grill';
  const boutique = retail && room.name === 'formalwear boutique';
  const dark = theatre && auditorium;
  const x0=room.x-room.w/2, z0=room.z-room.d/2;
  if (finish === SUPERCENTER) {
    const edge = y+1.58;
    const plaster = hex(0xd7d9d5), zinc = hex(0xa7acac);
    panel(m,[x0,edge,z0],[room.w,0,0],[0,0,room.d],hex(0xafb8b7),[0,-1,0],[.38,2.8],
      (i,j,c) => c.map(v => v*(.9+(i%2)*.08)));
    for (const x of [x0,x0+room.w]) m.box(.11,1.64,room.d,x,y+.76,room.z,plaster);
    for (const z of [z0,z0+room.d]) m.box(room.w,1.64,.11,room.x,y+.76,z,plaster);
    for (let z=z0+.55; z<z0+room.d; z+=2.6) {
      m.box(room.w,.091,.079,room.x,edge-.57,z,zinc);
      for (let i=0; i<room.w-1; i++) {
        m.beam([x0+i,edge-(i%2 ? .57 : .04),z],[x0+i+1,edge-(i%2 ? .04 : .57),z],.032,.032,plaster,4);
      }
    }
    for (let x=x0+1.5; x<x0+room.w; x+=3.15) {
      m.box(.18,.058,room.d-.42,x,edge-.65,room.z,zinc);
      for (let z=z0+1.35; z<z0+room.d-1; z+=2.66) m.box(.138,.027,2.46,x,edge-.69,z,hex(0xfffdf0));
    }
    return;
  }
  const ceiling = hex(dark ? 0x332b27 : theatre ? 0x867568 : 0xcec5b2);
  const fixture = hex(dark ? 0x8e724f : theatre ? 0xf2d8ae : 0xf3ebd7);
  panel(m,[x0,y,z0],[room.w,0,0],[0,0,room.d],ceiling,[0,-1,0],retail ? .62 : [1.22,.62],
    (i,j,c)=>c.map(v=>v*(.96+((i+j)%3)*.015)));
  if(dark) return;
  const dx = Math.max(1, Math.floor(room.w/(grill ? 2.7 : 4.2)));
  const dz = Math.max(1, Math.floor(room.d/(grill ? 2.7 : 3.6)));
  for (let i=0;i<dx;i++) for (let j=0;j<dz;j++) {
    const x=x0+room.w*(i+.5)/dx, z=z0+room.d*(j+.5)/dz;
    if(theatre || grill) m.beam([x,y-.028,z],[x,y,z],.086,.101,fixture,10);
    else m.box(boutique ? 1.40 : 1.16,.036,retail && !boutique ? .52 : .23,x,y-.020,z,fixture);
  }
}

// Desktop retail reference "Walmart Supercenter — Main sales floor". Shelves
// and register furniture are merged into the same lit mesh as the room.
function supercenterProp(m, prop, L, D, h, hex) {
  const zinc = hex(0xaab4bd), dark = hex(0x323b45), light = hex(0xe3e5df);
  if (prop.checkout) {
    m.box(L-.1,h-.12,D-.1,0,(h-.12)*.5,0,dark);
    m.box(L,.12,D,0,h-.06,0,zinc);
    m.box(L*.64,.016,D-.11,-L*.142,h+.008,0,hex(0x181c23));
    m.box(L*.14,.014,D*.46,L*.247,h+.01,.01,hex(0x334753));
    m.box(L*.11,.015,.018,L*.247,h+.018,.01,hex(0xd64437));
    m.box(.1,.41,.08,L*.34,h+.18,.12,dark);
    m.box(.43,.31,.095,L*.34,h+.36,.06,dark);
    m.box(.389,.261,.01,L*.34,h+.36,.005,hex(0x68a6cd));
    for (const y of [h+.40,h+.43]) m.box(.24,.015,.012,L*.34,y,-.007,light);
    for (const side of [-1,1]) {
      m.box(L-.14,.068,.019,0,.74,side*(D*.5-.046),hex(0x1b598a));
      m.box(.45,.18,.018,-.5,.46,side*(D*.5-.046),hex(0xc9c6bc));
    }
    m.box(.045,1.41,.045,L*.45,h+.66,D*.38,zinc);
    m.box(.45,.44,.07,L*.45,2.16,D*.38,hex(0xc83c40));
    const y = 2.16, x = L*.45, z = D*.38;
    const segments = ['bc','abged','abgcd','fgbc','afgcd','afgecd'][prop.checkout-1];
    for (const side of [-1,1]) {
      for (const [i,letter] of ['a','g','d'].entries()) {
        if (segments.includes(letter)) m.box(.16,.027,.012,x,y+.145*(1-i),z+side*.04,light);
      }
      for (const [i,letter] of ['b','c','f','e'].entries()) {
        if (segments.includes(letter)) m.box(.028,.145,.012,x+side*(i<2 ? .08 : -.08),y+(i%2 ? -.072 : .072),z+side*.04,light);
      }
    }
    return true;
  }
  if (!prop.aisle) return false;
  const labels = [0xcad7e3,0x5baf8e,0xc34735,0xf4c654,0x6283ad,0xc87944,0xd9dfb8].map(hex);
  m.box(L,h,.055,0,h/2,0,zinc);
  for (let i = 0; i <= 4; i++) {
    const y = .11+i*(h-.15)/4;
    m.box(L,.052,D,0,y,0,light);
    if (i === 4) continue;
    for (let j = 0; j < 14; j++) {
      const x = (j-6.5)*L/14, n = Math.floor(j/2)+i*3+prop.aisle;
      const height = .207+(n%3)*.044;
      if (n%6 === 4) {
        for (const side of [-1,1]) {
          const z = side*(D/2-.154);
          m.beam([x,y+.03,z],[x,y+.236,z],.097,.083,labels[n%labels.length],8);
          m.beam([x,y+.236,z],[x,y+.269,z],.083,.043,labels[n%labels.length],8);
          m.beam([x,y+.269,z],[x,y+.302,z],.043,.043,light,8);
        }
        continue;
      }
      m.box(L/14-.019,height,D-.13,x,y+.026+height/2,0,labels[n%labels.length]);
      for (const side of [-1,1]) {
        const z = side*(D-.12)/2;
        m.box(.194,.047,.012,x,y+height*.77,z,light);
        m.box(.155,.014,.012,x,y+height*.52,z,dark);
        if (j%2) m.box(.092,.045,.014,x,y,side*D/2,hex(0xf7d577));
      }
    }
  }
  return true;
}
