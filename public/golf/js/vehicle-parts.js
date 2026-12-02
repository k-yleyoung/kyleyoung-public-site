// Permanent workshop parts for road cars. Multipliers are applied to the shared driving simulation.
export const PERFORMANCE_PARTS = {
  brakes: {
    name: 'Sport brakes',
    price: 50,
    factor: 1.25,
    detail: '25% more braking force when slowing in either direction.',
  },
  tires: {
    name: 'Road tires',
    price: 60,
    factor: 1.24,
    detail: '24% more cornering grip on roads and paved paths.',
  },
};

export function fittedParts(car) {
  const parts = {};
  for (const id of Object.keys(PERFORMANCE_PARTS)) if (car?.[id] === true) parts[id] = true;
  return parts;
}
