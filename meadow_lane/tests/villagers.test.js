import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createVillagers,
  updateVillager,
  updateVillagers,
  nearestVillager,
  greet,
  friendshipTier,
  hearts,
  isBedtime,
} from '../src/villagers.js';
import { generateWorld, isWater } from '../src/world.js';
import { makeRng } from '../src/rng.js';
import { pointInBox } from '../src/physics.js';
import { CONFIG } from '../src/config.js';

const world = generateWorld(1);
const dayClock = { hour: 12, phase: 'day', season: 'summer', dayKey: '2026-08-12' };
const nightClock = { hour: 23, phase: 'night', season: 'summer', dayKey: '2026-08-12' };

test('every villager in the roster gets built at their own house', () => {
  const vs = createVillagers(world);
  assert.equal(vs.length, CONFIG.villager.roster.length);
  for (const v of vs) {
    const home = world.buildings.find((b) => b.id === v.homeId);
    assert.ok(home, `${v.id} has a house`);
    assert.equal(v.x, home.door.x);
    assert.equal(v.z, home.door.z);
    assert.equal(v.friendship, 0);
    assert.equal(v.lastGreetDay, null);
  }
});

test('villager ids are unique and each has their own house', () => {
  const vs = createVillagers(world);
  assert.equal(new Set(vs.map((v) => v.id)).size, vs.length);
  assert.equal(new Set(vs.map((v) => v.homeId)).size, vs.length);
});

test('isBedtime covers the overnight window', () => {
  assert.equal(isBedtime(22), true);
  assert.equal(isBedtime(2), true);
  assert.equal(isBedtime(6), true);
  assert.equal(isBedtime(12), false);
  assert.equal(isBedtime(20), false);
});

test('villagers wander during the day', () => {
  const rng = makeRng(5);
  const [v] = createVillagers(world);
  const start = { x: v.x, z: v.z };
  for (let i = 0; i < 600; i++) updateVillager(v, world, dayClock, rng, 1 / 30);
  assert.ok(Math.hypot(v.x - start.x, v.z - start.z) > 1, 'actually went somewhere');
});

test('wandering never strays far from home', () => {
  const rng = makeRng(9);
  const [v] = createVillagers(world);
  for (let i = 0; i < 2000; i++) {
    updateVillager(v, world, dayClock, rng, 1 / 30);
    const d = Math.hypot(v.x - v.home.x, v.z - v.home.z);
    assert.ok(d <= CONFIG.villager.wanderRadius + 2, `strayed ${d.toFixed(1)} from home`);
  }
});

test('wandering never walks into water or through walls', () => {
  const rng = makeRng(11);
  const vs = createVillagers(world);
  for (let i = 0; i < 1200; i++) {
    updateVillagers(vs, world, dayClock, rng, 1 / 30);
    for (const v of vs) {
      assert.equal(isWater(world, v.x, v.z), false, `${v.id} waded into the water`);
      for (const b of world.buildings) {
        assert.equal(pointInBox(v.x, v.z, b.box), false, `${v.id} walked inside ${b.id}`);
      }
    }
  }
});

test('villagers go indoors at night and come back out in the morning', () => {
  const rng = makeRng(3);
  const [v] = createVillagers(world);
  for (let i = 0; i < 900; i++) updateVillager(v, world, nightClock, rng, 1 / 30);
  assert.equal(v.state, 'inside');
  assert.equal(v.moving, false);

  updateVillager(v, world, dayClock, rng, 1 / 30);
  assert.notEqual(v.state, 'inside', 'back out for the day');
});

test('a villager who is inside cannot be talked to', () => {
  const vs = createVillagers(world);
  const v = vs[0];
  v.state = 'inside';
  assert.equal(nearestVillager(vs, v.x, v.z), null);
  v.state = 'idle';
  assert.equal(nearestVillager(vs, v.x, v.z)?.id, v.id);
});

test('nearestVillager picks the closest one in range', () => {
  const vs = createVillagers(world);
  vs[0].x = 0; vs[0].z = 0; vs[0].state = 'idle';
  vs[1].x = 1; vs[1].z = 0; vs[1].state = 'idle';
  assert.equal(nearestVillager(vs, 1.2, 0)?.id, vs[1].id);
});

test('nearestVillager returns null when nobody is close', () => {
  const vs = createVillagers(world);
  assert.equal(nearestVillager(vs, 0, 0, 0.5), null);
});

test('greeting raises friendship only once a day', () => {
  const [v] = createVillagers(world);
  assert.equal(greet(v, '2026-08-12'), true);
  assert.equal(v.friendship, 1);
  assert.equal(greet(v, '2026-08-12'), false, 'no farming hearts by mashing E');
  assert.equal(v.friendship, 1);
  assert.equal(greet(v, '2026-08-13'), true);
  assert.equal(v.friendship, 2);
});

test('friendship caps out', () => {
  const [v] = createVillagers(world);
  for (let d = 0; d < 100; d++) greet(v, `day-${d}`);
  assert.equal(v.friendship, CONFIG.villager.maxFriendship);
});

test('friendshipTier climbs with friendship', () => {
  assert.equal(friendshipTier(0), 'new');
  assert.equal(friendshipTier(4), 'new');
  assert.equal(friendshipTier(5), 'friendly');
  assert.equal(friendshipTier(11), 'friendly');
  assert.equal(friendshipTier(12), 'close');
});

test('hearts stay within 0..5', () => {
  assert.equal(hearts(0), 0);
  assert.equal(hearts(CONFIG.villager.maxFriendship), 5);
  for (let f = 0; f <= CONFIG.villager.maxFriendship; f++) {
    const h = hearts(f);
    assert.ok(h >= 0 && h <= 5, `friendship ${f} -> ${h}`);
  }
});
