// "Hop Home" — the arcade's Frogger cabinet. Cross the road, then ride the logs
// across the river, and fill every bay on the far bank.
//
// The whole thing is a pure state machine driven by dt in seconds: no canvas, no
// key handling, no clock. game.js draws `lanes` and `frog` and calls hopFrog on
// a key press, which means the collision and drowning rules are all testable.
import { CONFIG } from './config.js';

export const COLS = 13;
// Row layout, top to bottom: the home bank, four river rows, a safe median,
// four road rows, and the starting bank.
export const ROWS = 11;
export const HOME_ROW = 0;
export const RIVER_ROWS = [1, 2, 3, 4];
export const MEDIAN_ROW = 5;
export const ROAD_ROWS = [6, 7, 8, 9];
export const START_ROW = 10;

// Columns on the top bank that count as a bay; anything else up there is bank
// wall and kills you, exactly like the original.
export const HOME_COLS = [1, 6, 11];

const FROG_WIDTH = 0.8; // a little forgiving on the edges

function makeLane(row, type, dir, speed, count, len, rng) {
  const items = [];
  const spacing = COLS / count;
  for (let i = 0; i < count; i++) {
    items.push({ x: i * spacing + rng() * (spacing * 0.4), len });
  }
  return { row, type, dir, speed, items };
}

// Later levels move faster. Traffic layout stays the same so the board is
// always readable — it's the speed that makes it hard.
export function createFrogger(rng, level = 1) {
  const cfg = CONFIG.arcade;
  const boost = 1 + (level - 1) * 0.22;
  const lanes = [
    // river: logs to ride
    makeLane(1, 'river', 1, 1.5 * boost, 3, 3, rng),
    makeLane(2, 'river', -1, 2.1 * boost, 3, 2, rng),
    makeLane(3, 'river', 1, 1.1 * boost, 2, 4, rng),
    makeLane(4, 'river', -1, 1.7 * boost, 3, 3, rng),
    // road: traffic to dodge
    makeLane(6, 'road', -1, 2.4 * boost, 3, 1, rng),
    makeLane(7, 'road', 1, 1.6 * boost, 2, 2, rng),
    makeLane(8, 'road', -1, 3.0 * boost, 3, 1, rng),
    makeLane(9, 'road', 1, 2.0 * boost, 2, 1, rng),
  ];
  return {
    cols: COLS,
    rows: ROWS,
    lanes,
    frog: { x: Math.floor(COLS / 2), y: START_ROW },
    homes: HOME_COLS.map(() => false),
    lives: cfg.froggerLives,
    score: 0,
    level,
    bestRow: START_ROW, // furthest row reached this life, for progress points
    state: 'playing', // 'playing' | 'over' | 'won'
    lastEvent: null, // 'squashed' | 'drowned' | 'home' | 'lost' — one-shot for the renderer
  };
}

export function laneAt(game, row) {
  return game.lanes.find((l) => l.row === row) ?? null;
}

// Does the frog at `x` overlap this lane item?
function overlaps(frogX, item) {
  const left = frogX + (1 - FROG_WIDTH) / 2;
  const right = left + FROG_WIDTH;
  return left < item.x + item.len && right > item.x;
}

// The log under the frog, or null if it's in open water.
export function logUnder(lane, frogX) {
  if (!lane || lane.type !== 'river') return null;
  return lane.items.find((item) => overlaps(frogX, item)) ?? null;
}

function resetFrog(game) {
  game.frog.x = Math.floor(COLS / 2);
  game.frog.y = START_ROW;
  game.bestRow = START_ROW;
}

function die(game, reason) {
  game.lives -= 1;
  game.lastEvent = reason;
  if (game.lives <= 0) {
    game.state = 'over';
    return;
  }
  resetFrog(game);
}

// Which bay index a column lands in, or -1 for bank wall.
export function bayAt(col) {
  return HOME_COLS.indexOf(col);
}

// One hop. dx/dy are -1, 0 or 1. Horizontal hops snap the frog back onto the
// grid, so riding a log part-way between columns doesn't misalign you forever.
export function hopFrog(game, dx, dy) {
  if (!game || game.state !== 'playing') return { result: 'invalid' };
  if (![-1, 0, 1].includes(dx) || ![-1, 0, 1].includes(dy)) return { result: 'invalid' };
  if (dx !== 0 && dy !== 0) return { result: 'invalid' }; // no diagonals

  const nextY = game.frog.y + dy;
  if (nextY < HOME_ROW || nextY > START_ROW) return { result: 'blocked' };

  const nextX = Math.round(game.frog.x) + dx;
  if (nextX < 0 || nextX >= COLS) return { result: 'blocked' };

  game.frog.x = nextX;
  game.frog.y = nextY;

  // Progress points for each new row reached on this life.
  if (nextY < game.bestRow) {
    game.score += CONFIG.arcade.froggerRowPoints;
    game.bestRow = nextY;
  }

  if (nextY === HOME_ROW) return settleHome(game);
  return { result: 'hopped' };
}

// Landing on the top bank: a free bay scores, a filled one or bare bank kills.
function settleHome(game) {
  const bay = bayAt(Math.round(game.frog.x));
  if (bay === -1 || game.homes[bay]) {
    die(game, 'squashed');
    return { result: 'died', reason: 'squashed' };
  }

  game.homes[bay] = true;
  game.score += CONFIG.arcade.froggerHomePoints;
  game.lastEvent = 'home';

  if (game.homes.every(Boolean)) {
    game.state = 'won';
    return { result: 'won' };
  }
  resetFrog(game);
  return { result: 'home' };
}

// Advance traffic and the river, then work out what that did to the frog.
export function stepFrogger(game, dt) {
  if (!game || game.state !== 'playing') return game;

  for (const lane of game.lanes) {
    for (const item of lane.items) {
      item.x += lane.dir * lane.speed * dt;
      // Wrap around once fully off the board.
      if (lane.dir > 0 && item.x > COLS) item.x = -item.len;
      else if (lane.dir < 0 && item.x + item.len < 0) item.x = COLS;
    }
  }

  const lane = laneAt(game, game.frog.y);
  if (!lane) return game; // banks and the median are always safe

  if (lane.type === 'road') {
    if (lane.items.some((item) => overlaps(game.frog.x, item))) {
      die(game, 'squashed');
    }
    return game;
  }

  // River: ride whatever is underfoot, or drown.
  const log = logUnder(lane, game.frog.x);
  if (!log) {
    die(game, 'drowned');
    return game;
  }
  game.frog.x += lane.dir * lane.speed * dt;
  // Carried off the edge of the board counts as drowning.
  if (game.frog.x < -0.5 || game.frog.x > COLS - 0.5) die(game, 'drowned');
  return game;
}

// Read and clear the one-shot event, so the renderer can play a sound once.
export function takeEvent(game) {
  if (!game) return null;
  const event = game.lastEvent;
  game.lastEvent = null;
  return event;
}

// Score converts to bells, capped so a long session can't out-earn the village.
export function froggerPayout(score) {
  const cfg = CONFIG.arcade;
  return Math.max(
    cfg.froggerMinPayout,
    Math.min(cfg.froggerMaxPayout, Math.round(score * cfg.froggerBellsPerPoint))
  );
}
