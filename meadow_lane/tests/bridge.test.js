import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateWorld, resolveMovement, isWater } from '../src/world.js';
import { CONFIG } from '../src/config.js';

const R = CONFIG.player.radius;
const moveDist = (w, x, z) => {
  const m = resolveMovement(w, x, z, R);
  return Math.hypot(m.x - x, m.z - z);
};

test('the world carries the configured bridges', () => {
  const w = generateWorld(1);
  assert.equal(w.bridges.length, CONFIG.world.bridges.length);
  assert.ok(w.bridges.length >= 1);
});

test('the bridge really does span the river', () => {
  const w = generateWorld(1);
  const b = w.bridges[0];
  assert.equal(isWater(w, b.x, b.z), true, 'the middle of the bridge sits over water');
});

test('you can walk across the river on the bridge', () => {
  const w = generateWorld(1);
  const b = w.bridges[0];
  // Every point along the bridge that lies over water stays put — no push-out.
  for (let t = -0.35; t <= 0.351; t += 0.1) {
    const z = b.z + t * b.d;
    if (!isWater(w, b.x, z)) continue;
    assert.ok(moveDist(w, b.x, z) < 0.02, `should be walkable over water at z=${z.toFixed(1)}`);
  }
});

test('the river still blocks you where there is no bridge', () => {
  const w = generateWorld(1);
  const reach = w.water.river[1]; // the east-west reach
  const x = reach.x - reach.w / 2 + 1; // far west end, nowhere near the bridge
  assert.equal(isWater(w, x, reach.z), true);
  assert.ok(moveDist(w, x, reach.z) > 0.1, 'off the bridge, the water pushes you out');
});

test('the bridge lands you on Tuck the frog\'s side of the river', () => {
  const w = generateWorld(1);
  const b = w.bridges[0];
  const tuck = CONFIG.world.plots.find((p) => p.id === 'h_tuck');
  assert.ok(tuck && tuck.name.includes('Tuck'), 'Tuck the frog exists');
  // The north end of the bridge is dry ground, on the same (north) bank as Tuck.
  const northZ = b.z - b.d / 2 - 0.5;
  assert.equal(isWater(w, b.x, northZ), false, 'the north end is dry land');
  assert.ok(northZ > tuck.z, 'the far end is on Tuck\'s bank, between the river and his house');
});
