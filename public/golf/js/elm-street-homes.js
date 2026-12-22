// Chillicothe Street References, June 2026. Each frame list includes the
// principal view first. Adjacent obliques locate projections and side lights.
// Keep surveyed entries, foundations, approaches and dormer dimensions.
import { frontage, applyStreetFit } from './neighborhood-photo-fits.js';
import { vent as kitVent, lights as kitLights, gableLight, pair } from './photo-kit.js';
import { sections } from './photo-kit.js';

const { white, cream, coal, siding, brick, sash, lamp, door, garage, drain,
  porch, row, bed, bush } = frontage;
const dark = '#514a43';
const rose = '#c45d6a';
const drive = (path,widths,material='gravel') => ({ path,widths,material });
const walk = (path) => drive(path,path.map(()=>1.12),'concrete');
const chimney = (pos,datum,height,w=.69) =>
  ({kind:'chimney',pos,datum,height,w,d:.57,material:'brick',colour:'#904f3b',capColour:'#b4b0a4'});
const brickFoot = { colour:'#925844', material:'brick', width:.53,height:.79,toGrade:true };
const rails = { railing:true, stepRails:true, stepRailColour:white };
const top = (u,w,y,h=1.48,face='front') => ({ ...sash(u,w,null,y,h,face),gable:true });
const lights = (face,us,w=.98,y=.85,h=1.28) => us.map(u=>sash(u,w,null,y,h,face));
const gable = (c,w,d,angle,datum,eave,ridge,ridgeDir=angle) =>
  ({ c,w,d,angle,datum,eave,ridge,ridgeDir,type:'gable',continuous:true });
const pier = (colour) => ({ ...brickFoot,colour,material:'stone',width:.63,height:.64 });
const vent = (u,y) => ({kind:'gable-vent',face:'front',u,y,w:.49,h:.52});
const frontPorch = f => f.kind !== 'porch' || f.face !== 'front';

