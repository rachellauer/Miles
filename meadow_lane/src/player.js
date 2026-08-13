// The player character and its tank-style movement (A/D turn in place, W/S walk
// along your facing), matching chicken_born's control scheme. Pure logic: the
// renderer hands in a keys map and a dt, and reads the resulting position back.
import { CONFIG } from './config.js';
import { resolveMovement } from './world.js';

export const CONTROLS = {
  fwd: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  run: 'ShiftLeft',
  interact: 'KeyE',
};

export function createPlayer(spawn = CONFIG.world.spawn) {
  return {
    x: spawn.x,
    z: spawn.z,
    yaw: spawn.yaw ?? 0, // facing angle (radians)
    speed: 0, // current ground speed, for the walk-cycle animation
    moving: false,
  };
}

// Tank movement inside a square room. Same controls as outdoors, but bounded by
// the walls instead of the village collision set.
export function movePlayerInRoom(player, keys, dt, halfExtent) {
  const p = CONFIG.player;
  if (keys[CONTROLS.left]) player.yaw += p.turnSpeed * dt;
  if (keys[CONTROLS.right]) player.yaw -= p.turnSpeed * dt;

  let mv = 0;
  if (keys[CONTROLS.fwd]) mv += 1;
  if (keys[CONTROLS.back]) mv -= 1;

  const limit = Math.max(0, halfExtent - p.radius);
  if (mv !== 0) {
    const speed = p.moveSpeed * 0.75; // indoor shuffle, not a sprint
    const nx = player.x + Math.sin(player.yaw) * mv * speed * dt;
    const nz = player.z + Math.cos(player.yaw) * mv * speed * dt;
    const cx = Math.min(limit, Math.max(-limit, nx));
    const cz = Math.min(limit, Math.max(-limit, nz));
    const moved = Math.hypot(cx - player.x, cz - player.z);
    player.x = cx;
    player.z = cz;
    player.speed = dt > 0 ? moved / dt : 0;
  } else {
    player.speed = 0;
  }
  player.moving = player.speed > 0.05;
  player.running = false;
  return player;
}

// One frame of movement. Returns the player for convenience.
export function movePlayer(world, player, keys, dt) {
  const p = CONFIG.player;
  if (keys[CONTROLS.left]) player.yaw += p.turnSpeed * dt;
  if (keys[CONTROLS.right]) player.yaw -= p.turnSpeed * dt;

  let mv = 0;
  if (keys[CONTROLS.fwd]) mv += 1;
  if (keys[CONTROLS.back]) mv -= 1;

  const running = !!keys[CONTROLS.run] && mv > 0;
  const speed = p.moveSpeed * (running ? p.runMultiplier : 1);

  if (mv !== 0) {
    const fx = Math.sin(player.yaw);
    const fz = Math.cos(player.yaw);
    const nx = player.x + fx * mv * speed * dt;
    const nz = player.z + fz * mv * speed * dt;
    const resolved = resolveMovement(world, nx, nz, p.radius);
    // Actual distance covered after collisions — a player pressed into a wall
    // reports ~0 and stops the walk animation.
    const moved = Math.hypot(resolved.x - player.x, resolved.z - player.z);
    player.x = resolved.x;
    player.z = resolved.z;
    player.speed = dt > 0 ? moved / dt : 0;
  } else {
    player.speed = 0;
  }

  player.moving = player.speed > 0.05;
  player.running = running && player.moving;
  return player;
}
