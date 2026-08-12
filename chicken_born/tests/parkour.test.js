import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeRng } from '../src/rng.js';
import {
  platformCount,
  gapForLevel,
  sizeForLevel,
  jitterForLevel,
  generateParkour,
  hazardChanceForLevel,
} from '../src/parkour.js';
import { CONFIG } from '../src/config.js';

test('difficulty is monotonic across levels', () => {
  for (let l = 1; l < 25; l++) {
    assert.ok(platformCount(l + 1) >= platformCount(l), 'platform count grows');
    assert.ok(gapForLevel(l + 1) > gapForLevel(l), 'gap grows');
    assert.ok(sizeForLevel(l + 1) <= sizeForLevel(l), 'size shrinks');
    assert.ok(jitterForLevel(l + 1) > jitterForLevel(l), 'jitter grows');
  }
});

test('platform size never drops below the floor', () => {
  for (let l = 1; l <= 100; l++) {
    assert.ok(sizeForLevel(l) >= CONFIG.parkour.minSize);
  }
});

test('every level 1..25 is clearable within the jump envelope', () => {
  // Max horizontal distance the chicken can cover while airborne.
  const airtime = (2 * CONFIG.player.jumpSpeed) / CONFIG.player.gravity;
  const maxReach = CONFIG.player.moveSpeed * airtime;
  const safe = maxReach * 0.9; // require a comfort margin
  for (let l = 1; l <= 25; l++) {
    const gap = gapForLevel(l); // forward empty space
    const lateral = 2 * jitterForLevel(l); // worst side-to-side shift
    const worstJump = Math.hypot(gap, lateral);
    assert.ok(worstJump <= safe, `level ${l}: worst jump ${worstJump.toFixed(2)} > ${safe.toFixed(2)}`);
  }
});

test('generateParkour returns the expected number of platforms', () => {
  const course = generateParkour(3, makeRng(1));
  assert.equal(course.platforms.length, platformCount(3));
});

test('start is centered and goal is the last platform', () => {
  const course = generateParkour(4, makeRng(9));
  assert.equal(course.start.x, 0);
  assert.equal(course.start, course.platforms[0]);
  assert.equal(course.goal, course.platforms[course.platforms.length - 1]);
  assert.equal(course.goal.goal, true);
});

test('platforms march forward along +Z (strictly increasing)', () => {
  const course = generateParkour(5, makeRng(3));
  for (let i = 1; i < course.platforms.length; i++) {
    assert.ok(course.platforms[i].z > course.platforms[i - 1].z);
  }
});

test('generation is deterministic for a seed', () => {
  const a = generateParkour(6, makeRng(77));
  const b = generateParkour(6, makeRng(77));
  assert.deepEqual(a.platforms, b.platforms); // includes .moving flags
  assert.deepEqual(a.axes, b.axes);
});

test('level 1 is hazard-free', () => {
  assert.equal(hazardChanceForLevel(1), 0);
  const c = generateParkour(1, makeRng(4));
  assert.equal(c.movingPlatforms.length + c.axes.length, 0);
});

test('hazard chance rises with level and is capped', () => {
  assert.ok(hazardChanceForLevel(2) > 0);
  assert.ok(hazardChanceForLevel(15) >= hazardChanceForLevel(5));
  assert.ok(hazardChanceForLevel(9999) <= CONFIG.parkour.hazardChanceMax + 1e-9);
});

test('features only sit on interior platforms, never start or goal', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const c = generateParkour(20, makeRng(seed));
    const features = [...c.movingPlatforms, ...c.axes];
    for (const h of features) {
      assert.notEqual(h.z, c.start.z, 'not on the start pad');
      assert.notEqual(h.z, c.goal.z, 'not on the goal pad');
    }
    // the start and goal pads themselves never slide
    assert.ok(!c.start.moving && !c.goal.moving);
    // no two moving platforms back-to-back
    for (let i = 1; i < c.platforms.length; i++) {
      assert.ok(!(c.platforms[i].moving && c.platforms[i - 1].moving), 'no consecutive movers');
    }
  }
});
