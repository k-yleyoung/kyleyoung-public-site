// Hand-modeled clubhouse finishes based on public room photographs. The game
// layout, exhibit art and pro shop displays are authored for CTA.
import { MULLIGANS } from './interiors.js';

export const CLUBHOUSE_ROOMS = {
  'dining room': { floor: [0x7a7370, 'carpet'], wall: 0xd4cabe, wainscot: 0x6d747d, windows: true, tray: true },
  [MULLIGANS]: { floor: [0x3e5147, 'carpet'], wall: 0xd3cdb7, wainscot: 0xa2764c, windows: true, fans: true },
  'pro shop': { floor: [0x67746a, 'carpet'], wall: 0xe0dacd, wainscot: 0x967554 },
  'locker room': { floor: [0xb8aba0, 'tile'], wall: 0xd9d2c0, wainscot: 0xbca484 },
  hall: { floor: [0x978978, 'carpet'], wall: 0xd4c8b7, wainscot: 0xe3ddd1 },
};

const OAK = 0xad7647, DARK_OAK = 0x785236, BRASS = 0xc5a173;
const WHITE = 0xe9e4d8, SEAT = 0x242424;

function chair(m, x, z, theta, padded, hex) {
  const a = Math.cos(theta), b = Math.sin(theta);
  const frame = hex(padded ? OAK : SEAT);
  const put = (w, h, d, u, y, v, c = frame) => m.box(w, h, d, x + a * u + b * v, y, z - b * u + a * v, c, 0, theta);
  put(.36, .072, .36, 0, .44, 0, hex(padded ? 0x898482 : 0x3a3534));
  for (const u of [-.15, .15]) {
    put(.033, .44, .033, u, .225, -.135);
    put(.037, .88, .037, u, .44, .15);
  }
  for (const y of [.63, .73, .83]) put(.29, .036, .035, 0, y, .15);
}

function table(m, banquet, variant, hex) {
  const r = banquet ? .74 : .50;
  const height = banquet ? .76 : .73;
  const legs = hex(0x332a26);
  m.beam([0, .055, 0], [0, height, 0], .07, .065, legs, 8);
  m.beam([0, .034, 0], [0, .071, 0], .31, .22, legs, 12);
  const linen = hex(banquet ? (variant % 4 ? 0xe8e0d3 : 0xb9b5a7) : OAK);
  const hem = banquet ? .29 : .69;
  m.beam([0, hem, 0], [0, height, 0], r * .95, r, linen, 24);
  if (banquet) {
    for (let i = 0; i < 24; i += 2) {
      const theta = i * Math.PI / 12;
      const x = Math.sin(theta), z = Math.cos(theta);
      m.beam([x*r*.951, hem + .014, z*r*.951], [x*r*1.001, height - .02, z*r*1.001], .007, .0035, linen.map(c=>c*.77), 4);
    }
  }
  const count = banquet ? 6 : 4;
  for (let i = 0; i < count; i++) {
    const angle = 2 * Math.PI * i / count;
    const x = Math.sin(angle), z = Math.cos(angle);
    chair(m, x * (r + .22), z * (r + .22), angle, !banquet, hex);
    const place = r * .71;
    m.beam([x * place, height + .005, z * place], [x * place, height + .018, z * place],
      .113, .118, hex(0xe7e1d6), 12);
    m.box(.038, .025, .07, x * place + .09 * z, height + .028, z * place - .09 * x, hex(banquet ? 0x615d58 : 0x8d4f38), 0, angle);
    m.beam([x * (place - .08) + .14*z, height, z * (place - .08) - .14*x],
      [x * (place - .08) + .14*z, height + .11, z * (place - .08) - .14*x], .023, .035, hex(0xb5c8cb), 6);
  }
  m.beam([0, height, 0], [0, height + .095, 0], .05, .035, hex(banquet ? BRASS : WHITE), 8);
}

