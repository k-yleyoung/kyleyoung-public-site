// First, Second and Third Streets. Angles face the primary entry, which
// occasionally differs from the atlas's nearest road on a corner. Only the
// geometry and the camera/view indices are used. Distances are in metres.
import { frontage } from './neighborhood-photo-fits.js';
import { sections, glass, pair, lights, stack } from './photo-kit.js';

const { cream, white, coal, cedar, sash, picture, door, lamp, drain, garage, porch,
  cladding, bed, bush, row, siding, brick } = frontage;
const north = 0, south = Math.PI, west = -Math.PI/2;
const grey = '#8d8982', ivory = '#e8e3d5', rust = '#915643';
const masonry = (colour=rust, height=.88, width=.52) => ({material:'brick', colour, height, width});
const piers = {postWidth:.215, postColour:white, postBase:masonry()};
const cottage = (colour, roof=grey, trim=white) => ({...siding(colour,roof,trim),form:'ranch',storeys:1});
const raised = (floor,colour='#99948a',material='block') => ({floor,foundation:{height:1.04,material,colour}});
const upper = (u,w=.92,face='front',y=3.57,h=1.33) => sash(u,w,null,y,h,face);
const peak = (u,w,y,h,face) => ({...upper(u,w,face,y,h),gable:true});
const drive = (path,widths,material='gravel') => ({path,widths,material});
const path = (points,width=1.05) => drive(points,points.map(()=>width),'concrete');
const flag = (u,out,h) => ({kind:'flagpole',u,out,h});
const shutter = (face,u,w=1.15) => sash(u,w,coal,.81,1.19,face);
// Correct only the visible roof shape. Preserve the measured outline, datum
// and the source record for geometry tests and future resurvey.
const roof = (c,w,d,angle,datum,eave,ridge,type='gable',ridgeDir=angle) =>
  [{c,w,d,angle,datum,eave,ridge,type,ridgeDir}];

