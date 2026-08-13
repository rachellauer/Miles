import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createFrogger, hopFrog, stepFrogger, laneAt, logUnder, bayAt, takeEvent, froggerPayout,
  COLS, ROWS, HOME_ROW, START_ROW, MEDIAN_ROW, RIVER_ROWS, ROAD_ROWS, HOME_COLS,
} from '../src/frogger.js';
import { makeRng } from '../src/rng.js';
import { CONFIG } from '../src/config.js';

const fresh = (level = 1) => createFrogger(makeRng(1), level);

// Clear a lane so the frog can be placed without dying, or fill it to guarantee
// a collision — most tests want deterministic traffic, not whatever was dealt.
function clearLane(game, row) {
  laneAt(game, row).items = [];
}
function blockLane(game, row) {
  laneAt(game, row).items = [{ x: 0, len: COLS }];
}

test('a new game starts on the bottom bank with lives and empty bays', () => {
  const game = fresh();
  assert.equal(game.frog.y, START_ROW);
  assert.equal(game.state, 'playing');
  assert.equal(game.lives, CONFIG.arcade.froggerLives);
  assert.equal(game.score, 0);
  assert.ok(game.homes.every((h) => h === false));
});

test('the board has road, river, and safe rows in the classic layout', () => {
  const game = fresh();
  for (const row of ROAD_ROWS) assert.equal(laneAt(game, row).type, 'road', `row ${row}`);
  for (const row of RIVER_ROWS) assert.equal(laneAt(game, row).type, 'river', `row ${row}`);
  assert.equal(laneAt(game, MEDIAN_ROW), null, 'the median is safe');
  assert.equal(laneAt(game, START_ROW), null, 'the start bank is safe');
});

test('lanes alternate direction so traffic comes both ways', () => {
  const game = fresh();
  const roadDirs = ROAD_ROWS.map((r) => laneAt(game, r).dir);
  assert.ok(roadDirs.includes(1) && roadDirs.includes(-1));
  const riverDirs = RIVER_ROWS.map((r) => laneAt(game, r).dir);
  assert.ok(riverDirs.includes(1) && riverDirs.includes(-1));
});

test('later levels run faster', () => {
  const easy = createFrogger(makeRng(1), 1);
  const hard = createFrogger(makeRng(1), 4);
  for (let i = 0; i < easy.lanes.length; i++) {
    assert.ok(hard.lanes[i].speed > easy.lanes[i].speed, `lane ${i}`);
  }
});

test('hopping moves one cell and scores each new row reached', () => {
  const game = fresh();
  clearLane(game, ROAD_ROWS[3]);
  const result = hopFrog(game, 0, -1);
  assert.equal(result.result, 'hopped');
  assert.equal(game.frog.y, START_ROW - 1);
  assert.equal(game.score, CONFIG.arcade.froggerRowPoints);
});

test('hopping back down does not score again', () => {
  const game = fresh();
  for (const row of ROAD_ROWS) clearLane(game, row);
  hopFrog(game, 0, -1);
  const scored = game.score;
  hopFrog(game, 0, 1);
  hopFrog(game, 0, -1);
  assert.equal(game.score, scored, 'no farming points by bouncing');
});

test('you cannot hop off the board or diagonally', () => {
  const game = fresh();
  game.frog.x = 0;
  assert.equal(hopFrog(game, -1, 0).result, 'blocked');
  game.frog.x = COLS - 1;
  assert.equal(hopFrog(game, 1, 0).result, 'blocked');
  game.frog.y = START_ROW;
  assert.equal(hopFrog(game, 0, 1).result, 'blocked', 'cannot back off the bottom');
  assert.equal(hopFrog(game, 1, -1).result, 'invalid', 'no diagonals');
});

test('nonsense hops are rejected', () => {
  const game = fresh();
  for (const [dx, dy] of [[2, 0], [0, -3], ['a', 0], [null, null]]) {
    assert.equal(hopFrog(game, dx, dy).result, 'invalid');
  }
});

