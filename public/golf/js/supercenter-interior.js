// Graves Street. Original geometry and pack graphics based on the sales
// floor, party aisle, pharmacy and photo counter in the Desktop references.
// The playable building is condensed. Keep displays on the stock collision
// footprints and leave the pickup route and cross aisles unobstructed.
import * as THREE from 'three';

const names = ['Breakfast','Wellness','Party supplies','Nutrition','Snacks','Baking','Beverages','Household'];
const assortments = [
  ['Harvest','Crunch','Oats','Honey'], ['Care','Relief','Daily','Essentials'],
  ['Confetti','Party!','Sparkle','Fiesta'], ['Vitamin C','Daily','Calcium','Minerals'],
  ['Crisps','Sea salt','Pretzels','Chips'], ['Flour','Cake Mix','Vanilla','Cocoa'],
  ['Citrus','Tea','Berry','Lemon'], ['Fresh','Ultra','Soft','Clean'],
];
const tones = ['#00858a','#e44e31','#2f68a0','#fdc333','#ac2742','#288364','#754995','#dd7825'];
const blue = '#13569c', ink = '#253a4b', gold = '#f7bc39', white = '#fafaf4';

// One canvas and one static draw for all the unique packages, price labels,
// department signs and kiosk screens. No external images or web fonts.
class Printing {
  constructor() {
    this.positions = [];
    this.uv = [];
    this.cells = new Map();
    if (typeof document === 'undefined') return;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = 2048;
    this.ctx = this.canvas.getContext('2d');
  }

  cell(key, paint) {
    if (this.cells.has(key)) return this.cells.get(key);
    const i = this.cells.size;
    if (i >= 128) throw new Error('Store print atlas full');
    const x = i%8*256, y = Math.floor(i/8)*128;
    const uv = [(x+2)/2048,1-(y+126)/2048,(x+254)/2048,1-(y+2)/2048];
    this.cells.set(key,uv);
    const c = this.ctx;
    if (c) {
      c.save();
      c.translate(x,y);
      c.beginPath(); c.rect(0,0,256,128); c.clip();
      const fill = (color,x=0,y=0,w=256,h=128) => { c.fillStyle=color; c.fillRect(x,y,w,h); };
      const text = (word,size,y,color=white,x=128,w=234) => {
        c.fillStyle=color;
        c.font='bold '+size+'px Arial,sans-serif';
        c.textAlign='center'; c.textBaseline='middle';
        c.fillText(word,x,y,w);
      };
      paint(fill,text,c);
      c.restore();
    }
    return uv;
  }

  face(prop,x,y,z,w,h,side,key,paint,tilt=0) {
    const a = Math.cos(prop.rot || 0), b = Math.sin(prop.rot || 0);
    const [l,d,r,t] = this.cell(key,paint);
    for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
      const X=x+u*w*.5*side, Z=z+v*tilt;
      this.positions.push(prop.x+a*X-b*Z,y+v*h*.5,prop.z+b*X+a*Z);
      this.uv.push(u<0 ? l : r, v<0 ? d : t);
    }
  }

  build(group) {
    if (!this.ctx || !this.positions.length) return;
    const map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    const mesh = new THREE.Mesh(g,new THREE.MeshBasicMaterial({map,toneMapped:false,alphaTest:.45,color:0xf3f3f1}));
    mesh.name = 'Graves Street · shelf labels and department signs';
    mesh.userData.ownedTexture = map;
    group.add(mesh);
  }
}

