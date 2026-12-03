const SMITH_UPHOLSTERY = [0x303e52, 0x4a7590, 0xa3814f, 0x6e625a];
const CLIFTON_FORMALWEAR = [0xe9dfca, 0x798b74, 0x6e273f, 0x203d4c, 0xc0915b, 0x503657];

function showroomSeat(m, L, D, h, hex, color, seats) {
  const fabric = hex(color);
  const shade = fabric.map(c => c * 0.8);
  const cushion = fabric.map(c => c * 1.14);
  const oak = hex(0x49362b);
  const arm = Math.min(.19, L * .17);
  const interior = L - 2 * arm;
  m.box(L, h * .34, D, 0, h * .23, 0, shade);
  const armProfile = [[-.47,.18],[-.47,.58],[-.40,.70],[.22,.73],[.44,.68],[.46,.21]]
    .map(([z,y])=>[z*D,y*h]);
  for (const side of [-1, 1]) {
    const x = side * (L - arm) / 2;
    m.extrude(armProfile, x - arm / 2, x + arm / 2, fabric);
    for (const z of [-D * .32, D * .31]) m.box(.09, .11, .086, side * L * .38, .055, z, oak);
  }
  const seatProfile = [[-.44,.32],[-.45,.406],[-.395,.465],[.17,.454],[.242,.411],[.241,.32]]
    .map(([z,y])=>[z*D,y*h]);
  const backProfile = [[.176,.497],[.142,.77],[.236,.96],[.367,.989],[.448,.95],[.466,.83],[.439,.475]]
    .map(([z,y])=>[z*D,y*h]);
  const half = interior / seats / 2 - .014;
  for (let i = 0; i < seats; i++) {
    const x = ((i + .5) / seats - .5) * interior;
    m.extrude(seatProfile, x - half, x + half, cushion);
    m.extrude(backProfile, x - half, x + half, fabric);
  }
  if (seats > 1) {
    m.box(.285, .29, .104, -.36 * L, h * .66, D * .14, hex(0xd2bcac), -.28, .09);
    m.box(.30, .28, .105, .30 * L, h * .66, D * .14, hex(0x9e9f97), -.29, -.16);
  }
  // The paper tag is part of the fixture, with original markings.
  const z = -D * .46;
  m.box(.128, .14, .016, L * .38, h * .58, z, hex(0xe2e1d6));
  for (const y of [.548, .587]) m.box(.086, .012, .008, L * .38, h * y, z - .012, hex(0x7998a1));
}

function sideTable(m, L, D, h, hex) {
  const timber = hex(0x5e4133), edge = hex(0x8c6249), ceramic = hex(0xdfd3bd);
  for (const x of [-L * .4, L * .4]) for (const z of [-D * .39, D * .39]) m.box(.047, .565, .047, x, .2825, z, timber);
  m.box(L, .053, D, 0, .574, 0, edge);
  m.box(L - .06, .037, D - .055, 0, .15, 0, timber);
  m.beam([-.08, .60, .024], [-.08, h - .13, .024], .049, .031, edge, 12);
  m.beam([-.08, h - .16, .024], [-.08, h, .024], .125, .091, ceramic, 16);
}

function gown(m, L, D, h, hex, color) {
  const cloth = hex(color);
  const light = cloth.map(v => v * 1.13);
  const dark = hex(0x28272c);
  m.beam([0,.012,0],[0,.052,0], L * .24, L * .24, dark, 12);
  m.loft([
    [.046,L*.45,D*.45,.045,0], [h*.18,L*.37,D*.38,.038,0],
    [h*.49,L*.16,D*.16,0,0], [h*.60,L*.142,D*.143,0,0],
    [h*.71,L*.183,D*.146,0,0], [h*.82,L*.209,D*.119,0,0],
  ], 18, cloth);
  m.beam([0,h*.574,0],[0,h*.60,0],L*.153,L*.153,light,18);
  m.loft([[h*.812,L*.207,D*.114,0,0],[h*.891,L*.112,D*.094,0,0]],12,dark);
  m.beam([0,h*.89,0],[0,h*.969,0],.054,.044,dark,10);
}

