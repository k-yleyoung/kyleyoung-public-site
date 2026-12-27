// Ryan between Second and Third, Martin, and the workshops toward Slack.
// Measurements are in atlas metres. Summer 2026 panoramas give the street
// sides. The unseen walls, depths and the seams between wings are inferred.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { lamp, drain, porch, garage, door, cladding, picture, sash, siding, white, cream, coal } = frontage;
const shell = (c, w, d, angle, eave, ridge, datum, type = 'gable', ridgeDir = angle) =>
  ({ c, w, d, angle, eave, ridge, datum, type, ridgeDir, heading: 'compass', continuous: true });
const base = (floor, height, ...parts) => ({
  floor, foundation: { height, material: 'concrete', colour: '#948f83' },
  ...(parts.length ? { parts, wallEaves: 'split' } : {}),
});
const sheet = (wallColour, roofColour, trim = '#767a74') => ({
  form: 'commercial', wall: 'metal', wallColour, roofColour, roof: 'gable', roofMaterial: 'metal',
  trim, metalPanelWidth: .31, storeys: 1,
});
const band = (colour, height, faces = ['front','left','right','back']) =>
  faces.map(face => ({ ...cladding(0,1,'metal',colour,height,-.12), face }));
const bay = (u,w,h,colour,face = 'front') => ({ ...garage(u,w,colour,face), h, panels: [1, Math.round(h/.47)], wide: true });
const service = (u, face='front', colour='#e2e2da') => ({ ...door(u,colour,.92,face), plain: true, w: .97 });
const meter = (u,face='front') => ({ kind: 'service-meter', face, u });
const flood = (u,y,face='front') => ({ kind: 'wall-floodlights', face, u, y });
const bushAt = (c,width,height,colour) => ({ kind:'yard-shrub', c, width, height, colour });
const strip = (path,width,material='concrete') => ({path,widths: Array.isArray(width) ? width : path.map(()=>width), material});
const patch = (poly,colour='#bcb7a8',material='concrete') => ({poly,colour,material,driveable:true});
const slab = (l,n,r,s,colour) => patch([[l,n],[r,n],[r,s],[l,s]],colour);
const stripe = (l,n,r,s) => ({ poly:[[l,n],[r,n],[r,s],[l,s]], material:'stall-paint', colour:'#e1ded1' });
const sites = new Map();
function survey(id,street,camera,views,spec) {
  sites.set(id,{...spec, streetReference:{street,camera,views}});
}

// Soul's Harbor. Two metal gables, lower entry wing on the south. The
// low band wraps the sides and the parking bays meet the concrete curb.
survey(293071901,'Ryan Street',[621.39,2180.06],[3058,3056,3054,3064],{
  from:'civic', front: Math.PI/2-.002, style: sheet('#d1d0ca','#bab8af','#aaa9a2'),
  fit:{ ...base(236.82,.17,
    shell([599.56,2170.14],21.74,20.08,.002,4.71,6.6,236.56),
    shell([599.86,2187.12],12.23,19.39,.002,3.06,4.92,236.68),
    shell([586.63,2185.65],7.1,6.89,Math.PI/2,2.78,3.77,236.71)),
    noSign:true, blankFaces:['back','right'] },
  add:[
    ...band('#74777c',.9),
    {kind:'yard-cross',c:[587.36,2155.63]},
    sash(.208,1.08,null,.95,1.07,'left'), sash(.298,1.1,null,.95,1.07,'left'),
    sash(.095,1.14,null,.92,1.1), sash(.181,1.14,null,.92,1.1),
    { ...door(.254,'#514e44',.24), double:true, w:1.76 }, lamp(.29),
    meter(.307), drain(.352), drain(.384), flood(.386,3.49),
    service(.791), meter(.849), sash(.925,1.22,null,.98,1.09), drain(.994),
    {kind:'yard-ac',c:[610.24,2188.51],colour:'#817f74'},{kind:'yard-ac',c:[610.36,2180.35]},
    bushAt([610.12,2181.57],1.07,1.36,'#47632a'), bushAt([610.12,2175.25],.64,.6,'#564830'),
  ],
  parked:[[93010,577.42,2173.56,.002,'pickup',0xdddcd3,'crewcab'],
    [93011,581.07,2173.52,-.02,'suv',0x222627]],
  paving:[
    // The west lot faces Third. Keep the gravel lane clear between
    // the mobile home steps and the row of concrete wheel stops.
    { ...patch([[574.5,2152.12],[579.34,2152.12],[579.82,2157.35],[583.67,2162.62],
      [584.92,2169.9],[575.78,2169.91],[574.08,2164.49]],'#b4ac9b','gravel'), traction:'path' },
    { ...slab(575.42,2169.92,584.92,2177.4,'#b4ad9d'), traction:'path' },
    { ...patch([[579.81,2157.35],[589.54,2157.37],[589.54,2169.94],[584.92,2169.9],[583.67,2162.62]],
      '#c0b8a8'), traction:'path' },
    ...Array.from({length:4},(_,i)=>({ ...stripe(583.94,2158.58+i*2.89,588.88,2158.66+i*2.89) })),
    ...Array.from({length:4},(_,i)=>({ ...slab(588.43,2159.21+i*2.89,588.64,2160.89+i*2.89,'#cac7bc'),
      material:'kerb',lift:.17 })),
    slab(609.49,2159.24,617.98,2193.41,'#bbb4a5'), slab(609.56,2193.41,617.83,2196.5,'#c4beaf'),
    { ...slab(609.6,2159.27,611.14,2193.33,'#cec7b8'), material:'kerb' },
    ...Array.from({length:12},(_,i)=>stripe(611.21,2160.24+i*2.91,616.43,2160.327+i*2.91)),
  ],
  remove:[[582.5,2185.5,4.351,3],[605.5,2155.5,5.9,2]],
});

