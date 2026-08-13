// "Brick Bash" — the arcade's Breakout cabinet, and the only continuous-physics
// game in the building. Units are abstract: the board is BOARD_W by BOARD_H and
// the renderer scales that to the canvas.
import { CONFIG } from './config.js';

export const BOARD_W = 20;
export const BOARD_H = 24;
export const PADDLE_Y = 22.4;
export const PADDLE_H = 0.5;
export const BALL_R = 0.32;

export const BRICK_ROWS = 5;
export const BRICK_COLS = 9;
const BRICK_TOP = 3;
const BRICK_H = 0.9;

// Higher rows are worth more, same as the original.
export function brickPoints(row) {
  return (BRICK_ROWS - row) * CONFIG.arcade.breakoutRowPoints;
}

function buildBricks() {
  const bricks = [];
  const margin = 0.6;
  const w = (BOARD_W - margin * 2) / BRICK_COLS;
  for (let row = 0; row < BRICK_ROWS; row++) {
    for (let col = 0; col < BRICK_COLS; col++) {
      bricks.push({
        x: margin + col * w,
        y: BRICK_TOP + row * BRICK_H,
        w,
        h: BRICK_H,
        row,
        alive: true,
      });
    }
  }
  return bricks;
}

// Put the ball back on the paddle, aimed up and slightly to one side.
export function serveBall(game, rng) {
  const speed = CONFIG.arcade.breakoutBallSpeed;
  const angle = (-Math.PI / 2) + (rng() - 0.5) * 0.7; // mostly upward
  game.ball = {
    x: game.paddle.x,
    y: PADDLE_Y - BALL_R - 0.1,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  };
  return game;
}

export function createBreakout(rng) {
  const cfg = CONFIG.arcade;
  const game = {
    width: BOARD_W,
    height: BOARD_H,
    paddle: { x: BOARD_W / 2, w: cfg.breakoutPaddleW },
    ball: null,
    bricks: buildBricks(),
    lives: cfg.breakoutLives,
    score: 0,
    state: 'playing', // 'playing' | 'over' | 'won'
    lastEvent: null,
  };
  serveBall(game, rng);
  return game;
}

// Move the paddle to an absolute x, clamped so it stays on the board.
export function movePaddle(game, x) {
  if (!game || game.state !== 'playing') return game;
  const half = game.paddle.w / 2;
  game.paddle.x = Math.min(BOARD_W - half, Math.max(half, x));
  return game;
}

function circleHitsBrick(ball, brick) {
  const nearestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
  const nearestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
  const dx = ball.x - nearestX;
  const dy = ball.y - nearestY;
  return dx * dx + dy * dy <= BALL_R * BALL_R;
}

export function bricksLeft(game) {
  return game.bricks.filter((b) => b.alive).length;
}

export function stepBreakout(game, dt, rng) {
  if (!game || game.state !== 'playing') return game;
  const ball = game.ball;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Side and ceiling walls.
  if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); }
  else if (ball.x > BOARD_W - BALL_R) { ball.x = BOARD_W - BALL_R; ball.vx = -Math.abs(ball.vx); }
  if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); }

  // Paddle. Where it hits decides the angle, so the player can aim.
  const half = game.paddle.w / 2;
  if (
    ball.vy > 0 &&
    ball.y + BALL_R >= PADDLE_Y &&
    ball.y - BALL_R <= PADDLE_Y + PADDLE_H &&
    ball.x >= game.paddle.x - half - BALL_R &&
    ball.x <= game.paddle.x + half + BALL_R
  ) {
    const offset = (ball.x - game.paddle.x) / half; // -1 (left edge) .. 1 (right)
    const angle = (-Math.PI / 2) + offset * CONFIG.arcade.breakoutMaxBounceAngle;
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.y = PADDLE_Y - BALL_R - 0.01;
    game.lastEvent = 'paddle';
  }

  // Bricks. Reflect off whichever axis the ball was least far into, so a hit on
  // a brick's side doesn't bounce it straight back down.
  for (const brick of game.bricks) {
    if (!brick.alive || !circleHitsBrick(ball, brick)) continue;
    brick.alive = false;
    game.score += brickPoints(brick.row);
    game.lastEvent = 'brick';

    const overlapX = Math.min(
      Math.abs(ball.x - brick.x), Math.abs(ball.x - (brick.x + brick.w))
    );
    const overlapY = Math.min(
      Math.abs(ball.y - brick.y), Math.abs(ball.y - (brick.y + brick.h))
    );
    if (overlapX < overlapY) ball.vx = -ball.vx;
    else ball.vy = -ball.vy;

    if (bricksLeft(game) === 0) {
      game.state = 'won';
      return game;
    }
    break; // one brick per frame keeps the bounce predictable
  }

  // Dropped it.
  if (ball.y - BALL_R > BOARD_H) {
    game.lives -= 1;
    game.lastEvent = 'lost';
    if (game.lives <= 0) game.state = 'over';
    else serveBall(game, rng);
  }
  return game;
}

export function takeBreakoutEvent(game) {
  if (!game) return null;
  const event = game.lastEvent;
  game.lastEvent = null;
  return event;
}

export function breakoutPayout(score) {
  const cfg = CONFIG.arcade;
  return Math.max(
    cfg.breakoutMinPayout,
    Math.min(cfg.breakoutMaxPayout, Math.round(score * cfg.breakoutBellsPerPoint))
  );
}
