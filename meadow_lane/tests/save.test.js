import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serialize, deserialize, loadSave, writeSave, clearSave, SAVE_VERSION } from '../src/save.js';
import { GameState } from '../src/gameState.js';
import { CONFIG } from '../src/config.js';

const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();

// Minimal localStorage stand-in.
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

function sampleGame() {
  const g = new GameState({ seed: 42, nowMs: at(2026, 8, 12, 10, 0) });
  g.player.x = 3.5;
  g.player.z = -7.25;
  g.player.yaw = 1.25;
  g.bells = 4800;
  return g;
}

test('serialize captures the persistent fields', () => {
  const data = serialize(sampleGame());
  assert.equal(data.version, SAVE_VERSION);
  assert.equal(data.seed, 42);
  assert.equal(data.bells, 4800);
  assert.deepEqual(data.player, { x: 3.5, z: -7.25, yaw: 1.25 });
  assert.equal(data.lastDayKey, '2026-08-12');
});

test('serialize -> deserialize round-trips exactly', () => {
  const data = serialize(sampleGame());
  assert.deepEqual(deserialize(JSON.parse(JSON.stringify(data))), data);
});

test('deserialize rejects junk', () => {
  assert.equal(deserialize(null), null);
  assert.equal(deserialize(undefined), null);
  assert.equal(deserialize('a string'), null);
  assert.equal(deserialize(12), null);
});

test('deserialize rejects a version it does not understand', () => {
  const data = serialize(sampleGame());
  assert.equal(deserialize({ ...data, version: SAVE_VERSION + 1 }), null);
  assert.equal(deserialize({ ...data, version: undefined }), null);
});

test('deserialize repairs missing or non-finite fields', () => {
  const patched = deserialize({ version: SAVE_VERSION });
  assert.equal(patched.seed, 1);
  assert.equal(patched.bells, 0);
  assert.equal(patched.player.x, CONFIG.world.spawn.x);
  assert.equal(patched.lastDayKey, null);

  const nan = deserialize({ version: SAVE_VERSION, bells: NaN, player: { x: Infinity } });
  assert.equal(nan.bells, 0);
  assert.equal(nan.player.x, CONFIG.world.spawn.x);
});

test('deserialize never yields negative or fractional bells', () => {
  assert.equal(deserialize({ version: SAVE_VERSION, bells: -50 }).bells, 0);
  assert.equal(deserialize({ version: SAVE_VERSION, bells: 10.9 }).bells, 10);
});

test('writeSave then loadSave brings the village back', () => {
  const storage = fakeStorage();
  const game = sampleGame();
  assert.equal(writeSave(storage, game), true);

  const loaded = loadSave(storage);
  assert.equal(loaded.seed, 42);
  assert.equal(loaded.bells, 4800);
  assert.equal(loaded.player.x, 3.5);
});

test('loadSave returns null when nothing is stored', () => {
  assert.equal(loadSave(fakeStorage()), null);
});

test('loadSave survives corrupt JSON', () => {
  const storage = fakeStorage({ [CONFIG.save.key]: '{not json' });
  assert.equal(loadSave(storage), null);
});

test('loadSave survives storage that throws', () => {
  const hostile = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('SecurityError'); },
    removeItem() { throw new Error('SecurityError'); },
  };
  assert.equal(loadSave(hostile), null);
  assert.equal(writeSave(hostile, sampleGame()), false);
  assert.equal(clearSave(hostile), false);
});

test('storage helpers are safe with no storage at all', () => {
  assert.equal(loadSave(null), null);
  assert.equal(writeSave(null, sampleGame()), false);
});

test('clearSave removes the entry', () => {
  const storage = fakeStorage();
  writeSave(storage, sampleGame());
  assert.equal(clearSave(storage), true);
  assert.equal(loadSave(storage), null);
});
