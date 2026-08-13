// "Garden Snake" — the arcade's snake cabinet. Eat the fruit, grow, and don't
// bite yourself. Pure state machine driven by dt in seconds; the renderer just
// draws `snake` and `food`.
import { CONFIG } from './config.js';

export const SNAKE_COLS = 17;
export const SNAKE_ROWS = 15;

export function cellsEqual(a, b) {
  return a.x === b.x && a.y === b.y;
}

// A free cell, chosen from everything the snake isn't occupying. Returns null
// when the board is completely full, which is a win rather than a crash.
export function placeFood(game, rng) {
  const free = [];
  for (let y = 0; y < game.rows; y++) {
    for (let x = 0; x < game.cols; x++) {
      if (!game.snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(rng() * free.length) % free.length];
}

export function createSnake(rng) {
  const cfg = CONFIG.arcade;
  const midY = Math.floor(SNAKE_ROWS / 2);
  const midX = Math.floor(SNAKE_COLS / 2);
  const game = {
    cols: SNAKE_COLS,
    rows: SNAKE_ROWS,
    // Head first. Starts three long, heading right.
    snake: [{ x: midX, y: midY }, { x: midX - 1, y: midY }, { x: midX - 2, y: midY }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: null,
    score: 0,
    interval: cfg.snakeStartInterval, // seconds per cell
    accum: 0,
    state: 'playing', // 'playing' | 'over' | 'won'
    lastEvent: null,
  };
  game.food = placeFood(game, rng);
  return game;
}

// Queue a turn. Reversing straight back into your own neck is rejected, and the
// turn only takes effect on the next tick — otherwise two quick presses in one
// tick could fold the snake back on itself.
export function setDirection(game, dx, dy) {
  if (!game || game.state !== 'playing') return { result: 'invalid' };
  const legal = (dx === 0 && Math.abs(dy) === 1) || (dy === 0 && Math.abs(dx) === 1);
  if (!legal) return { result: 'invalid' };
  if (game.snake.length > 1 && dx === -game.dir.x && dy === -game.dir.y) {
    return { result: 'blocked' }; // no instant 180
  }
  game.nextDir = { x: dx, y: dy };
  return { result: 'turned' };
}

// Move exactly one cell. Exported so tests can step deterministically without
// worrying about the tick accumulator.
export function advanceSnake(game, rng) {
  if (!game || game.state !== 'playing') return { result: 'invalid' };
  game.dir = { ...game.nextDir };

  const head = { x: game.snake[0].x + game.dir.x, y: game.snake[0].y + game.dir.y };

  if (head.x < 0 || head.x >= game.cols || head.y < 0 || head.y >= game.rows) {
    game.state = 'over';
    game.lastEvent = 'wall';
    return { result: 'died', reason: 'wall' };
  }

  const eating = !!game.food && cellsEqual(head, game.food);
  // The tail cell is about to move out of the way, so it isn't a collision —
  // unless we're growing this tick, in which case it stays put.
  const body = eating ? game.snake : game.snake.slice(0, -1);
  if (body.some((s) => cellsEqual(s, head))) {
    game.state = 'over';
    game.lastEvent = 'self';
    return { result: 'died', reason: 'self' };
  }

  game.snake.unshift(head);
  if (!eating) {
    game.snake.pop();
    return { result: 'moved' };
  }

  game.score += CONFIG.arcade.snakeFoodPoints;
  game.lastEvent = 'eat';
  game.interval = Math.max(CONFIG.arcade.snakeMinInterval, game.interval * CONFIG.arcade.snakeSpeedUp);
  game.food = placeFood(game, rng);
  if (!game.food) {
    game.state = 'won'; // filled the entire board
    return { result: 'won' };
  }
  return { result: 'ate' };
}

// Frame-loop entry point: banks up dt and advances a cell per interval.
export function stepSnake(game, dt, rng) {
  if (!game || game.state !== 'playing') return game;
  game.accum += dt;
  // Guard against a huge dt (a backgrounded tab) turning into dozens of moves.
  let budget = 4;
  while (game.accum >= game.interval && game.state === 'playing' && budget-- > 0) {
    game.accum -= game.interval;
    advanceSnake(game, rng);
  }
  if (budget <= 0) game.accum = 0;
  return game;
}

export function takeSnakeEvent(game) {
  if (!game) return null;
  const event = game.lastEvent;
  game.lastEvent = null;
  return event;
}

export function snakePayout(score) {
  const cfg = CONFIG.arcade;
  return Math.max(
    cfg.snakeMinPayout,
    Math.min(cfg.snakeMaxPayout, Math.round(score * cfg.snakeBellsPerPoint))
  );
}
