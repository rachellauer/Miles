// Wave sizing. "every wave has from 10 to 50 monsters".
import { CONFIG } from './config.js';
import { randInt } from './rng.js';

export function waveSize(rng) {
  return randInt(rng, CONFIG.wave.minMonsters, CONFIG.wave.maxMonsters);
}