function packaging(aisle,n,tone) {
  return (fill,text,c) => {
    const name=assortments[aisle-1][n];
    fill(tone);
    for(let i=0;i<6;i++)fill('#ffffff11',i*51,0,19,128);
    if (aisle === 2 || aisle === 4) {
      fill(white,0,26,256,86);
      text('EVERYDAY',18,15);
      text(name,31,52,ink);
      fill(tone,24,73,208,5); fill('#a6afb6',27,85,143,5); fill('#a6afb6',27,94,104,4);
    } else {
      fill(n%2 ? '#f9efc7' : white,0,12,256,31);
      text(name,31,30,ink);
      const party=aisle===3;
      for (let i=0;i<(party ? 8 : 3);i++) {
        const a=i*2.41;
        c.fillStyle=[gold,white,'#ed8242','#95cfce'][i%4];
        c.beginPath();
        c.ellipse(128+Math.sin(a)*(party?71:38),76+Math.cos(a)*16,party?16:34,party?9:15,a*.12,0,Math.PI*2);
        c.fill();
      }
      if(party) {
        for(let k=0;k<9;k++) fill(white,9+k*28,45+Math.sin(k*n*1.7)*18+28,5,3);
        fill('#ffffff31',27,0,13,128);
        fill('#ffffff24',210,0,24,128);
      } else {
        fill(white,8,79,47,23); text('NEW',13,91,ink,32,40);
      }
      fill(ink,0,108,256,20);
      text(party?'CELEBRATE':'ORIGINAL',14,118);
    }
  };
}

function tag(n) {
  return (fill,text)=>{
    fill('#f8d257'); fill('#ed6b27',0,0,48,128);
    text('$'+(1+n%7)+'.'+(n%2?'98':'47'),76,67,ink,149,181);
  };
}

function kiosk(fill,text) {
  fill('#e4edf0');
  fill('#343c5b',0,0,256,17);
  text('PHOTO   •   PRINTS',12,9);
  for (let i=0;i<3;i++) {
    const x=10+i*82;
    fill(white,x,26,71,69);
    fill(['#95c7e9','#faac85','#74acc4'][i],x+4,30,63,52);
    fill(['#649267','#96545a','#357c88'][i],x+4,59,63,23);
    fill(gold,x+12,36,11,10); fill(white,x+27,52,19,15);
    fill(ink,x+32,59,7,8);
  }
  fill('#715590',151,106,92,15);
  text('GET STARTED',9,114,white,197,80);
}

function screen(m,p,print,x,y,z,hex) {
  m.box(.054,.26,.072,x,y+.12,z,hex(0x24262a));
  m.box(.35,.226,.056,x,y+.285,z,hex(0x2c3037));
  print.face(p,x,y+.285,z-.03,.314,.194,-1,'register',(fill,text)=>{
    fill('#1a506a'); text('Welcome',32,33);
    fill(white,26,57,169,6);fill(white,26,72,139,6);fill(gold,165,94,62,15);
  });
}

