import assert from 'node:assert/strict';
import { test } from 'node:test';
import { earnBells, canAfford, spendBells, formatBells } from '../src/economy.js';

test('earnBells adds and floors', () => {
  assert.equal(earnBells(0, 300), 300);
  assert.equal(earnBells(100, 50.9), 150);
  assert.equal(earnBells(100), 100, 'earning nothing is a no-op');
});

test('earnBells rejects a negative amount', () => {
  assert.throws(() => earnBells(100, -50), /positive/);
});

test('canAfford compares against the price', () => {
  assert.equal(canAfford(500, 500), true, 'exact change counts');
  assert.equal(canAfford(499, 500), false);
});

test('spendBells deducts when affordable', () => {
  assert.equal(spendBells(1000, 250), 750);
  assert.equal(spendBells(500, 500), 0);
});

test('spendBells refuses to overdraw', () => {
  assert.throws(() => spendBells(100, 500), /insufficient/);
  assert.throws(() => spendBells(100, -5), /positive/);
});

test('formatBells groups thousands', () => {
  assert.equal(formatBells(4800), '4,800');
  assert.equal(formatBells(0), '0');
  assert.equal(formatBells(1234567), '1,234,567');
});
