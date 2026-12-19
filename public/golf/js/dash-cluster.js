import * as THREE from 'three';
import { SIGNAL_LEFT, SIGNAL_RIGHT, SIGNAL_HAZARD, signalLit } from './car-signals.js';

// Both analog dials, the LCD and six telltales share one 1024 × 512 canvas.
// The strip below the face holds fourteen 48px glyphs and two rows of four
// 88 × 64 lamps. UV changes suffice for every update, including blinking.
export const ATLAS_W = 1024, ATLAS_H = 512, FACE_H = 384;
export const GEARS = '0123456789DRN';
const DIGITS = ' ' + GEARS;
const CELL = 48, ICON_X = CELL * DIGITS.length, ICON_W = 88, ICON_H = 64;
const LEFT = 1, RIGHT = 2, PARK = 3, TYRE = 4, ENGINE = 5, LOW = 6, HIGH = 7;
const LAMPS = [
  [LEFT, 78, 72], [RIGHT, 946, 72], [PARK, 946, 159],
  [TYRE, 946, 246], [ENGINE, 78, 246], [HIGH, 78, 159],
];
const GEAR_X = 557, GEAR_Y = 52;
const lightX = i => ICON_X + (i % 4 + .5) * ICON_W;
const lightY = i => FACE_H + ((i >> 2) + .5) * ICON_H;

function paintLamp(ctx, lamp, unlit = false) {
  const green = '#72ffac', amber = '#ffc04e';
  const ink = lamp === PARK ? '#ff7064' : lamp === TYRE || lamp === ENGINE ? amber :
    lamp === HIGH ? '#6cbfff' : green;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.fillStyle = ctx.strokeStyle = unlit ? '#222d32' : ink;
  if (!unlit) {
    ctx.shadowColor = ink;
    ctx.shadowBlur = 4;
  }
  ctx.beginPath();
  if (lamp === LEFT || lamp === RIGHT) {
    if (lamp === RIGHT) ctx.scale(-1, 1);
    ctx.moveTo(-32, 0);
    ctx.lineTo(-5, -22);
    ctx.lineTo(-5, -10);
    ctx.lineTo(30, -10);
    ctx.lineTo(30, 10);
    ctx.lineTo(-5, 10);
    ctx.lineTo(-5, 22);
    ctx.fill();
    return;
  }
  if (lamp === HIGH || lamp === LOW) {
    ctx.moveTo(3, -19);
    ctx.bezierCurveTo(40, -19, 40, 19, 3, 19);
    ctx.closePath();
    for (const offset of [-14, 0, 14]) {
      ctx.moveTo(-29, offset + (lamp === LOW ? 6 : 0));
      ctx.lineTo(-7, offset - (lamp === LOW ? 6 : 0));
    }
  } else if (lamp === PARK) {
    ctx.arc(0, 0, 20, 0, 2 * Math.PI);
    for (const a of [0, Math.PI]) {
      ctx.moveTo(29 * Math.cos(a - .71), 29 * Math.sin(a - .71));
      ctx.arc(0, 0, 29, a - .71, a + .71);
    }
    ctx.moveTo(-5, 10);
    ctx.lineTo(-5, -10);
    ctx.lineTo(1, -10);
    ctx.arc(1, -4, 6, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-5, 2);
  } else if (lamp === TYRE) {
    ctx.moveTo(-19, -19);
    ctx.bezierCurveTo(-27, -8, -30, 7, -21, 17);
    ctx.lineTo(21, 17);
    ctx.bezierCurveTo(30, 7, 27, -8, 19, -19);
    for (let x = -18; x <= 18; x += 9) {
      ctx.moveTo(x, 17);
      ctx.lineTo(x, 21);
    }
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -2);
    ctx.moveTo(0, 7);
    ctx.lineTo(0, 8);
  } else {
    ctx.moveTo(-20, -8);
    for (const [x, y] of [[-12,-8],[-8,-13],[14,-13],[14,-5],[20,-5],[25,-11],[30,-11],
      [30,15],[25,15],[20,9],[14,9],[14,18],[-8,18],[-14,11],[-20,11]]) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.moveTo(-29, -8); ctx.lineTo(-29, 11);
    ctx.moveTo(-29, 1); ctx.lineTo(-20, 1);
    ctx.moveTo(-6, -21); ctx.lineTo(8, -21);
    ctx.moveTo(1, -21); ctx.lineTo(1, -13);
  }
  ctx.stroke();
}

