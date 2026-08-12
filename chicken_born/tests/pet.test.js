import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/gameState.js';
import { CONFIG } from '../src/config.js';
import { updatePets, updateWave } from '../src/sim.js';
import { createPet, createMonster, createPlayer, petTypeById } from '../src/entities.js';

// A 1P game parked in 'wave' with the maze/chests stripped, so the pet's shots
// fly unobstructed and the scenario is about the pet alone.
function petGame(numPlayers = 1) {
  const g = new GameState({ seed: 5 });
  g.startGame(numPlayers); // begins a wave -> spawns pets
  g.maze = null;
  g.chests = [];
  g.monsters = [];
  g.projectiles = [];
  g.enemyProjectiles = [];
  return g;
}

test('createPet carries owner id and starts able to fire', () => {
  const pet = createPet(7, 3, 1, 2);
  assert.equal(pet.id, 7);
  assert.equal(pet.ownerId, 3);
  assert.equal(pet.x, 1);
  assert.equal(pet.z, 2);
  assert.equal(pet.alive, true);
  assert.equal(pet.fireCd, 0);
});

test('petTypeById resolves a known type and falls back to the default', () => {
  const owl = petTypeById('owl');
  assert.equal(owl.id, 'owl');
  const fallback = petTypeById('does-not-exist');
  assert.equal(fallback.id, CONFIG.pet.defaultType);
});

test('createPet resolves its combat stats from the chosen type', () => {
  const owlSpec = CONFIG.pet.types.find((t) => t.id === 'owl');
  const pet = createPet(1, 1, 0, 0, 'owl');
  assert.equal(pet.type, 'owl');
  assert.equal(pet.damage, owlSpec.damage);
  assert.equal(pet.fireCooldown, owlSpec.fireCooldown);
  assert.equal(pet.attackRange, owlSpec.attackRange);
  assert.equal(pet.projectileSpeed, owlSpec.projectileSpeed);
});

test('a player starts with the default pet type', () => {
  const p = createPlayer(1, 'wasd');
  assert.equal(p.petType, CONFIG.pet.defaultType);
});

test('spawnPets honours each player\'s chosen pet type', () => {
  const g = petGame(2);
  g.players[0].petType = 'sparrow';
  g.players[1].petType = 'owl';
  const pets = g.spawnPets();
  const byOwner = Object.fromEntries(pets.map((p) => [p.ownerId, p.type]));
  assert.equal(byOwner[1], 'sparrow');
  assert.equal(byOwner[2], 'owl');
});

test('a chosen pet uses its own damage and range, not the shared default', () => {
  const g = petGame(1);
  g.players[0].x = 0; g.players[0].z = 0;
  g.pets = [createPet(g.nextId(), 1, 0, 0, 'owl')];
  const pet = g.pets[0];
  g.monsters = [createMonster(g.nextId(), 100, 5, 0)];
  updatePets(g, 0.016);
  assert.equal(g.projectiles.length, 1);
  assert.equal(g.projectiles[0].damage, CONFIG.pet.types.find((t) => t.id === 'owl').damage);
});

test('an ice pet\'s shot chills the monster it hits', () => {
  const g = petGame(1);
  g.players[0].x = 0; g.players[0].z = 0;
  g.pets = [createPet(g.nextId(), 1, 0, 0, 'penguin')];
  g.pets[0].fireCd = 0;
  const m = createMonster(g.nextId(), 1000, 2, 0); // survives the hit so slow can apply
  g.monsters = [m];
  for (let i = 0; i < 60 && m.slowT === 0; i++) {
    updateWave(g, {}, 0.05, {});
    if (m.alive) { m.x = 2; m.z = 0; }
  }
  assert.ok(m.slowT > 0, 'monster was chilled by the ice pet');
});

test('a wave spawns one pet per living player', () => {
  const g1 = petGame(1);
  assert.equal(g1.pets.length, CONFIG.pet.count);
  assert.equal(g1.pets[0].ownerId, g1.players[0].id);

  const g2 = petGame(2);
  assert.equal(g2.pets.length, CONFIG.pet.count * 2);
  const owners = new Set(g2.pets.map((p) => p.ownerId));
  assert.deepEqual([...owners].sort(), [1, 2]);
});

test('spawnPets skips a dead player', () => {
  const g = petGame(2);
  g.players[1].alive = false;
  const pets = g.spawnPets();
  assert.equal(pets.length, CONFIG.pet.count);
  assert.equal(pets[0].ownerId, 1);
});

test('leaving the wave (parkour / menu) dismisses the pets', () => {
  const g = petGame(1);
  assert.ok(g.pets.length > 0);
  g.startParkour();
  assert.equal(g.pets.length, 0);

  const g2 = petGame(1);
  g2.toMenu();
  assert.equal(g2.pets.length, 0);
});

