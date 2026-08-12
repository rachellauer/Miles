import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeRng, randInt, randRange } from '../src/rng.js';

test('rng is deterministic for a given seed', () => {
  const a = makeRng(42);
  const b = makeRng(42);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
});

test('rng output stays in [0,1)', () => {
  const r = makeRng(7);
  for (let i = 0; i < 1000; i++) {
    const v = r();
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('different seeds diverge', () => {
  assert.notEqual(makeRng(1)(), makeRng(2)());
});

test('randInt stays within inclusive bounds and hits both ends', () => {
  const r = makeRng(99);
  let sawMin = false;
  let sawMax = false;
  for (let i = 0; i < 5000; i++) {
    const v = randInt(r, 3, 6);
    assert.ok(v >= 3 && v <= 6);
    assert.equal(v, Math.floor(v));
    if (v === 3) sawMin = true;
    if (v === 6) sawMax = true;
  }
  assert.ok(sawMin && sawMax, 'should reach both bounds');
});

test('randRange stays within [min,max)', () => {
  const r = makeRng(5);
  for (let i = 0; i < 1000; i++) {
    const v = randRange(r, -2, 2);
    assert.ok(v >= -2 && v < 2);
  }
});
