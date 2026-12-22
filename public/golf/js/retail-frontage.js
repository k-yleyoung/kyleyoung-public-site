// Graves Street, Chillicothe. The OSM outline contains two projecting vestibules
// centred at (-39.52,3573.81) and (-39.42,3630.72). Downtown tile a_3_21
// supplies the roof grid, south nursery and angled parking. Desktop capture
// 1531 (US 36 Business) shows the south Auto Care band, site lights and canopy.
// The east elevation is inferred. "Main sales floor" supplies the recessed
// checkout palette, hanging red numbers, white trusses and ceiling strips.
import { SURFACE } from './config.js';
import { Color, ShapeUtils, Vector2 } from 'three';

export const SUPERCENTER = 389998617;
export const isSupercenter = b => b.id === SUPERCENTER && b.name === 'Walmart Supercenter'
  && b.poly?.length === 23 && Math.abs(b.poly[0][0] + 126.97) < .1;

const rgb = hex => new Color(hex).toArray();
const chalk = rgb(0xedece6), wall = rgb(0xd6d3c9), metal = rgb(0xabb4b9);
const rear = rgb(0xc3c6c2), gray = rgb(0x75818b), shadow = rgb(0x273441), navy = rgb(0x103e73);
const blue = rgb(0x135eb5), gold = rgb(0xffbd1b), red = rgb(0xb43143);
const stock = [0xffbb46, 0x5c9fb4, 0xd55e3a, 0x5c8f5b, 0xc2c2b9].map(rgb);
const roof = 227.583; // 3DEP datum plus measured eave
const floor = 221.26;
const portals = [[-39.52, 3573.81, 5.87, 'Grocery'], [-39.42, 3630.72, 5.37, 'Home & Pharmacy']];

// World axes. Labels face east, toward the parking aisles on Graves.
function builder(buf, mat, signs) {
  const quad = (p, color, material = mat.PLAIN, w = 1, h = 1) =>
    buf.face(p, color, material, [[0, 0], [w, 0], [w, h], [0, h]]);
  const east = (x, z, y, width, height) => [[x, y, z + width / 2], [x, y, z - width / 2],
    [x, y + height, z - width / 2], [x, y + height, z + width / 2]];
  const panel = (x, z, y, width, height, color, material) =>
    quad(east(x, z, y, width, height), color, material, width, height);
  const label = (x, z, y, width, height, text, ink = '#ffffff') =>
    signs.push({ corners: east(x, z, y, width, height), text, ink, painted: true });
  function block(x0, x1, z0, z1, y0, y1, color, material = mat.PLAIN) {
    const w = z1 - z0, d = x1 - x0, h = y1 - y0;
    const [a,b,c,e] = east(x1, (z0+z1)/2, y0, w, h);
    const [f,g,k,l] = east(x0, (z0+z1)/2, y0, w, h);
    quad([a,b,c,e], color, material, w,h);
    quad([g,f,l,k], color, material, w,h);
    quad([f,a,e,l], color, material, d,h);
    quad([b,g,k,c], color, material, d,h);
    quad([e,c,k,l], color, material, w,d);
    quad([f,g,b,a], color, material, w,d);
  }
  function spark(x, z, y, radius) {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
      const p = (u, v) => [x, y + radius * (c * v - s * u), z - radius * (s * v + c * u)];
      buf.face([p(-.095,.29),p(.095,.29),p(.137,.92),p(.098,.99),p(-.098,.99),p(-.137,.92)], gold, mat.PLAIN);
    }
  }
  const southLabel = (x, z, y, w, h, text) => signs.push({ painted: true, text,
    corners: [[x-w/2,y,z], [x+w/2,y,z], [x+w/2,y+h,z], [x-w/2,y+h,z]] });
  const decal=(x,z,y,w,h,text,drawLettering)=>signs.push({painted:true,text,drawLettering,corners:east(x,z,y,w,h)});
  return { quad, east, panel, label, southLabel, block, spark, mat, decal };
}

