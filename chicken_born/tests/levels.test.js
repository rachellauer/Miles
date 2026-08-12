import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isShopLevel,
  isFinalLevel,
  hasBoss,
  nextLevel,
  monsterHp,
} from '../src/levels.js';

test('shop every 5 levels', () => {
  const shops = [];
  for (let l = 1; l <= 25; l++) if (isShopLevel(l)) shops.push(l);
  assert.deepEqual(shops, [5, 10, 15, 20, 25]);
});

test('level 0 is not a shop level', () => {
  assert.equal(isShopLevel(0), false);
});

test('final level is 25 only', () => {
  assert.equal(isFinalLevel(25), true);
  assert.equal(isFinalLevel(24), false);
  assert.equal(isFinalLevel(26), false);
});

test('bosses only on the final level', () => {
  for (let l = 1; l <= 24; l++) assert.equal(hasBoss(l), false);
  assert.equal(hasBoss(25), true);
});

test('monster hp: 1 at level 1, +5 per level', () => {
  assert.equal(monsterHp(1), 1);
  assert.equal(monsterHp(2), 6);
  assert.equal(monsterHp(3), 11);
  assert.equal(monsterHp(24), 116);
});

test('nextLevel increments', () => {
  assert.equal(nextLevel(1), 2);
  assert.equal(nextLevel(24), 25);
});
