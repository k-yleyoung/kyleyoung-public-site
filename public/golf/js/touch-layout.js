// Where the on-screen controls go, and which of them matter now. Pure numbers in CSS pixels, no DOM:
// touch.js applies them, tests/golf/touch-layout.test.mjs checks every size. The movement stick sits under one
// thumb and the buttons under the other; the bottom row is the easiest reach, so what is used most is lowest.

/** Smallest side of anything a finger has to hit. */
export const MIN_TOUCH = 44;
const GAP = 8;
const SMALL_GAP = 6;
const DASH = 3 * MIN_TOUCH + 5; // the narrowest dash: three signal switches and its border

export const TOUCH_BUTTONS = Object.freeze(['interact', 'jump', 'run', 'crouch', 'gas', 'brake', 'handbrake', 'horn', 'camera',
  'beams', 'fire', 'aim', 'reload', 'weapon', 'emote']);

/** What the player is doing, as far as the thumbs are concerned. */
export function touchScheme(mode, vehicleKind = null) {
  if (mode === 'vehicle') return vehicleKind === 'heli' || vehicleKind === 'plane' || vehicleKind === 'boat' ? vehicleKind : 'drive';
  if (mode === 'foot' || mode === 'interior' || mode === 'swim' || mode === 'chute' || mode === 'rider') return mode;
  return 'none';
}

const flies = (scheme) => scheme === 'heli' || scheme === 'plane';
const drives = (scheme) => scheme === 'drive' || scheme === 'boat' || flies(scheme);
/** The stick only steers (left and right) in these. */
export const steersOnly = (scheme) => scheme === 'drive' || scheme === 'boat' || scheme === 'plane';

/**
 * Is this button useful now?
 * @param {string} name one of TOUCH_BUTTONS
 * @param {{scheme: string, prompt?: string|null, beams?: boolean, turbo?: boolean, fire?: boolean, guns?: boolean,
 *   drawn?: boolean, canReload?: boolean, seatGun?: boolean, aiming?: boolean, emotes?: boolean, block?: boolean}} s
 */
