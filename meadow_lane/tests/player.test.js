import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlayer, movePlayer, CONTROLS } from '../src/player.js';
import { generateWorld } from '../src/world.js';
import { CONFIG } from '../src/config.js';

const world = generateWorld(1);
const keys = (...codes) => Object.fromEntries(codes.map((c) => [c, true]));

// Drop the player somewhere open so collisions don't confuse the movement math.
function openPlayer() {
  const p = createPlayer({ x: 0, z: 40, yaw: 0 });
  return p;
}

test('A and D turn in place without moving (tank controls)', () => {
  const p = openPlayer();
  const before = { x: p.x, z: p.z };
  movePlayer(world, p, keys(CONTROLS.left), 0.5);
  assert.ok(p.yaw > 0, 'A turns one way');
  assert.deepEqual({ x: p.x, z: p.z }, before, 'turning does not translate you');

  const q = openPlayer();
  movePlayer(world, q, keys(CONTROLS.right), 0.5);
  assert.ok(q.yaw < 0, 'D turns the other way');
});

test('W walks along the facing direction', () => {
  const p = openPlayer();
  p.yaw = 0; // facing +z
  movePlayer(world, p, keys(CONTROLS.fwd), 0.1);
  assert.ok(p.z > 40, 'moved forward in +z');
  assert.ok(Math.abs(p.x) < 1e-9, 'no sideways drift');
});

test('S walks backwards', () => {
  const p = openPlayer();
  p.yaw = 0;
  movePlayer(world, p, keys(CONTROLS.back), 0.1);
  assert.ok(p.z < 40, 'moved back in -z');
});

test('turning then walking heads the new way', () => {
  const p = openPlayer();
  p.yaw = Math.PI / 2; // facing +x
  movePlayer(world, p, keys(CONTROLS.fwd), 0.1);
  assert.ok(p.x > 0, 'moved along +x');
  assert.ok(Math.abs(p.z - 40) < 1e-9, 'no drift along z');
});

test('Shift makes you run', () => {
  const walk = openPlayer();
  movePlayer(world, walk, keys(CONTROLS.fwd), 0.1);
  const run = openPlayer();
  movePlayer(world, run, keys(CONTROLS.fwd, CONTROLS.run), 0.1);
  assert.ok(run.z > walk.z, 'running covers more ground');
  assert.ok(run.running === true && walk.running === false);
});

test('Shift alone does not count as running', () => {
  const p = openPlayer();
  movePlayer(world, p, keys(CONTROLS.run), 0.1);
  assert.equal(p.running, false);
  assert.equal(p.moving, false);
});

test('no input leaves you still', () => {
  const p = openPlayer();
  const before = { x: p.x, z: p.z };
  movePlayer(world, p, {}, 0.1);
  assert.deepEqual({ x: p.x, z: p.z }, before);
  assert.equal(p.speed, 0);
  assert.equal(p.moving, false);
});

test('walking into a building stops you at the wall', () => {
  const home = world.buildings.find((b) => b.kind === 'player');
  // Stand just south of the house facing north into it.
  const p = createPlayer({ x: home.x, z: home.z + home.d / 2 + 0.6, yaw: Math.PI });
  for (let i = 0; i < 60; i++) movePlayer(world, p, keys(CONTROLS.fwd), 1 / 60);
  const insideZ = Math.abs(p.z - home.z) < home.d / 2;
  const insideX = Math.abs(p.x - home.x) < home.w / 2;
  assert.equal(insideZ && insideX, false, 'never walked through the wall');
  assert.ok(p.z >= home.z + home.d / 2, 'held outside the south face');
});

test('walking at the map edge never leaves the village', () => {
  const limit = world.half - CONFIG.world.edgeMargin;
  const p = createPlayer({ x: 0, z: limit - 0.5, yaw: 0 }); // facing +z, at the edge
  for (let i = 0; i < 120; i++) movePlayer(world, p, keys(CONTROLS.fwd), 1 / 60);
  assert.ok(p.z <= limit + 1e-9, 'clamped to the boundary');
});

test('speed reports the distance actually covered', () => {
  const p = openPlayer();
  p.yaw = 0;
  movePlayer(world, p, keys(CONTROLS.fwd), 0.1);
  assert.ok(Math.abs(p.speed - CONFIG.player.moveSpeed) < 1e-6);
  assert.equal(p.moving, true);
});
