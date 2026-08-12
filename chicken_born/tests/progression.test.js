import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/gameState.js';
import { CONFIG } from '../src/config.js';
import { monsterHp, isShopLevel } from '../src/levels.js';
import { availableItems } from '../src/shop.js';

// Drives a complete run from level 1 to the win screen, asserting the whole
// arc: HP scaling, shop cadence, the level-25 boss wave, and the win.
test('a full 25-level run reaches the win screen with correct scaling', () => {
  const g = new GameState({ seed: 11 });
  g.startGame(1);
  const p = g.players[0];

  const shopsSeen = [];
  const wavesFought = [];
  let sawBossWave = false;
  let guard = 0;

  while (g.mode !== 'win' && guard++ < 300) {
    if (g.mode === 'wave') {
      const lvl = g.level;
      wavesFought.push(lvl);
      if (lvl === CONFIG.levels.finalLevel) {
        sawBossWave = true;
        assert.ok(g.monsters.length >= CONFIG.boss.minCount && g.monsters.length <= CONFIG.boss.maxCount);
        assert.ok(g.monsters.every((m) => m.isBoss && m.hp === CONFIG.boss.hp), 'bosses at full boss hp');
      } else {
        assert.ok(
          g.monsters.every((m) => {
            const mult = CONFIG.monsterTypes[m.type].hpMult;
            return !m.isBoss && m.hp === Math.max(1, Math.round(monsterHp(lvl) * mult));
          }),
          `wave ${lvl} monster hp should follow the type multipliers`
        );
      }
      // clear the wave (slimes split, so keep killing until the arena is empty)
      let guard2 = 0;
      while (!g.isWaveCleared() && guard2++ < 300) {
        g.aliveMonsters().forEach((m) => g.damageMonster(m, m.hp + 1, p));
      }
      // advance until we leave the wave — covers the boss victory linger
      let t = 0;
      while (g.mode === 'wave' && t < 100) { g.tickWave(0.2); t += 1; }
      assert.equal(g.mode, 'parkour', `level ${lvl} should lead to parkour`);
    } else if (g.mode === 'parkour') {
      p.alive = true; // solo runner survives the course
      g.completeParkour();
    } else if (g.mode === 'shop') {
      shopsSeen.push(g.level);
      assert.ok(isShopLevel(g.level));
      assert.ok(availableItems(g.level).length > 0, `stock at level ${g.level}`);
      g.leaveShop();
    }
  }

  assert.equal(g.mode, 'win', 'reached the win screen');
  assert.equal(g.level, CONFIG.levels.finalLevel);
  assert.ok(sawBossWave, 'fought bosses on the final level');
  assert.deepEqual(shopsSeen, [5, 10, 15, 20, 25], 'shop opened every 5 levels');
  assert.deepEqual(
    wavesFought,
    Array.from({ length: 25 }, (_, i) => i + 1),
    'fought a wave on every level 1..25'
  );
  assert.ok(p.coins > 0, 'accumulated coins across the run');
});

test('monster hp climbs 1,6,11,... but the final level is bosses', () => {
  assert.equal(monsterHp(1), 1);
  assert.equal(monsterHp(2), 6);
  assert.equal(monsterHp(20), 96);
  // level 25 uses bosses (their own hp pool), not the scaled swarm hp
  assert.ok(CONFIG.boss.hp > monsterHp(24), 'bosses are far tankier than swarm monsters');
});
