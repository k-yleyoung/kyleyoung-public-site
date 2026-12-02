import { layoutFor } from './interiors.js';

const HOMES = [
  ['ranch', 'Ranch'],
  ['bungalow', 'Bungalow'],
  ['split-level', 'Split-level'],
];

export function tourHomes(doors, office, world) {
  if (!office) return [];
  const eligible = doors.filter(
    (d) => d.allowed && d.b.kind === 'house' && !d.b.name && !world.safeZoneAt(d.x, d.z)
  );
  const distance = (d) => Math.hypot(d.x - office.x, d.z - office.z);
  eligible.sort((a, b) => distance(a) - distance(b) || a.b.id - b.b.id);
  return HOMES.flatMap(([form, name]) => {
    const door = eligible.find((d) => d.b.style?.form === form);
    return door ? [{ name, door, layout: layoutFor(door.b, door.b.id) }] : [];
  });
}

export function proofFor(run, homes) {
  if (!homes.length) return null;
  let hash = 0;
  for (const letter of run) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
  const index = hash % homes.length,
    layout = homes[index].layout;
  const options = [
    ['bedrooms', layout.rooms.filter((r) => r.name === 'bedroom').length],
    ['interior doorways', layout.doors.filter((d) => !d.exit).length],
    ['rooms including the hall', layout.rooms.length],
  ];
  const [label, answer] = options[Math.floor(hash / homes.length) % options.length];
  return { index, label, answer };
}
