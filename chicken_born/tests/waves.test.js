import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeRng } from '../src/rng.js';
import { waveSize } from '../src/waves.js';
import { CONFIG } from '../src/config.js';

test('wave size stays within 10..50', () => {
  const r = makeRng(123);
  for (let i = 0; i < 10000; i++) {
    const n = waveSize(r);
    assert.ok(n >= CONFIG.wave.minMonsters && n <= CONFIG.wave.maxMonsters, `n=${n}`);
  }
});

test('wave size can reach both bounds', () => {
  const r = makeRng(2);
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < 20000; i++) {
    const n = waveSize(r);
    min = Math.min(min, n);
    max = Math.max(max, n);
  }
  assert.equal(min, CONFIG.wave.minMonsters);
  assert.equal(max, CONFIG.wave.maxMonsters);
});
