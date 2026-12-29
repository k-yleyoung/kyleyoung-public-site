// The same four palette indices are used for the studio, play and guest events.
import { readProgress, writeProgress } from './progress-session.js';

const KEY = 'cta.appearance.v1', START_KEY = 'cta.starter-look.v1';
export const DEFAULT_LOOK = [2, 5, 1, 3];
export const VOLUNTEER_LOOK = [2, 8, 0, 3];
// Preserve the original five hair indices. Each following block of five
// selects another silhouette without adding a field to saves or guest events.
export const HAIR_COLOURS = ['Black', 'Chestnut', 'Brown', 'Blond', 'Silver'];
export const HAIRCUTS = ['Swept', 'Crop', 'Curls', 'Bob'];
export const hairIndex = (cut, colour) => cut * HAIR_COLOURS.length + colour;
export const hairColour = index => index % HAIR_COLOURS.length;
export const haircut = index => Math.floor(index / HAIR_COLOURS.length);
export const CHOICES = [
  ['Skin tone', 'skin', ['Porcelain', 'Sand', 'Honey', 'Caramel', 'Umber', 'Espresso']],
  ['Shirt', 'top', ['Blue', 'Red', 'Ivory', 'Forest', 'Charcoal', 'Gold', 'Plum', 'Slate', 'Teal', 'Rose']],
  ['Pants', 'bottom', ['Denim', 'Black', 'Brown', 'Khaki', 'Navy', 'Olive']],
  ['Hair', 'hair', HAIRCUTS.flatMap((cut, i) => HAIR_COLOURS.map(name => i ? name + ' · ' + cut : name))],
];

export function validLook(look) {
  return Array.isArray(look) && look.length === CHOICES.length &&
    CHOICES.every(([, , names], i) => Number.isInteger(look[i]) && look[i] >= 0 && look[i] < names.length);
}

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function savedLook(storage = browserStorage()) {
  try {
    const look = JSON.parse(readProgress(storage, KEY));
    if (validLook(look)) return look;
  } catch { /* Storage can be blocked. */ }
  return null;
}

/**
 * The look somebody starts with before they choose one: picked once and kept on this device, so new players in the
 * shared city can be told apart. Without storage it is the plain default.
 */
export function starterLook(random = Math.random) {
  try {
    const kept = JSON.parse(localStorage.getItem(START_KEY));
    if (validLook(kept)) return kept;
    const look = CHOICES.map(([, , names]) => Math.min(names.length - 1, Math.floor(random() * names.length)));
    localStorage.setItem(START_KEY, JSON.stringify(look));
    return look;
  } catch { return DEFAULT_LOOK; }
}

export function saveLook(look, storage = browserStorage()) {
  if (!storage || !validLook(look)) return false;
  try {
    return writeProgress(storage, KEY, JSON.stringify(look));
  } catch { return false; }
}

// Accessories travel alongside the four legacy palette indices. Dropping this
// optional field still produces a complete look on an older game client.
const STYLE_KEY = 'cta.wardrobe.v1';
export const CLASSIC = Object.freeze({ face: 0, outfit: -1, pack: false });
export function validStyle(style) {
  return Number.isInteger(style?.face) && style.face >= 0 && style.face <= 15 &&
    Number.isInteger(style.outfit) && style.outfit >= -1 && style.outfit <= 2 &&
    typeof style.pack === 'boolean';
}
export function cleanStyle(style) {
  return validStyle(style) ? { face: style.face, outfit: style.outfit, pack: style.pack } : CLASSIC;
}
export function savedStyle(storage = browserStorage()) {
  try { return cleanStyle(JSON.parse(readProgress(storage, STYLE_KEY))); }
  catch { return CLASSIC; }
}
export function saveStyle(style, storage = browserStorage()) {
  if (!storage || !validStyle(style)) return false;
  try { return writeProgress(storage, STYLE_KEY, JSON.stringify(cleanStyle(style))); }
  catch { return false; }
}
