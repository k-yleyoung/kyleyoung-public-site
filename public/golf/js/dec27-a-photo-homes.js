// Round six, batch A: buildings photographed at capture stops 0 to 159 that no earlier round matched to their pictures, one by one.
import { photoPass } from './photo-kit.js';

const homes = [], light = [], gone = [];

export const dec27APass = photoPass({ name: 'Batch A buildings (round six)', homes, light, gone });
