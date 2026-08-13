// The neighbours. Each villager potters around their own corner of the village
// by day, heads indoors at night, and remembers how well they know you.
// Pure logic — the renderer just reads x/z/yaw and draws an animal there.
import { CONFIG } from './config.js';
import { resolveMovement } from './world.js';
import { stepToward } from './physics.js';
import { randRange } from './rng.js';

// States: 'idle' (standing about) | 'walking' | 'heading_home' | 'inside'
export function createVillagers(world) {
  return CONFIG.villager.roster.map((entry) => {
    const home = world.buildings.find((b) => b.id === entry.homeId);
    const spot = home ? home.door : { x: 0, z: 0 };
    return {
      ...entry,
      home: { x: spot.x, z: spot.z },
      x: spot.x,
      z: spot.z,
      yaw: 0,
      state: 'idle',
      idleLeft: 0,
      target: { x: spot.x, z: spot.z },
      moving: false,
      friendship: 0,
      lastGreetDay: null, // dayKey of the last chat, so hearts grow once a day
    };
  });
}

// Villagers keep village hours: indoors overnight, out and about by day.
export function isBedtime(hour) {
  const { bedHour, wakeHour } = CONFIG.villager;
  return hour >= bedHour || hour < wakeHour;
}

// Pick somewhere to wander to, within wanderRadius of home and on dry land.
function pickTarget(v, world, rng) {
  const r = CONFIG.villager.wanderRadius;
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = rng() * Math.PI * 2;
    const dist = randRange(rng, 2, r);
    const x = v.home.x + Math.cos(angle) * dist;
    const z = v.home.z + Math.sin(angle) * dist;
    // resolveMovement slides out of anything solid; if the spot barely moves,
    // it was already walkable.
    const fixed = resolveMovement(world, x, z, CONFIG.villager.radius);
    if (Math.hypot(fixed.x - x, fixed.z - z) < 0.25) return { x: fixed.x, z: fixed.z };
  }
  return { x: v.home.x, z: v.home.z }; // hemmed in — just go home
}

function faceAlong(v, fromX, fromZ) {
  const dx = v.x - fromX;
  const dz = v.z - fromZ;
  if (Math.hypot(dx, dz) > 1e-4) v.yaw = Math.atan2(dx, dz);
}

// One frame for one villager.
export function updateVillager(v, world, clock, rng, dt) {
  const cfg = CONFIG.villager;
  const bedtime = isBedtime(clock.hour);

  if (bedtime && v.state !== 'inside') {
    v.state = 'heading_home';
    v.target = { x: v.home.x, z: v.home.z };
  } else if (!bedtime && v.state === 'inside') {
    // Back out onto the doorstep to start the day.
    v.x = v.home.x;
    v.z = v.home.z;
    v.state = 'idle';
    v.idleLeft = randRange(rng, cfg.idleMin, cfg.idleMax);
  }

  const prevX = v.x;
  const prevZ = v.z;

  switch (v.state) {
    case 'inside':
      v.moving = false;
      return v;

    case 'heading_home': {
      stepToward(v, v.target.x, v.target.z, cfg.moveSpeed, dt);
      const fixed = resolveMovement(world, v.x, v.z, cfg.radius);
      v.x = fixed.x;
      v.z = fixed.z;
      if (Math.hypot(v.x - v.target.x, v.z - v.target.z) < 0.6) v.state = 'inside';
      break;
    }

    case 'walking': {
      stepToward(v, v.target.x, v.target.z, cfg.moveSpeed, dt);
      const fixed = resolveMovement(world, v.x, v.z, cfg.radius);
      v.x = fixed.x;
      v.z = fixed.z;
      if (Math.hypot(v.x - v.target.x, v.z - v.target.z) < 0.5) {
        v.state = 'idle';
        v.idleLeft = randRange(rng, cfg.idleMin, cfg.idleMax);
      }
      break;
    }

    case 'idle':
    default:
      v.idleLeft -= dt;
      if (v.idleLeft <= 0) {
        v.target = pickTarget(v, world, rng);
        v.state = 'walking';
      }
      break;
  }

  const moved = Math.hypot(v.x - prevX, v.z - prevZ);
  v.moving = moved > 1e-4;
  if (v.moving) faceAlong(v, prevX, prevZ);
  return v;
}

export function updateVillagers(villagers, world, clock, rng, dt) {
  for (const v of villagers) updateVillager(v, world, clock, rng, dt);
  return villagers;
}

// Closest villager you could strike up a conversation with. Villagers who've
// gone indoors for the night aren't available.
export function nearestVillager(villagers, x, z, range = CONFIG.villager.talkRange) {
  let best = null;
  let bestD = Infinity;
  for (const v of villagers) {
    if (v.state === 'inside') continue;
    const d = Math.hypot(v.x - x, v.z - z);
    if (d <= range && d < bestD) { best = v; bestD = d; }
  }
  return best;
}

// Chatting builds friendship, but only the first time each day — so you can't
// farm hearts by mashing E.
export function greet(v, dayKey) {
  if (v.lastGreetDay === dayKey) return false;
  v.lastGreetDay = dayKey;
  v.friendship = Math.min(CONFIG.villager.maxFriendship, v.friendship + 1);
  return true;
}

// Friendship tier, which picks how warmly they talk to you.
export function friendshipTier(friendship) {
  if (friendship >= 12) return 'close';
  if (friendship >= 5) return 'friendly';
  return 'new';
}

// How many hearts to show in the UI (0-5).
export function hearts(friendship) {
  return Math.min(5, Math.floor((friendship / CONFIG.villager.maxFriendship) * 5 + 0.0001));
}