function shelf(m,p,L,D,h,print,hex) {
  const aisle=p.aisle, party=aisle===3;
  const ivory=hex(0xe8e1cc), zinc=hex(0x9b9da0), charcoal=hex(0x3a3b40);
  m.box(L,.119,D-.07,0,.06,0,charcoal);
  m.box(L,h,.037,0,h/2,0,ivory);
  for (let i=-2;i<=2;i++) m.box(.036,h,.094,i*(L-.039)/4,h/2,0,zinc);
  const shelfHeight = (h-.14)/5;
  for (let i=0;i<=5;i++) {
    const y=.134+i*shelfHeight;
    const pegs=party && i>=2 && i<=4;
    if (!pegs) m.box(L-.082,.038,D-.009,0,y,0,ivory);
    for (const s of [-1,1]) {
      if (!pegs) m.box(L-.083,.053,.022,0,y-.012,s*(D/2-.009),charcoal);
      if (pegs) m.box(L,.026,.033,0,y+.277,s*.044,zinc);
      const count = party ? 14 : 16;
      for (let j=0;j<count;j++) {
        const x=(j+.5-count/2)*(L-.04)/count;
        const n=(Math.floor(j/3)+i*3+aisle+(s>0 ? 1 : 0))%4;
        const tone=tones[(n*3+aisle)%tones.length];
        const w=(L-.04)/count-.015, H=(i===5?.185:.211)+.021*n;
        const depth=.35-.015*((i+j)%4);
        const key='pack'+aisle+'/'+n;
        const shade=hex(parseInt(tone.slice(1),16));
        const edge = D*.5-.058-.018*((i+j)%3);
        if (pegs) {
          m.beam([x,y+.277,s*.026],[x,y+.277,s*.395],.006,.006,zinc,4);
          m.box(w,.223,.08,x,y+.147,s*(edge-.04),shade,.028*s);
          m.box(w*.88,.21,.059,x,y+.154,s*(edge-.122),shade);
          m.box(.011,.041,.068,x,y+.268,s*.368,zinc);
          m.box(w*.97,.03,.071,x,y+.269,s*(edge-.039),charcoal);
          print.face(p,x,y+.15,s*(edge+.006),w*.936,.203,s,key,packaging(aisle,n,tone));
        } else if (party && i===0) {
          // Stacked paper plates in shallow printed sleeves.
          for (let k=0;k<3;k++) {
            const y0=y+.019+k*.046;
            m.beam([x,y0,s*.302],[x,y0+.038,s*.302],.105,.12,k===1 ? ivory : shade,9);
          }
        } else if ((aisle===7 || aisle===4) && i<4 && n===1) {
          const Z=s*(edge-.088);
          m.beam([x,y+.02,Z],[x,y+.209,Z],.093,.089,shade,8);
          m.beam([x,y+.21,Z],[x,y+.254,Z],.089,.046,ivory,8);
          m.beam([x,y+.255,Z],[x,y+.288,Z],.046,.046,charcoal,8);
        } else {
          m.box(w,H,depth,x,y+.019+H/2,s*(edge-depth/2),shade);
          print.face(p,x,y+.019+H/2,s*(edge+.002),w-.008,H-.005,s,key,packaging(aisle,n,tone));
        }
        if (j%2===0) {
          const ty=pegs ? y+.266 : y-.014, tz=pegs ? .411 : D*.5+.006;
          m.box(.086,.045,.013,x,ty,s*tz,ivory);
          print.face(p,x,ty,s*(tz+.008),.083,.04,s,'price'+n,tag(n));
        }
      }
    }
  }
  // End frames with aisle numbers and a layered retail display.
  for (const side of [-1,1]) {
    const edge=side*(L*.5-.02);
    m.box(.04,1.81,D+.002,edge,.907,0,ivory);
    for (const y of [.18,.55,.92,1.29]) {
      m.box(.044,.041,D+.006,edge,y,0,charcoal);
      for (let i=-2;i<=2;i++) {
        const z=i*.177, shade=tones[(i+aisle+Math.round(y*7)+7)%8];
        m.box(.044,.285,.161,edge,y+.167,z,hex(parseInt(shade.slice(1),16)));
      }
    }
    const end={x:p.x+side*Math.cos(p.rot)*(L/2+.005),z:p.z+side*Math.sin(p.rot)*(L/2+.005),rot:p.rot-Math.PI/2};
    for(let j=0;j<4;j++) for(let i=-2;i<=2;i++){
      const n=(j+aisle)%4, tone=tones[(n*3+aisle)%tones.length];
      print.face(end,-i*.177,.347+j*.37,0,.151,.265,side,'pack'+aisle+'/'+n,packaging(aisle,n,tone));
      if(i%2===0) print.face(end,-i*.177,.18+j*.37,.001*side,.082,.035,side,'price'+n,tag(n));
    }
    print.face(end,0,1.703,0,.93,.16,side,'aisle'+aisle,(fill,text)=>{
      fill(blue); fill('#f3b446',0,0,45,128);
      text(String(aisle),76,68,ink,23,36);text(names[aisle-1],54,68,white,149,188);
    });
  }
  if (party) {
    // Crimped five-point foil balloons. The pointed silhouette and
    // alternating facets make them readable from the next cross aisle.
    for (let i=0;i<4;i++) {
      const x=-L*.41+i*.415, y=2.285+.108*Math.sin(i*2.4), z=.051*Math.cos(i);
      m.beam([x-.045,1.77,0],[x,y,z],.006,.004,zinc,4);
      const pt=k=>{
        const r=k%2?.141:.268, a=k*Math.PI/5+i*.125;
        return [x+r*Math.sin(a),y+r*Math.cos(a),z];
      };
      const col=hex([0xecad21,0x139fc5,0x9a3489,0xe54b56][i]);
      for(let k=0;k<10;k++) for(const s of [-1,1]) m.tri(pt(k),pt(k+1),[x,y,z+s*.092],col,[0,0,s]);
    }
  }
}

