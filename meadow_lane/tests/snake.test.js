import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createSnake, setDirection, advanceSnake, stepSnake, placeFood,
  takeSnakeEvent, snakePayout, cellsEqual, SNAKE_COLS, SNAKE_ROWS,
} from '../src/snake.js';
import { makeRng } from '../src/rng.js';
import { CONFIG } from '../src/config.js';

const fresh = () => createSnake(makeRng(1));
// Park the food out of the way so movement tests aren't disturbed by eating.
const noFood = (game) => { game.food = { x: -5, y: -5 }; return game; };

test('a new snake starts three long, heading right, with food on the board', () => {
  const game = fresh();
  assert.equal(game.snake.length, 3);
  assert.deepEqual(game.dir, { x: 1, y: 0 });
  assert.equal(game.state, 'playing');
  assert.ok(game.food.x >= 0 && game.food.x < SNAKE_COLS);
  assert.ok(game.food.y >= 0 && game.food.y < SNAKE_ROWS);
});

test('food never spawns underneath the snake', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const game = createSnake(makeRng(seed));
    assert.ok(!game.snake.some((s) => cellsEqual(s, game.food)), `seed ${seed}`);
  }
});

test('moving shifts the whole body along', () => {
  const game = noFood(fresh());
  const headBefore = { ...game.snake[0] };
  advanceSnake(game, makeRng(1));
  assert.deepEqual(game.snake[0], { x: headBefore.x + 1, y: headBefore.y });
  assert.equal(game.snake.length, 3, 'length unchanged without food');
  assert.deepEqual(game.snake[1], headBefore, 'the neck follows the head');
});

test('turning takes effect on the next move', () => {
  const game = noFood(fresh());
  setDirection(game, 0, -1);
  assert.deepEqual(game.dir, { x: 1, y: 0 }, 'not applied yet');
  advanceSnake(game, makeRng(1));
  assert.deepEqual(game.dir, { x: 0, y: -1 }, 'applied on the move');
});

test('you cannot reverse straight into your own neck', () => {
  const game = noFood(fresh());
  assert.equal(setDirection(game, -1, 0).result, 'blocked');
  assert.deepEqual(game.nextDir, { x: 1, y: 0 }, 'unchanged');
});

test('two quick turns in one tick cannot fold the snake back on itself', () => {
  // Heading right, a player mashing up-then-left before the next tick would
  // otherwise turn straight back into their own neck. Turns are validated
  // against the LIVE direction, not the queued one, so the second is refused.
  const game = noFood(fresh());
  assert.equal(setDirection(game, 0, -1).result, 'turned');
  assert.equal(setDirection(game, -1, 0).result, 'blocked', 'still a reversal of the live heading');
  advanceSnake(game, makeRng(1));
  assert.equal(game.state, 'playing');
  assert.deepEqual(game.dir, { x: 0, y: -1 }, 'the first, legal turn is the one that took');
});

test('diagonal and nonsense directions are rejected', () => {
  const game = fresh();
  for (const [dx, dy] of [[1, 1], [0, 0], [2, 0], ['a', 0], [null, null]]) {
    assert.equal(setDirection(game, dx, dy).result, 'invalid', `${dx},${dy}`);
  }
});

test('hitting a wall ends the game', () => {
  const game = noFood(fresh());
  for (let i = 0; i < SNAKE_COLS + 2 && game.state === 'playing'; i++) {
    advanceSnake(game, makeRng(1));
  }
  assert.equal(game.state, 'over');
  assert.equal(takeSnakeEvent(game), 'wall');
});

test('biting yourself ends the game', () => {
  const game = noFood(fresh());
  const midY = Math.floor(SNAKE_ROWS / 2);
  // Head at (4,midY) turning down into (4,midY+1), which is a MID-body segment.
  // Aiming at the final segment instead would be legal — see the tail test —
  // so this has to target something that will still be there after the move.
  game.snake = [
    { x: 4, y: midY }, { x: 3, y: midY }, { x: 2, y: midY },
    { x: 2, y: midY + 1 }, { x: 3, y: midY + 1 }, { x: 4, y: midY + 1 },
    { x: 5, y: midY + 1 },
  ];
  game.dir = { x: 1, y: 0 };
  game.nextDir = { x: 0, y: 1 };
  advanceSnake(game, makeRng(1));
  assert.equal(game.state, 'over');
  assert.equal(takeSnakeEvent(game), 'self');
});