// The matched bungalows north of 11th share a roof profile, not a paint
// scheme. The north basement and the side windows face the descending lot.
function bungalow(north) {
  const base = north ? '#9c9c93' : '#665c5b';
  const blinds = north ? '#64645e' : '#45474a';
  const u = north ? .456 : .514;
  return {
    style:siding(north?'#e9e8df':'#ede7d9',north?'#a99b88':'#998273'),
    fit:{foundation:{height:1.22,colour:base,material:'brick'}},
    amend:f=>f.kind==='porch'?{soffit:true,postBase:pier(base),postColour:white,
      deckColour:base,roofColour:north?'#a49986':'#8b7768',colour:white}:null,
    add:[door(u,north?'#584739':'#4b3933',.67),lamp(u+.082),
      sash(.177,1.29,blinds,.93,1.67),sash(.817,1.36,blinds,.93,1.67),
      drain(.029),drain(.97),...lights('left',[.166,.481,.804],1.02,1.01,1.55),
      ...lights('right',[.267,.39,.513],.98,.98,1.52),sash(.785,1.64,null,1.85,.61,'right'),
      top(.509,1.01,4.31,1.16,'right'),top(.51,.94,4.29,1.14,'left'),
      chimney(north?[313.4,985.19]:[314.73,1001.33],north?237.609:238.309,7.88,.65)],
    planting:north?[bed(.754,2.72,.84,6,rose,4.01),bush(.125,1.5,1.26,'#4f6431',4.17),
      {kind:'flagpole',u:.315,h:4.08,out:3.95}]:[bush(.08,1.47,1.54,'#476139',4.06),
      bush(.874,1.23,1.05,'#536532',4.24),bed(.287,1.71,.81,5,'#db839b',4.25)],
  };
}
const elm = new Map();
function survey(street,camera,rows){
  for (const [id,views,spec] of rows) elm.set(id,{...spec,streetReference:{street,camera,views}});
}
const street = 'Elm Street';
survey(street,[337.64,985.66],[
  [804,[2308,2309,2310,2303],bungalow(true)],
  [815,[2308,2307,2303,2302],bungalow(false)],
]);
survey('11th Street',[342.13,1005.51],[
  [833,[2306,2298],{
    style:siding('#f0ece4','#85817a'),
    fit:{floor:241.64,foundation:{height:1.61,material:'brick',colour:'#934f3c'},
      parts:[gable([361.05,1030.71],19.8,10.71,1.556,240.53,4.46,7.14),
        gable([356.96,1030.77],9.48,9.54,3.127,240.53,4.53,7.36)]},
    add:[door(.424,white,.82),lamp(.468),sash(.121,.99,null,1.04,1.34),sash(.248,.69,null,1.57,.68),
      {...garage(.574,2.69,'#423832'),h:2.03,sill:239.95},sash(.526,.85,null,1.08,1.19),sash(.592,.85,null,1.08,1.19),
      sash(.682,.62,null,1.84,.57),sash(.914,.62,null,1.84,.57),
      porch(.013,.985,2.72,'gable',4,{face:'right',postWidth:.275,postBase:{...brickFoot,width:.76},
        roofRise:2.34,roofTieIn:1.65,gableMaterial:'siding',gableColour:white,deckColour:'#ac9b83',...rails}),
      sash(.201,1.39,null,.84,1.51,'right'),door(.506,'#734b32',.83,'right'),
      sash(.799,1.31,null,.84,1.51,'right'),drain(.958),drain(.043),
      {...chimney([355.06,1025.41],240.53,8.31,1.05),base:240.14,d:.92}],
    driveway:drive([[359.55,1014.31],[359.55,1019.06],[359.55,1025.39]],[3.57,3.36,3.28],'concrete'),
  }],
]);
survey(street,[338.85,1023.16],[
  [840,[2299,2300,2296,2305],{
    style:brick('#ad694c','#96816d'),
    add:[sash(.103,1.66,null,.94,1.02),sash(.294,1.71,null,.94,1.02),
      door(.584,white,.38),lamp(.547),sash(.489,1.98,null,.85,1.17),sash(.815,2.42,null,.94,1.03),
      porch(.537,.657,1.26,'shed',2,{postWidth:.12,roofRise:.24,roofColour:'#8a745f'}),
      drain(.017),drain(.968),sash(.59,1.22,null,.96,.96,'right')],
    planting:[{kind:'flagpole',u:.245,h:7.44,out:11.79},bed(.239,3.36,1.59,8,rose,11.68),
      ...row([.388,.451,.51,.65],1.11,.86,'#48602f',1.01),bush(.664,1.56,2.31,'#39552d',1.44)],
  }],
]);
survey(street,[338.79,1052.45],[
  [854,[2297,2292,2298],{
    amend:f=>f.kind==='porch'?{stepRails:true,stepRailColour:'#968778',postColour:'#88765f'}:null,
    add:[drain(.96),lamp(.561),sash(.62,.9,null,.9,1.6,'right'),{...sash(.42,2.6,null,.6,1.8,'right'),style:'bay'},pair(.42,1.7,3.9,1.5,'right')],
    planting:[...row([.08,.208,.335,.436],1.84,1.69,'#455934',2.57),bed(.818,2.13,.94,6,rose,2.12)], fit: { parts: sections(-3.105, 241.83, [361.07, 1057.65, 9.3, 11.5, 6.5, 10.4, 'hip', 'w', { continuous: true }], [358.53, 1055.91, 6.6, 6.7, 6.5, 9.2, 'gable', 'd'], [362.23, 1060, 4.9, 7.8, 6.3, 9.1], [363.52, 1054.94, 5.3, 6, 6.4, 8.4], [369.26, 1058.15, 10.3, 5.5, 3, 5.5, 'gable', 'd', { roofColour: '#6f9a86' }]), wallEaves: 'split' }, outline: [[371.98, 1053.4], [371.63, 1063.09], [366.43, 1062.9], [366.45, 1062.3], [355.56, 1061.9], [355.89, 1052.81]],
  }],
  [859,[2296,2295],{
    add:[lamp(.656),drain(.975),drain(.328),sash(.46,1.31,null,1.13,1.01,'right')],
  }],
]);
survey(street,[338.41,1108.85],[
  [880,[2290,2288,2285],{
    style:siding('#d8d1c3','#817e76'),add:[lamp(.478),drain(.04),drain(.967)],
    planting:[bush(.107,1.81,2.29,'#547132',2.08),bed(.763,3.24,.91,7,rose,2.4)],
  }],
  [889,[2290,2285],{
    style:siding('#a8afb0','#747272'),keep:frontPorch,
    fit:{parts:[gable([314.66,1120.93],14.96,10.5,1.562,239.84,3.67,5.49,3.133),
      gable([319.365,1118.77],5.52,6.14,1.562,239.84,3.76,5.87)]},
    add:[sash(.147,1.68,coal,.86,1.54),door(.414,'#7b3c32',.65),lamp(.341),
      porch(.019,.471,1.61,'shed',3,{postWidth:.19,roofRise:.48,railing:[0,.52]}),
      {...sash(.708,2.21,null,.69,2.16),style:'bay'},drain(.971),drain(.018),
      ...lights('left',[.231,.643,.786],.97,1.02,1.32)],
    planting:[bed(.161,2.04,.78,4,rose,2.01)],
    driveway:drive([[334.4,1128.24],[327.47,1128.07],[319.11,1128.31],[309.88,1128.19]],[5.3,3.47,3.36,3.21]),
  }],
]);
survey(street,[338.65,1139.46],[
  [901,[2285],{
    style:siding('#dad0be','#8a8880'),
    fit:{floor:241.18,parts:[{...gable([319.23,1138.29],13.81,9.88,1.589,240.47,6.58,8.82),type:'hip'}]},
    amend:f=>f.kind==='porch'?{...rails,u0:.017,u1:.85,postBase:pier(white),postWidth:.28,
      postColour:white,deckColour:'#736960',roofRise:.84}:null,
    add:[sash(.177,1.27,null,.84,1.51),door(.442,'#4b3d35',.48),lamp(.52),
      sash(.701,1.21,null,.84,1.51),top(.19,1.02,3.94,1.35),top(.673,1.02,3.94,1.35),
      ...lights('right',[.235,.595],.98,3.95,1.32),drain(.037),drain(.832)],
    planting:[bush(.055,1.21,1.33,'#36582c',2.46),bed(.708,2.44,.89,5,'#ae535e',2.47)],
    entryWalk:walk([[334.61,1138.9],[331.31,1138.91],[328.17,1138.91]]),
  }],
]);
export function elmStreetFit(b){
  const spec = elm.get(b.id);
  if (!spec || b.kind!=='house' || b.fit?.streetReference || !b.roofParts?.length) return b;
  if (b.id===787 && b.roofParts.length===4) {
    // Stop the two lower wings at the central bay. Their old overlapping
    // eaves would otherwise run across the picture window.
    const [centre,east,west,rear] = b.roofParts;
    return applyStreetFit(b,{...spec,fit:{...spec.fit,partsFromRoof:false,parts:[
      centre,{...east,c:[417.69,957.89],w:12.67},{...west,c:[389.51,957.54],w:9.56},rear,
    ]}});
  }
  return applyStreetFit(b,spec);
}

