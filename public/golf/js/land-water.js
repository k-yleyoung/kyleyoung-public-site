// Ponds and river the map was missing, and the low ground south of town they lie in.
//
// The height survey records still water as dead-level ground. Sixteen farm ponds and the old
// river channel west of US 65 show as such flats, and as water on the aerial photos (three more on
// the photos only), but were not on the map: the player walked over them. Their shores here are the
// edges of those flats (the river's upper arm is traced on the photo). Other ponds were on the map
// without a bed, so their water lay on the ground like a film, and four were buried: the downtown
// survey was stored with a floor of 213 m, up to five metres above the river bottom, which cut the
// lowland off flat. Round the buildings there the laser scan gives the real ground; the rest is
// estimated. `fitLandWater` puts all of that right once, as the joined city loads.
import { SURFACE } from './config.js';
import { hasLandFields, rowSpans } from './land-fields.js';

/** Still water by its surveyed level (m). Outlines in metres, no point repeated. */
// The pond at 5214, 916 stops short of the road that crosses its east end on the map; the photo has
// that road west of the pond.
const PONDS = [
  { level: 231.8, poly: [[4413.8, 1533.2], [4413.8, 1502.8], [4407.2, 1480.8], [4393.2, 1456.8], [4385.2, 1448.8], [4379.2, 1446.2], [4374.2, 1447.2], [4353.8, 1460.2], [4309.2, 1473.8], [4289.2, 1478.2], [4247.2, 1480.8], [4242.8, 1488.8], [4241.2, 1501.8], [4230.2, 1512.8], [4231.2, 1516.8], [4240.2, 1518.2], [4248.2, 1523.2], [4256.2, 1534.8], [4276.2, 1543.2], [4284.8, 1557.2], [4290.8, 1563.2], [4316.8, 1573.2], [4333.2, 1576.2], [4357.2, 1584.2], [4378.8, 1593.8], [4385.8, 1592.8], [4393.2, 1585.2], [4405.2, 1559.2]] },
  { level: 238.25, poly: [[518.8, -2843.8], [524.8, -2829.8], [534.8, -2821.2], [540.8, -2821.8], [560.8, -2845.2], [598.2, -2878.2], [627.2, -2879.2], [634.8, -2877.8], [652.8, -2888.8], [668.8, -2893.2], [676.8, -2893.2], [679.8, -2896.2], [680.8, -2902.8], [684.2, -2906.2], [710.8, -2916.8], [719.8, -2917.2], [719.8, -2924.8], [513.2, -2924.8], [510.2, -2921.8], [510.2, -2901.8], [512.2, -2896.2], [512.2, -2873.8]] },
  { level: 228.33, poly: [[5214.8, 916.2], [5212.8, 937.8], [5214.2, 945.8], [5214.2, 1004.2], [5216.8, 1016.2], [5220.2, 1020.8], [5224.8, 1022.8], [5231.2, 1022.2], [5264.8, 1005.2], [5300.8, 996.8], [5311.2, 997.2], [5317, 992], [5311, 976], [5300, 962], [5282, 931], [5271.2, 925.2], [5260.8, 925.2], [5251.2, 919.8], [5230.8, 917.2], [5221.2, 913.2], [5217.2, 913.8]] },
  { level: 231.36, poly: [[4349.8, 1887.8], [4347.2, 1887.8], [4345.2, 1890.2], [4345.2, 1900.2], [4340.8, 1906.2], [4318.2, 1908.2], [4317.2, 1912.2], [4319.2, 1922.2], [4316.8, 1936.2], [4313.2, 1940.8], [4308.2, 1941.8], [4305.8, 1944.2], [4304.8, 1950.2], [4295.8, 1965.8], [4293.2, 1982.2], [4303.2, 1999.2], [4309.2, 2021.8], [4309.2, 2031.8], [4312.2, 2034.8], [4318.2, 2034.8], [4332.2, 2030.2], [4384.2, 2008.2], [4394.2, 1998.2], [4398.2, 1990.2], [4400.8, 1980.2], [4400.2, 1970.2], [4388.2, 1955.2], [4367.2, 1940.2], [4357.2, 1918.2], [4354.8, 1893.8]] },
  { level: 231.48, poly: [[3534.8, 1098.2], [3532.2, 1097.8], [3519.8, 1103.8], [3516.2, 1108.8], [3511.2, 1111.2], [3504.8, 1123.2], [3497.2, 1130.8], [3477.2, 1144.2], [3475.8, 1159.2], [3470.2, 1165.8], [3463.8, 1169.8], [3450.8, 1186.2], [3450.2, 1196.2], [3454.2, 1201.8], [3466.8, 1204.8], [3481.2, 1204.8], [3504.8, 1208.8], [3521.2, 1208.8], [3528.8, 1202.8], [3529.8, 1195.8], [3527.8, 1185.8], [3521.8, 1172.2], [3521.8, 1153.8], [3524.2, 1144.2], [3529.2, 1138.2], [3535.8, 1124.2], [3537.2, 1101.8]] },
  { level: 235.31, poly: [[-1218.8, -1395.8], [-1218.2, -1390.2], [-1203.8, -1377.8], [-1174.2, -1359.8], [-1166.8, -1358.8], [-1162.2, -1354.8], [-1152.2, -1351.2], [-1128.2, -1351.2], [-1125.2, -1354.2], [-1125.2, -1368.2], [-1119.2, -1383.8], [-1122.2, -1398.8], [-1129.8, -1404.2], [-1145.8, -1400.8], [-1151.8, -1401.2], [-1154.8, -1404.2], [-1155.8, -1414.2], [-1159.8, -1422.2], [-1168.8, -1432.2], [-1175.8, -1432.2], [-1178.2, -1429.8], [-1179.8, -1422.2], [-1189.8, -1419.8], [-1192.2, -1411.8], [-1198.2, -1410.8], [-1204.8, -1412.2], [-1208.8, -1401.2], [-1217.8, -1397.8]] },
  { level: 239.81, poly: [[5693.8, 850.2], [5683.8, 850.2], [5679.8, 853.2], [5671.8, 868.8], [5663.8, 892.8], [5659.2, 914.8], [5659.2, 927.2], [5661.8, 935.2], [5675.8, 957.2], [5683.8, 963.8], [5692.8, 960.8], [5696.8, 953.2], [5696.8, 853.2]] },
  { level: 240.37, poly: [[-510.8, -2527.2], [-514.8, -2526.8], [-517.8, -2519.2], [-513.8, -2497.2], [-513.8, -2484.8], [-516.2, -2478.8], [-525.2, -2467.2], [-527.8, -2455.2], [-527.2, -2446.8], [-524.8, -2442.2], [-521.2, -2440.2], [-496.8, -2442.2], [-482.8, -2448.8], [-464.8, -2466.8], [-458.8, -2480.8], [-459.2, -2485.8], [-465.8, -2493.2], [-477.2, -2497.2], [-498.8, -2521.8], [-503.2, -2525.2]] },
  { level: 220.42, poly: [[-2325.2, 1303.2], [-2354.2, 1288.2], [-2370.2, 1283.8], [-2375.8, 1278.2], [-2389.8, 1272.8], [-2391.8, 1277.2], [-2386.2, 1285.8], [-2385.8, 1290.8], [-2391.8, 1297.2], [-2392.2, 1319.2], [-2403.8, 1345.8], [-2408.8, 1349.8], [-2418.8, 1351.2], [-2418.8, 1356.8], [-2380.8, 1359.8], [-2364.8, 1353.2], [-2350.8, 1341.8], [-2342.8, 1341.8], [-2331.2, 1338.8]] },
  { level: 243.98, poly: [[-821.8, -2613.2], [-826.2, -2607.2], [-827.8, -2597.2], [-832.8, -2592.8], [-833.8, -2581.2], [-840.8, -2576.8], [-842.8, -2567.2], [-841.8, -2562.2], [-832.2, -2556.2], [-811.8, -2557.8], [-800.2, -2550.2], [-795.8, -2550.2], [-789.8, -2553.8], [-780.8, -2555.8], [-773.2, -2576.8], [-774.8, -2586.2], [-779.8, -2589.2], [-793.2, -2592.2], [-797.2, -2598.8], [-805.8, -2603.2], [-815.8, -2604.8], [-817.8, -2611.8]] },
  { level: 223.58, poly: [[2914.2, 2738.2], [2900.8, 2737.2], [2889.2, 2741.2], [2870.8, 2743.8], [2860.2, 2748.2], [2856.2, 2755.8], [2856.2, 2768.2], [2860.8, 2778.2], [2870.8, 2784.8], [2912.8, 2779.8], [2913.8, 2761.8], [2915.8, 2756.2], [2913.8, 2748.2]] },
  { level: 232.86, poly: [[3514.8, 2818.2], [3510.2, 2814.8], [3501.8, 2814.2], [3493.8, 2821.2], [3495.8, 2829.2], [3507.2, 2837.2], [3507.2, 2840.8], [3503.8, 2844.2], [3495.8, 2844.2], [3488.2, 2840.8], [3481.8, 2840.2], [3470.2, 2846.2], [3461.8, 2846.2], [3455.2, 2841.2], [3450.2, 2830.8], [3443.2, 2837.8], [3438.8, 2838.8], [3433.2, 2846.8], [3435.2, 2873.2], [3438.2, 2880.8], [3446.2, 2881.8], [3457.8, 2877.8], [3502.2, 2877.8], [3508.2, 2875.2], [3513.8, 2869.8], [3516.8, 2861.2], [3516.8, 2852.8], [3514.8, 2847.2], [3516.8, 2822.8]] },
  { level: 230.85, poly: [[-377.2, -2262.8], [-376.8, -2246.2], [-354.8, -2224.8], [-339.2, -2218.8], [-330.8, -2218.2], [-318.8, -2222.8], [-315.2, -2226.2], [-315.2, -2233.8], [-328.8, -2245.2], [-340.8, -2251.2], [-353.2, -2252.2], [-361.2, -2256.2], [-369.2, -2265.2], [-373.2, -2265.8]] },
  { level: 239.46, poly: [[-529.8, -2182.8], [-537.8, -2187.2], [-559.8, -2191.2], [-573.8, -2183.8], [-580.2, -2175.2], [-586.2, -2160.2], [-583.8, -2158.2], [-572.2, -2156.2], [-559.8, -2156.2], [-550.2, -2158.8], [-529.8, -2177.2]] },
  { level: 230.56, poly: [[3503.8, 1704.2], [3494.2, 1701.2], [3470.2, 1701.2], [3465.8, 1706.2], [3459.8, 1707.2], [3450.2, 1703.2], [3447.2, 1705.8], [3445.2, 1711.8], [3445.8, 1731.8], [3450.2, 1736.2], [3470.2, 1734.8], [3478.2, 1732.2], [3494.2, 1722.2], [3503.8, 1713.8]] },
  { level: 237.89, poly: [[3539.2, 1966.2], [3529.2, 1966.2], [3518.2, 1971.2], [3514.8, 1974.8], [3510.8, 1984.8], [3511.8, 1992.2], [3528.8, 1999.8], [3535.2, 1999.2], [3549.2, 1993.2], [3555.2, 1986.8], [3555.2, 1977.2], [3549.2, 1970.8]] },
  // West of the Old Highway 36 bridge, traced on the photo, levels as in the pond between them: a winding
  // channel, a pond of which the photo shows the east half, and the end of the known pond.
  { level: 209.3, poly: [[-934.5, 3532.3], [-924.1, 3540.5], [-932.7, 3559.1], [-945.5, 3576.4], [-955.5, 3592.3], [-955.0, 3604.5], [-944.5, 3613.2], [-929.5, 3611.4], [-913.6, 3599.1], [-898.2, 3581.8], [-880.0, 3561.8], [-861.8, 3549.1], [-837.3, 3544.5], [-825.5, 3559.1], [-822.3, 3578.6], [-815.0, 3596.8], [-810.0, 3621.8], [-810.9, 3653.6], [-817.3, 3680.9], [-829.5, 3705.9], [-843.2, 3719.5], [-854.5, 3712.7], [-860.0, 3694.5], [-855.9, 3667.3], [-855.5, 3640.0], [-857.3, 3617.3], [-853.6, 3592.3], [-855.5, 3576.4], [-865.0, 3577.3], [-880.9, 3593.6], [-899.1, 3611.4], [-917.3, 3626.4], [-937.7, 3634.5], [-959.5, 3635.9], [-971.8, 3618.2], [-976.4, 3596.8], [-969.5, 3571.8], [-955.9, 3551.4], [-944.5, 3537.7]] },
  { level: 209.2, poly: [[-1151.8, 3630.0], [-1130.9, 3633.2], [-1112.7, 3644.5], [-1098.2, 3662.7], [-1089.1, 3685.5], [-1087.3, 3708.2], [-1070.0, 3707.3], [-1071.4, 3724.1], [-1086.8, 3736.4], [-1090.0, 3753.6], [-1108.2, 3757.3], [-1130.9, 3761.8], [-1151.8, 3763.2], [-1174.1, 3760.9], [-1195.5, 3750.0], [-1209.1, 3727.3], [-1213.6, 3696.8], [-1204.5, 3665.0], [-1186.4, 3643.2], [-1168.2, 3632.7]] },
  { level: 209.02, poly: [[-600.5, 3703.6], [-585.5, 3698.2], [-571.8, 3700.5], [-569.5, 3712.7], [-575.5, 3722.7], [-590.0, 3718.2], [-599.1, 3711.8]] },
];
// The old Grand River channel round its island. The two parts share the shores between them.
const RIVER = [
  { level: 207.39, poly: [[-1076, 4404], [-1043, 4404], [-1017, 4389], [-969, 4344], [-917, 4313], [-865, 4293], [-813, 4282], [-754, 4281], [-695, 4293], [-658, 4312], [-632, 4339], [-606, 4381], [-591, 4401], [-598, 4424], [-617, 4406], [-643, 4387], [-680, 4358], [-724, 4337], [-765, 4325], [-828, 4327], [-887, 4337], [-932, 4358], [-969, 4386], [-976, 4402]] },
  { level: 207.39, poly: [[-1206, 4306], [-1154, 4347], [-1110, 4386], [-1076, 4404], [-976, 4402], [-961, 4405], [-895, 4408], [-843, 4428], [-776, 4465], [-717, 4495], [-684, 4500], [-650, 4487], [-621, 4465], [-600, 4441], [-598, 4424], [-591, 4401], [-573, 4408], [-523, 4408], [-487, 4401], [-432, 4397], [-401, 4398], [-401, 4409], [-484, 4450], [-507, 4454], [-548, 4487], [-585, 4506], [-621, 4522], [-655, 4532], [-692, 4534], [-724, 4525], [-776, 4499], [-828, 4472], [-880, 4452], [-917, 4447], [-1006, 4451], [-1095, 4450], [-1138, 4438], [-1169, 4416], [-1206, 4374], [-1258, 4339], [-1302, 4313]] },
];