export function buttonShown(name, s) {
  const walk = s.scheme === 'foot' || s.scheme === 'interior';
  switch (name) {
    case 'interact': return !!s.prompt && s.scheme !== 'none';
    case 'jump': return walk;
    case 'crouch': return s.scheme === 'foot';
    case 'run': return walk || s.scheme === 'plane' || (s.scheme === 'drive' && !!s.turbo);
    case 'gas': case 'brake': return drives(s.scheme);
    case 'handbrake': return s.scheme === 'drive' || s.scheme === 'plane';
    case 'horn': return s.scheme === 'drive';
    case 'camera': return s.scheme === 'interior' || s.scheme === 'rider' || steersOnly(s.scheme);
    case 'beams': return s.scheme === 'drive' && !!s.beams;
    case 'fire': return walk ? !!s.fire : s.scheme === 'drive' && !!s.seatGun && !!s.aiming;
    case 'aim': return walk ? !!s.fire && (!!s.block || (!!s.guns && !!s.drawn)) : s.scheme === 'drive' && !!s.seatGun; // the block, with fists or a melee weapon
    case 'reload': return walk && !!s.fire && !!s.guns && !!s.drawn && !!s.canReload;
    case 'weapon': return walk && !!s.guns;
    case 'emote': return s.scheme === 'foot' && !!s.emotes && !s.drawn && !s.block; // in the place of Aim and Reload
    default: return false;
  }
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Rectangles for the stick, every button of the scheme and the parts of the HUD that share the thumbs' space.
 * Buttons keep their place whether or not their neighbours are showing, so a thumb learns where they are.
 * @param {{width: number, height: number, safe?: {t: number, r: number, b: number, l: number}, scheme: string, lefty?: boolean, round?: boolean}} o
 *   the window, its notch and home-bar insets, touchScheme(), true to swap the two sides, and true
 *   for a steering stick that goes up and down as far as sideways
 * @returns {{stick: object|null, buttons: Record<string, {x,y,w,h}>, dash: object, greet: object, reply: object, unit: number}}
 */
export function touchLayout({ width: W, height: H, safe = {}, scheme, lefty = false, round = false }) {
  const { t = 0, r = 0, b = 0, l = 0 } = safe;
  const wide = W > H;
  const tablet = Math.min(W, H) >= 700;
  const roomX = W - l - r;
  const roomY = H - t - b;
  // Seen from the thumb's own corner: `side` px in from the edge of the screen, `up` px above the bottom.
  const edge = tablet ? 24 : roomX < 380 ? 10 : 14;
  const floor = b + (tablet ? 44 : wide ? 12 : 22);
  const size = tablet ? 140 : wide ? clamp(Math.round(roomY * 0.36), 112, 128) : clamp(Math.round(roomX * 0.33), 108, 128);
  const unit = tablet ? 68 : wide ? clamp(Math.round(roomY * 0.165), 46, 60)
    : clamp(Math.floor((roomX - 2 * edge - size - 2 * GAP - 10) / 3), 46, 64);
  const buttons = {};
  // The button side is the right edge, or the left one for a left-handed layout; its inset follows.
  const buttonInset = lefty ? l : r;
  const stickInset = lefty ? r : l;
  const onButtons = (side, up, w, h) => ({ x: lefty ? buttonInset + edge + side : W - buttonInset - edge - side - w, y: H - floor - up - h, w, h });
  const onStick = (side, up, w, h) => ({ x: lefty ? W - stickInset - edge - side - w : stickInset + edge + side, y: H - floor - up - h, w, h });

  const col = (n, w = unit) => n * (w + GAP);
  const steer = steersOnly(scheme);
  const stick = scheme === 'none' || scheme === 'rider' ? null : steer && !round ? onStick(0, 0, size, Math.round(size * 0.6)) : onStick(0, 0, size, size);
  const across = 3 * unit + 2 * GAP; // the three columns of the walking buttons
  let top = 0; // height of the button block
  let beside = 0; // its width where the dash sits next to it

  if (scheme === 'foot' || scheme === 'interior' || scheme === 'swim') {
    buttons.jump = onButtons(col(0), 0, unit, unit);
    buttons.run = onButtons(col(1), 0, unit, unit);
    buttons.weapon = onButtons(col(2), 0, unit, unit);
    const up = unit + GAP;
    const reload = Math.max(MIN_TOUCH, unit - 14), aim = Math.max(MIN_TOUCH, unit - 6), fire = 3 * unit - reload - aim;
    buttons.fire = onButtons(0, up, fire, unit);
    buttons.aim = onButtons(fire + GAP, up, aim, unit);
    buttons.reload = onButtons(fire + aim + 2 * GAP, up, reload, unit);
    if (scheme === 'foot') buttons.emote = onButtons(fire + GAP, up, aim + GAP + reload, unit); // up while no weapon is
    const row = up + unit + GAP;
    const swims = scheme === 'swim';
    buttons.interact = onButtons(0, swims ? 0 : row, swims ? across : 2 * unit + GAP, 50);
    if (!swims) buttons[scheme === 'interior' ? 'camera' : 'crouch'] = onButtons(col(2), row, unit, 50);
    top = row + 50;
  } else if (scheme === 'chute') {
    buttons.interact = onButtons(0, 0, across, 66);
    top = 66;
  } else if (scheme === 'rider') { // somebody else drives: look around, change the view, get out
    buttons.interact = onButtons(0, 0, 2 * unit + GAP, 50);
    buttons.camera = onButtons(col(2), 0, unit, 50);
    top = 50;
    beside = across;
  } else if (drives(scheme)) {
    const slim = Math.max(MIN_TOUCH, unit - 14), tall = unit + 6, mid = 48;
    // On a narrow phone the pedals give way so the dash's three signal switches still fit a finger each.
    const pedal = wide ? unit + 4 : Math.min(unit + 4, Math.floor((roomX - 2 * edge - DASH - slim - GAP) / 2) - GAP);
    buttons.gas = onButtons(col(0, pedal), 0, pedal, tall);
    buttons.brake = onButtons(col(1, pedal), 0, pedal, tall);
    const up = tall + GAP;
    if (scheme === 'heli') {
      buttons.interact = onButtons(0, up, 2 * pedal + GAP, mid);
      top = up + mid;
    } else if (scheme === 'boat') {
      buttons.interact = onButtons(col(0, pedal), up, pedal, mid);
      buttons.camera = onButtons(col(1, pedal), up, pedal, mid);
      top = up + mid;
    } else if (scheme === 'plane') {
      buttons.run = onButtons(col(0, pedal), up, pedal, mid);
      buttons.handbrake = onButtons(col(1, pedal), up, pedal, mid);
      const row = up + mid + GAP;
      buttons.camera = onButtons(col(1, pedal), row, pedal, mid);
      buttons.interact = onButtons(col(0, pedal), row, pedal, mid);
      top = row + mid;
    } else {
      buttons.interact = onButtons(col(0, pedal), up, pedal, mid);
      buttons.handbrake = onButtons(col(1, pedal), up, pedal, mid);
      // Switches used now and then, in a slim row above.
      const row = up + mid + GAP;
      for (const [n, name] of ['horn', 'beams', 'camera'].entries()) buttons[name] = onButtons(n * (MIN_TOUCH + SMALL_GAP), row, MIN_TOUCH, MIN_TOUCH);
      // A third column: turbo beside the brake, and a handgun from the window. Fire is up only while aiming:
      // above everything on an upright phone, in the third column where a sideways one is short.
      const far = col(2, pedal);
      buttons.run = onButtons(far, 0, slim, tall);
      buttons.aim = onButtons(far, up, slim, mid);
      buttons.fire = wide ? onButtons(Math.max(far, 3 * (MIN_TOUCH + SMALL_GAP) + 2), row, slim, MIN_TOUCH)
        : onButtons(0, row + MIN_TOUCH + GAP, 3 * MIN_TOUCH + 2 * SMALL_GAP, mid);
      beside = far + slim;
      top = row + MIN_TOUCH;
    }
  }

  const stickTop = stick ? H - stick.y - floor : 0;
  const centre = (w, up) => {
    // Between the stick and the buttons, where a sideways phone has room.
    const from = stick ? (lefty ? W - stick.x : stick.x + stick.w) : l + edge;
    const taken = drives(scheme) ? 3 * MIN_TOUCH + 2 * SMALL_GAP + 60 : across;
    const to = edge + buttonInset + taken;
    const space = W - from - to - 2 * GAP;
    const fit = Math.min(w, space);
    const x = from + GAP + (space - fit) / 2;
    return { x: lefty ? W - x - fit : x, y: 0, w: fit, h: 0, up: b + up };
  };
  const block = floor + top + GAP;
  return {
    stick, buttons, unit,
    // Boxes that grow upward from `up` px above the bottom of the screen; y and h are not fixed.
    dash: wide ? centre(168, 9) : { ...onStick(0, 0, Math.min(150, roomX - 2 * edge - beside - GAP), 0), up: floor + stickTop + GAP },
    greet: { ...onButtons(0, 0, across, 0), up: block },
    reply: wide ? centre(372, 12) : { x: l + 12, w: roomX - 24, up: block },
    top: block,
  };
}
