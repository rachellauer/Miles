// Plain-data entity factories. Rendering reads these; logic mutates them.
import { CONFIG } from './config.js';

export function createPlayer(id, controls) {
  return {
    id,
    controls, // 'wasd' | 'arrows'
    hp: CONFIG.player.maxHp,
    maxHp: CONFIG.player.maxHp,
    coins: 0,
    weapon: null, // set in the shop (M2)
    petType: CONFIG.pet.defaultType, // chosen on the pet-select screen
    alive: true,
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    yaw: 0, // facing angle (radians)
    onGround: true,
    hitCooldown: 0, // seconds until this player can take contact damage again
  };
}

export const MONSTER_TYPES = ['slime', 'skeleton', 'zombie'];

export function createMonster(id, hp, x, z, isBoss = false, type = 'slime', extra = {}) {
  const scale = extra.scale ?? 1;
  return {
    id,
    hp,
    maxHp: hp,
    x,
    y: 0,
    z,
    alive: true,
    isBoss,
    type,
    scale,
    split: extra.split ?? 0, // how many smaller copies to spawn on death (slimes)
    radius: (isBoss ? CONFIG.monster.radius * 2 : CONFIG.monster.radius) * scale,
    // elemental status effects (fire burn / ice slow)
    burnT: 0,
    burnDps: 0,
    burnOwnerId: null,
    slowT: 0,
  };
}

// A treasure chest sitting in the arena. `reward` is decided at spawn:
// { type: 'coins', amount } | { type: 'heal', amount }. Placement (x,z) is set
// by the renderer, mirroring how monsters are positioned.
export function createChest(id, reward, x = 0, z = 0) {
  return {
    id,
    reward,
    x,
    y: 0,
    z,
    opened: false,
    radius: CONFIG.chest.radius,
  };
}

// Resolve a pet type id to its catalog entry, falling back to the default.
export function petTypeById(id) {
  const types = CONFIG.pet.types || [];
  return types.find((t) => t.id === id)
    || types.find((t) => t.id === CONFIG.pet.defaultType)
    || types[0]
    || null;
}

// A companion bound to one player. It trails its owner and lobs shots at nearby
// monsters. Its combat stats are resolved from the chosen type at spawn (with
// the shared CONFIG.pet defaults as a fallback), so the sim reads them straight
// off the pet. (x,z) start on top of the owner; the sim homes it in within a frame.
export function createPet(id, ownerId, x = 0, z = 0, typeId = CONFIG.pet.defaultType) {
  const t = petTypeById(typeId) || {};
  return {
    id,
    ownerId,
    type: t.id ?? typeId,
    x,
    y: 0,
    z,
    yaw: 0, // facing angle (aims at its current target)
    alive: true,
    fireCd: 0, // seconds until it can shoot again
    // resolved combat stats (type override, else shared default)
    damage: t.damage ?? CONFIG.pet.damage,
    fireCooldown: t.fireCooldown ?? CONFIG.pet.fireCooldown,
    attackRange: t.attackRange ?? CONFIG.pet.attackRange,
    projectileSpeed: t.projectileSpeed ?? CONFIG.pet.projectileSpeed,
    element: t.element ?? null, // 'ice' pets chill; feeds the existing element pipeline
  };
}

export function createProjectile(id, ownerId, x, y, z, dx, dz, damage, element = null) {
  return {
    id,
    ownerId,
    x,
    y,
    z,
    dx,
    dz,
    damage,
    element, // null | 'fire' | 'ice'
    life: CONFIG.projectile.lifeSec,
    alive: true,
  };
}