// Promo art, produce crates and customer services are authored dressing.
// Draw all lettering in the existing cell atlas, including the small door decals.
const promotions = [
  ['Fresh produce','#1b6341','APPLES'],['Bakery','#b3642b','BAKED HERE'],
  ['Photo','#176dbc','PRINTS'],['Everyday','#0354a4','LOW PRICES'],
  ['Pharmacy','#14739c','HEALTH'],['Home','#1b4153','LIVING'],['Pickup','#c25216','ORDER ONLINE']
];
function poster(index){
  return (c,w,h)=>{
    const [label,color,caption]=promotions[index];
    c.fillStyle=color;c.fillRect(0,0,w,h);
    c.strokeStyle='#ffffff9a';c.lineWidth=h*.017;c.strokeRect(w*.042,h*.036,w*.916,h*.928);
    c.fillStyle='#fff';c.font='800 '+(.119*h)+'px Arial';c.fillText(label,w*.5,h*.172,w*.88);
    c.fillStyle='#ffe4a5';c.font='bold '+(.061*h)+'px Arial';c.fillText(caption,w*.5,h*.843,w*.9);
    const circle=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(w*x,h*y,h*r,0,Math.PI*2);c.fill();};
    if(index===4) {
      c.fillStyle='#fff';c.fillRect(w*.41,h*.303,w*.18,h*.392);c.fillRect(w*.193,h*.437,w*.614,h*.124);
    } else if(index===2||index===5){
      c.fillStyle='#f8ecd1';c.fillRect(w*.188,h*.321,w*.624,h*.392);
      c.fillStyle='#67bdcd';c.fillRect(w*.227,h*.339,w*.546,h*.306);
      circle(.61,.412,.042,'#f5ce45');
      c.fillStyle='#256867';c.beginPath();c.moveTo(.227*w,.643*h);c.lineTo(.443*w,.452*h);
      c.lineTo(.773*w,.643*h);c.closePath();c.fill();
    } else if(index<2){
      for(const [x,y] of [[.527,.428],[.361,.578],[.669,.558]]){
        circle(x,y,.116,index?'#f6ce7b':'#d23d30');
        circle(x-.044,y-.052,.027,index?'#fff5bc':'#fc9588');
        if(!index)circle(x+.052,y-.108,.036,'#aed05f');
      }
    } else {
      c.fillStyle='#ffcb31';
      for(let j=0;j<6;j++){
        c.save();c.translate(.5*w,.503*h);c.rotate(j*Math.PI/3);
        c.fillRect(-.02*h,.055*h,.04*h,.154*h);c.restore();
      }
    }
  };
}
function customerService(g){
  const {block,panel,label,spark,mat}=g;
  for(let i=0;i<7;i++) {
    const z=3592.85+i*3;
    block(-42.96,-42.809,z-.55,z+.55,floor+.699,floor+2.196,metal);
    g.decal(-42.797,z,floor+.74,1.023,1.409,promotions[i][0],poster(i));
    block(-42.961,-42.619,z-.783,z+.783,floor+.294,floor+.423,wall,mat.CONCRETE);
    for(const s of [-1,1]){
      block(-42.953,-42.901,z+s*.652-.013,z+s*.652+.013,floor+.439,floor+2.38,metal);
      block(-42.953,-42.76,z+s*1.25-.048,z+s*1.25+.048,floor+1.644,floor+2.378,metal);
    }
    block(-42.822,-42.575,z-1.041,z+1.041,floor+2.331,floor+2.38,chalk,mat.STREET_LAMP);
  }
  // Two blue recycling bins with separate lids against the storefront.
  for(const z of [3586.34,3617.28]){
    block(-43.4,-42.473,z-.834,z+.834,floor-.235,floor+1.013,navy,mat.METAL);
    block(-43.424,-42.442,z-.869,z+.869,floor+1.013,floor+1.19,blue);
    panel(-42.449,z,floor+.76,.851,.167,shadow);
    label(-42.423,z,floor+.348,1.345,.286,'Recycle');
    for(const offset of [-.567,.567])panel(-42.421,z+offset,floor+.176,.038,.677,metal);
  }
  for(const z of [3559,3563]){
    const x=-43.921;
    block(x-.183,x+1.11,z-1.17,z+1.17,floor-.316,floor+.22,gray,mat.LOUVER);
    for(let row=0;row<4;row++)for(let col=0;col<3;col++){
      const a=z-.718+col*.718+(row%2)*.116, y=floor+.23+row*.211;
      block(x,x+1.06,a-.35,a+.35,y,y+.202,row%2?chalk:blue);
      panel(x+1.081,a,y+.038,.56,.108,row%2?blue:gold);
    }
  }
  for(const [,z,half] of portals){
    const x=z<3600?-39.52:-39.42,span=half-.8;
    for(const side of [-1,1]){
      const a=z+side*(span-.624);
      label(x+.087,a,floor+1.144,.99,.274,'Welcome');
      spark(x+.084,a,floor+1.776,.234);
      panel(x+.09,a,floor+.62,.452,.332,blue);
      for(let j=0;j<3;j++)panel(x+.094,a,floor+.65+.06*j,.306,.016,chalk);
      block(x+.03,x+1.08,z+side*2-.057,z+side*2+.057,floor+3.012,floor+3.055,chalk,mat.STREET_LAMP);
    }
  }
  for(const [i,x] of [-116,-111,-106,-101].entries()){
    for(let j=-1;j<=1;j++){
      const u=x+1.038*j;
      block(u-.431,u+.431,3684.574,3684.694,floor+1.776,floor+2.314,metal);
      block(u-.386,u+.386,3684.691,3684.707,floor+1.822,floor+2.269,shadow,mat.GLASS);
    }
    block(x-2.489,x-1.957,3684.543,3684.73,floor+2.431,floor+3.031,navy);
    g.southLabel(x-2.221,3684.759,floor+2.454,.42,.541,String(i+1));
    block(x-2.413,x-2.14,3684.556,3684.983,floor-.406,floor+1.12,gold);
    block(x-2.426,x-2.128,3684.552,3685.011,floor+.906,floor+.978,chalk);
    block(x-.803,x+.803,3684.572,3684.949,floor+3.421,floor+3.528,gray);
    block(x-.773,x+.773,3684.656,3684.901,floor+3.392,floor+3.418,chalk,mat.STREET_LAMP);
  }
}

