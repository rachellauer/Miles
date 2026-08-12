import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalog, availableItems, buyItem, isEquipped } from '../src/shop.js';
import { totalDamage } from '../src/combat.js';
import { createPlayer } from '../src/entities.js';
import { CONFIG } from '../src/config.js';

test('every item costs 1..50 coins', () => {
  for (const it of catalog()) {
    assert.ok(it.price >= 1 && it.price <= 50, `${it.id} price ${it.price}`);
  }
});

test('weapon damage ranges from 10 up to the Chicken Nuke', () => {
  const items = catalog();
  for (const it of items) assert.ok(it.damage >= 10, `${it.id} dmg ${it.damage}`);
  assert.equal(Math.min(...items.map((i) => i.damage)), 10);
  const nuke = items.find((i) => i.id === 'chicken_nuke');
  assert.ok(nuke, 'Chicken Nuke exists');
  // must keep the boss beatable in a sane number of nuke shots
  assert.ok(CONFIG.boss.hp / nuke.damage <= 30, 'the nuke can down a boss within ~30 shots');
  assert.equal(Math.max(...items.map((i) => i.damage)), nuke.damage, 'nuke is the strongest');
});

test('catalog covers swords, guns, wands and staffs', () => {
  const kinds = new Set(catalog().map((i) => i.kind));
  ['sword', 'gun', 'wand', 'staff'].forEach((k) => assert.ok(kinds.has(k), `missing ${k}`));
});

test('magical items are fire or ice; plain weapons have no element', () => {
  for (const it of catalog()) {
    if (it.type === 'magic') assert.ok(it.element === 'fire' || it.element === 'ice', it.id);
    else assert.equal(it.element, null, it.id);
  }
});

test('availableItems unlocks by shop level', () => {
  assert.equal(availableItems(4).length, 0, 'nothing before level 5');
  const l5 = availableItems(5);
  assert.ok(l5.length > 0 && l5.every((i) => i.minLevel <= 5));
  assert.ok(availableItems(10).length > l5.length, 'more stock at level 10');
  assert.ok(availableItems(25).some((i) => i.id === 'doomstaff'), 'doomstaff at 25');
  assert.ok(!availableItems(20).some((i) => i.id === 'doomstaff'), 'not before 25');
});

test('buyItem deducts coins and equips', () => {
  const p = createPlayer(1, 'wasd');
  p.coins = 30;
  const sword = availableItems(5).find((i) => i.id === 'wood_sword');
  assert.equal(buyItem(p, sword), true);
  assert.equal(p.coins, 25); // 30 - 5
  assert.equal(p.weapon.id, 'wood_sword');
  assert.equal(isEquipped(p, sword), true);
  assert.equal(totalDamage(p.weapon), 1 + 10); // base 1 + weapon 10
});

test('buyItem refuses when unaffordable and when already equipped', () => {
  const p = createPlayer(1, 'wasd');
  p.coins = 2;
  const sword = availableItems(5).find((i) => i.id === 'wood_sword'); // price 5
  assert.equal(buyItem(p, sword), false, 'too poor');
  assert.equal(p.coins, 2);
  assert.equal(p.weapon, null);

  p.coins = 100;
  assert.equal(buyItem(p, sword), true);
  const after = p.coins;
  assert.equal(buyItem(p, sword), false, 'already equipped — no double charge');
  assert.equal(p.coins, after);
});

test('buying a fire item carries the element onto the weapon', () => {
  const p = createPlayer(1, 'wasd');
  p.coins = 50;
  const wand = availableItems(5).find((i) => i.id === 'fire_wand');
  buyItem(p, wand);
  assert.equal(p.weapon.element, 'fire');
});
