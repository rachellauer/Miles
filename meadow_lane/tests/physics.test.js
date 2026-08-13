import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  circleHit,
  stepToward,
  resolveCircleAABB,
  resolveCircleCircle,
  pointInBox,
  pointInCircle,
  clampToSquare,
} from '../src/physics.js';

test('circleHit detects overlap and clearance', () => {
  assert.equal(circleHit(0, 0, 1, 1.5, 0, 1), true);
  assert.equal(circleHit(0, 0, 1, 3, 0, 1), false);
  assert.equal(circleHit(0, 0, 1, 2, 0, 1), true, 'exactly touching counts');
});

test('stepToward moves by speed*dt and never overshoots', () => {
  const e = { x: 0, z: 0 };
  stepToward(e, 10, 0, 2, 1);
  assert.equal(e.x, 2);
  stepToward(e, 3, 0, 100, 1); // would overshoot
  assert.equal(e.x, 3, 'clamps to the target');
});

test('stepToward is a no-op when already there', () => {
  const e = { x: 5, z: 5 };
  stepToward(e, 5, 5, 10, 1);
  assert.deepEqual({ x: e.x, z: e.z }, { x: 5, z: 5 });
});

test('resolveCircleAABB returns null when clear', () => {
  assert.equal(resolveCircleAABB(10, 10, 0.5, { x: 0, z: 0, w: 4, d: 4 }), null);
});

test('resolveCircleAABB pushes out along the shallowest axis', () => {
  const box = { x: 0, z: 0, w: 4, d: 10 };
  // Deep in Z, shallow in X -> should be pushed out along X.
  const hit = resolveCircleAABB(1.9, 0, 0.5, box);
  assert.equal(hit.x, 2.5); // half-width 2 + radius 0.5
  assert.equal(hit.z, 0);
});

test('resolveCircleCircle pushes to the circle edge', () => {
  const hit = resolveCircleCircle(1, 0, 0.5, 0, 0, 2);
  assert.equal(hit.x, 2.5); // pushed out to radius 2 + 0.5
  assert.equal(hit.z, 0);
});

test('resolveCircleCircle handles a dead-centre overlap', () => {
  const hit = resolveCircleCircle(0, 0, 0.5, 0, 0, 2);
  assert.deepEqual(hit, { x: 2.5, z: 0 }, 'picks an arbitrary but valid direction');
});

test('resolveCircleCircle returns null when clear', () => {
  assert.equal(resolveCircleCircle(10, 0, 0.5, 0, 0, 2), null);
});

test('pointInBox and pointInCircle', () => {
  assert.equal(pointInBox(0, 0, { x: 0, z: 0, w: 4, d: 4 }), true);
  assert.equal(pointInBox(3, 0, { x: 0, z: 0, w: 4, d: 4 }), false);
  assert.equal(pointInCircle(1, 1, { x: 0, z: 0, r: 2 }), true);
  assert.equal(pointInCircle(3, 0, { x: 0, z: 0, r: 2 }), false);
});

test('clampToSquare keeps a point inside the limit', () => {
  assert.deepEqual(clampToSquare(100, -100, 10), { x: 10, z: -10 });
  assert.deepEqual(clampToSquare(3, 4, 10), { x: 3, z: 4 });
});