export function numberedStreetHomes(block) {
  // Third at the alley. Full-width porch, square white piers, paired rail
  // runs, and the small brick-pier porch across the shared drive.
  block('3rd Street',[510.16,2150.76],[
    [241811170,[2119,2122,2123],{
      style:cottage('#98a69e','#746c5e'),
      fit:{...raised(239.14,'#c7c8bc'),parts:roof([515.15,2129.66],15.8,6.75,-3.077,238.51,3.48,5.88)},
      add:[sash(.184,1.2,null,.71,1.44),door(.502,white,.61),lamp(.383),sash(.801,1.23,null,.71,1.44),
        porch(.014,.988,2.46,'gable',2,{roofTieIn:1.94,roofRise:1.92,gableMaterial:'siding',gableColour:'#a5afa7',
          postWidth:.32,postBase:{width:.57,height:1.15,material:'block',colour:white},postColour:white,
          railing:true,stepRails:true,stepRailColour:white,colour:white}),drain(.973)],
      entryWalk:path([[514.43,2147.19],[514.57,2144.66],[514.51,2139.82]],1.18),
      driveway:drive([[521.95,2147.68],[522.52,2139.06],[522.96,2122.86]],[3.64,3.21,3.09]),
      planting:[bush(.04,.91,.58,'#74854a',2.82),bush(.961,1.01,.72,'#647a39',2.83)],
    }],
    [901036363,[2119,2122,2115],{
      style:cottage('#e1dfd7','#786c62'),fit:{...raised(238.64),parts:roof([531.84,2127.21],12.4,8.29,.028,237.914,3.56,6.28)},
      add:[sash(.193,1.46),door(.471,'#67574a'),lamp(.569),sash(.739,1.44),drain(.036),
        peak(.511,.54,3.26,.72),porch(.027,.953,2.23,'gable',4,{...piers,roofRise:1.61,roofTieIn:1.6,
          gableMaterial:'siding',gableColour:ivory,postBase:masonry('#a66348',1.14,.61)}),
        sash(.246,.97,null,.83,1.21,'left'),sash(.727,.92,null,.78,1.2,'left')],
      driveway:drive([[525.64,2147.43],[525.41,2137.83],[525.17,2121.64]],[4.11,3.42,3.18]),
      planting:[bush(.213,1.14,.93,'#506437',2.57),bed(.163,2.07,.7,4,'#b78251',3.08)],
    }],
    [916847589,[2123],{
      style:cottage('#d5d2c8','#898784'),fit:raised(239.77,rust,'brick'),
      add:[sash(.196,1.24),door(.427,'#94583c',.62),lamp(.514),picture(.732,1.81),drain(.942),
        porch(.027,.94,2.49,'gable',3,{...piers,postBase:masonry('#9c6049',.76,.38),deckColour:'#956b48',colour:'#956b48',
          stepRails:true,stepRailColour:cedar,roofRise:1.19,roofTieIn:2.21,gableColour:'#ddd7ca',gableMaterial:'siding'}),
        sash(.129,.83,null,.99,1.12,'right'),sash(.278,.8,null,1.1,.98,'right'),sash(.644,.94,null,.79,1.19,'right')],
      entryWalk:path([[492.57,2147.41],[492.49,2142.7],[492.13,2138.27]]),
      planting:[bed(.686,2.75,.91,4,'#b78765',2.96)],
    }],
    [241458235,[2120,2121,2125,2127,2128],{
      style:cottage('#d9d7c8','#847468'),fit:{...raised(239.09),parts:sections(-1.583, 239.09, [496.22, 2165.55, 9, 4.8, 3.1, 5.1], [495.98, 2170.65, 7, 7.4, 2.7, 4.8, 'gable', 'd'], [496.41, 2164.25, 2.8, 2.6, 3.1, 5, 'gable', 'd'], [495.39, 2175.06, 5.7, 1.8, 2.3, 2.7])},
      add:[sash(.148,1.02),door(.401,'#453931',.52),lamp(.492),sash(.667,1.12),drain(.96),
        peak(.48,.55,2.9,.6),{kind:'chimney',at:'ridge',u:.625,colour:'#794f3f'},
        porch(.075,.974,2.47,'shed',4,{postBase:{material:'block',height:1.04,width:.64,colour:'#969487'},
          postWidth:.245,roofRise:.95,chairs:[{at:.174,out:1.08},{at:.69,out:1.02}], eave: 2.35, datum: 238.63}),
        sash(.17,.74,null,.69,1.58,'left'),sash(.25,.75,null,.69,1.58,'left'),sash(.682,.92,null,.76,1.31,'left')],
      entryWalk:path([[496.94,2154.55],[496.82,2158.74]]),
      planting:[flag(.727,4.46,6.3),bush(.988,1.43,1.01,'#596b39',1.79)],
      outline: [[500.75, 2167.9], [499.45, 2167.91], [499.53, 2174.31], [498.23, 2174.33], [498.25, 2175.93], [492.55, 2176.0], [492.45, 2168.0], [491.75, 2168.01], [491.69, 2163.21], [500.69, 2163.1]],
    }],
  ]);

  // Opposite two-storey homes are turned to the cross street, with the
  // porch ends, exposed foundations and warm/cool cladding split visible
  // along Third. The doorway faces west on both houses.
  block('3rd Street',[436.94,2152.53],[
    [846816451,[2124,2129,2130],{
      front:west,style:{...cottage('#eeeae2','#ada38e'),form:'two-storey',storeys:2,roof:'hip',
        wall2:{where:'upper',material:'siding',colour:'#ae9b84'}},
      fit:{...raised(240.37),parts:roof([454.83,2133.74],15.17,8.97,1.573,239.652,6.96,9.46,'hip')},
      add:[sash(.185,1.1,null,.64,1.62),door(.51,'#654f3e',.39),lamp(.602),sash(.814,1.03,null,.61,1.64),
        upper(.218,1.05),upper(.456,1.02),upper(.804,1.01),
        porch(.025,.968,2.62,'shed',4,{roofRise:.67,postWidth:.164,postColour:'#eae6d9',stepRails:true,
          stepRailColour:'#736456',railPattern:'open',railing:[.04,.342]}),
        {kind:'dormer',face:'front',style:'shed',pos:[449.31,2133.73],w:2.44},drain(.965),
        sash(.183,.92,null,.81,1.41,'right'),sash(.447,.76,null,1.43,.68,'right'),sash(.766,.91,null,.9,1.17,'right'),
        upper(.18,.91,'right'),upper(.636,.91,'right'),upper(.803,.89,'right'),drain(.95,'right')],
      entryWalk:path([[443.45,2134.87],[444.85,2134.3]],1.25),
      planting:[bush(.182,1.41,.94,'#52653b',3.01),bush(.735,1.04,.75,'#6e8651',3.57)],
    }],
    [873211382,[2129,2130],{
      style:{...cottage('#e4e2da','#70675e'),form:'two-storey',storeys:2},
      add:[door(.277,'#5d4239'),lamp(.386),sash(.68,1.34),upper(.217),upper(.695),
        porch(.034,.959,2.63,'none',0,{stepRails:true,railing:[.444,.98],colour:cream}),
        {kind:'balcony',u0:.03,u1:.954,y:3.06,depth:2.66,columns:4,roof:'shed',colour:cream,railing:true,
          postWidth:.155,postColour:'#f5f0e3',roofRise:.53},drain(.97),
      ...['front','left','right'].map(face=>({kind:'cladding',face,u0:0,u1:1,y0:3.0,y1:5.4,colour:'#b7b2a5',material:'stucco'})),{kind:'dormer',face:'front',u:.5,style:'hip',w:2.2,wallHeight:.9,windowPanes:[2,2]}],
      planting:[...row([.538,.715,.87],1.54,1.11,'#4a6831',3.12)],
    }],
    [23252443,[2132,2133],{
      front:north,style:{...cottage('#e3dfcb','#a17760'),form:'two-storey',storeys:2},
      fit:{parts:roof([450.9,2171.13],16.14,7.77,3.126,239.039,5.9,7.87)},
      add:[sash(.193,.95),door(.45,'#77624e'),lamp(.54),sash(.792,.89),upper(.239),upper(.756),drain(.916),
        porch(.052,.935,2.27,'shed',3,{postWidth:.127,railPattern:'open',railing:[.539,.99],roofRise:.68}),
        upper(.32,.915,'right'),upper(.724,.926,'right'),sash(.37,.87,null,.74,1.28,'right'),
        {kind:'chimney',u:.827,at:'ridge',colour:'#955848'}],
      planting:[bush(.148,1.75,1.66,'#758146',3.09),bush(.309,2.15,1.95,'#778749',3.12),
        bush(.555,2.29,1.99,'#65733d',3.05),bush(.813,1.95,1.73,'#647736',3.13)],
    }],
    [486260990,[2126,2127,2132],{
      style:cottage('#cbbfa5','#a26f57'),fit:{...raised(239.66),parts:roof([465.35,2170.23],18.8,6.81,.024,238.913,3.92,5.77)},
      add:[sash(.137,.91),sash(.284,.93),door(.546,white),lamp(.45),sash(.774,1.81),drain(.855),
        porch(.026,.618,2.2,'gable',3,{roofRise:1.37,roofTieIn:1.82,gableColour:'#cfc5ac',gableMaterial:'siding',
          postBase:masonry('#a45742',.76,.44),postWidth:.146,screen:[.021,.676]}),
        ...[.156,.373,.524,.801].map(u=>sash(u,.85,null,.91,1.17,'left'))],
      planting:[bush(.107,1.94,1.32,'#52733c',2.72),bed(.341,2.33,.72,4,'#c88761',2.91)],
    }],
    [995267269,[2131,2141,2142],{
      style:{...cottage('#eceeec','#eceeee'),wall:'metal',roofMaterial:'metal',trim:'#eceeec',condition:'excellent'},
      fit:{blankFaces:['left','right','back']},
      add:[...[.105,.303,.501,.699,.897].map((u,i)=>garage(u,2.72,i%2?'#eceeed':'#e6e8e7')),
        {kind:'wall-trim',face:'front',from:[0,2.33],to:[1,2.33],w:.16,colour:'#26292b'}],
      driveway:drive([[414.52,2156.03],[414.64,2163.78],[414.77,2168.14]],[10.94,13.29,13.95]),
    }],
  ]);
  block('3rd Street',[385.97,2149.3],[
    [41584879,[2131,2139,2141,2142],{
      style:cottage('#eaeae1','#b5ad9d'),fit:raised(240.11,'#515049','metal'),
      add:[sash(.168,.83),door(.445,'#373536',.32),lamp(.526),sash(.764,2.11),drain(.978),
        porch(.282,.57,1.47,'none',0,{deckColour:'#86614c',colour:'#86614c'}),sash(.713,.97,null,.77,1.13,'right')],
    }],
  ]);

  block('3rd Street',[46.46,2156.87],[
    [198422229,[1288,1291],{
      style:cottage('#d5d9d3','#9b9e9f'),
      add:[sash(.155,1.97),picture(.394,2.8),drain(.032),door(.63,white,.34),lamp(.687),sash(.805,1.12),
        porch(.277,.497,1.12,'gable',2,{roofRise:1.25,roofTieIn:1.99,gableMaterial:'siding',gableColour:'#a7afad',
          postWidth:.098,postColour:white}),
        porch(.516,.94,2.22,'shed',3,{postWidth:.161,roofRise:.69,postColour:white}),
        peak(.53,1.69,3.64,.67,'right'),sash(.322,.96,null,.79,1.22,'right')],
      entryWalk:path([[31.41,2153.6],[31.59,2149.9],[31.52,2144.84]]),
      planting:[...row([.517,.684,.817,.939],1.82,1.29,'#597435',2.76),bush(.115,1.91,1.36,'#557441',1.13)],
    }],
    [115354451,[1290],{
      style:{...cottage('#e9dfcc','#897566'),storeys:2,form:'two-storey'},
      fit:{parts:roof([27.35,2174.38],23.34,11.67,-1.58,233.45,5.18,7.63),blankFaces:['left']},
      add:[...[.137,.354,.671,.869].map(u=>shutter('front',u,1.41)),
        ...[.137,.354,.671,.869].map(u=>sash(u,1.46,coal,3.31,1.32)),
        door(.459,white),door(.536,white),lamp(.492),porch(.389,.604,1.46,'shed',3,{postWidth:.089,postColour:coal}),
        drain(.049),drain(.947)],
      driveway:drive([[12.64,2161.21],[12.87,2168.1],[12.76,2184.43]],[4.33,3.67,4.19]),
    }],
  ]);

  // Third west of Cherry. The gable peaks on either side of Hickory face
  // Third even where the nearest-road heuristic selected a side entry.
  block('3rd Street',[-63.61,2158.63],[
    [848282251,[1175,1179,1180],{
      style:{...brick('#a36551','#a6ada0'),form:'ranch',storeys:1},
      add:[garage(.146,3.21,cream),sash(.354,1.17,white),picture(.576,2.6,.68,1.36),sash(.809,1.07,white),
        drain(.975),door(.244,white,.52,'right'),lamp(.332,'right'),porch(.121,.617,1.77,'none',0,{face:'right',
          railing:[.389,.971],stepRails:true,stepRailColour:white,colour:white})],
      driveway:drive([[-70.64,2155.36],[-70.43,2146.21],[-70.34,2139.78]],[4.1,3.16,3.44]),
      planting:[...row([.372,.522,.648,.793,.923],1.32,.84,'#52672f'),bed(.73,4.51,.81,6,'#c98088',1.77)],
    }],
    [351797120,[1179,1180],{
      style:cottage('#c9c6b7','#998b78'),add:[sash(.209,1.26),door(.476,cream,.68),lamp(.567),sash(.75,1.16),
        porch(.047,.958,1.94,'gable',3,{roofRise:1.23,roofTieIn:1.7,postWidth:.119,gableColour:ivory,gableMaterial:'siding'}),
        drain(.938),sash(.397,.83,null,.81,1.18,'right')],
      planting:[bush(.829,1.97,1.19,'#45632b',2.34),bush(.12,1.15,.78,'#607442',2.48)],
    }],
  ]);
  block('3rd Street',[-46.3,2155.05],[
    [73496150,[1178],{
      style:cottage('#e1deca','#857d6e'),fit:raised(231.38,'#92614a','brick'),
      add:[sash(.124,1.5),door(.429,'#623c2f'),lamp(.504),sash(.713,1.57),drain(.93),
        porch(.069,.782,2.37,'shed',4,{...piers,roofRise:.82,postWidth:.229,postBase:masonry('#924a37',.89,.65)}),
        {kind:'dormer',face:'front',style:'gable',u:.549,w:2.24}],
      planting:[bush(.12,2.3,1.6,'#415e28',2.96),bush(.764,2.6,1.82,'#3f5629',2.98),bush(.923,2.11,1.26)],
    }],
    [873173145,[1177,1286],{
      style:{...cottage('#e7e6dc','#736962'),form:'bungalow',storeys:1,roof:'hip'},
      add:[drain(.937),
      sash(.33,.85,null,.82,1.38),sash(.61,.85,null,.82,1.38),sash(.86,.85,null,.82,1.38),sash(.3,.9,null,.8,1.3,'right'),sash(.7,.9,null,.8,1.3,'right'),{...door(.08,'#6e4a30',.3),w:1.1},
      porch(.12,.9,2.0,'shed',4,{face:'right',roofRise:.5,postWidth:.2,colour:white,postColour:white,railing:[0,1]})],
      entryWalk:path([[-19.23,2160.1],[-19.25,2166.44]]),
      planting:[...row([.064,.157,.245,.702,.796,.926],1.24,.86,'#455c30',1.17)], fit: { parts: sections(-1.5688, 232.3, [-20.32, 2172.91, 12.5, 9.6, 3.5, 7.3, 'hip'], [-20.51, 2170.51, 3.7, 5, 3.5, 5.7, 'gable', 'd'], [-12.87, 2173.53, 2.8, 6.6, 2.6, 3.2, 'shed', 'd', { eaves: [2.6, 3.2] }]) }, outline: [[-14.28, 2177.52], [-26.38, 2177.5], [-26.36, 2168.3], [-14.26, 2168.32], [-14.26, 2170.22], [-11.46, 2170.23], [-11.48, 2176.83], [-14.28, 2176.82]],
    }],
  ]);
  block('3rd Street',[-124.58,2159.31],[
    [716381670,[1181,1182],{
      front:north,style:{...cottage('#c6b89f','#94735d'),form:'two-storey',storeys:2},
      fit:{...raised(230.69,rust,'brick'),parts:roof([-122.89,2174.75],9.21,9.24,.039,229.973,6.15,8.9)},
      add:[sash(.168,1.14,'#594939'),door(.5,'#6e4d37',.51),lamp(.587),sash(.796,1.28,'#534135'),
        upper(.243,1.1),upper(.487,1.1),upper(.763,1.1),drain(.954),
        porch(.031,.968,2.19,'shed',4,{...piers,postWidth:.194,postBase:masonry('#9a6347',.92,.56),
          railing:true,railPattern:'open',stepRails:true,colour:'#c9b297',stepRailColour:'#b79b77',roofRise:.53})],
      planting:[bed(.723,3.83,.7,5,'#ca8456',2.76)],
    }],
    [1043606691,[1182,1185],{
      front:north,style:{...cottage('#adb6b6','#c6c9c7'),roofMaterial:'metal'},
      add:[sash(.24,1.13),door(.5,'#797f7c',.52),lamp(.618),sash(.773,1.27),
        {...sash(.52,.95,null,3.75,1.15),gable:true},{...sash(.42,.8,null,3.9,1,'left'),gable:true},sash(.3,.75,null,.9,1.2,'left'),sash(.58,.75,null,.9,1.2,'left'),sash(.3,.8,null,.9,1.2,'right'),sash(.7,.8,null,.9,1.2,'right'),porch(.059,.961,2.26,'shed',3,{postColour:cream,postWidth:.122,roofRise:.81})],
      entryWalk:path([[-146.14,2162.68],[-146.13,2167.83],[-145.88,2171.92]],.92),
      planting:[bush(.072,2.17,1.41,'#405b2e',2.81),bush(.29,2.62,1.79,'#506d34',3.11),
        bush(.708,2.19,1.43,'#466233',3.08),bush(.937,2.32,1.87,'#3c5c29',2.64)], fit: { parts: sections(-1.5708, 230.52, [-145.44, 2178.26, 8.1, 9.4, 3.4, 6.75], [-145.59, 2175.61, 5, 4.3, 3.5, 5.95, 'gable', 'd'], [-145.39, 2183.76, 7.8, 2, 2.4, 3.3, 'shed', 'w', { eaves: [2.4, 3.4] }]) }, outline: [[-141.49, 2184.76], [-149.39, 2184.76], [-149.39, 2173.56], [-141.49, 2173.56]],
    }],
  ]);

  // Second. The red sheet-metal frontage has just a small slider and
  // service door to the street. Its short return has a recessed entrance.
  block('2nd Street',[-202.95,2246.99],[
    [215055416,[1191,1193,1195],{
      style:{...cottage('#aa3736','#dad8cc'),wall:'metal',roofMaterial:'metal'},
      fit:{blankFaces:['left']},
      add:[sash(.103,1.3,null,.97,.89),door(.504,'#e5e2d4',.87),lamp(.549),drain(.013),drain(.975),
        sash(.169,1.4,coal,1.01,.96,'right'),sash(.58,1.32,coal,.99,.96,'right'),door(.787,white,.41,'right'),
        porch(.699,.894,1.54,'gable',2,{face:'right',postWidth:.098,roofRise:.72,gableColour:white,gableMaterial:'metal',gableFill:true}),
        {kind:'board-fence',path:[[-196.8,2233.64],[-213.5,2234.17]],height:1.77,colour:'#ae916d'}],
      driveway:drive([[-179.2,2243.85],[-179.67,2239.74],[-179.74,2233.75]],[8.82,9.58,10.52]),
      planting:[bed(.298,3.11,.9,4,'#c79047',.86)],
    }],
  ]);
  block('2nd Street',[-172.21,2246.92],[
    [362729160,[1192,1196],{
      style:cottage('#d9d9ce','#776e60'),add:[sash(.12,.96),door(.396,white,.22),lamp(.461),picture(.648,2.21),
        porch(.09,.863,2.21,'shed',4,{postWidth:.119,roofRise:.4,screen:[.394,.969]}),drain(.929)],
      driveway:drive([[-176.36,2250.72],[-176.24,2257.51],[-176.19,2268.11]],[6.59,5.62,5.14]),
      planting:[bush(.886,1.51,1.11,'#536a38',1.37),bush(.109,1.11,.84,'#436031',2.62)],
    }],
  ]);
  block('2nd Street',[-131.85,2248.14],[
    [610197820,[1189],{
      style:cottage('#e4e4dc','#998163'),add:[sash(.151,.89),door(.462,white,.64),lamp(.543),sash(.76,1.11),
        porch(.306,.623,1.45,'shed',2,{postWidth:.077,roofRise:.39}),sash(.326,.85,null,.88,1.15,'right'),drain(.948)],
      entryWalk:path([[-149.13,2250.83],[-149.23,2256.84],[-149.21,2262.49]],.89),
    }],
    [605818140,[1190],{
      style:{...cottage('#716c69','#60534b','#4a433d'),form:'two-storey',storeys:2},
      fit:{parts:roof([-114.16,2233.25],14.25,9.31,1.604,230.45,5.63,6.49)},
      add:[garage(.19,3.63,'#9c968e'),door(.449,'#6a503a'),lamp(.512),sash(.76,1.42),drain(.968),
        upper(.142,.91),upper(.331,.94),upper(.682,1.18),upper(.837,1.18),
        cladding(0,1,'stone','#aca290',2.36),porch(.391,.642,1.46,'none',0,{railing:[.54,.995],railPattern:'horizontal'})],
      driveway:drive([[-119.65,2243.23],[-119.06,2238.11]],[4.69,3.96],'concrete'),
    }],
  ]);
  block('2nd Street',[-70.62,2246.15],[
    [9994376,[1274,1275],{
      style:{...brick('#c39777','#b99470'),form:'ranch',storeys:1,roof:'gable', wallColour: '#988470'},
      add:[sash(.168,1.06,coal),sash(.537,1.07,coal),sash(.849,1.08,coal),{kind:'gable-vent',face:'front',u:.79,y:3.9,w:.45,h:.45,colour:'#988470',gable:true},
        sash(.14,.95,coal,null,null,'right'),door(.4,cream,.57,'right'),{...glass('right',.63,2.1,.75,1.35,cream,[3,1]),shutters:coal},porch(.35,.47,1.4,'none',0,{face:'right'}),drain(.985),drain(.028)],
      planting:[...row([.089,.198,.308,.429,.552,.672,.791,.904],.93,.54,'#655738',.8)], fit: { parts: sections(1.5622, 232.42, [-65.67, 2229.72, 16.8, 6.7, 3.3, 4.95, 'hip'], [-61.04, 2226.88, 7.5, 12.3, 3.1, 5.05, 'gable', 'd'], [-69.46, 2225.15, 9.7, 3.3, 2.7, 3.5, 'shed', 'w', { eaves: [2.7, 3.5] }]) },
    }],
    [1067175828,[1277],{
      style:cottage('#c9b196','#ac7d56'),fit:{blankFaces:['front','right','back']},
      add:[{...garage(.341,4.9,'#ecebe4'),face:'left'},{...garage(.79,2.6,'#ecebe4'),face:'left'},drain(.037)],
      driveway:drive([[-89.4, 2235.2],[-87.6, 2235],[-86.04, 2234.7]],[11.6,11,9],'concrete'),
    }],
  ]);
  block('2nd Street',[-36.7,2244.4],[
    [542254205,[1271,1310,1311],{
      style:cottage('#eeebde','#b19674'),fit:raised(234.32,'#9b8f7b','stone'),
      add:[sash(.086,.98),picture(.251,2.56),door(.364,'#d3bf9f',.81),lamp(.391),garage(.449,2.99,'#ebe4d2'),
        garage(.568,2.96,'#ebe4d2'),door(.649,'#d3bf9f',.82),lamp(.62),picture(.758,2.71),sash(.929,.99),
        drain(.012),drain(.986),sash(.162,.81,null,.92,1.1,'left'),sash(.623,.84,null,.96,1.12,'left')],
      driveway:drive([[-16.6,2242.32],[-16.74,2239.14],[-16.67,2234.38]],[8.39,7.52,7.61],'concrete'),
      planting:[bush(.032,1.48,1.18,'#718748'),bush(.018,1.07,.98,'#b4b552',1.87),
        ...row([.275,.328,.691,.753],1.39,.92,'#803f3e'),bush(.942,1.68,1.22,'#4e682d')],
    }],
    [1032404628,[1272,1312,1313],{
      style:cottage('#ddd7c9','#998369'),fit:raised(236.27,'#969386','block'),
      add:[{...garage(.219,2.81,'#77716a'),h:1.82},sash(.166,.87,null,1.08,.92),sash(.4,.96),sash(.549,.72),sash(.601,.72),sash(.651,.72),sash(.792,.92),
        porch(.502,.7,.67,'gable',0,{roofOnly:true,gableSiding:true,roofRise:.87,apron:.33}),drain(.062),drain(.937),
        door(.217,'#50443a',.62,'right'),lamp(.309,'right'),porch(.023,.602,1.79,'shed',3,
          {face:'right',postColour:'#8d7359',railing:true,railPattern:'open',stepRailColour:cedar,stepRails:true})],
      driveway:drive([[-14.37,2248.83],[-14.42,2254.85],[-14.46,2259.41]],[3.67,3.03,3.13],'concrete'),
    }],
  ]);

  // First Street. Screened white sunroom, pale duplex, garage block and
  // the small cottages on each side of the cross street.
  block('1st Street',[-265.54,2339.26],[
    [510077090,[1205,1219],{
      style:cottage('#efece4','#99785b'),fit:{...raised(229.83),parts:roof([-243.75,2360.2],20.49,11.53,1.537,229.133,3.31,5.16), blankFaces: ['left']},
      add:[garage(.115,3.22,'#ddd8cb'),door(.269,cream),lamp(.317),sash(.39,1.21,coal),
        sash(.61,1.23,coal),door(.73,cream),lamp(.774),sash(.9,1.21,coal),drain(.036),drain(.978)],
      driveway:drive([[-252.24,2343.95],[-251.62,2350.31],[-251.43,2354.52]],[3.78,3.35,3.41],'concrete'),
      planting:[bed(.419,3.17,.66,4,'#b79751',1.11),bed(.868,3.84,.78,4,'#b79253',1.06)],
    }],
    [360257160,[1204,1218,1220],{
      style:{...cottage('#9ca694','#557666'),roofMaterial:'metal'},
      add:[sash(.1,1.0), { ...sash(.43,1.9), shutters:'#e9e7de' }, { ...sash(.6,1.0,null,3.15,1.15), gable:true, shutters:'#e9e7de' }, door(.8,'#8a5138'), lamp(.87), sash(.93,.8),
        porch(.7,.995,1.7,'gable',2,{postWidth:.22,roofRise:1.0,gableSiding:true}), sash(.3,.9,null,.8,1.2,'left'), sash(.7,.9,null,.8,1.2,'left'), sash(.3,1,null,.8,1.2,'right'), sash(.65,1,null,.8,1.2,'right'),
        { kind: 'awning', roofColour: '#557666', roofMaterial: 'metal', trim: '#e9e7de', poly: [[-229.52, 2314.08], [-226.72, 2314.02], [-226.5, 2325.62], [-229.3, 2325.67]],
        plane: { origin: [-228.01, 2319.85], elevation: 231.04, gradient: [-0.357, 0.007] }, supports: [[-226.92, 2314.22], [-226.85, 2317.92], [-226.77, 2321.62], [-226.7, 2325.42]] }],
      planting:[bush(.044,2.62,2.12),bush(.19,2.16,1.98,'#576b39',2.81),bush(.941,2.06,1.45)], fit: { parts: sections(1.5512, 228.09, [-235.06, 2319.99, 11.3, 11.8, 2.4, 5.3, 'gable', 'd', { eaves: [2.4, 3.5], ridgeAt: [-233.81, 2319.76] }]), roofOutline: [[-241.23, 2313.71], [-229.48, 2313.47], [-229.24, 2326.17], [-240.98, 2326.4]] }, outline: [[-240.73, 2314.0], [-229.53, 2313.78], [-229.3, 2325.67], [-240.49, 2325.89]],
    }],
  ]);
  block('1st Street',[-207.39,2339.78],[
    [271262143,[1221,1222],{
      style:cottage('#e8e8e4','#cccec6'),fit:{parts:sections(-1.4633, 229.9, [-203.03, 2318.75, 7.49, 18, 2.67, 4.38])},
      add:[sash(.126,1.16,null,.87,1.26),sash(.354,1.19,null,.87,1.26),sash(.586,1.13,null,.87,1.26),
        sash(.784,.93,null,.87,1.26),door(.923,white,.64),drain(.028),sash(.347,.94,null,.79,1.25,'right'),
        sash(.623,.98,null,.81,1.26,'right')],
      driveway:drive([[-197.4,2337.16],[-197.72,2329.12],[-196.51,2314.35]],[4.1,3.33,3.08]),
      planting:[bed(.491,4.84,.65,8,'#b44f42',1.01)],
    }],
  ]);
  block('1st Street',[-146.37,2341.37],[
    [201463665,[1221,1223,1224],{
      style:cottage('#e3e7e6','#a09f9b'),add:[porch(.44, 1, 2.2, 'main', 2, { surveyedSupports: true, eave: 2.7, datum: 231.85, postWidth: .34, colour: '#e9ecea', deckColour: '#a5a29a', stepAt: .5 }), sash(.2, 1.0, null, .75, 1.35), sash(.52, 1.0, null, .75, 1.35), door(.68, '#8d8f92', .35), sash(.86, .9, null, .75, 1.35), porch(.17, .7, 3.4, 'shed', 4, { face: 'right', roofRise: .35, eaveDrop: .75, colour: '#e6e8e8', roofColour: '#d9dcdc', postWidth: .1, deckColour: '#8d8b80' }), sash(.4, .8, null, .8, 1.3, 'right'), sash(.85, .7, null, .9, 1.1, 'right'), ...lights('left', [.3, .7]), ...lights('back', [.5]), stack([-165.6, 2316.21], 235.5, 1.9, '#9b6f5e', .5, .5)],
      driveway:drive([[-159.02,2337.86],[-158.77,2327.24],[-158.99,2313.6]],[3.56,3.14,3.17]),
      planting:[bush(.835,1.67,1.06,'#546736'),bush(.116,1.04,.81)], fit: { parts: sections(1.5512, 231.85, [-166.71, 2318.13, 8.9, 10.4, 3.15, 5.15, 'hip', 'd', { ridgeEnds: [[-166.84, 2314.13], [-166.68, 2322.13]] }], [-164.8, 2323.75, 5.5, 3.3, 3.1, 4.4, 'gable', 'd'], [-166.09, 2311.72, 5, 3.2, 2.8, 3.7, 'gable', 'd']), roofOutline: [[-171.26, 2313.02], [-168.56, 2312.97], [-168.62, 2310.17], [-163.62, 2310.07], [-163.56, 2312.87], [-162.36, 2312.85], [-162.12, 2325.34], [-167.52, 2325.45], [-167.56, 2323.35], [-171.06, 2323.42]] }, outline: [[-170.86, 2313.21], [-168.26, 2313.16], [-168.31, 2310.46], [-163.91, 2310.38], [-163.86, 2313.08], [-162.76, 2313.05], [-162.57, 2322.85], [-170.67, 2323.01]],
    }],
    [812843400,[1223,1224],{
      front:south,style:{...cottage('#bebba9','#b6b7b4'),wall:'metal',roofMaterial:'metal'},fit:{blankFaces:['left','right','back']},
      add:[garage(.166,2.9,white),garage(.497,2.87,white),garage(.817,2.81,white),drain(.973)],
      driveway:drive([[-146.1,2337.4],[-146.14,2329.74],[-146.19,2322.56]],[7.24,9.22,10.08]),
    }],
  ]);
  block('1st Street',[-124.96,2341.24],[
    [585058485,[1224,1225,1235],{
      front:south,style:cottage('#858477','#786c61'),fit:raised(234.62,'#726c63'),
      add:[sash(.218,1.39,white,.78,1.25),door(.54,'#a34f3c',.57),lamp(.424),sash(.816,1.34,white,.78,1.25),
        porch(.389,.694,1.43,'none',0,{stepRails:true,stepRailColour:cream}),
        porch(.349,.737,.84,'gable',0,{roofOnly:true,roofRise:.87,gableSiding:true,vent:.26}),
        sash(.221,.91,null,.9,1.12,'left'),sash(.691,.88,null,.87,1.18,'left'),drain(.966)],
      entryWalk:path([[-117.72,2338.31],[-117.71,2334.65],[-117.71,2329.31]],1.16),
    }],
    [817447,[1226,1233],{
      front:north,style:cottage('#e2e0d3','#8b8d86'),fit:{...raised(234.39),parts:sections(-1.5708, 234.39, [-119.6, 2361.82, 9.3, 8.1, 2.65, 5.5, 'hip'], [-122.65, 2361.77, 3.8, 8.8, 2.6, 4.5, 'gable', 'd'])},
      add:[sash(.112,.87),door(.427,'#643a2a'),lamp(.504),sash(.811,1.15),drain(.938),
        porch(.167,.774,2.49,'shed',3,{postWidth:.17,postColour:white,roofRise:.45,chairs:[{at:.745,out:1.41}], eave: 2.15, datum: 234.39}),
        {kind:'chimney',at:'ridge',u:.758,colour:'#a06c51'}],
      entryWalk:path([[-120.21,2344.84],[-120.31,2355.46]],.93),
      planting:[bush(.093,1.31,.78),bush(.846,1.18,1.37,'#37552e',1.62),bed(.628,3.41,.78,5,'#c98351',2.96)],
    }],
    [1045268713,[1225,1232,1235],{
      style:cottage('#ede8d4','#dcddd9'),add:[sash(.193,1.21),door(.502,'#ac875b'),lamp(.613),sash(.809,1.12),
        porch(.037,.948,2.41,'gable',3,{...piers,postBase:{width:.44,height:.88,material:'block',colour:'#ccc9bf'},
          roofRise:1.57,roofTieIn:2.32,gableMaterial:'siding',gableColour:'#e9dfc1',chairs:[{at:.67,out:1.42},{at:.184,out:1.52}]}),
        pair(.27, 1.7, .7, 1.5, 'right'), pair(.48, 1.6, .7, 1.5, 'right'), pair(.7, 1.2, 1.25, .8, 'right'),drain(.937)],
      driveway:drive([[-94.44,2337.52],[-94.77,2323.47],[-94.82,2312.05]],[4.15,3.91,3.71]), fit: { parts: sections(1.5542, 234.36, [-102.25, 2320.5, 8.9, 12, 3, 5, 'gable', 'd'], [-102.37, 2313.1, 8.9, 3.2, 2.7, 3.2, 'shed', 'w', { eaves: [2.7, 3.2] }]) },
    }],
  ]);
  block('1st Street',[-11.24,2340.48],[
    [161527327,[1238,1240,1241,1243],{
      style:cottage('#9d4338','#847563'),fit:raised(236.11,'#81766d'),
      add:[sash(.226,1.92,white,.92,1.19),door(.538,white,.37),lamp(.447),sash(.798,1.68,white,.92,1.19),
        peak(.517,1.91,3.77,1.16),drain(.965),
        porch(.026,.963,2.01,'shed',4,{postWidth:.165,roofRise:.56,postColour:white,colour:white,
          railing:true,stepAt:.545,railPattern:'open'}),
        {kind:'board-fence',path:[[-9.41,2334.96],[-6.18,2334.93]],height:.82,colour:'#eeeada'},
        {kind:'board-fence',path:[[-4.43,2334.91],[.19,2334.84]],height:.82,colour:'#eeeada'}],
      entryWalk:path([[-5.24,2337.14],[-5.18,2334.45],[-4.81,2327.95]]),
      driveway:drive([[-14.76,2337.34],[-14.79,2329.38],[-14.89,2316.92]],[3.82,2.95,3.18]),
    }],
  ]);
}
