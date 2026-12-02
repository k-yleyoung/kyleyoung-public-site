// Test helpers for combat, police and interiors: small worlds and a stand-in vehicle API.
import { makeWorld } from './helpers.mjs';

export { seeded } from './drive-helpers.mjs';

/** Axis-aligned rectangle polygon. */
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** A safe zone (school) covering x 60..100, z -20..20. */
export const ZONE = { kind: 'school', name: 'Test School', poly: rect(60, -20, 100, 20) };

/**
 * Flat world at height 10 with one building (x 20..30, z 10..20, 6 m tall), one tree at (0, 30)
 * 12 m tall, and the school zone above.
 */
export function combatWorld(extra = {}) {
  return makeWorld({
    buildings: [{ id: 1, poly: rect(20, 10, 30, 20), height: 6, ridge: 6, roof: 'flat', kind: 'house' }],
    trees: new Float32Array([0, 30, 12, 3, 0]),
    zones: [ZONE],
    ...extra,
  });
}

/**
 * Stand-in for vehicle.js (Task 3): a kinematic bicycle model. steer +1 turns right
 * (heading increases); throttle and brake are 0..1.
 */
export const fakeVehicles = {
  newVehicle(kind, [x, z], heading, { id, colour } = {}) {
    return { id, kind, x, y: 0, z, heading, speed: 0, slip: 0, steer: 0, pitch: 0, roll: 0, health: 100, colour, driver: null, wrecked: false };
  },
  vehicleStep(v, input, world, dt) {
    const top = 30;
    const throttle = Math.max(0, Math.min(1, input.throttle ?? 0));
    const brake = Math.max(0, Math.min(1, input.brake ?? 0));
    v.steer = Math.max(-1, Math.min(1, input.steer ?? 0));
    v.speed += throttle * 6 * dt;
    v.speed = Math.max(0, v.speed - brake * 9 * dt - 0.02 * v.speed * dt);
    v.speed = Math.min(v.speed, top);
    v.heading += (v.speed / 2.7) * Math.tan(v.steer * 0.55) * dt;
    v.x += Math.sin(v.heading) * v.speed * dt;
    v.z -= Math.cos(v.heading) * v.speed * dt;
    return { hits: [] };
  },
};
