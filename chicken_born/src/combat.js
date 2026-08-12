// Damage math. "players do 1 damage + weapon's damage".
import { CONFIG } from './config.js';

export function weaponDamage(weapon) {
  return weapon ? weapon.damage : 0;
}

export function totalDamage(weapon, base = CONFIG.player.baseDamage) {
  return base + weaponDamage(weapon);
}

export function applyDamage(hp, amount) {
  return Math.max(0, hp - amount);
}

export function isDead(hp) {
  return hp <= 0;
}