export function clubhouseProp(m, prop, width, depth, height, variant, hex) {
  const oak = hex(OAK), dark = hex(DARK_OAK);
  switch (prop.kind) {
    case 'banquet-table':
    case 'lounge-table':
      table(m, prop.kind === 'banquet-table', variant, hex);
      return true;
    case 'folding-screen': {
      const lightOak = hex(0xc3935c), rattan = hex(0xb89a6a);
      const widthPerPanel = width/3;
      for (let i = 0; i < 3; i++) {
        const x = widthPerPanel*(i-1);
        const turn = i%2 ? -.37 : .37;
        const point=(u,y,v=0)=>[x+Math.cos(turn)*u+Math.sin(turn)*v,y,-Math.sin(turn)*u+Math.cos(turn)*v];
        const half=widthPerPanel*.47, shoulder=height-.23;
        m.box(widthPerPanel*.94,shoulder-.10,.035,x,(shoulder+.08)/2,0,rattan,0,turn);
        for(const side of [-1,1]) m.beam(point(side*half,0),point(side*half,shoulder),.022,.022,lightOak,6);
        m.beam(point(-half,.17),point(half,.17),.018,.018,lightOak,6);
        const peak=point(0,height-.028), left=point(-half,shoulder), right=point(half,shoulder);
        const left1=point(-half*.70,height-.085), right1=point(half*.70,height-.085);
        for(const [from,to] of [[left,left1],[left1,peak],[peak,right1],[right1,right]])
          m.beam(from,to,.021,.021,lightOak,6);
        m.tri(left,right,peak,rattan,[0,0,1]).tri(left,right,peak,rattan,[0,0,-1]);
        for(let j=1;j<8;j++){
          const v=widthPerPanel*(j/8-.5);
          m.beam(point(v,.20,-.022),point(v,shoulder-.02,-.022),.007,.007,lightOak,4);
        }
      }
      return true;
    }
    case 'bar': {
      const front = -depth * .42;
      m.box(width, height - .085, depth * .83, 0, (height - .085) / 2, .012, oak);
      m.box(width + .045, .064, depth, 0, height - .032, 0, dark);
      const panels = Math.round(width / .68);
      for (let i=0; i<panels; i++) {
        const x = width * ((i + .5) / panels - .5);
        m.box(width / panels - .10, height * .64, .037, x, height * .49, front, dark);
        m.box(width / panels - .16, height * .55, .02, x, height * .49, front - .024, oak);
      }
      m.beam([-width/2+.08,.22,-depth/2+.024],[width/2-.08,.22,-depth/2+.024],.025,.025,hex(BRASS),10);
      m.box(width * .96, .72, .19, 0, 1.63, depth/2 - .1, dark);
      m.box(width * .92, .57, .026, 0, 1.62, depth/2 - .203, hex(0x7a8578));
      for (const y of [1.33, 1.65, 1.99]) m.box(width * .94, .034, .25, 0, y, depth/2 - .11, oak);
      for (let i=0; i<Math.floor(width*4); i++) {
        const x=width * ((i + .6) / Math.floor(width*4) - .5);
        const y=i%3 ? 1.34 : 1.67;
        const z=depth/2-.215;
        const color=hex([0x674537,0x45604d,0x917347,0x9e937b][i%4]);
        m.beam([x,y,z],[x,y+.164+(i%4)*.016,z],.033,.024,color,6);
        m.box(.042,.047,.013,x,y+.065,z-.03,hex(0xc8b789));
      }
      return true;
    }
    case 'rack': {
      m.box(width, .15, depth, 0, .075, 0, dark);
      m.box(width, .087, .07, 0, height * .78, depth * .39, oak);
      const count = Math.max(2, Math.floor(width / .31));
      for (let i=0; i<count; i++) {
        const x = width*((i+.5)/count-.5);
        const bag = hex([0x374b42,0x515865,0x744739,0x3e4242][(i+variant)%4]);
        const z = -.02 + (i%2)*.071;
        m.beam([x,.13,z],[x,.94,z+.045],.127,.104,bag,8);
        m.beam([x-.035,.72,z],[x-.064,1.30,z+.09],.012,.009,hex(0xbab8ae),5);
        m.beam([x+.033,.66,z+.046],[x+.056,1.38,z+.098],.014,.009,hex(0x97968e),5);
        m.box(.08,.042,.052,x-.087,1.305,z+.106,hex(0x707875));
        m.box(.09,.045,.051,x+.048,1.381,z+.097,hex(0x7b7b72));
      }
      return true;
    }
    case 'counter':
      m.box(width-.08,height-.07,depth-.05,0,(height-.07)/2,0,oak);
      m.box(width,.07,depth,0,height-.035,0,hex(0x494942));
      m.box(width*.89,height*.62,.027,0,height*.45,-depth*.48,dark);
      m.box(width*.85,height*.56,.021,0,height*.45,-depth*.51,oak);
      m.box(.36,.036,.25,width*.28,height+.025,-.06,hex(0x282d2d));
      m.box(.31,.24,.043,width*.28,height+.185,.011,hex(0x414747),-.16);
      return true;
    case 'display-case': {
      m.box(width,.14,depth,0,.08,0,dark);
      m.box(width,.09,depth,0,height-.078,0,oak);
      m.box(width,.05,depth-.045,0,.36,0,oak);
      for (const x of [-width*.46,width*.46]) m.box(.09,height-.12,depth,x,height/2,0,dark);
      for (const y of [.403,height-.018]) for (let i=0;i<5;i++) {
        const x=width*((i+.5)/5-.5);
        const shade=hex([0xc7bfaa,0x606d65,0x4c6776,0x8f635b,0x9b927b][(i+variant)%5]);
        m.box(.254,.064,.30,x,y+.031,.02,shade);
        m.box(.238,.025,.275,x,y+.068,.019,shade.map(c=>c*.86));
      }
      return true;
    }
    case 'locker': {
      m.box(width,height,depth,0,height/2,0,dark);
      const n = Math.max(1, Math.round(width / .36));
      for (let i=0; i<n; i++) {
        const x = width*((i+.5)/n-.5);
        m.box(width/n-.028,height-.13,.023,x,height/2+.012,-depth/2,oak);
        m.box(.022,.12,.028,x+.09,height*.50,-depth/2-.014,hex(BRASS));
      }
      return true;
    }
    default: return false;
  }
}

