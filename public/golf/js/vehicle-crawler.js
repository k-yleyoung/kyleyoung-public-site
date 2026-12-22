// Ripsaw EV3-F4, a low tracked survey carrier. Coordinates in metres, nose at -Z.
// The moving belts are made once for the whole close fleet. The street and
// garage share the same panels, track path, links and wheel geometry.
import * as THREE from 'three';

const rubber = [.016,.019,.021], tread = [.039,.043,.047], graphite = [.054,.065,.073];
const steel = [.17,.188,.191], nickel = [.375,.392,.394], sand = [.698,.615,.415];
const orange = [.976,.265,.018], white = [.85,.872,.83], dark = [.011,.013,.016];
const LEFT = [-1,0,0], RIGHT = [1,0,0], FRONT = [0,0,-1], BACK = [0,0,1], UP = [0,1,0];
const TAU = Math.PI * 2;

function strip(m, x, y, z, width, height, tone, direction) {
  const a = width/2, b = height/2;
  m.quad([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],tone,direction);
}

// A chamfered perimeter, rather than a stack of rectangular boxes. Wider
// shoulders above the track guards taper to a glazed observation cabin.
function panelShell(m, rows, colors) {
  const ring = ([y,w,nose,tail,r]) => [
    [-w+r,y,nose],[w-r,y,nose],[w,y,nose+r],[w,y,tail-r],
    [w-r,y,tail],[-w+r,y,tail],[-w,y,tail-r],[-w,y,nose+r]
  ];
  const prev = rows.map(ring);
  for (let i=1;i<prev.length;i++) {
    const a = prev[i-1], b = prev[i];
    for (let j=0;j<8;j++) {
      const k = (j+1)%8;
      m.quad(a[j],b[j],b[k],a[k],colors[i-1]);
    }
  }
  for (const row of [prev[0],prev.at(-1)]) {
    for (let j=1;j<7;j++) m.tri(row[0],row[j],row[j+1],row === prev[0] ? graphite : colors.at(-1),
      row === prev[0] ? [0,-1,0] : UP);
  }
}