const FLOOR = 213; // the level at which the downtown survey was cut off
const LOWLAND = Object.freeze({ minX: -1472, maxX: 1376, minZ: 2512, maxZ: 4328, seam: 4304 });
// Known ground of the river bottom [x, z, height]: the survey west of the cut-off part, and the
// banks of the ponds inside it, a little above their water.
const KNOWN = [[-1480, 2620, 210.7], [-1480, 2860, 210.2], [-1480, 3100, 210.4], [-1480, 3340, 210.2], [-1480, 3580, 209.9],
  [-1480, 3820, 209.6], [-1480, 4060, 209.2], [-645, 3731, 209.9], [-453, 4048, 209.2], [-900, 4110, 209.0], [159, 4169, 211.3]];
// Measured ground of the river bottom: the laser scan's ground points round the buildings between
// Gilbert Street and US 36, every 8 m, one character a node (a space is ground it does not show).
const SCAN = Object.freeze({ x0: -688, z0: 3352, cell: 8, w: 135, h: 95, low: 208.6, step: 0.08, rows: [
  "",
  "",
  "",
  "        SVX       `bc",
  "      MOSVXXX    ^_ab",
  "     PONPRTUVW  [[\\^_",
  "    RSTTTTTVVWWXY[]^_a",
  "    RRSTUUUVVVVWWZ\\]^`",
  "   TSTVXZehf]STTTWY\\__ab",
  "   YY[]^lmjh]OQRSUX[]]]`be",
  "   ZZaakmljiXKNPRTVZ[[Z]`acd",
  "    dcajkkjhUJKNPSUWYZXZ]_`a",
  "    dcajkkjhUIKNPQRTVVUWZ[^_`bc",
  "     baikjjhWHJNPPQSVTTUWZ]^`abc",
  "      eiicW_PHIKNPOPQQQSTX[^__`ace",
  "       bYCDEGHIJKLMNOOPQRWY[[]^_ace",
  "        JBBCDFHIJJKJKKMPQTWXYZ[\\`ac",
  "         @@@BHIGGIIIJKLNPRTVWXY[]_bd",
  "         >>>>@ABCEGGHJKMOPRTUUVWZ]`bf",
  "          89;<>ADEFFIJLNPQRSUUVWY[]`ch",
  "          779;>CEDEDHJJMPQRTTTVWYY[]ad",
  "           68:?DEDDBFHHJOQRRRRSTVWY[^ad",
  "           568=ACCDACEEFLOOONOQRTVWX\\_cf",
  "           3468;=?A?BDD  LLLLMPTTUVXY]`cd",
  "           23579;<=>BB    KJKKNUUUUTVZ\\_ci",
  "            345789;?A      HIJMQPPQS\\X\\^ai",
  "             45679=?        GIKLLMOQSVZ]ae",
  "                6           FGJJKLOPRUY]_bcde",
  "                             FIIIJMOP  cbbbcce",
  "                               HHIP     _^]_ac",
  "                                 J",
  "",
  "",
  "",
  "                                                       __``_ew",
  "                                  M                 `a_^^`__ass",
  "                                 LMKMP             \\^__^]___bop",
  "                               HOIQNJMN       NNWZ[\\]]^]\\_^^]lm",
  "                              JHSQINUSVV     LLMVXZ[]]]\\\\_^^[ij",
  "                             ]citrORTVVWW   QMIKUYZZ[\\\\[[_]]Yghu",
  "                    srpj\\   ab]dcb\\UUWXXXW QSKHITXYXY[[ZZ^]]Xdf",
  "                  TRosreb^ bdffgcaRPPSVUUVTRPIGIUWYWXXXXY[]\\Wb",
  "                 [[VWZoY^_b`ccccWiMMPQSRRXWPPGFIUWWSSSTXZ[[[[",
  "                 ]Vn\\S^Vhda^ajm`WJMLQSTQVUSQPHFFVVUUTTUVYZZZ",
  "                OQUXZ^XXde\\Z`n `YKLLVUUUTSRONGFEUVUTTTUUXXW",
  "                NQUXZck\\]XW\\]geQNJLORRSSTSQOJGFDUTTSSSSUVVR",
  "                ORUWXXZYXVV\\Z`ZU]XSRSSTSTTUSOHFDSSSRRRRTVO",
  "                 RSUVXYYVUVZY\\VQMOPRPPQPRSRYYLGCSRQQPQQSM",
  "                 RSTVYYYUUUW TQOMNRROONOPQQZZMHBSRPOOOPM",
  "                  SSUWYZWTT   PPNXJNPOOOOOOP[NJBRRPNO",
  "                   UUUgcY      QQTHOQPOOMLMOPPM  R                a`a",
  "                     V          QTKOOONNMKKMOP                    `_`ce",
  "                                KMVOOOONMKJKL                    ^`]_acefe}",
  "                                 MWUPNNNPNK                     X\\][\\_`abao",
  "                                  OIHGGJK                      ORXYWX\\^_`[`io",
  "                                    667                   CGLQQKPSRSTONOOPSST",
  "                                                         QOQRRRRSSSRSSSSTTTUVY                                              wv",
  "                                                        TTTTTTSSSSRTTSSRSTTSTTU                                             tts",
  "                                                       QQQQQPQQQQQSW[\\[[\\ZPRSTUV                                           rpnmn",
  "                                                       NNNOQPQQQQRRUaWWXWXUTTTVVWYZ                                        jlmnn",
  "                                                       LLMNOOOOPPQQT`YYZYWTTTTTUUWXZZ                                      jlmno",
  "                                                       JJKLNMMNNOPRT`XYYWVQROPQRSUVWW                                      klmm",
  "                                                       IIJJLLLLMNOQS`XYWVVQQPPRSTUUUTT                                    gmlmm",
  "                                                        IJJKKKKLMNQR^XVRUVQRQRTUVVUTTUT                                   glllm",
  "                                                         JJKJJKKL PQ\\ZRRYVQRRTUUVVTSSTSS                                 ^hllm",
  "                                                          JJJJKK   ORIGJRRPRSTTUUUTSSSSRRR                              _^illm",
  "                                                                    NNOPRRRRSSSSSSRRRRRRQRQ                             __ikkl",
  "                                                                     OPPQRRSSSSSRRQQQQRQPQQ                             `aijkk",
  "                                                                            RRRRQQPPOPOMOOP                             cdhjkk",
  "                                                                             QQQPPOONNNLMNOO                             gijkk",
  "                                                                              QPOONNMMLLMNNO                             Udiiji",
  "                                                                               ONNMMMMLLLNN                               ]]ade",
  "                                                                                MLLLLLLKLMM                                 ]`a",
  "                                                                                 LLLLKKKKL",
  "                                                                                  KKJJKJJ",
  "                                                                                    IJI",
  "",
  "",
  "",
  "",
  "",
  "                                        B@BDE",
  "                                      FGGHHHHH",
  "                                      BGHIIJJIF",
  "                                     *@HJLMMJIGE",
  "                                     (@HOQRQMIHE",
  "                                     (@HPOQPMIHE",
  "                                     'AHOOPQLIID",
  "                                     )=INPPNJGHF",
  "                                     -?IIIJIHFE",
  "                                      @IJJIIGFE",
  "                                       IJJJIGF",
  "",
  "",
  "",
] });
const REACH = 40; // metres over which measured ground passes into the estimate
const BANK_FALL = 0.012, BANK_RUN = 160; // how a road comes down from a bridge: slope, and metres
const TOE = 22; // metres over which the ground eases down from higher land to the river bottom
const DEPTH = 1.55, SHELF = 0.21; // bed depth and its slope from the shore, as in the surveyed ponds

