import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/gameState.js';
import { CONFIG } from '../src/config.js';
import { CONTROLS, movePlayer, tryShoot, updateWave, updateParkour } from '../src/sim.js';
import { createProjectile } from '../src/entities.js';

// Fresh 1P game parked in a known mode.
function waveGame() {
  const g = new GameState({ seed: 3 });
  g.startGame(1);
  return g;
}
const flatGround = () => 0;

test('holding forward moves the player along its facing', () => {
  const g = waveGame();
  const p = g.players[0];
  p.x = 0; p.z = 0; p.yaw = 0; // forward = +Z
  movePlayer(g, { [CONTROLS.wasd.fwd]: true }, p, 0.1, flatGround, null);
  assert.ok(p.z > 0, 'moved forward in +Z');
  assert.ok(Math.abs(p.x) < 1e-9, 'no lateral drift');
});

test('jump leaves the ground; gravity brings it back', () => {
  const g = waveGame();
  const p = g.players[0];
  p.onGround = true; p.y = 0;
  movePlayer(g, { [CONTROLS.wasd.jump]: true }, p, 0.016, flatGround, null);
  assert.equal(p.onGround, false);
  assert.ok(p.vy > 0 || p.y > 0, 'launched upward');
  // let it fall back with no keys
  for (let i = 0; i < 200; i++) movePlayer(g, {}, p, 0.016, flatGround, null);
  assert.equal(p.onGround, true);
  assert.ok(Math.abs(p.y) < 1e-6, 'landed back at ground height');
});

test('shooting spawns a projectile and respects the fire cooldown', () => {
  const g = waveGame();
  const p = g.players[0];
  const keys = { [CONTROLS.wasd.shoot]: true };
  const first = tryShoot(g, keys, p, 0.016, null);
  assert.ok(first, 'first shot fired');
  assert.equal(g.projectiles.length, 1);
  const second = tryShoot(g, keys, p, 0.016, null); // still on cooldown
  assert.equal(second, null);
  assert.equal(g.projectiles.length, 1);
});

test('a shot is tagged with the firing weapon id (for special FX)', () => {
  const g = waveGame();
  const p = g.players[0];
  p.weapon = { id: 'chicken_nuke', name: 'Chicken Nuke', type: 'weapon', kind: 'gun', element: null, damage: 100000000000 };
  const proj = tryShoot(g, { [CONTROLS.wasd.shoot]: true }, p, 0.016, null);
  assert.equal(proj.weaponId, 'chicken_nuke');
  // bare-winged shot carries no weapon id
  const bare = waveGame();
  const b = tryShoot(bare, { [CONTROLS.wasd.shoot]: true }, bare.players[0], 0.016, null);
  assert.equal(b.weaponId, null);
});

test('a shot destroys a monster in front of the player and drops a coin', () => {
  const g = waveGame();
  const p = g.players[0];
  p.x = 0; p.z = 0; p.yaw = 0; // facing +Z
  // isolate a single monster directly ahead; remove the rest (no split, so the
  // wave truly clears when it dies)
  const m = g.monsters[0];
  m.alive = true; m.hp = 1; m.x = 0; m.z = 3; m.radius = CONFIG.monster.radius; m.split = 0;
  g.monsters = [m];

  let killed = 0;
  const keys = { [CONTROLS.wasd.shoot]: true };
  // fire, then advance frames until the rocket reaches the monster
  updateWave(g, keys, 0.016, { onKill: () => killed++ });
  for (let i = 0; i < 40 && m.alive; i++) updateWave(g, {}, 0.016, { onKill: () => killed++ });

  assert.equal(m.alive, false, 'monster destroyed');
  assert.equal(killed, 1, 'onKill fired once');
  assert.equal(p.coins, 1, 'coin awarded to shooter');
  // wave now cleared -> transitioned to parkour
  assert.equal(g.mode, 'parkour');
});

