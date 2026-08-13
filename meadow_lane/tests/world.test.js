import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateWorld, isWater, resolveMovement, buildingNearDoor, clearCameraDistance } from '../src/world.js';
import { pointInBox, pointInCircle } from '../src/physics.js';
import { CONFIG } from '../src/config.js';

test('the same seed regenerates the identical village', () => {
  const a = generateWorld(7);
  const b = generateWorld(7);
  assert.deepEqual(a.trees, b.trees);
  assert.deepEqual(a.rocks, b.rocks);
  assert.deepEqual(a.flowers, b.flowers);
});

test('a different seed lays out different decoration', () => {
  const a = generateWorld(1);
  const b = generateWorld(2);
  assert.notDeepEqual(a.trees, b.trees);
});

test('every building from config gets a collider and a doorstep', () => {
  const w = generateWorld(1);
  assert.equal(w.buildings.length, CONFIG.world.plots.length);
  for (const b of w.buildings) {
    assert.ok(b.box && b.box.w > 0 && b.box.d > 0, `${b.id} has a collider`);
    assert.ok(b.door.z > b.box.z, `${b.id} doorstep is on the south face`);
  }
});

test('the village has exactly one player house and one shop', () => {
  const w = generateWorld(1);
  assert.equal(w.buildings.filter((b) => b.kind === 'player').length, 1);
  assert.equal(w.buildings.filter((b) => b.kind === 'shop').length, 1);
});

test('isWater finds the pond and both river reaches', () => {
  const w = generateWorld(1);
  assert.equal(isWater(w, w.water.pond.x, w.water.pond.z), true);
  for (const r of w.water.river) {
    assert.equal(isWater(w, r.x, r.z), true, `river reach at ${r.x},${r.z}`);
  }
});

test('isWater is false on open ground', () => {
  const w = generateWorld(1);
  assert.equal(isWater(w, w.spawn.x, w.spawn.z), false, 'you never spawn in the drink');
});

test('no building overlaps water', () => {
  const w = generateWorld(1);
  for (const b of w.buildings) {
    assert.equal(isWater(w, b.x, b.z), false, `${b.id} is on dry land`);
    assert.equal(isWater(w, b.door.x, b.door.z), false, `${b.id} doorstep is on dry land`);
  }
});

test('no two buildings overlap each other', () => {
  const w = generateWorld(1);
  for (let i = 0; i < w.buildings.length; i++) {
    for (let j = i + 1; j < w.buildings.length; j++) {
      const a = w.buildings[i].box;
      const b = w.buildings[j].box;
      const apart =
        Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2;
      assert.ok(apart, `${w.buildings[i].id} overlaps ${w.buildings[j].id}`);
    }
  }
});

test('decoration never lands in water, in a building, or off the map', () => {
  const w = generateWorld(3);
  const limit = w.half - CONFIG.world.edgeMargin;
  const all = [...w.trees, ...w.rocks, ...w.flowers];
  assert.ok(all.length > 0, 'something got placed');
  for (const item of all) {
    assert.equal(isWater(w, item.x, item.z), false);
    assert.ok(Math.abs(item.x) <= limit && Math.abs(item.z) <= limit, 'inside the map');
    for (const b of w.buildings) {
      assert.equal(pointInBox(item.x, item.z, b.box), false, `not inside ${b.id}`);
    }
  }
});

test('generateWorld places close to the requested decoration counts', () => {
  const w = generateWorld(5);
  // Scatter rejects crowded spots, so allow a shortfall — but not a big one.
  assert.ok(w.trees.length > CONFIG.world.treeCount * 0.7, `got ${w.trees.length} trees`);
  assert.ok(w.rocks.length > CONFIG.world.rockCount * 0.7, `got ${w.rocks.length} rocks`);
});

test('resolveMovement keeps the player inside the map', () => {
  const w = generateWorld(1);
  const limit = w.half - CONFIG.world.edgeMargin;
  const out = resolveMovement(w, 500, -500, CONFIG.player.radius);
  assert.ok(Math.abs(out.x) <= limit && Math.abs(out.z) <= limit);
});

