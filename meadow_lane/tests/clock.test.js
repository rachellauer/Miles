import assert from 'node:assert/strict';
import { test } from 'node:test';
import { phaseAt, seasonOfMonth, dayKey, formatTime, readClock, sunVector, isDark } from '../src/clock.js';

// Timestamps are built with the LOCAL-time Date constructor so the local-time
// getters inside clock.js round-trip exactly, whatever timezone this runs in.
const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();

test('phaseAt covers every hour of the day', () => {
  for (let h = 0; h < 24; h++) {
    assert.ok(['dawn', 'day', 'dusk', 'night'].includes(phaseAt(h)), `hour ${h}`);
  }
});

test('phaseAt boundaries are [start, end)', () => {
  assert.equal(phaseAt(4), 'night');
  assert.equal(phaseAt(5), 'dawn'); // dawn starts
  assert.equal(phaseAt(7), 'dawn');
  assert.equal(phaseAt(8), 'day'); // dawn ends, day starts
  assert.equal(phaseAt(16), 'day');
  assert.equal(phaseAt(17), 'dusk');
  assert.equal(phaseAt(19), 'dusk');
  assert.equal(phaseAt(20), 'night');
  assert.equal(phaseAt(23), 'night');
});

test('phaseAt night wraps past midnight', () => {
  assert.equal(phaseAt(0), 'night');
  assert.equal(phaseAt(3), 'night');
});

test('seasonOfMonth maps all twelve months', () => {
  assert.deepEqual([3, 4, 5].map(seasonOfMonth), ['spring', 'spring', 'spring']);
  assert.deepEqual([6, 7, 8].map(seasonOfMonth), ['summer', 'summer', 'summer']);
  assert.deepEqual([9, 10, 11].map(seasonOfMonth), ['autumn', 'autumn', 'autumn']);
  assert.deepEqual([12, 1, 2].map(seasonOfMonth), ['winter', 'winter', 'winter']);
});

test('dayKey is zero-padded YYYY-MM-DD', () => {
  assert.equal(dayKey(at(2026, 8, 12, 13, 45)), '2026-08-12');
  assert.equal(dayKey(at(2026, 1, 5, 0, 0)), '2026-01-05');
});

test('dayKey changes across midnight and not before', () => {
  assert.equal(dayKey(at(2026, 8, 12, 23, 59)), '2026-08-12');
  assert.equal(dayKey(at(2026, 8, 13, 0, 0)), '2026-08-13');
});

test('formatTime renders 12-hour time', () => {
  assert.equal(formatTime(0, 0), '12:00 am');
  assert.equal(formatTime(12, 0), '12:00 pm');
  assert.equal(formatTime(13, 5), '1:05 pm');
  assert.equal(formatTime(9, 30), '9:30 am');
});

test('readClock composes date, phase, and season', () => {
  const c = readClock(at(2026, 12, 25, 20, 30));
  assert.equal(c.year, 2026);
  assert.equal(c.month, 12);
  assert.equal(c.day, 25);
  assert.equal(c.hour, 20);
  assert.equal(c.minute, 30);
  assert.equal(c.phase, 'night');
  assert.equal(c.season, 'winter');
  assert.equal(c.dayKey, '2026-12-25');
  assert.equal(c.time, '8:30 pm');
});

test('readClock dayFraction runs 0 at midnight to 0.5 at noon', () => {
  assert.equal(readClock(at(2026, 6, 1, 0, 0)).dayFraction, 0);
  assert.equal(readClock(at(2026, 6, 1, 12, 0)).dayFraction, 0.5);
  assert.ok(Math.abs(readClock(at(2026, 6, 1, 18, 0)).dayFraction - 0.75) < 1e-9);
});

test('sunVector puts the sun overhead at noon and below at midnight', () => {
  assert.ok(sunVector(0.5).y > 0.99, 'noon is overhead');
  assert.ok(sunVector(0).y < -0.99, 'midnight is below the horizon');
});

test('sunVector rises in the east and sets in the west', () => {
  const dawn = sunVector(0.25); // 6am
  const dusk = sunVector(0.75); // 6pm
  assert.ok(dawn.x > 0.99, 'sun comes from +x at dawn');
  assert.ok(dusk.x < -0.99, 'sun comes from -x at dusk');
  assert.ok(Math.abs(dawn.y) < 1e-9 && Math.abs(dusk.y) < 1e-9, 'both sit on the horizon');
});

test('isDark only at night', () => {
  assert.equal(isDark(2), true);
  assert.equal(isDark(22), true);
  assert.equal(isDark(12), false);
  assert.equal(isDark(6), false);
  assert.equal(isDark(18), false);
});
