// A pair of bytes per streamed terrain vertex. Fade maintained grass into
// rough at the property edge, and darken the soil right against the foundation.
// Unlike a union of axis-aligned rectangles, follow the building's real ring.
//
// Both bytes also carry how dry the yard is, so the lawn changes at the property line:
//   byte 0  0 .. 255 - 76 * dryness across the edge of the grounds, and that over the lawn
//   byte 1  max(51 * dryness, 255 * how close the wall is)
// Each byte is exact where the other is busy, and never less, so min(byte1 / 51, (255 - byte0) / 76) is the
// dryness everywhere (mat-ground.js mtLot).
import { SURFACE } from './config.js';

const span = 128, margin = 20;
/** Metres over which the dryness runs from one yard to the next (the ground grid is 2 m). */
const LINE = 2;

/**
 * Dryness of a home's yard: 0 green, 0.5 mixed, 1 dry. In the June street photos over half
 * the yards are an even green, a third mixed and one in ten or so dry to tan. Stable per building; a home
 * without a survey id has the common green yard.
 */
export function yardDryness(b) {
  if (b?.id == null) return 0;
  let n = Math.imul(typeof b.id === 'number' ? b.id | 0 : [...String(b.id)].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0) | 0, 7), 0x5bd1e995);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  const roll = ((n ^ (n >>> 13)) >>> 0) / 4294967296;
  return roll < 0.55 ? 0 : roll < 0.91 ? 0.5 : 1;
}

const indexes = new WeakMap();
/**
 * What the lawn needs to know about the buildings near a point, from buckets built once per
 * building list: { at(x, z, out) } fills out with home (metres to the nearest home, at most
 * 20), wall (metres to the nearest wall of any building, at most 3) and dry (0..1, sliding
 * from one yard to the next across the property line).
 */
export function yardIndex(world) {
  const buildings = world.course.buildings ?? [];
  const known = indexes.get(buildings);
  if (known && known.count === buildings.length) return known;
  const cells = new Map();
  for (const b of buildings) {
    if (!b.poly || b.closed === false || b.kind === 'carport' || b.kind === 'pavilion') continue;
    const xs=b.poly.map(p=>p[0]),zs=b.poly.map(p=>p[1]);
    const home = b.kind==='house' || b.kind==='apartments';
    const pad = home ? margin : 3;
    const bounds=[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad];
    const edges=b.poly.map(([x,z],i)=>{
      const q=b.poly[(i+1)%b.poly.length],dx=q[0]-x,dz=q[1]-z;
      return { x,z,dx,dz,inv:1/Math.max(.0001,dx*dx+dz*dz) };
    });
    const item={edges,bounds,home,dry:home?yardDryness(b):0};
    for(let j=Math.floor(bounds[1]/span);j<=Math.floor(bounds[3]/span);j++)
      for(let i=Math.floor(bounds[0]/span);i<=Math.floor(bounds[2]/span);i++) {
        const key=i+j*1024;
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(item);
      }
  }
  const index = {
    count: buildings.length,
    at(x, z, out) {
      let wall=9,first=margin*margin,second=first,dry=0,other=0;
      const list=cells.get(Math.floor(x/span)+Math.floor(z/span)*1024);
      if (list) for (let n=0;n<list.length;n++) {
        const { bounds, edges, home } = list[n];
        if (x<bounds[0] || z<bounds[1] || x>bounds[2] || z>bounds[3]) continue;
        let near=Infinity;
        for (let k=0;k<edges.length;k++) {
          const e=edges[k],ax=x-e.x,az=z-e.z;
          const t=Math.max(0,Math.min(1,(ax*e.dx+az*e.dz)*e.inv));
          const d=(ax-t*e.dx)**2+(az-t*e.dz)**2;
          if (d<near) near=d;
        }
        if (near<wall) wall=near;
        if (!home) continue;
        if (near<first) { second=first; other=dry; first=near; dry=list[n].dry; }
        else if (near<second) { second=near; other=list[n].dry; }
      }
      out.home=Math.sqrt(first);
      out.wall=Math.sqrt(wall);
      // Halfway between two homes both yards count the same.
      const gap=Math.sqrt(second)-out.home;
      out.dry=second<margin*margin && dry!==other && gap<LINE ? dry+(other-dry)*.5*(1-gap/LINE) : dry;
      return out;
    },
  };
  indexes.set(buildings, index);
  return index;
}

export function neighborhoodGround(world, { roadUnderlay = false } = {}) {
  const index = yardIndex(world);
  const yard = { home: 0, wall: 0, dry: 0 };
  return (x,z,data,offset) => {
    index.at(x, z, yard);
    // The dryness goes under the drives and walks too, so it does not fade beside them.
    const dry = yard.home < margin ? yard.dry : 0;
    if (yard.home < margin) {
      const surface = world.surfaceAt(x, z);
      // The raster road can extend roughly half a cell beyond the raised
      // street mesh. Continue the yard beneath that mesh so interpolation
      // cannot leave an exposed band of satellite soil along its edge.
      // Paths, parking and the actual driving surface stay independent.
      if (surface === SURFACE.ROUGH || (roadUnderlay && surface === SURFACE.ROAD)) {
        const edge = Math.min(1, (margin - yard.home) / 8);
        data[offset] = Math.round((255 - 76 * dry) * edge);
      }
    }
    data[offset+1]=Math.round(Math.max(51 * dry, 255*(1-yard.wall/3)**1.6));
  };
}