function entrance(g, [x, z, half, name], ground) {
  const { block, label, panel, mat, quad } = g;
  const extent = half - .8, back = x - 4.6, ceiling = floor + 3.17;
  block(x - .45, x + .26, z - half, z + half, ceiling, roof + 1.18, blue, mat.STUCCO);
  block(x - .55, x + .33, z - half - .08, z + half + .08, roof + 1.18, roof + 1.31, chalk);
  label(x + .29, z, floor + 4.17, 2 * half - 1.2, 2.05, name);
  block(x - .24, x + 1.22, z - half, z + half, ceiling - .11, ceiling + .12, navy);
  block(x + 1.22, x + 1.255, z - half, z + half, ceiling, ceiling + .08, chalk);
  block(back, x, z - half, z + half, floor - .36, floor, rgb(0xa38470), mat.CONCRETE);
  block(back, x, z - half, z + half, ceiling, ceiling + .13, gray, mat.METAL);
  panel(back, z, floor, half * 2, 3.25, shadow);
  for (const side of [-1,1]) {
    const a = z + side * (half - .4);
    block(x - .45, x + .26, a - .4, a + .4, floor - .36, ceiling, blue, mat.STUCCO);
    block(x - .47, x + .29, a - .43, a + .43, floor - .36, floor + .6, navy);
    // Nested row of checkouts behind the transoms. Side returns enclose
    // the cutaway so the building stays opaque from a glancing angle.
    const s = z + side * extent;
    block(back, x, s - .05, s + .05, floor, ceiling, gray);
    for (let i = 0; i < 3; i++) {
      const p = z + side * (1.1 + 1.28 * i);
      const d = i === 1 ? x - 2.4 : x - 2.9;
      block(d - 1.21, d, p - .45, p + .45, floor, floor + .81, shadow);
      block(d - 1.22, d + .01, p - .49, p + .49, floor + .81, floor + .89, metal);
      block(d - .36, d - .2, p - .19, p + .19, floor + .89, floor + 1.22, shadow);
      panel(d - .18, p, floor + .96, .3, .21, gray);
      panel(d, p, floor + 1.8, .59, .51, red);
      panel(d, p, floor + 2.31, .035, .86, metal);
      label(d + .014, p, floor + 1.83, .47, .46, String(i + (side > 0 ? 1 : 4)));
      block(back + .18, x - .19, p - .052, p + .052, ceiling - .16, ceiling - .105, chalk, mat.STREET_LAMP);
      for (let row = 0; row < 3; row++) for (let col = 0; col < 7; col++) {
        panel(back + .05, p + (col - 3) * .167, floor + .53 + row * .26, .151, .219, stock[(i + row * 3 + col) % stock.length]);
      }
    }
  }
  for (const v of [0, .23, 2.28, 2.49, 3.02]) {
    block(x - .13, x + .03, z - extent, z + extent, floor + v, floor + v + (v === 0 ? .23 : .054), metal);
  }
  for (let i = -4; i <= 4; i++) {
    const a = z + i * extent / 4;
    block(x - .12, x + .056, a - .038, a + .038, floor, ceiling, metal);
    if (Math.abs(i) > 1) {
      const c = a - Math.sign(i) * extent / 8;
      quad(g.east(x - .06, c, floor + .27, extent / 4, 2.01), [0,0,.014], mat.GLASS);
    }
    if (Math.abs(i) === 1) {
      block(x + .045, x + .092, a - .02, a + .02, floor + .72, floor + 1.43, shadow);
      panel(x + .06, a - Math.sign(i) * .25, floor + 1.15, .25, .15, gold);
    }
  }
  panel(x + .055, z, floor + .92, extent * 2, .052, blue);
  for (const d of [-4.5, -2.68, 2.68, 4.5]) {
    const base = ground(x + 1.54, z + d);
    block(x + 1.43, x + 1.65, z + d - .11, z + d + .11, base, base + .92, gold);
    block(x + 1.42, x + 1.66, z + d - .12, z + d + .12, base + .76, base + .83, chalk);
  }
}