test('a touching monster damages the player on the contact cooldown', () => {
  const g = waveGame();
  const p = g.players[0];
  p.x = 0; p.z = 0;
  const m = g.monsters[0];
  m.alive = true; m.x = 0; m.z = 0; // right on top of the player
  g.monsters = [m];
  const hp0 = p.hp;
  updateWave(g, {}, 0.016, {});
  assert.equal(p.hp, hp0 - CONFIG.monster.contactDamage, 'took one contact hit');
  assert.ok(p.hitCooldown > 0, 'contact cooldown engaged');
  // immediate next frame should NOT stack damage
  const hp1 = p.hp;
  updateWave(g, {}, 0.016, {});
  assert.equal(p.hp, hp1, 'no double damage during cooldown');
});

test('maze walls block the player from walking through', () => {
  const g = waveGame();
  const p = g.players[0];
  // keep the wave from clearing (empty -> parkour) with one far-off monster
  g.monsters.forEach((m) => { m.x = 100; m.z = 100; });
  g.chests = [];
  // a wall straight ahead; override the maze with just this segment
  g.maze = { walls: [{ x: 0, z: 2, w: 4, d: 0.6 }], cellCenters: [], center: { x: 0, z: 0 } };
  p.x = 0; p.z = 1; p.yaw = 0; // facing +Z, into the wall

  for (let i = 0; i < 40; i++) updateWave(g, { [CONTROLS.wasd.fwd]: true }, 0.05, {});

  // wall front face at z = 2 - 0.3(half depth) - 0.5(player radius) = 1.2
  assert.ok(p.z <= 1.2 + 1e-6, `player should be stopped by the wall, got z=${p.z}`);
});

test('skeletons fire bone projectiles at the player when in range', () => {
  const g = waveGame();
  g.maze = null;
  const p = g.players[0]; p.x = 0; p.z = 0;
  const m = g.monsters[0]; g.monsters = [m];
  m.type = 'skeleton'; m.x = 0; m.z = 6; m.isBoss = false; m.alive = true; m.hp = 9999; m._fireCd = 0;
  let shots = 0;
  updateWave(g, {}, 0.05, { onEnemyShoot: () => shots++ });
  assert.ok(g.enemyProjectiles.length >= 1, 'a bone was fired');
  assert.equal(shots, 1, 'onEnemyShoot fired');
});

test('a skeleton is out of range does not fire', () => {
  const g = waveGame();
  g.maze = null;
  const m = g.monsters[0]; g.monsters = [m];
  m.type = 'skeleton'; m.x = 0; m.z = 500; m.isBoss = false; m.alive = true; m.hp = 9999; m._fireCd = 0;
  updateWave(g, {}, 0.05, {});
  assert.equal(g.enemyProjectiles.length, 0, 'too far to shoot');
});

// a minimal single-cell maze (satisfies the pathfinder) with one wall segment
function mazeWithWall(wall) {
  return {
    cols: 1, rows: 1, cellSize: 100,
    cellCenters: [{ i: 0, j: 0, x: 0, z: 0 }],
    adjacency: [[]],
    center: { x: 0, z: 0 },
    walls: [wall],
  };
}

test('maze walls stop player rockets before they reach a monster behind', () => {
  const g = waveGame();
  g.maze = mazeWithWall({ x: 0, z: 3, w: 4, d: 0.6 });
  const m = g.monsters[0]; g.monsters = [m];
  m.x = 0; m.z = 6; m.alive = true; m.hp = 100; m.split = 0; // behind the wall
  g.projectiles = [createProjectile(1, g.players[0].id, 0, 1, 0, 0, 30, 100)]; // flying +Z
  let walled = 0;
  for (let i = 0; i < 20 && g.projectiles.length; i++) updateWave(g, {}, 0.05, { onWallHit: () => walled++ });
  assert.equal(g.projectiles.length, 0, 'rocket destroyed at the wall');
  assert.ok(walled >= 1, 'onWallHit fired');
  assert.ok(m.alive, 'monster behind the wall survives');
});

test('maze walls stop skeleton bones', () => {
  const g = waveGame();
  g.maze = mazeWithWall({ x: 0, z: 3, w: 4, d: 0.6 });
  const p = g.players[0]; p.x = 0; p.z = 6; p.hp = 100; // behind the wall
  const m = g.monsters[0]; g.monsters = [m];
  m.type = 'slime'; m.x = 500; m.z = 500; m.alive = true; m.hp = 100; m.split = 0; // far, keeps wave alive
  g.enemyProjectiles = [createProjectile(1, 42, 0, 1, 0, 0, 30, 8)]; // flying +Z toward the wall
  for (let i = 0; i < 20 && g.enemyProjectiles.length; i++) updateWave(g, {}, 0.05, {});
  assert.equal(g.enemyProjectiles.length, 0, 'bone destroyed at the wall');
  assert.equal(p.hp, 100, 'player behind the wall is unharmed');
});

