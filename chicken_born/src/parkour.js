// Floating-platform course generator. "every level the parkour gets harder":
// more platforms, wider gaps, smaller platforms, more lateral jitter.
import { CONFIG } from './config.js';
import { randRange } from './rng.js';

const TAU = Math.PI * 2;

export function hazardChanceForLevel(level) {
  const p = CONFIG.parkour;
  if (level < p.hazardStartLevel) return 0;
  return Math.min(p.hazardChanceMax, p.hazardChance + (level - p.hazardStartLevel) * p.hazardChancePerLevel);
}

export function platformCount(level) {
  return CONFIG.parkour.basePlatforms + (level - 1) * CONFIG.parkour.platformsPerLevel;
}

export function gapForLevel(level) {
  return CONFIG.parkour.baseGap + (level - 1) * CONFIG.parkour.gapPerLevel;
}

export function sizeForLevel(level) {
  return Math.max(
    CONFIG.parkour.minSize,
    CONFIG.parkour.baseSize - (level - 1) * CONFIG.parkour.sizeShrinkPerLevel
  );
}

export function jitterForLevel(level) {
  return CONFIG.parkour.baseJitter + (level - 1) * CONFIG.parkour.jitterPerLevel;
}

// Returns a course of platforms marching forward along +Z, plus start/goal refs.
export function generateParkour(level, rng) {
  const n = platformCount(level);
  const gap = gapForLevel(level);
  const size = sizeForLevel(level);
  const jitter = jitterForLevel(level);
  const y = CONFIG.parkour.platformY;

  const platforms = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i < n; i++) {
    // First and last platforms are centered & full-size (safe start / goal pad).
    const isEnd = i === 0 || i === n - 1;
    platforms.push({
      x: isEnd ? 0 : x,
      y,
      z,
      size: isEnd ? CONFIG.parkour.baseSize : size,
      goal: i === n - 1,
    });
    // Advance to the next platform center.
    z += gap + size;
    x = randRange(rng, -jitter, jitter);
  }

  // Features on interior platforms (never the start or goal pad). A platform
  // either slides (ride it) or gets a swinging axe. No two moving platforms in
  // a row, so there's always solid footing to time your jump from.
  const p = CONFIG.parkour;
  const chance = hazardChanceForLevel(level);
  const axes = [];
  for (let i = 1; i < n - 1; i++) {
    if (rng() >= chance) continue;
    const plat = platforms[i];
    const canMove = !platforms[i - 1].moving; // avoid back-to-back movers
    if (canMove && rng() < 0.5) {
      plat.moving = true;
      plat.homeX = plat.x;
      plat.range = p.platformRange;
      plat.speed = p.platformSpeed + (level - 1) * p.platformSpeedPerLevel;
      plat.phase = rng() * TAU;
      plat._dx = 0; // per-frame slide delta (set by the sim; carries riders)
    } else {
      axes.push({
        x: plat.x, y: plat.y, z: plat.z,
        length: p.axeLength, pivotHeight: p.axePivotHeight, maxAngle: p.axeMaxAngle,
        radius: p.axeHeadRadius, speed: p.axeSpeed + (level - 1) * p.axeSpeedPerLevel,
        phase: rng() * TAU,
        hx: plat.x, hy: plat.y, hz: plat.z, // live head position, updated by the sim
      });
    }
  }

  return {
    platforms,
    size,
    gap,
    fallY: CONFIG.parkour.fallY,
    start: platforms[0],
    goal: platforms[platforms.length - 1],
    movingPlatforms: platforms.filter((pl) => pl.moving),
    axes,
  };
}
