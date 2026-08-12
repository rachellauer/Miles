import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  pointOnPlatform,
  hasFallen,
  circleHit,
  stepProjectile,
  applyGravity,
  stepToward,
  blockOffset,
  axeHead,
  hitsBlock,
  hitsAxe,
  resolveCircleAABB,
} from '../src/physics.js';

const platform = { x: 0, z: 0, size: 2 }; // half-extent 1

test('pointOnPlatform: inside, edge, outside', () => {
  assert.equal(pointOnPlatform(0, 0, platform), true);
  assert.equal(pointOnPlatform(1, 1, platform), true); // exactly on corner
  assert.equal(pointOnPlatform(1.01, 0, platform), false);
  assert.equal(pointOnPlatform(0, -5, platform), false);
});

test('hasFallen below kill plane', () => {
  assert.equal(hasFallen(-11, -12), false);
  assert.equal(hasFallen(-12, -12), true);
  assert.equal(hasFallen(-20, -12), true);
});

test('circleHit overlap detection', () => {
  assert.equal(circleHit(0, 0, 1, 1.5, 0, 1), true); // dist 1.5 < 2
  assert.equal(circleHit(0, 0, 1, 3, 0, 1), false); // dist 3 > 2
  assert.equal(circleHit(0, 0, 0.5, 1, 0, 0.5), true); // touching exactly
});

test('stepProjectile advances and expires', () => {
  const p = { x: 0, z: 0, dx: 10, dz: 0, life: 0.15, alive: true };
  stepProjectile(p, 0.1);
  assert.ok(Math.abs(p.x - 1) < 1e-9);
  assert.equal(p.alive, true);
  stepProjectile(p, 0.1); // life now < 0
  assert.equal(p.alive, false);
});

test('applyGravity accelerates downward', () => {
  const e = { y: 10, vy: 0 };
  applyGravity(e, 1, 24);
  assert.equal(e.vy, -24);
  assert.equal(e.y, -14);
});

test('stepToward moves toward target and does not overshoot', () => {
  const m = { x: 0, z: 0 };
  stepToward(m, 10, 0, 3, 1); // speed*dt = 3
  assert.ok(Math.abs(m.x - 3) < 1e-9);
  const near = { x: 0, z: 0 };
  stepToward(near, 1, 0, 100, 1); // would overshoot; clamp to target
  assert.ok(Math.abs(near.x - 1) < 1e-9);
});

// --- parkour hazards ---
test('blockOffset stays within ±range', () => {
  for (let t = 0; t < 50; t += 0.13) {
    assert.ok(Math.abs(blockOffset(2, 1.6, 0.4, t)) <= 2 + 1e-9);
  }
});

test('axeHead swings within the pivot arc', () => {
  const axe = { x: 0, y: 0, z: 5, length: 3, pivotHeight: 4, maxAngle: 1, speed: 1, phase: 0 };
  for (let t = 0; t < 30; t += 0.1) {
    const h = axeHead(axe, t);
    assert.equal(h.z, 5, 'stays in its plane');
    assert.ok(Math.abs(h.x) <= 3 + 1e-9, 'x within length');
    // y = pivotY - cos(angle)*length, angle in [-1,1] -> cos in [cos(1),1]
    assert.ok(h.y >= 4 - 3 - 1e-9 && h.y <= 4 - 3 * Math.cos(1) + 1e-9);
  }
});

test('hitsBlock: overlap vs clear', () => {
  const block = { x: 0, z: 0, size: 1.2 }; // half 0.6
  assert.equal(hitsBlock(0, 0, 0.5, block), true);
  assert.equal(hitsBlock(1.0, 0, 0.5, block), true); // 1.0 <= 0.6+0.5
  assert.equal(hitsBlock(2.0, 0, 0.5, block), false);
});

test('hitsAxe: near the head vs high overhead', () => {
  const head = { x: 0, y: 0.3, z: 5 };
  assert.equal(hitsAxe(0, 0.9, 5, 0.5, head, 0.85), true); // close
  assert.equal(hitsAxe(0, 6, 5, 0.5, head, 0.85), false); // axe up high, safe
});

test('resolveCircleAABB pushes a circle out along the shallow axis', () => {
  const box = { x: 0, z: 0, w: 2, d: 2 }; // half-extents 1
  assert.equal(resolveCircleAABB(5, 0, 0.5, box), null, 'no overlap when clear');
  // slightly into the +x face: pushed out to x = 1 + 0.5
  const r = resolveCircleAABB(1.2, 0, 0.5, box);
  assert.ok(Math.abs(r.x - 1.5) < 1e-9 && r.z === 0);
  // deeper along z: pushed out on z
  const r2 = resolveCircleAABB(0, -1.1, 0.5, box);
  assert.ok(Math.abs(r2.z + 1.5) < 1e-9 && r2.x === 0);
});
