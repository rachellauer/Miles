import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/gameState.js';
import { CONFIG } from '../src/config.js';
import { monsterHp } from '../src/levels.js';

function newGame(numPlayers = 1, seed = 1) {
  const g = new GameState({ seed });
  g.startGame(numPlayers);
  return g;
}

test('startGame: 1 player enters wave with a full-hp chicken', () => {
  const g = newGame(1);
  assert.equal(g.mode, 'wave');
  assert.equal(g.level, 1);
  assert.equal(g.players.length, 1);
  assert.equal(g.players[0].hp, CONFIG.player.maxHp);
  assert.equal(g.players[0].controls, 'wasd');
});

test('startGame: 2 players get wasd + arrows', () => {
  const g = newGame(2);
  assert.equal(g.players.length, 2);
  assert.deepEqual(
    g.players.map((p) => p.controls),
    ['wasd', 'arrows']
  );
});

test('wave 1 spawns 10..50 non-boss monsters', () => {
  const g = newGame(1);
  assert.ok(g.monsters.length >= 10 && g.monsters.length <= 50);
  assert.ok(g.monsters.every((m) => !m.isBoss && m.hp >= 1));
});

test('monsters come in slime / skeleton / zombie types', () => {
  const g = newGame(1);
  assert.ok(g.monsters.every((m) => ['slime', 'skeleton', 'zombie'].includes(m.type)));
  // across a big wave (sweep seeds) all three types should show up
  const kinds = new Set();
  for (let seed = 1; seed <= 10; seed++) {
    new GameState({ seed }).startGame(1).monsters.forEach((m) => kinds.add(m.type));
  }
  assert.deepEqual([...kinds].sort(), ['skeleton', 'slime', 'zombie']);
});

test('type HP multipliers: zombies tanky, skeletons frail', () => {
  const g = new GameState({ seed: 1 });
  g.startGame(1);
  g.level = 6;
  g.beginWave();
  const base = monsterHp(6);
  for (const m of g.monsters) {
    const mult = CONFIG.monsterTypes[m.type].hpMult;
    assert.equal(m.hp, Math.max(1, Math.round(base * mult)), `${m.type} hp`);
  }
  assert.ok(Math.round(base * 2) > base && Math.round(base * 0.7) < base);
});

test('a slain slime splits into two smaller slimes; skeletons/zombies do not', () => {
  const g = new GameState({ seed: 4 });
  g.startGame(1);
  const p = g.players[0];
  const slime = g.monsters.find((m) => m.type === 'slime' && m.split > 0);
  assert.ok(slime, 'found a splitting slime');
  const before = g.monsters.length;
  g.damageMonster(slime, slime.hp, p);
  assert.equal(g.monsters.length, before + CONFIG.monsterTypes.slime.split, 'spawned children');
  const kids = g.monsters.filter((m) => m.type === 'slime' && m.split === 0 && m.scale < 1);
  assert.ok(kids.length >= CONFIG.monsterTypes.slime.split);

  const other = g.monsters.find((m) => m.type !== 'slime' && !m.isBoss);
  const n = g.monsters.length;
  g.damageMonster(other, other.hp, p);
  assert.equal(g.monsters.length, n, 'non-slimes do not split');
});

test('killing a monster drops a coin to the killer', () => {
  const g = newGame(1);
  const p = g.players[0];
  const m = g.monsters[0];
  g.damageMonster(m, m.hp, p);
  assert.equal(m.alive, false);
  assert.equal(p.coins, 1);
});

test('clearing the wave transitions to parkour with a course', () => {
  const g = newGame(1);
  const p = g.players[0];
  // slimes split, so keep killing until the arena is empty
  let guard = 0;
  while (!g.isWaveCleared() && guard++ < 200) {
    g.aliveMonsters().forEach((m) => g.damageMonster(m, m.hp, p));
  }
  assert.equal(g.isWaveCleared(), true);
  g.tickWave(0.016);
  assert.equal(g.mode, 'parkour');
  assert.ok(g.parkour.platforms.length > 0);
  assert.ok(p.coins > 0); // earned coins from the kills
});

test('wave timeout despawns survivors and moves to parkour', () => {
  const g = newGame(1);
  const before = g.monsters.length;
  assert.ok(before > 0);
  g.tickWave(CONFIG.wave.durationSec + 1); // run the clock out
  assert.equal(g.mode, 'parkour');
  assert.equal(g.aliveMonsters().length, 0);
});

