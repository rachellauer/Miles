// Per-frame simulation: input -> movement/jump/gravity, shooting, monster AI,
// collisions, and mode transitions. Deliberately free of Three.js/DOM so the
// whole runtime pipeline is unit-testable. `sfx` and `hooks` are optional and
// optional-chained, so tests can pass nothing.
import { CONFIG } from './config.js';
import { totalDamage } from './combat.js';
import { createProjectile } from './entities.js';
import { pointOnPlatform, hasFallen, circleHit, stepProjectile, stepToward, blockOffset, axeHead, hitsAxe, resolveCircleAABB } from './physics.js';
import { cellIndexAt, flowField } from './maze.js';

export const CONTROLS = {
  wasd: { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', shoot: 'KeyF' },
  arrows: { fwd: 'ArrowUp', back: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', jump: 'ShiftRight', shoot: 'Enter' },
};

export const FIRE_COOLDOWN = 0.32;

export function movePlayer(game, keys, p, dt, groundFn, sfx) {
  if (!p.alive) return;
  const c = CONTROLS[p.controls];
  if (keys[c.left]) p.yaw += CONFIG.player.turnSpeed * dt;
  if (keys[c.right]) p.yaw -= CONFIG.player.turnSpeed * dt;

  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  let mv = 0;
  if (keys[c.fwd]) mv += 1;
  if (keys[c.back]) mv -= 1;
  p.x += fx * mv * CONFIG.player.moveSpeed * dt;
  p.z += fz * mv * CONFIG.player.moveSpeed * dt;

  if (keys[c.jump] && p.onGround) {
    p.vy = CONFIG.player.jumpSpeed;
    p.onGround = false;
    sfx?.jump?.();
  }

  const prevY = p.y;
  p.vy -= CONFIG.player.gravity * dt;
  p.y += p.vy * dt;
  const gh = groundFn(p.x, p.z);
  // Land only when descending onto the TOP surface. prevY must be at/above the
  // surface — otherwise a player falling *beneath* a platform (same x,z, lower y)
  // would get snapped up onto it.
  if (p.vy <= 0 && p.y <= gh && prevY >= gh - 0.05) { p.y = gh; p.vy = 0; p.onGround = true; }
  else p.onGround = false;
}

export function tryShoot(game, keys, p, dt, sfx) {
  p._fireCd = Math.max(0, (p._fireCd || 0) - dt);
  const c = CONTROLS[p.controls];
  if (!keys[c.shoot] || p._fireCd > 0 || !p.alive) return null;
  p._fireCd = FIRE_COOLDOWN;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const sp = CONFIG.projectile.speed;
  const proj = createProjectile(
    game.nextId(), p.id,
    p.x + fx * 1.2, p.y + 1.0, p.z + fz * 1.2,
    fx * sp, fz * sp, totalDamage(p.weapon), p.weapon?.element ?? null
  );
  proj.weaponId = p.weapon ? p.weapon.id : null; // lets the renderer pick special FX
  game.projectiles.push(proj);
  sfx?.shoot?.();
  return proj;
}

function playerById(game, id) {
  return game.players.find((p) => p.id === id) || null;
}

// Companion update: each pet trails its owner and auto-fires at the nearest
// live monster in range. Shots go into game.projectiles with the owner's id so
// the existing collision/coin pipeline credits kills to the owner. Standalone
// export so it's unit-testable; updateWave calls it each frame.
export function updatePets(game, dt, hooks = {}) {
  const { onPetShoot } = hooks;
  const cfg = CONFIG.pet;
  (game.pets || []).forEach((pet) => {
    const owner = game.players.find((p) => p.id === pet.ownerId);
    if (!owner || !owner.alive) { pet.alive = false; return; } // its person is gone

    // follow: close the gap to the owner, but hang back at a standoff distance
    const d = Math.hypot(owner.x - pet.x, owner.z - pet.z);
    if (d > cfg.followDist) stepToward(pet, owner.x, owner.z, cfg.moveSpeed, dt);

    // per-pet combat stats (resolved from its type at spawn; fall back to shared)
    const range = pet.attackRange ?? cfg.attackRange;
    const cooldown = pet.fireCooldown ?? cfg.fireCooldown;
    const damage = pet.damage ?? cfg.damage;
    const sp = pet.projectileSpeed ?? cfg.projectileSpeed;

    // acquire the nearest live monster within range
    pet.fireCd = Math.max(0, (pet.fireCd || 0) - dt);
    let target = null;
    let best = range * range;
    for (const m of game.monsters) {
      if (!m.alive) continue;
      const dd = (m.x - pet.x) ** 2 + (m.z - pet.z) ** 2;
      if (dd < best) { best = dd; target = m; }
    }
    if (!target) return;
    pet.yaw = Math.atan2(target.x - pet.x, target.z - pet.z); // face the mark
    if (pet.fireCd > 0) return;

    pet.fireCd = cooldown;
    const dx = target.x - pet.x, dz = target.z - pet.z;
    const dist = Math.hypot(dx, dz) || 1;
    const proj = createProjectile(
      game.nextId(), pet.ownerId,
      pet.x, pet.y + 0.8, pet.z,
      (dx / dist) * sp, (dz / dist) * sp, damage, pet.element ?? null
    );
    proj.fromPet = true; // lets the renderer draw a smaller shot
    game.projectiles.push(proj);
    onPetShoot?.(pet);
  });
  game.pets = (game.pets || []).filter((pet) => pet.alive);
}

export function updateWave(game, keys, dt, hooks = {}) {
  const { sfx, onKill, onHit, onChestOpen, onEnemyShoot, onWallHit, onPetShoot } = hooks;
  // does a projectile (small circle) overlap any maze wall?
  const blockedByWall = (proj) =>
    game.maze && game.maze.walls.some((w) => resolveCircleAABB(proj.x, proj.z, CONFIG.projectile.radius, w));
  const r = CONFIG.wave.arenaRadius;
  const groundFn = () => 0;

  game.players.forEach((p) => {
    movePlayer(game, keys, p, dt, groundFn, sfx);
    const d = Math.hypot(p.x, p.z);
    if (d > r) { p.x = (p.x / d) * r; p.z = (p.z / d) * r; }
    // the arena is a maze — players collide with walls (monsters phase through)
    if (game.maze) {
      for (let pass = 0; pass < 2; pass++) {
        for (const wall of game.maze.walls) {
          const fix = resolveCircleAABB(p.x, p.z, CONFIG.player.radius, wall);
          if (fix) { p.x = fix.x; p.z = fix.z; }
        }
      }
    }
    p.hitCooldown = Math.max(0, (p.hitCooldown || 0) - dt);
    tryShoot(game, keys, p, dt, sfx);
    // walk over a chest to open it
    for (const chest of game.chests || []) {
      if (chest.opened) continue;
      if (circleHit(p.x, p.z, CONFIG.player.radius, chest.x, chest.z, chest.radius)) {
        const reward = game.openChest(chest, p);
        if (reward) onChestOpen?.(chest, p, reward);
      }
    }
  });

  const alivePlayers = game.players.filter((p) => p.alive);
  // maze pathfinding: one BFS flow field per player, reused by every monster
  const flows = game.maze
    ? alivePlayers.map((p) => {
        const c = cellIndexAt(game.maze, p.x, p.z);
        return { cell: c, next: c >= 0 ? flowField(game.maze, c) : null };
      })
    : null;

  game.monsters.forEach((m) => {
    if (!m.alive || alivePlayers.length === 0) return;
    let target = alivePlayers[0];
    let ti = 0;
    let best = Infinity;
    alivePlayers.forEach((p, i) => {
      const dd = (p.x - m.x) ** 2 + (p.z - m.z) ** 2;
      if (dd < best) { best = dd; target = p; ti = i; }
    });

    // steer toward the player, but route through the maze via the flow field
    let tx = target.x, tz = target.z;
    if (flows) {
      const mCell = cellIndexAt(game.maze, m.x, m.z);
      const f = flows[ti];
      if (mCell >= 0 && f.cell >= 0 && mCell !== f.cell && f.next) {
        const step = f.next[mCell];
        if (step >= 0 && step !== mCell) {
          const cc = game.maze.cellCenters[step];
          tx = cc.x; tz = cc.z; // head to the next cell along the path
        }
      }
    }

    // per-type behaviour: skeletons are fast, zombies slow but hit harder
    const mod = CONFIG.monsterTypes[m.type] || { speedMult: 1, contactMult: 1 };
    let speed = (m.isBoss ? CONFIG.monster.moveSpeed * 0.8 : CONFIG.monster.moveSpeed) * (mod.speedMult ?? 1);
    if (m.slowT > 0) { speed *= CONFIG.element.ice.slowFactor; m.slowT = Math.max(0, m.slowT - dt); }
    stepToward(m, tx, tz, speed, dt);
    if (circleHit(m.x, m.z, m.radius, target.x, target.z, CONFIG.player.radius)) {
      if ((target.hitCooldown || 0) <= 0) {
        const dmg = m.isBoss
          ? CONFIG.boss.contactDamage
          : CONFIG.monster.contactDamage * (mod.contactMult ?? 1);
        game.damagePlayer(target, dmg);
        target.hitCooldown = CONFIG.monster.contactCooldownSec;
        sfx?.hurt?.();
      }
    }

    // skeletons snipe: fire a bone projectile at the player when in range
    if (mod.ranged && !m.isBoss) {
      m._fireCd = (m._fireCd ?? 0) - dt;
      const dist = Math.hypot(target.x - m.x, target.z - m.z);
      if (m._fireCd <= 0 && dist <= mod.ranged.range) {
        m._fireCd = mod.ranged.cooldown;
        const dx = target.x - m.x, dz = target.z - m.z;
        const d = Math.hypot(dx, dz) || 1;
        const sp = mod.ranged.speed;
        const bone = createProjectile(game.nextId(), m.id, m.x, 1.0, m.z, (dx / d) * sp, (dz / d) * sp, mod.ranged.damage);
        game.enemyProjectiles.push(bone);
        onEnemyShoot?.(bone);
      }
    }
  });

  // enemy (skeleton) projectiles — travel and hurt players on contact
  game.enemyProjectiles.forEach((proj) => {
    if (!proj.alive) return;
    stepProjectile(proj, dt);
    if (blockedByWall(proj)) { proj.alive = false; onWallHit?.(proj); return; } // stopped by a wall
    for (const pl of alivePlayers) {
      if (circleHit(proj.x, proj.z, CONFIG.projectile.radius, pl.x, pl.z, CONFIG.player.radius)) {
        game.damagePlayer(pl, proj.damage);
        proj.alive = false;
        sfx?.hurt?.();
        break;
      }
    }
  });
  game.enemyProjectiles = game.enemyProjectiles.filter((p) => p.alive);

  // companions trail their owner and shoot; their rockets join game.projectiles
  // and are resolved by the collision pass below (same frame).
  updatePets(game, dt, { onPetShoot });

  game.projectiles.forEach((proj) => {
    if (!proj.alive) return;
    stepProjectile(proj, dt);
    if (blockedByWall(proj)) { proj.alive = false; onWallHit?.(proj); return; } // stopped by a wall
    for (const m of game.monsters) {
      if (!m.alive) continue;
      if (circleHit(proj.x, proj.z, CONFIG.projectile.radius, m.x, m.z, m.radius)) {
        const wasAlive = m.alive;
        game.damageMonster(m, proj.damage, playerById(game, proj.ownerId));
        proj.alive = false;
        sfx?.hit?.();
        onHit?.(m, proj); // impact spark (fires on every hit, lethal or not)
        if (wasAlive && !m.alive) onKill?.(m);
        // survivors catch the elemental effect
        else if (m.alive && proj.element === 'fire') {
          m.burnDps = proj.damage * CONFIG.element.fire.burnFraction;
          m.burnT = CONFIG.element.fire.burnSec;
          m.burnOwnerId = proj.ownerId;
        } else if (m.alive && proj.element === 'ice') {
          m.slowT = CONFIG.element.ice.slowSec;
        }
        break;
      }
    }
  });
  game.projectiles = game.projectiles.filter((p) => p.alive);

  // fire burn damage-over-time; a burn kill still drops a coin to its owner
  game.monsters.forEach((m) => {
    if (!m.alive || m.burnT <= 0) return;
    m.burnT = Math.max(0, m.burnT - dt);
    const wasAlive = m.alive;
    game.damageMonster(m, m.burnDps * dt, playerById(game, m.burnOwnerId));
    if (wasAlive && !m.alive) onKill?.(m);
  });

  game.tickWave(dt);
}

export function updateParkour(game, keys, dt, hooks = {}) {
  const { sfx, onChop, onRespawn, onComplete } = hooks;
  const course = game.parkour;

  // advance motion (single source of truth; the renderer reads these positions)
  game.parkourTime = (game.parkourTime || 0) + dt;
  const t = game.parkourTime;
  // moving platforms slide; record each one's per-frame delta so riders move too
  course.platforms.forEach((pl) => {
    if (!pl.moving) return;
    const nx = pl.homeX + blockOffset(pl.range, pl.speed, pl.phase, t);
    pl._dx = nx - pl.x;
    pl.x = nx;
  });
  const axes = course.axes || [];
  axes.forEach((a) => { const h = axeHead(a, t); a.hx = h.x; a.hy = h.y; a.hz = h.z; a.angle = h.angle; });

  const groundFn = (x, z) => {
    for (const plat of course.platforms) {
      if (pointOnPlatform(x, z, plat)) return plat.y;
    }
    return -Infinity;
  };

  // Lose a chance: respawn at the start pad if lives remain, else it's over.
  const loseLife = (p) => {
    p.parkourLives = (p.parkourLives ?? 1) - 1;
    if (p.parkourLives > 0) {
      const s = course.start;
      p.x = s.x; p.z = s.z; p.y = s.y; p.vy = 0; p.onGround = true;
      onRespawn?.(p);
    } else {
      game.playerDied(p);
    }
  };

  game.players.forEach((p) => {
    if (!p.alive) return;
    // ride a moving platform: if standing on one, get carried by its slide
    if (p.onGround) {
      const rider = course.platforms.find((pl) => pl.moving && pointOnPlatform(p.x, p.z, pl));
      if (rider) p.x += rider._dx;
    }
    movePlayer(game, keys, p, dt, groundFn, sfx);
    if (hasFallen(p.y, course.fallY)) {
      loseLife(p);
      return;
    }
    // swinging axe: chopped in half
    const torsoY = p.y + 0.9;
    const chopped = axes.some((a) =>
      hitsAxe(p.x, torsoY, p.z, CONFIG.player.radius, { x: a.hx, y: a.hy, z: a.hz }, a.radius));
    if (chopped) {
      onChop?.(p);
      sfx?.hurt?.();
      loseLife(p);
      return;
    }
    if (game.mode === 'parkour' && p.onGround && pointOnPlatform(p.x, p.z, course.goal)) {
      sfx?.levelup?.();
      game.completeParkour();
      onComplete?.();
    }
  });
}
