// The same four palette indices are used for the studio, play and guest events.
const KEY = 'cta.appearance.v1';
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

export function savedLook() {
  try {
    const look = JSON.parse(localStorage.getItem(KEY));
    if (validLook(look)) return look;
  } catch { /* Storage can be blocked. */ }
  return null;
}

export function saveLook(look) {
  if (!validLook(look)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(look));
    return true;
  } catch { return false; }
}