test('bosses are immune to the wave timeout — they must be defeated', () => {
  const g = newGame(1);
  g.level = 25;
  const bosses = g.beginWave();
  assert.ok(bosses.length >= 1 && bosses.every((b) => b.isBoss));

  g.tickWave(CONFIG.wave.durationSec + 1); // run the clock fully out
  assert.equal(g.mode, 'wave', 'still fighting — bosses do not despawn');
  assert.equal(g.aliveMonsters().length, bosses.length, 'every boss survives the timeout');

  // defeating them starts a victory linger, then advances to parkour
  g.monsters.forEach((m) => g.damageMonster(m, m.hp, g.players[0]));
  g.tickWave(0.016); // registers the clear -> linger
  assert.equal(g.mode, 'wave');
  g.tickWave(CONFIG.boss.clearLingerSec + 0.1); // linger elapses
  assert.equal(g.mode, 'parkour');
});

test('after the bosses die the game lingers before parkour', () => {
  const g = newGame(1);
  g.level = 25;
  g.beginWave();
  g.monsters.forEach((m) => g.damageMonster(m, m.hp, g.players[0]));

  g.tickWave(0.016);
  assert.equal(g.mode, 'wave', 'still standing in the arena');
  assert.ok(g.clearLinger > 0, 'victory linger armed');

  g.tickWave(CONFIG.boss.clearLingerSec + 0.1);
  assert.equal(g.mode, 'parkour', 'moves on once the linger elapses');
});

test('completeParkour advances to the next level (new wave)', () => {
  const g = newGame(1);
  g.startParkour();
  const mode = g.completeParkour();
  assert.equal(g.level, 2);
  assert.equal(mode, 'wave');
  // level-2 hp (1 + 5 = 6) scaled by each type's multiplier
  assert.ok(g.monsters.every((m) => m.hp === Math.max(1, Math.round(6 * CONFIG.monsterTypes[m.type].hpMult))));
});

test('completing a level-4 course routes to the shop at level 5', () => {
  const g = newGame(1);
  g.level = 4;
  g.startParkour();
  const mode = g.completeParkour();
  assert.equal(g.level, 5);
  assert.equal(mode, 'shop');
  g.leaveShop();
  assert.equal(g.mode, 'wave');
});

test('level 25 spawns 1..3 bosses at full boss hp', () => {
  const g = newGame(1);
  g.level = 25;
  g.beginWave();
  assert.ok(g.monsters.length >= 1 && g.monsters.length <= 3);
  assert.ok(g.monsters.every((m) => m.isBoss && m.hp === CONFIG.boss.hp));
});

test('beating level 25 wins the game', () => {
  const g = newGame(1);
  g.level = 25;
  const mode = g.completeParkour();
  assert.equal(mode, 'win');
  assert.equal(g.mode, 'win');
});

test('a fatal fall ends the run for a solo player', () => {
  const g = newGame(1);
  g.startParkour();
  g.playerDied(g.players[0]);
  assert.equal(g.players[0].alive, false);
  assert.equal(g.mode, 'gameover');
});

test('in 2P, one death does not end the run', () => {
  const g = newGame(2);
  g.startParkour();
  g.playerDied(g.players[0]);
  assert.notEqual(g.mode, 'gameover');
  g.playerDied(g.players[1]);
  assert.equal(g.mode, 'gameover');
});

test('damagePlayer kills at zero hp', () => {
  const g = newGame(1);
  g.damagePlayer(g.players[0], CONFIG.player.maxHp);
  assert.equal(g.players[0].hp, 0);
  assert.equal(g.players[0].alive, false);
});

test('toMenu resets transient state', () => {
  const g = newGame(1);
  g.toMenu();
  assert.equal(g.mode, 'menu');
  assert.equal(g.monsters.length, 0);
  assert.equal(g.projectiles.length, 0);
  assert.equal(g.chests.length, 0);
});

// --- maze --------------------------------------------------------------

test('a wave builds a maze and drops chests in open cells (never the spawn)', () => {
  const g = newGame(1);
  assert.ok(g.maze && g.maze.walls.length > 0, 'maze exists');
  assert.equal(g.maze.center.x, 0);
  const cellKey = new Set(g.maze.cellCenters.map((c) => `${c.x},${c.z}`));
  for (const ch of g.chests) {
    assert.ok(cellKey.has(`${ch.x},${ch.z}`), 'chest sits on a cell center');
    assert.ok(!(ch.x === g.maze.center.x && ch.z === g.maze.center.z), 'not on the spawn cell');
  }
});

test('leaving the wave clears the maze', () => {
  const g = newGame(1);
  g.startParkour();
  assert.equal(g.maze, null);
});

// --- chests -----------------------------------------------------------

test('a wave spawns chests in the configured count range', () => {
  const g = newGame(1);
  const { minCount, maxCount } = CONFIG.chest;
  assert.ok(g.chests.length >= minCount && g.chests.length <= maxCount);
  assert.ok(g.chests.every((c) => !c.opened));
  // every chest holds a well-formed reward (coins, heal, or a weapon)
  assert.ok(g.chests.every((c) =>
    (c.reward.type === 'coins' && c.reward.amount >= CONFIG.chest.coinMin && c.reward.amount <= CONFIG.chest.coinMax) ||
    (c.reward.type === 'heal' && c.reward.amount === CONFIG.chest.heal) ||
    (c.reward.type === 'weapon' && c.reward.item && c.reward.item.damage >= 10)
  ));
});