// The loops over whole areas below go row by row through small functions: they run once, while the city loads, and
// the browser makes a small function fast long before a large one.

/** One row of edgeDistance: cells from `i` on, `on` (1 or -1) apart, against the one before and the row at `up`, if any. */
function distanceRow(d, i, on, w, up, side, corner) {
  for (let c = 0; c < w; c++, i += on) {
    let v = d[i], a;
    if (!v) continue;
    if (c && (a = d[i - on] + side) < v) v = Math.fround(a);
    if (up) {
      if ((a = d[i + up] + side) < v) v = Math.fround(a);
      if (c && (a = d[i + up - on] + corner) < v) v = Math.fround(a);
      if (c < w - 1 && (a = d[i + up + on] + corner) < v) v = Math.fround(a);
    }
    d[i] = v;
  }
}
/** City-block and diagonal distance (m) of every cell of a w x h mask to the nearest cell that is 0. */
export function edgeDistance(mask, w, h, cell) {
  const d = new Float32Array(w * h), side = cell, corner = cell * 1.4142;
  for (let i = 0; i < d.length; i++) if (mask[i]) d[i] = 1e9;
  for (let j = 0; j < h; j++) distanceRow(d, j * w, 1, w, j ? -w : 0, side, corner);
  for (let j = h - 1; j >= 0; j--) distanceRow(d, j * w + w - 1, -1, w, j < h - 1 ? w : 0, side, corner);
  return d;
}

