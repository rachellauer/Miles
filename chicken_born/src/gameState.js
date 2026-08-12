// Authoritative game state + high-level transitions. No DOM/Three.js — the
// renderer (game.js) owns positions/physics and calls these transition methods
// when gameplay events happen, so this whole machine is integration-testable.
import { CONFIG } from './config.js';
import { makeRng } from './rng.js';
import { waveSize } from './waves.js';
import { monsterHp, isFinalLevel, isShopLevel, nextLevel, hasBoss } from './levels.js';
import { applyDamage, isDead } from './combat.js';
import { earnCoins } from './economy.js';
import { availableItems } from './shop.js';
import { generateParkour } from './parkour.js';
import { generateMaze } from './maze.js';
import { createPlayer, createMonster, createChest, createPet, MONSTER_TYPES } from './entities.js';

// Modes: 'menu' | 'wave' | 'parkour' | 'shop' | 'gameover' | 'win'
export class GameState {
  constructor({ seed = 1 } = {}) {
    this.rng = makeRng(seed);
    this.mode = 'menu';
    this.level = 1;
    this.numPlayers = 1;
    this.players = [];
    this.monsters = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.pets = [];
    this.chests = [];
    this.maze = null;
    this.parkour = null;
    this.waveTimeLeft = 0;
    this.clearLinger = 0; // post-boss-kill victory pause before parkour
    this._id = 0;
  }

  nextId() {
    return ++this._id;
  }

  // --- lifecycle ---------------------------------------------------------
  startGame(numPlayers) {
    this.numPlayers = numPlayers === 2 ? 2 : 1;
    this.level = 1;
    this.players = [createPlayer(1, 'wasd')];
    if (this.numPlayers === 2) this.players.push(createPlayer(2, 'arrows'));
    this.beginWave();
    return this;
  }

  toMenu() {
    this.mode = 'menu';
    this.monsters = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.pets = [];
    this.chests = [];
    this.maze = null;
    this.parkour = null;
  }

  // --- waves -------------------------------------------------------------
  beginWave() {
    this.mode = 'wave';
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.parkour = null;
    this.waveTimeLeft = CONFIG.wave.durationSec;
    this.clearLinger = 0;

    const monsters = [];
    if (hasBoss(this.level)) {
      // Final level: 1–3 bosses instead of a normal swarm.
      const count =
        CONFIG.boss.minCount +
        Math.floor(this.rng() * (CONFIG.boss.maxCount - CONFIG.boss.minCount + 1));
      for (let i = 0; i < count; i++) {
        monsters.push(createMonster(this.nextId(), CONFIG.boss.hp, 0, 0, true));
      }
    } else {
      const n = waveSize(this.rng);
      const hp = monsterHp(this.level);
      for (let i = 0; i < n; i++) {
        const type = MONSTER_TYPES[Math.floor(this.rng() * MONSTER_TYPES.length)];
        const mod = CONFIG.monsterTypes[type];
        const thp = Math.max(1, Math.round(hp * mod.hpMult));
        const monster = createMonster(this.nextId(), thp, 0, 0, false, type, { split: mod.split });
        // stagger skeleton shots so they don't all fire in unison
        if (mod.ranged) monster._fireCd = this.rng() * mod.ranged.cooldown;
        monsters.push(monster);
      }
    }
    this.monsters = monsters;
    this.maze = generateMaze(this.rng); // the arena is a maze
    this.chests = this.spawnChests();
    this.pets = this.spawnPets(); // a companion hatches for each player
    return monsters;
  }

  // One companion per living player (of the player's chosen type), starting on
  // top of its owner.
  spawnPets() {
    const pets = [];
    this.players.forEach((p) => {
      if (!p.alive) return;
      for (let i = 0; i < CONFIG.pet.count; i++) {
        pets.push(createPet(this.nextId(), p.id, p.x, p.z, p.petType));
      }
    });
    return pets;
  }

  // --- chests ------------------------------------------------------------
  // Roll a single chest's contents off the deterministic sim rng. A chest may
  // hold a level-appropriate weapon (same tier gating as the shop), a heal, or
  // a pile of coins.
  rollChestReward() {
    const c = CONFIG.chest;
    if (this.rng() < c.weaponChance) {
      // weapon chests can appear on ANY level; before the first shop unlocks,
      // draw from the tier-1 pool so early levels still get starter weapons.
      const pool = availableItems(Math.max(CONFIG.levels.shopEvery, this.level));
      if (pool.length) {
        return { type: 'weapon', item: pool[Math.floor(this.rng() * pool.length)] };
      }
    }
    if (this.rng() < c.healChance) return { type: 'heal', amount: c.heal };
    const span = c.coinMax - c.coinMin + 1;
    return { type: 'coins', amount: c.coinMin + Math.floor(this.rng() * span) };
  }