export function buildPioneer(m, close, c) {
  const {paint, glass, head, tail, reverse, stop} = c;
  // Recessed underbody, faceted shoulders and protective rubber rub rail.
  m.extrude([[-2.426,.632],[-1.776,.267],[1.866,.272],[2.403,.609],[2.315,.839],[-2.352,.833]],
    -.515,.515,graphite);
  panelShell(m, [[.776,.896,-2.383,2.404,.158],[.847,.959,-2.441,2.443,.124],
    [.913,.957,-2.425,2.425,.119],[1.038,.876,-2.199,2.304,.153],[1.092,.814,-1.099,1.963,.147]],
    [rubber,paint,paint,paint]);
  panelShell(m, [[1.044,.821,-1.365,1.519,.131],[1.145,.814,-1.313,1.491,.106],
    [1.58,.727,-.821,1.247,.093],[1.631,.733,-.806,1.237,.101],
    [1.678,.702,-.746,1.20,.143]],[paint,graphite,paint,paint]);
  // A panoramic divided windscreen with physical gaskets and a raised centre rib.
  for (const s of [-1,1]) {
    const facing = s < 0 ? LEFT : RIGHT;
    const front = (x,t) => [s*x,1.145+.435*t,-1.32+.492*t];
    const rear = (x,t) => [s*x,1.145+.435*t,1.5-.244*t];
    m.quad(front(.024,.073),front(.673,.073),front(.601,.927),front(.024,.927),glass,FRONT);
    m.quad(rear(.019,.116),rear(.616,.116),rear(.564,.906),rear(.019,.906),glass,BACK);
    // Window frame and two opening side panes.
    const side = (z,t,offset=0) => [s*(.819-.087*t+offset),1.145+.435*t,z];
    for (const [a,b,c1,d] of [[-1.154,-.75,.191,.191],[.27,.27,1.098,1.314]]) {
      m.quad(side(a,.091),side(d,.091),side(c1,.932),side(b,.932),glass,facing);
      if (close) {
        m.quad(side(a,.091,.005),side(d,.091,.005),side(d,.129,.005),side(a,.129,.005),steel,facing);
        m.quad(side(a,.063,.003),side(a-.027,.063,.003),side(b-.027,.957,.003),side(b,.957,.003),paint,facing);
      }
    }
    if (!close) {
      // The distant silhouette stays continuous below the fenders without
      // drawing individual links or rollers.
      m.extrude([[-2.215,.396],[-2.099,.661],[-1.82,.798],[1.82,.798],[2.1,.663],[2.215,.396],
        [2.099,.137],[1.82,.012],[-1.82,.012],[-2.099,.137]],s*.51,s*.961,rubber);
      for (let j=0;j<7;j++) {
        const z = (j-3)*.605;
        for (let i=0;i<8;i++) {
          const p = k => [s*.963,.376+.274*Math.cos(k*TAU/8),z+.274*Math.sin(k*TAU/8)];
          m.tri([s*.963,.376,z],p(i),p(i+1),steel,facing);
        }
      }
    }
    // End markers, reverse lamps and the LED bars set into each bumper.
    m.box(.398,.168,.194,s*.62,.807,-2.34,graphite);
    strip(m,s*.62,.824,-2.44,.333,.075,head,FRONT);
    m.box(.371,.158,.181,s*.666,.859,2.351,graphite);
    strip(m,s*.704,.871,2.444,.211,.08,tail,BACK);
    strip(m,s*.539,.871,2.444,.083,.08,reverse,BACK);
    // Split track guards stand proud of the hull.
    m.box(.116,.075,4.138,s*.918,.819,.044,graphite);
    if (!close) continue;
    for (let i=-2;i<=2;i++) strip(m,s*.62+i*.058,.825,-2.443,.011,.079,dark,FRONT);
    m.box(.081,.07,.179,s*.892,.917,-1.822,orange);
    for (const z of [-1.83,-1.04,-.26,.52,1.30,2.09]) {
      m.box(.032,.1,.033,s*.95,.873,z,steel);
      m.box(.024,.019,.021,s*.965,.898,z,nickel);
    }
    // Sill sections, door gaps and grab handles.
    for (const z of [-.423,.82]) {
      m.box(.05,.13,1.115,s*.856,1.002,z,graphite);
      m.box(.029,.083,1.068,s*.884,1.006,z,paint);
      m.box(.025,.03,.976,s*.901,1.007,z,sand);
      m.box(.063,.039,.197,s*.824,1.114,z+.359,dark);
      m.box(.038,.019,.147,s*.846,1.116,z+.359,nickel);
      m.box(.031,.143,.027,s*.848,1.043,z-.503,steel,0,0,s*.29);
      m.box(.024,.044,.045,s*.865,1.017,z-.503,nickel);
    }
    // Side vents, fender plates, latches and fluted aluminium step pads.
    for (const end of [-1,1]) {
      const z = end*1.724;
      m.box(.046,.127,.473,s*.888,.997,z,graphite,0,0,s*.464);
      for (let j=-2; j<=2; j++) {
        m.box(.039,.098,.037,s*.906,.998,z+j*.078,steel,end*.293,0,s*.489);
      }
      m.box(.225,.032,.515,s*.684,1.086,z,graphite);
      for (let j=-4; j<=4; j++) m.box(.198,.013,.014,s*.684,1.106,z+j*.051,nickel);
    }
    for (const z of [-.891,.315]) {
      // Upright external rails follow the rake of the window.
      const a = [s*.855,1.233,z], b = [s*.802,1.53,z+.045];
      m.beam(a,b,.016,.016,graphite,6);
      m.beam([s*.78,1.233,z],a,.023,.021,steel,6);
      m.beam([s*.71,1.53,z+.045],b,.023,.021,steel,6);
    }
    for (const z of [-1.41,1.456]) {
      for (let j=0;j<3;j++) {
        const a = z + .093*j;
        const q = (d,h) => [s*.961,.851+h*.049,a+.043*h+d];
        m.quad(q(0,0),q(.052,0),q(.052,1),q(0,1),sand,facing);
      }
    }
    // External mirrors, sloping windscreen wipers, roof drip rails.
    m.beam([s*.789,1.267,-.929],[s*.917,1.343,-1.033],.014,.013,steel,5);
    m.box(.119,.107,.083,s*.912,1.363,-1.045,dark);
    m.box(.09,.076,.01,s*.912,1.367,-1.001,nickel);
    m.beam(front(.595,.065),front(.288,.194),.012,.012,steel,5);
    m.beam(front(.063,.155),front(.523,.241),.009,.009,dark,5);
    m.box(.061,.043,1.87,s*.708,1.614,.215,graphite);
    m.box(.037,.054,1.087,s*.595,1.694,.447,rubber);
    // Tie-down loops on the corners and inset vent slots at the rear.
    for (const z of [-2.118,2.138]) {
      m.box(.073,.039,.273,s*.703,1.062,z,steel);
      m.box(.076,.023,.211,s*.703,1.082,z,dark);
    }
    for (let i=0;i<5;i++) {
      m.box(.267,.026,.051,s*.599,1.064,1.566+i*.106,graphite);
      m.box(.256,.019,.025,s*.599,1.08,1.57+i*.106,steel);
    }
    m.box(.245,.029,.076,s*.287,1.653,-.804,graphite);
    strip(m,s*.287,1.657,-.846,.204,.02,white,FRONT);
  }
  strip(m,0,1.605,1.267,.34,.031,stop,BACK);
  m.box(1.006,.097,.271,0,1.689,.166,graphite);
  for (const s of [-1,1]) m.box(.358,.07,.226,.29*s,1.719,.168,orange);
  m.box(.787,.208,.123,0,.762,-2.382,dark);
  m.box(.75,.166,.104,0,.814,2.395,graphite);
  if (!close) return;
  // Lamellae, grille mesh and diamond badge.
  for (let i=-3;i<=3;i++) strip(m,0,.761+i*.027,-2.445,.738,.011,steel,FRONT);
  m.box(.088,.088,.014,0,.767,-2.443,nickel,0,0,Math.PI/4);
  m.box(.061,.061,.015,0,.767,-2.445,orange,0,0,Math.PI/4);
  m.box(.666,.025,.68,0,1.069,-1.748,graphite,-.048);
  for (let i=0;i<8;i++) {
    m.box(.611,.019,.037,0,1.067+i*.004,-2.023+i*.079,steel,-.14);
  }
  // Roof storage cases, protective corner caps and contrasting ratchet straps.
  for (const x of [-.272,.272]) {
    m.box(.494,.119,.594,x,1.736,.699,graphite);
    m.box(.489,.069,.587,x,1.742,.699,steel);
    for (let i=-2;i<=2;i++) m.box(.451,.028,.035,x,1.795,.687+i*.102,steel);
    for (const off of [-.159,.159]) {
      m.box(.04,.142,.606,x+off,1.743,.699,sand);
      m.box(.057,.046,.024,x+off,1.741,1.006,nickel);
    }
  }
  // Rear service deck, latches, tread plates, tow steps and registration.
  m.box(.646,.096,.623,0,1.135,1.865,graphite);
  for (const x of [-.257,-.129,0,.129,.257]) m.box(.049,.018,.562,x,1.185,1.865,steel);
  for (const s of [-1,1]) {
    m.box(.061,.087,.051,s*.216,1.142,2.18,steel);
    m.box(.263,.057,.319,s*.314,.57,2.232,dark);
    m.box(.22,.044,.126,s*.314,.604,2.337,nickel);
    m.box(.128,.042,.047,s*.307,.821,2.427,sand);
  }
  for (const s of [-1,1]) {
    // Protective rear corner step rails with a raised return.
    m.beam([s*.492,1.086,1.536],[s*.492,1.235,1.536],.018,.018,graphite);
    m.beam([s*.492,1.235,1.536],[s*.492,1.235,2.071],.018,.018,steel);
    m.beam([s*.492,1.235,2.071],[s*.492,1.036,2.071],.018,.018,graphite);
    for (let i=-1;i<=1;i++) {
      const x = .694*s + i*.059;
      strip(m,x,.859,2.446,.012,.096,dark,BACK);
    }
    // Roof markers, light guards and rear sightline.
    m.box(.182,.036,.089,s*.55,1.642,1.167,rubber);
    strip(m,s*.55,1.639,1.215,.148,.024,orange,BACK);
    m.box(.157,.026,.113,s*.546,1.625,-.725,graphite);
    strip(m,s*.546,1.625,-.786,.115,.027,orange,FRONT);
    m.box(.042,.068,.261,s*.226,1.73,.163,graphite);
    for (let j=0;j<4;j++) {
      const t = .21+j*.16;
      const point = (x,a)=>[x*s,1.145+.435*a,1.503-.244*a];
      m.quad(point(.035,t),point(.539,t),point(.539,t+.013),point(.035,t+.013),graphite,BACK);
    }
  }
  strip(m,0,.819,2.448,.31,.102,white,BACK);
  for (const x of [-.103,-.067,-.035,.022,.063,.095]) strip(m,x,.817,2.449,.018,.056,graphite,BACK);
}