function pharmacy(m,p,L,D,print,hex) {
  const oak=hex(0xc4a477), white=hex(0xe7e8df), steel=hex(0x727479), kick=hex(0x262629);
  const z=-D*.5+.16;
  m.box(L,.128,.3,0,.07,z,kick);
  m.box(L,.775,.284,0,.51,z,oak);
  m.box(L,.051,.317,0,.923,z,white);
  m.box(L-.01,.035,.031,0,.826,z-.14,steel);
  m.box(L,1.217,.034,0,1.517,D*.45,steel);
  // Cubbies and two-deep rows of hanging white order bags.
  for (let i=0;i<5;i++) {
    const y=1.142+i*.185;
    m.box(L,.023,.172,0,y,.19,white);
    for(let j=0;j<17;j++) {
      const x=(j-8)*L/17, h=.087+.022*((i+j*7)%4);
      m.box(.081,h,.109,x,y+h*.5+.011,.181,j%4===0 ? oak : white);
      m.quad([x-.027,y+.048,.125],[x+.027,y+.048,.125],[x+.027,y+.076,.125],[x-.027,y+.076,.125],
        hex([0x698ba3,0xa29265,0x457671,0x91684b][(i+j)%4]),[0,0,-1]);
      m.box(.072,.018,.113,x,y+h+.014,.179,j%2 ? kick : steel);
    }
  }
  m.box(L,.018,.024,0,1.478,.064,steel);
  for(let j=0;j<18;j++) {
    const x=(j-8.5)*L/18, h=.28+.024*(j%4);
    m.box(.082,h,.088,x,1.469-h*.5,.054,j%2 ? white : hex(0xd4d5d1),0,.18*Math.sin(j));
    m.box(.059,.036,.013,x,1.369,.006,oak);
  }
  for(const s of [-1,1]) {
    m.box(.03,1.169,.062,s*(L*.5-.022),1.527,-.006,steel);
    m.box(.067,.91,.061,s*(L*.5-.051),.459,z,oak);
  }
  screen(m,p,print,.16,.947,z-.009,hex);
  m.box(.184,.034,.114,.429,.969,z-.079,kick);
  m.box(.18,.212,.06,-.49,1.051,z,kick);
  m.box(.19,.086,.119,-.49,1.135,z-.024,steel);
}

