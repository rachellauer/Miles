import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createBreakout, movePaddle, stepBreakout, serveBall, bricksLeft, brickPoints,
  takeBreakoutEvent, breakoutPayout,
  BOARD_W, BOARD_H, PADDLE_Y, BALL_R, BRICK_ROWS, BRICK_COLS,
} from '../src/breakout.js';
import { makeRng } from '../src/rng.js';
import { CONFIG } from '../src/config.js';

const fresh = () => createBreakout(makeRng(1));

test('a new game racks up a full wall and serves the ball', () => {
  const game = fresh();
  assert.equal(game.bricks.length, BRICK_ROWS * BRICK_COLS);
  assert.equal(bricksLeft(game), BRICK_ROWS * BRICK_COLS);
  assert.equal(game.lives, CONFIG.arcade.breakoutLives);
  assert.equal(game.state, 'playing');
  assert.ok(game.ball.vy < 0, 'served upward');
});

test('the serve always heads up the board', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const game = createBreakout(makeRng(seed));
    assert.ok(game.ball.vy < 0, `seed ${seed} served downward`);
    const speed = Math.hypot(game.ball.vx, game.ball.vy);
    assert.ok(Math.abs(speed - CONFIG.arcade.breakoutBallSpeed) < 1e-6, 'consistent speed');
  }
});

test('higher rows are worth more', () => {
  for (let row = 1; row < BRICK_ROWS; row++) {
    assert.ok(brickPoints(row - 1) > brickPoints(row), `row ${row}`);
  }
});

test('bricks are laid out inside the board', () => {
  const game = fresh();
  for (const b of game.bricks) {
    assert.ok(b.x >= 0 && b.x + b.w <= BOARD_W + 1e-9, 'within the side walls');
    assert.ok(b.y > 0 && b.y + b.h < PADDLE_Y, 'above the paddle');
  }
});

test('the paddle clamps to the board', () => {
  const game = fresh();
  movePaddle(game, -50);
  assert.ok(game.paddle.x >= game.paddle.w / 2);
  movePaddle(game, 999);
  assert.ok(game.paddle.x <= BOARD_W - game.paddle.w / 2);
});

test('the ball bounces off the side walls and the ceiling', () => {
  const game = fresh();
  game.bricks.forEach((b) => { b.alive = false; });
  game.bricks.push({ x: -99, y: -99, w: 1, h: 1, row: 0, alive: true }); // keep it playing

  game.ball = { x: BALL_R + 0.05, y: 10, vx: -8, vy: 0 };
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.ok(game.ball.vx > 0, 'left wall');

  game.ball = { x: BOARD_W - BALL_R - 0.05, y: 10, vx: 8, vy: 0 };
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.ok(game.ball.vx < 0, 'right wall');

  game.ball = { x: 10, y: BALL_R + 0.05, vx: 0, vy: -8 };
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.ok(game.ball.vy > 0, 'ceiling');
});

test('the ball never escapes through a wall', () => {
  const game = fresh();
  const rng = makeRng(2);
  for (let i = 0; i < 6000 && game.state === 'playing'; i++) {
    movePaddle(game, game.ball.x); // perfect defence, so it keeps rallying
    stepBreakout(game, 1 / 60, rng);
    assert.ok(game.ball.x >= -0.5 && game.ball.x <= BOARD_W + 0.5, `escaped sideways at ${game.ball.x}`);
    assert.ok(game.ball.y >= -0.5, `escaped through the ceiling at ${game.ball.y}`);
  }
});

test('the paddle sends the ball back up', () => {
  const game = fresh();
  game.paddle.x = 10;
  game.ball = { x: 10, y: PADDLE_Y - BALL_R, vx: 0, vy: 9 };
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.ok(game.ball.vy < 0, 'bounced upward');
  assert.equal(takeBreakoutEvent(game), 'paddle');
});

test('where the ball hits the paddle decides the angle', () => {
  const speed = CONFIG.arcade.breakoutBallSpeed;
  const bounce = (offset) => {
    const game = fresh();
    game.paddle.x = 10;
    game.ball = { x: 10 + offset * (game.paddle.w / 2), y: PADDLE_Y - BALL_R, vx: 0, vy: speed };
    stepBreakout(game, 1 / 60, makeRng(1));
    return game.ball.vx;
  };
  assert.ok(bounce(-0.9) < -0.5, 'left edge sends it left');
  assert.ok(bounce(0.9) > 0.5, 'right edge sends it right');
  assert.ok(Math.abs(bounce(0)) < 0.5, 'dead centre goes near-vertical');
});

