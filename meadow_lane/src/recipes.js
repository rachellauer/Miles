// DIY recipes. You learn them from your neighbours, gather the materials, and
// craft at the workbench in your house. Pure logic — the panel in game.js only
// renders what these functions return.
import { furnitureById, materialById } from './catalog.js';
import { entries, addItem, removeAt, isFull, makeItem } from './inventory.js';

// `needs` maps material id -> how many. Everything here makes furniture, so
// crafting reuses the models the shop pieces already have.
export const RECIPES = [
  { id: 'r_log_bench', name: 'Log Bench', makes: 'log_bench', needs: { wood: 5, hardwood: 3 } },
  { id: 'r_wooden_chair', name: 'Wooden Chair', makes: 'wooden_chair', needs: { wood: 4, branch: 2 } },
  { id: 'r_potted_fern', name: 'Potted Fern', makes: 'potted_fern', needs: { clay: 3, weed: 5 } },
  { id: 'r_stone_stool', name: 'Stone Stool', makes: 'stone_stool', needs: { stone: 6, branch: 2 } },
  { id: 'r_round_table', name: 'Round Table', makes: 'round_table', needs: { wood: 6, branch: 3 } },
  { id: 'r_floor_lamp', name: 'Floor Lamp', makes: 'floor_lamp', needs: { wood: 3, iron_nugget: 1 } },
  { id: 'r_bookshelf', name: 'Bookshelf', makes: 'bookshelf', needs: { wood: 8, hardwood: 4 } },
  { id: 'r_globe', name: 'Antique Globe', makes: 'globe', needs: { clay: 4, hardwood: 2, iron_nugget: 1 } },
  { id: 'r_record_player', name: 'Record Player', makes: 'record_player', needs: { hardwood: 5, iron_nugget: 2 } },
  { id: 'r_cosy_bed', name: 'Cosy Bed', makes: 'cosy_bed', needs: { wood: 10, hardwood: 6, clay: 2 } },
];

// The ones you already know when you move in — enough to craft something on
// day one without waiting on a neighbour to teach you.
export const STARTER_RECIPES = ['r_log_bench', 'r_wooden_chair'];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

// How many of each material you're carrying, as { materialId: count }.
export function materialCounts(inventory) {
  const counts = {};
  for (const { item } of entries(inventory)) {
    if (item.kind !== 'material') continue;
    counts[item.id] = (counts[item.id] ?? 0) + 1;
  }
  return counts;
}

// What you're still short of, as { materialId: howManyMore }. Empty when ready.
export function missingFor(recipe, inventory) {
  const have = materialCounts(inventory);
  const short = {};
  for (const [id, need] of Object.entries(recipe.needs)) {
    const gap = need - (have[id] ?? 0);
    if (gap > 0) short[id] = gap;
  }
  return short;
}

export function canCraft(recipe, inventory) {
  return Object.keys(missingFor(recipe, inventory)).length === 0;
}

// Consume the materials and hand back the finished piece. Crafting frees at
// least two slots and fills one, so it can never overflow your pockets — but
// the check stays in for safety if a recipe ever needs a single material.
export function craft(recipe, inventory) {
  if (!recipe) return { error: 'unknown' };
  if (!canCraft(recipe, inventory)) return { error: 'missing', missing: missingFor(recipe, inventory) };

  // Take exactly what's needed, leaving any surplus alone.
  const remaining = { ...recipe.needs };
  for (const { item, index } of entries(inventory)) {
    if (item.kind !== 'material') continue;
    if (!remaining[item.id]) continue;
    removeAt(inventory, index);
    remaining[item.id] -= 1;
    if (remaining[item.id] === 0) delete remaining[item.id];
  }

  const made = makeItem('furniture', recipe.makes);
  if (!made) return { error: 'unknown' };
  if (isFull(inventory)) return { error: 'full' };
  addItem(inventory, made);
  return { item: made };
}

// A readable "3 Wood, 2 Branch" line for the crafting panel.
export function describeNeeds(recipe) {
  return Object.entries(recipe.needs)
    .map(([id, n]) => `${n} ${materialById(id)?.name ?? id}`)
    .join(', ');
}

// Recipes you know but haven't built yet still show up; this is just for the
// panel's ordering — craftable first, then closest to craftable.
export function sortByReadiness(recipeList, inventory) {
  return recipeList.slice().sort((a, b) => {
    const am = Object.keys(missingFor(a, inventory)).length;
    const bm = Object.keys(missingFor(b, inventory)).length;
    if (am !== bm) return am - bm;
    return a.name.localeCompare(b.name);
  });
}

// Pick a recipe the player hasn't learned yet. Returns null once they know all
// of them, which is what stops villagers repeating themselves forever.
export function unknownRecipes(known) {
  return RECIPES.filter((r) => !known.includes(r.id));
}

export function learnRandom(known, rng) {
  const pool = unknownRecipes(known);
  if (!pool.length) return null;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

// Guard against a save naming recipes or furniture the catalog has since dropped.
export function validRecipeIds(ids) {
  if (!Array.isArray(ids)) return [];
  return ids.filter((id) => recipeById(id) && furnitureById(recipeById(id).makes));
}