// The old outline at the southwest corner is a single high bay with
// a flue, no residential windows. A white roll-up door faces Second.
survey(285830913,'West 2nd Street',[622.03,2244.18],[3052,815],{
  kind:'industrial', front:2*Math.PI-.009, style:sheet('#dbdbd5','#b6b7b0'),
  fit:{ ...base(237.12,.15,shell([596.88,2261.59],25.99,23.29,3.132,4.75,7.61,236.97)),
    blankFaces:['back','right'], noSign:true },
  add:[...band('#818384',1.13), drain(.011), bay(.322,4.97,3.76,'#deddd5'), flood(.469,3.12),
    meter(.501), service(.551), drain(.987), flood(.103,3.53,'left'), meter(.178,'left')],
  driveway:strip([[600.76,2243.77],[600.88,2246.29],[600.9,2248.79]],[7.31,6.34,5.84]),
  paving:[slab(595.31,2246.66,607.98,2248.75)],
  remove:[[583.5,2256.5,4.032,3.5]],
});

// Martin and Second. Two small black sashes on a tall ribbed wall.
// The adjacent red shed has two broad white doors and a white verge.
survey(540508148,'West 2nd Street',[673.12,2237.2],[3050,3047,3044],{
  kind:'industrial', front:2*Math.PI-.012, style:sheet('#e5e5dd','#b9bbb2','#babbb1'),
  fit:{ ...base(235.54,.21,shell([668.65,2253.76],21.41,13.26,1.558,5.58,7.26,235.27),
      shell([679.88,2258.16],4.1,4.25,-.012,2.77,3.24,235.12)),
    noSign:true, blankFaces:['back','right'] },
  add:[sash(.344,.96,null,1.28,1.02), sash(.563,.96,null,1.28,1.02),
    drain(.124), drain(.992), meter(.894), flood(.224,3.34), service(.525,'left'), sash(.83,.73,null,1.21,.83,'left')],
  remove:[[680.5,2253.5,7.71,2,1]],
});
survey(735503651,'West 2nd Street',[716.23,2236.93],[3044,3046,3047],{
  kind:'industrial', front:2*Math.PI-.014, style:sheet('#a24939','#c4c6bd','#e1dfd5'),
  fit:{ ...base(234.57,.17,shell([694.11,2259.42],18.98,13.35,3.128,4.3,6.2,234.36)),
    noSign:true, blankFaces:['back','right'] },
  add:[drain(.01), service(.174), bay(.459,3.61,3.38,'#deded5'), flood(.681,3.49),
    bay(.86,2.96,3.24,'#dadad3'), service(.798,'left'), drain(.952,'left')],
  driveway:strip([[692.34,2242.35],[692.72,2246.24],[692.87,2250.03]],[6.8,6.08,7.12],'gravel'),
  remove:[[692.5,2248.5,5.229,1.5,1],[697.5,2248.5,4.898,1.5,1],[701.5,2262.5,5.434,4.445]],
});