/** Measured height at a node of the scan, else NaN. */
export function scannedGround(c, r) {
  const code = SCAN.rows[r]?.charCodeAt(c);
  return code > 32 ? SCAN.low + (code - 35) * SCAN.step : NaN;
}

/**
 * The scan against an estimate of the ground: at every node how far the estimate is off, and how
 * sure that is. Both are exact on measured nodes and fade out smoothly beyond them.
 */
function scanCorrection(estimate, ground) {
  const { x0, z0, cell, w, h } = SCAN, off = new Float32Array(w * h), sure = new Float32Array(w * h);
  const open = new Int32Array(w * h); // the nodes that were not measured
  let n = 0;
  for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
    const y = ground[i];
    if (y === y) { off[i] = y - estimate(x0 + c * cell, z0 + r * cell); sure[i] = 1; }
    else if (r && c && r < h - 1 && c < w - 1) open[n++] = i; // the outermost nodes stay at zero: there the estimate stands alone
  }
  const ease = 1 / (4 + (cell / REACH) ** 2);
  const nodes = open.subarray(0, n), back = nodes.slice().reverse();
  for (let pass = 0; pass < 8; pass++) for (const list of [nodes, back]) { relax(off, list, w, ease); relax(sure, list, w, ease); }
  return { off, sure };
}
function relax(field, nodes, w, ease) {
  for (let k = 0; k < nodes.length; k++) { const i = nodes[k]; field[i] = (field[i - 1] + field[i + 1] + field[i - w] + field[i + w]) * ease; }
}