/** Treat each visible wall face independently. Door gaps are already cut into layout.walls. */
export function clubhouseWallDetails(m, daylight, layout, wallThickness, hex) {
  const [W,D] = layout.size;
  for (const [x0,z0,x1,z1] of layout.walls) {
    const span = Math.hypot(x1-x0,z1-z0);
    if (span < .1) continue;
    const tx = (x1-x0)/span, tz = (z1-z0)/span;
    const outer = (Math.abs(Math.abs(x0)-W/2) < .022 && Math.abs(x0-x1) < .02)
      || (Math.abs(Math.abs(z0)-D/2) < .022 && Math.abs(z0-z1) < .02);
    for (const side of [-1,1]) {
      const nx = -tz * side, nz = tx * side;
      const cx = (x0+x1)/2 + nx*.21, cz = (z0+z1)/2 + nz*.21;
      const room = layout.rooms.find(r => Math.abs(cx-r.x)<r.w/2 && Math.abs(cz-r.z)<r.d/2);
      const finish = CLUBHOUSE_ROOMS[room?.name];
      if (!finish) continue;
      const angle = -Math.atan2(tz,tx);
      const box = (u,y,w,h,depth,offset,c) => m.box(w,h,depth,x0+tx*u+nx*offset,y,z0+tz*u+nz*offset,c,0,angle);
      const surface = wallThickness / 2 + .009;
      const white = hex(WHITE), trim = hex(finish.wainscot);
      const panelTrim = room.name === 'dining room' ? hex(0x9b9ca1) : white;
      box(span/2,1.78,span,1.55,.012,surface,hex(finish.wall));
      box(span/2,.53,span,1.04,.015,surface+.002,trim);
      box(span/2,1.02,span,.071,.066,surface+.018,trim);
      box(span/2,.07,span,.123,.032,surface+.018,trim);
      const frames = Math.floor(span / 1.22);
      for (let i=0; i<frames; i++) {
        const u=span*(i+.5)/frames, w=span/frames-.22;
        for (const y of [.23,.85]) box(u,y,w,.024,.025,surface+.02,panelTrim);
        for (const d of [-1,1]) box(u+d*w/2,.54,.024,.62,.025,surface+.02,panelTrim);
      }
      if (outer && finish.windows && span > 3.5) {
        const n=Math.max(1,Math.floor((span-1.3)/3.55));
        const panes=hex(0xc8dae1);
        for (let i=0; i<n; i++) {
          const u=span*(i+.5)/n;
          box(u,1.72,2.28,1.30,.064,surface+.039,white);
          const lightAt = (v, y) => [x0 + tx * v + nx * (surface+.097), y, z0 + tz * v + nz * (surface+.097)];
          daylight.quad(lightAt(u-1.06,1.21), lightAt(u+1.06,1.21),
            lightAt(u+1.06,2.24), lightAt(u-1.06,2.24), panes, [nx,0,nz]);
          for (const d of [-.53,0,.53]) box(u+d,1.70,.028,1.11,.034,surface+.10,white);
          for (const d of [-.32,.01,.35]) box(u,1.71+d,2.14,.029,.034,surface+.10,white);
          box(u,2.245,2.31,.25,.105,surface+.096,hex(0xbcae98));
          box(u,1.087,2.42,.052,.12,surface+.073,white);
        }
      } else if (span > 3 && (room.name === 'dining room' || room.name === MULLIGANS || room.name === 'hall')) {
        const n = Math.min(4,Math.floor(span/2.45));
        for (let i=0; i<n; i++) {
          const u=span*(i+.5)/n;
          const w=room.name===MULLIGANS ? .54 : .71;
          box(u,1.72,w,.55,.041,surface+.035,hex(room.name===MULLIGANS ? DARK_OAK : BRASS));
          box(u,1.72,w-.071,.475,.023,surface+.060,white);
          box(u,1.74,w-.178,.33,.024,surface+.076,hex(0x7e9698));
          box(u,1.625,w-.178,.113,.026,surface+.079,hex([0x57684d,0x7b8461,0x859070][i%3]));
        }
      }
    }
  }
}