// Tall summer shrubs hide the window and the little deck in 3048–49.
survey(206231188,'West 2nd Street',[673.03,2237.48],[3048,3049],{
  front:Math.PI-.011, style:siding('#d3cfae','#7c7365'),
  fit:{ ...base(234.86,.49,...sections(1.5598, 234.86, [678.24, 2215.22, 6.5, 5.3, 2.2, 3.9, 'gable', 'd'], [677.44, 2219.88, 7.8, 5.4, 2.5, 4.7, 'gable', 'w'], [676.47, 2223.14, 5.4, 6.5, 2.4, 4.9, 'gable', 'd', { eaves: [2.4, 3.0] }], [680.29, 2224.35, 2.2, 4.2, 2.35, 2.75, 'shed', 'd', { eaves: [2.75, 2.35] }])), roofOutline: [[674.76, 2212.41], [674.81, 2217.01], [673.31, 2217.02], [673.41, 2226.72], [681.61, 2226.63], [681.45, 2212.33]] },
  add:[{...sash(.36,1.5,null,.55,1.3),style:'bay'},door(.86,'#655941',.74),lamp(.94),
    porch(.735,.995,3.8,'main',3,{surveyedSupports:true,railing:true,deckColour:'#8c7862',stepRails:true,colour:'#d9d6bb',stepAt:.4}),
    ...[.21,.47,.76].flatMap(u=>[sash(u>.7?.84:u,.93,null,.88,1.24,'left'),sash(u,.9,null,.92,1.15,'right')]),
    drain(.012),drain(.989),
    bushAt([675.1,2227.4],1.86,1.31,'#658235'),bushAt([678.28,2229.2],1.82,1.19,'#6b7e42'),
    bushAt([681.14,2228.46],2.65,2.43,'#51632d')],
  entryWalk:strip([[679.14,2234.77],[679.07,2230.73],[679.08,2227.44]],1.04,'gravel'),
  trees:[[675.62,2228.79,6.21,2.84,3.82,3.03,115,.84],[682.64,2227.27,5.21,2.71,3.32,2.64,40,.91]],
  outline: [[675.16, 2212.8], [675.21, 2217.4], [673.71, 2217.42], [673.81, 2226.22], [679.21, 2226.16], [679.16, 2222.26], [681.26, 2222.24], [681.16, 2212.74]],
});