/**
 * Roads of the river bottom that lead onto a bridge: they climb to its deck on a bank of their
 * own. Lowest ground (m) by 4 m cell, -Infinity away from them.
 */
function bridgeBanks(course, w, h, step) {
  const { minX, maxX, minZ, maxZ } = LOWLAND, bank = new Float32Array(w * h).fill(-Infinity);
  const roads = new Map(course.roads.map(road => [road.id, road]));
  for (const { a, b, half, deck, approaches } of course.drivableBridges ?? []) {
    const top = Math.min(deck[0][1], deck[deck.length - 1][1]) - 0.05;
    if (top > FLOOR + 0.5 || [a, b].some(([x, z]) => x < minX || x > maxX || z < minZ || z > maxZ)) continue;
    for (const id of approaches ?? []) {
      let pts = roads.get(id)?.pts;
      if (!pts) continue;
      const gap = p => Math.min(Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(p[0] - b[0], p[1] - b[1]));
      if (gap(pts[pts.length - 1]) < gap(pts[0])) pts = pts.slice().reverse();
      if (gap(pts[0]) > 6) continue;
      for (let n = 1, gone = 0; n < pts.length && gone < BANK_RUN; n++) {
        const [ax, az] = pts[n - 1], [bx, bz] = pts[n], long = Math.hypot(bx - ax, bz - az) || 1, reach = 10 + half;
        for (let j = Math.max(0, Math.floor((Math.min(az, bz) - reach - minZ) / step)); j < h && minZ + j * step <= Math.max(az, bz) + reach; j++) {
          for (let c = Math.max(0, Math.floor((Math.min(ax, bx) - reach - minX) / step)); c < w && minX + c * step <= Math.max(ax, bx) + reach; c++) {
            const x = minX + c * step - ax, z = minZ + j * step - az;
            const along = Math.max(0, Math.min(long, (x * (bx - ax) + z * (bz - az)) / long)), off = Math.hypot(x - along * (bx - ax) / long, z - along * (bz - az) / long);
            const y = top - (gone + along) * BANK_FALL - Math.max(0, off - half - 1.5) * 0.4, i = j * w + c;
            if (gone + along < BANK_RUN && y > bank[i]) bank[i] = y;
          }
        }
        gone += long;
      }
    }
  }
  return bank;
}

