// Fish and bugs: what's out right now, where it sits, and whether you caught it.
// All of it is a pure function of (catalog, clock, rng), so a test can ask
// "what's biting in the river at 2am in January?" without a browser.
import { CONFIG } from './config.js';
import { FISH, BUGS } from './catalog.js';
import { isWater } from './world.js';
import { randRange, randInt } from './rng.js';

// Is `hour` inside an [start, end) window that may wrap past midnight?
export function inHourWindow(hour, window) {
  if (!window) return true; // out all day
  const [start, end] = window;
  if (start === end) return true;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end; // wraps midnight
}

export function inSeasonMonth(month, months) {
  return !months || months.includes(month);
}

// Everything of one kind that could appear at this time, in this place.
export function activeSpecies(list, month, hour, where = null) {
  return list.filter(
    (s) =>
      (where === null || s.where === where) &&
      inSeasonMonth(month, s.months) &&
      inHourWindow(hour, s.hours)
  );
}

// Rarer things are worth more, so weight the draw by 1/price. Without this a
// 10,000-bell sturgeon would be as common as a 90-bell minnow.
export function pickWeighted(species, rng) {
  if (!species.length) return null;
  const weights = species.map((s) => 1 / Math.sqrt(Math.max(1, s.price)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < species.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return species[i];
  }
  return species[species.length - 1];
}

// --- spawning -------------------------------------------------------------
// A random point inside one of the river reaches or the pond.
function randomWaterPoint(world, where, rng) {
  if (where === 'pond') {
    const p = world.water.pond;
    // sqrt keeps the distribution even across the disc rather than clumping
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * (p.r - 1.2);
    return { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r };
  }
  const reaches = world.water.river;
  const reach = reaches[randInt(rng, 0, reaches.length - 1)];
  return {
    x: reach.x + randRange(rng, -reach.w / 2 + 0.8, reach.w / 2 - 0.8),
    z: reach.z + randRange(rng, -reach.d / 2 + 0.8, reach.d / 2 - 0.8),
  };
}

// Bugs sit on the ground, at the foot of a tree, or on a flower, depending on
// the species' `where`.
function randomLandPoint(world, where, rng) {
  const pickNear = (list, spread) => {
    if (!list.length) return null;
    const item = list[randInt(rng, 0, list.length - 1)];
    return {
      x: item.x + randRange(rng, -spread, spread),
      z: item.z + randRange(rng, -spread, spread),
    };
  };

  let spot = null;
  if (where === 'tree') spot = pickNear(world.trees, 1.6);
  else if (where === 'flower') spot = pickNear(world.flowers, 0.9);

  if (!spot) {
    const limit = world.half - CONFIG.world.edgeMargin - 1;
    spot = { x: randRange(rng, -limit, limit), z: randRange(rng, -limit, limit) };
  }
  // Never leave a bug floating on the water.
  return isWater(world, spot.x, spot.z) ? null : spot;
}

// Populate the village. Called on load and again whenever the calendar day
// rolls over, so each day brings a fresh set out.
export function spawnCritters(world, clock, rng, nextId) {
  const out = [];
  const cfg = CONFIG.critter;

  // fish, split across the two kinds of water
  for (const where of ['river', 'pond']) {
    const pool = activeSpecies(FISH, clock.month, clock.hour, where);
    if (!pool.length) continue;
    const count = randInt(rng, cfg.fishMin, cfg.fishMax);
    for (let i = 0; i < count; i++) {
      const species = pickWeighted(pool, rng);
      const spot = randomWaterPoint(world, where, rng);
      out.push({
        id: nextId(),
        kind: 'fish',
        speciesId: species.id,
        shadow: species.shadow,
        where,
        x: spot.x,
        z: spot.z,
        drift: rng() * Math.PI * 2, // heading, so shadows wander the water
        caught: false,
      });
    }
  }

  // bugs
  const bugPool = activeSpecies(BUGS, clock.month, clock.hour, null);
  if (bugPool.length) {
    const count = randInt(rng, cfg.bugMin, cfg.bugMax);
    for (let i = 0; i < count; i++) {
      const species = pickWeighted(bugPool, rng);
      const spot = randomLandPoint(world, species.where, rng);
      if (!spot) continue; // landed on water — skip rather than float
      out.push({
        id: nextId(),
        kind: 'bug',
        speciesId: species.id,
        where: species.where,
        x: spot.x,
        z: spot.z,
        fleeing: false,
        caught: false,
      });
    }
  }

  return out;
}

// --- per-frame ------------------------------------------------------------
// Fish shadows drift around their patch of water; bugs sit still until you get
// close, then scarper.
export function updateCritters(critters, world, player, dt, rng) {
  const cfg = CONFIG.critter;
  for (const c of critters) {
    if (c.caught) continue;

    if (c.kind === 'fish') {
      c.drift += randRange(rng, -1, 1) * dt; // lazy wander
      const nx = c.x + Math.sin(c.drift) * cfg.fishSpeed * dt;
      const nz = c.z + Math.cos(c.drift) * cfg.fishSpeed * dt;
      // Stay in the water — bounce off the bank by reversing the heading.
      if (isWater(world, nx, nz)) { c.x = nx; c.z = nz; }
      else c.drift += Math.PI * 0.6;
      continue;
    }

    // bug
    const d = Math.hypot(player.x - c.x, player.z - c.z);
    if (d < cfg.bugFleeRange && player.running) {
      c.fleeing = true;
    }
    if (c.fleeing) {
      const away = Math.atan2(c.x - player.x, c.z - player.z);
      c.x += Math.sin(away) * cfg.bugFleeSpeed * dt;
      c.z += Math.cos(away) * cfg.bugFleeSpeed * dt;
      if (d > cfg.bugFleeRange * 2.5) c.fleeing = false;
    }
  }
  return critters;
}

// --- catching -------------------------------------------------------------
export function nearestCritter(critters, kind, x, z, range) {
  let best = null;
  let bestD = Infinity;
  for (const c of critters) {
    if (c.caught || c.kind !== kind) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d <= range && d < bestD) { best = c; bestD = d; }
  }
  return best;
}