// South atlas. The green workshop and white garage are secondary buildings
// classed as houses in the source. Give them the observed doors, no stoops.
// Visible roof corrections never replace the survey records or collision rings.
export function southElmHomes(block) {
  block(street,[339.71,1889.5],[
    [106801633,[2163,2161],{
      style:siding('#f3efe9','#807e79'),
      fit:{parts:[gable([316.61,1877.37],16.74,10.47,1.55,239.7,5.94,9.57,3.121),
        gable([321.04,1876.62],7.94,7.25,1.55,239.7,5.96,9.46)]},
      add:[sash(.204,1.2,null,.81,1.58),door(.487,'#604836',.84),lamp(.544),sash(.76,.99),
        top(.402,.86,3.77,1.45),top(.709,.86,3.77,1.45),
        ...lights('left',[.206,.384,.825],1.01,3.72,1.48),
        porch(.012,.895,2.02,'shed',5,{postWidth:.146,roofRise:.81,deckColour:'#836d56'}),
        drain(.025),drain(.96)],
      planting:[...row([.059,.189,.322,.452,.578,.701],1.56,1.15,'#3b5928',2.82),
        {kind:'flagpole',u:.77,out:2.57,h:3.86}],
      entryWalk:walk([[335.64,1874.48],[330.41,1874.31],[326.98,1874.27]]),
    }],
    [692344550,[2163,2161,2162],{
      style:{...siding('#79804e','#c0bfb3'),wall:'metal',roofMaterial:'metal'},
      fit:{parts:[gable([310.8,1890.8],32.8,9.8,1.553,240.128,3.03,4.91)]},
      add:[garage(.246,3.25,white),{...door(.501,white,1.11),floorOffset:-.33},garage(.752,3.24,white),drain(.014),drain(.986)],
      driveway:drive([[335.98,1890.28],[331.42,1890.45],[327.08,1890.48]],[9.41,9.03,8.97],'concrete'),
    }],
  ]);
  block(street,[339.58,1918.73],[
    [460404373,[2162,2161,2164,2163],{
      style:{...siding('#e8d6a1','#b2a099','#9e9886'),roofMaterial:'metal'},
      fit:{parts:[{...gable([315.33,1913.06],12.44,12.76,1.604,240.38,7.03,10.49,3.175),type:'hip'},
        gable([319.01,1917.24],8.32,4.91,1.604,240.38,7.01,9.61),
        gable([318.23,1908.83],7.07,3.87,1.604,240.38,7.01,9.33)]},
      add:[vent(.193,8.18),vent(.849,8.02),sash(.188,1.36,null,.99,2.11),sash(.848,1.25,null,.99,2.08),
        door(.469,dark,.72),door(.636,'#594831',.6),lamp(.553),
        top(.188,1.36,4.47,1.97),top(.424,.83,4.53,1.76),top(.572,.85,4.53,1.76),
        top(.848,1.24,4.47,1.91),...lights('right',[.18,.47,.78],1.02,4.46,1.8),
        ...lights('right',[.18,.47,.78],1.02,.91,1.89),
        porch(.307,.696,2.21,'gable',4,{postWidth:.15,roofRise:1.36,roofTieIn:.61,postColour:cream,
          gableMaterial:'siding',gableColour:'#d6c88a',deckColour:'#897967',stepRails:true,stepRailColour:coal}),
        chimney([314.17,1911.81],240.38,11.09),drain(.028),drain(.975)],
      planting:[bed(.56,4.12,1.32,9,'#df987b',3.65),bush(.024,1.64,1.68,'#5d7239',1.9),
        bush(.915,1.19,1.58,'#415a29',1.63),bush(.993,1.52,1.19,'#465e32',1.35)],
      driveway:drive([[335.78,1903.74],[330.8,1904.68],[323.37,1904.37],[314.95,1904.02]],[4.13,3.47,3.2,3.12]),
    }],
  ]);
  block(street,[340.83,1978.62],[
    [861426238,[2157,2156,2159],{
      style:siding('#f3ecdc','#867f76'),
      fit:{outlineWalls:false,parts:[gable([313.91,1963.67],19.01,8.68,1.597,240.66,3.57,5.86),
        gable([317.92,1965.57],5.69,4.89,1.597,240.66,3.57,5.77,3.168),
        {...gable([322.24,1967.19],2.62,2.28,1.597,240.66,5.66,8.17),type:'spire',roofColour:'#453c39'}]},
      add:[sash(.343,1.19,coal,.78,1.38),door(.633,'#675542',.5),lamp(.55),
        top(.138,.65,4.16,.83),top(.938,.66,4.13,.84,'left'),
        porch(.017,.62,2.14,'shed',3,{railing:true,colour:'#966e47',postColour:white,postWidth:.19,
          deckColour:'#977153',postBase:brickFoot}),
        porch(.62,.995,2.15,'gable',2,{postWidth:.19,postBase:brickFoot,
          roofRise:1.21,gableSiding:true,vent:.35}),
        ...lights('left',[.274,.442,.664],.96,.78,1.37),drain(.981),chimney([314.1,1964.35],240.66,6.95)],
      entryWalk:walk([[336.45,1961.53],[330.52,1961.59],[325.58,1961.64]]),
    }],
    [956807624,[2157,2156,2158],{
      style:siding('#ecebe4','#8e8981'),
      fit:{parts:[gable([312.9,1972.6],11.29,6.19,1.551,240.691,2.69,3.98)]},
      add:[garage(.499,3.69,white),vent(.5,3),drain(.019),drain(.976),sash(.229,1.06,null,1.11,.85,'left')],
      driveway:drive([[336.35,1973.33],[328.98,1973.21],[322.85,1972.94],[318.42,1972.65]],[4.36,3.77,4.05,4.18]),
    }],
  ]);
  block(street,[341.34,2008.96],[
    [749735446,[2154,2153,2155,2158],{
      style:siding('#e8e6dd','#908c82'),
      fit:{parts:[{...gable([317.03,1993.14],20.17,11.14,1.598,241.03,6.38,9.52),type:'hip'}],
        foundation:{height:1.18,material:'brick',colour:'#874e3c'}},
      add:[sash(.214,1.11,null,1.02,1.62),sash(.38,.97,null,1.02,1.62),
        door(.585,'#604431',.42),lamp(.648),sash(.803,1.04,null,1.02,1.62),
        ...lights('front',[.182,.397,.662,.853],.934,4.03,1.67),
        ...lights('left',[.353,.571,.823],1.01,.97,1.57),...lights('left',[.353,.571,.823],1.01,4.03,1.66),
        porch(.021,.975,2.68,'shed',4,{postWidth:.216,roofRise:.76,postBase:brickFoot,
          postColour:white,colour:'#815238',railing:true,deckColour:'#935c46'}),
        chimney([320.83,1997.47],241.03,8.64,.79),drain(.035),drain(.959)],
      entryWalk:walk([[336.52,1992.4],[332.86,1992.49],[329.82,1992.51]]),
      driveway:drive([[336.87,2001.48],[329.1,2001.41],[319.06,2001.13],[311.66,2001.11]],[3.5,3.32,3.18,3.03]),
    }],
  ]);
  block(street,[341.16,2064.36],[
    [776990514,[2149,2147],{
      style:siding('#ebe9e4','#767574'),
      fit:{parts:sections(-0.0218, 240.65, [320.82, 2072.91, 5, 7.2, 4.3, 6.9, 'gable', 'd'], [316.22, 2073.16, 8.3, 6.6, 4.6, 8], [312.91, 2072.58, 6.6, 6.6, 4.6, 7.9, 'gable', 'd'])},
      add:[sash(.52, 1.15, null, .9, 1.55), gableLight(.52, 1.2, 4.3, 1.1), { ...kitVent(.52, 6), h: .5 }, door(.12, '#eeeeea', .5), porch(.02, .33, 2.9, 'shed', 5, { face: 'right', hipped: true, postWidth: .14, postShape: 'round', eave: 3.2, datum: 240.65, roofRise: .9, colour: '#5e6a63', postColour: '#f0efea', railing: true, balusterColour: '#5e6a63', deckColour: '#5e6a63', stepAt: .5 }), { ...door(.9, '#634432', .59), wallAt: [319.46, 2069.75] }, sash(.29, .8, null, .9, 1.4, 'right'), ...kitLights('right', [.48, .72], .9, .9, 1.4), ...kitLights('left', [.18, .42, .56], .95, .9, 1.45), gableLight(.55, .9, 5.2, 1.1, 'right'), gableLight(.445, 1.1, 5.1, 1.1, 'left')],
      planting:[bed(.226,2.65,.98,6,rose,1.05),bush(.873,1.29,1.12,'#406138',2.59)],
      entryWalk:walk([[336.32,2071.88],[331.57,2072.14],[325.84,2072.86]]),
      outline: [[324.47, 2075.33], [319.57, 2075.44], [319.61, 2077.24], [313.01, 2077.38], [312.98, 2075.88], [309.68, 2075.95], [309.54, 2069.35], [319.43, 2069.04], [319.46, 2070.44], [324.36, 2070.33]],
    }],
  ]);
}

