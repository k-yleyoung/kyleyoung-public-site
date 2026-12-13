// What the pawn counter sells, pure (no DOM, no clock): the guns (each with its starting rounds),
// ammunition by the box for every calibre, a concealable armour vest and hand tools that double
// as melee weapons. Grenades, the SMG and the short carbine are never sold over a counter in
// Missouri; they turn up only as pickups. Prices are in the game's dollars.
import { WEAPONS } from './combat.js';
import { AMMO_MAX, PICKUP_AMMO, addAmmo, giveWeapon } from './roam-combat.js';

/** Guns on the counter, in the order shown, with their price. */
export const GUN_PRICES = Object.freeze({ pistol: 85, revolver: 120, shotgun: 165, doublebarrel: 210, rimfire: 140, rifle: 255, hunting: 380, sniper: 640 });

/** Armour from one vest (soft body armour, combat.js armorAbsorb). */
export const VEST = 100;

/** Supplies: ammunition boxes, the vest, hand tools. `kind` decides how a purchase is applied. */
export const SUPPLIES = Object.freeze([
  { weapon: 'ammo:9mm', kind: 'ammo', cal: '9mm', rounds: 50, price: 18, label: '9 mm · box of 50' },
  { weapon: 'ammo:.357', kind: 'ammo', cal: '.357', rounds: 50, price: 28, label: '.357 Magnum · box of 50' },
  { weapon: 'ammo:.22', kind: 'ammo', cal: '.22', rounds: 100, price: 9, label: '.22 LR · box of 100' },
  { weapon: 'ammo:12ga', kind: 'ammo', cal: '12ga', rounds: 25, price: 16, label: '12 gauge buckshot · 25 shells' },
  { weapon: 'ammo:5.56', kind: 'ammo', cal: '5.56', rounds: 60, price: 30, label: '5.56 mm · 60 rounds' },
  { weapon: 'ammo:.30-06', kind: 'ammo', cal: '.30-06', rounds: 20, price: 26, label: '.30-06 · box of 20' },
  { weapon: 'ammo:.308', kind: 'ammo', cal: '.308', rounds: 20, price: 28, label: '.308 · box of 20' },
  { weapon: 'armor', kind: 'armor', armor: VEST, price: 120, label: 'Body armour vest' },
  { weapon: 'bat', kind: 'melee', price: 25, label: 'Baseball bat' },
  { weapon: 'crowbar', kind: 'melee', price: 14, label: 'Crowbar' },
  { weapon: 'knife', kind: 'melee', price: 18, label: 'Fixed-blade knife' },
].map((s) => Object.freeze({ ...s, supply: true })));

/** Every item the counter lists: guns first, then supplies. */
export const COUNTER = Object.freeze([
  ...Object.entries(GUN_PRICES).map(([weapon, price]) => Object.freeze({ weapon, price, kind: 'gun', label: WEAPONS[weapon].label, rounds: PICKUP_AMMO[weapon] })),
  ...SUPPLIES,
]);

/** Who can use an ammunition box: the guns of that calibre. */
export const gunsFor = (cal) => Object.keys(WEAPONS).filter((id) => WEAPONS[id].cal === cal && !WEAPONS[id].thrown);

/**
 * Whether an item can be bought now (before money): null when it can, else the reason:
 * 'owned' (a gun or tool already carried), 'full' (no room for more rounds or armour).
 */
export function counterBlock(item, loadout) {
  if (!item || !loadout) return 'missing';
  if (item.kind === 'gun' || item.kind === 'melee') return loadout.owned?.[item.weapon] ? 'owned' : null;
  if (item.kind === 'ammo') return (loadout.ammo?.[item.cal] ?? 0) >= AMMO_MAX[item.cal] ? 'full' : null;
  if (item.kind === 'armor') return (loadout.armor ?? 0) >= item.armor ? 'full' : null;
  return 'missing';
}

/** Hand the item over (after payment): mutates the loadout. Returns what was added. */
export function applyPurchase(item, loadout) {
  if (item.kind === 'gun') return giveWeapon(loadout, item.weapon, item.rounds);
  if (item.kind === 'melee') return giveWeapon(loadout, item.weapon, 1);
  if (item.kind === 'ammo') return addAmmo(loadout, item.cal, item.rounds);
  if (item.kind === 'armor') {
    const before = loadout.armor ?? 0;
    loadout.armor = Math.max(before, item.armor);
    return loadout.armor - before;
  }
  return 0;
}

/**
 * The supercenter's sporting goods counter (Chillicothe's only big-box gun counter): long guns
 * for hunting and the ammunition for them, a bat and a knife. Like the real department it sells
 * no handguns, no semi-automatic rifles and no handgun rounds, and no body armour. Items and
 * prices are the pawn counter's (one wallet and one price list).
 */
export const SPORTING_STOCK = Object.freeze(['shotgun', 'doublebarrel', 'rimfire', 'hunting', 'sniper', 'ammo:12ga', 'ammo:.22', 'ammo:.30-06', 'ammo:.308', 'bat', 'knife']);
export const SPORTING_GOODS = Object.freeze({
  name: 'Sporting Goods', kind: 'armory', mark: 'S', colour: '#9fd3a8',
  items: Object.freeze(SPORTING_STOCK.map((id) => COUNTER.find((item) => item.weapon === id))),
});

/**
 * Where the sporting goods counter stands in a supercenter layout (layout frame): against a side
 * wall of the sales floor near the front, clear of racks, registers and doors. Returns
 * {prop, x, z} (the counter prop and where the customer stands) or null. `env` is the
 * interiorEnv before the counter is added.
 */
export function sportingCounter(layout, env) {
  const room = layout?.rooms?.find((r) => r.name === 'market aisles') ?? layout?.rooms?.[0];
  if (!room || !env) return null;
  const W = 0.62, L = 2.6, gap = 0.74, clerk = 1.0; // the clerk's aisle between the case and the gun wall
  const clear = (x, z, r) => !env.blocked(x, z, r);
  const doorNear = (x, z) => (layout.doors ?? []).some((d) => Math.hypot(d.x - x, d.z - z) < 2.6);
  for (const side of [1, -1]) {
    const x = room.x + side * (room.w / 2 - W / 2 - clerk);
    // From the front of the floor (the end the entry is on) towards the back.
    const front = Math.sign((layout.entry?.[1] ?? room.z - 1) - room.z) || -1;
    for (let k = 0; k < 8; k++) {
      const z = room.z + front * (room.d / 2 - L / 2 - 0.6 - k * 0.8);
      if (Math.abs(z - room.z) > room.d / 2 - L / 2) continue;
      const foot = [[x, z], [x, z - L / 2], [x, z + L / 2], [x - W / 2, z], [x + W / 2, z], [x + side * (W / 2 + clerk / 2), z]];
      if (!foot.every(([a, b]) => clear(a, b, 0.05)) || doorNear(x, z)) continue;
      const sx = x - side * (W / 2 + gap);
      if (![-0.6, 0, 0.6].every((o) => clear(sx, z + o, 0.45))) continue;
      // `back`: from the counter's middle to the wall face the gun rack hangs on.
      const prop = { kind: 'counter', x, z, w: W, d: L, h: 0.95, rot: side > 0 ? -Math.PI / 2 : Math.PI / 2, sporting: true, back: W / 2 + clerk - 0.08 };
      return { prop, x: sx, z };
    }
  }
  return null;
}
