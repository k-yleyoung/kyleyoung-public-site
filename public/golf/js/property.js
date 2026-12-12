// A fictional parcel on clear ground in the game map. Ownership is browser-local.
export const PLOT_ID = 810000031;
export const PLANS = [
  { name: 'Prairie ranch', form: 'ranch', width: 16, depth: 10, height: 3.05, price: 55 },
  { name: 'Craftsman bungalow', form: 'bungalow', width: 11, depth: 11, height: 3.35, price: 50 },
  { name: 'Two-storey', form: 'two-storey', width: 13, depth: 10, height: 5.9, price: 130 },
];
export const FINISHES = [
  ['Clay brick', 'brick', '#995742', '#eee8d9', '#372a23'],
  ['Sage siding', 'siding', '#89998c', '#faf4e4', '#303b36'],
  ['Lake blue', 'wood', '#51677d', '#f2ede0', '#643125'],
  ['Limestone', 'stone', '#b5aa96', '#4e4d43', '#522a1f'],
];
export const ROOFS = [
  ['Gable', 'gable', '#514945'],
  ['Hip', 'hip', '#383d44'],
];
const validId = (n) => Number.isSafeInteger(n) && n >= 0 && n !== PLOT_ID;
const validPlan = (p) =>
  p &&
  [PLANS, FINISHES, ROOFS].every((options, i) => Number.isInteger(p[i]) && p[i] >= 0 && p[i] < options.length);
export function readProperty(p) {
  return {
    homes: Array.isArray(p?.homes) ? Array.from(new Set(p.homes.filter(validId))).slice(0, 12) : [],
    land: p?.land === true,
    plan: p?.land === true && Array.isArray(p.plan) && validPlan(p.plan) ? p.plan.slice(0, 3) : null,
  };
}
export function propertyAction(state, cash, { item, id, plan }) {
  const invalid = { status: 'unavailable', delta: 0 };
  let price;
  if (item === 'house' && validId(id) && state.homes.length < 12 && !state.homes.includes(id)) price = 90;
  else if (item === 'land' && !state.land) price = 35;
  else if (item === 'build' && state.land && !state.plan && Array.isArray(plan) && validPlan(plan))
    price = PLANS[plan[0]].price;
  else return invalid;
  if (cash < price) return { status: 'unaffordable', delta: 0 };
  if (item === 'house') state.homes.push(id);
  if (item === 'land') state.land = true;
  if (item === 'build') state.plan = plan.slice(0, 3);
  return { status: 'purchased', delta: -price };
}

export function designedHome(plan) {
  if (!validPlan(plan)) return null;
  const { width, depth, height, form } = PLANS[plan[0]];
  const [, wall, wallColour, trim, door] = FINISHES[plan[1]];
  const [, roof, roofColour] = ROOFS[plan[2]];
  const x = -95,
    z = -870,
    w = width / 2,
    d = depth / 2;
  return {
    id: PLOT_ID,
    name: 'Adam Drive home',
    kind: 'house',
    front: Math.PI,
    height,
    ridge: height + (roof === 'hip' ? 1.85 : 2.6),
    roof,
    door: [x, z + d + 0.75, 0],
    poly: [
      [x - w, z - d],
      [x + w, z - d],
      [x + w, z + d],
      [x - w, z + d],
    ],
    entryWalk: {
      path: [
        [x, -857.2],
        [x, z + d + 0.4],
      ],
      widths: [1.25, 1.25],
      material: 'concrete',
    },
    fit: {
      planting: [0.12, 0.23, 0.75, 0.85].map((u, i) => ({
        kind: 'shrub',
        u,
        out: 0.76,
        h: i % 2 ? 0.54 : 0.78,
        w: 0.93,
        colour: i % 2 ? '#485735' : '#587243',
      })),
    },
    style: {
      form,
      wall,
      wallColour,
      roof,
      roofColour,
      trim,
      door,
      doorPos: 'centre',
      frontWindows: 4,
      porch: form === 'bungalow' ? 'full' : 'stoop',
      columns: 4,
      windows: 'double-hung',
      shutters: '#383a36',
      chimney: 'brick',
      shrubs: 'row',
      garage: { type: 'none' },
      bay: 'none',
      details: ['sidelights'],
    },
  };
}
