import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashDayKey, dailyStock, shopCatalog, sellValue, sellSlot, sellAllCritters, buy } from '../src/shop.js';
import { createInventory, addItem, makeItem, count, isFull } from '../src/inventory.js';
import { FURNITURE, TOOLS, shopFurniture } from '../src/catalog.js';
import { CONFIG } from '../src/config.js';

const ids = (list) => list.map((x) => x.id);

test('hashDayKey is stable and differs between days', () => {
  assert.equal(hashDayKey('2026-08-12'), hashDayKey('2026-08-12'));
  assert.notEqual(hashDayKey('2026-08-12'), hashDayKey('2026-08-13'));
  assert.ok(hashDayKey('') > 0, 'never zero, which would break the rng');
});

test('the shelf is the same all day and changes tomorrow', () => {
  assert.deepEqual(ids(dailyStock('2026-08-12')), ids(dailyStock('2026-08-12')));
  const days = ['2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15'];
  const stocks = days.map((d) => ids(dailyStock(d)).join(','));
  assert.ok(new Set(stocks).size > 1, 'the stock actually rotates');
});

test('daily stock is the configured size with no duplicates', () => {
  for (const day of ['2026-01-01', '2026-06-30', '2026-12-25']) {
    const stock = dailyStock(day);
    assert.equal(stock.length, CONFIG.shop.stockCount);
    assert.equal(new Set(ids(stock)).size, stock.length, 'no repeats on the shelf');
    for (const item of stock) {
      assert.ok(FURNITURE.some((f) => f.id === item.id), `${item.id} is real furniture`);
    }
  }
});

test('dailyStock never asks for more than exists', () => {
  const stock = dailyStock('2026-08-12', 999);
  assert.equal(stock.length, shopFurniture().length);
});

test('craft-only furniture never reaches the shelf', () => {
  const craftOnly = FURNITURE.filter((f) => f.craftOnly);
  assert.ok(craftOnly.length > 0, 'there should be craft-only pieces');
  // Ask for the whole catalogue and confirm they are still excluded — a DIY
  // piece you could just buy would make the recipe pointless.
  const stock = ids(dailyStock('2026-08-12', 999));
  for (const f of craftOnly) {
    assert.ok(!stock.includes(f.id), `${f.id} should not be for sale`);
  }
});

test('the catalog always carries both tools plus the day’s furniture', () => {
  const cat = shopCatalog('2026-08-12');
  for (const tool of TOOLS) {
    assert.ok(cat.some((c) => c.id === tool.id && c.kind === 'tool'), `${tool.id} in stock`);
  }
  assert.equal(cat.filter((c) => c.kind === 'furniture').length, CONFIG.shop.stockCount);
});

test('critters sell for full value, furniture at a loss', () => {
  const koi = makeItem('fish', 'koi');
  assert.equal(sellValue(koi), koi.price);
  const bed = makeItem('furniture', 'cosy_bed');
  assert.equal(sellValue(bed), Math.floor(bed.price * CONFIG.shop.resaleRate));
  assert.ok(sellValue(bed) < bed.price, 'buying and reselling loses money');
  assert.equal(sellValue(null), 0);
});

test('sellSlot pays out and empties the slot', () => {
  const inv = createInventory(3);
  const koi = makeItem('fish', 'koi');
  addItem(inv, koi);
  const result = sellSlot(100, inv, 0);
  assert.equal(result.bells, 100 + koi.price);
  assert.equal(result.sold.id, 'koi');
  assert.equal(count(inv), 0);
});

test('selling an empty slot is a no-op', () => {
  const inv = createInventory(3);
  assert.equal(sellSlot(100, inv, 0), null);
  assert.equal(sellSlot(100, inv, 99), null);
});

test('sellAllCritters clears the catch but keeps furniture and tools', () => {
  const inv = createInventory(6);
  const koi = makeItem('fish', 'koi');
  const ant = makeItem('bug', 'ant');
  const bed = makeItem('furniture', 'cosy_bed');
  addItem(inv, koi);
  addItem(inv, bed);
  addItem(inv, ant);

  const result = sellAllCritters(0, inv);
  assert.equal(result.sold, 2);
  assert.equal(result.total, koi.price + ant.price);
  assert.equal(result.bells, koi.price + ant.price);
  assert.equal(count(inv), 1, 'the bed stays');
  assert.equal(inv.slots[1].id, 'cosy_bed');
});

test('selling nothing is harmless', () => {
  const inv = createInventory(3);
  const result = sellAllCritters(500, inv);
  assert.equal(result.sold, 0);
  assert.equal(result.bells, 500);
});

test('buying furniture costs bells and fills a pocket', () => {
  const inv = createInventory(3);
  const entry = { ...FURNITURE[0], kind: 'furniture' };
  const result = buy(10000, inv, entry);
  assert.equal(result.bells, 10000 - entry.price);
  assert.equal(result.item.id, entry.id);
  assert.equal(count(inv), 1);
});

test('buying refuses when you cannot afford it', () => {
  const inv = createInventory(3);
  const entry = { ...FURNITURE[0], kind: 'furniture' };
  const result = buy(10, inv, entry);
  assert.equal(result.error, 'poor');
  assert.equal(count(inv), 0, 'nothing handed over');
});

test('buying refuses when your pockets are full', () => {
  const inv = createInventory(1);
  addItem(inv, makeItem('fish', 'koi'));
  assert.equal(isFull(inv), true);
  const result = buy(99999, inv, { ...FURNITURE[0], kind: 'furniture' });
  assert.equal(result.error, 'full');
});

test('a tool goes to the toolbelt without taking a pocket', () => {
  const inv = createInventory(1);
  addItem(inv, makeItem('fish', 'koi')); // pockets full on purpose
  const entry = { ...TOOLS[0], kind: 'tool' };
  const result = buy(99999, inv, entry, []);
  assert.equal(result.tool, entry.id);
  assert.equal(result.bells, 99999 - entry.price);
  assert.equal(count(inv), 1, 'still just the fish');
});

test('you cannot buy a tool you already own', () => {
  const inv = createInventory(3);
  const entry = { ...TOOLS[0], kind: 'tool' };
  assert.equal(buy(99999, inv, entry, [entry.id]).error, 'owned');
});

test('buying an unknown entry fails cleanly', () => {
  assert.equal(buy(999, createInventory(3), null).error, 'unknown');
});

test('a failed purchase never changes the balance', () => {
  const inv = createInventory(3);
  const before = 10;
  const result = buy(before, inv, { ...FURNITURE[0], kind: 'furniture' });
  assert.ok(result.error);
  assert.equal(result.bells, undefined, 'no new balance is handed back on failure');
});
