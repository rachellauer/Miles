import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickLine, friendshipNote } from '../src/dialogue.js';
import { makeRng } from '../src/rng.js';
import { CONFIG } from '../src/config.js';

const clock = { phase: 'day', season: 'summer' };
const villager = (over = {}) => ({ name: 'Maple', personality: 'cheerful', friendship: 0, ...over });

test('pickLine always returns a non-empty line', () => {
  const rng = makeRng(1);
  for (let i = 0; i < 400; i++) {
    const line = pickLine(villager(), clock, rng);
    assert.equal(typeof line, 'string');
    assert.ok(line.length > 0);
  }
});

test('every personality in the roster has dialogue at every tier', () => {
  const rng = makeRng(2);
  for (const entry of CONFIG.villager.roster) {
    for (const friendship of [0, 6, 15]) {
      const v = villager({ personality: entry.personality, friendship, name: entry.name });
      for (let i = 0; i < 60; i++) {
        const line = pickLine(v, clock, rng);
        assert.ok(line && line.length > 0, `${entry.personality} at friendship ${friendship}`);
      }
    }
  }
});

test('every phase and season has flavour lines', () => {
  const rng = makeRng(3);
  for (const phase of ['dawn', 'day', 'dusk', 'night']) {
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      for (let i = 0; i < 40; i++) {
        const line = pickLine(villager(), { phase, season }, rng);
        assert.ok(line && line.length > 0, `${phase}/${season}`);
      }
    }
  }
});

test('an unknown phase or season still yields a line', () => {
  const rng = makeRng(4);
  for (let i = 0; i < 80; i++) {
    const line = pickLine(villager(), { phase: 'eclipse', season: 'monsoon' }, rng);
    assert.ok(line && line.length > 0);
  }
});

test('an unknown personality falls back rather than crashing', () => {
  const rng = makeRng(5);
  const line = pickLine(villager({ personality: 'mysterious' }), clock, rng);
  assert.ok(line && line.length > 0);
});

test('close friends eventually say warmer things than strangers', () => {
  const seen = (friendship) => {
    const rng = makeRng(7);
    const out = new Set();
    const v = villager({ friendship });
    for (let i = 0; i < 300; i++) out.add(pickLine(v, clock, rng));
    return out;
  };
  const strangerLines = seen(0);
  const closeLines = seen(CONFIG.villager.maxFriendship);
  // Flavour lines are shared, but the greeting pools must differ by tier.
  assert.notDeepEqual([...strangerLines].sort(), [...closeLines].sort());
});

test('the same rng stream reproduces the same conversation', () => {
  const a = pickLine(villager(), clock, makeRng(42));
  const b = pickLine(villager(), clock, makeRng(42));
  assert.equal(a, b);
});

test('friendshipNote reflects the tier', () => {
  assert.match(friendshipNote(villager({ friendship: 0 })), /getting to know/);
  assert.match(friendshipNote(villager({ friendship: 6 })), /warming/);
  assert.match(friendshipNote(villager({ friendship: 15 })), /delighted/);
  assert.match(friendshipNote(villager({ friendship: 0 })), /Maple/);
});