test('an enemy projectile damages the player it hits', () => {
  const g = waveGame();
  g.maze = null;
  const p = g.players[0]; p.x = 0; p.z = 0; p.hp = 100;
  g.monsters = [];
  g.enemyProjectiles = [createProjectile(9001, 42, 0, 1, 0, 0, 0, 8, null)]; // sitting on the player
  updateWave(g, {}, 0.016, {});
  assert.equal(p.hp, 92, 'took the bone hit');
  assert.equal(g.enemyProjectiles.length, 0, 'projectile consumed');
});

test('type behaviour: zombies are the slowest and hit the hardest', () => {
  const advance = (type) => {
    const g = waveGame();
    g.maze = null; // steer straight at the player (no maze routing) for a clean read
    g.players[0].x = 0; g.players[0].z = 0;
    const m = g.monsters[0]; g.monsters = [m];
    m.type = type; m.x = 0; m.z = 10; m.slowT = 0; m.isBoss = false; m.alive = true; m.hp = 9999;
    updateWave(g, {}, 0.1, {});
    return 10 - m.z; // distance advanced toward the player
  };
  assert.ok(advance('slime') > advance('zombie'), 'zombies crawl slower than slimes');

  const contact = (type) => {
    const g = waveGame();
    g.maze = null;
    const p = g.players[0]; p.x = 0; p.z = 0; p.hitCooldown = 0; p.hp = 1000;
    const m = g.monsters[0]; g.monsters = [m];
    m.type = type; m.x = 0; m.z = 0; m.isBoss = false; m.alive = true; m.hp = 9999; m.radius = 1;
    updateWave(g, {}, 0.016, {});
    return 1000 - p.hp;
  };
  assert.ok(contact('zombie') > contact('slime'), 'zombies hit harder');
});

test('a boss deals its heavier contact damage', () => {
  const g = waveGame();
  const p = g.players[0];
  p.x = 0; p.z = 0;
  const boss = g.monsters[0];
  boss.alive = true; boss.isBoss = true; boss.x = 0; boss.z = 0; boss.radius = 1;
  g.monsters = [boss];
  const hp0 = p.hp;
  updateWave(g, {}, 0.016, {});
  assert.equal(p.hp, hp0 - CONFIG.boss.contactDamage, 'took boss-sized contact damage');
});

test('parkour: falling costs a life and respawns; running out ends the run', () => {
  const g = waveGame();
  g.startParkour();
  const p = g.players[0];
  g.parkour.axes = [];
  const start = g.parkour.start;
  assert.equal(p.parkourLives, CONFIG.parkour.lives, 'starts with a full set of lives');

  const forceFall = () => {
    p.x = start.x + 999; p.z = start.z; p.y = start.y; p.vy = 0; p.onGround = false;
    for (let i = 0; i < 500 && p.alive; i++) {
      updateParkour(g, {}, 0.05, {});
      if (Math.abs(p.x - start.x) < 1e-6 && p.onGround) break; // respawned at the start pad
    }
  };

  for (let life = CONFIG.parkour.lives; life > 1; life--) {
    forceFall();
    assert.equal(p.parkourLives, life - 1, `fall dropped lives to ${life - 1}`);
    assert.ok(p.alive && g.mode === 'parkour', 'respawns while lives remain');
  }
  forceFall(); // final life
  assert.equal(p.alive, false);
  assert.equal(g.mode, 'gameover');
});