function photoDesk(m,p,L,D,print,hex) {
  const hull=hex(0xaca9a2), zinc=hex(0xd8d8d5), ink=hex(0x282b2b), chrome=hex(0x979ba0);
  m.box(L,.89,.29,0,.445,.151,hull);
  m.box(L,.048,.31,0,.9,.143,zinc);
  m.box(L,.04,.05,0,.633,-.004,chrome);
  m.box(L,1.29,.05,0,1.415,.262,ink);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*L/4;
    m.box(.552,.21,.022,x,.769,.002,zinc);
    m.box(.097,.033,.016,x,.797,-.014,ink);
    m.box(.526,.111,.261,x,.978,.139,ink);
    m.box(.27,.022,.022,x,.98,.009,chrome);
    m.box(.547,.349,.109,x,1.202,.131,zinc,.19);
    print.face(p,x,1.211,.072,.49,.28,-1,'kiosk',kiosk,.027);
    m.box(.374,.059,.081,x,.972,.034,i%3?ink:hex(0x10539a));
    print.face(p,x,1.628,.225,.524,.173,-1,'prints',(fill,text)=>{
      fill('#242425'); text('1-Hour Photo',46,43);text('Cards, Wall Decor',25,94);
    });
    m.box(.552,.24,.096,x,1.82,.208,chrome);
    print.face(p,x,1.831,.151,.502,.207,-1,'sample'+i,(fill,text,c)=>{
      fill(['#8cbcd3','#e1967f','#7399af','#af8aaf'][i]);
      c.fillStyle='#fff1cb'; c.beginPath(); c.arc(52+47*i,40,23,0,Math.PI*2); c.fill();
      for(let hill=0;hill<3;hill++){
        c.fillStyle=['#607686','#334b61','#153546'][hill];
        c.beginPath(); c.moveTo(0,128);
        for(let k=0;k<18;k++) c.lineTo(k*16,65+hill*19+Math.sin((i+2)*k*.163+hill)*17);
        c.lineTo(256,128);c.fill();
      }
    });
    // Chrome-framed stools tucked into the counter footprint.
    const z=-D/2+.151;
    m.beam([x,.553,z],[x,.643,z],.142,.145,ink,14);
    m.beam([x,.642,z],[x,.665,z],.147,.132,hull,14);
    for(let j=0;j<8;j++){
      const foot=(k,y,r)=>[x+r*Math.sin(k*Math.PI/4),y,z+r*Math.cos(k*Math.PI/4)];
      if(j%2===0)m.beam(foot(j,.013,.135),foot(j,.569,.097),.013,.012,chrome);
      m.beam(foot(j,.206,.115),foot(j+1,.206,.115),.009,.009,chrome,4);
    }
  }
  print.face(p,0,2.045,.215,L-.018,.212,-1,'photo',(fill,text)=>{
    fill('#222225'); text('PHOTO',77,65,white,128,122);
  });
}

function pharmacyArch(m,print,left,right,hex) {
  const centre=(left.x+right.x)/2, width=right.x-left.x+left.w;
  const g={x:centre,z:left.z,rot:0}, wall=hex(0xf2f3f1), blueTrim=hex(0x3465a4);
  const y=2.025, z=left.z-.28;
  // Shallow barrel arch and empty passage below it follow the two stock fixtures.
  const point=(t,d)=>[centre+(t-.5)*width,y+.262*Math.sin(Math.PI*t),z+d];
  for (let i=0;i<16;i++) {
    const a=i/16,b=(i+1)/16;
    const top=t=>[centre+(t-.5)*width,3.204,z];
    m.quad(point(a,0),top(a),top(b),point(b,0),wall,[0,0,-1]);
    m.quad(point(a,0),point(a,.538),point(b,.538),point(b,0),hex(0xc6c8c3),[0,-1,0]);
  }
  m.box(width,.091,.552,centre,3.211,z+.268,wall);
  m.box(width,.195,.162,centre,2.068,z+.392,blueTrim);
  print.face(g,0,2.718,-.288,2.52,.782,-1,'pharmacy',(fill,text,c)=>{
    c.shadowColor='#15151570'; c.shadowOffsetY=2; c.shadowBlur=1.5;
    // The store's own generic name and a plain pharmacy cross (no chain's wordmark or emblem).
    text('Graves St.',23,27,blue,63,77); text('Pharmacy',62,83,blue);
    fill('#2f8a57',103,19,24,8); fill('#2f8a57',111,11,8,24);
  });
  // The two fixtures are separated by a 30 cm join at the wall.
  // A staff divider occupies the existing wall line behind the join.
  m.box(.299,1.94,.017,centre,.97,left.z+.284,hex(0x686867));
  print.face(g,0,1.18,.269,.275,.249,-1,'staff',(fill,text)=>{
    fill('#b83735');text('STAFF',47,43);text('ONLY',43,91);
  });
  for(const [i,p] of [left,right].entries()){
    const title=i?'Drop off':'Pick up';
    print.face(p,0,2.057,.015,1.32,.165,-1,title,(fill,text)=>{fill(blue);text(title,74,66,white,128,164);});
    m.box(.232,.282,.025,p.x-.413,1.76,p.z+.052,hex(0xecede4));
    print.face(p,-.413,1.76,.037,.228,.267,-1,'service'+i,(fill,text,c)=>{
      fill('#ecede4'); c.fillStyle='#c83827'; c.beginPath(); c.ellipse(128,48,79,37,0,0,Math.PI*2);c.fill();
      text(i?'$10':'$4',38,48); text('Savings',22,103,blue);
    });
    // Desk notices and inset rails below the pass-through.
    print.face(p,0,.731,-.287,.582,.124,-1,'notice',(fill,text)=>{
      fill('#405d87'); text('Pharmacy services',49,64);
    });
  }
}