test('a pet trails its owner when too far, but holds a standoff when close', () => {
  const g = petGame(1);
  const owner = g.players[0];
  owner.x = 0; owner.z = 0;
  const pet = g.pets[0];

  // far away -> closes the gap
  pet.x = 10; pet.z = 0;
  updatePets(g, 0.1);
  assert.ok(pet.x < 10, 'moved toward the owner');
  assert.ok(pet.x > 0, 'did not overshoot past the owner');

  // already within the standoff distance -> stays put
  pet.x = 1; pet.z = 0; // 1 < followDist
  updatePets(g, 0.1);
  assert.equal(pet.x, 1, 'held position');
  assert.equal(pet.z, 0);
});

test('a pet auto-fires at the nearest monster in range, crediting its owner', () => {
  const g = petGame(1);
  const owner = g.players[0];
  owner.x = 0; owner.z = 0;
  const pet = g.pets[0];
  pet.x = 0; pet.z = 0; pet.fireCd = 0;
  g.monsters = [createMonster(g.nextId(), 100, 5, 0)]; // dead-ahead, in range

  updatePets(g, 0.016);
  assert.equal(g.projectiles.length, 1, 'fired one shot');
  const shot = g.projectiles[0];
  assert.equal(shot.fromPet, true);
  assert.equal(shot.ownerId, owner.id, 'shot is owned by the player (so kills pay them)');
  assert.equal(shot.damage, CONFIG.pet.damage);
  assert.ok(shot.dx > 0 && Math.abs(shot.dz) < 1e-9, 'aimed at the monster (+x)');
  assert.ok(Math.abs(pet.yaw - Math.PI / 2) < 1e-9, 'pet faces its target');
  assert.ok(pet.fireCd > 0, 'went on cooldown');
});

test('a pet holds fire while on cooldown', () => {
  const g = petGame(1);
  g.players[0].x = 0; g.players[0].z = 0;
  const pet = g.pets[0];
  pet.x = 0; pet.z = 0; pet.fireCd = 0;
  g.monsters = [createMonster(g.nextId(), 100, 5, 0)];

  updatePets(g, 0.016);
  updatePets(g, 0.016); // still cooling down
  assert.equal(g.projectiles.length, 1, 'no second shot yet');
});

test('a pet does not fire when no monster is within range', () => {
  const g = petGame(1);
  g.players[0].x = 0; g.players[0].z = 0;
  const pet = g.pets[0];
  pet.x = 0; pet.z = 0; pet.fireCd = 0;
  g.monsters = [createMonster(g.nextId(), 100, CONFIG.pet.attackRange + 5, 0)]; // out of range

  updatePets(g, 0.016);
  assert.equal(g.projectiles.length, 0);
});

test('the onPetShoot hook fires with the shooting pet', () => {
  const g = petGame(1);
  g.players[0].x = 0; g.players[0].z = 0;
  const pet = g.pets[0];
  pet.x = 0; pet.z = 0; pet.fireCd = 0;
  g.monsters = [createMonster(g.nextId(), 100, 4, 0)];

  let shooter = null;
  updatePets(g, 0.016, { onPetShoot: (p) => { shooter = p; } });
  assert.equal(shooter, pet);
});

test('a pet is dismissed when its owner dies', () => {
  const g = petGame(2);
  const p1Pets = g.pets.filter((p) => p.ownerId === 1);
  assert.ok(p1Pets.length > 0);
  g.players[0].alive = false;
  updatePets(g, 0.016);
  assert.equal(g.pets.some((p) => p.ownerId === 1), false, 'p1 pets removed');
  assert.ok(g.pets.some((p) => p.ownerId === 2), 'p2 pets remain');
});

test('through the full wave pipeline, a pet kills a monster and pays its owner', () => {
  const g = petGame(1);
  const owner = g.players[0];
  owner.x = 0; owner.z = 0;
  const pet = g.pets[0];
  pet.x = 0; pet.z = 0; pet.fireCd = 0;
  const m = createMonster(g.nextId(), CONFIG.pet.damage, 3, 0); // one pet shot kills it
  g.monsters = [m];
  const coins0 = owner.coins;

  let fired = false;
  for (let i = 0; i < 120 && m.alive; i++) {
    updateWave(g, {}, 0.05, { onPetShoot: () => { fired = true; } });
    if (m.alive) { m.x = 3; m.z = 0; } // pin it so the test isolates the pet
  }
  assert.ok(fired, 'pet fired at least once');
  assert.equal(m.alive, false, 'pet killed the monster');
  assert.ok(owner.coins > coins0, 'owner earned the coin for the pet kill');
});
