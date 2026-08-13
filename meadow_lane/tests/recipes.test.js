import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  RECIPES, STARTER_RECIPES, recipeById, materialCounts, missingFor, canCraft,
  craft, describeNeeds, sortByReadiness, unknownRecipes, learnRandom, validRecipeIds,
} from '../src/recipes.js';
import { createInventory, addItem, makeItem, count, entries } from '../src/inventory.js';
import { furnitureById, materialById, MATERIALS } from '../src/catalog.js';
import { makeRng } from '../src/rng.js';

// Fill an inventory from { materialId: howMany }.
function withMaterials(spec, size = 40) {
  const inv = createInventory(size);
  for (const [id, n] of Object.entries(spec)) {
    for (let i = 0; i < n; i++) addItem(inv, makeItem('material', id));
  }
  return inv;
}

test('every recipe makes real furniture out of real materials', () => {
  for (const r of RECIPES) {
    assert.ok(furnitureById(r.makes), `${r.id} makes unknown furniture ${r.makes}`);
    assert.ok(Object.keys(r.needs).length > 0, `${r.id} needs nothing`);
    for (const [id, n] of Object.entries(r.needs)) {
      assert.ok(materialById(id), `${r.id} needs unknown material ${id}`);
      assert.ok(Number.isInteger(n) && n > 0, `${r.id} needs ${n} of ${id}`);
    }
  }
});

test('recipe ids are unique and every one is reachable', () => {
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  assert.equal(new Set(RECIPES.map((r) => r.makes)).size, RECIPES.length, 'two recipes make the same thing');
});

test('the starter recipes are real and craftable from gatherable materials', () => {
  for (const id of STARTER_RECIPES) {
    const r = recipeById(id);
    assert.ok(r, `${id} is not a real recipe`);
    for (const mid of Object.keys(r.needs)) {
      assert.ok(MATERIALS.some((m) => m.id === mid), `${mid} cannot be gathered`);
    }
  }
});

test('materialCounts tallies only materials', () => {
  const inv = withMaterials({ wood: 3, stone: 1 });
  addItem(inv, makeItem('fish', 'koi'));
  addItem(inv, makeItem('furniture', 'globe'));
  assert.deepEqual(materialCounts(inv), { wood: 3, stone: 1 });
});

test('missingFor reports exactly the shortfall', () => {
  const recipe = { id: 'x', name: 'X', makes: 'globe', needs: { wood: 4, branch: 2 } };
  assert.deepEqual(missingFor(recipe, withMaterials({ wood: 1 })), { wood: 3, branch: 2 });
  assert.deepEqual(missingFor(recipe, withMaterials({ wood: 4, branch: 2 })), {});
  assert.deepEqual(missingFor(recipe, withMaterials({ wood: 9, branch: 9 })), {}, 'surplus is fine');
});

test('canCraft agrees with missingFor', () => {
  const recipe = recipeById('r_wooden_chair');
  assert.equal(canCraft(recipe, withMaterials({})), false);
  assert.equal(canCraft(recipe, withMaterials(recipe.needs)), true);
});

test('crafting consumes exactly what is needed and hands back the piece', () => {
  const recipe = recipeById('r_wooden_chair'); // wood 4, branch 2
  const inv = withMaterials({ wood: 6, branch: 3, stone: 2 });
  const before = count(inv);

  const result = craft(recipe, inv);
  assert.equal(result.item.id, recipe.makes);
  assert.equal(result.item.kind, 'furniture');

  const after = materialCounts(inv);
  assert.equal(after.wood, 2, 'surplus wood kept');
  assert.equal(after.branch, 1, 'surplus branch kept');
  assert.equal(after.stone, 2, 'unrelated materials untouched');
  assert.equal(count(inv), before - 6 + 1, 'six materials spent, one piece gained');
});

test('crafting refuses when materials are short, and changes nothing', () => {
  const recipe = recipeById('r_cosy_bed');
  const inv = withMaterials({ wood: 1 });
  const result = craft(recipe, inv);
  assert.equal(result.error, 'missing');
  assert.ok(result.missing.wood > 0);
  assert.equal(materialCounts(inv).wood, 1, 'the wood is still there');
});

test('crafting an unknown recipe fails cleanly', () => {
  assert.equal(craft(null, createInventory(5)).error, 'unknown');
});

test('crafting works even with pockets otherwise full', () => {
  // Materials being consumed frees slots, so a full bag is not a blocker.
  const recipe = recipeById('r_wooden_chair');
  const inv = createInventory(6);
  for (let i = 0; i < 4; i++) addItem(inv, makeItem('material', 'wood'));
  for (let i = 0; i < 2; i++) addItem(inv, makeItem('material', 'branch'));
  assert.equal(count(inv), 6, 'full');
  const result = craft(recipe, inv);
  assert.ok(result.item, 'still crafted');
  assert.equal(count(inv), 1);
});

test('describeNeeds reads like a shopping list', () => {
  const text = describeNeeds(recipeById('r_wooden_chair'));
  assert.match(text, /4 Wood/);
  assert.match(text, /2 Tree Branch/);
});

test('sortByReadiness puts what you can build first', () => {
  const chair = recipeById('r_wooden_chair');
  const bed = recipeById('r_cosy_bed');
  const inv = withMaterials(chair.needs);
  const sorted = sortByReadiness([bed, chair], inv);
  assert.equal(sorted[0].id, chair.id, 'craftable one floats to the top');
});

test('sortByReadiness does not mutate the list it is given', () => {
  const list = [recipeById('r_cosy_bed'), recipeById('r_wooden_chair')];
  const copy = [...list];
  sortByReadiness(list, createInventory(5));
  assert.deepEqual(list, copy);
});

test('learning draws only from what you do not know', () => {
  const rng = makeRng(3);
  const known = [...STARTER_RECIPES];
  for (let i = 0; i < 100; i++) {
    const r = learnRandom(known, rng);
    if (!r) break;
    assert.ok(!known.includes(r.id), 'never teaches a duplicate');
    known.push(r.id);
  }
  assert.equal(known.length, RECIPES.length, 'eventually you learn them all');
});

test('learning returns null once you know everything', () => {
  const known = RECIPES.map((r) => r.id);
  assert.equal(unknownRecipes(known).length, 0);
  assert.equal(learnRandom(known, makeRng(1)), null);
});

test('validRecipeIds drops anything the catalog no longer has', () => {
  assert.deepEqual(validRecipeIds(['r_wooden_chair', 'r_not_real']), ['r_wooden_chair']);
  assert.deepEqual(validRecipeIds(null), []);
  assert.deepEqual(validRecipeIds('nonsense'), []);
  assert.deepEqual(validRecipeIds([1, {}, true]), []);
});
