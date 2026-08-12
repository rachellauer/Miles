import assert from 'node:assert/strict';
import { test } from 'node:test';
import { earnCoins, canAfford, spendCoins } from '../src/economy.js';

test('earnCoins adds (default 1 per kill)', () => {
  assert.equal(earnCoins(0), 1);
  assert.equal(earnCoins(4, 3), 7);
});

test('canAfford compares against price', () => {
  assert.equal(canAfford(10, 10), true);
  assert.equal(canAfford(9, 10), false);
});

test('spendCoins deducts when affordable', () => {
  assert.equal(spendCoins(10, 7), 3);
});

test('spendCoins throws when broke', () => {
  assert.throws(() => spendCoins(3, 5), /insufficient/);
});