test('parkour: standing on a moving platform carries the player along', () => {
  const g = waveGame();
  g.startParkour();
  const p = g.players[0];
  const plat = g.parkour.platforms[1];
  plat.moving = true; plat.homeX = plat.x; plat.range = 3; plat.speed = 1; plat.phase = 0; plat._dx = 0;
  g.parkour.axes = [];
  p.x = plat.x; p.z = plat.z; p.y = plat.y; p.vy = 0; p.onGround = true; p.alive = true;
  const before = p.x;
  updateParkour(g, {}, 0.1, {});
  const expected = before + Math.sin(0.1) * 3; // platform slid by this much
  assert.ok(p.alive, 'moving platforms are safe to ride');
  assert.ok(Math.abs(p.x - expected) < 1e-6, `carried to ${expected}, got ${p.x}`);
});

test('parkour: a swinging axe chops the player (fires onChop) and costs a life', () => {
  const g = waveGame();
  g.startParkour();
  const p = g.players[0];
  const plat = g.parkour.platforms[1];
  plat.moving = false;
  p.x = plat.x; p.z = plat.z; p.y = plat.y; p.vy = 0; p.onGround = true; p.alive = true;
  p.parkourLives = 2;
  // maxAngle 0 => head hangs straight down at platform level, right on the player
  const axe = {
    x: plat.x, y: plat.y, z: plat.z, length: 3, pivotHeight: 3, maxAngle: 0,
    radius: 0.85, speed: 1, phase: 0, hx: plat.x, hy: plat.y, hz: plat.z,
  };
  g.parkour.axes = [axe];
  let chopped = 0;
  updateParkour(g, {}, 0.016, { onChop: () => chopped++ });
  assert.equal(chopped, 1, 'onChop fired');
  assert.equal(p.parkourLives, 1, 'lost a life');
  assert.ok(p.alive, 'respawned with a life left');
  // walk back onto the axe for the final life
  p.x = plat.x; p.z = plat.z; p.y = plat.y; p.onGround = true;
  updateParkour(g, {}, 0.016, { onChop: () => chopped++ });
  assert.equal(p.alive, false, 'out of lives -> dead');
  assert.equal(g.mode, 'gameover');
});

test('parkour: a distant axe leaves the player alone', () => {
  const g = waveGame();
  g.startParkour();
  const p = g.players[0];
  const plat = g.parkour.platforms[1];
  plat.moving = false;
  p.x = plat.x; p.z = plat.z; p.y = plat.y; p.vy = 0; p.onGround = true; p.alive = true;
  g.parkour.axes = [{
    x: plat.x + 50, y: plat.y, z: plat.z, length: 3, pivotHeight: 3, maxAngle: 0,
    radius: 0.85, speed: 1, phase: 0, hx: plat.x + 50, hy: plat.y, hz: plat.z,
  }];
  let chopped = 0;
  updateParkour(g, {}, 0.016, { onChop: () => chopped++ });
  assert.equal(p.alive, true, 'far-away axe is harmless');
  assert.equal(chopped, 0);
  assert.equal(g.mode, 'parkour');
});

test('parkour: falling beneath a platform does not teleport you onto it', () => {
  const g = waveGame();
  g.startParkour();
  const p = g.players[0];
  g.parkour.axes = [];
  const plat = g.parkour.platforms[1];
  plat.moving = false;
  // directly under the platform, descending
  p.x = plat.x; p.z = plat.z; p.y = plat.y - 3; p.vy = -2; p.onGround = false;
  p.parkourLives = 5;
  updateParkour(g, {}, 0.05, {});
  assert.ok(p.y < plat.y, `should keep falling, not snap onto the platform (y=${p.y})`);
});

test('parkour: standing on the goal pad completes the level', () => {
  const g = waveGame();
  g.startParkour();
  const p = g.players[0];
  const goal = g.parkour.goal;
  p.x = goal.x; p.z = goal.z; p.y = goal.y; p.vy = 0; p.onGround = true;
  updateParkour(g, {}, 0.016, {});
  assert.notEqual(g.mode, 'parkour'); // advanced to wave (level 2)
  assert.equal(g.level, 2);
});