function rooftop({ block, quad, mat }) {
  // Repeated rows of curb-mounted skylights, interrupted by rooftop air handlers.
  for (let row = 0; row < 9; row++) for (let col = 0; col < 7; col++) {
    const x = -135 + col * 10.9, z = 3564 + row * 12.4;
    if (row === 0 && col < 2) continue;
    block(x - 1.05, x + 1.05, z - .81, z + .81, roof, roof + .18, metal);
    quad([[x-1,roof+.19,z+.78],[x+1,roof+.19,z+.78],[x+1,roof+.19,z-.78],[x-1,roof+.19,z-.78]], chalk);
  }
  for (const [x,z] of [[-142,3578],[-143,3602],[-143,3639],[-113,3544],[-69,3545],
      [-92,3569],[-89,3624],[-88,3676],[-70,3657],[-56,3563],[-52,3590],[-52,3622],[-55,3640]]) {
    block(x-2.4,x+2.4,z-1.6,z+1.6,roof,roof+.28,shadow);
    block(x-2.25,x+2.25,z-1.45,z+1.45,roof+.28,roof+1.37,metal,mat.LOUVER);
    block(x-2.28,x+2.28,z-1.48,z+1.48,roof+1.37,roof+1.44,wall);
    for (const offset of [-1,1]) {
      const ring = Array.from({ length: 12 }, (_, i) => [x+offset+.78*Math.cos(i*Math.PI/6),roof+1.46,z+.78*Math.sin(i*Math.PI/6)]);
      for (let j = 1; j < 11; j++) quad([ring[0],ring[j+1],ring[j]], gray);
    }
  }
}