const HALF = 1.815, RAD = .353, CY = .397, SIDE = .745;
const LOOP = 4*HALF + TAU*RAD, LINKS = 56, PITCH = LOOP / LINKS;

function pad(Mesher) {
  const m = new Mesher();
  // The flat run carries a shallow chevron. The recess between blocks
  // leaves a clean dark line which remains legible in the side view.
  m.box(.426,.048,PITCH+.001,0,0,0,rubber);
  for (const s of [-1,1]) {
    m.box(.206,.024,.075,.102*s,-.031,.002,tread,0,s*.237);
    m.box(.015,.039,.126,s*.213,.002,0,steel);
    m.box(.011,.026,.027,s*.221,.002,.003,graphite);
  }
  return m.build();
}

function roller(Mesher) {
  const m = new Mesher();
  // Stepped dish in the +X side, mirrored for the left side as an instance.
  const path = [[-.185,.271,rubber],[.129,.286,rubber],[.164,.26,tread],
    [.165,.227,steel],[.144,.211,nickel],[.136,.117,graphite],
    [.175,.097,steel],[.179,.076,steel]];
  const pt = (x,r,a) => [x,Math.cos(a)*r,Math.sin(a)*r];
  for (let i=0;i<18;i++) {
    const a = TAU*i/18, b = TAU*(i+1)/18;
    for (let j=1;j<path.length;j++) {
      const [x,r] = path[j-1], [u,v,c] = path[j];
      m.quad(pt(x,r,a),pt(x,r,b),pt(u,v,b),pt(u,v,a),c);
    }
    m.tri([.179,0,0],pt(.179,.076,a),pt(.179,.076,b),rubber,RIGHT);
    if (i%3 === 0) {
      m.quad(pt(.157,.148,a),pt(.157,.179,a),pt(.157,.179,b),pt(.157,.148,b),dark,RIGHT);
      const y = .093*Math.cos(a), z = .093*Math.sin(a);
      m.quad([.18,y-.011,z],[.18,y,z-.011],[.18,y+.011,z],[.18,y,z+.011],nickel,RIGHT);
    }
  }
  return m.build();
}

