export const SERVICE_COUNTER = 'service counter';

/** A public aisle runs from the entry to the counter. Prep fixtures sit behind it. */
export function serviceFurniture(venue, room, exitX) {
  const { w, d } = room;
  const props = [];
  function place(kind, x, z, width, depth, height, rot = 0) {
    const sideways = Math.abs(Math.sin(rot)) > 0.5;
    const [a, b] = sideways ? [depth, width] : [width, depth];
    if (Math.abs(x) + a / 2 > w / 2 - 0.12 || Math.abs(z) + b / 2 > d / 2 - 0.12) return;
    if (z - b / 2 < -d / 2 + 1.6 && Math.abs(x - exitX) < a / 2 + 1.05) return;
    const px = room.x + x, pz = room.z + z;
    if (props.some(p => Math.abs(p.x - px) < (p.w + a) / 2 + 0.08
      && Math.abs(p.z - pz) < (p.d + b) / 2 + 0.08)) return;
    props.push({ kind, x: px, z: pz, w: a, d: b, h: height, rot });
  }
  const display = venue.service === 'display';
  const counter = Math.min(w - 2.7, display ? 3.7 : venue.service === 'carhop' ? 4.1 : 5.0);
  const serviceZ = d / 2 - 2.7;
  place(SERVICE_COUNTER, 0, serviceZ, counter, 0.86, 1.22);
  place(display ? 'display millwork' : 'kitchen line', 0, d / 2 - 0.64, counter * 1.09, 0.93, 2.2);
  if (display) {
    for (const side of [-1, 1]) {
      place('display island', side * Math.min(3.17, w * 0.34), serviceZ - 2.2, 1.8, 0.72, 1.16);
      place('service bench', side * (w / 2 - 0.52), -d * 0.26, 1.85, 0.76, 0.85, -side * Math.PI / 2);
    }
    return props;
  }

  const boothCount = venue.service === 'carhop' ? 0 : Math.min(3, Math.floor((d - 2.9) / 2.6));
  for (const side of [-1, 1]) {
    for (let i = 0; i < boothCount; i++) {
      const x = side * (w / 2 - 1.24);
      const z = -d / 2 + 2 + 2.37 * i;
      place('service booth', x, z, 1.92, 1.72, 1.03, side === 1 ? Math.PI : 0);
    }
  }
  const selfOrder = ['burger', 'taco'].includes(venue.service);
  const side = exitX < 0 ? 1 : -1;
  const stationX = side * Math.min(1.8, w * 0.2);
  if (selfOrder) place('order screen', stationX, -d / 2 + 1.35, 0.64, 0.56, 1.69);
  const pickUpSide = selfOrder ? side : 1;
  place('pickup shelf', pickUpSide * (w / 2 - 0.5), serviceZ + 0.02, 1.36, 0.61, 1.54, -pickUpSide * Math.PI / 2);
  place('tray return', -pickUpSide * (w / 2 - 0.51), -d / 2 + 0.62, 0.62, 0.62, 1.08, Math.PI);
  if (venue.service === 'carhop') {
    for (const s of [-1, 1]) place('service bench', s * Math.min(3.5, w * 0.26), -d * 0.2, 2.1, 0.76, 0.85, Math.PI);
  }
  return props;
}
