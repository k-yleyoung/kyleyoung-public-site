// Street-by-street survey of markings, paving and kerbs from the 2026 Street View captures
// (photo numbers as in the reference index). The map's defaults paint a double yellow centre
// line on every tertiary street, but town streets in Chillicothe carry no centre line; only
// the state routes do. Some blocks are jointed concrete with square kerbs, some are gravel.
//
// Record fields:
//   ids       OSM way ids of the street (several mapped ways can share a street name)
//   at        optional [x, z] points inside the surveyed blocks; then only the segment of those
//             ways nearest each point (within 12 m) is changed, otherwise every segment
//   markings  'none' | 'centre' (double yellow) | 'rural' (double yellow and white edge lines) | 'passing' (dashed yellow
//             and white edge lines) | 'dashed' (dashed yellow alone) | 'turn' (a lane either way and a turn lane between them)
//   surface   'asphalt' | 'concrete' | 'chipseal' | 'gravel' | 'brick'
//   until     [x, z] where the surveyed surface ends, counted from the road's first point; the rest keeps its own
//   kerb      'none' | 'square' | 'roll' | 'low' (a worn square kerb, a few centimetres high)
//   override  fields to set even where an earlier block survey already set the markings
//             (those surveys are more detailed, so they keep precedence otherwise)
//   width     metres from kerb to kerb (street-widths.js)
//   photos    reference photos that show the finish
import { gravelLotPavement } from './gravel-lots.js';
import { KERB_SURVEY } from './kerb-survey.js';
import { openKerb, outside } from './kerb-parking.js';
import { toneRoads } from './road-tones.js';
import { ISLANDS, medianRibbons, sideStrips, straightenPair } from './side-paving.js';
import { surveyLanes } from './street-lanes.js';
import { moveLines, vacatedStrips } from './street-lines.js';
import { WIDTH_SURVEY } from './street-widths.js';
import { postsOffStreets } from './roadside-posts.js';
import { withStreetBridges } from './street-bridges.js';

