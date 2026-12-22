// Road car models of each kind at their real sizes, for the physics. Pure: no DOM, no three.js.
//
// car-body.js draws these models (CAR_VARIANTS, carVariant) and owns their shapes; this module keeps the same choice
// of model per vehicle id and each model's length, width and height so the simulated footprint matches the drawn
// body. tests/golf/vehicle-variants.test.mjs checks both against car-body.js.

/**
 * Per kind: [model, share of parked and traffic cars, length, width, height, wheelbase] (m), as car-body.js builds them.
 * The first is the base model, which is drawn and driven at its kind's size (vehicle.js VEHICLES).
 */
export const CAR_MODELS = Object.freeze({
  car: Object.freeze([['compact', 0.22, 4.63, 1.8, 1.435, 2.7], ['midsize', 0.23, 4.9, 1.85, 1.445, 2.84],
    ['smallcross', 0.19, 4.35, 1.8, 1.6, 2.61], ['sedan2000', 0.11, 4.85, 1.83, 1.46, 2.76],
    ['hatchback', 0.15, 4.37, 1.79, 1.46, 2.64], ['evsedan', 0.1, 4.72, 1.85, 1.44, 2.88]]),
  police: Object.freeze([['police', 1, 4.9, 1.85, 1.56, 2.84]]),
  suv: Object.freeze([['midsuv', 0.27, 4.95, 1.97, 1.76, 2.87], ['crossover', 0.31, 4.6, 1.86, 1.69, 2.69],
    ['minivan', 0.11, 5.17, 1.99, 1.78, 3.03], ['offroad', 0.13, 4.88, 1.9, 1.85, 3.01],
    ['fullsize', 0.18, 5.35, 2.05, 1.93, 3.07]]),
  pickup: Object.freeze([['crewcab', 0.27, 5.89, 2.03, 1.96, 3.68], ['extcab', 0.14, 5.75, 2.0, 1.88, 3.645],
    ['van', 0.15, 5.72, 2.02, 2.12, 3.44], ['lifted', 0.08, 5.89, 2.03, 2.06, 3.68], ['service', 0.07, 5.85, 2.0, 1.98, 3.6],
    ['flatbed', 0.06, 5.85, 2.0, 1.98, 3.6], ['pickup_mid', 0.23, 5.39, 1.91, 1.88, 3.24]]),
});

function fnv(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The model a vehicle is: `variant` when it names one of the kind's, the base model for trims, players and anything
 * else, and a model picked by id share for parked and traffic cars (ids 'park:…' and 'traffic:…'), as car-body.js's
 * carVariant does.
 * @param {string} kind
 * @param {*} id
 * @param {string|null} [variant]
 * @param {boolean} [trimmed]
 * @returns {string|null} null for kinds with one model of their own (trucks, sports cars, carts)
 */
export function carModel(kind, id, variant = null, trimmed = false) {
  const list = CAR_MODELS[kind];
  if (!list) return null;
  if (variant && list.some(([n]) => n === variant)) return variant;
  if (trimmed || typeof id !== 'string' || !/^(park|traffic):/.test(id)) return list[0][0];
  const total = list.reduce((a, [, w]) => a + w, 0);
  let r = ((fnv(id) % 10007) / 10007) * total;
  for (const [n, w] of list) if ((r -= w) < 0) return n;
  return list[0][0];
}

/** How many of a kind's models stand in one part of town, and how big such a part is (m). */
export const LOCAL_MODELS = Object.freeze({ car: 3, suv: 2, pickup: 2 });
export const LOCAL_AREA = 320;
/** The older sedan stands everywhere, at this share of a part's cars. */
const EVERYWHERE = Object.freeze({ car: Object.freeze(['sedan2000', .15]) });
const localLists = new Map();

/**
 * The model of a car parked at x, z: one of the few this part of town has, picked by the car's id. Each model in sight is
 * a draw call of its own, so many parked cars of few models cost no more than few cars of many; the town has them all.
 * @returns {string|null} null for kinds with one model of their own
 */
export function localModel(kind, x, z, id) {
  const all = CAR_MODELS[kind];
  if (!all || !LOCAL_MODELS[kind]) return null;
  const area = `${kind}:${Math.floor(x / LOCAL_AREA)},${Math.floor(z / LOCAL_AREA)}`;
  let list = localLists.get(area);
  if (!list) {
    // Even steps from a seeded start along the models laid end to end by share: one of a bigger share is met in more parts
    // of town, and never twice in one, so with equal numbers of each here the whole town keeps the shares.
    const [fixed] = EVERYWHERE[kind] ?? [], rest = all.filter(([name]) => name !== fixed), n = LOCAL_MODELS[kind] - (fixed ? 1 : 0);
    const total = rest.reduce((a, [, w]) => a + w, 0), start = fnv(area) % 10007 / 10007;
    list = Array.from({ length: n }, (_, k) => {
      let at = (start + k) / n * total;
      return (rest.find(([, w]) => (at -= w) < 0) ?? rest.at(-1))[0];
    });
    localLists.set(area, list);
  }
  const r = fnv(`local:${id}`) % 10007 / 10007, [fixed, share] = EVERYWHERE[kind] ?? [null, 0];
  return r < share ? fixed : list[Math.min(list.length - 1, Math.floor((r - share) / (1 - share) * list.length))];
}

/**
 * A model's real size, or null for an unknown one.
 * @returns {{model:string, base:boolean, length:number, width:number, height:number, wheelbase:number}|null}
 */
export function modelSize(kind, model) {
  const list = CAR_MODELS[kind];
  const i = list ? list.findIndex(([n]) => n === model) : -1;
  if (i < 0) return null;
  const [, , length, width, height, wheelbase] = list[i];
  return { model, base: i === 0, length, width, height, wheelbase };
}