// Front stoop on Third. The tree stands to the right of the railings,
// while the narrow utility return at the curb belongs to the power line.
survey(166970353,'West 3rd Street',[625.66,2146.29],[3061,3063],{
  front:Math.PI-.012, style:siding('#c2bcab','#a19384'),
  fit:{ ...base(236.51,.62,
    shell([616.13,2126.45],15.6,7.81,3.129,3.49,5.02,235.8),
    shell([614.16,2129.88],6.68,3.91,3.129,3.49,5.13,235.8,'gable',1.558)), parts: sections(1.5588, 236.51, [617.93, 2126.85, 6.4, 11.2, 2.95, 5.05, 'hip', 'd'], [616.07, 2130.13, 4.4, 4.7, 2.95, 4.7], [617.96, 2120.95, 6.2, 2.2, 2.6, 3.5, 'shed', 'w', { eaves: [2.6, 3.5] }]) },
  add:[sash(.24,1.06,coal,.86,1.25),door(.467,'#665944',.54),lamp(.546),sash(.701,1.07,coal,.87,1.23),
    porch(.042,.952,2.22,'gable',4,{gableFill:true,gableColour:'#eeede4',roofRise:1.33,colour:cream,
      railing:true,stepAt:.472,stepRails:true,deckColour:'#968772',skirtColour:'#7e7567'}),
    drain(.012),drain(.982),...[.23,.57,.79].map(u=>sash(u,.91,null,.87,1.28,'right')),
    // The reverse view from Hill shows a blank gable, then paired sashes,
    // three slim saplings and an older board fence behind the truck.
    sash(.226,.91,null,.83,1.36,'left'),sash(.302,.91,null,.83,1.36,'left'),drain(.051,'left'),
    {kind:'board-fence',path:[[611.96,2118.84],[604.88,2118.86]],height:1.74,colour:'#928773'},
    {kind:'board-fence',path:[[600.67,2118.86],[592.35,2118.83]],height:1.74,colour:'#7e705f'},
    bushAt([612.11,2136.43],1.09,.78,'#70793f')],
  driveway:strip([[602.64,2104.83],[602.76,2113.56],[602.84,2124.41]],3.05,'gravel'),
  parked:[[93009,602.79,2121.93,-.013,'pickup',0x98a7ad,'extcab']],
  lawn:[590.04,2119.22,613.04,2140.13,1.51],
  entryWalk:strip([[616.02,2144.42],[615.94,2137.04]],1.13),
  trees:[[620.96,2136.14,8.76,3.89,4.71,3.97,93,1.67],[608.83,2133.58,5.12,1.12,1.43,1.14,42,.91],
    [608.67,2127.23,3.25,.91,1.24,1.06,12,.81],[608.46,2122.59,3.82,1.01,1.25,1.01,13,.86]],
  remove:[[624.5,2141.5,11.007,2]],
  outline: [[614.85, 2120.09], [620.85, 2120.02], [620.99, 2132.22], [613.99, 2132.3], [613.94, 2128.0], [614.94, 2127.99]],
});
survey(588050728,'West 3rd Street',[625.66,2146.29],[3062],{
  style:siding('#e1e2dd','#817c6d'),fit:base(236.56,.51),
  add:[sash(.471,.78,null,1.13,1.22),{...sash(.532,.64,null,4.47,.97),gable:true},
    sash(.172,.76,null,.94,1.03,'right'),door(.45,'#b0b3a8',.74,'right'),lamp(.536,'right'),
    sash(.736,1.07,null,.83,1.23,'right'),sash(.47,.86,null,1.03,1.16,'left'),drain(.026),drain(.968),
    bushAt([638.18,2158.39],1.85,1.85,'#455325'),bushAt([636.86,2158.21],1.79,1.37,'#597336')],
  driveway:strip([[649.81,2151.24],[649.6,2156.88],[650,2162.93]],3.21,'gravel'),
});
survey(254087560,'Ryan Street',[621.27,2180.12],[3057,3059,3060,816],{
  style:{...siding('#e2e3da','#b1b4b0'),roofMaterial:'metal',metalPanelWidth:.39},
  fit:base(236.23,.28,
    shell([635.25,2192.67],9.91,7.42,.037,2.91,4.37,235.95),
    shell([640.26,2194.97],5.81,3.21,.037,2.72,3.38,235.94)),
  add:[sash(.193,.82,null,.88,1.27),sash(.579,1.7,null,.89,1.14),door(.814,'#5e6b65',.71),lamp(.749),
    porch(.377,.952,1.65,'shed',2,{postWidth:.085,roofRise:.29,colour:white}),drain(.027),drain(.974),
    sash(.195,.81,null,.83,1.29,'left'),sash(.361,.81,null,.83,1.29,'left'),sash(.23,.83,null,.91,1.14,'right'),
    sash(.492,.88,null,.89,1.2,'right'),sash(.628,.84,null,.91,1.15,'right')],
  driveway:strip([[625.04,2197.24],[627.34,2197.49],[630.22,2197.58]],[3.8,3.44,3.28],'gravel'),
  parked:[[93007,628.15,2197.56,1.599,'car',0x212528,'sedan2000']],
  remove:[[626.5,2205.5,10.418,2],[626.5,2234.5,11.423,2]],
  trees:[[628.53,2186.61,6.91,2.92,3.71,2.76,137,1.53]],
});

// The steel-roofed cottage and this narrow neighbour both appear in
// 3057 and 3059. Keep the mature trunks behind and south of the roof.
export function ryanCottage() {
  const poly = [[630.91,2202.14],[638.36,2202.14],[638.36,2210.88],[630.91,2210.88]];
  const parts = [shell([634.635,2206.51],8.74,7.45,0,2.67,4.39,235.9)];
  return applyStreetFit({
    id:810003057, kind:'house', src:'street-reference', name:'', poly, front:1.5*Math.PI,
    height:2.67,ridge:4.39,roof:'gable',roofParts:parts,storeys:1,
  },{
    streetReference:{street:'Ryan Street',camera:[621.19,2210.97],views:[3057,3059,816]},
    style:siding('#e7e6df','#756f60'),
    fit:base(236.17,.28,...parts),
    add:[sash(.18,.79,null,.58,1.59),door(.417,'#cdcdc1',.63),lamp(.499),sash(.714,.83,null,.69,1.49),
      sash(.849,.83,null,.69,1.49),drain(.036),drain(.967),...['left','right','back'].flatMap(face=>
        [sash(.236,.91,null,.72,1.39,face),sash(.691,.95,null,.74,1.28,face)])],
    entryWalk:strip([[625.13,2206.18],[630.98,2205.78]],.91,'gravel'),
  });
}