export const ROAD_SURVEY = [
  // ----- State routes: the only centre lines in the photos -----
  { street: 'MO 190', ids: [18570528], markings: 'rural', photos: [4015, 3976, 3974, 579] },
  { street: 'US 36 Business', ids: [142747266, 1528753109, 1529362718], markings: 'rural', photos: [290, 292, 335] },
  // ----- Tertiary town streets: unmarked -----
  { street: 'US 36 Business, centre turn lane', ids: [142747266], at: [[389, 3782], [464, 3780], [513, 3778.5], [543, 3777.5], [580, 3776.5], [652.3, 3774.5], [779, 3771.5], [854.5, 3770], [896, 3769], [1018, 3763.5]], markings: 'turn', override: ['markings'], photos: [5684, 5731] },
  { street: 'MO 190, passing allowed', ids: [18570528], at: [[-880, -1084]], markings: 'passing', override: ['markings'], photos: [6124, 6125, 6126, 6128] },
  { street: 'Jackson Street', ids: [845498159, 18570558, 199073874], markings: 'none', photos: [4229, 4259, 2780, 2783] },
  { street: 'East Jackson Street', ids: [18570390], markings: 'none', photos: [2845, 2851, 2855] },
  { street: 'West Calhoun Street', ids: [550186379, 550186380, 550186381], markings: 'none', photos: [4341, 4436, 219, 221] },
  { street: 'West Polk Street', ids: [550186374, 550186375, 550186386, 550186573, 550186575], markings: 'none', photos: [2470, 2714, 2565, 178] },
  { street: 'East Polk Street', ids: [550186574], markings: 'none', photos: [2565, 2714], note: 'continues West Polk past the same junction' },
  { street: 'West 3rd Street', ids: [550185230], markings: 'none', photos: [398, 2124, 3020, 1341] },
  { street: '3rd Street', ids: [845498153], markings: 'none', photos: [190, 192] },
  { street: 'Samuel Street', ids: [199023550], markings: 'none', photos: [1549, 1563, 1593, 1595, 376] },
  { street: 'Fair Street', ids: [845498168, 18569895], markings: 'none', photos: [67, 65], note: 'only 2008 captures' },
  { street: 'Dickinson Street', ids: [550186373], markings: 'none', photos: [59] },
  { street: 'Broadway Street', ids: [550186376, 550186377, 550186579], markings: 'none', photos: [135, 2548, 2553, 2764] },
  { street: 'Park Lane', ids: [18570342], markings: 'none', photos: [174, 176] },
  { street: 'Cowgill Street', ids: [845498157], markings: 'none', photos: [547, 549, 1662] },
  { street: 'Morningside Drive', ids: [18570415, 18568511], markings: 'none', photos: [348, 350] },
  { street: 'Fairway Street', ids: [18570550], markings: 'none', photos: [113, 3276] },
  { street: 'Springhill Road', ids: [18570366, 18568167], markings: 'none', photos: [420] },
  { street: 'Gilbert Street', ids: [18569004], markings: 'none', photos: [702] },
  { street: 'International Road', ids: [18569647], markings: 'none', photos: [823, 1814] },
  { street: 'East Herriman Street', ids: [1177421286], markings: 'none', photos: [2942] },
  { street: 'Grandview Avenue', ids: [550186385], markings: 'none', photos: [268] },
  { street: 'East Ryan Lane', ids: [315253669], markings: 'none', photos: [1852, 1857], note: 'continues Ryan Lane' },
  { street: 'Brunswick Street', ids: [18569709, 18570634], markings: 'none', photos: [3038, 3033] },
  // East of its bridge it has no line at all (street-bridges.js).
  { street: 'East Polk Street at the bridge', ids: [550186574], at: [[1200, 1335]], until: [1091.5, 1336.9], surface: 'concrete', override: ['surface'], photos: [6226] },
  { street: 'Old Highway 190', ids: [18569633], markings: 'dashed', photos: [6000, 6002, 6003, 6004, 6005, 6006, 6007, 6008, 6009, 6010, 6011, 5336],
    note: 'red asphalt with a broken edge' },
  { street: 'Hickory Street', ids: [18570025], markings: 'none', photos: [1279, 1182, 1230] },
  { street: 'Hickory Street kerbs', ids: [18570025], at: [[-131, 2293], [-128, 2181]], kerb: 'square', photos: [1279, 1182] },
  // Pale jointed concrete with grass shoulders.
  { street: 'Ryan Lane', ids: [18569284], markings: 'none', photos: [323, 325, 202, 204, 1857] },
  { street: 'Ryan Lane concrete', ids: [18569284], at: [[473, 2972], [722, 2966.5], [869, 2966.5]], surface: 'concrete', photos: [323, 202, 1857] },
  { street: 'West Old Highway 36', ids: [116656658], markings: 'none', photos: [1529, 1530, 1531] },
  { street: 'West Old Highway 36 concrete', ids: [116656658], at: [[-160, 3805]], surface: 'concrete', photos: [1529, 1530] },
  { street: 'South Brunswick Street', ids: [845498158, 18569801], markings: 'none', photos: [279, 1893, 1896, 1905, 1838, 1864] },
  { street: 'South Brunswick Street concrete and kerbs', ids: [845498158], at: [[810.5, 2799], [809.5, 2601]], surface: 'concrete', kerb: 'square', photos: [1896, 1905] },
  { street: 'South Brunswick Street concrete', ids: [18569801], at: [[811.5, 3020], [812, 3300]], surface: 'concrete', photos: [1838, 1864] },
  { street: 'South Street', ids: [18569599], markings: 'none', photos: [2050, 2061, 1687, 319] },
  { street: 'South Street concrete', ids: [18569599], at: [[49, 2965]], surface: 'concrete', kerb: 'square', photos: [2050, 2061] },
  { street: 'East 3rd Street concrete', ids: [550185231], at: [[1202, 2140], [1276, 2140]], surface: 'concrete', override: ['surface'], photos: [2970, 2971, 2972] },
  // ----- Residential blocks -----
  { street: 'Clay Street concrete', ids: [199051756], at: [[550, 1839], [637, 1839.5]], surface: 'concrete', kerb: 'square', photos: [3218, 3203, 3200, 3196] },
  { street: 'Clay Street kerbs', ids: [199051756], at: [[760, 1839]], kerb: 'square', photos: [3181, 3162] },
  { street: 'Easton Street concrete', ids: [18568197],
    at: [[599, 1816], [599, 1765], [598.5, 1715], [598, 1665], [598, 1618], [597.5, 1570], [597, 1523]],
    surface: 'concrete', kerb: 'square', photos: [3203, 4487, 4367, 4359, 4358, 4407] },
  // From Locust to Slack; east of Slack it was surveyed before (residential-street-survey.js). The aerial is older.
  { street: '2nd Street concrete', ids: [18570686], at: [[272, 2243], [319, 2242.5], [365, 2242], [412, 2241.6], [482, 2241]],
    surface: 'concrete', kerb: 'square', photos: [726, 727, 238, 240, 2136] },
  { street: 'Williams Street concrete', ids: [18570444], at: [[1.5, 3326], [0.5, 3210]], surface: 'concrete', kerb: 'square', photos: [1740, 1725] },
  { street: '15th Street concrete', ids: [18569529, 18569530], surface: 'concrete', kerb: 'square', photos: [4787, 4831] },
  { street: 'Hickory Drive concrete', ids: [18569869], at: [[627, 620]], surface: 'concrete', kerb: 'roll', photos: [4719] },
  { street: 'Hickory Drive junction slab', ids: [18569869], at: [[630, 204]], until: [630, 226], surface: 'concrete', photos: [4850, 4723] },
  { street: 'Valley Vista Drive concrete', ids: [18569395], surface: 'concrete', kerb: 'roll', override: ['surface', 'kerb'], photos: [4992] },
  { street: 'Southwest Drive concrete', ids: [18570417], surface: 'concrete', kerb: 'roll', photos: [4779] },
  // Red brick for one block each, Kennedy to Polk and Bryan to Polk; the aerial shows no other brick street.
  { street: 'Vine Street brick', ids: [18570350], at: [[431, 1300]], surface: 'brick', kerb: 'square', photos: [4972, 4973, 4974] },
  { street: 'Monroe Street brick', ids: [18570000], at: [[-138, 1310]], surface: 'brick', kerb: 'square', photos: [4590, 4591, 4592, 4593] },
  // White limestone gravel, no kerb.
  { street: 'Jackson Street gravel stub (north-south way)', ids: [18570565], surface: 'gravel', kerb: 'none', photos: [2738, 2746, 2744] },
  { street: 'Liberia Street', ids: [18569335], at: [[469, 2700]], surface: 'gravel', kerb: 'none', photos: [1978, 1977] },
  { street: 'Slack Street south of 2nd', ids: [18569919], at: [[529, 2262]], surface: 'gravel', kerb: 'none', photos: [726, 5534] },
  { street: 'Church Street', ids: [18569246], at: [[298.5, 2715]], surface: 'gravel', kerb: 'none', photos: [2017, 2016] },
  // ----- Every street with 2026 photos of its roadway, judged from several photos each (21 December 2026) -----
  // Jointed concrete.
  { street: 'Jansen Street concrete', ids: [18569808], surface: 'concrete', kerb: 'roll', override: ['surface', 'kerb'], photos: [4657, 4658, 4743] },
  { street: 'Morningside Drive concrete', ids: [18570415], surface: 'concrete', kerb: 'square', override: ['surface', 'kerb'], photos: [4731, 4733, 4734, 5127, 5174] },
  { street: 'Park Lane east concrete', ids: [18570342], surface: 'concrete', override: ['surface'], photos: [5253, 5174] },
  { street: 'Broadway Street concrete', ids: [550186376], surface: 'concrete', kerb: 'square', override: ['surface', 'kerb'], photos: [4804, 5050, 5051] },
  { street: 'Bryan Street concrete', ids: [845498169], at: [[-842.8, 1279.4]], surface: 'concrete', override: ['surface'], photos: [4978, 4979] },
  { street: 'Dickinson Street concrete', ids: [550186372], surface: 'concrete', override: ['surface'], photos: [5521] },
  { street: 'Dickinson Street concrete', ids: [550186373], at: [[-402.9, 1923.7], [-403.9, 1790.4], [-404.4, 1692.7]], surface: 'concrete', override: ['surface'], photos: [4760, 5013, 5223] },
  { street: 'Fair Street concrete', ids: [18569895], surface: 'concrete', override: ['surface'], photos: [5259] },
  { street: 'Fair Street concrete', ids: [845498168], at: [[-318.4, 1254]], surface: 'concrete', override: ['surface'], photos: [5259, 5371] },
  { street: 'Frederick Street concrete', ids: [18569333], surface: 'concrete', override: ['surface'], photos: [4774] },
  { street: 'Graves Street concrete', ids: [18569547], at: [[100, 3064.6], [100, 3047.1], [101.2, 3324.4], [100.7, 3208.2], [100.3, 3114.9]], surface: 'concrete', override: ['surface'], photos: [4771, 4774, 5091, 5187, 5189] },
  { street: 'Smith Street concrete', ids: [18569211], surface: 'concrete', override: ['surface'], photos: [5189, 375] },
  { street: 'Olive Street concrete', ids: [18570704], surface: 'concrete', kerb: 'roll', override: ['surface', 'kerb'], photos: [274, 276, 5091, 5093] },
  { street: 'Lakeview Village concrete', ids: [1177680935], surface: 'concrete', override: ['surface'], photos: [3753] },
  { street: 'Lakeview Village concrete', ids: [1177680937], surface: 'concrete', override: ['surface'], photos: [1022, 3753] },
  { street: 'Slack Street concrete', ids: [18569919], at: [[528.9, 2172.2], [530.2, 2217.9]], surface: 'concrete', override: ['surface'], photos: [726] },
  { street: 'South Brunswick Street concrete', ids: [845498158], surface: 'concrete', override: ['surface'], photos: [5190, 5429, 1896, 1905] },
  { street: 'Liv 238 by the industrial park', ids: [18569142], at: [[1390, 2959.7], [1475, 2957.2]], surface: 'concrete', kerb: 'low', side: 's', override: ['surface', 'kerb'], photos: [6236, 6237] },
  { street: 'Hickory Street at the railway', ids: [18570025], at: [[-107, 2618]], surface: 'concrete', kerb: 'square', override: ['surface', 'kerb'], photos: [6261] },
  { street: 'Hickory Street north of the railway', ids: [18570025], at: [[-112, 2577]], until: [-112.6, 2573], surface: 'concrete', kerb: 'square', override: ['surface', 'kerb'], photos: [6260, 6261] },
  { street: 'Cowgill Street at the railway', ids: [845498157], at: [[-106.5, 2634]], surface: 'concrete', kerb: 'square', override: ['surface', 'kerb'], photos: [6261] },
  { street: 'South Mitchell Avenue concrete', ids: [550185228], surface: 'concrete', override: ['surface'], photos: [5269, 5270, 5332, 5333, 5493, 5497] },
  { street: 'Trenton Road concrete', ids: [18569317], surface: 'concrete', override: ['surface'], photos: [5458, 5459] },
  { street: 'Wise Street concrete', ids: [18569173], at: [[469.5, 2063.1], [544.9, 2062.8], [629.2, 2062.4]], surface: 'concrete', override: ['surface'], photos: [668, 670, 3069] },
  { street: 'Woodward Street concrete', ids: [18569267], surface: 'concrete', kerb: 'square', override: ['surface', 'kerb'], photos: [4268, 4272, 4289] },
  { street: 'Central Street concrete', ids: [18570056], at: [[702.2, 901.8], [751.5, 859.1]], surface: 'concrete', kerb: 'square', override: ['surface', 'kerb'], photos: [5194] },
  { street: 'West 3rd Street concrete', ids: [550185230], at: [[176.4, 2154.8], [225.1, 2153.6], [271.7, 2152.8], [318.9, 2152.2], [365.1, 2151.5], [411.7, 2150.8], [469.3, 2150], [515.8, 2149.4]], surface: 'concrete', override: ['surface'], photos: [2124, 4981, 4983] },
  // Limestone chip seal worn pale and map-cracked: as bright as concrete, without joints.
  { street: '10th Street chipseal', ids: [18568185], surface: 'chipseal', override: ['surface'], photos: [4903, 4904, 4906] },
  { street: '1st Street chipseal', ids: [18569733], surface: 'chipseal', override: ['surface'], photos: [5533] },
  { street: 'Alexander Street chipseal', ids: [18569774], surface: 'chipseal', override: ['surface'], photos: [5111] },
  { street: 'Alexander Street chipseal', ids: [18569776], surface: 'chipseal', override: ['surface'], photos: [5067] },
  { street: 'Ann Street chipseal', ids: [18569488], at: [[412.3, 2034.8], [364.9, 2035.1], [317.8, 2035.5], [271.4, 2035.8], [224.6, 2036.2], [175.4, 2036.5]], surface: 'chipseal', override: ['surface'], photos: [4853, 4854, 4855, 4856] },
  { street: 'Atkins Drive chipseal', ids: [18570155], surface: 'chipseal', override: ['surface'], photos: [4899, 4902, 5587] },
  { street: 'Bryan Street chipseal', ids: [845498169], at: [[-961.5, 1249.7], [-1030.3, 1242]], surface: 'chipseal', override: ['surface'], photos: [4653, 4654, 4655] },
  { street: 'Dickinson Street chipseal', ids: [550186373], at: [[-404.9, 1597.4], [-404.8, 1505.1], [-405.6, 1408.8]], surface: 'chipseal', override: ['surface'], photos: [4950, 5025] },
  { street: 'Dickinson Street chipseal', ids: [550186373], at: [[-401.9, 2043.5], [-401.3, 2122.4]], surface: 'chipseal', override: ['surface'], photos: [4747, 4748] },
  { street: 'East Ryan Lane chipseal', ids: [315253669], surface: 'chipseal', override: ['surface'], photos: [5334] },
  { street: 'Easton Street chipseal', ids: [18568197], at: [[592, 868.5]], surface: 'chipseal', override: ['surface'], photos: [4830, 4897] },
  { street: 'Elm Street chipseal', ids: [18569729], at: [[339.7, 1237.2], [338.5, 1123], [338.8, 1292.8]], surface: 'chipseal', override: ['surface'], photos: [4581, 4583, 4584] },
  { street: 'Grandview Street chipseal', ids: [550186384], surface: 'chipseal', override: ['surface'], photos: [4929, 5022] },
  { street: 'Hawthorne Avenue chipseal', ids: [18569172], surface: 'chipseal', override: ['surface'], photos: [5203, 5204, 5558] },
  { street: 'Hillcrest Street chipseal', ids: [18568160], at: [[-1077.9, 2122.7]], surface: 'chipseal', override: ['surface'], photos: [4642, 5394] },
  { street: 'Hoyt Drive chipseal', ids: [18568150], surface: 'chipseal', override: ['surface'], photos: [4918, 4919] },
  { street: 'Lily Street chipseal', ids: [18569532], at: [[673.9, 2845.8]], surface: 'chipseal', override: ['surface'], photos: [5463] },
  { street: 'Litton Road chipseal', ids: [18569863], at: [[1305.6, 503.1], [1305, 405.4], [1304.5, 93.4]], surface: 'chipseal', override: ['surface'], photos: [4860, 5010, 5012] },
  { street: 'Locust Street chipseal', ids: [18568646], at: [[248.1, 2058], [247.9, 2116.6]], surface: 'chipseal', override: ['surface'], photos: [5179] },
  { street: 'Madison Street chipseal', ids: [18569285], surface: 'chipseal', override: ['surface'], photos: [5425, 5426] },
  { street: 'Mansur Street chipseal', ids: [18570379], surface: 'chipseal', override: ['surface'], photos: [4877, 4879] },
  { street: 'Monroe Street chipseal', ids: [18569999], at: [[-134.8, 1791.3], [-130.1, 1693.3]], surface: 'chipseal', override: ['surface'], photos: [5055, 5057, 5156, 5158] },
  { street: 'Saint Louis Avenue chipseal', ids: [18570115], at: [[1532.4, 1660.8], [1531.6, 1797.7], [1533, 1867.3]], surface: 'chipseal', override: ['surface'], photos: [4824, 4825, 4826] },
  { street: 'Rosewood Lane chipseal', ids: [18570371], surface: 'chipseal', override: ['surface'], photos: [4649, 4650, 4651, 4705, 5394] },
  { street: 'Shagbark Drive chipseal', ids: [18570502], surface: 'chipseal', override: ['surface'], photos: [5079, 5082, 5341] },
  { street: 'Sunset Avenue chipseal', ids: [18570058], surface: 'chipseal', override: ['surface'], photos: [4603, 4605, 4607, 4763, 4764] },
  { street: 'Waterworks Road chipseal', ids: [18569513], surface: 'chipseal', override: ['surface'], photos: [5569] },
  { street: 'West Sioux Drive chipseal', ids: [18568178], surface: 'chipseal', override: ['surface'], photos: [5546] },
  { street: 'Williams Street chipseal', ids: [18570444], at: [[-5, 2645.2]], surface: 'chipseal', override: ['surface'], photos: [5306] },
  { street: 'Wilson Street chipseal', ids: [18570191], at: [[-268.9, 1970.2], [-265.8, 2042.3], [-265, 2120.9]], surface: 'chipseal', override: ['surface'], photos: [5145, 5146, 5360] },
  // Gravel.
  { street: 'East 10th Street gravel', ids: [18569260], surface: 'gravel', kerb: 'none', override: ['surface', 'kerb'], photos: [5416, 5582] },
  { street: 'Meyers Street gravel', ids: [18569906], surface: 'gravel', kerb: 'none', override: ['surface', 'kerb'], photos: [908] },
  { street: 'Slack Street gravel', ids: [18569919], at: [[555.5, 2286.5]], surface: 'gravel', kerb: 'none', override: ['surface', 'kerb'], photos: [5534] },
  // Asphalt that was drawn as concrete.
  { street: 'Springhill Street', ids: [18569550], surface: 'asphalt', override: ['surface'], photos: [672, 4682, 4683, 4684, 4685, 5121] },
  { street: 'Springhill Street', ids: [18569551], at: [[25.3, 1172.1], [4, 1172.2], [-23.4, 1172.2], [-71.1, 1172.2], [-117.2, 1172.2], [-183.6, 1172.2], [-273.3, 1172.2]], surface: 'asphalt', override: ['surface'], photos: [530, 532, 5370] },
  { street: '16th Street', ids: [18569624], at: [[551.1, 527]], surface: 'asphalt', override: ['surface'], photos: [5108, 5109] },
  { street: 'Miller Street', ids: [18570004], surface: 'asphalt', override: ['surface'], photos: [5121, 5122, 4617, 4618] },
  { street: 'Miller Street', ids: [18570006], surface: 'asphalt', override: ['surface'], photos: [5247, 5249, 5542] },
  { street: 'Hornet Road', ids: [18570684], at: [[-125.8, -1092.4]], surface: 'asphalt', override: ['surface'], photos: [3950, 3965, 3975] },
  { street: 'Locust Street', ids: [18568646], at: [[244.4, 1203.8], [243.3, 1047.3], [242.1, 922.8], [242.1, 867]], surface: 'asphalt', override: ['surface'], photos: [2263, 2275] },
  { street: 'Broken Arrow Road', ids: [18569608], at: [[-190.1, -608.1], [-133.1, -611.5]], surface: 'asphalt', override: ['surface'], photos: [3319] },
  // Checked: unmarked asphalt with grass to the edge, as already drawn.
  ...[
    ['Herriford Street', 18569635, [715.2, 2538], [1909, 1947]],
    ['Maple Street', 845657563, [695.5, 1437.5], [2455, 2604]],
    ['Oak Street', 18569621, [807.3, 1057], [2376, 2652]],
    ['Comstock Street', 18570393, [1009.4, 1174.9], [2695, 2705]],
    ['Orchard Street', 18569247, [1273, 1833.4], [2801, 2800]],
    ['Henry Street', 18570024, [623.5, 2594.9], [1931, 1917]],
    ['Trenton Street', 18570301, [498.4, 1280.5], [2629, 4420]],
    ['Missouri Avenue', 18568189, [1314.9, 1622], [2870, 2861]],
    ['Mack Street', 18569994, [1316.2, 1877.2], [2807, 2813, 448]],
    ['Collier Street', 18569987, [1299.8, 1954.7], [2947, 2932]],
    ['Waples Street', 18570380, [63.4, 2672.3], [1379]],
    ['Green Street', 18569742, [-193.7, 3394.7], [1472, 1762]],
    ['Harvest Drive', 1252109992, [768.3, -1642.6], [4114, 508]],
  ].map(([street, id, point, photos]) => ({ street, ids: [id], at: [point], markings: 'none', surface: 'asphalt', kerb: 'none', photos })),
  // ----- Kerbs of the other streets, block by block (22 December 2026) -----
  ...KERB_SURVEY.map(record => ({ ...record, override: ['kerb'] })),
  ...WIDTH_SURVEY.map(([street, id, width, at]) => ({ street, ids: [id], at, width, override: ['width'] })),
];

