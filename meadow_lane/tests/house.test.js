import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createHouse, roomSize, maxTier, upgradeCost, snap, inRoom, isFree, canPlace, footprint,
  placeItem, removeItem, furnitureNear, takeLoan, payDebt,
  serializeHouse, deserializeHouse,
} from '../src/house.js';
import { CONFIG } from '../src/config.js';

test('a new house is an empty starter room with no debt', () => {
  const h = createHouse();
  assert.equal(h.tier, 0);
  assert.equal(h.debt, 0);
  assert.equal(h.furniture.length, 0);
  assert.equal(roomSize(0), CONFIG.house.roomSizes[0]);
});

test('roomSize grows with tier and clamps at the ends', () => {
  assert.ok(roomSize(1) > roomSize(0));
  assert.equal(roomSize(99), roomSize(maxTier()));
  assert.equal(roomSize(-5), roomSize(0));
});

test('snap rounds onto the placement grid', () => {
  const g = CONFIG.house.placeGrid;
  assert.equal(snap(0), 0);
  assert.equal(snap(g), g);
  assert.equal(snap(g * 0.4), 0, 'just under half a square rounds down');
  assert.equal(snap(g * 0.6), g, 'just over half rounds up');
  assert.equal(snap(-g * 0.6), -g);
  // Whatever it returns is always exactly on the grid.
  for (const v of [0.3, 1.1, 2.7, -3.9, 5.2]) {
    assert.ok(Math.abs(snap(v) / g - Math.round(snap(v) / g)) < 1e-9, `${v} -> ${snap(v)}`);
  }
});

test('inRoom keeps furniture a full footprint off the walls', () => {
  const h = createHouse();
  const half = roomSize(0) / 2;
  const edge = half - footprint(); // the last legal centre position
  assert.equal(inRoom(h, 0, 0), true);
  assert.equal(inRoom(h, half, 0), false, 'right on the wall is out');
  assert.equal(inRoom(h, edge, 0), true, 'flush against it is fine');
  assert.equal(inRoom(h, edge + 0.01, 0), false, 'a hair further pokes through');
  assert.equal(inRoom(h, 0, -edge), true);
});

test('placing furniture snaps it and records it', () => {
  const h = createHouse();
  const g = CONFIG.house.placeGrid;
  const placed = placeItem(h, 'cosy_bed', g * 0.9, -g * 0.6);
  assert.ok(placed);
  assert.equal(placed.x, g, 'snapped onto the grid');
  assert.equal(placed.z, -g);
  assert.equal(h.furniture.length, 1);
});

test('you can pick straight back up what you just put down', () => {
  // Snapping moves a piece off the exact spot you were standing, so pick-up
  // reach has to cover the worst case: half a grid square on both axes.
  const h = createHouse();
  const g = CONFIG.house.placeGrid;
  for (const [dx, dz] of [[0, 0], [0.49, 0.49], [-0.49, 0.49], [0.49, -0.49]]) {
    h.furniture.length = 0;
    const standX = dx * g;
    const standZ = dz * g;
    assert.ok(placeItem(h, 'globe', standX, standZ), `placed from ${standX},${standZ}`);
    assert.ok(furnitureNear(h, standX, standZ), `and reachable from ${standX},${standZ}`);
  }
});

test('placing an unknown item fails', () => {
  const h = createHouse();
  assert.equal(placeItem(h, 'not_furniture', 0, 0), null);
  assert.equal(h.furniture.length, 0);
});

test('two pieces cannot share a square', () => {
  const h = createHouse();
  placeItem(h, 'cosy_bed', 0, 0);
  assert.equal(isFree(h, 0, 0), false);
  assert.equal(placeItem(h, 'globe', 0, 0), null);
  assert.equal(h.furniture.length, 1);
  assert.ok(placeItem(h, 'globe', 1, 0), 'the next square over is fine');
});

test('furniture cannot be placed outside the room', () => {
  const h = createHouse();
  assert.equal(placeItem(h, 'globe', 99, 99), null);
});

test('the room has a furniture limit', () => {
  const h = createHouse();
  h.tier = maxTier(); // biggest room, so space is not the limit
  let placed = 0;
  const half = Math.floor(roomSize(h.tier) / 2);
  for (let x = -half; x <= half; x++) {
    for (let z = -half; z <= half; z++) {
      if (placeItem(h, 'globe', x, z)) placed++;
    }
  }
  assert.equal(placed, CONFIG.house.maxFurniture);
});

