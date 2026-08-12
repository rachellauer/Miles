// Shop catalog + purchasing. "weapons = swords or guns (damage 10..10,000,000)"
// and "magical weapons = wands or staffs with powers of fire and ice". Every
// item costs 1..50 coins. Higher-power gear unlocks at later shops (minLevel)
// so there's progression while every price stays within the 1..50 rule.
import { canAfford, spendCoins } from './economy.js';

const CATALOG = [
  // --- unlocked at the level-5 shop (tier 1) ---
  { id: 'wood_sword', name: 'Wooden Sword', type: 'weapon', kind: 'sword', damage: 10, price: 5, minLevel: 5 },
  { id: 'pea_pistol', name: 'Pea Pistol', type: 'weapon', kind: 'gun', damage: 25, price: 12, minLevel: 5 },
  { id: 'fire_wand', name: 'Fire Wand', type: 'magic', kind: 'wand', element: 'fire', damage: 20, price: 15, minLevel: 5 },
  { id: 'ice_wand', name: 'Ice Wand', type: 'magic', kind: 'wand', element: 'ice', damage: 18, price: 15, minLevel: 5 },

  // --- level-10 shop (tier 2) ---
  { id: 'steel_sword', name: 'Steel Sword', type: 'weapon', kind: 'sword', damage: 100, price: 20, minLevel: 10 },
  { id: 'blaster', name: 'Blaster Rifle', type: 'weapon', kind: 'gun', damage: 250, price: 25, minLevel: 10 },
  { id: 'fire_staff', name: 'Fire Staff', type: 'magic', kind: 'staff', element: 'fire', damage: 200, price: 30, minLevel: 10 },
  { id: 'ice_staff', name: 'Ice Staff', type: 'magic', kind: 'staff', element: 'ice', damage: 180, price: 30, minLevel: 10 },

  // --- level-15 shop (tier 3) ---
  { id: 'plasma_blade', name: 'Plasma Blade', type: 'weapon', kind: 'sword', damage: 2000, price: 35, minLevel: 15 },
  { id: 'chicken_cannon', name: 'Chicken Cannon', type: 'weapon', kind: 'gun', damage: 5000, price: 40, minLevel: 15 },

  // --- level-20 shop (tier 4) ---
  { id: 'void_sword', name: 'Void Sword', type: 'weapon', kind: 'sword', damage: 100000, price: 45, minLevel: 20 },
  { id: 'rocket_launcher', name: 'Rocket Launcher', type: 'weapon', kind: 'gun', damage: 200000, price: 48, minLevel: 20 },

  // --- level-25 shop (tier 5) ---
  { id: 'doomstaff', name: 'Doomstaff', type: 'magic', kind: 'staff', element: 'fire', damage: 10000000, price: 50, minLevel: 25 },
  // The ultimate: enough firepower to one-shot the 100-billion-HP boss.
  { id: 'chicken_nuke', name: 'Chicken Nuke', type: 'weapon', kind: 'gun', damage: 100000000000, price: 50, minLevel: 25 },
];

function clone(item) {
  return { ...item, element: item.element ?? null };
}

export function catalog() {
  return CATALOG.map(clone);
}

// Items purchasable at a given shop level.
export function availableItems(shopLevel) {
  return CATALOG.filter((i) => i.minLevel <= shopLevel).map(clone);
}

export function isEquipped(player, item) {
  return !!player.weapon && player.weapon.id === item.id;
}

// Buys + equips `item` for `player`. Returns true on success, false if the
// player can't afford it or already has it equipped. Mutates the player.
export function buyItem(player, item) {
  if (isEquipped(player, item)) return false;
  if (!canAfford(player.coins, item.price)) return false;
  player.coins = spendCoins(player.coins, item.price);
  player.weapon = {
    id: item.id,
    name: item.name,
    type: item.type,
    kind: item.kind,
    element: item.element ?? null,
    damage: item.damage,
  };
  return true;
}
