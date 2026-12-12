// Frontages around the Woodward to Broadway blocks, from the paired
// street views registered to the complete city after outline alignment.
import { eastpolkPhotoFit } from './eastpolk-photo-homes.js';
import { woodwardPhotoFit } from './woodward-photo-homes.js';
import { broadwayPhotoFit } from './broadway-photo-homes.js';
import { kennedyPhotoFit } from './kennedy-photo-homes.js';
import { calhounPhotoFit } from './calhoun-photo-homes.js';

const blockFits = [eastpolkPhotoFit, woodwardPhotoFit, broadwayPhotoFit, kennedyPhotoFit, calhounPhotoFit];

export function fitWoodwardBlocks(b) {
  if (b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  for (const fit of blockFits) {
    const revised = fit(b);
    if (revised !== b) return revised;
  }
  return b;
}
