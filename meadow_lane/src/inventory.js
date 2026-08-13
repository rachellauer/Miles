// Your pockets. A fixed number of slots, one item each — no stacking, so a
// good day's fishing genuinely fills you up and sends you to the shop.
import { CONFIG } from './config.js';
import { critterById, furnitureById, toolById, materialById } from './catalog.js';

export function createInventory(size = CONFIG.inventory.slots) {
  return { slots: new Array(size).fill(null) };
}

export function isFull(inv) {
  return inv.slots.every((s) => s !== null);
}

export function count(inv) {
  return inv.slots.reduce((n, s) => n + (s ? 1 : 0), 0);
}

export function capacity(inv) {
  return inv.slots.length;
}

// Build an item record from a catalog id. Returns null for an unknown id, so a
// stale save can't inject a phantom item.
export function makeItem(kind, id) {
  const entry =
    kind === 'furniture' ? furnitureById(id)
      : kind === 'tool' ? toolById(id)
        : kind === 'material' ? materialById(id)
          : critterById(id);
  if (!entry) return null;
  return { kind, id, name: entry.name, price: entry.price };
}

// Put an item in the first free slot. Returns the slot index, or -1 if full.
export function addItem(inv, item) {
  if (!item) return -1;
  const i = inv.slots.indexOf(null);
  if (i === -1) return -1;
  inv.slots[i] = item;
  return i;
}

export function removeAt(inv, index) {
  if (index < 0 || index >= inv.slots.length) return null;
  const item = inv.slots[index];
  inv.slots[index] = null;
  return item;
}

export function itemAt(inv, index) {
  if (index < 0 || index >= inv.slots.length) return null;
  return inv.slots[index];
}

// Every filled slot, with its index — what the UI iterates over.
export function entries(inv) {
  return inv.slots
    .map((item, index) => ({ item, index }))
    .filter((e) => e.item !== null);
}

// --- serialisation --------------------------------------------------------
export function serializeInventory(inv) {
  return inv.slots.map((s) => (s ? { kind: s.kind, id: s.id } : null));
}

// Rebuild from a save, dropping anything the catalog no longer knows about.
export function deserializeInventory(raw, size = CONFIG.inventory.slots) {
  const inv = createInventory(size);
  if (!Array.isArray(raw)) return inv;
  raw.slice(0, size).forEach((entry, i) => {
    if (!entry || typeof entry !== 'object') return;
    const item = makeItem(entry.kind, entry.id);
    if (item) inv.slots[i] = item;
  });
  return inv;
}
