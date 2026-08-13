// The village: a fixed set of building plots plus seeded decoration. The same
// seed always regenerates the same village, so a saved seed is enough to bring
// the whole place back. Pure data — the renderer turns this into meshes.
import { CONFIG } from './config.js';
import { makeRng, randRange } from './rng.js';
import {
  resolveCircleAABB,
  resolveCircleCircle,
  pointInBox,
  pointInCircle,
  clampToSquare,
} from './physics.js';

const DOOR_GAP = 1.2; // how far in front of the wall the doorstep sits

// Buildings come straight from config (hand-placed so the village always
// reads well); each grows a collider and a doorstep on its south face.
function buildBuildings() {
  return CONFIG.world.plots.map((p) => ({
    ...p,
    box: { x: p.x, z: p.z, w: p.w, d: p.d },
    door: { x: p.x, z: p.z + p.d / 2 + DOOR_GAP },
  }));
}

// Water bodies: the river's straight reaches plus the pond.
function buildWater() {
  return {
    river: CONFIG.world.river.map((r) => ({ ...r })),
    pond: { ...CONFIG.world.pond },
  };
}

// Footbridges over the river — walkable rectangles the movement code crosses.
function buildBridges() {
  return (CONFIG.world.bridges ?? []).map((b) => ({ ...b }));
}

export function isWater(world, x, z) {
  if (pointInCircle(x, z, world.water.pond)) return true;
  return world.water.river.some((r) => pointInBox(x, z, r));
}

// Would a decoration at (x,z) land somewhere silly — in the water, inside a
// building, blocking a doorway, or off the edge of the map?
function isClearSpot(world, x, z, margin) {
  const limit = world.half - CONFIG.world.edgeMargin;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
  if (isWater(world, x, z)) return false;
  // keep water margins walkable so you can always reach the bank to fish
  if (world.water.river.some((r) => pointInBox(x, z, { ...r, w: r.w + margin * 2, d: r.d + margin * 2 }))) return false;
  if (pointInCircle(x, z, { ...world.water.pond, r: world.water.pond.r + margin })) return false;
  for (const b of world.buildings) {
    if (pointInBox(x, z, { ...b.box, w: b.box.w + margin * 2, d: b.box.d + margin * 2 })) return false;
    const dd = Math.hypot(x - b.door.x, z - b.door.z);
    if (dd < 3.5) return false; // leave the doorstep clear
  }
  const ds = Math.hypot(x - CONFIG.world.spawn.x, z - CONFIG.world.spawn.z);
  if (ds < CONFIG.world.spawnClearRadius) return false; // keep the opening view clear
  return true;
}

// Scatter `count` items, rejecting spots that fail isClearSpot. Bounded retries
// so a crowded map can't spin forever — it just yields fewer items.
function scatter(world, rng, count, margin, make) {
  const out = [];
  const limit = world.half - CONFIG.world.edgeMargin;
  let attempts = 0;
  while (out.length < count && attempts < count * 40) {
    attempts++;
    const x = randRange(rng, -limit, limit);
    const z = randRange(rng, -limit, limit);
    if (!isClearSpot(world, x, z, margin)) continue;
    // don't stack decorations on top of each other
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < margin * 1.6)) continue;
    out.push(make(x, z, rng));
  }
  return out;
}

export function generateWorld(seed = 1) {
  const rng = makeRng(seed);
  const size = CONFIG.world.size;
  const world = {
    seed,
    size,
    half: size / 2,
    buildings: buildBuildings(),
    water: buildWater(),
    bridges: buildBridges(),
    spawn: { ...CONFIG.world.spawn },
  };

  world.trees = scatter(world, rng, CONFIG.world.treeCount, 2.2, (x, z, r) => ({
    x,
    z,
    r: CONFIG.world.treeRadius,
    scale: randRange(r, 0.85, 1.25),
    sway: randRange(r, 0, Math.PI * 2), // per-tree phase so the canopy isn't in lockstep
  }));
  world.rocks = scatter(world, rng, CONFIG.world.rockCount, 1.6, (x, z, r) => ({
    x,
    z,
    r: CONFIG.world.rockRadius,
    scale: randRange(r, 0.7, 1.3),
    spin: randRange(r, 0, Math.PI * 2),
  }));
  // Flowers are decoration only — no collision, so they can sit anywhere open.
  world.flowers = scatter(world, rng, CONFIG.world.flowerCount, 0.8, (x, z, r) => ({
    x,
    z,
    kind: Math.floor(r() * 4), // colour index, resolved by the renderer
    scale: randRange(r, 0.8, 1.2),
  }));

  return world;
}

