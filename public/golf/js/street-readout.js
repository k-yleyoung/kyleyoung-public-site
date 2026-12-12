import { roadIndex } from './streetkit.js';

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SHORT = { Street: 'St', Avenue: 'Ave', Drive: 'Dr', Lane: 'Ln', Boulevard: 'Blvd', Road: 'Rd',
  Highway: 'Hwy', Court: 'Ct', Terrace: 'Ter', Circle: 'Cir' };

export function streetReadout(roads) {
  const nearest = roadIndex(roads.filter(r => r.name && r.kind !== 'service' && r.pts?.length > 1));
  return (x, z, yaw) => {
    const hit = nearest(x, z, 65);
    if (!hit) return '';
    const name = hit.road.name.replace(/\w+$/, word => SHORT[word] ?? word)
      .replace(/^(North|South|East|West) (?=\S+ )/, w => w[0] + ' ');
    const facing = COMPASS[(Math.round(yaw * 4 / Math.PI) % 8 + 8) % 8];
    return facing + ' · ' + (hit.d > (hit.road.width ?? 7) * .5 + 4 ? 'Near ' : '') + name;
  };
}