export class Supercenter {
  constructor(layout) {
    this.print = new Printing();
    this.layout = layout;
    const main=layout.rooms.find(r=>r.name==='market aisles');
    if (!main) return;
    const back=layout.props.filter(p=>p.z>main.z && p.z<main.z+main.d*.5 && !p.rot);
    const racks=back.filter(p=>p.kind==='rack' && p.x<main.x).sort((a,b)=>a.x-b.x);
    if (racks.length===2 && Math.abs(racks[1].x-racks[0].x-2.1)<.01) this.pharmacy=racks;
    this.photo = back.find(p=>p.kind==='counter' && p.w>=2.39 && p.d>=.59);
  }

  prop(m,p,L,D,h,hex) {
    if (p.aisle) shelf(m,p,L,D,h,this.print,hex);
    else if (this.pharmacy?.includes(p)) pharmacy(m,p,L,D,this.print,hex);
    else if (p===this.photo) photoDesk(m,p,L,D,this.print,hex);
    else return false;
    return true;
  }

  *finish(m,group,hex) {
    if (this.pharmacy) pharmacyArch(m,this.print,...this.pharmacy,hex);
    for(const p of this.layout.props) if (p.checkout) {
      yield;
      const x=p.w*.45, z=p.d*.38;
      m.box(.594,.614,.065,p.x+x,2.486,p.z+z,hex(0xa52339));
      for (const side of [-1,1]) {
        this.print.face(p,x,2.486,z+side*.036,.578,.6,side,'checkout'+p.checkout,(fill,text)=>{
          fill('#c42142');
          if (p.checkout<=2) {fill('#2b2932',13,9,230,29);text('Cards only',17,24);}
          text(String(p.checkout),84,84,white,59,77);
        });
      }
      // Card terminal, receipt printer and bagging rack.
      m.box(.094,.199,.127,p.x+.317,1.016,p.z-.287,hex(0x282b30));
      m.box(.134,.141,.062,p.x+.317,1.145,p.z-.292,hex(0x1c2021),-.39);
      m.box(.104,.059,.014,p.x+.317,1.164,p.z-.342,hex(0x678fa5),-.39);
      m.box(.145,.122,.189,p.x+.822,.991,p.z-.169,hex(0x3e4148));
      m.box(.099,.115,.007,p.x+.824,1.102,p.z-.161,hex(0xf1eadf),-.145);
      for(const dx of [-.912,-.59])m.box(.014,.204,.017,p.x+dx,1.019,p.z-.241,hex(0xbac0bd));
      for(let k=0;k<4;k++){
        m.box(.245,.147,.016,p.x-.751,1.013,p.z-.251-.021*k,hex(k%2 ? 0xecf1ef : 0xc4cece),-.08,.06*k);
      }
      // Gum and candy shelves next to each conveyor.
      m.box(.651,.525,.022,p.x-.573,1.174,p.z+.32,hex(0x35383b));
      for (const side of [-1,1]) {
        m.box(.024,.509,.151,p.x-.573+.321*side,1.173,p.z+.245,hex(0x3d4042));
      }
      for(let i=0;i<3;i++){
        const y=1.019+i*.141;
        m.box(.651,.017,.14,p.x-.573,y,p.z+.245,hex(0x35383b));
        for(let j=0;j<6;j++) {
          const n=(i+j)%4, dx=-.842+j*.106, tone=tones[n];
          m.box(.083,.105,.109,p.x+dx,y+.061,p.z+.241,hex(parseInt(tone.slice(1),16)));
          this.print.face(p,dx,y+.061,.184,.079,.098,-1,'bars'+n,packaging(5,n,tone));
        }
      }
    }
    yield;
    this.print.build(group);
  }
}