// Is there fishable water within casting distance, and which body is it?
export function waterInFront(world, x, z, yaw) {
  const cfg = CONFIG.critter;
  for (let d = 1; d <= cfg.castRange; d += 0.5) {
    const px = x + Math.sin(yaw) * d;
    const pz = z + Math.cos(yaw) * d;
    if (isWater(world, px, pz)) {
      const inPond = Math.hypot(px - world.water.pond.x, pz - world.water.pond.z) <= world.water.pond.r;
      return { x: px, z: pz, where: inPond ? 'pond' : 'river' };
    }
  }
  return null;
}

// Start a cast. If a fish shadow is drifting near where the bobber landed you
// hook that specific fish, so what you reel in matches what you could see. With
// no shadow nearby it falls back to whatever's in season here. Returns null when
// nothing at all is biting (wrong month, wrong hour).
export function castLine(world, clock, rng, spot, target = null) {
  let species = null;
  if (target) {
    species = FISH.find((f) => f.id === target.speciesId) ?? null;
  }
  if (!species) {
    const pool = activeSpecies(FISH, clock.month, clock.hour, spot.where);
    if (!pool.length) return null;
    species = pickWeighted(pool, rng);
  }
  const cfg = CONFIG.critter;
  return {
    state: 'waiting',
    spot,
    speciesId: species.id,
    shadow: species.shadow,
    targetId: target ? target.id : null, // which shadow to remove on a catch
    timer: randRange(rng, cfg.biteWaitMin, cfg.biteWaitMax),
    result: null,
  };
}

// Advance a cast. Moves waiting -> bite -> missed on its own; hooking is the
// player's job (see hookFish).
export function updateFishing(fishing, dt) {
  if (!fishing || fishing.state === 'done') return fishing;
  fishing.timer -= dt;
  if (fishing.timer > 0) return fishing;

  if (fishing.state === 'waiting') {
    fishing.state = 'bite';
    fishing.timer = CONFIG.critter.biteWindow;
  } else if (fishing.state === 'bite') {
    fishing.state = 'done';
    fishing.result = 'missed'; // too slow — it got away
  }
  return fishing;
}

// Strike. Only lands during the bite window; striking early scares it off.
export function hookFish(fishing) {
  if (!fishing || fishing.state === 'done') return null;
  if (fishing.state === 'bite') {
    fishing.state = 'done';
    fishing.result = 'caught';
    return { kind: 'fish', speciesId: fishing.speciesId };
  }
  fishing.state = 'done';
  fishing.result = 'scared'; // struck too early
  return null;
}

// Swing the net. Returns the caught critter or null.
export function swingNet(critters, x, z) {
  const bug = nearestCritter(critters, 'bug', x, z, CONFIG.critter.netRange);
  if (!bug) return null;
  bug.caught = true;
  return { kind: 'bug', speciesId: bug.speciesId };
}
