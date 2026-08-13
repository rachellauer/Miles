// Persistence. The pure serialize/deserialize pair is separate from the storage
// wrapper so tests can round-trip a save without a browser — and so a corrupt or
// stale save degrades into "start a fresh village" instead of throwing.
import { CONFIG } from './config.js';
import { serializeInventory } from './inventory.js';
import { serializeHouse } from './house.js';
import { toolById, critterById } from './catalog.js';
import { validRecipeIds } from './recipes.js';

export const SAVE_VERSION = 1;

// Snapshot the parts of the game that should survive a reload. Anything
// derivable (the world itself, the clock) is rebuilt from the seed on load.
export function serialize(game) {
  return {
    version: SAVE_VERSION,
    seed: game.world.seed,
    player: {
      x: game.player.x,
      z: game.player.z,
      yaw: game.player.yaw,
    },
    bells: game.bells,
    lastDayKey: game.lastDayKey,
    inventory: serializeInventory(game.inventory),
    donations: [...game.donations],
    tools: [...game.tools],
    equipped: game.equipped,
    house: serializeHouse(game.house),
    knownRecipes: [...game.knownRecipes],
    // Only the parts of a villager that aren't rebuilt from config each load.
    villagers: game.villagers.map((v) => ({
      id: v.id,
      friendship: v.friendship,
      lastGreetDay: v.lastGreetDay,
    })),
  };
}

// Validate and normalise a parsed save. Returns null if it's unusable, which
// the caller treats as "no save".
export function deserialize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== SAVE_VERSION) return null; // future migrations hook in here
  const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const p = raw.player && typeof raw.player === 'object' ? raw.player : {};
  return {
    version: raw.version,
    seed: num(raw.seed, 1),
    player: {
      x: num(p.x, CONFIG.world.spawn.x),
      z: num(p.z, CONFIG.world.spawn.z),
      yaw: num(p.yaw, CONFIG.world.spawn.yaw),
    },
    bells: Math.max(0, Math.floor(num(raw.bells, 0))),
    lastDayKey: typeof raw.lastDayKey === 'string' ? raw.lastDayKey : null,
    villagers: Array.isArray(raw.villagers)
      ? raw.villagers
          .filter((v) => v && typeof v.id === 'string')
          .map((v) => ({
            id: v.id,
            friendship: Math.max(0, Math.min(CONFIG.villager.maxFriendship, Math.floor(num(v.friendship, 0)))),
            lastGreetDay: typeof v.lastGreetDay === 'string' ? v.lastGreetDay : null,
          }))
      : [],
    // Inventory contents are validated against the catalog on rebuild, so this
    // just has to be an array; unknown tool ids are dropped here.
    inventory: Array.isArray(raw.inventory) ? raw.inventory : [],
    // Drop any donated id the catalog no longer knows about.
    donations: Array.isArray(raw.donations) ? raw.donations.filter((id) => critterById(id)) : [],
    tools: Array.isArray(raw.tools) ? raw.tools.filter((t) => toolById(t)) : [],
    equipped: typeof raw.equipped === 'string' && toolById(raw.equipped) ? raw.equipped : null,
    // Validated properly by deserializeHouse, which drops unplaceable pieces.
    house: raw.house ?? null,
    knownRecipes: validRecipeIds(raw.knownRecipes),
  };
}

// --- storage wrapper ------------------------------------------------------
// `storage` is any localStorage-shaped object; tests pass a plain fake. A
// missing storage (or one that throws, e.g. private browsing) is not an error.
function safeStorage(storage) {
  if (storage) return storage;
  return typeof globalThis !== 'undefined' ? globalThis.localStorage ?? null : null;
}

export function loadSave(storage) {
  const s = safeStorage(storage);
  if (!s) return null;
  try {
    const text = s.getItem(CONFIG.save.key);
    if (!text) return null;
    return deserialize(JSON.parse(text));
  } catch {
    return null; // unreadable or corrupt — fall back to a fresh village
  }
}

export function writeSave(storage, game) {
  const s = safeStorage(storage);
  if (!s) return false;
  try {
    s.setItem(CONFIG.save.key, JSON.stringify(serialize(game)));
    return true;
  } catch {
    return false; // quota or disabled storage — the game keeps running
  }
}

export function clearSave(storage) {
  const s = safeStorage(storage);
  if (!s) return false;
  try {
    s.removeItem(CONFIG.save.key);
    return true;
  } catch {
    return false;
  }
}