// Warm sealed slab under the sales floor, timber and a short-pile mat
// at the service desks. Retain the camera cutaway of the public ceiling.
export function marketFloor(m,room,layout,hex,panel) {
  const x0=room.x-room.w/2, z0=room.z-room.d/2;
  const start=m.p.length;
  panel(m,[x0,.002,z0],[room.w,0,0],[0,0,room.d],hex(0xb08060),[0,1,0],.28);
  for(let i=start;i<m.p.length;i+=3) {
    const x=m.p[i], z=m.p[i+2];
    let shade=1;
    for (const prop of layout.props) {
      const u=Math.max(0,Math.abs(prop.x-x)-prop.w*.5), v=Math.max(0,Math.abs(prop.z-z)-prop.d*.5);
      if (u<.8 && v<.8) shade=Math.min(shade,.43+.57*Math.min(1,(u*u+v*v)/.49));
    }
    const light=.985+.045*Math.cos(2.04*x)+.033*Math.cos(2.37*z);
    for(let k=0;k<3;k++) m.c[i+k]*=shade*light;
  }
  const seam=hex(0x86634a);
  for(let x=x0+3;x<x0+room.w-.1;x+=3) m.box(.009,.001,room.d,x,.003,room.z,seam);
  for(let z=z0+3;z<z0+room.d-.1;z+=3) m.box(room.w,.001,.009,room.x,.004,z,seam);
  const back=z0+room.d;
  for(let i=0;i<29;i++){
    const x=-5.96+i*.16;
    m.box(.159,.008,1.83,x,.006,back-.927,hex([0x9f7855,0x986d4c,0xa97c5a,0xa47957][(i*3)%4]));
  }
  m.box(2.96,.009,1.78,1.378,.006,back-.914,hex(0x635f59));
}

export function marketMaterial() {
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vMarket;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvMarket=position;');
    shader.fragmentShader='varying vec3 vMarket;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(vMarket.y>.03) {
        // Indirect fill from the pale ceiling above each bank of lights.
        float sky=.342+.044*cos(vMarket.x*2.04)+.035*cos(vMarket.z*2.37);
        outgoingLight+=diffuseColor.rgb*sky;
      }
      if(vMarket.y>.001 && vMarket.y<.012 && vMarket.z<1.59) {
        vec2 uv=vMarket.xz;
        float grain=fract(52.982*fract(dot(floor(uv*59.),vec2(.06711,.00584))));
        float cloud=.036*sin(uv.x*4.3+sin(uv.y*7.8))+.03*sin(uv.y*2.6-uv.x*3.4);
        outgoingLight*=1.+cloud+.048*(grain-.5);
        if(vMarket.y<.004) {
          vec3 direction=normalize(vMarket-cameraPosition);
          vec2 reflected=uv+direction.xz*4.21/max(.10,-direction.y);
          float strip=abs(fract((reflected.x+13.5)/3.15+.5)-.5);
          float light=exp(-strip*strip*46.)*(.62+.15*cos(2.37*reflected.y));
          outgoingLight+=vec3(.26,.28,.31)*light*(.78+.22*grain)*pow(1.-abs(direction.y),1.35);
        }
      }
      #include <opaque_fragment>
    `);
  };
  return mat;
}