function storefront(g, ground) {
  const { block, panel, label, spark, mat } = g;
  for (const portal of portals) entrance(g, portal, ground);
  // The high central parapet and its lower returns step back from each portal.
  block(-45,-42.94,3591,3613,roof-.13,roof+.92,wall,mat.BLOCK);
  block(-44.9,-42.89,3590.94,3613.06,roof+.92,roof+1.04,chalk);
  block(-43.68,-42.84,3591.4,3612.6,floor+2.59,roof+.85,blue,mat.STUCCO);
  label(-42.78,3603.7,floor+2.82,15.2,4.01,'Walmart');
  spark(-42.74,3594.35,floor+4.95,1.64);
  for (const z of [3584.7,3589.6,3614.7,3619.6]) {
    block(-43.53,-42.98,z-.24,z+.24,floor-.28,roof+.09,wall,mat.BLOCK);
    block(-43,-42.55,z-.36,z+.36,floor+3.71,floor+3.98,shadow);
    panel(-42.54,z,floor+3.7,.63,.08,chalk,mat.STREET_LAMP);
  }
  block(-43.63,-42.15,3580,3625,floor+2.38,floor+2.59,navy);
  for (let i = 0; i < 7; i++) {
    const z = 3592.85 + i * 3;
    panel(-42.99,z,floor+.42,2.9,1.85,[.1,.1,.018],mat.GLASS);
    block(-43.55,-42.92,z-1.51,z-1.46,floor+.39,floor+2.34,metal);
  }
  block(-43.54,-42.86,3591.3,3612.4,floor+.33,floor+.42,gray);
  panel(-43.74,3561,floor+3.05,10,2.4,blue);
  label(-43.69,3561,floor+3.22,9.8,2,'Pickup');
  // The south-facing service bay seen in capture 1531.
  block(-119,-98,3684.55,3684.76,floor+3.72,roof-.03,blue);
  g.southLabel(-108.5,3684.81,floor+3.94,14,2.11,'Auto Care');
  for (const x of [-116,-111,-106,-101]) {
    block(x-1.94,x+1.94,3684.34,3684.62,floor-.15,floor+3.52,gray,mat.GARAGE);
    block(x-2.06,x-1.9,3684.44,3684.66,floor-.21,floor+3.6,metal);
  }
}