// Slide a circle of `radius` to a legal position: inside the map, out of every
// building, tree, rock, and body of water. Called every frame for the player and
// for each villager, so it stays allocation-light and does a single pass.
export function resolveMovement(world, x, z, radius) {
  let px = x;
  let pz = z;

  const limit = world.half - CONFIG.world.edgeMargin;
  ({ x: px, z: pz } = clampToSquare(px, pz, limit));

  for (const b of world.buildings) {
    const hit = resolveCircleAABB(px, pz, radius, b.box);
    if (hit) { px = hit.x; pz = hit.z; }
  }
  // Standing on a bridge lets you cross the water beneath it, so skip the river
  // push entirely while your feet are on the planks.
  const onBridge = (world.bridges ?? []).some((b) => pointInBox(px, pz, b));
  if (!onBridge) {
    for (const r of world.water.river) {
      const hit = resolveCircleAABB(px, pz, radius, r);
      if (hit) { px = hit.x; pz = hit.z; }
    }
  }
  const pondHit = resolveCircleCircle(px, pz, radius, world.water.pond.x, world.water.pond.z, world.water.pond.r);
  if (pondHit) { px = pondHit.x; pz = pondHit.z; }

  for (const t of world.trees) {
    const hit = resolveCircleCircle(px, pz, radius, t.x, t.z, t.r);
    if (hit) { px = hit.x; pz = hit.z; }
  }
  for (const rock of world.rocks) {
    const hit = resolveCircleCircle(px, pz, radius, rock.x, rock.z, rock.r);
    if (hit) { px = hit.x; pz = hit.z; }
  }

  // A building push can shove you back into the map edge; re-clamp to be sure.
  return clampToSquare(px, pz, limit);
}

// Would the chase camera be looking from inside something solid at (x,z)?
// Only tall things count: the camera flies well above the rocks and the hedge,
// but tree canopies and rooflines reach its height.
function blocksCamera(world, x, z, probeR) {
  for (const b of world.buildings) {
    if (pointInBox(x, z, { ...b.box, w: b.box.w + probeR * 2, d: b.box.d + probeR * 2 })) return true;
  }
  for (const t of world.trees) {
    // Test against the canopy, which is much wider than the trunk collider.
    const canopyR = t.r + 1.15 * t.scale + probeR;
    const dx = x - t.x;
    const dz = z - t.z;
    if (dx * dx + dz * dz <= canopyR * canopyR) return true;
  }
  return false;
}

// How far behind the player the camera can sit without ending up inside a tree
// or a roof. Walks outward from the player and stops at the first obstruction,
// which is what keeps the view clear when you back into the scenery.
export function clearCameraDistance(world, px, pz, yaw, maxDist, minDist = 2.6, probeR = 0.6) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const step = 0.4;
  for (let d = minDist; d <= maxDist; d += step) {
    if (blocksCamera(world, px - fx * d, pz - fz * d, probeR)) {
      return Math.max(minDist, d - step);
    }
  }
  return maxDist;
}

// Nearest building whose doorstep is within `range` of (x,z) — the "press E to
// go inside" check.
export function buildingNearDoor(world, x, z, range = 2.2) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    const d = Math.hypot(x - b.door.x, z - b.door.z);
    if (d <= range && d < bestD) { best = b; bestD = d; }
  }
  return best;
}
