// Crafting materials lying around the village. They cluster where you'd expect
// — branches and wood under the trees, stone and clay around the rocks, weeds
// out on the grass — and a fresh crop appears each day.
import { CONFIG } from './config.js';
import { MATERIALS } from './catalog.js';
import { isWater } from './world.js';
import { pointInBox } from './physics.js';
import { randRange, randInt } from './rng.js';

// Weighted draw, so iron nuggets stay scarce and branches are everywhere.
export function pickMaterial(pool, rng) {
  if (!pool.length) return null;
  const total = pool.reduce((sum, m) => sum + m.weight, 0);
  let roll = rng() * total;
  for (const m of pool) {
    roll -= m.weight;
    if (roll <= 0) return m;
  }
  return pool[pool.length - 1];
}

export function materialsFrom(source) {
  return MATERIALS.filter((m) => m.source === source);
}

// A spot near one of `list`, or null if there's nothing to sit beside.
function nearAny(list, spread, rng) {
  if (!list.length) return null;
  const item = list[randInt(rng, 0, list.length - 1)];
  return {
    x: item.x + randRange(rng, -spread, spread),
    z: item.z + randRange(rng, -spread, spread),
  };
}

// Scatter a day's worth of materials. Called on load and on each new day.
export function spawnMaterials(world, rng, nextId) {
  const cfg = CONFIG.material;
  const out = [];
  const limit = world.half - CONFIG.world.edgeMargin - 1;

  // A piece inside a wall can never be picked up, so buildings are rejected
  // outright — with a little margin, since you stand a short way off to gather.
  const insideBuilding = (x, z) =>
    world.buildings.some((b) => pointInBox(x, z, { ...b.box, w: b.box.w + 1, d: b.box.d + 1 }));

  const place = (source, spot) => {
    if (!spot) return;
    if (Math.abs(spot.x) > limit || Math.abs(spot.z) > limit) return;
    if (isWater(world, spot.x, spot.z)) return; // never in the drink
    if (insideBuilding(spot.x, spot.z)) return;
    const pool = materialsFrom(source);
    const species = pickMaterial(pool, rng);
    if (!species) return;
    out.push({
      id: nextId(),
      materialId: species.id,
      x: spot.x,
      z: spot.z,
      spin: rng() * Math.PI * 2,
      taken: false,
    });
  };

  for (let i = 0; i < randInt(rng, cfg.treeMin, cfg.treeMax); i++) {
    place('tree', nearAny(world.trees, 2.4, rng));
  }
  for (let i = 0; i < randInt(rng, cfg.rockMin, cfg.rockMax); i++) {
    place('rock', nearAny(world.rocks, 2.0, rng));
  }
  for (let i = 0; i < randInt(rng, cfg.groundMin, cfg.groundMax); i++) {
    place('ground', { x: randRange(rng, -limit, limit), z: randRange(rng, -limit, limit) });
  }

  return out;
}

// The closest material you could bend down and pick up.
export function nearestMaterial(materials, x, z, range = CONFIG.material.pickupRange) {
  let best = null;
  let bestD = Infinity;
  for (const m of materials) {
    if (m.taken) continue;
    const d = Math.hypot(m.x - x, m.z - z);
    if (d <= range && d < bestD) { best = m; bestD = d; }
  }
  return best;
}