test('traffic squashes the frog and costs a life', () => {
  const game = fresh();
  const row = ROAD_ROWS[0];
  for (const r of ROAD_ROWS) clearLane(game, r);
  game.frog.y = row;
  game.frog.x = 5;
  blockLane(game, row);

  stepFrogger(game, 1 / 60);
  assert.equal(game.lives, CONFIG.arcade.froggerLives - 1);
  assert.equal(takeEvent(game), 'squashed');
  assert.equal(game.frog.y, START_ROW, 'back to the start bank');
});

test('open water drowns the frog', () => {
  const game = fresh();
  const row = RIVER_ROWS[0];
  clearLane(game, row); // no logs at all
  game.frog.y = row;
  game.frog.x = 5;

  stepFrogger(game, 1 / 60);
  assert.equal(game.lives, CONFIG.arcade.froggerLives - 1);
  assert.equal(takeEvent(game), 'drowned');
});

test('a log carries the frog along with it', () => {
  const game = fresh();
  const row = RIVER_ROWS[0];
  const lane = laneAt(game, row);
  lane.items = [{ x: 4, len: 4 }];
  lane.dir = 1;
  lane.speed = 2;
  game.frog.y = row;
  game.frog.x = 5;

  stepFrogger(game, 0.5);
  assert.ok(Math.abs(game.frog.x - 6) < 1e-9, `frog ended at ${game.frog.x}`);
  assert.equal(game.lives, CONFIG.arcade.froggerLives, 'riding is safe');
});

test('being carried off the edge on a log drowns you', () => {
  const game = fresh();
  const row = RIVER_ROWS[0];
  const lane = laneAt(game, row);
  lane.items = [{ x: COLS - 2, len: 4 }];
  lane.dir = 1;
  lane.speed = 4;
  game.frog.y = row;
  game.frog.x = COLS - 1;

  for (let i = 0; i < 60; i++) stepFrogger(game, 1 / 60);
  assert.ok(game.lives < CONFIG.arcade.froggerLives, 'washed away');
});

test('logUnder finds the log you are standing on and nothing in open water', () => {
  const game = fresh();
  const lane = laneAt(game, RIVER_ROWS[0]);
  lane.items = [{ x: 3, len: 3 }];
  assert.ok(logUnder(lane, 4), 'squarely on it');
  assert.equal(logUnder(lane, 9), null, 'well clear of it');
  assert.equal(logUnder(laneAt(game, ROAD_ROWS[0]), 0), null, 'roads have no logs');
});

test('lane items wrap around rather than vanishing', () => {
  const game = fresh();
  const lane = laneAt(game, ROAD_ROWS[0]);
  lane.dir = 1;
  lane.speed = 5;
  lane.items = [{ x: COLS - 0.5, len: 1 }];
  game.frog.y = START_ROW; // out of harm's way
  for (let i = 0; i < 120; i++) stepFrogger(game, 1 / 60);
  assert.ok(lane.items[0].x < COLS, 'came back around');
});

test('reaching a bay fills it and resets the frog', () => {
  const game = fresh();
  game.frog.y = HOME_ROW + 1;
  game.frog.x = HOME_COLS[0];
  for (const row of RIVER_ROWS) blockLane(game, row); // logs everywhere, so no drowning

  const result = hopFrog(game, 0, -1);
  assert.equal(result.result, 'home');
  assert.equal(game.homes[0], true);
  assert.ok(game.score >= CONFIG.arcade.froggerHomePoints);
  assert.equal(game.frog.y, START_ROW);
});

test('landing on bare bank between the bays kills you', () => {
  const game = fresh();
  const wall = [...Array(COLS).keys()].find((c) => bayAt(c) === -1);
  game.frog.y = HOME_ROW + 1;
  game.frog.x = wall;
  for (const row of RIVER_ROWS) blockLane(game, row);

  const result = hopFrog(game, 0, -1);
  assert.equal(result.result, 'died');
  assert.equal(game.lives, CONFIG.arcade.froggerLives - 1);
});