function formalSuit(m, L, D, h, hex) {
  const charcoal = hex(0x28282c), wool = hex(0x343538), shirt = hex(0xe0dcca), tie = hex(0x8e9c85);
  const front = -D * .222;
  for (const side of [-1, 1]) {
    m.box(L * .166, h * .45, D * .20, side * L * .10, h * .29, 0, wool, 0, side * .018);
    m.box(L * .18, .075, D * .29, side * L * .10, .044, -D * .075, charcoal);
    m.beam([side*L*.26,h*.80,0],[side*L*.242,h*.51,D*.015],.085,.053,charcoal,10);
  }
  m.loft([[h*.49,L*.251,D*.21,0,0],[h*.65,L*.237,D*.22,0,0],
    [h*.814,L*.296,D*.205,0,0],[h*.85,L*.23,D*.16,0,0]],12,charcoal);
  m.tri([-.118,h*.817,front],[.118,h*.817,front],[0,h*.618,front-.017],shirt,[0,0,-1]);
  m.tri([-.021,h*.79,front-.009],[.022,h*.79,front-.009],[.008,h*.662,front-.020],tie,[0,0,-1]);
  for (const y of [.57,.602,.634]) m.beam([0,h*y,front],[0,h*y,front-.014],.015,.015,wool,7);
  m.beam([0,h*.84,0],[0,h*.935,0],.083,.072,shirt,12);
}

function formalRails(m, L, D, h, hex) {
  const frame = hex(0x796c65), chrome = hex(0xb8ada2);
  for (const side of [-1, 1]) {
    m.box(.071,h,.073,side * L * .44,h/2,0,frame);
    m.box(.12,.048,D,side * L * .44,.026,0,frame);
  }
  m.box(L,.044,.057,0,h-.032,0,chrome);
  for (let i=0; i<11; i++) {
    const x = L * ((i + .5) / 11 - .5);
    const y = h * (.064 + (i % 4) * .029);
    const cloth = hex(CLIFTON_FORMALWEAR[(i * 5) % CLIFTON_FORMALWEAR.length]);
    m.beam([x,h-.049,0],[x,h*.853,0],.012,.022,chrome,6);
    m.loft([[y,.07,D*.44,0,x],[h*.49,.045,D*.27,0,x],
      [h*.68,.047,D*.16,0,x],[h*.82,.055,D*.26,0,x],[h*.85,.063,D*.22,0,x]],8,cloth);
  }
}

export function parkCenterProp(m, layout, prop, L, D, h, hex) {
  if (prop.kind === 'showroom-sofa' || prop.kind === 'showroom-armchair') {
    const colors = prop.kind === 'showroom-sofa' ? SMITH_UPHOLSTERY : [0xa3814f, 0x8b5648, 0x62574d, 0x9c8f83];
    showroomSeat(m, L, D, h, hex, colors[prop.tint] ?? colors[0], prop.kind === 'showroom-sofa' ? 3 : 1);
  } else if (prop.kind === 'showroom-side-table') sideTable(m,L,D,h,hex);
  else if (prop.kind === 'showroom-post') {
    m.box(L,h,D,0,h/2,0,hex(0xd8d6cb));
    m.box(L+.035,.072,D+.035,0,.036,0,hex(0x827766));
  } else if (prop.kind === 'tuxedo-form') formalSuit(m,L,D,h,hex);
  else if (prop.kind === 'gown-form' || prop.kind === 'dress-rail' || prop.kind === 'fitting-mirror') {
    const shop = layout.rooms.find(room => room.name === 'formalwear boutique'
      && Math.abs(prop.x - room.x) < room.w / 2 && Math.abs(prop.z - room.z) < room.d / 2);
    if (!shop) return false;
    if (prop.kind === 'gown-form') gown(m, L, D, h, hex, CLIFTON_FORMALWEAR[prop.tint] ?? CLIFTON_FORMALWEAR[0]);
    else if (prop.kind === 'dress-rail') formalRails(m, L, D, h, hex);
    else {
      m.box(L,h,.111,0,h/2,.035,hex(0x9e7b53));
      m.box(L-.11,h-.14,.028,0,h/2,-.027,hex(0x9ea5a3));
      m.box(L-.21,h-.24,.010,0,h/2,-.047,hex(0xb8bdb5));
      m.box(L*.83,.046,D,0,.025,0,hex(0x826649));
    }
  } else return false;
  return true;
}