export function paintReadouts(ctx, ink) {
  ctx.save();
  ctx.fillStyle = '#060d11';
  ctx.fillRect(407, 22, 210, 196);
  ctx.strokeStyle = '#4c5e64';
  ctx.lineWidth = 3;
  ctx.strokeRect(407, 22, 210, 196);
  ctx.fillStyle = '#2b393f';
  ctx.fillRect(421, 81, 182, 3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b8c9cc';
  ctx.font = '650 24px system-ui, sans-serif';
  ctx.fillText('MPH', 512, 196);
  ctx.fillText('GEAR', 483, GEAR_Y);
  ctx.font = '700 64px ui-monospace, monospace';
  ctx.fillStyle = ink;
  for (let i = 1; i < DIGITS.length; i++) {
    ctx.fillText(DIGITS[i], (i + .5) * CELL, FACE_H + 66, CELL - 8);
  }
  // Both the space and tile zero are transparent so switched-off lamps
  // reveal the dark recessed sockets painted into the dashboard face.
  for (const [lamp, x, y] of LAMPS) {
    ctx.save();
    ctx.translate(x,y);
    const lens = ctx.createLinearGradient(0, -32, 0, 32);
    lens.addColorStop(0, '#182328');
    lens.addColorStop(.45, '#0d161b');
    lens.addColorStop(1, '#080f13');
    ctx.fillStyle = lens;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#344148';
    ctx.beginPath();
    ctx.moveTo(-34, -31);
    ctx.lineTo(34,-31); ctx.lineTo(45,-20); ctx.lineTo(45,20); ctx.lineTo(34,31);
    ctx.lineTo(-34,31); ctx.lineTo(-45,20); ctx.lineTo(-45,-20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (lamp !== HIGH) paintLamp(ctx, lamp, true);
    ctx.restore();
  }
  for (let lamp = LEFT; lamp <= HIGH; lamp++) {
    ctx.save();
    ctx.translate(lightX(lamp), lightY(lamp));
    paintLamp(ctx, lamp);
    ctx.restore();
  }
  ctx.restore();
}

function setTile(uv, cell, x, y, width, height) {
  const l = (x - width / 2) / ATLAS_W, r = (x + width / 2) / ATLAS_W;
  const b = 1 - (y + height / 2) / ATLAS_H, t = 1 - (y - height / 2) / ATLAS_H;
  const start = cell * 4;
  uv.setXY(start, l, b);
  uv.setXY(start + 1, r, b);
  uv.setXY(start + 2, r, t);
  uv.setXY(start + 3, l, t);
}

function setDigit(uv, cell, letter) {
  const index = Math.max(0, DIGITS.indexOf(letter));
  setTile(uv, cell, (index + .5) * CELL, FACE_H + 64, CELL - 4, 68);
}

function lowPressure(amount) { return amount >= .25; }

function telltales(v, telemetry, maxHealth) {
  // Match the exterior flash clock, including the automatic hazards on wrecks.
  const dir = v?.wrecked ? SIGNAL_HAZARD : telemetry.signal;
  let bits = 0;
  if (dir && signalLit(telemetry.time)) {
    if (dir === SIGNAL_LEFT || dir === SIGNAL_HAZARD) bits |= 1 << LEFT;
    if (dir === SIGNAL_RIGHT || dir === SIGNAL_HAZARD) bits |= 1 << RIGHT;
  }
  if (telemetry.handbrake) bits |= 1 << PARK;
  if (v?.onRim || v?.deflation?.some(lowPressure)) bits |= 1 << TYRE;
  if (v?.wrecked || v?.health < maxHealth * .25) bits |= 1 << ENGINE;
  if (!v?.wrecked) {
    if (telemetry.highBeams) bits |= 1 << HIGH;
    else if (telemetry.headlights) bits |= 1 << LOW;
  }
  return bits;
}

export function buildReadouts(w, h, maxHealth) {
  const positions = [], indices = [];
  function quad(x, y, width, height, depth = .002) {
    const n = positions.length / 3;
    const left = (x - width / 2 - ATLAS_W / 2) * w / ATLAS_W, right = left + width * w / ATLAS_W;
    const top = (FACE_H / 2 - y + height / 2) * h / FACE_H, bottom = top - height * h / FACE_H;
    positions.push(left, bottom, depth, right, bottom, depth, right, top, depth, left, top, depth);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  quad(ATLAS_W / 2, FACE_H / 2, ATLAS_W, FACE_H, 0);
  // Keep digits and all symbols above the truck wheel. The steering rim
  // starts to occlude the lower centre of the face at about y = 230.
  for (let i = -1; i <= 1; i++) quad(512 + i * 57, 132, 56, 86);
  for (const [, x, y] of LAMPS) quad(x, y, 82, 58);
  quad(GEAR_X, GEAR_Y, 36, 54);
  const geometry = new THREE.BufferGeometry();
  const uv = new THREE.BufferAttribute(new Float32Array(positions.length / 3 * 2), 2);
  setTile(uv, 0, ATLAS_W / 2, FACE_H / 2, ATLAS_W, FACE_H);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', uv.setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  let lastMph = -1, lastGear, lastBits = -1;
  return { geometry, update(v, telemetry, mph, gear) {
    const bits = telltales(v, telemetry, maxHealth);
    if (lastMph === mph && lastGear === gear && lastBits === bits) return;
    if (lastMph !== mph) {
      const digits = String(mph).padStart(3, ' ');
      for (let i = 0; i < 3; i++) setDigit(uv, 1 + i, digits[i]);
      lastMph = mph;
    }
    if (lastGear !== gear) {
      setDigit(uv, 4 + LAMPS.length, gear);
      lastGear = gear;
    }
    if (lastBits !== bits) {
      for (let i = 0; i < LAMPS.length; i++) {
        const lamp = LAMPS[i][0];
        const tile = bits & (1 << lamp) ? lamp : (lamp === HIGH && bits & (1 << LOW)) ? LOW : 0;
        setTile(uv, 4 + i, lightX(tile), lightY(tile), ICON_W - 6, ICON_H - 6);
      }
      lastBits = bits;
    }
    uv.needsUpdate = true;
  } };
}
