import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weaponDamage, totalDamage, applyDamage, isDead } from '../src/combat.js';

test('weaponDamage handles no weapon', () => {
  assert.equal(weaponDamage(null), 0);
  assert.equal(weaponDamage({ damage: 500 }), 500);
});

test('totalDamage = base 1 + weapon damage', () => {
  assert.equal(totalDamage(null), 1);
  assert.equal(totalDamage({ damage: 10 }), 11);
  assert.equal(totalDamage({ damage: 9999999 }), 10000000); // spec cap of 10,000,000
});

test('applyDamage never goes below zero', () => {
  assert.equal(applyDamage(100, 30), 70);
  assert.equal(applyDamage(5, 9999), 0);
});

test('isDead at or below zero', () => {
  assert.equal(isDead(1), false);
  assert.equal(isDead(0), true);
  assert.equal(isDead(-3), true);
});
