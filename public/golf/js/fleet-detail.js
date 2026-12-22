// Colours and options shared by the car bodies (car-body.js), their parts and the views that draw them.
/** Glass in a roof: a sunroof, or painted over on cars without the option. */
export const ROOF_PANE = [0.025, 0.036, 0.056];
/** Door-mirror glass: reflects rather than showing the cabin. */
export const MIRROR_GLASS = [0.036, 0.046, 0.061];
/** Fixed white livery panels (police doors and roof, contrast roofs) keep a clearcoat finish. */
export const LIVERY_WHITE = [0.861, 0.884, 0.891];

// Keep the factory roof option with the same car in traffic and in the garage.
export function hasSunroof(kind, id) {
  if (kind !== 'car' && kind !== 'suv') return false;
  if (typeof id !== 'string' || !(id.startsWith('park:') || id.startsWith('traffic:'))) return false;
  return Number(id.slice(id.indexOf(':') + 1)) % 2 === 1;
}
