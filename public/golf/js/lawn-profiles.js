// A pair of bytes per streamed terrain vertex. Fade maintained grass into
// rough at the property edge, and darken the soil right against the foundation.
// Unlike a union of axis-aligned rectangles, follow the building's real ring.
import { SURFACE } from './config.js';

const span = 128, margin = 20;
export function neighborhoodGround(world, { roadUnderlay = false } = {}) {
  const cells = new Map();
  for (const b of world.course.buildings ?? []) {
    if (!b.poly || b.closed === false || b.kind === 'carport' || b.kind === 'pavilion') continue;
    const xs=b.poly.map(p=>p[0]),zs=b.poly.map(p=>p[1]);
    const home = b.kind==='house' || b.kind==='apartments';
    const pad = home ? margin : 3;
    const bounds=[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad];
    const edges=b.poly.map(([x,z],i)=>{
      const q=b.poly[(i+1)%b.poly.length],dx=q[0]-x,dz=q[1]-z;
      return { x,z,dx,dz,inv:1/Math.max(.0001,dx*dx+dz*dz) };
    });
    const item={edges,bounds,home};
    for(let j=Math.floor(bounds[1]/span);j<=Math.floor(bounds[3]/span);j++)
      for(let i=Math.floor(bounds[0]/span);i<=Math.floor(bounds[2]/span);i++) {
        const key=i+j*1024;
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(item);
      }
  }
  return (x,z,data,offset) => {
    const list=cells.get(Math.floor(x/span)+Math.floor(z/span)*1024);
    if (!list) return;
    let wall=9,lawn=margin*margin;
    for (const b of list) {
      const [x0,z0,x1,z1]=b.bounds;
      if (x<x0 || z<z0 || x>x1 || z>z1) continue;
      for (const e of b.edges) {
        const ax=x-e.x,az=z-e.z;
        const t=Math.max(0,Math.min(1,(ax*e.dx+az*e.dz)*e.inv));
        const d=(ax-t*e.dx)**2+(az-t*e.dz)**2;
        if (d<wall) wall=d;
        if (b.home && d<lawn) lawn=d;
      }
    }
    if (lawn < margin * margin) {
      const surface = world.surfaceAt(x, z);
      // The raster road can extend roughly half a cell beyond the raised
      // street mesh. Continue the yard beneath that mesh so interpolation
      // cannot leave an exposed band of satellite soil along its edge.
      // Paths, parking and the actual driving surface stay independent.
      if (surface === SURFACE.ROUGH || (roadUnderlay && surface === SURFACE.ROAD))
        data[offset] = Math.round(255 * Math.min(1, (margin - Math.sqrt(lawn)) / 8));
    }
    data[offset+1]=Math.round(255*(1-Math.sqrt(wall)/3)**1.6);
  };
}