test('walking onto a chest opens it, awards the reward, and fires the hook', () => {
  const g = waveGame();
  const p = g.players[0];
  p.x = 0; p.z = 0; p.coins = 0;
  g.monsters = []; // keep the arena quiet
  // one coin chest sitting right on the player
  const chest = g.chests[0];
  chest.reward = { type: 'coins', amount: 9 };
  chest.x = 0; chest.z = 0; chest.opened = false;
  g.chests = [chest];

  let opened = 0, paid = 0;
  updateWave(g, {}, 0.016, { onChestOpen: (c, pl, reward) => { opened++; paid = reward.amount; } });
  assert.equal(chest.opened, true, 'chest opened on contact');
  assert.equal(opened, 1, 'onChestOpen fired once');
  assert.equal(paid, 9);
  assert.equal(p.coins, 9, 'reward credited');

  // standing on it again does not re-open or re-pay
  updateWave(g, {}, 0.016, { onChestOpen: () => opened++ });
  assert.equal(opened, 1);
  assert.equal(p.coins, 9);
});

test('a chest out of reach stays closed', () => {
  const g = waveGame();
  const p = g.players[0];
  p.x = 0; p.z = 0;
  g.monsters = [];
  const chest = g.chests[0];
  chest.x = 10; chest.z = 0; chest.opened = false;
  g.chests = [chest];
  updateWave(g, {}, 0.016, {});
  assert.equal(chest.opened, false);
});

// --- elemental powers -------------------------------------------------

test('fire: a survived hit burns the monster to death and credits the owner', () => {
  const g = waveGame();
  const p = g.players[0];
  p.coins = 0;
  const m = g.monsters[0];
  m.alive = true; m.hp = 60; m.x = 0; m.z = 3; m.radius = CONFIG.monster.radius; m.burnT = 0;
  g.monsters = [m];
  // fire rocket (dmg 40) overlapping the monster; it survives the impact (60->20)
  g.projectiles.push(createProjectile(g.nextId(), p.id, 0, 1, 3, 0, 0, 40, 'fire'));

  let kills = 0;
  updateWave(g, {}, 0.016, { onKill: () => kills++ });
  assert.equal(m.alive, true, 'survives the initial impact');
  assert.ok(m.burnT > 0, 'now burning');

  for (let i = 0; i < 300 && m.alive; i++) updateWave(g, {}, 0.016, { onKill: () => kills++ });
  assert.equal(m.alive, false, 'burned to death');
  assert.equal(kills, 1, 'onKill fired exactly once');
  assert.equal(p.coins, 1, 'burn kill drops a coin to the shooter');
});

test('onHit fires on every impact; onKill only on death', () => {
  const g = waveGame();
  const p = g.players[0];
  const m = g.monsters[0];
  m.alive = true; m.hp = 1000; m.x = 0; m.z = 3; // survives a weak hit
  g.monsters = [m];
  g.projectiles.push(createProjectile(g.nextId(), p.id, 0, 1, 3, 0, 0, 10, null));
  let hits = 0, kills = 0;
  updateWave(g, {}, 0.016, { onHit: () => hits++, onKill: () => kills++ });
  assert.equal(hits, 1, 'impact reported');
  assert.equal(kills, 0, 'not a kill');
  assert.equal(m.alive, true);
});

test('ice projectile chills a surviving monster', () => {
  const g = waveGame();
  const m = g.monsters[0];
  m.alive = true; m.hp = 100; m.x = 0; m.z = 3; m.slowT = 0;
  g.monsters = [m];
  g.projectiles.push(createProjectile(g.nextId(), g.players[0].id, 0, 1, 3, 0, 0, 5, 'ice'));
  updateWave(g, {}, 0.016, {});
  assert.equal(m.alive, true);
  assert.ok(m.slowT > 0, 'chilled');
});

test('ice: a chilled monster moves slower than a healthy one in the same frame', () => {
  const move = (slowT) => {
    const g = waveGame();
    g.players[0].x = 0; g.players[0].z = 0;
    const m = g.monsters[0];
    g.monsters = [m];
    m.alive = true; m.hp = 100; m.x = 0; m.z = 10; m.slowT = slowT; m.isBoss = false;
    updateWave(g, {}, 0.1, {});
    return 10 - m.z; // distance advanced toward the player
  };
  const chilled = move(1.0);
  const healthy = move(0);
  assert.ok(chilled < healthy, `chilled ${chilled} should trail healthy ${healthy}`);
  assert.ok(Math.abs(chilled - healthy * CONFIG.element.ice.slowFactor) < 1e-6);
});