// The little gambrel storage shed beside the south end of Soul's Harbor.
export function ryanShed() {
  const poly = [[602.08,2194.38],[608.25,2194.38],[608.25,2197.44],[602.08,2197.44]];
  const parts = [{ ...shell([605.165,2195.91],6.17,3.06,Math.PI/2,1.94,2.88,236.6,'gambrel'),gambrelBreak:[.37,.76] }];
  return applyStreetFit({
    id:810003056, kind:'shed', name:'', src:'street-reference', poly, front:Math.PI/2,
    height:1.94,ridge:2.88,roof:'gambrel',roofParts:parts,storeys:1,
  },{
    streetReference:{street:'Ryan Street',camera:[621.19,2210.97],views:[3056,3054]},
    fit:{ ...base(236.69,.08,...parts), blankFaces:['left','right','back'] },
    style:{ ...siding('#e0dfd6','#857c6d','#666455'), roof:'gambrel' },
    add:[{ ...garage(.5,1.81,'#dcd9d0'),h:1.77,panels:[2,1] },
      { kind:'gable-vent',shape:'rect',face:'front',u:.5,w:.58,h:.21,y:2.26 },
      { ...cladding(0,1,'wood','#a1b5ad',1.11,.69),face:'left' }],
  });
}

// Hess on Slack. The lower workshop projects farther into the block. The
// concrete piers on Second continue down below the sheet metal parapet.
survey(441080311,'Slack Street',[527.26,2238.55],[2104,2105,2110],{
  kind:'commercial',front:1.5*Math.PI+.009,
  style:{wall:'weathered-concrete',wallColour:'#c4c0b6',roof:'flat',roofMaterial:'metal',
    trim:'#355951',roofColour:'#737672',form:'commercial',storeys:1},
  fit:{ ...base(237.5,.18,
    shell([545.83,2226.98],18.16,7.64,1.56,5.24,5.24,237.31,'flat'),
    shell([549.49,2219.59],24.68,7.41,1.56,3.53,3.53,237.31,'flat')),
    noSign:true,blankFaces:['back','right','left'],signText:['HESS HEATING','& COOLING INC.'],
    signAt:{face:'front',u0:.639,u1:.907,y0:3.09,y1:4.14,board:'#e3dfd2',ink:'#312f2c'} },
  add:[cladding(0,.48,'metal','#b5b2a7',3.29,2.57),cladding(.49,1,'metal','#a29f97',4.97,4.37),
    cladding(.49,1,'metal','#355951',5.06,4.977),
    ...[.496,.966].map(u=>({...cladding(u,u+.025,'weathered-concrete','#d0cdc4',5.05,-.22),projection:.156})),
    service(.105),bay(.274,3.08,2.42,'#cac8c0'),meter(.42),
    {...picture(.609,1.6,.64,1.82),panes:[2,1]},service(.771,'front','#8b877e'),
    sash(.907,1.19,null,.96,1.03),drain(.989),
    {...cladding(.003,.713,'metal','#8e8e87',5.11,4.34),face:'right'},
    ...[.01,.18,.358,.542,.702].map(u=>({...cladding(u,u+.013,'weathered-concrete','#d8d4c8',4.338,-.23),face:'right',projection:.109})),
    meter(.405,'right'),flood(.239,3.04,'right'),drain(.985,'left')],
  paving:[patch([[531.04,2216.06],[537.09,2215.99],[536.74,2230.89],[533.27,2231.11],
    [531.62,2228.75],[530.99,2226.06]],'#aca698','gravel'),slab(533.22,2224.06,536.77,2229.83)],
  remove:[[536.5,2222.5,5.3,1.5]],
});

