export const PARK_SHOPS = {
  swatches: {
    name: 'Smith Furniture and More', room: 'furniture showroom', fixture: 'fabric-samples',
    prompt: 'Browse upholstery samples', description: 'Living room, dining and bedroom displays with an upholstery sample rack.', sign: '#395448',
  },
  fitting: {
    name: 'Clifton’s Couture', room: 'formalwear boutique', fixture: 'gown-form',
    prompt: 'Browse the gown display', description: 'Formal gowns, dress rails and a fitting mirror.', sign: '#653f56',
  },
  lift: {
    name: 'Foresight Fitness', room:'strength gym', fixture:'lifting-platform',
    prompt:'Play Platform Set', description:'Lifting platform and free weights.', sign:'#35404b',
  },
  shoes: {
    name: 'Shoe Sensation', room: 'shoe shop', fixture: 'sales-desk',
    prompt: 'Visit the shoe counter', description: 'Shoe displays and fitting benches.', sign: '#324d69',
  },
};

export const SWATCHES = [
  {name: 'Pine', colour: 0x3c745e}, {name: 'Garnet', colour: 0x9e3f55}, {name: 'Marigold', colour: 0xd99a36},
];

// Keep the swatch on a saved job card the same when the player comes back to a saved job.
export function cardSwatch(run) {
  let hash = 0;
  for (const letter of run) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return SWATCHES[hash % SWATCHES.length];
}
