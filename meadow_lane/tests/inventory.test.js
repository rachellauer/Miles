import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createInventory,
  addItem,
  removeAt,
  itemAt,
  isFull,
  count,
  capacity,
  entries,
  makeItem,
  serializeInventory,
  deserializeInventory,
} from '../src/inventory.js';
import { CONFIG } from '../src/config.js';

test('a new inventory is empty and the configured size', () => {
  const inv = createInventory();
  assert.equal(capacity(inv), CONFIG.inventory.slots);
  assert.equal(count(inv), 0);
  assert.equal(isFull(inv), false);
});

test('makeItem builds from the catalog and rejects unknown ids', () => {
  const fish = makeItem('fish', 'koi');
  assert.equal(fish.name, 'Koi');
  assert.ok(fish.price > 0);
  assert.equal(makeItem('fish', 'no_such_fish'), null);
  assert.equal(makeItem('furniture', 'cosy_bed').name, 'Cosy Bed');
  assert.equal(makeItem('tool', 'rod').name, 'Fishing Rod');
});

test('addItem fills the first free slot and reports the index', () => {
  const inv = createInventory(3);
  assert.equal(addItem(inv, makeItem('fish', 'koi')), 0);
  assert.equal(addItem(inv, makeItem('bug', 'ant')), 1);
  assert.equal(count(inv), 2);
  assert.equal(itemAt(inv, 0).id, 'koi');
});

test('addItem reuses a slot freed in the middle', () => {
  const inv = createInventory(3);
  addItem(inv, makeItem('fish', 'koi'));
  addItem(inv, makeItem('bug', 'ant'));
  addItem(inv, makeItem('fish', 'eel'));
  removeAt(inv, 1);
  assert.equal(addItem(inv, makeItem('bug', 'snail')), 1);
});

test('a full inventory refuses more', () => {
  const inv = createInventory(2);
  addItem(inv, makeItem('fish', 'koi'));
  addItem(inv, makeItem('fish', 'eel'));
  assert.equal(isFull(inv), true);
  assert.equal(addItem(inv, makeItem('bug', 'ant')), -1, 'no room');
  assert.equal(count(inv), 2);
});

test('addItem ignores a null item', () => {
  const inv = createInventory(2);
  assert.equal(addItem(inv, null), -1);
  assert.equal(count(inv), 0);
});

test('removeAt returns the item and empties the slot', () => {
  const inv = createInventory(2);
  addItem(inv, makeItem('fish', 'koi'));
  assert.equal(removeAt(inv, 0).id, 'koi');
  assert.equal(itemAt(inv, 0), null);
  assert.equal(count(inv), 0);
});

test('out-of-range indices are safe', () => {
  const inv = createInventory(2);
  assert.equal(removeAt(inv, -1), null);
  assert.equal(removeAt(inv, 99), null);
  assert.equal(itemAt(inv, -1), null);
  assert.equal(itemAt(inv, 99), null);
});

test('removing an already-empty slot returns null', () => {
  const inv = createInventory(2);
  assert.equal(removeAt(inv, 0), null);
});

test('entries lists only filled slots with their indices', () => {
  const inv = createInventory(4);
  addItem(inv, makeItem('fish', 'koi'));
  addItem(inv, makeItem('bug', 'ant'));
  removeAt(inv, 0);
  const list = entries(inv);
  assert.equal(list.length, 1);
  assert.equal(list[0].index, 1);
  assert.equal(list[0].item.id, 'ant');
});

test('inventory round-trips through a save', () => {
  const inv = createInventory(4);
  addItem(inv, makeItem('fish', 'koi'));
  addItem(inv, makeItem('bug', 'firefly'));
  removeAt(inv, 0);
  addItem(inv, makeItem('furniture', 'cosy_bed'));

  const restored = deserializeInventory(serializeInventory(inv), 4);
  assert.deepEqual(serializeInventory(restored), serializeInventory(inv));
  assert.equal(itemAt(restored, 1).id, 'firefly');
});

test('a save mentioning an item the catalog dropped loses just that slot', () => {
  const inv = deserializeInventory(
    [{ kind: 'fish', id: 'koi' }, { kind: 'fish', id: 'extinct_fish' }, null],
    4
  );
  assert.equal(itemAt(inv, 0).id, 'koi');
  assert.equal(itemAt(inv, 1), null, 'unknown item dropped');
  assert.equal(count(inv), 1);
});

test('deserializing junk yields an empty inventory rather than throwing', () => {
  assert.equal(count(deserializeInventory(null, 4)), 0);
  assert.equal(count(deserializeInventory('nonsense', 4)), 0);
  assert.equal(count(deserializeInventory([1, 'x', true], 4)), 0);
});

test('a save longer than the inventory is truncated, not overflowed', () => {
  const raw = new Array(50).fill({ kind: 'fish', id: 'koi' });
  const inv = deserializeInventory(raw, 4);
  assert.equal(capacity(inv), 4);
  assert.equal(count(inv), 4);
});