test('you cannot score the same bay twice', () => {
  const game = fresh();
  for (const row of RIVER_ROWS) blockLane(game, row);
  const goHome = () => {
    game.frog.y = HOME_ROW + 1;
    game.frog.x = HOME_COLS[0];
    return hopFrog(game, 0, -1);
  };
  goHome();
  const second = goHome();
  assert.equal(second.result, 'died', 'a filled bay is as fatal as the bank');
  assert.equal(game.homes.filter(Boolean).length, 1);
});

test('filling every bay wins the round', () => {
  const game = fresh();
  for (const row of RIVER_ROWS) blockLane(game, row);
  for (const col of HOME_COLS) {
    game.frog.y = HOME_ROW + 1;
    game.frog.x = col;
    hopFrog(game, 0, -1);
  }
  assert.equal(game.state, 'won');
  assert.ok(game.homes.every(Boolean));
});

test('running out of lives ends the game', () => {
  const game = fresh();
  const row = ROAD_ROWS[0];
  for (const r of ROAD_ROWS) clearLane(game, r);
  blockLane(game, row);
  for (let i = 0; i < CONFIG.arcade.froggerLives; i++) {
    game.frog.y = row;
    game.frog.x = 5;
    stepFrogger(game, 1 / 60);
  }
  assert.equal(game.state, 'over');
  assert.equal(game.lives, 0);
});

test('a finished game ignores further hops and steps', () => {
  const game = fresh();
  game.state = 'over';
  assert.equal(hopFrog(game, 0, -1).result, 'invalid');
  const before = JSON.stringify(game.lanes);
  stepFrogger(game, 1);
  assert.equal(JSON.stringify(game.lanes), before, 'the board freezes');
});

test('the median row is always safe to stand on', () => {
  const game = fresh();
  game.frog.y = MEDIAN_ROW;
  game.frog.x = 6;
  for (let i = 0; i < 600; i++) stepFrogger(game, 1 / 60);
  assert.equal(game.lives, CONFIG.arcade.froggerLives, 'nothing should ever hit you there');
});

test('bayAt maps the home columns and rejects the rest', () => {
  HOME_COLS.forEach((col, i) => assert.equal(bayAt(col), i));
  assert.equal(bayAt(0), -1);
  assert.equal(bayAt(COLS - 1), -1);
});

test('payout rises with score, inside its bounds', () => {
  const cfg = CONFIG.arcade;
  assert.equal(froggerPayout(0), cfg.froggerMinPayout);
  assert.equal(froggerPayout(999_999), cfg.froggerMaxPayout, 'capped');
  const mid = froggerPayout(300);
  assert.ok(mid > cfg.froggerMinPayout && mid < cfg.froggerMaxPayout, `got ${mid}`);
  assert.ok(froggerPayout(600) >= mid, 'more points, more bells');
});

test('a crossing is actually achievable — the board is not impossible', () => {
  // Walk a frog up the board one row per "turn", waiting on safe rows until the
  // way is clear. If this can never finish, the lanes are too dense to play.
  let crossed = false;
  for (let seed = 1; seed <= 30 && !crossed; seed++) {
    const game = createFrogger(makeRng(seed), 1);
    for (let t = 0; t < 4000 && game.state === 'playing'; t++) {
      stepFrogger(game, 1 / 60);
      const targetRow = game.frog.y - 1;
      const lane = laneAt(game, targetRow);
      const x = Math.round(game.frog.x);
      let safe = true;
      if (lane?.type === 'road') {
        safe = !lane.items.some((it) => x + 0.9 > it.x && x + 0.1 < it.x + it.len);
      } else if (lane?.type === 'river') {
        safe = !!logUnder(lane, x);
      }
      if (safe) hopFrog(game, 0, -1);
      if (game.homes.some(Boolean)) { crossed = true; break; }
    }
  }
  assert.ok(crossed, 'no frog ever reached a bay — the board is unplayable');
});
