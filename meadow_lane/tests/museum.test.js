import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDonatable, donateSlot, donateAll, museumStatus } from '../src/museum.js';
import { createInventory, addItem, makeItem } from '../src/inventory.js';
import { FISH, BUGS } from '../src/catalog.js';
import { GameState } from '../src/gameState.js';
import { serialize, deserialize } from '../src/save.js';

function invWith(...specs) {
  const inv = createInventory();
  for (const [kind, id] of specs) addItem(inv, makeItem(kind, id));
  return inv;
}

test('isDonatable accepts new critters and rejects owned ones, junk, and empties', () => {
  const donations = new Set(['minnow']);
  assert.equal(isDonatable(makeItem('fish', 'carp'), donations), true);
  assert.equal(isDonatable(makeItem('fish', 'minnow'), donations), false); // already have it
  assert.equal(isDonatable(makeItem('material', 'wood'), donations), false); // not a critter
  assert.equal(isDonatable(null, donations), false);
});

test('donating a new critter records it and clears the pocket', () => {
  const donations = new Set();
  const inv = invWith(['fish', 'minnow']);
  const result = donateSlot(donations, inv, 0);
  assert.equal(result.donated.id, 'minnow');
  assert.equal(donations.has('minnow'), true);
  assert.equal(inv.slots[0], null, 'the donated critter leaves your pockets');
});

test('donating a duplicate is refused and keeps the item', () => {
  const donations = new Set(['minnow']);
  const inv = invWith(['fish', 'minnow']);
  const result = donateSlot(donations, inv, 0);
  assert.equal(result.error, 'duplicate');
  assert.ok(inv.slots[0], 'the item stays so you can still sell it');
  assert.equal(donations.size, 1);
});

test('donating rejects non-critters and empty slots', () => {
  const donations = new Set();
  const inv = invWith(['material', 'wood']);
  assert.equal(donateSlot(donations, inv, 0).error, 'not_critter');
  assert.equal(donateSlot(donations, inv, 5).error, 'empty');
  assert.equal(donations.size, 0);
});

test('donateAll donates every new species, skips duplicates, and leaves junk', () => {
  const donations = new Set(['minnow']);
  const inv = invWith(
    ['fish', 'minnow'],  // duplicate — skipped, kept
    ['fish', 'carp'],    // new — donated
    ['bug', 'ant'],      // new — donated
    ['material', 'wood'] // not a critter — untouched
  );
  const result = donateAll(donations, inv);
  assert.equal(result.donated.length, 2);
  assert.equal(result.skipped, 1);
  assert.deepEqual(result.donated.map((c) => c.id).sort(), ['ant', 'carp']);
  assert.ok(inv.slots.some((s) => s && s.id === 'minnow'), 'duplicate kept');
  assert.ok(inv.slots.some((s) => s && s.id === 'wood'), 'material kept');
  assert.ok(!inv.slots.some((s) => s && s.id === 'carp'), 'donated fish gone');
});

test('museumStatus reports per-wing progress and totals', () => {
  const empty = museumStatus(new Set());
  assert.equal(empty.total, FISH.length + BUGS.length);
  assert.equal(empty.fish.total, FISH.length);
  assert.equal(empty.bugs.total, BUGS.length);
  assert.equal(empty.donated, 0);

  const some = museumStatus(new Set(['minnow', 'ant']));
  assert.equal(some.donated, 2);
  assert.equal(some.fish.donated, 1);
  assert.equal(some.bugs.donated, 1);
  assert.equal(some.fish.species.find((s) => s.id === 'minnow').donated, true);
  assert.equal(some.fish.species.find((s) => s.id === 'carp').donated, false);
});

test('GameState wires donation through to the collection status', () => {
  const g = new GameState({ seed: 1, nowMs: 0 });
  addItem(g.inventory, makeItem('fish', 'koi'));
  const result = g.donate(0);
  assert.equal(result.donated.id, 'koi');
  assert.equal(g.collectionStatus().fish.donated, 1);
  // a second koi can't be donated again
  addItem(g.inventory, makeItem('fish', 'koi'));
  assert.equal(g.donate(0).error, 'duplicate');
});

test('donations survive a save round-trip and drop unknown ids', () => {
  const g = new GameState({ seed: 5, nowMs: 0 });
  g.donations.add('minnow');
  g.donations.add('ant');

  const raw = serialize(g);
  assert.deepEqual([...raw.donations].sort(), ['ant', 'minnow']);

  const restored = GameState.fromSave(raw);
  assert.deepEqual([...restored.donations].sort(), ['ant', 'minnow']);

  // a stale id the catalog no longer knows is dropped on load
  const data = deserialize({ ...raw, donations: ['minnow', 'not_a_species'] });
  assert.deepEqual(data.donations, ['minnow']);
});