const MARKINGS = { none: 'none', centre: 'two-lane', rural: 'rural-two-lane', passing: 'yellow-dashed-edges', dashed: 'yellow-dashed', turn: 'centre-turn' };
const KERBS = new Set(['none', 'square', 'roll', 'low']);

function distanceToRoad(pts, x, z) {
  let best = Infinity;
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
    const dx = bx - ax, dz = bz - az, span = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / span));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

/** Field values the record sets on a road segment, or null when it sets nothing there. */
function finishOf(record, road) {
  const prior = road.markings !== undefined;
  const allowed = field => !prior || record.override?.includes(field);
  const finish = {};
  if (record.markings && allowed('markings') && MARKINGS[record.markings]) finish.markings = MARKINGS[record.markings];
  if (finish.markings === 'centre-turn') finish.turnLane = true; // traffic keeps out of the middle
  if (record.surface && allowed('surface')) {
    finish.surface = record.surface === 'chipseal' ? 'asphalt' : record.surface;
    finish.seal = record.surface === 'chipseal' ? 'chip' : undefined;
  }
  if (record.kerb && allowed('kerb') && KERBS.has(record.kerb)) {
    finish.kerb = record.kerb;
    if (record.side) { // only on that side; 1 is the right of the points' direction, as in roads.js
      const [ax, az] = road.pts[0], [bx, bz] = road.pts.at(-1), [ex, ez] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[record.side];
      finish.kerbSides = [(bx - ax) * ez - (bz - az) * ex > 0 ? 1 : -1];
    }
  }
  if (record.width > 0 && allowed('width')) finish.width = record.width;
  return Object.keys(finish).length ? finish : null;
}