test('resolveMovement pushes the player out of a building', () => {
  const w = generateWorld(1);
  const home = w.buildings.find((b) => b.kind === 'player');
  const out = resolveMovement(w, home.x, home.z, CONFIG.player.radius);
  assert.equal(pointInBox(out.x, out.z, home.box), false, 'no longer inside the walls');
});

test('resolveMovement pushes the player out of the pond', () => {
  const w = generateWorld(1);
  const out = resolveMovement(w, w.water.pond.x, w.water.pond.z, CONFIG.player.radius);
  assert.equal(pointInCircle(out.x, out.z, w.water.pond), false, 'back on the bank');
});

test('resolveMovement pushes the player out of the river', () => {
  const w = generateWorld(1);
  const reach = w.water.river[0];
  const out = resolveMovement(w, reach.x, reach.z, CONFIG.player.radius);
  assert.equal(pointInBox(out.x, out.z, reach), false, 'back on the bank');
});

test('resolveMovement leaves an already-legal position alone', () => {
  const w = generateWorld(1);
  const out = resolveMovement(w, w.spawn.x, w.spawn.z, CONFIG.player.radius);
  assert.ok(Math.abs(out.x - w.spawn.x) < 1e-9 && Math.abs(out.z - w.spawn.z) < 1e-9);
});

test('buildingNearDoor finds the house you are standing outside', () => {
  const w = generateWorld(1);
  const home = w.buildings.find((b) => b.kind === 'player');
  const found = buildingNearDoor(w, home.door.x, home.door.z);
  assert.equal(found?.id, home.id);
});

test('buildingNearDoor returns null out in the open', () => {
  const w = generateWorld(1);
  assert.equal(buildingNearDoor(w, 0, 0), null);
});

// clearCameraDistance only reads `buildings` and `trees`, so these exercise the
// geometry against hand-built worlds rather than hunting for clear ground.
const emptyWorld = { buildings: [], trees: [] };
const treeAt = (x, z) => ({ buildings: [], trees: [{ x, z, r: 0.75, scale: 1 }] });

test('clearCameraDistance gives full distance over open ground', () => {
  assert.equal(clearCameraDistance(emptyWorld, 0, 0, 0, 8.5), 8.5);
});

test('clearCameraDistance pulls in when a tree is behind the player', () => {
  // Facing +z (yaw 0) swings the camera out toward -z, straight into the tree.
  const d = clearCameraDistance(treeAt(0, -6), 0, 0, 0, 8.5);
  assert.ok(d < 8.5, `camera pulled in to ${d}`);
  assert.ok(d >= 2.6, 'never closer than the minimum');
});

test('clearCameraDistance ignores a tree that is not behind you', () => {
  // Same tree, but now facing away from it — the camera swings the other way.
  assert.equal(clearCameraDistance(treeAt(0, -6), 0, 0, Math.PI, 8.5), 8.5);
});

test('clearCameraDistance never returns less than the minimum', () => {
  // A big tree the player is standing inside — the worst case. (A normal tree's
  // canopy is narrower than the minimum distance, so the camera clears it.)
  const huge = { buildings: [], trees: [{ x: 0, z: 0, r: 0.75, scale: 2 }] };
  assert.equal(clearCameraDistance(huge, 0, 0, 0, 8.5), 2.6);
});

test('clearCameraDistance keeps the camera out of rooflines', () => {
  const world = { trees: [], buildings: [{ box: { x: 0, z: -7, w: 7, d: 7 } }] };
  const d = clearCameraDistance(world, 0, 0, 0, 8.5);
  assert.ok(d < 8.5, `pulled in to ${d} rather than sitting inside the roof`);
});

test('the real village never leaves the camera stuck at the minimum on spawn', () => {
  // Regression: a tree spawning behind the player used to swallow the camera.
  for (const seed of [1, 2, 3, 7, 42, 1234]) {
    const w = generateWorld(seed);
    const d = clearCameraDistance(w, w.spawn.x, w.spawn.z, w.spawn.yaw, 8.5);
    assert.ok(d > 2.6, `seed ${seed} spawns with the camera jammed (${d})`);
  }
});

test('the player spawns within reach of their own front door', () => {
  const w = generateWorld(1);
  const found = buildingNearDoor(w, w.spawn.x, w.spawn.z);
  assert.equal(found?.kind, 'player', 'you start on your own doorstep');
});