/**
 * Let the cut-off river bottom down to the heights known round it. One amount per 4 m cell is
 * taken off all that stands there, streets and yards alike, so nothing is left on a step; the
 * expressway keeps its height and becomes the bank it is.
 */
function lowerBottomland(course, grid, heights, code, metres) {
  const { minX, maxX, minZ, maxZ, seam } = LOWLAND;
  const index = (x, z) => grid.offset + (z - grid.z0) / grid.cell * grid.w + (x - grid.x0) / grid.cell;
  const cut = code(FLOOR + 0.12); // street and lot grading left the flat a little uneven
  // The flat itself, and south of it the strip where it was blended into the next survey.
  const known = [...KNOWN], falls = [];
  const ground = new Float64Array(SCAN.w * SCAN.h); // the scan, read once
  for (let r = 0, i = 0; r < SCAN.h; r++) for (let c = 0; c < SCAN.w; c++, i++) ground[i] = scannedGround(c, r);
  for (let r = 0; r < SCAN.h; r += 8) for (let c = 0; c < SCAN.w; c += 8) {
    const y = ground[r * SCAN.w + c];
    if (y < FLOOR) known.push([SCAN.x0 + c * SCAN.cell, SCAN.z0 + r * SCAN.cell, y]);
  }
  for (let x = minX; x < maxX; x += 32) {
    const below = metres(heights[index(x, maxZ)]);
    falls.push(below < FLOOR - 1);
    if (below < FLOOR - 1) known.push([x, maxZ, below]);
  }
  const step = 4, w = (maxX - minX) / step, h = (maxZ - minZ) / step, low = new Uint8Array(w * h);
  // Where this block starts in the height grid, and how far one cell of it is along and down (all whole numbers: fitLandWater).
  const first = index(minX, minZ) | 0, fine = step / grid.cell | 0, down = fine * grid.w | 0;
  for (let j = 0; j < h; j++) {
    const north = minZ + j * step < seam;
    lowRow(low, j * w, w, heights, first + j * down, fine, cut, north ? null : falls);
  }
  for (const road of course.roads) {
    if (road.kind !== 'trunk' && road.kind !== 'trunk_link') continue;
    const reach = road.width / 2 + 4;
    for (let n = 1; n < road.pts.length; n++) {
      const [ax, az] = road.pts[n - 1], [bx, bz] = road.pts[n], parts = Math.ceil(Math.hypot(bx - ax, bz - az) / step) || 1;
      for (let t = 0; t <= parts; t++) {
        const x = ax + (bx - ax) * t / parts - minX, z = az + (bz - az) * t / parts - minZ;
        for (let j = Math.max(0, Math.ceil((z - reach) / step)); j < h && j * step <= z + reach; j++) {
          for (let c = Math.max(0, Math.ceil((x - reach) / step)); c < w && c * step <= x + reach; c++) low[j * w + c] = 0;
        }
      }
    }
  }
  // The river bottom between the known points, every 64 m.
  const wide = 64, bw = Math.ceil((maxX - minX) / wide) + 1, bh = Math.ceil((maxZ - minZ) / wide) + 1, bottom = new Float32Array(bw * bh);
  for (let j = 0, i = 0; j < bh; j++) for (let c = 0; c < bw; c++, i++) {
    const px = minX + c * wide, pz = minZ + j * wide;
    let sum = 0, weight = 0;
    for (let n = 0; n < known.length; n++) {
      const dx = px - known[n][0], dz = pz - known[n][1], d = dx * dx + dz * dz + 400, near = 1 / (d * Math.sqrt(d));
      sum += known[n][2] * near; weight += near;
    }
    bottom[i] = sum / weight;
  }
  const estimate = (x, z) => {
    const u = (x - minX) / wide, v = (z - minZ) / wide, a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, i = b * bw + a;
    return (bottom[i] * (1 - s) + bottom[i + 1] * s) * (1 - t) + (bottom[i + bw] * (1 - s) + bottom[i + bw + 1] * s) * t;
  };
  const { off, sure } = scanCorrection(estimate, ground);
  // Lots and streets graded on the flat left ground that is neither: where the scan shows another height it goes too.
  for (let r = 0; r < SCAN.h - 1; r++) for (let c = 0, i = r * SCAN.w; c < SCAN.w - 1; c++, i++) {
    const mean = (ground[i] + ground[i + 1] + ground[i + SCAN.w] + ground[i + SCAN.w + 1]) / 4;
    if (mean !== mean) continue; // not measured all round
    const j0 = (SCAN.z0 - minZ + r * SCAN.cell) / step, c0 = (SCAN.x0 - minX + c * SCAN.cell) / step;
    for (let j = j0; j < j0 + SCAN.cell / step; j++) for (let q = c0; q < c0 + SCAN.cell / step; q++) {
      const y = metres(heights[first + j * down + q * fine]);
      if (y < FLOOR + 1.2 && Math.abs(y - mean) > 0.35) low[j * w + q] = 1;
    }
  }
  const away = edgeDistance(low, w, h, step), bank = bridgeBanks(course, w, h, step);
  // How far each cell comes down, in steps of the height grid; one more row and column of zero.
  const drop = new Float32Array((w + 1) * (h + 1));
  for (let j = 0; j < h; j++) for (let c = 0, k = first + j * down; c < w; c++, k += fine) {
    const far = away[j * w + c];
    if (!far) continue;
    const x = minX + c * step, z = minZ + j * step, y = estimate(x, z), eased = 1 - Math.exp(-far / TOE);
    const u = (x - SCAN.x0) / SCAN.cell, v = (z - SCAN.z0) / SCAN.cell;
    const held = bank[j * w + c];
    let fall = Math.max(0, heights[k] - code(Math.max(y, held))) * eased;
    if (u >= 0 && v >= 0 && u < SCAN.w - 1 && v < SCAN.h - 1) {
      const a = Math.floor(u), b = Math.floor(v), i = b * SCAN.w + a;
      const w1 = (u - a) * (1 - v + b), w2 = (1 - u + a) * (v - b), w3 = (u - a) * (v - b), w0 = 1 - w1 - w2 - w3;
      const known = sure[i] * w0 + sure[i + 1] * w1 + sure[i + SCAN.w] * w2 + sure[i + SCAN.w + 1] * w3;
      const by = off[i] * w0 + off[i + 1] * w1 + off[i + SCAN.w] * w2 + off[i + SCAN.w + 1] * w3;
      // Measured ground needs no made-up slope at its foot, and may lie above the flat as well.
      fall = heights[k] - code(Math.max(y + by, known > 0.99 ? -Infinity : held));
      fall *= fall < 0 ? known : eased + (1 - eased) * known;
    }
    drop[j * (w + 1) + c] = fall;
  }
  for (let j = 0; j < h; j++) dropRow(drop, j * (w + 1), w, heights, first + j * down, grid.w, fine);
}
/** Cells of a row that lie on the flat: up to `cut`, and where `falls` is given only in its stretches of 8 cells. */
function lowRow(low, i, w, heights, k, fine, cut, falls) {
  for (let c = 0; c < w; c++, i++, k += fine) {
    const y = heights[k];
    if (y && y <= cut && (!falls || falls[c >> 3])) low[i] = 1;
  }
}
/** Take a row of drops, evened out between its corners, off the finer height grid. */
function dropRow(drop, i, w, heights, first, across, fine) {
  for (let c = 0; c < w; c++, i++) {
    const d0 = drop[i], d1 = drop[i + 1], d2 = drop[i + w + 1], d3 = drop[i + w + 2];
    if (!(d0 || d1 || d2 || d3)) continue;
    for (let q = 0; q < fine; q++) for (let p = 0, k = first + c * fine + q * across; p < fine; p++, k++) {
      const y = heights[k], s = p / fine, t = q / fine;
      if (y) heights[k] = y - Math.round((d0 * (1 - s) + d1 * s) * (1 - t) + (d2 * (1 - s) + d3 * s) * t);
    }
  }
}

