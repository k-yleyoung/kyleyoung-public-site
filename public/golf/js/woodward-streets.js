// The photos locate the continuous walks and the side carrying the lines.
// Use the same centre paths for the concrete, pedestrian graph and map.
// Points run in the road's direction. Widths are estimates. The poles of Woodward, of Calhoun and of Broadway south
// of Bridge Street stand where their shadows on the aerial and the lines of sight of two photos put them.
function block(road, from, to, left, right, options = {}) {
  const { width = 1.18, finish, ...rest } = options;
  const sidewalkSurvey = {}, walks = [];
  for (const [side, pts] of [['left', left], ['right', right]]) {
    if (!pts) continue;
    sidewalkSurvey[side] = { width, pts };
    walks.push([width, pts]);
  }
  return { road, from, to, walks, finish: { markings: 'none', ...finish, sidewalkSurvey }, ...rest };
}
const concrete = { surface: 'concrete', kerb: 'square', gutter: .24 };
const edge = { kerb: 'square', gutter: .18 };

export const WOODWARD_STREETS = [
  // 2502–2529. Looking north, the power line starts on the west verge
  // at Calhoun. A second run follows the east verge back toward Polk.
  block(18569267, [848.4,1546.4], [846.7,1339.5],
    [[843.6,1539.3],[840.8,1538.4],[840.4,1514.3],[840.1,1482],[840,1455.2],
      [839.8,1422.4],[839.6,1390.8],[839.5,1362],[839.4,1348.4],[842,1346.5]],
    [[852.9,1539.4],[854.1,1538.4],[853.75,1534.7],[853.68,1518.4],[854.75,1512.9],[854.9,1482],[854.5,1456.9],
      [854.3,1423.5],[854.4,1391],[851.68,1387.65],[851.68,1378.2],[854.1,1373.8],[854,1361.6],[853.9,1348.4],[852.2,1346.2]],
    { width:1.16, finish:edge,
      poles:[[842,1521.6],[841.8,1473.3],[841.6,1443.3,'service loops']],
      props:[{type:'light', x:841.6, z:1443.3, heading:Math.PI/2, mount:'pole'}] }), // 2516, 2517
  // 2476–2501. Continue the partial north Polk walk from Jefferson.
  block(550186375, [770.4,1340.9], [846.7,1339.5],
    [[785,1332.7],[801.6,1332.3],[824.1,1331.9],[838.5,1331.4],[847,1331.3]],
    [[777.4,1346.7],[779.4,1348.3],[795.9,1348],[820,1347.4],[839.4,1346.8],[842,1346.5]],
    {width:1.16,finish:edge}),
  block(550186375, [846.7,1339.5], [923.4,1337.5],
    [[847,1331.3],[865,1330.9],[891,1330.2],[908.7,1329.9],[915.8,1329.7],[918,1331.2]],
    [[852.2,1346.2],[870,1345.9],[891.6,1345.5],[915.8,1345.1],[918.5,1343.5]],
    {poles:[[852.6,1344.7],[852.5,1371.7],[852.4,1396.6,'service loops'],[852.9,1440.6],[853.2,1471.3],
      [853.2,1499.5],[852.3,1533.4]],
      finish:edge}),
  // 2529–2543. Look east to Broadway along Calhoun. The crossarms are
  // on the south side and the footways turn the corners at Woodward.
  block(550186379, [927.8,1546.2], [848.4,1546.4],
    [[921.5,1551.6],[918.4,1553.3],[903.6,1553.4],[879.8,1553.5],[856.1,1553.8],[853.5,1551.8]],
    [[921.3,1539],[911.6,1538.5],[891.9,1538.3],[863.4,1538.6],[854.1,1538.4],[852.9,1539.4]],
    {finish:edge, poles:[[917.9,1551.58],[885.2,1551.4,'service loops'],[854.37,1551.46],[826.3,1551.9],
      [799.7,1552.1],[767.28,1553.09]]}),
  block(550186379, [848.4,1546.4], [772.6,1546.7],
    [[842.8,1552.3],[840,1554],[812,1554.1],[781.1,1554.1],[778,1552]],
    [[843.6,1539.3],[840.8,1538.4],[813.6,1539],[783,1539.4],[778.5,1540]],
    {finish:edge}),
  // 2544–2566. Broadway's pale unstriped slabs, west utility line and
  // the opening in the east walk at Bridge Street.
  block(550186579, [927.8,1546.2], [925.7,1445.6],
    [[921.3,1539],[919.8,1537.9],[919.6,1524.3],[918.9,1498.6],[918,1463],[917.6,1445.8]],
    [[934.9,1539],[934.3,1518.2],[933.6,1482.8],[933.2,1453.5],[935.4,1451.5]],
    {width:1.24, finish:concrete, poles:[[921.2,1510.3],[920.6,1471.7,'service loops'],[920.4,1459.9],[919.9,1440],
      [918.3,1384.4],[917.8,1354.7]]}),
  block(550186579, [925.7,1445.6], [923.4,1337.5],
    [[917.6,1445.8],[917,1423.8],[916.3,1399.6],[915.9,1376.4],[915.8,1345.1],[918.5,1343.5]],
    [[935,1439.5],[933,1437.6],[932.3,1414.9],[931.6,1382.2],[931.5,1344.6],[933.4,1342.8]],
    {width:1.24, finish:concrete}),
  // 2567–2576. Curve toward JFK, with lights on the outer bend.
  block(550186376, [923.4,1337.5], [917.8,1282.3],
    [[918,1331.2],[915.8,1329.7],[915,1312.1],[912.6,1295],[910.9,1282.4]],
    [[933,1331.9],[931.4,1329.1],[930.1,1310.7],[927.2,1295],[925.8,1282.3]],
    {finish:concrete, props:[{type:'light',x:930.1,z:1328.7,heading:-Math.PI/2}]}),
  block(550186376, [917.8,1282.3], [917.4,1240],
    [[910.9,1282.4],[910,1260.1],[910,1237.2]],
    [[925.8,1282.3],[925.3,1255.1],[925,1239.5],[922.7,1237.2]],
    {finish:concrete, props:[{type:'light',x:923.1,z:1268.3,heading:-Math.PI/2}]}),
  // 2577–2600. The south-side walk continues west of the existing 853.2 m endpoint.
  block(18569453, [917.3,1227.3], [811.1,1228.9],
    [[910,1237.2],[893.4,1237.2],[871.1,1237.2],[853.2,1237.3],[838.6,1237.5],[811.2,1237.8]], null,
    {width:1.2,poles:[[880.4,1233.9],[850.2,1234.1],[819.4,1234.4],[789,1234.8],
      [757.9,1235.2,'service loops'],[727.2,1235.6],[710.4,1236.1]]}),
  block(18569453, [811.1,1228.9], [702.5,1230.7],
    [[811.2,1237.8],[789.3,1238],[759.5,1238.4],[735.9,1238.8],[711.7,1239.2],[708.1,1236.9]], null,
    {width:1.2}),
];