export function buildSupercenter(buf, b, { ground, lod, style, mat }) {
  const start = buf.pos.length, tris = buf.triangles;
  const detail = lod === 'near', signs = [];
  const g = builder(buf, mat, signs);
  const { poly } = b;
  const base = Math.min(...poly.map(p => ground(...p))) - .36;
  for (let i = 0; i < poly.length; i++) {
    const [x,z] = poly[i], [xx,zz] = poly[(i+1)%poly.length];
    const length = Math.hypot(xx-x,zz-z);
    const door = [5,6,10,11].includes(i);
    const wallFace = (low, high, tone, material) => g.quad([[x,low,z],[xx,low,zz],[xx,high,zz],[x,high,z]],tone,material,length,high-low);
    if (!detail) {
      wallFace(base,roof,door ? blue : wall,mat.PLAIN);
      continue;
    }
    if (!door) {
      // The painted base course runs along the store front only; the sides and back are one plain light grey (1539).
      const back = Math.max(x,xx) < -57;
      if (!back) wallFace(base,floor+.8,gray,mat.BLOCK);
      wallFace(back ? base : floor+.8,roof,back ? rear : wall,mat.BLOCK);
    }
    wallFace(roof,roof+.1,chalk,mat.METAL);
  }
  const outline = poly.map(p => new Vector2(...p));
  for (const tri of ShapeUtils.triangulateShape(outline, [])) {
    const uv = tri.reverse().map(i => poly[i]);
    buf.face(uv.map(([x,z]) => [x,roof,z]),chalk,mat.MEMBRANE,uv);
  }
  if (detail) {
    storefront(g, ground);
    customerService(g);
    rooftop(g);
  } else {
    g.block(-43.68,-42.84,3591.4,3612.6,floor+2.59,roof+.85,blue);
    for (const [x,z,half] of portals) g.panel(x+.21,z,roof-.45,2*half,1.63,blue);
  }
  const bounds = [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for (let i = start; i < buf.pos.length; i++) {
    const axis = (i-start)%3;
    bounds[axis] = Math.min(bounds[axis],buf.pos[i]);
    bounds[axis+3] = Math.max(bounds[axis+3],buf.pos[i]);
  }
  return { triangles: buf.triangles-tris, signs, bounds, warnings: [], style, floor,
    eave: roof-floor, ridge: roof-floor, allowance: detail ? 1.8 : .9 };
}

// False canopy returns line up with the parapets and shade house in the ortho.
// Match exact coordinates, height, radius and crown type in the survey, retaining
// the source IDs for all trees elsewhere.
const roofReturns = [
  [-142.5,3538.5,7.29,2], [-123.5,3538.5,7,2.5], [-129.5,3538.5,7.12,3.4],
  [-106.5,3537.5,7.63,3.5], [-113.5,3537.5,7.02,3.5], [-98.5,3537.5,7.62,3.5],
  [-94.5,3537.5,7.61,3], [-84.5,3538.5,7.63,2.5], [-74.5,3538.5,8.41,2.5],
  [-60.5,3685.5,8.28,4.87], [-66.5,3685.5,8.23,4.84], [-76.5,3685.5,8.22,3.5],
  [-72.5,3685.5,8.26,4.5], [-55.5,3549.5,8.22,4], [-56.5,3540.5,8.3,3],
  [-50.5,3548.5,5.84,3], [-43.5,3563.5,8.33,5], [-42.5,3583.5,10.15,3.5],
  [-42.5,3596.5,9.13,3.5], [-42.5,3614.5,9.17,4.5], [-42.5,3609.5,8.5,4.5],
  [-42.5,3620.5,8.48,5], [-42.5,3644.5,8.27,4], [-52.5,3659.5,8.1,3],
  [-52.5,3652.5,8.09,3], [-51.5,3648.5,8.02,3], [-46.5,3659.5,6.59,3],
  [-51.5,3679.5,8.27,5], [-51.5,3676.5,8.29,5.35], [-51.5,3672.5,8.34,5.33],
  [-52.5,3665.5,8.55,4], [-45.5,3675.5,7.16,5.11], [-48.5,3687.5,7.1,5],
  [-38.5,3574.5,10.75,3,1], [-38.5,3631.5,10.69,5.5],
];

// The service roads run between the rows. Preserve their edges and keep
// the two striped pedestrian approaches and cart return bays open.
const rowCentres = [3553.35, 3571.1, 3588.65, 3606.3, 3623.5, 3640.3, 3657.75, 3675.2];
const cartReturns = [[33,3588.48], [21,3606.19], [45,3640.08]];
const lights = [[23,3553.23], [54,3570.83], [11,3606.25], [59,3623.2], [38,3657.56]];
const bayZ = (row, x) => rowCentres[row] - .005*x;
const skew = row => row%2 === 0 ? 2.35 : -2.35;
const firstBay = -23.5;
const pitch = 3.25;
const asphalt = rgb(0x777773);
const cement = rgb(0xb8b6ad);
const paint = rgb(0xedeada);

export function withSupercenterSite(course, surface) {
  if (!course.buildings?.some(isSupercenter) || course.features?.supercenterLot) return course;
  const grid = course.surface;
  if (grid && surface instanceof Uint8Array) {
    const { x0, z0, w, h, cell } = grid;
    for (let j = Math.max(0, Math.floor((3542-z0)/cell)); j < h && z0+j*cell < 3702; j++) {
      for (let i = Math.max(0, Math.floor((-127-x0)/cell)); i < w && x0+i*cell < 66; i++) {
        const x = x0 + (i+.5)*cell, z = z0 + (j+.5)*cell;
        const index = j*w+i;
        if (surface[index] === SURFACE.BUILDING) continue;
        if ((x >= -35.8 && z < 3685) || (z > 3684 && x < -53) || (x > -57 && z < 3554)) surface[index] = SURFACE.ROAD;
        else if (z > 3554 && z < 3690 && x < -35.8 && (x > -44 || (x > -53 && z > 3647))) surface[index] = SURFACE.PATH;
      }
    }
  }
  const parked = [...(course.parked ?? [])];
  const body = [0xe3dad3, 0x404448, 0xab3635, 0xd9dce0, 0x466888, 0x8f9496, 0x2f3031];
  const occupied = [[4,10,16,18], [5,8,13,20], [3,6,12,22], [7,19,23],
    [4,9,17,22], [6,9,12,16], [2,7,13,21], [6,11,17]];
  for (const [row, bays] of occupied.entries()) {
    for (const [i, bay] of bays.entries()) {
      const side = i%2 === 0 ? 1 : -1;
      const x = firstBay + (bay+.5)*pitch + skew(row)*.5;
      parked.push([x, bayZ(row,x)+side*2.57, Math.atan2(-skew(row), side*5.14),
        (i+row)%3, body[(i+3*row)%body.length]]);
    }
  }
  return { ...course, parked, photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...roofReturns],
    features: { ...course.features, supercenterLot: [
      { type: 'supercenter-lot', x: 0, z: 3613 },
      ...lights.map(([x,z]) => ({ type: 'light', form: 'lot', heading: 0, x, z })),
    ] } };
}