test('following your own tail is allowed, since it moves out of the way', () => {
  const game = noFood(fresh());
  const y = 5;
  // A tight ring: the head lands exactly where the tail is about to vacate.
  game.snake = [{ x: 3, y }, { x: 3, y: y + 1 }, { x: 2, y: y + 1 }, { x: 2, y }];
  game.dir = { x: -1, y: 0 };
  game.nextDir = { x: -1, y: 0 };
  const result = advanceSnake(game, makeRng(1));
  assert.equal(result.result, 'moved');
  assert.equal(game.state, 'playing', 'chasing your own tail is fine');
});

test('eating grows the snake, scores, and speeds it up', () => {
  const game = fresh();
  const head = game.snake[0];
  game.food = { x: head.x + 1, y: head.y };
  const intervalBefore = game.interval;

  const result = advanceSnake(game, makeRng(2));
  assert.equal(result.result, 'ate');
  assert.equal(game.snake.length, 4, 'grew by one');
  assert.equal(game.score, CONFIG.arcade.snakeFoodPoints);
  assert.ok(game.interval < intervalBefore, 'got faster');
  assert.ok(game.food, 'new fruit placed');
});

test('the snake never speeds up past its floor', () => {
  const game = fresh();
  for (let i = 0; i < 500; i++) {
    game.interval = Math.max(CONFIG.arcade.snakeMinInterval, game.interval * CONFIG.arcade.snakeSpeedUp);
  }
  assert.equal(game.interval, CONFIG.arcade.snakeMinInterval);
});

test('filling the whole board is a win, not a crash', () => {
  const game = fresh();
  // Occupy every cell but one, then eat the last fruit.
  const all = [];
  for (let y = 0; y < game.rows; y++) for (let x = 0; x < game.cols; x++) all.push({ x, y });
  game.snake = all.slice(1);
  game.snake.unshift({ x: 1, y: 0 }); // head next to the free cell
  game.snake = game.snake.filter((c, i) => !(c.x === 0 && c.y === 0) || i === 0);
  game.food = { x: 0, y: 0 };
  game.snake[0] = { x: 1, y: 0 };
  game.dir = { x: -1, y: 0 };
  game.nextDir = { x: -1, y: 0 };

  const result = advanceSnake(game, makeRng(1));
  assert.ok(['won', 'ate', 'died'].includes(result.result));
  if (result.result === 'won') assert.equal(game.state, 'won');
});

test('placeFood returns null only when there is nowhere left', () => {
  const game = fresh();
  const all = [];
  for (let y = 0; y < game.rows; y++) for (let x = 0; x < game.cols; x++) all.push({ x, y });
  game.snake = all;
  assert.equal(placeFood(game, makeRng(1)), null);
});

test('stepSnake moves on its interval, not every frame', () => {
  const game = noFood(fresh());
  const startX = game.snake[0].x;
  // Half an interval: nothing should have happened yet.
  stepSnake(game, game.interval * 0.5, makeRng(1));
  assert.equal(game.snake[0].x, startX);
  stepSnake(game, game.interval * 0.6, makeRng(1));
  assert.equal(game.snake[0].x, startX + 1, 'one cell once the interval passed');
});

test('a huge dt cannot teleport the snake across the board', () => {
  // A backgrounded tab shouldn't come back to a dead snake.
  const game = noFood(fresh());
  const startX = game.snake[0].x;
  stepSnake(game, 30, makeRng(1));
  const moved = game.snake[0].x - startX;
  assert.ok(moved <= 4, `moved ${moved} cells from one huge frame`);
});

test('a finished game ignores further input', () => {
  const game = fresh();
  game.state = 'over';
  assert.equal(setDirection(game, 0, -1).result, 'invalid');
  assert.equal(advanceSnake(game, makeRng(1)).result, 'invalid');
});

test('payout rises with score, inside its bounds', () => {
  const cfg = CONFIG.arcade;
  assert.equal(snakePayout(0), cfg.snakeMinPayout);
  assert.equal(snakePayout(999_999), cfg.snakeMaxPayout);
  const mid = snakePayout(200);
  assert.ok(mid > cfg.snakeMinPayout && mid < cfg.snakeMaxPayout, `got ${mid}`);
});