/** Give one body of water, of one or more outlines, a bed, wet ground and a bank at its level. */
function cutBed(polys, level, grid, heights, code, metres, land, surface) {
  const cell = grid.cell, pad = 10;
  const xs = polys.flat().map(p => p[0]), zs = polys.flat().map(p => p[1]);
  const x0 = Math.max(grid.x0, Math.floor((Math.min(...xs) - pad) / cell) * cell), z0 = Math.max(grid.z0, Math.floor((Math.min(...zs) - pad) / cell) * cell);
  const w = Math.min(Math.ceil((Math.max(...xs) + pad - x0) / cell), grid.w - (x0 - grid.x0) / cell);
  const h = Math.min(Math.ceil((Math.max(...zs) + pad - z0) / cell), grid.h - (z0 - grid.z0) / cell);
  if (w <= 0 || h <= 0) return; // off the surveyed land
  const wet = new Uint8Array(w * h), dry = new Uint8Array(w * h).fill(1);
  for (const poly of polys) for (let j = 0; j < h; j++) {
    const ends = rowSpans(poly, true, z0 + j * cell);
    for (let e = 0; e + 1 < ends.length; e += 2) {
      for (let c = Math.max(0, Math.ceil((ends[e] - x0) / cell)); c < w && x0 + c * cell < ends[e + 1]; c++) { wet[j * w + c] = 1; dry[j * w + c] = 0; }
    }
  }
  const inward = edgeDistance(wet, w, h, cell), outward = edgeDistance(dry, w, h, cell);
  const first = grid.offset + (z0 - grid.z0) / cell * grid.w + (x0 - grid.x0) / cell | 0;
  const row = (i, k) => {
    for (let c = 0; c < w; c++, i++, k++) {
      const d = outward[i];
      if (d > pad || !heights[k]) continue; // beyond the bank, or outside the surveyed land
      if (wet[i]) heights[k] = Math.min(heights[k], code(level - Math.min(DEPTH, SHELF * inward[i])));
      else {
        const y = metres(heights[k]);
        heights[k] = code(Math.min(Math.max(y, d <= 4 ? level + 0.06 : y), level + 0.1 + 0.35 * d));
      }
    }
  };
  for (let j = 0; j < h; j++) row(j * w, first + j * grid.w);
  const west = surface.x0, east = surface.x0 + surface.w;
  for (const poly of polys) {
    const pz = poly.map(p => p[1]), end = Math.min(surface.z0 + surface.h, Math.max(...pz));
    for (let z = Math.max(surface.z0, Math.floor(Math.min(...pz))); z < end; z++) {
      const ends = rowSpans(poly, true, z + 0.5), row = (z - surface.z0) * surface.w - west;
      for (let e = 0; e + 1 < ends.length; e += 2) {
        flood(land, row, Math.max(west, Math.ceil(ends[e] - 0.5)), Math.min(east, ends[e + 1] - 0.5));
      }
    }
  }
}