function cartReturn(g, x, z, y) {
  const { block, mat, label } = g;
  for (const dx of [-.99, .99]) {
    for (const dz of [-2.15, 0, 2.15]) {
      block(x+dx-.04,x+dx+.04,z+dz-.04,z+dz+.04,y-.08,y+(dz ? .98 : 2.35),metal);
    }
    for (const h of [.39,.91]) block(x+dx-.046,x+dx+.046,z-2.21,z+2.21,y+h,y+h+.08,metal);
  }
  block(x-1.17,x+1.17,z-.68,z+.68,y+2.32,y+2.44,blue,mat.METAL);
  block(x+.94,x+1.03,z-.67,z+.67,y+1.76,y+2.32,blue);
  label(x+1.05,z,y+1.8,1.31,.46,'Carts');
  for (let i = 0; i < 4; i++) {
    const t = z-1.32+i*.42;
    for (const dx of [-.26,.26]) {
      block(x+dx-.021,x+dx+.021,t-.015,t+.015,y+.11,y+.96,metal);
      block(x+dx-.045,x+dx+.045,t-.079,t+.079,y,y+.15,shadow);
      block(x+dx-.02,x+dx+.02,t,t+.77,y+.46,y+.51,metal);
      block(x+dx-.02,x+dx+.02,t,t+.77,y+.81,y+.85,metal);
    }
    block(x-.29,x+.29,t-.03,t+.03,y+.94,y+1,blue);
    for (const h of [.47,.58,.69,.80]) block(x-.26,x+.26,t-.014,t+.014,y+h,y+h+.035,metal);
  }
}

function nursery(g, y) {
  const { quad, block, mat } = g;
  for (let i = 0; i < 4; i++) {
    const z = 3670 + i*5.75;
    for (const side of [-1,1]) {
      quad([[-53,y+4,z+side*2.875], [-43,y+4,z+side*2.875], [-43,y+5,z], [-53,y+5,z]], i%2 ? chalk : wall, mat.METALROOF, 10,3);
    }
    for (const x of [-52,-48,-44]) block(x-.062,x+.062,z-2.88,z-2.75,y-.12,y+4,gray);
    for (let j = 0; j < 5; j++) {
      const x = -51.8+j*1.65;
      block(x-.58,x+.58,z-1.52,z+1.52,y,y+.49,gray,mat.LOUVER);
      block(x-.56,x+.56,z-1.52,z+1.52,y+.49,y+1+(i+j)%3*.16,rgb(0x497143),mat.LEAF);
    }
  }
  for (const x of [-52,-48,-44]) block(x-.062,x+.062,3690,3690.12,y-.12,y+4,gray);
  for (let i = 0; i < 44; i++) block(-43.37,-43.31,3667+i*.53,3667.06+i*.53,y-.07,y+2.2,shadow);
  for (const h of [.11,2.18]) block(-43.4,-43.28,3667,3690,y+h,y+h+.08,shadow);
}

