// Level progression rules. Pure functions over a level number (1-based).
import { CONFIG } from './config.js';

export function isShopLevel(level) {
  return level >= 1 && level % CONFIG.levels.shopEvery === 0;
}

export function isFinalLevel(level) {
  return level === CONFIG.levels.finalLevel;
}

export function hasBoss(level) {
  // "the final level has from 1 to 3 bosses but only the final level"
  return isFinalLevel(level);
}

export function nextLevel(level) {
  return level + 1;
}

// Monsters start at 1 hp (level 1) and gain hpPerLevel each level.
export function monsterHp(level) {
  return CONFIG.monster.baseHp + (level - 1) * CONFIG.monster.hpPerLevel;
}
