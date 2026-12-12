// The same four palette indices are used for the studio, play and guest events.
const KEY = 'cta.appearance.v1';
export const DEFAULT_LOOK = [2, 5, 1, 3];
export const VOLUNTEER_LOOK = [2, 8, 0, 3];
export const CHOICES = [
  ['Skin tone', 'skin', ['Porcelain', 'Sand', 'Honey', 'Caramel', 'Umber', 'Espresso']],
  ['Shirt', 'top', ['Blue', 'Red', 'Ivory', 'Forest', 'Charcoal', 'Gold', 'Plum', 'Slate', 'Teal', 'Rose']],
  ['Pants', 'bottom', ['Denim', 'Black', 'Brown', 'Khaki', 'Navy', 'Olive']],
  ['Hair', 'hair', ['Black', 'Chestnut', 'Brown', 'Blond', 'Silver']],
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
