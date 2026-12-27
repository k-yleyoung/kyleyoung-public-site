// Street-level surveys in the south atlas. Camera positions are metres in the
// core frame. View numbers refer to the original Chillicothe Street References.
// Read the aligned outlines, preserving the DEM, collision and LiDAR records.
import { southElmHomes } from './elm-street-homes.js';
import { numberedStreetHomes } from './numbered-street-homes.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { sections, base as kitBase, triple, lights, gableLight, pair, stack } from './photo-kit.js';

const { cream, white, coal, cedar, sash, picture, door, lamp, drain, garage, porch,
  cladding, bed, bush, row, siding } = frontage;
const homes = new Map();
function block(street, camera, matches) {
  for (const [id, views, spec] of matches) {
    homes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

const drive = (path, widths, material = 'gravel') => ({ path, widths, material });
const walk = (path, w = 1.02) => drive(path, path.map(() => w), 'concrete');
const slate = '#777372';
const blush = '#bc6464';
const cottage = (colour, roof, trim) => ({ ...siding(colour, roof, trim), form: 'ranch', storeys: 1 });
const steel = (colour, roof, trim) => ({ ...cottage(colour, roof, trim), wall: 'metal', roofMaterial: 'metal' });
const skirt = (floor, colour = '#d7d6cd') => ({
  floor, foundation: { material: 'metal', colour, height: .91 },
});
const deck = (face, a, b, depth, paint = '#8c7459') => porch(a,b,depth,'none',0,{
  face, colour:paint, deckColour:paint, railPattern:'horizontal', railing:true, stepRails:true, stepRailColour:paint,
});
const slider = (face, u, w = 1.2, shutters, y = .85, h = 1.05) =>
  ({ ...sash(u,w,shutters,y,h,face), panes:[2,1] });
const fence = (path, height, colour) => ({ kind:'board-fence', path, height, colour });

export function fitSouthHomes(course) {
  if (!course.outerSouthAtlas || course.origin?.e !== 452450 || course.origin?.n !== 4406715) return;
  const replacements = [];
  for (let i = 0; i < course.buildings.length; ++i) {
    const b = course.buildings[i], spec = homes.get(b.id);
    if (!spec || b.kind !== 'house' || b.door || b.fit || b.style?.source === 'seen') continue;
    const base = Number.isFinite(spec.front) ? { ...b, front: spec.front } : b;
    const revised = applyStreetFit(base, spec);
    if (revised === base) continue;
    course.buildings[i] = revised;
    if (treeFixes.has(b.id)) replacements.push(treeFixes.get(b.id));
  }
  if (replacements.length) {
    course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...replacements.flatMap(f => f.remove)];
    course.photoTrees = [...(course.photoTrees ?? []), ...replacements.flatMap(f => f.add)];
  }
}

// Cowgill at Waples. North-facing broad side on the rail bend. The other
// trailers face the side drives. Only their narrow end windows face Cowgill.
block('Cowgill Street',[-101.45,2671.89],[
  [965331396,[1657,1662],{
    style:cottage('#c1c6c8','#bbbab6'),fit:skirt(232.54),
    add:[sash(.288,.67,null,.75,1.12),...[.215,.384,.607].map(u=>sash(u,.84,'#603942',.72,1.25,'left')),
      door(.699,white,.74,'left'),lamp(.662,'left'),deck('left',.635,.816,1.67,'#655f54'),drain(.957,'left')],
  }],
]);
block('Cowgill Street',[-106.08,2710.51],[
  [183340821,[1658,1659,1660,1661,1664],{
    style:steel('#c3beb2','#a29583','#705744'),fit:skirt(232.98,'#744f3d'),
    add:[slider('front',.507,1.49,null,1.12,1.15),slider('left',.712,1.37),sash(.382,.67,null,.99,.88,'left'),
      door(.594,cream,.62,'left'),lamp(.547,'left'),deck('left',.493,.735,2.17,'#8e795d'),
      slider('right',.283,1.41,null,1.15,.86),slider('right',.578,.77,null,1.27,.54),door(.701,cream,.71,'right')],
    driveway:drive([[-102.5,2708.7],[-96,2709.3],[-89,2710.7],[-79,2711.9],[-70,2711.4]],[4.3,5.8,5.6,6,5]),
    planting:[bed(.6,2.08,.59,3,blush,2.68)].map(f=>({...f,face:'left'})),
  }],
  [664507989,[1658,1659,1662],{
    style:steel('#d2c9ad','#b1ada1','#826b56'),fit:skirt(233.52,'#7f5f4e'),
    add:[slider('front',.51,1.28),sash(.182,.87,null,.79,1.13,'left'),door(.506,cream,.68,'left'),
      deck('left',.414,.614,1.39),slider('left',.704,1.34),slider('right',.647,1.33)],
  }],
]);

// Shared gravel court between the two rows. The white skirting is ribbed
// sheet metal. Keep the blind ends clear of invented porch roofs and doors.
block('Cowgill Street',[-105.96,2741.01],[
  [464673438,[1664,1665,1666,1670],{
    style:cottage('#e0dfd6','#b1b8b5','#d5d7d0'),fit:skirt(233.65),
    add:[slider('front',.502,1.38,coal),sash(.204,.75,null,.84,1.19,'right'),
      slider('right',.51,1.34,coal),door(.672,white,.76,'right'),lamp(.707,'right'),
      deck('right',.597,.754,1.6),sash(.861,.86,null,.81,1.13,'right')],
  }],
  [99885242,[1663,1665,1666],{
    style:steel('#b5b4a6','#bdbdb3','#e0e0d8'),fit:skirt(233.95),
    add:[sash(.5,.77,'#eeeae2',.66,1.29),slider('right',.27),door(.493,cream,.61,'right'),
      deck('right',.419,.569,1.51),sash(.793,.84,null,.89,1.12,'right')],
    driveway:drive([[-102.5,2743.7],[-96.5,2743.9],[-89.4,2744.2],[-85.4,2745.7],[-77.7,2746.3]],
      [6.3,11.8,13.3,6.2,5.8]),
  }],
  [556931875,[1663,1666,1670,1671],{
    style:steel('#ecebe4','#b5b5ac','#deddd5'),fit:skirt(234.25,'#c0c0b7'),
    add:[slider('front',.57,1.49,'#302f30'),sash(.245,.79,null,.86,1.11,'left'),
      slider('left',.492,1.26,coal),door(.618,white,.75,'left'),lamp(.654,'left'),
      deck('left',.531,.701,1.5,'#827865'),slider('left',.843,1.31)],
    driveway:drive([[-102.5,2745.2],[-94.2,2751],[-89.1,2752.4],[-82.3,2752.4]],[3.4,5.4,7.7,7.1]),
  }],
]);

block('Cowgill Street',[-105.61,2771.19],[
  [951870117,[1667,1668,1674],{
    style:cottage('#d8d4be','#a79980'),
    add:[sash(.37,.95,'#f4f2e6'),door(.2,'#887650'),lamp(.27),sash(.77,1.1,'#9c8c6c'),
      porch(0,.51,1.9,'shed',3,{roofRise:.5,railing:true,postWidth:.107,chairs:[{at:.23,out:1.37}]}),drain(.53)],
    planting:[bush(.581,1.28,1.31,'#98a455',1.62),bush(.909,1.22,.91),bed(.785,3.28,.71,5,blush,1.96)],
    driveway:drive([[-109.1,2764.7],[-120,2764.6],[-134,2765]],[3.67,2.96,3.3]), fit: { parts: sections(-0.0088, 232.16, [-128.41, 2758.14, 6.6, 4.4, 3.3, 5.75], [-129.51, 2752.75, 6.2, 8.9, 3.5, 5.65, 'gable', 'd'], [-133.61, 2758.29, 6.4, 7.2, 3.4, 4.4, 'gable', 'd']), roofOutline: [[-137.28, 2761.62], [-137.34, 2755.02], [-134.04, 2754.99], [-134.09, 2749.59], [-124.99, 2749.51], [-124.93, 2755.91], [-126.13, 2755.92], [-126.08, 2761.52]] }, outline: [[-136.79, 2761.11], [-136.84, 2755.41], [-133.54, 2755.39], [-133.58, 2750.19], [-125.68, 2750.12], [-125.64, 2755.32], [-127.04, 2755.33], [-126.99, 2761.03]],
  }],
  [132310652,[1672,1674],{
    style:steel('#a49d8f','#e0ded7'),fit:skirt(233.36,'#b6b5a9'),
    add:[sash(.55,.86,cream,.63,1.32),slider('left',.284,1.26),slider('left',.73,1.2),
      door(.469,cream,.71,'left'),deck('left',.394,.57,1.82,'#6e614a'),
      cladding(0,1,'metal','#e6e5da',.057,-.053),fence([[-121.9,2768.4],[-134,2768.6]],1.66,'#978a75')],
    planting:[...row([.16,.414,.662,.894],1.51,.72,'#536d31',1.11),
      ...row([.19,.5,.79],1.94,1.78,'#4c692b',6.1)],
    driveway:drive([[-109.1,2779.7],[-117.1,2779.8],[-124.6,2779.7],[-143.4,2779.9]],[4.45,3.18,3.04,3.51]),
  }],
  [500510248,[1672,1676,1678],{
    style:{ ...steel('#eef0ec', '#5d5d60'), wall: 'siding', roofMaterial: 'shingle', form: 'cottage', porch: 'none' },fit:{ ...skirt(233.69,'#bcb8a6'), parts: sections(-0.0088, 233.69, [-141.29, 2786.07, 5.3, 13.1, 2, 3, 'gable', 'd']), blankFaces: ['front'] },
    add:[...[.12,.35,.55,.78].map(u=>sash(u,.7,null,.55,1.05,'left')),...[.25,.6].map(u=>sash(u,.7,null,.55,1.05,'right')),
      door(.43,'#e6e8e4',.3,'right')],
    outline: [[-147.61, 2788.52], [-147.66, 2783.72], [-134.96, 2783.61], [-134.91, 2788.41]],
  }],
]);
block('Cowgill Street',[-104.71,2801.7],[
  [709847320,[1676,1677,1678],{
    style:steel('#cac8ae','#a29986'),fit:skirt(233.94,'#8e8d74'),
    add:[slider('front',.358,1.21,'#e3ded0'),slider('left',.562,1.13),door(.847,cream,.83,'left'),
      deck('left',.782,.923,1.31)],
    planting:[bush(.21,1.69,1.04),bush(.528,1.6,.86),bush(.842,1.93,1.39)],
  }],
]);
block('Cowgill Street',[-104.26,2822.17],[
  [319943845,[1677,1679],{
    style:cottage('#e7e5db','#a6a392'),fit:skirt(234.54,'#d3d2c7'),
    add:[sash(.496,.99,coal,.58,1.28),slider('left',.805,1.02,coal),door(.611,white,.82,'left'),
      deck('left',.491,.689,1.54,'#ae8a61'),slider('left',.318,.99,coal),sash(.131,.78,null,.8,1.15,'left')],
    driveway:drive([[-108.1,2823.9],[-114.3,2824],[-120.7,2823.5],[-129.1,2823.3]],[4.3,3.58,3.45,4.1]),
  }],
]);

// Samuel. The bend by the tracks exposes the side of the long, pale grey
// house, its offset cross-gable over triple lights and a broad lattice deck.
block('Samuel Street',[-185.34,2681.22],[
  [668258384,[1650,1652,1654],{
    style:cottage('#c4c6c4','#afa99a','#ede9dc'),
    add:[sash(.083,1.14,null,.96,1.19),slider('front',.282,1.47),slider('front',.627,2.23,null,.78,1.22),
      door(.746,cream,.25),lamp(.786),sash(.836,.93),drain(.981),
      porch(.538,.943,3.74,'none',0,{skirt:'lattice',railing:true,railPattern:'open',colour:'#8b896b',chairs:[{at:.35,out:1.6}]}),
      porch(.546,.768,.68,'gable',0,{roofOnly:true,roofRise:.7,gableSiding:true})],
    fit:{floor:229.18,foundation:{material:'metal',height:.66,colour:'#d4d3cb'},blankFaces:['left']},
  }],
]);
block('Samuel Street',[-204.69,2691.02],[
  [825677339,[1651,1653],{
    style:cottage('#d6d6d1','#938e81'),fit:{blankFaces:['left','right','back'], parts: sections(-0.3775, 228.19, [-223.09, 2702.65, 6.3, 12.7, 2.55, 3.85, 'hip', 'd'])},
    add:[garage(.504,4.43,'#cececa'),drain(.034)],
    driveway:drive([[-209.18,2709.4],[-213.45,2708.86],[-217.31,2703.06]],[4.1,5.4,5.06],'concrete'),
  }],
  [6996690,[1649,1651,1653],{
    style:cottage('#e8e6db','#9f9a8d'),
    add:[sash(.187,.85,null,.79,1.15),slider('front',.52,1.53),door(.656,'#895e43'),lamp(.707),
      sash(.756,.9,null,.83,1.09),sash(.485,.88,null,.85,1.08,'right'),
      porch(.426,.796,2.41,'shed',4,{postColour:'#916448',postWidth:.132,colour:'#996e54',roofRise:.48,
        railing:[0,.47],railPattern:'horizontal',deckColour:'#8f6445',chairs:[{at:.244,out:1.06}]})],
    driveway:drive([[-209.2,2723.09],[-216.25,2723.22],[-228.72,2722.75]],[3.42,3.1,3.31]),
    planting:[bed(.543,2.75,.63,4,blush,2.9)],
  }],
]);

block('Samuel Street',[-205.69,2742.87],[
  [555716379,[1643,1648],{
    style:cottage('#e6e7de','#979185'),
    fit:{floor:231.28,foundation:{colour:'#88877c',height:.58},parts:sections(-0.0098, 231.28, [-220.1, 2758.69, 7.4, 4.6, 2.7, 4.7], [-226.5, 2758.7, 6.5, 12.6, 2.4, 4.45, 'gable', 'd'])},
    add:[sash(.192,.94),door(.504,'#615443'),lamp(.399),sash(.805,.9),drain(.047),
      porch(.117,.903,2.12,'shed',4,{postWidth:.078,postColour:'#554833',railPattern:'open',railing:[.55,1],
        chairs:[{at:.741,out:1.36,angle:.2}]}),sash(.17,.85,null,.85,1.2,'right'),slider('right',.44,1.13,null,1.14,.8),sash(.7,.7,null,.95,1.05,'right'),sash(.3,.8,null,.85,1.2,'left'),sash(.8,.85,null,.85,1.2,'left')],
    entryWalk:walk([[-208.8,2758.55],[-213.6,2758.64],[-215.88,2758.66]]),
    driveway:drive([[-209.23,2750.75],[-218.39,2750.86],[-234.14,2751.32]],[4.1,3.08,2.95]),
    outline: [[-217.96, 2762.17], [-218.13, 2754.97], [-222.43, 2755.01], [-222.43, 2755.51], [-232.83, 2755.61], [-232.76, 2762.11], [-222.36, 2762.01], [-222.36, 2762.21]],
  }],
]);

// Yellow cottage with the porch on its south end and an adjoining garage
// tucked up to the clapboard home next door. Leave the north gable blank.
block('Samuel Street',[-204.86,2773.4],[
  [290772834,[1642,1644,1645,1646,1647],{
    style:cottage('#dedcc0','#84776d','#e0dac5'),
    fit:{floor:232.19,foundation:{height:.51,colour:'#90918b'},parts:sections(3.1322, 232.19, [-185.4, 2774.74, 11.5, 9.1, 2.4, 4.15, 'gable', 'w', { eaves: [2.4, 2.9], ridgeAt: [-186.26, 2773.8] }], [-190.92, 2777.19, 6.7, 2.4, 2.05, 2.95, 'shed', 'w', { eaves: [2.95, 2.05] }]), roofOutline: [[-180.9, 2768.95], [-180.79, 2780.45], [-192.09, 2780.55], [-192.15, 2773.86], [-189.95, 2773.83], [-190.0, 2769.03]]},
    add:[sash(.15,1.09,null,1.23,.96),sash(.45,.89,null,.89,1.2),door(.71,'#ddd2b3',.39),
      sash(.88,.8,null,.98,1.08),lamp(.65),drain(.037),
      porch(.42,1,2.3,'main',3,{surveyedSupports:true,eave:1.95,datum:232.19,postColour:'#3c3832',postWidth:.087,roofRise:.54,chairs:[{at:.74,out:1.22}]}),
      {kind:'chimney',at:'ridge',u:.642,colour:'#8d5344'}],
    driveway:drive([[-201.31,2781.97],[-194.31,2782.02],[-185.04,2781.98],[-177,2782]],[3.38,2.75,2.82,3.1]),
    planting:[...row([.117,.212,.309,.413,.51],1.15,.71,'#436027'),bush(.598,.62,.57,'#52623c')],
    outline: [[-181.3, 2769.35], [-181.2, 2780.05], [-189.5, 2780.13], [-189.6, 2769.43]],
  }],
  [1023086162,[1636,1639,1642,1645,1647],{
    style:cottage('#e0d8c3','#ae896f'),fit:{blankFaces:['left']},
    add:[garage(.151,3.05,'#d5d2c6'),door(.349,white,.47),lamp(.406),slider('front',.536,1.27),sash(.836,1.31),
      drain(.014),drain(.965),porch(.438,.951,1.76,'none',0,{railing:[0,.64],colour:'#8b7554',railPattern:'horizontal',
        deckColour:'#917759'}),sash(.141,.77,null,.94,1.13,'right'),sash(.643,.71,null,.96,1.23,'right'),
      sash(.817,.71,null,.96,1.23,'right')],
    driveway:drive([[-201.34,2786.5],[-197.83,2786.67],[-191.24,2786.82]],[5.2,5.57,3.63]),
  }],
  [862016562,[1643],{
    style:steel('#b8b7aa','#949082','#787464'),fit:{blankFaces:['left','right','back']},
    add:[garage(.5,4.53,'#8e8c7f','front',3.9),drain(.963)],
    driveway:drive([[-208.98,2781.12],[-216.2,2781.63],[-223.99,2780.68]],[3.66,3.28,4.49]),
  }],
  [971644842,[1627,1637,1643,1648],{
    style:{...cottage('#e1dfd4','#527c73'),roofMaterial:'metal'},
    fit:{parts:[{c:[-227.54,2796.4],w:15.27,d:9.36,angle:1.55,ridgeDir:1.55,type:'gable',datum:232.099,eave:2.73,ridge:5.14}]},
    add:[sash(.162,1.24,cream),door(.386,'#a13f32',.74),lamp(.464),sash(.627,1.16),sash(.823,.92),
      drain(.959),porch(.055,.93,1.94,'shed',4,{postColour:'#d9d6c1',roofRise:.46,chairs:[{at:.74,out:1.14}]}),
      sash(.215,.79,null,.79,1.12,'right'),sash(.638,.93,null,.88,1.11,'right')],
    driveway:drive([[-208.57,2788.28],[-219.4,2788.53],[-231,2788.5]],[4.2,2.86,3.16]),
    planting:[bush(.087,1.46,.9,'#637639',2.48),bed(.731,3.86,.76,5,'#cc6f58',2.67)],
  }],
]);

block('Samuel Street',[-204.26,2804.33],[
  [366008698,[1628,1630,1636,1638],{
    style:cottage('#eee9dc','#b78768'),fit:{floor:233.31,foundation:{height:.61,colour:'#a4a094'},
      parts:[{c:[-188.3,2808.7],w:13.4,d:8.6,angle:1.553,ridgeDir:3.124,type:'gable',datum:232.795,eave:3.17,ridge:5.3}]},
    add:[slider('front',.168,1.89,null,.75,1.34),door(.48,'#d3c8a6',.39),lamp(.395),
      porch(.266,.66,2.54,'gable',2,{roofRise:.99,postWidth:.128,gableMaterial:'siding',gableColour:'#e9e2cf',roofTieIn:2.16,
        chairs:[{at:.21,out:1.2,angle:.26}]}),slider('front',.817,1.81,null,.76,1.31),drain(.971)],
    driveway:drive([[-201.08,2801.49],[-195.2,2801.89],[-187,2801.93],[-174.1,2801.7]],[2.91,2.7,2.9,4.5]),
    entryWalk:walk([[-200.82,2808.91],[-197.21,2808.9]],1.34),
    planting:[bed(.153,2.44,.61,3,'#c99547',1.27),bed(.823,1.72,.78,3,'#b86548',1.16)],
  }],
  [336904971,[1627,1629,1640,1641],{
    style:cottage('#f0efe7','#968e83'),fit:{blankFaces:['left']},
    add:[slider('front',.278,1.46),door(.487,'#393435',.88),lamp(.407),slider('front',.785,1.49),
      porch(.167,.928,1.38,'gable',1,{postColour:'#906748',roofRise:.56,gableMaterial:'siding',gableColour:white}),
      sash(.287,.79,null,.92,1.14,'right'),sash(.653,.77,null,.94,1.12,'right'),drain(.962)],
    entryWalk:walk([[-207.72,2816.7],[-213.52,2816.53],[-219.34,2816.39]]),
    driveway:drive([[-207.99,2823.12],[-218.7,2823.09],[-230.14,2823.09]],[4.3,3.14,3.13]),
  }],
]);

block('Samuel Street',[-203.74,2825.65],[
  [907588969,[1628,1630,1638],{
    style:cottage('#b0a796','#8d8078'),
    add:[garage(.205,3.26,cream),drain(.023),lamp(.361),slider('front',.675,1.86,coal,.76,1.19),door(.904,white,.58),
      porch(.803,.984,1.68,'shed',2,{postColour:coal,postWidth:.068}),sash(.359,1.22,null,.94,1.2,'left'),
      { ...pair(.38, 1.2, 2.9, 1.2, 'left'), gable: true }],
    driveway:drive([[-200.6,2822.63],[-195.38,2822.13],[-188.53,2821.46]],[4.71,3.99,3.6]), fit: { parts: sections(3.1322, 233.32, [-185.26, 2825.19, 14.1, 7.4, 2.9, 5.15], [-187.19, 2821.66, 3.4, 3.8, 3.2, 4.9, 'gable', 'd'], [-189.17, 2829.38, 6.4, 3.1, 2.6, 3.5, 'shed', 'w', { eaves: [3.5, 2.6] }]) },
  }],
  [470874661,[1629,1634],{
    style:steel('#d2d0c3','#9a998d'),fit:{blankFaces:['left','right','back']},
    add:[garage(.485,4.93,'#bab8ae','front',3.45),drain(.04)],
  }],
]);

block('Jameson Street',[-200.39,2856.83],[
  [303291827,[1629,1640,1641,1634,1635],{
    style:{...cottage('#89857d','#b9b4a8'),roof:'hip',roofMaterial:'metal'},
    add:[door(.439,'#706150'),lamp(.361),sash(.706,.93),sash(.883,.91),
      porch(.276,.649,1.83,'gable',2,{roofRise:.77,postWidth:.092,roofTieIn:1.89,postColour:'#dcdad1',
        gableMaterial:'siding',gableColour:'#928b7d'}),drain(.952),sash(.183,.84,null,.77,1.29,'right'),
      sash(.603,.91,null,.81,1.22,'right'),{kind:'chimney',u:.565,colour:'#ab6045'}],
    planting:[bed(.643,2.99,.87,4,'#aa6b48',2.5)],
  }],
  [721984139,[1631,1632],{
    style:{ ...cottage('#ebebdf','#949088'), roofColour: '#c3c8ca', roofMaterial: 'metal' },add:[sash(.23,.99),door(.56,white),lamp(.619),sash(.744,1.26),
      porch(.461,.662,1.74,'shed',2,{postWidth:.096}),sash(.721,1.03,null,.79,1.2,'left'),
      porch(.03, .97, 1.7, 'main', 5, { face: 'left', surveyedSupports: true, eave: 2.6, datum: 233.5, colour: '#8c857b', postWidth: .14, deckColour: '#8a857c' }), door(.35, '#e4e2da', .4, 'left'), sash(.2, .9, null, .8, 1.25, 'left')],
    planting:[bush(.413,2.07,2.11,'#668236',1.63),bush(.151,2.22,2.6,'#45642b',1.38),bush(.872,1.98,1.79,'#708445',1.7)],
    outline: [[-179.77, 2841.23], [-177.12, 2841.2], [-177.05, 2849.16], [-190.73, 2849.28], [-190.83, 2838.67], [-179.8, 2838.57]], fit: { roofOutline: [[-179.77, 2841.23], [-177.12, 2841.2], [-177.05, 2849.16], [-192.43, 2849.3], [-192.53, 2838.69], [-179.8, 2838.57]] },
  }],
]);

// The Williams / Waples corner has a two-door garage on Waples and a
// low, boarded-up bungalow across the road from the Williams storage yards.
block('Waples Street',[32.32,2672.63],[
  [1060139044,[1382,1383],{
    style:cottage('#b8a489','#79756d'),add:[garage(.116,2.97,white),garage(.245,2.92,white),lamp(.181),
      door(.34,'#6c574d',.53),sash(.451,1.49),sash(.549,1.28),sash(.63,.97),door(.692,'#705649',.69),
      porch(.446,.781,1.54,'none',0,{railing:true,railPattern:'horizontal',colour:'#85614e',deckColour:'#7d5d4b'}),
      slider('front',.86,2.18),drain(.983)],
    driveway:drive([[26.7,2675.5],[27.22,2678.9],[27.88,2684.1]],[6.68,6.98,7.62],'concrete'),
  }],
]);
block('Williams Street',[-6.32,2707.16],[
  [617035837,[1383,1387],{
    style:siding('#dcdad4','#aaa69d'),add:[sash(.88,.8,null,1,1.2,'left'),stack([10.68, 2724.98],234.54,5.6,'#8d7f74',.7,.6),door(.62,'#817967',.82),sash(.823,1.44),
      porch(.42,.99,2.06,'shed',3,{postColour:'#777974',postWidth:.074,roofRise:.52}),drain(.96)],
    planting:[bush(.198,2.59,2.69,'#62823f',2.58),bush(.281,1.48,1.52,'#6c8844',3.42)], fit: { parts: sections(3.1322, 234.54, [10.63, 2724.28, 9.4, 5.1, 2.7, 4.75], [21.62, 2723.88, 8.4, 17.5, 2.4, 4.35, 'gable', 'd', { eaves: [2.9, 2.4], ridgeAt: [22.06, 2722.38] }], [21.07, 2717.83, 3.9, 17.9, 2.1, 2.35, 'shed', 'd', { eaves: [2.1, 2.4] }]), roofOutline: [[30.3, 2715.7], [30.41, 2728.0], [13.21, 2728.16], [13.22, 2728.96], [8.12, 2729.01], [8.03, 2719.61], [11.83, 2719.57], [11.8, 2715.57]] }, outline: [[30.0, 2715.9], [30.11, 2727.6], [12.81, 2727.76], [12.82, 2728.66], [8.52, 2728.7], [8.44, 2720.0], [12.04, 2719.97], [12.0, 2715.77]],
  }],
  [528172463,[1384,1386],{
    style:{...cottage('#b4a285','#927668','#e0d4bb'),wall:'wood',roof:'hip'},
    add:[sash(.213,1.01),door(.508,'#ded5c4',.88),sash(.777,1.01),drain(.932),
      porch(.056,.871,1.75,'shed',3,{postColour:'#937557',postWidth:.087,roofRise:.43,chairs:[{at:.24,out:1.03}]})],
    driveway:drive([[-9.52,2722.41],[-18.4,2722.7],[-35.33,2722.44]],[3.73,3.13,3.31]),
  }],
]);
block('Williams Street',[-6.63,2738.45],[
  [114783350,[1384,1386],{
    style:cottage('#ded8c8','#a19a8a'),add:[sash(.152,1.08),door(.344,'#e3dcca'),lamp(.385),
      slider('front',.572,1.67,coal),slider('front',.847,1.56),drain(.964),
      porch(.115,.454,1.68,'shed',3,{postWidth:.092,postColour:'#aa9d89'}),sash(.454,.84,null,1.01,.98,'right')],
  }],
  [1069506220,[1387,1388,1389],{
    style:steel('#e1e2dc','#d5d4cc'),fit:{blankFaces:['left','right','back']},
    add:[garage(.252,3.04,'#e3e3de'),garage(.749,3.16,'#dcdcd6'),drain(.023),drain(.981)],
    driveway:drive([[-3.04,2744.3],[2.15,2742.8],[8.42,2739.34]],[5.7,7.71,9.21]),
  }],
  [484244471,[1385,1392,1394],{
    style:{...cottage('#cabfa5','#817c6d'),wall2:null, wallColour: '#6c705f'},
    fit:{ floor: 235.71, ...kitBase(.6, '#8f6a50', 'brick') },
    add:[porch(.42, .72, 2.6, 'gable', 2, { face: 'left', roofRise: .75, gableFill: true, gableColour: '#e6e4da', gableMaterial: 'siding', postWidth: .14, colour: '#eeeeea', railing: [.4, 1], deckColour: '#a67b51', stepAt: .2 }), door(.6, '#8c6544', .5, 'left'), sash(.12, 1.9, null, .9, 1.4, 'left'), triple(.32, 2.2, .85, 1.45, 'left'), triple(.83, 2.6, .85, 1.45, 'left'), sash(.25, 1, null, .95, 1.3), sash(.72, 1, null, .95, 1.3), ...lights('right', [.2, .5, .8], 1, .95, 1.3), ...lights('back', [.3, .7], 1, .95, 1.3)],
    planting:[bush(.179,1.58,.91),bush(.693,1.69,.93),bush(.863,1.47,1.03),bush(.061,1.96,2.09,'#597642',3.38)],
    driveway:drive([[-9.64,2747.76],[-23.93,2747.77],[-36.41,2747.62]],[4.03,3.4,3.19]),
    outline: [[-37.97, 2760.75], [-38.05, 2752.85], [-20.65, 2752.68], [-20.57, 2760.57]],
  }],
]);
block('Williams Street',[-6.4,2769.19],[
  [504420968,[1388,1389,1390],{
    style:steel('#e6e6dd','#c9ccc6'),fit:{blankFaces:['left','right','back']},
    add:[garage(.136,3.21,'#e1ddd3'),garage(.374,3.16,'#ece9df'),garage(.613,3.18,'#d9d8d0'),
      garage(.837,3.11,'#dfdbd1'),drain(.01),drain(.975)],
    driveway:drive([[-2.84,2756.39],[1.63,2757.2],[8.37,2757.34]],[10.56,13.87,14]),
  }],
]);
block('Williams Street',[-4.36,2791.37],[
  [437382439,[1391,1394],{
    style:{...cottage('#e7e6e1','#6f6a69'),form:'one-and-half',roof:'gable'},
    fit:{floor:235.27,foundation:{height:.55,colour:'#827665',material:'block'},parts:[
      {c:[-30.6,2798.6],w:16.52,d:9.81,angle:1.589,ridgeDir:1.589,type:'gable',datum:234.755,eave:4.02,ridge:8.61},
    ]},
    add:[slider('front',.175,1.56,null,.86,1.61),door(.437,'#72594b',.37),lamp(.356),slider('front',.732,1.62,null,.86,1.61),
      {...slider('front',.496,1.55,null,4.14,1.61),gable:true},drain(.952),
      porch(.082,.884,2.14,'shed',4,{postWidth:.128,postColour:'#e3e0d8',roofRise:.79}),
      {kind:'dormer',face:'right',pos:[-30.4,2795.16],style:'gable',w:3.02},
      slider('right',.17,1.71,null,.87,1.54),slider('right',.656,1.34,null,.87,1.5)],
    entryWalk:walk([[-7.82,2799.26],[-13.87,2799.11],[-20.52,2799.34]]),
    planting:[bush(.047,1.54,1.21),bush(.908,2.56,2.41,'#617948'),bush(.802,1.81,1.69,'#50682f',1.46)],
  }],
  [319236765,[1393,1395],{
    style:steel('#dad7c5','#c4bcaa'),fit:skirt(235.62,'#b3b1a8'),
    add:[slider('front',.515,2.2,null,.72,1.21),slider('right',.132,1.29),sash(.691,.74,null,.9,1.03,'right'),
      door(.432,'#e7e1ce',.76,'right'),deck('right',.352,.538,1.86,'#90836b')],
    planting:[bush(.851,1.89,1.72,'#416134',1.24),bush(.541,1.61,1.08,'#415c2e',1.26)],
  }],
]);
block('Williams Street',[-4.96,2822.01],[
  [566443243,[1393,1395,1396],{
    style:cottage('#8b99aa','#80776c','#e9e8e2'),fit:{floor:235.16,foundation:{height:.62,colour:'#8f877b'}},
    add:[{kind:'window',style:'bay',face:'left',u:.42,w:2.3,h:1.6,y:.8},sash(.75,.9,null,.7,1.6,'left'),slider('front',.163,1.19,'#d6d4c9'),door(.399,'#5d563c',.55),lamp(.471),sash(.786,1.53,cream,.68,1.38),
      porch(.027,.558,2.24,'shed',3,{postColour:'#e4dccc',postWidth:.114,skirt:'lattice',deckColour:'#80604b',
        chairs:[{at:.216,out:1.12}]}),drain(.93)],
    driveway:drive([[-1.46,2830.93],[11.1,2830.91],[26.9,2830.56]],[4.62,3.28,3.03]),
    planting:[bush(.898,1.18,.7),bed(.683,1.96,.61,3,'#a65f56',1.18)],
  }],
  [126069264,[1396,1397],{
    style:cottage('#d8c7a4',slate),add:[sash(.167,.81),door(.483,'#6c543e'),lamp(.368),sash(.807,1.16),drain(.039),
      porch(.327,.716,1.53,'gable',2,{roofRise:.69,gableMaterial:'siding',gableColour:'#d7caa9',postColour:'#88694a'}),
      sash(.262,.83,null,.77,1.21,'right'),sash(.651,.82,null,.79,1.2,'right')],
    planting:[bed(.752,2.01,.78,4,'#b77e59',1.14)], fit: { parts: sections(-1.5249, 234.5, [14.5, 2839.36, 9.54, 6.37, 2.46, 4.46, 'gable', 'd']) },
  }],
]);

// South of Jameson, and the raised porch with a side sun deck by East Street.
block('Jameson Street',[-5.83,2852.01],[
  [71113929,[1397,1398,1401],{
    style:cottage('#eeeae1','#776d61'),add:[slider('front',.188,1.66,coal),sash(.44,.96,coal),
      door(.685,'#a28a6c'),lamp(.639),slider('front',.838,1.51,coal),drain(.981),
      porch(.572,.774,1.86,'gable',2,{roofRise:.86,gableMaterial:'siding',gableColour:white}),
      sash(.25,1.1,coal,null,null,'left'),door(.5,'#eeeeea',null,'left'),sash(.75,1.1,coal,null,null,'left'),
      {kind:'board-fence',finish:'woven-wire',path:[[7.23,2892.96],[7.12,2870.43]],height:1.05,colour:'#afb4ae'},
      porch(0, 1, 2, 'main', 4, { face: 'left', surveyedSupports: true, eave: 2.5, datum: 233.88, colour: '#eeeae1', postWidth: .18, deckColour: '#8a857c', stepAt: .5 }), { kind: 'dormer', face: 'left', pos: [20.47, 2875.26], style: 'shed', w: 2.6, wallHeight: 1, rise: .4 }, gableLight(.196, .7, 3.4, .9)], fit: { parts: sections(3.1322, 233.88, [20.09, 2877.56, 9.8, 8.2, 2.5, 5.25, 'gable', 'd'], [19.52, 2885.87, 7.2, 9.1, 2.7, 4.2]), roofOutline: [[24.14, 2872.63], [24.23, 2882.33], [24.03, 2882.33], [24.1, 2889.43], [15.0, 2889.51], [14.93, 2882.41], [16.03, 2882.4], [15.94, 2872.7]] }, outline: [[24.16, 2874.63], [24.23, 2882.33], [24.03, 2882.33], [24.1, 2889.43], [15.0, 2889.51], [14.93, 2882.41], [16.03, 2882.4], [15.96, 2874.7]],
  }],
]);
block('Williams Street',[-3.97,2864.55],[
  [774747030,[1400,1404],{
    style:cottage('#e9e6da','#c3beb2'),add:[
      
      drain(.96),
      ...[.33,.58,.8].map(u=>sash(u,.95,null,.6,1.7)),sash(.14,.95,null,.6,1.7,'left'),door(.55,'#bcb399',.4,'left'),sash(.8,1.0,null,.6,1.7,'left'),porch(.32,1,2.3,'main',4,{face:'left',surveyedSupports:true,railing:[0,.6],stepAt:.72,postWidth:.24,colour:'#efece2',postColour:'#efece2',postBase:{width:.45,height:.95,material:'brick',colour:'#a16550'}}),sash(.7,.95,null,.6,1.6,'back')], fit: { parts: sections(-1.582, 233.22, [-22.44, 2875.79, 12.8, 10.4, 3, 5.4, 'hip']), roofOutline: [[-16.29, 2880.36], [-28.48, 2880.66], [-28.72, 2871.12], [-16.53, 2870.82]] }, outline: [[-18.83, 2870.85], [-18.66, 2877.44], [-16.36, 2877.42], [-16.29, 2880.36], [-28.48, 2880.66], [-28.72, 2871.12]],
  }],
]);
block('Williams Street',[-2.9,2924.22],[
  [29282046,[1402,1406],{
    style:cottage('#849398','#a1a490'),add:[sash(.109,.92),slider('front',.434,1.41,white,.63,1.39),
      cladding(.302,.542,'siding','#dedbd0',2.18,.082),sash(.155,.92,null,.88,1.11,'right'),door(.343,white,.38,'right'),
      lamp(.405,'right'),slider('right',.674,1.37),drain(.968)],
    driveway:drive([[.28,2901.42],[9,2901.84],[27,2902.1]],[3.62,3.46,3.41]),
  }],
  [724773016,[1402,1406],{
    style:{...cottage('#8b9193','#74968b'),roofMaterial:'metal'},fit:{floor:233.27,foundation:{height:.93,colour:'#807f7b',material:'block'},
      parts:[{c:[19.85,2925.99],w:11.25,d:10.21,angle:-.141,ridgeDir:1.43,type:'gable',datum:232.49,eave:3.44,ridge:5.77}]},
    add:[slider('front',.178,1.49,cream),door(.642,'#63514b'),lamp(.568),sash(.858,.86,white),
      porch(.033,.479,2.77,'none',0,{railing:[0,1],railPattern:'open',deckColour:'#8e654d',colour:'#936a52',
        chairs:[{at:.232,out:1.22},{at:.443,out:1.4}]}),
      porch(.48,.841,2.77,'gable',2,{roofRise:.89,gableMaterial:'siding',gableColour:'#8b9193',roofTieIn:1.92,
        postColour:'#eeeadd',deckColour:'#8e654d',colour:'#936a52',stepRails:true,stepRailColour:'#8e654d'}),drain(.962)],
    driveway:drive([[.52,2933.98],[7.6,2933.81],[15.88,2933.44]],[4.21,3.42,3.87]),
  }],
]);
block('East Street',[-10.35,2955.91],[
  [25977791,[1409,1410,1411],{
    style:cottage('#ecebe2','#61584d'),fit:{floor:231.09,foundation:{height:.59,material:'block',colour:'#99948c'}},
    add:[sash(.223,1.17,'#817166'),door(.493,'#dcdad1',.42),lamp(.554),sash(.728,1.14,'#817166'),
      porch(.347,.614,1.47,'none',0,{stepRails:true,stepRailColour:'#c1bdb4'}),
      porch(.061,.442,2.21,'shed',3,{face:'left',postWidth:.083,postColour:'#44453e',railPattern:'open',railing:[0,.5]}),
      slider('left',.25,1.61),{kind:'chimney',at:'ridge',u:.646,colour:'#afa69c'}],
    entryWalk:walk([[-27.23,2959.39],[-27.25,2966.92]],.88),
  }],
]);
block('Williams Street',[-1.73,2962.62],[
  [794488165,[1408],{
    style:cottage('#eeeade','#977a67'),add:[sash(.156,.96,coal),door(.415,'#694e39'),lamp(.466),
      slider('front',.742,1.39,coal),drain(.949),slider('right',.439,1.53,coal)],
    driveway:drive([[9.23,2959.45],[9.53,2971.73],[9.74,2984.46]],[3.59,3.1,3.46]),
  }],
]);
block('Williams Street',[-4.1,2997.66],[
  [69284126,[1413,1416],{
    style:cottage('#ebe7d9','#a7937d'),add:[picture(.291,3.38,.82,1.23),slider('front',.659,1.02,coal,1.51,.49),sash(.825,.99,coal),
      door(.177,'#64554a',.65,'left'),lamp(.256,'left'),drain(.029),slider('right',.323,1.46,coal),slider('right',.789,1.48,coal)],
    amend:f=>f.style==='picture-group'?{shutters:coal}:null,
    driveway:drive([[-1.06,2994.25],[13.19,2994.76],[29.61,2994.57]],[4.15,3.13,3.59],'concrete'),
  }],
  [1032899534,[1414,1415],{
    style:cottage('#d8e0cc','#727c6c'),add:[slider('front',.439,2.05),slider('left',.261,1.51),door(.557,cream,.27,'left'),
      lamp(.497,'left'),porch(.421,.815,2.34,'shed',3,{face:'left',postColour:'#d8e0d2',roofRise:.61}),drain(.97)],
    driveway:drive([[-7.71,3018.87],[-16.09,3019.12],[-23.13,3019.06]],[3.84,3.17,3.22]),
  }],
]);
block('Olive Street',[-3.4,3048.77],[
  [625406289,[1419,1415],{
    style:{ ...cottage('#8f9aa6','#343d52'), roofMaterial: 'metal', metalPanelWidth: .42 },add:[sash(.179,1.05,white),door(.776,white,.63),lamp(.833),
      slider('front',.525,1.72,white),porch(.471,.89,2.21,'shed',3,{postWidth:.168,stepRails:true,
        stepRailColour:white,railing:[0,.49],postBase:{height:.68,width:.38,material:'siding',colour:white}}),
      sash(.331,.95,white,.91,1.21,'right'),drain(.961)],
  }],
  [380414726,[1418,1421],{
    style:cottage('#f4efe0','#b6b2a3'),
    add:[sash(.151,1.04,coal),sash(.809,1.02,coal),slider('right',.141,1.64,coal),
      door(.266,cream,.57,'right'),lamp(.309,'right'),garage(.498,5.32,white,'right'),
      slider('right',.743,1.56,coal),door(.848,white,.54,'right'),sash(.935,.81,null,.8,1.18,'right')],
    driveway:drive([[-25.3,3059.84],[-25.1,3064.3],[-25.24,3069.92]],[7.98,8.55,9.22],'concrete'),
  }],
]);
block('Williams Street',[-2.63,3069.32],[
  [178928110,[1417,1420],{
    style:cottage('#c5cdb3','#9e7f70'),fit:{floor:229.86,foundation:{height:.96,colour:'#949184',material:'block'}, parts: sections(3.1322, 229.86, [21.05, 3075.28, 11.7, 7.7, 2.4, 3.75], [25.87, 3071.58, 3.6, 2.4, 2.2, 2.8, 'shed', 'w', { eaves: [2.3, 2.8] }])},
    add:[picture(.169,2.61,.74,1.33),door(.505,'#76583e'),lamp(.451),sash(.689,.99,white),sash(.944,.72),
      porch(.36,1,1.8,'none',0,{stepAt:.85,railing:true,deckColour:'#885938',colour:'#905e3c'}),porch(.42,.64,.7,'gable',0,{roofOnly:true,deckColour:'#885938',colour:'#905e3c',roofTieIn:1.22,
        roofRise:.64,gableMaterial:'siding',gableColour:'#c5cdb3',railing:true,stepRails:true,stepRailColour:cedar}),
      sash(.419,.91,null,.81,1.21,'left'),sash(.783,.95,null,.83,1.23,'left'),drain(.021)],
    outline: [[26.85, 3069.77], [26.89, 3073.37], [24.79, 3073.39], [24.86, 3080.99], [17.36, 3081.06], [17.25, 3069.46], [24.75, 3069.39], [24.75, 3069.79]],
  }],
  [898185908,[1417,1420],{
    style:cottage('#bdb6a2','#a88577'),fit:{floor:228.99,foundation:{height:.75,colour:'#aba496'}, parts: sections(3.1322, 228.99, [17.78, 3089.96, 9.4, 8.1, 2.45, 4.75], [22.71, 3092.81, 3.6, 2.3, 2.2, 2.8, 'shed', 'w', { eaves: [2.2, 2.8] }])},
    add:[sash(.12,.9,'#7f868a',.8,1.3),slider('front',.435,1.32,cream),door(.641,white,.37),lamp(.714),sash(.848,.91),
      porch(.302,.897,2.19,'none',0,{deckColour:'#98745a',colour:'#9b7755',railing:[0,.444],stepRails:true,
        stepRailColour:'#957256'}),drain(.953),sash(.37,.85,'#7f868a',.8,1.3,'left'),sash(.76,.9,'#7f868a',.8,1.35,'left'),{...sash(.59,.8,'#7f868a',2.75,1,'left'),gable:true},
      porch(.55, .75, .9, 'gable', 0, { roofOnly: true, roofRise: .6, gableMaterial: 'siding', gableColour: '#e4e1d6' })],
    driveway:drive([[.93,3098.31],[11.78,3098.03],[26.54,3098.26]],[4.23,3.36,3.26]),
    outline: [[21.69, 3085.32], [21.74, 3091.02], [23.64, 3091.0], [23.68, 3094.5], [13.88, 3094.59], [13.79, 3085.39]],
  }],
]);

// Retire only matching point-cloud returns, never clear a patch of trees.
// Several old canopy centres fell on the new graveled drives and stoops.
// New centres are estimates from the two sides of each street-level view.
const treeFixes = new Map([
  // Elm views 2161–63 show open ground to the workshop, the two gables
  // and the white veranda. One old crown centre fell through that roof.
  [460404373,{remove:[[324.5,1909.5,9.1937,3,1],[324.5,1918.5,9.049,2.5]],add:[]}],
  [106801633,{remove:[[325.5,1877.5,9.8937,2.5],[330.5,1879.5,13.3987,5],
    [334.5,1883.5,14.0291,5],[329.5,1885.5,14.3396,7.5],[321.5,1884.5,10.8006,4]],add:[]}],
  [692344550,{remove:[[329.5,1898.5,12.551,5]],add:[]}],
  // 2154, 2155. Retain the tree on the north side, clear the walk to the porch.
  [749735446,{remove:[[334.5,1995.5,13.5652,5.5],[333.5,1991.5,11.0383,3.5]],add:[]}],
  [1060139044,{remove:[[17.5,2686.5,3.148,1.5]],add:[[4.04,2683.32,6.3,3.3,0]]}], // 1382
  [437382439,{remove:[[-18.5,2798.5,15.345,5]],add:[[-16.89,2804.23,14.41,5.3,0]]}], // 1391
  [566443243,{remove:[[6.5,2828.5,16.204,3]],add:[[5.44,2827.03,15.9,4.1,0]]}], // 1395
  [336904971,{ // 1629, 1640
    remove:[[-219.5,2823.5,12.234,4],[-214.5,2821.5,12.362,4.5]],
    add:[[-222.8,2805.7,15.1,5.6,0]],
  }],
  [907588969,{ // 1628
    remove:[[-193.5,2822.5,5.342,1.5]],add:[[-191.2,2822.2,7.6,5,0]],
  }],
  [555716379,{ // 1648
    remove:[[-217.5,2758.5,4.759,3]],add:[],
  }],
  [183340821,{ // 1658, 1662
    remove:[[-81.5,2711.5,17.976,8]],add:[[-84.37,2706.46,15.62,6.6,0]],
  }],
]);

numberedStreetHomes(block);
southElmHomes(block);