const parkingAprons = [[-35.8,66,3542,3685],[-127,-53,3684,3702],[-57,-35.8,3542,3554]];
export function supercenterLift(x, z) {
  if (z < 3542 || z > 3702 || x < -127 || x > 66) return 0;
  if (z > 3554 && z <= 3690 && x < -35.8 && x >= (z < 3648 ? -44.1 : -53.4)) return .095;
  for (const [a, b, c, d] of parkingAprons) if (x >= a && x <= b && z >= c && z <= d) return .064;
  return 0;
}

export function buildSupercenterLot(buf, world, mat, signs) {
  const g = builder(buf, mat, signs);
  const grade = (x, z, lift) => [x, world.terrainHeightAt(x, z)+lift, z];
  const slab = (x0,x1,z0,z1, lift, tone, material) =>
    g.quad([grade(x0,z0,lift),grade(x0,z1,lift),grade(x1,z1,lift),grade(x1,z0,lift)],tone,material,material === mat.ASPHALT ? .7 : z1-z0,x1-x0);
  for (const [a,b,c,d] of parkingAprons) {
    for (let z = c; z < d; z += 3) for (let x = a; x < b; x += 3) {
      slab(x, Math.min(x+3,b), z, Math.min(z+3,d), .064, asphalt, mat.ASPHALT);
    }
  }
  for (let z = 3554; z < 3690; z += 2) {
    const x0 = z < 3648 ? -44.1 : -53.4;
    for (let x = x0; x < -35.8; x += 2) slab(x, Math.min(x+2,-35.8), z, z+2, .095, cement, mat.WALK_SLAB);
  }
  for (let x = -118.5; x < -96; x += 5) {
    for (let z = 3685; z < 3694; z += 3) slab(x,x+.09,z,z+3,.106,paint,mat.PARKING_PAINT);
  }
  // Segmented curbs, textured curb cuts and white edge strips around the two crossings.
  for(let z=3555;z<3683;z+=1.52) {
    if(portals.some(([,p])=>Math.abs(z+.76-p)<3.84))continue;
    const y=world.terrainHeightAt(-35.87,z+.76);
    g.block(-36,-35.783,z,z+1.492,y+.046,y+.21,cement,mat.CONCRETE);
    slab(-35.679,-35.608,z,z+1.47,.119,gold,mat.PARKING_PAINT);
  }
  for(const [,z] of portals){
    for(const x of [-36.214,-36.844,-37.474]){
      slab(x,x+.594,z-1.74,z+1.74,.121,gold,mat.PARKING_PAINT);
      for(let i=-6;i<=6;i++)slab(x+.08,x+.531,z+i*.25,z+i*.25+.046,.139,rgb(0xaf6f22),mat.PARKING_PAINT);
    }
    for(const side of [-1,1]){
      for(let i=0;i<6;i++)slab(-35.523+i*1.5,-34.044+i*1.5,z+side*2.24,z+side*2.24+.139,.121,paint,mat.PARKING_PAINT);
    }
  }
  for (const [,z] of portals) {
    for (let x = -35.4; x < -27; x += .95) slab(x,x+.44,z-2,z+2,.107,paint,mat.PARKING_PAINT);
  }
  for (let row = 0; row < rowCentres.length; row++) {
    for (let i = 0; i < 26; i++) {
      const x = firstBay + i*pitch, z = bayZ(row,x), d = skew(row);
      for (const side of [-1,1]) {
        const end = z + side*5.1;
        g.quad([grade(x,z,.112),grade(x+d,end,.112),grade(x+d+.117,end,.112),grade(x+.117,z,.112)],
          i < 3 && row >= 1 && row <= 5 ? blue : paint, mat.PARKING_PAINT, 5.6, .117);
      }
      if (i < 25) slab(x,x+pitch,z-.048,z+.048,.111,paint,mat.PARKING_PAINT);
    }
  }
  for (const [x,z] of cartReturns) cartReturn(g,x,z,world.terrainHeightAt(x,z)+.068);
  nursery(g,world.terrainHeightAt(-48,3678)+.095);
}
