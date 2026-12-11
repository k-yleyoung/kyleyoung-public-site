import { CLUBS } from './clubs.js';
import { ANIMS, MODES, VEHICLE_KINDS } from './roam-sync.js';

export const GOLF_MODE = MODES.indexOf('golf');
export const GOLF_SWING = ANIMS.indexOf('swing');
export const GOLF_STAGE = Object.freeze({ cart: 0, address: 1, flight: 2 });

export function golfStage(mode) {
  return mode === 'done' ? GOLF_STAGE.cart : GOLF_STAGE[mode] ?? GOLF_STAGE.cart;
}

/** Golf uses the otherwise empty seat field for its phase. Older clients identify address by animation. */
export function worldGolfStage(player) {
  if (player[4] !== GOLF_MODE) return null;
  const stage = player[7];
  if (stage === GOLF_STAGE.address || stage === GOLF_STAGE.flight) return stage;
  return player[5] === GOLF_SWING ? GOLF_STAGE.address : GOLF_STAGE.cart;
}

/** Translate the shared-world position to the cart and stance coordinates used by a round. */
export function matchGolfPosition(player, from) {
  if (!Array.isArray(player)) return null;
  if (player.length < 10) return player;
  const stage = worldGolfStage(player);
  if (stage === null) return null;
  const cart = player[10];
  if (!Array.isArray(cart) || (cart.length !== 11 && cart.length !== 12)
    || cart[0] !== `golf:${from}` || cart[1] !== VEHICLE_KINDS.indexOf('cart')) {
    return stage === GOLF_STAGE.cart ? [player[0], player[2], player[3], 0, stage, player[3], 0] : null;
  }
  return [cart[2], cart[4], cart[5], cart[8], stage, player[3], cart[9], player[0], player[2]];
}

/** The animation travels infrequently on the existing live-event channel. */
export function cleanGolfPose(club, pose) {
  if (!Number.isInteger(club) || club < 0 || club >= CLUBS.length
    || !Number.isInteger(pose) || Math.abs(pose) > 100) return null;
  return { club, swing: pose / 100 };
}