// Elmdale Road bends east from Elm. The 2312 angle is closest to the
// portico, 2316 resolves the bay rhythm and column spacing head-on.
const elmdale = 'Elmdale Road';
const evergreen = '#344335';
survey(elmdale,[367.21,917.74],[
  [747,[2312,2313,2314,2316],{
    style:siding('#f0efe7','#918e82'),
    fit:{outlineWalls:false,floor:238.33},
    // Flush trim in the shade behind the six-column portico. Keep the
    // exposed left bay and its side returns in relief.
    amend:f=>f.kind==='window' && f.face==='front' && f.u>.26 ? {projectingCasing:false}:null,
    add:[
      ...[.332,.451,.73,.858].flatMap(u=>[
        sash(u,1.06,evergreen,.78,1.69),sash(u,1.06,evergreen,3.66,1.56)]),
      sash(.564,1.09,evergreen,3.66,1.56),
      {...door(.566,white,1.02),sidelights:true,style:'round-arch'},lamp(.508),lamp(.623),
      porch(.266,.974,2.25,'flat',6,{postShape:'round',postColour:white,postWidth:.275,
        datum:237.77,eave:6.04,deckColour:'#955842',roofColour:'#97988b'}),
      sash(.114,2.08,evergreen,.94,1.74),
      drain(.232),drain(.898),...lights('left',[.221,.439],1.02,1.01,1.5),
    ],
    planting:[...row([.113,.181,.249],1.69,1.36,'#425f2b',1.29),
      ...row([.304,.385,.46,.682,.765,.843,.914],1.57,1.04,'#536e32',2.92),
      bed(.394,3.59,.85,7,'#d8bbc1',3.69)],
  }],
]);
survey(elmdale,[397.04,925.25],[
  [787,[2317,2319,2321,2324],{
    style:siding('#83888c','#777976'),
    // The old roof fit already locates all three shed dormers. Retain
    // those centres and the chimney on the west gable.
    fit:{outlineWalls:false},
    amend:f=>f.kind==='dormer'?{w:1.84,wallHeight:1.39,windowWidth:1.09,windowHeight:1.08,
      material:'siding',colour:'#707777',projectingCasing:true}:null,
    add:[
      {...frontage.cladding(.32,.759,'brick','#c5aa88',3.17),face:'front'},
      ...[[0,.32],[.759,1]].map(([a,b])=>({...frontage.cladding(a,b,'siding','#777e85',2.87),vertical:true})),
      {...sash(.102,3.67,null,1.16,.72),panes:[3,1]},
      sash(.26,2.08,coal,.84,1.37),vent(.391,1.64),
      {...door(.501,'#524336',.82),double:true,w:1.65,sidelights:true},lamp(.457),lamp(.548),
      {...sash(.617,4.24,null,.67,1.68),panes:[4,2]},
      sash(.824,1.48,null,.86,1.17),{...sash(.936,2.69,null,1.19,.62),panes:[3,1]},
      drain(.012),drain(.98),...lights('left',[.206,.633],.84,.92,1.12),
    ],
    planting:[...row([.059,.144,.212,.292],.7,.63,'#657039',.9),
      bed(.421,2.53,1.17,7,'#ded4a3',1.34),bed(.568,2.46,1.29,7,'#ead4a6',1.38),
      ...row([.78,.825,.87,.919,.965],1.87,1.12,'#53692f',.92)],
  }],
]);
survey(elmdale,[434.85,926.78],[
  [749,[2325,2323,2327],{
    style:brick('#9c5f45','#9b9384'),
    add:[sash(.109,1.03,evergreen,.78,1.56),door(.486,'#624637',.65),lamp(.446),
      sash(.318,1.06,evergreen,.74,1.55),sash(.611,1.06,evergreen,.74,1.55),
      sash(.711,1.09,evergreen,.65,1.67),garage(.886,4.27,'#433c35'),
      porch(.196,.657,1.81,'shed',4,{postWidth:.139,postColour:white,roofRise:.34,
        deckColour:'#a08369',datum:239.01,eave:2.84}),
      drain(.03),drain(.748),...lights('left',[.235,.677],1.03,.88,1.24)],
    planting:[bush(.049,1.4,1.33,'#4e642f',1.04),bed(.258,2.35,.8,4,rose,2.21)],
    entryWalk:walk([[444.72,902.89],[440.32,900.52],[439.92,898.05]]),
  }],
  [792,[2324],{
    style:siding('#f0ece5','#817a74'),
    add:[garage(.501,5.89,white),lamp(.917),lamp(.079),
      {...top(.502,1.12,3.09,.95),panes:[1,1]},drain(.021),drain(.978)],
  }],
  [774,[2322],{
    style:siding('#f1f0e9','#8c8477'),
    fit:{partsFromRoof:false,parts:[gable([479.53,939.69],18.83,12.33,.34332,240.88,3.22,5.34),
      gable([479.68,935.25],15.03,10.35,1.91412,240.88,5.62,7.96)]},
    add:[sash(.103,1.09,evergreen,.81,1.43),sash(.103,1.08,evergreen,3.64,1.31),
      door(.261,white,.68),lamp(.304),sash(.261,.98,evergreen,3.64,1.31),
      sash(.435,1.09,evergreen,.81,1.43),sash(.435,1.08,evergreen,3.64,1.31),
      sash(.671,1.77,evergreen,.85,1.41),sash(.884,1.71,evergreen,.85,1.41),
      ...lights('left',[.228,.731],1.01,.89,1.46),drain(.018),drain(.963)],
    planting:[...row([.098,.168,.338,.403,.475],1.37,.71,'#596f3d',.92)],
  }],
]);

export function elmdaleGround(course) {
  // 2325: the large spruce is on the far side of the garage drive.
  // 2316: the colonnade has a striped lawn and a single street-side tree.
  return {...course,
    photoTreeExclusions:[...(course.photoTreeExclusions??[]),[444.5,905.5,22.8179,6,1]],
    photoTrees:[...(course.photoTrees??[]),[451.06,904.21,17.19,5.4,1],[392.02,896.64,10.36,3.32,0]],
    mownLawns:[...(course.mownLawns??[]),{bounds:[370.6,890.1,396.04,915.65],spacing:1.29}],
  };
}