  spawnChests() {
    const c = CONFIG.chest;
    const count = c.minCount + Math.floor(this.rng() * (c.maxCount - c.minCount + 1));
    const chests = [];
    // In the maze, drop chests into open cells (never the center spawn cell) so
    // they're always reachable and never buried inside a wall.
    const cells = this.maze
      ? this.maze.cellCenters.filter((cc) => cc.x !== this.maze.center.x || cc.z !== this.maze.center.z)
      : null;
    const r = CONFIG.wave.arenaRadius;
    for (let i = 0; i < count; i++) {
      let x, z;
      if (cells && cells.length) {
        const cell = cells[Math.floor(this.rng() * cells.length)];
        x = cell.x; z = cell.z;
      } else {
        const ang = this.rng() * Math.PI * 2;
        const dist = r * (0.35 + this.rng() * 0.5);
        x = Math.cos(ang) * dist; z = Math.sin(ang) * dist;
      }
      chests.push(createChest(this.nextId(), this.rollChestReward(), x, z));
    }
    return chests;
  }

  // Walk-over pickup: apply the reward once, then mark the chest empty.
  // Returns the reward (for FX) or null if it can't be opened.
  openChest(chest, player) {
    if (!chest || chest.opened || !player || !player.alive) return null;
    chest.opened = true;
    const r = chest.reward;
    if (r.type === 'coins') {
      player.coins = earnCoins(player.coins, r.amount);
      return r;
    }
    if (r.type === 'heal') {
      player.hp = Math.min(player.maxHp, player.hp + r.amount);
      return r;
    }
    if (r.type === 'weapon') {
      const cur = player.weapon ? player.weapon.damage : 0;
      if (r.item.damage > cur) {
        const it = r.item;
        player.weapon = {
          id: it.id, name: it.name, type: it.type, kind: it.kind,
          element: it.element ?? null, damage: it.damage,
        };
        return r;
      }
      // already carrying something stronger — hand over coins instead of a dud
      const amount = CONFIG.chest.coinMax;
      player.coins = earnCoins(player.coins, amount);
      return { type: 'coins', amount };
    }
    return null;
  }

  aliveMonsters() {
    return this.monsters.filter((m) => m.alive);
  }

  damageMonster(monster, amount, killer) {
    if (!monster.alive) return;
    monster.hp = applyDamage(monster.hp, amount);
    if (isDead(monster.hp)) {
      monster.alive = false;
      // "monsters killed by players drop a coin"
      if (killer) killer.coins = earnCoins(killer.coins, CONFIG.monster.coinValue);
      if (monster.split > 0) this.spawnSplit(monster); // slimes burst into smaller slimes
    }
  }

  // A slain slime spawns smaller, weaker slimes that don't split again.
  spawnSplit(parent) {
    const childHp = Math.max(1, Math.floor(parent.maxHp / 2));
    const childScale = (parent.scale ?? 1) * 0.6;
    for (let i = 0; i < parent.split; i++) {
      const ang = (i / parent.split) * Math.PI * 2;
      this.monsters.push(
        createMonster(
          this.nextId(), childHp,
          parent.x + Math.cos(ang) * 0.8, parent.z + Math.sin(ang) * 0.8,
          false, 'slime', { split: 0, scale: childScale }
        )
      );
    }
  }

  isWaveCleared() {
    return this.aliveMonsters().length === 0;
  }

  // Called each frame while in 'wave'. dt in seconds.
  tickWave(dt) {
    if (this.mode !== 'wave') return;
    // running out the victory linger after the last boss died
    if (this.clearLinger > 0) {
      this.clearLinger = Math.max(0, this.clearLinger - dt);
      if (this.clearLinger <= 0) this.startParkour();
      return;
    }
    if (this.isWaveCleared()) {
      // on the final level, linger a beat on the kill before moving on
      if (hasBoss(this.level)) {
        this.clearLinger = CONFIG.boss.clearLingerSec;
        return;
      }
      this.startParkour();
      return;
    }
    this.waveTimeLeft = Math.max(0, this.waveTimeLeft - dt);
    if (this.waveTimeLeft <= 0) {
      // "if the time runs out ... the monsters will despawn" — but bosses are
      // immune: they must be defeated, so the wave keeps going while any live.
      this.monsters.forEach((m) => {
        if (!m.isBoss) m.alive = false;
      });
      if (this.isWaveCleared()) this.startParkour();
    }
  }

  // --- parkour -----------------------------------------------------------
  startParkour() {
    this.mode = 'parkour';
    this.monsters = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.pets = []; // pets only accompany the player through the wave arena
    this.chests = [];
    this.maze = null;
    this.parkourTime = 0; // drives hazard motion
    this.parkour = generateParkour(this.level, this.rng);
    this.players.forEach((p) => { p.parkourLives = CONFIG.parkour.lives; });
    return this.parkour;
  }

  // Player cleared the course -> advance the level (or shop / win).
  completeParkour() {
    if (isFinalLevel(this.level)) {
      // "if you beat level 25 you win"
      this.mode = 'win';
      return this.mode;
    }
    this.level = nextLevel(this.level);
    if (isShopLevel(this.level)) {
      this.mode = 'shop'; // shop UI arrives in M2; renderer may skip it for now
      return this.mode;
    }
    this.beginWave();
    return this.mode;
  }

  leaveShop() {
    this.beginWave();
    return this.mode;
  }

  // --- player damage / death --------------------------------------------
  damagePlayer(player, amount) {
    if (!player.alive) return;
    player.hp = applyDamage(player.hp, amount);
    if (isDead(player.hp)) this.playerDied(player);
  }

  // "if you fall you die and go back to main screen"
  playerDied(player) {
    player.alive = false;
    player.hp = 0;
    if (this.players.every((p) => !p.alive)) {
      this.mode = 'gameover';
    }
  }
}
