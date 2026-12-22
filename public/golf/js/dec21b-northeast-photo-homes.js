// Round four: northeast buildings matched to the street photos, one by one.
import { photoPass } from './photo-kit.js';

const homes = [];
const light = [
  // Long beige two-level house under a brown hip roof, white overhead door in a brick-piered garage end (0388, 0463).
  [148874433, { street: 'Hickory Drive', camera: [627.73, 450.98], views: [388, 463],
    style: { wall: 'siding', wallColour: '#cfc6ae', roofColour: '#8d8175', trim: '#f1efe8', garage: { type: 'attached', doors: 1, side: 'right', colour: '#f3f1ea' }, porch: 'recessed', shutters: null, chimney: 'none' } }],
];
const gone = [];

export const dec21bNortheastPass = photoPass({ name: 'Northeast homes (round four)', homes, light, gone });