test('opening a coin chest pays the player once', () => {
  const g = newGame(1);
  const p = g.players[0];
  p.coins = 0;
  const chest = g.chests[0];
  chest.reward = { type: 'coins', amount: 12 };
  const reward = g.openChest(chest, p);
  assert.deepEqual(reward, { type: 'coins', amount: 12 });
  assert.equal(p.coins, 12);
  assert.equal(chest.opened, true);
  // a second walk-over does nothing
  assert.equal(g.openChest(chest, p), null);
  assert.equal(p.coins, 12);
});

test('opening a heal chest restores hp, clamped to max', () => {
  const g = newGame(1);
  const p = g.players[0];
  const chest = g.chests[0];
  chest.reward = { type: 'heal', amount: 40 };
  p.hp = p.maxHp - 10; // only 10 missing
  g.openChest(chest, p);
  assert.equal(p.hp, p.maxHp, 'healed but never overfilled');
});

test('a dead player cannot open a chest', () => {
  const g = newGame(1);
  const p = g.players[0];
  p.alive = false;
  const chest = g.chests[0];
  assert.equal(g.openChest(chest, p), null);
  assert.equal(chest.opened, false);
});

test('startParkour clears the arena chests', () => {
  const g = newGame(1);
  assert.ok(g.chests.length > 0);
  g.startParkour();
  assert.equal(g.chests.length, 0);
});

test('a weapon chest equips the weapon when it beats what you hold', () => {
  const g = newGame(1);
  const p = g.players[0];
  const chest = g.chests[0];
  chest.reward = { type: 'weapon', item: { id: 'steel_sword', name: 'Steel Sword', type: 'weapon', kind: 'sword', element: null, damage: 100 } };
  const reward = g.openChest(chest, p);
  assert.equal(reward.type, 'weapon');
  assert.equal(p.weapon.id, 'steel_sword');
  assert.equal(p.weapon.damage, 100);
});

test('a weapon chest you cannot upgrade from pays coins instead of a dud', () => {
  const g = newGame(1);
  const p = g.players[0];
  p.coins = 0;
  p.weapon = { id: 'void_sword', name: 'Void Sword', type: 'weapon', kind: 'sword', element: null, damage: 100000 };
  const chest = g.chests[0];
  chest.reward = { type: 'weapon', item: { id: 'wood_sword', name: 'Wooden Sword', type: 'weapon', kind: 'sword', element: null, damage: 10 } };
  const reward = g.openChest(chest, p);
  assert.equal(reward.type, 'coins', 'converted to a coin consolation');
  assert.equal(reward.amount, CONFIG.chest.coinMax);
  assert.equal(p.coins, CONFIG.chest.coinMax);
  assert.equal(p.weapon.id, 'void_sword', 'kept the stronger weapon');
});

test('weapon chests can appear on early levels (from the tier-1 pool)', () => {
  let sawWeapon = false;
  for (let seed = 1; seed <= 60; seed++) {
    const g = new GameState({ seed });
    g.startGame(1); // level 1
    for (const c of g.chests) {
      if (c.reward.type === 'weapon') {
        sawWeapon = true;
        assert.ok(c.reward.item.damage >= 10, 'a real weapon');
        assert.ok(c.reward.item.minLevel <= CONFIG.levels.shopEvery, 'drawn from the tier-1 pool');
      }
    }
  }
  assert.ok(sawWeapon, 'weapon chests should be reachable at level 1 now');
});

test('weapon chests only ever hold level-appropriate stock', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = new GameState({ seed });
    g.startGame(1);
    g.level = 15;
    g.beginWave();
    g.chests
      .filter((c) => c.reward.type === 'weapon')
      .forEach((c) => assert.ok(c.reward.item.minLevel <= 15, `seed ${seed} dropped ${c.reward.item.id} above its tier`));
  }
});

test('full loop: level 1 -> 2 -> 3 stays coherent', () => {
  const g = newGame(1, 7);
  for (let expected = 1; expected <= 3; expected++) {
    assert.equal(g.level, expected);
    assert.equal(g.mode, 'wave');
    g.players[0].alive = true; // keep the solo runner alive across levels
    // slimes split, so clear the arena fully before moving on
    let guard = 0;
    while (!g.isWaveCleared() && guard++ < 200) {
      g.aliveMonsters().forEach((m) => g.damageMonster(m, m.hp, g.players[0]));
    }
    g.tickWave(0.016);
    assert.equal(g.mode, 'parkour');
    g.completeParkour();
  }
  assert.equal(g.level, 4);
});