/** The road keeps its surveyed surface as far as `point` and goes back to what it was beyond. */
function endSurface(road, before, [x, z]) {
  let at = 1, best = Infinity, cut;
  for (let k = 0; k < road.pts.length - 1; k++) {
    const [ax, az] = road.pts[k], [bx, bz] = road.pts[k + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(.02, Math.min(.98, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const p = [ax + t * dx, az + t * dz], d = Math.hypot(x - p[0], z - p[1]);
    if (d < best) { best = d; at = k + 1; cut = p; }
  }
  road.pts = [...road.pts.slice(0, at), cut, ...road.pts.slice(at)];
  road.surfaceChanges = [{ at, surface: before.surface ?? 'asphalt', kerb: before.kerb ?? 'none', gutter: before.gutter ?? 0 }];
}

/** Apply the street survey to course roads. Returns a new road array; unsurveyed roads are reused. */
export function surveyRoads(roads, survey = ROAD_SURVEY) {
  const out = roads.slice();
  const byId = new Map();
  out.forEach((road, i) => {
    if (!byId.has(road.id)) byId.set(road.id, []);
    byId.get(road.id).push(i);
  });
  const changes = new Map();
  for (const record of survey) {
    const candidates = record.ids.flatMap(id => byId.get(id) ?? []).filter(i => out[i].pts?.length >= 2);
    let targets = candidates;
    if (record.at) {
      targets = [];
      for (const [x, z] of record.at) {
        let best = -1, bestDistance = 12;
        for (const i of candidates) {
          const d = distanceToRoad(out[i].pts, x, z);
          if (d < bestDistance) { best = i; bestDistance = d; }
        }
        if (best >= 0 && !targets.includes(best)) targets.push(best);
      }
    }
    for (const i of targets) {
      // Judge precedence on the road as it came in, not on fields set by this survey.
      const finish = finishOf(record, roads[i]);
      if (finish) changes.set(i, { ...changes.get(i), ...finish, ...(record.until ? { until: record.until } : {}) });
    }
  }
  for (const [i, { until, ...finish }] of changes) {
    const road = { ...out[i], ...finish };
    if (until) endSurface(road, out[i], until);
    if (road.seal === undefined) delete road.seal;
    out[i] = road;
  }
  return out;
}

/**
 * Streets drawn narrower than the map has them: the ground beside the paving becomes lawn as beside a moved street, and the
 * two lanes of every narrow street share the paving there is, so cars stay on it. Changes `course.movedStreets` (street-lines.js) and the roads.
 */
function narrowStreets(course, before) {
  const moved = new Map(course.movedStreets?.map((row) => [row.index, row]));
  course.roads = course.roads.map((road, index) => {
    const mapped = before[index].width, row = moved.get(index);
    if (row) row.width = mapped; // as wide as the ground map has it
    if (road.width < mapped - .3 && !row) moved.set(index, { index, was: before[index].pts, width: mapped });
    return road.width < 5.5 && road.lanes === 2 && !road.oneway && !road.laneCentres && !road.laneWidth ? { ...road, laneWidth: Math.max(1.4, road.width / 2 - .2) } : road;
  });
  if (moved.size) course.movedStreets = [...moved.values()];
}

/** World-build hook: surveyed street finishes and gravel lots. Mutates and returns the course. */
export function withRoadSurvey(course) {
  if (!Array.isArray(course?.roads)) return course;
  const before = course.roads;
  // road-tones.js: how worn each block is; street-lanes.js: Washington Street's lanes; street-lines.js: streets the map has beside their real place
  course.roads = moveLines(course, surveyLanes(toneRoads(surveyRoads(straightenPair(before)))));
  narrowStreets(course, before);
  withStreetBridges(course); // over the creeks and the railway cutting
  if (course.movedStreets) course.frontageGrass = [...(course.frontageGrass ?? []), ...vacatedStrips(course)];
  course.features = {
    ...course.features,
    surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...gravelLotPavement(), ...(course.roads.some((road) => road.id === 1529362718) ? ISLANDS : [])],
  };
  postsOffStreets(course, before);
  widen(course, before);
  return course;
}

/** A wider street is a street underfoot too, and other paving gives way to it: tyres, steps and kerbs all agree. */
function widen(course, before) {
  const quads = [], sections = [];
  // Turning bays and shoulders beside the main streets (side-paving.js), with the kerb of the street moved out to their edge.
  const strips = sideStrips(course.roads);
  if (strips.length) {
    course.sidePaving = [...strips.map((strip) => strip.ribbon), ...medianRibbons(course.roads)];
    const roads = course.roads.slice(), openings = new Map(); // a street can have several strips: its kerb is opened once, for all of them
    for (const { road, index, open, facing, whole, kerb, sections: ends } of strips) {
      sections.push(ends);
      for (let k = 1; k < ends.length; k++) quads.push([ends[k - 1][0], ends[k][0], ends[k][1], ends[k - 1][1]]);
      // Stop signs stand behind a shoulder that runs the whole length of the street.
      const reach = Math.max(...ends.map(([inner, outer]) => Math.hypot(outer[0] - inner[0], outer[1] - inner[1])));
      if (whole) roads[index] = { ...roads[index], verge: Math.max(roads[index].verge ?? 0, road.width / 2 + reach) };
      if (!kerb) continue;
      openings.set(index, [...(openings.get(index) ?? []), open]);
      if (kerb !== 'none') course.surveyedCurbReturns = [...(course.surveyedCurbReturns ?? []), { path: ends.map(([, outer]) => outer), side: facing, roll: kerb === 'roll', gutter: .2 }];
    }
    for (const [index, runs] of openings) roads[index] = openKerb(roads[index], runs);
    course.roads = roads;
  }
  const moved = new Set(course.movedStreets?.map(({ index }) => index));
  course.roads.forEach((road, i) => {
    if (!moved.has(i) && !(road.width > before[i].width + .2)) return;
    const across = (half) => road.pts.map(([x, z], k) => {
      const a = road.pts[Math.max(0, k - 1)], b = road.pts[Math.min(road.pts.length - 1, k + 1)], span = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = (a[1] - b[1]) / span * half, nz = (b[0] - a[0]) / span * half;
      return [[x + nx, z + nz], [x - nx, z - nz]];
    });
    sections.push(across(road.width / 2));
    const kerb = across(road.width / 2 + .16);
    for (let k = 1; k < kerb.length; k++) quads.push([kerb[k - 1][0], kerb[k][0], kerb[k][1], kerb[k - 1][1]]);
  });
  if (!quads.length) return;
  course.surveyedRoadSurfaces = [...(course.surveyedRoadSurfaces ?? []), ...sections];
  const box = (poly) => poly.reduce(([a, b, c, d], [x, z]) => [Math.min(a, x), Math.min(b, z), Math.max(c, x), Math.max(d, z)], [Infinity, Infinity, -Infinity, -Infinity]);
  const boxes = quads.map(box);
  course.features.surveyedPavement = course.features.surveyedPavement.flatMap((row) => {
    if (row.holes || !(row.poly?.length >= 3) || /paint/.test(row.material)) return [row];
    const [a, b, c, d] = box(row.poly);
    let pieces = [row.poly];
    quads.forEach((quad, i) => {
      const [p, q, r, s] = boxes[i];
      if (p < c && r > a && q < d && s > b) pieces = pieces.flatMap((poly) => outside(poly, quad));
    });
    return pieces.length === 1 && pieces[0] === row.poly ? [row] : pieces.map((poly) => ({ ...row, poly }));
  });
}
