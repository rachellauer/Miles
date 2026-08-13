// The Trading Post. Buys anything you're carrying and sells a small furniture
// range that rotates daily — the stock is derived from the date, so it's the
// same all day for everyone and different tomorrow.
import { shopFurniture, TOOLS } from './catalog.js';
import { makeRng } from './rng.js';
import { canAfford, spendBells, earnBells } from './economy.js';
import { addItem, removeAt, isFull, makeItem } from './inventory.js';
import { CONFIG } from './config.js';

// Stable 32-bit hash of a day key like '2026-08-12', so the same date always
// seeds the same shelf.
export function hashDayKey(key) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

// Today's furniture. Tools are always in stock and aren't part of the rotation.
export function dailyStock(dayKey, count = CONFIG.shop.stockCount) {
  const rng = makeRng(hashDayKey(dayKey));
  const pool = shopFurniture(); // craft-only pieces never reach the shelf
  // Fisher-Yates off the seeded rng, then take the first `count`.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

// Everything purchasable today: the rotating furniture plus the standing tools.
export function shopCatalog(dayKey) {
  return [
    ...TOOLS.map((t) => ({ ...t, kind: 'tool' })),
    ...dailyStock(dayKey).map((f) => ({ ...f, kind: 'furniture' })),
  ];
}

// What the shop pays for something. Critters fetch full value; furniture and
// tools are resold at a loss, so buying things isn't a free round trip.
export function sellValue(item) {
  if (!item) return 0;
  if (item.kind === 'fish' || item.kind === 'bug') return item.price;
  return Math.floor(item.price * CONFIG.shop.resaleRate);
}

// Sell one slot. Returns { bells, sold } or null if the slot was empty.
export function sellSlot(bells, inventory, index) {
  const item = removeAt(inventory, index);
  if (!item) return null;
  return { bells: earnBells(bells, sellValue(item)), sold: item };
}

// Sell everything you caught, leaving tools and furniture alone.
export function sellAllCritters(bells, inventory) {
  let total = 0;
  let sold = 0;
  inventory.slots.forEach((item, i) => {
    if (!item || (item.kind !== 'fish' && item.kind !== 'bug')) return;
    total += sellValue(item);
    removeAt(inventory, i);
    sold++;
  });
  return { bells: earnBells(bells, total), total, sold };
}

// Buy one catalog entry. Returns { bells, item } or a reason it failed.
export function buy(bells, inventory, entry, ownedTools = []) {
  if (!entry) return { error: 'unknown' };
  if (entry.kind === 'tool' && ownedTools.includes(entry.id)) return { error: 'owned' };
  if (!canAfford(bells, entry.price)) return { error: 'poor' };
  if (isFull(inventory) && entry.kind !== 'tool') return { error: 'full' };

  const remaining = spendBells(bells, entry.price);
  // Tools go straight to your toolbelt rather than taking up a pocket.
  if (entry.kind === 'tool') return { bells: remaining, tool: entry.id };

  const item = makeItem(entry.kind, entry.id);
  addItem(inventory, item);
  return { bells: remaining, item };
}
