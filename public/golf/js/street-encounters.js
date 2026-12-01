// Street encounters use the same local positions, outdoor protections and wallet in solo and shared play.
export const PED_REACH = 2;
export const PUNCH_SECONDS = 0.30;

export function canRobPedestrian(player, ped, world) {
  if (player?.mode !== 'foot' || player.protected || !(player.health > 0) || !ped || ped.robbed
      || !['walk', 'stand', 'flee'].includes(ped.state)) return false;
  const dx = ped.x - player.x;
  const dz = ped.z - player.z;
  if (!(Math.hypot(dx, dz) <= PED_REACH) || !(Math.abs(player.y - ped.y) < 1.5)) return false;
  // An encounter cannot cross a wall or the boundary of a protected area.
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const x = player.x + t * dx;
    const z = player.z + t * dz;
    if (world.safeZoneAt(x, z) || world.buildingAt(x, z)) return false;
  }
  return true;
}

export function pocketCash(id) {
  return 12 + (Math.imul(id, 2654435761) >>> 0) % 25;
}