export function clubhouseCeilingRoom(m, room, y, hex, panel) {
  const style = CLUBHOUSE_ROOMS[room.name];
  const white = hex(0xe2ddd0), beam = hex(0xb9ad99), light = hex(0xfff4dc);
  const x0=room.x-room.w/2, z0=room.z-room.d/2;
  const x1=x0+room.w, z1=z0+room.d;
  const slab = (x,z,w,d,h) => panel(m,[x,h,z],[w,0,0],[0,0,d],white,[0,-1,0],1.5,
    (i,j,c)=>c.map(v=>v*(.96+((i+j)%3)*.013)));
  if (style?.tray) {
    const inset=1.27, raise=.54;
    panel(m,[x0+inset,y+raise,z0+inset],[room.w-inset*2,0,0],[0,0,room.d-inset*2],
      hex(0xe2c5a5),[0,-1,0],2.8);
    for (const x of [x0,x1-inset]) slab(x,z0,inset,room.d,y);
    for (const z of [z0,z1-inset]) slab(x0+inset,z,room.w-inset*2,inset,y);
    for (const z of [z0+inset,z1-inset]) m.box(room.w-inset*2,raise,.09,room.x,y+raise/2,z,beam);
    for (const x of [x0+inset,x1-inset]) m.box(.09,raise,room.d-inset*2,x,y+raise/2,room.z,beam);
    for (const z of [z0+inset*.59,z1-inset*.59]) {
      for (let x=x0+1.3; x<x1-1; x+=2.6) m.beam([x,y-.034,z],[x,y,z],.101,.124,light,10);
    }
    for (const x of [x0+inset*.59,x1-inset*.59]) {
      for (let z=z0+2.5; z<z1-1.5; z+=2.45) m.beam([x,y-.034,z],[x,y,z],.101,.124,light,10);
    }
    const brass = hex(BRASS);
    for (const d of [-1,1]) {
      const x = room.x+d*room.w*.22, z = room.z;
      m.beam([x,y+.075,z],[x,y+raise,z],.036,.019,brass,10);
      m.beam([x,y+.075,z],[x,y+.15,z],.131,.094,brass,10);
      for (let i=0;i<6;i++) {
        const a=i*Math.PI/3, dx=Math.cos(a), dz=Math.sin(a);
        const arm=[x+dx*.31,y+.10,z+dz*.31];
        const candle=[x+dx*.39,y+.22,z+dz*.39];
        m.beam([x,y+.117,z],arm,.017,.012,brass,6).beam(arm,candle,.012,.013,brass,6);
        m.beam(candle,[candle[0],candle[1]+.084,candle[2]],.036,.026,light,6);
      }
    }
  } else {
    slab(x0,z0,room.w,room.d,y);
    const count = Math.max(1, Math.floor(room.w / 4));
    for (let i=0; i<count; i++) {
      const x=x0+room.w*(i+.5)/count;
      if (style?.fans) {
        m.beam([x,y-.22,room.z],[x,y,room.z],.053,.048,beam,10);
        m.beam([x,y-.33,room.z],[x,y-.22,room.z],.10,.18,light,10);
        for (let j=0; j<4; j++) {
          const a=j*Math.PI/2+.32;
          m.box(.49,.026,.135,x+Math.cos(a)*.39,y-.185,room.z+Math.sin(a)*.39,hex(DARK_OAK),0,-a);
        }
      } else {
        m.box(.95,.032,.40,x,y-.018,room.z,beam);
        m.box(.85,.014,.32,x,y-.040,room.z,light);
      }
    }
  }
}