export class CrawlerTracks {
  constructor(Mesher, material, count) {
    const pool = (name, geo, per) => {
      const mesh = new THREE.InstancedMesh(geo, material, count * per);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      return mesh;
    };
    this.pad = pool('crawler-belts', pad(Mesher), LINKS*2);
    this.roller = pool('crawler-rollers', roller(Mesher), 14);
    this.meshes = [this.pad, this.roller];
    this.local = new THREE.Matrix4();
    this.matrix = new THREE.Matrix4();
  }

  begin() {
    this.pad.count = this.roller.count = 0;
  }

  place(batch, root, x, y, z, angle, mirror = false) {
    const m = this.local.makeRotationX(angle);
    if (mirror) {
      const e = m.elements;
      e[0] = -1;
      e[9] *= -1;
      e[10] *= -1;
    }
    m.setPosition(x,y,z);
    batch.setMatrixAt(batch.count++,this.matrix.multiplyMatrices(root,m));
  }

  canAdd() {
    return this.pad.count + LINKS*2 <= this.pad.instanceMatrix.count;
  }

  add(root, spin, v) {
    // Project actual travel onto the vehicle's forward axis. This keeps
    // stopped belts still even when a commanded pivot hits a curb or wall.
    let advance = 0, yaw = 0;
    if (Number.isFinite(spin.trackX)) {
      const diff = v.heading - spin.trackHeading;
      yaw = Math.atan2(Math.sin(diff), Math.cos(diff));
      const mid = spin.trackHeading + yaw/2;
      advance = Math.sin(mid)*(v.x-spin.trackX) - Math.cos(mid)*(v.z-spin.trackZ);
      if (Math.abs(advance)>4 || Math.abs(yaw)>.8) yaw = advance = 0;
    }
    spin.trackX = v.x;
    spin.trackZ = v.z;
    spin.trackHeading = v.heading;
    for (const side of [-1,1]) {
      const x = SIDE*side;
      const key = side < 0 ? 'leftRun' : 'rightRun';
      const travel = spin[key] = (spin[key] || 0) + advance - yaw*x;
      const phase = ((travel % PITCH) + PITCH) % PITCH;
      for (let i=0;i<LINKS;i++) {
        const t = phase + PITCH*i;
        const back = t >= LOOP/2;
        const dist = back ? t - LOOP/2 : t;
        const bend = Math.max(0,dist-2*HALF)/RAD;
        const angle = bend + (back ? Math.PI : 0);
        const z = dist < 2*HALF ? dist-HALF : HALF + RAD*Math.sin(bend);
        this.place(this.pad,root,x,CY-RAD*Math.cos(angle),back ? -z : z,-angle);
      }
      for (let i=-3;i<=3;i++) this.place(this.roller,root,x,.366,i*HALF/3,-travel/.286+i,side<0);
    }
  }
}