// The narrow two-storey face on Third has three little canvas awnings.
// On the alley side, the service door opens onto a timber landing above
// a single-storey garage. The lot behind is hidden by summer foliage.
survey(487811925,'West 3rd Street',[491.55,2151.49],[2116,2125],{
  kind:'commercial',front:2*Math.PI-.026,
  style:{wall:'brick',wallColour:'#b6b0a6',roof:'flat',roofMaterial:'membrane',
    trim:'#b7aa92',roofColour:'#726e65',form:'commercial',storeys:2},
  fit:{ ...base(238.16,.18,
    shell([512.17,2165.65],15.13,7.14,3.115,6.57,6.57,237.96,'flat'),
    shell([510.22,2177.04],9.03,7.86,1.546,2.84,2.84,237.96,'flat'),
    shell([516.57,2171.34],4.56,1.48,3.115,3.47,3.47,237.96,'flat')),
    noSign:true,blankFaces:['back'] },
  add:[cladding(.127,.74,'brick','#913c30',6.58,-.19),
    {...cladding(.134,.735,'brick','#73352b',6.36,6.18),projection:.074},
    ...[.23,.434,.632].map(u=>({...sash(u,1.04,null,3.68,1.54),style:'arched',archRise:.16,
      awning:{colour:'#26334a',depth:.76,drop:.72,valance:.14}})),
    picture(.228,1.46,.76,1.79),{...door(.433,'#654036',.38),h:2.55,w:1.26},
    picture(.63,1.46,.76,1.79),
    ...[.571,.687,.8,.922].map(u=>sash(u,.83,null,3.85,.87,'left')),
    sash(.342,.97,null,3.86,1.44,'right'),
    {...door(.628,'#867364',.94,'right'),w:.86,elevation:2.82},
    {...bay(.809,3.35,2.23,'#dfddd4','right'),windows:'pair'},drain(.693,'right'),
    {kind:'site-stairs',foot:[505.03,2181.44],landing:[504.93,2177.26],width:1.05,top:240.98,
      handrail:'#846c53',roofLanding:{depth:5.12,overRoof:3.43,colour:'#a18565'}}],
  paving:[slab(507.88,2155.73,515.96,2158.23),patch([[502.86,2155.24],[508.27,2155.22],
    [508.69,2172.94],[505.57,2173.23],[505.64,2179.32],[502.39,2179.18]],'#a79d86','gravel')],
  remove:[[512.5,2157.5,8.467,1.5,1],[517.5,2161.5,8.643,3],[517.5,2168.5,8.462,3.5]],
});

// View 3064 looks across the gravel drive toward the church parking
// shelter. Leave the two bays open and collide only with the steel posts.
export function ryanCover() {
  const id=810003064;
  const posts=[575.71,582.47].flatMap(x=>[2170.21,2174.58,2177.03].map(z=>[x,z]));
  return {
    id,kind:'carport',src:'street-reference',front:0,name:'',height:2.84,ridge:3.33,roof:'gable',storeys:1,closed:true,
    poly:[[575.59,2170.09],[582.59,2170.09],[582.59,2177.15],[575.59,2177.15]],
    roofParts:[shell([579.09,2173.62],7,7.06,Math.PI/2,2.84,3.33,236.95)],
    coverPosts:posts, coverPostWidth:.092, coverThickness:.08,
    coverSolids:posts.map(([x,z])=>({id,poly:[[x-.046,z-.046],[x+.046,z-.046],[x+.046,z+.046],[x-.046,z+.046]]})),
    style:{source:'seen',form:'carport',roof:'gable',roofMaterial:'metal',roofColour:'#c6c6b2',trim:'#646152',metalPanelWidth:.33},
    fit:{continuousCover:true,streetReference:{street:'West 3rd Street',camera:[588.44,2145.43],views:[3064]}},
  };
}

export const ryanPhotoIds = [...sites.keys()];
export function fitRyanBlocks(b, grounds) {
  const spec=sites.get(b?.id);
  if (!spec || (spec.from ?? 'house') !== b.kind || b.fit || b.venue || b.door || b.style?.source === 'seen') return b;
  const fitted=applyStreetFit(b,spec);
  if (fitted===b) return b;
  if (grounds) {
    if (spec.lawn) grounds.lawns?.push({bounds:spec.lawn.slice(0,4),spacing:spec.lawn[4]});
    if (spec.parked) grounds.parked?.push(...spec.parked);
    if (spec.remove) grounds.exclusions.push(...spec.remove);
    if (spec.paving) grounds.paving.push(...spec.paving);
    for (const [x,z,h,r] of spec.trees ?? []) grounds.trees.push([x,z,h,r,0]);
    if (spec.trees) grounds.profiles.push(...spec.trees);
  }
  return { ...fitted, front:spec.front ?? b.front, kind:spec.kind ?? b.kind, storeys:spec.style.storeys ?? b.storeys };
}