test('removing furniture hands the item back', () => {
  const h = createHouse();
  const placed = placeItem(h, 'cosy_bed', 0, 0);
  assert.equal(removeItem(h, placed.id), 'cosy_bed');
  assert.equal(h.furniture.length, 0);
  assert.equal(removeItem(h, placed.id), null, 'already gone');
});

test('furnitureNear finds what you are standing on', () => {
  const h = createHouse();
  const placed = placeItem(h, 'globe', 2, 0);
  assert.equal(furnitureNear(h, 2.2, 0)?.id, placed.id);
  assert.equal(furnitureNear(h, -3, 0), null);
});

test('canPlace lets a piece move onto its own square', () => {
  const h = createHouse();
  const placed = placeItem(h, 'globe', 1, 1);
  assert.equal(canPlace(h, 1, 1), false, 'blocked for anything else');
  assert.equal(canPlace(h, 1, 1, placed.id), true, 'but not for itself');
});

test('upgradeCost walks the loan ladder and ends at zero', () => {
  assert.equal(upgradeCost(0), CONFIG.house.loans[1]);
  assert.equal(upgradeCost(maxTier()), 0, 'nothing left to buy');
});

test('taking a loan grows the room and records the debt', () => {
  const h = createHouse();
  const cost = upgradeCost(0);
  const before = roomSize(h.tier);
  const result = takeLoan(h);
  assert.equal(result.debt, cost);
  assert.equal(h.tier, 1);
  assert.ok(roomSize(h.tier) > before);
});

test('you cannot take a second loan while one is outstanding', () => {
  const h = createHouse();
  takeLoan(h);
  assert.equal(takeLoan(h).error, 'owing');
  assert.equal(h.tier, 1, 'room did not grow again');
});

test('you cannot borrow past the biggest house', () => {
  const h = createHouse();
  h.tier = maxTier();
  assert.equal(takeLoan(h).error, 'maxed');
});

test('paying the debt down never overpays', () => {
  const h = createHouse();
  takeLoan(h);
  const owed = h.debt;

  const partial = payDebt(h, 100000, 500);
  assert.equal(partial.paid, 500);
  assert.equal(h.debt, owed - 500);

  // Offering far more than is owed only pays what's left.
  const rest = payDebt(h, 100000, 999999);
  assert.equal(rest.paid, owed - 500);
  assert.equal(h.debt, 0);
});

test('paying is capped by what you are carrying', () => {
  const h = createHouse();
  takeLoan(h);
  const result = payDebt(h, 300, 10000);
  assert.equal(result.paid, 300, 'cannot pay with bells you do not have');
  assert.equal(result.bells, 0);
});

test('paying with nothing owed, or nothing to pay with, fails cleanly', () => {
  const h = createHouse();
  assert.equal(payDebt(h, 1000, 100).error, 'nothing_owed');
  takeLoan(h);
  assert.equal(payDebt(h, 0, 100).error, 'poor');
});

test('the house round-trips through a save', () => {
  const h = createHouse();
  takeLoan(h);
  placeItem(h, 'cosy_bed', 1, 1);
  placeItem(h, 'globe', -2, 0);
  payDebt(h, 99999, 800);

  const restored = deserializeHouse(serializeHouse(h));
  assert.equal(restored.tier, h.tier);
  assert.equal(restored.debt, h.debt);
  assert.equal(restored.furniture.length, 2);
  assert.deepEqual(
    restored.furniture.map((f) => [f.itemId, f.x, f.z]),
    h.furniture.map((f) => [f.itemId, f.x, f.z])
  );
});

test('a save with junk furniture drops just the bad entries', () => {
  const restored = deserializeHouse({
    tier: 0,
    debt: 0,
    furniture: [
      { itemId: 'globe', x: 1, z: 1 },
      { itemId: 'not_a_thing', x: 2, z: 2 },
      { itemId: 'cosy_bed', x: 999, z: 999 }, // outside the room
      { itemId: 'globe', x: 1, z: 1 }, // duplicate square
    ],
  });
  assert.equal(restored.furniture.length, 1);
  assert.equal(restored.furniture[0].itemId, 'globe');
});

test('deserializing junk yields a fresh house', () => {
  assert.equal(deserializeHouse(null).tier, 0);
  assert.equal(deserializeHouse('nonsense').furniture.length, 0);
  assert.equal(deserializeHouse({ tier: 99, debt: -5 }).tier, maxTier());
  assert.equal(deserializeHouse({ tier: 0, debt: -5 }).debt, 0);
});
