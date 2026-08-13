import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clamp01, lerp, approach, easeOutCubic, easeInOutSine, easeOutBack,
  sway, bob, breathe,
  createAnim, stepAnim,
  castArmAngle, netSwingAngle, reelAngle, celebration, greetHop,
  createBlink, updateBlink,
  createParticle, stepParticle, stepParticles, particleFade, burst,
} from '../src/anim.js';

// A deterministic stand-in for Math.random.
function seqRand(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

test('clamp01 pins to the unit range', () => {
  assert.equal(clamp01(-3), 0);
  assert.equal(clamp01(0.4), 0.4);
  assert.equal(clamp01(9), 1);
});

test('lerp interpolates and clamps', () => {
  assert.equal(lerp(0, 10, 0.5), 5);
  assert.equal(lerp(0, 10, -1), 0);
  assert.equal(lerp(0, 10, 2), 10);
});

test('approach moves toward the target without overshooting', () => {
  let v = 0;
  for (let i = 0; i < 200; i++) v = approach(v, 10, 6, 1 / 60);
  assert.ok(Math.abs(v - 10) < 0.01, `ended at ${v}`);
  // A huge dt must not fly past the target.
  assert.equal(approach(0, 10, 6, 100), 10);
});

test('easings run from 0 to 1', () => {
  for (const ease of [easeOutCubic, easeInOutSine, easeOutBack]) {
    assert.ok(Math.abs(ease(0)) < 1e-9, `${ease.name} starts at 0`);
    assert.ok(Math.abs(ease(1) - 1) < 1e-9, `${ease.name} ends at 1`);
  }
});

test('easeOutBack overshoots before settling, which is the point of it', () => {
  let peak = 0;
  for (let t = 0; t <= 1; t += 0.01) peak = Math.max(peak, easeOutBack(t));
  assert.ok(peak > 1, 'should overshoot past 1');
});

test('sway swings both ways and stays within its amount', () => {
  let min = Infinity;
  let max = -Infinity;
  for (let t = 0; t < 20; t += 0.01) {
    const v = sway(t, 0, 0.4, 2);
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  assert.ok(max <= 0.4 + 1e-9 && min >= -0.4 - 1e-9, 'bounded by amount');
  assert.ok(max > 0.39 && min < -0.39, 'uses the full range');
});

test('bob never dips below the rest position', () => {
  for (let t = 0; t < 20; t += 0.01) {
    const v = bob(t, 0.5, 0.3, 3);
    assert.ok(v >= 0 && v <= 0.3 + 1e-9, `bob returned ${v}`);
  }
});

test('breathe hovers just above 1', () => {
  for (let t = 0; t < 20; t += 0.01) {
    const v = breathe(t, 0, 0.04);
    assert.ok(v >= 1 - 1e-9 && v <= 1.04 + 1e-9, `breathe returned ${v}`);
  }
});

test('phase offsets stop everything moving in lockstep', () => {
  assert.notEqual(sway(1, 0, 1, 1), sway(1, 1.3, 1, 1));
});

test('stepAnim runs to completion exactly once', () => {
  const anim = createAnim(0.5);
  assert.equal(anim.done, false);
  let progress = 0;
  for (let i = 0; i < 40; i++) progress = stepAnim(anim, 1 / 60);
  assert.equal(anim.done, true);
  assert.equal(progress, 1);
  assert.ok(anim.t <= anim.duration, 'never runs past its duration');
});

test('stepAnim clamps a single oversized frame', () => {
  const anim = createAnim(0.5);
  assert.equal(stepAnim(anim, 10), 1);
  assert.equal(anim.done, true);
});

test('stepAnim on a finished or missing animation is harmless', () => {
  const anim = createAnim(0.2);
  stepAnim(anim, 1);
  assert.equal(stepAnim(anim, 1), 1);
  assert.equal(stepAnim(null, 1), 1);
});

test('a zero-length animation is instantly complete', () => {
  const anim = createAnim(0);
  assert.equal(stepAnim(anim, 0.016), 1);
  assert.equal(anim.done, true);
});

test('the cast winds back before it whips forward', () => {
  assert.equal(castArmAngle(0), 0);
  assert.ok(castArmAngle(0.3) < -0.5, 'arm is back over the shoulder');
  assert.ok(castArmAngle(0.55) > 0.5, 'then thrown forward');
  const settled = castArmAngle(1);
  assert.ok(settled > 0 && settled < 0.5, `settles holding the rod out (${settled})`);
});

test('the net sweeps up, across, and back to rest', () => {
  assert.equal(netSwingAngle(0), 0);
  assert.ok(netSwingAngle(0.25) < -1, 'raised');
  assert.ok(netSwingAngle(0.5) > 1, 'swung through');
  assert.ok(Math.abs(netSwingAngle(1)) < 1e-9, 'back to rest');
});

test('every pose curve stays in a sane range', () => {
  for (let p = 0; p <= 1; p += 0.01) {
    for (const fn of [castArmAngle, netSwingAngle, reelAngle, greetHop]) {
      const v = fn(p);
      assert.ok(Number.isFinite(v) && Math.abs(v) < 4, `${fn.name}(${p}) = ${v}`);
    }
  }
});

test('pose curves clamp outside 0..1 rather than flying off', () => {
  assert.equal(castArmAngle(-5), castArmAngle(0));
  assert.equal(netSwingAngle(9), netSwingAngle(1));
  assert.equal(greetHop(-1), greetHop(0));
});

test('the reel tug starts and ends at rest', () => {
  assert.ok(Math.abs(reelAngle(0)) < 1e-9);
  assert.ok(Math.abs(reelAngle(1)) < 1e-9);
  let peak = 0;
  for (let p = 0; p <= 1; p += 0.01) peak = Math.max(peak, Math.abs(reelAngle(p)));
  assert.ok(peak > 0.2, 'there is an actual tug in the middle');
});

test('the celebration raises arms, lifts the item, and hops', () => {
  const start = celebration(0);
  const mid = celebration(0.4);
  assert.ok(mid.armAngle < start.armAngle, 'arms go up');
  assert.ok(mid.itemHeight > start.itemHeight, 'item rises overhead');
  assert.ok(celebration(0.25).hop > 0, 'there is a hop');
  assert.ok(Math.abs(celebration(0).hop) < 1e-9, 'starting on the ground');
});

test('the celebration fades the item out at the end', () => {
  assert.equal(celebration(0.5).scale, 1);
  assert.ok(celebration(1).scale < 0.02, 'gone by the end');
});

test('greetHop leaves and returns to the ground', () => {
  assert.ok(Math.abs(greetHop(0)) < 1e-9);
  assert.ok(Math.abs(greetHop(1)) < 1e-9);
  assert.ok(greetHop(0.5) > 0.3);
});

test('blinking shuts the eyes briefly and rarely', () => {
  const blink = createBlink(() => 0.5);
  const rand = () => 0.5;
  let closedFrames = 0;
  let frames = 0;
  for (let i = 0; i < 60 * 60; i++) { // one minute at 60fps
    frames++;
    if (updateBlink(blink, 1 / 60, rand) < 0.5) closedFrames++;
  }
  assert.ok(closedFrames > 0, 'the eyes do close');
  assert.ok(closedFrames / frames < 0.08, `eyes shut ${((closedFrames / frames) * 100).toFixed(1)}% of the time`);
});

test('blink returns a usable eye scale at all times', () => {
  const blink = createBlink(() => 0);
  for (let i = 0; i < 2000; i++) {
    const s = updateBlink(blink, 1 / 60, () => 0);
    assert.ok(s > 0 && s <= 1, `eye scale ${s}`);
  }
});

test('createBlink staggers characters so they do not blink in unison', () => {
  const a = createBlink(seqRand([0.1]));
  const b = createBlink(seqRand([0.9]));
  assert.notEqual(a.timer, b.timer);
});

test('a particle falls, ages, and eventually dies', () => {
  const p = createParticle(0, 2, 0, { vy: 1, life: 0.5 });
  let alive = true;
  let steps = 0;
  while (alive && steps < 1000) { alive = stepParticle(p, 1 / 60); steps++; }
  assert.equal(alive, false, 'expires');
  assert.ok(p.vy < 1, 'gravity pulled it down');
});

test('drag slows horizontal motion without reversing it', () => {
  const p = createParticle(0, 1, 0, { vx: 4, drag: 6, life: 99, gravity: 0 });
  for (let i = 0; i < 120; i++) stepParticle(p, 1 / 60);
  assert.ok(p.vx > 0 && p.vx < 4, `vx ended at ${p.vx}`);
});

test('stepParticles drops the dead and keeps the living', () => {
  const list = [
    createParticle(0, 0, 0, { life: 0.01 }),
    createParticle(0, 0, 0, { life: 5 }),
    createParticle(0, 0, 0, { life: 0.01 }),
  ];
  stepParticles(list, 1 / 30);
  assert.equal(list.length, 1);
  assert.ok(list[0].life > 0);
});

test('stepParticles copes with an empty list', () => {
  const list = [];
  assert.equal(stepParticles(list, 0.016).length, 0);
});

test('particleFade runs from 1 down to 0', () => {
  const p = createParticle(0, 0, 0, { life: 1 });
  assert.equal(particleFade(p), 1);
  stepParticle(p, 0.5);
  assert.ok(Math.abs(particleFade(p) - 0.5) < 1e-9);
});

test('burst throws particles outward in every direction', () => {
  const parts = burst(0, 0, 0, 12, { speed: 2, lift: 2 }, seqRand([0.5]));
  assert.equal(parts.length, 12);
  assert.ok(parts.every((p) => p.vy > 0), 'all thrown upward');
  // Spread across the compass rather than all going one way.
  assert.ok(parts.some((p) => p.vx > 0.2) && parts.some((p) => p.vx < -0.2));
  assert.ok(parts.some((p) => p.vz > 0.2) && parts.some((p) => p.vz < -0.2));
});

test('burst particles start where they were spawned', () => {
  const parts = burst(3, 1, -2, 5, {}, seqRand([0.5]));
  for (const p of parts) {
    assert.deepEqual([p.x, p.y, p.z], [3, 1, -2]);
  }
});