function flood(land, row, from, to) {
  for (let x = from; x < to; x++) if (land[row + x] === SURFACE.ROUGH || land[row + x] === SURFACE.OB) land[row + x] = SURFACE.WATER;
}

/** Bed height of the water beyond the playable land at a point of the scenic ground, else Infinity. */
export function outerWaterBed(world) {
  const bodies = (world.course.water ?? []).filter(w => w.kind !== 'pool' && Number.isFinite(w.level) && w.poly.some(([x, z]) => !world.inBounds(x, z)));
  return (x, z) => {
    for (const { poly, level } of bodies) {
      const ends = rowSpans(poly, true, z);
      for (let e = 0; e + 1 < ends.length; e += 2) if (x > ends[e] && x < ends[e + 1]) return level - 1.3;
    }
    return Infinity;
  };
}

/** Take away the trees the survey set on what is water: they stand on its shore, or did once. */
export function clearWetTrees(trees, surface, land) {
  for (let i = 0; i < trees.length; i += 5) {
    const x = Math.floor(trees[i] - surface.x0), z = Math.floor(trees[i + 1] - surface.z0);
    if (x >= 0 && z >= 0 && x < surface.w && z < surface.h && land[z * surface.w + x] === SURFACE.WATER) trees[i + 2] = trees[i + 3] = 0;
  }
  return trees;
}

/** Joined city only (survey-alignment.js): the lowland, the missing water, and a bed for every pond without one. */
export function fitLandWater(course, land, contains, heights) {
  const grid = course.height?.outer, surface = course.surface;
  if (!hasLandFields(course) || !heights || !land || !course.water?.length || !course.features?.water || !course.waterLevels || !grid || surface?.cell !== 1
    || (LOWLAND.minX - grid.x0) % grid.cell || (LOWLAND.minZ - grid.z0) % grid.cell || 4 % grid.cell) return;
  const { min, scale } = course.height;
  const code = y => Math.max(1, Math.min(65535, Math.round((y - min) / scale)));
  const metres = value => min + value * scale;
  lowerBottomland(course, grid, heights, code, metres);
  const at = (x, z) => metres(heights[grid.offset + Math.round((z - grid.z0) / grid.cell) * grid.w + Math.round((x - grid.x0) / grid.cell)]);
  // A bed is there if any point well inside the outline lies a metre down.
  const hasBed = ({ poly, level }) => {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    const x0 = Math.min(...xs), z0 = Math.min(...zs), dx = (Math.max(...xs) - x0) / 12, dz = (Math.max(...zs) - z0) / 12;
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const x = x0 + i * dx, z = z0 + j * dz;
      if (contains(x, z, poly)) { const y = at(x, z); if (y > min && y < level - 0.6) return true; }
    }
    return false;
  };
  for (const body of course.water) {
    if (body.kind !== 'pool' && Number.isFinite(body.level) && !hasBed(body)) cutBed([body.poly], body.level, grid, heights, code, metres, land, surface);
  }
  const added = [...PONDS.map(pond => [pond]), RIVER].filter(parts => !course.water.some(w => w.poly === parts[0].poly));
  for (const parts of added) cutBed(parts.map(p => p.poly), parts[0].level, grid, heights, code, metres, land, surface);
  const bodies = added.flat();
  course.water = [...course.water, ...bodies.map(({ poly, level }) => ({ kind: 'pond', poly, level, inner: false }))];
  course.features = { ...course.features, water: [...course.features.water, ...bodies.map(b => b.poly)] };
  course.waterLevels = [...course.waterLevels, ...bodies.map(b => b.level)];
}