test('the paddle preserves the ball speed, so rallies do not run away', () => {
  const game = fresh();
  game.paddle.x = 10;
  game.ball = { x: 10.8, y: PADDLE_Y - BALL_R, vx: 3, vy: 9 };
  const before = Math.hypot(game.ball.vx, game.ball.vy);
  stepBreakout(game, 1 / 60, makeRng(1));
  const after = Math.hypot(game.ball.vx, game.ball.vy);
  assert.ok(Math.abs(before - after) < 1e-6, `${before} -> ${after}`);
});

test('hitting a brick destroys it, scores, and deflects the ball', () => {
  const game = fresh();
  const brick = game.bricks.find((b) => b.alive);
  game.ball = {
    x: brick.x + brick.w / 2,
    y: brick.y + brick.h + BALL_R - 0.05,
    vx: 0,
    vy: -9,
  };
  const before = bricksLeft(game);
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.equal(bricksLeft(game), before - 1);
  assert.ok(game.score > 0);
  assert.ok(game.ball.vy > 0, 'bounced back down');
});

test('only one brick is broken per frame, so the bounce stays sane', () => {
  const game = fresh();
  // Park the ball where several bricks meet.
  const b = game.bricks[BRICK_COLS + 1];
  game.ball = { x: b.x, y: b.y, vx: 0.1, vy: 0.1 };
  const before = bricksLeft(game);
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.equal(bricksLeft(game), before - 1);
});

test('clearing the wall wins the round', () => {
  const game = fresh();
  game.bricks.forEach((b, i) => { if (i > 0) b.alive = false; });
  const last = game.bricks[0];
  game.ball = { x: last.x + last.w / 2, y: last.y + last.h + BALL_R - 0.05, vx: 0, vy: -9 };
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.equal(game.state, 'won');
  assert.equal(bricksLeft(game), 0);
});

test('dropping the ball costs a life and re-serves', () => {
  const game = fresh();
  game.ball = { x: 10, y: BOARD_H + 1, vx: 0, vy: 9 };
  stepBreakout(game, 1 / 60, makeRng(1));
  assert.equal(game.lives, CONFIG.arcade.breakoutLives - 1);
  assert.equal(takeBreakoutEvent(game), 'lost');
  assert.ok(game.ball.y < BOARD_H, 're-served onto the paddle');
  assert.equal(game.state, 'playing');
});

test('running out of lives ends the game', () => {
  const game = fresh();
  for (let i = 0; i < CONFIG.arcade.breakoutLives; i++) {
    game.ball = { x: 10, y: BOARD_H + 1, vx: 0, vy: 9 };
    stepBreakout(game, 1 / 60, makeRng(1));
  }
  assert.equal(game.state, 'over');
  assert.equal(game.lives, 0);
});

test('a finished game freezes', () => {
  const game = fresh();
  game.state = 'over';
  const before = JSON.stringify(game.ball);
  stepBreakout(game, 1, makeRng(1));
  assert.equal(JSON.stringify(game.ball), before);
  movePaddle(game, 1);
  assert.notEqual(game.paddle.x, 1, 'paddle frozen too');
});

// The failure mode that would make the cabinet unplayable: a ball travelling
// dead flat never comes down, so the round can never end.
test('a rally always resolves rather than stalling forever', () => {
  const rng = makeRng(5);
  const game = fresh();
  let frames = 0;
  // No paddle defence at all — the ball must eventually drain out the bottom.
  while (game.state === 'playing' && frames < 20_000) {
    stepBreakout(game, 1 / 60, rng);
    frames++;
  }
  assert.ok(game.state !== 'playing', `still rallying after ${frames} frames`);
});

test('payout rises with score, inside its bounds', () => {
  const cfg = CONFIG.arcade;
  assert.equal(breakoutPayout(0), cfg.breakoutMinPayout);
  assert.equal(breakoutPayout(999_999), cfg.breakoutMaxPayout);
  const mid = breakoutPayout(400);
  assert.ok(mid > cfg.breakoutMinPayout && mid < cfg.breakoutMaxPayout, `got ${mid}`);
});
