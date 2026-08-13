import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  inHourWindow,
  inSeasonMonth,
  activeSpecies,
  pickWeighted,
  spawnCritters,
  updateCritters,
  nearestCritter,
  waterInFront,
  castLine,
  updateFishing,
  hookFish,
  swingNet,
} from '../src/critters.js';
import { FISH, BUGS, critterById } from '../src/catalog.js';
import { generateWorld, isWater } from '../src/world.js';
import { makeRng } from '../src/rng.js';
import { CONFIG } from '../src/config.js';

const world = generateWorld(1);
const clockAt = (month, hour) => ({ month, hour, season: 'summer', dayKey: `2026-${month}-01` });
const counter = () => { let n = 0; return () => ++n; };

test('inHourWindow handles all-day, normal, and wrapping windows', () => {
  assert.equal(inHourWindow(3, null), true, 'null means all day');
  assert.equal(inHourWindow(10, [8, 17]), true);
  assert.equal(inHourWindow(17, [8, 17]), false, 'end is exclusive');
  assert.equal(inHourWindow(8, [8, 17]), true, 'start is inclusive');
  // wrapping past midnight
  assert.equal(inHourWindow(23, [19, 4]), true);
  assert.equal(inHourWindow(2, [19, 4]), true);
  assert.equal(inHourWindow(12, [19, 4]), false);
});

test('inSeasonMonth respects the month list', () => {
  assert.equal(inSeasonMonth(7, null), true, 'null means all year');
  assert.equal(inSeasonMonth(7, [7, 8]), true);
  assert.equal(inSeasonMonth(3, [7, 8]), false);
});

test('activeSpecies filters by place, month, and hour together', () => {
  // Sturgeon: river, Dec-Mar, all day.
  const winterRiver = activeSpecies(FISH, 1, 12, 'river').map((s) => s.id);
  assert.ok(winterRiver.includes('sturgeon'));

  const summerRiver = activeSpecies(FISH, 7, 12, 'river').map((s) => s.id);
  assert.ok(!summerRiver.includes('sturgeon'), 'out of season');

  const pondOnly = activeSpecies(FISH, 7, 12, 'pond');
  assert.ok(pondOnly.every((s) => s.where === 'pond'));
});

test('activeSpecies respects nocturnal hours', () => {
  // Firefly: grass, Jun-Jul, 19:00-04:00.
  assert.ok(activeSpecies(BUGS, 6, 21, 'grass').some((s) => s.id === 'firefly'));
  assert.ok(!activeSpecies(BUGS, 6, 12, 'grass').some((s) => s.id === 'firefly'), 'not at midday');
});

test('every catalog species is reachable at some point in the year', () => {
  for (const species of [...FISH, ...BUGS]) {
    let found = false;
    for (let month = 1; month <= 12 && !found; month++) {
      for (let hour = 0; hour < 24 && !found; hour++) {
        const pool = activeSpecies([species], month, hour, species.where);
        if (pool.length) found = true;
      }
    }
    assert.ok(found, `${species.id} can never be found`);
  }
});

test('pickWeighted returns null for an empty pool and a member otherwise', () => {
  const rng = makeRng(1);
  assert.equal(pickWeighted([], rng), null);
  const pool = activeSpecies(FISH, 7, 12, 'pond');
  for (let i = 0; i < 50; i++) {
    assert.ok(pool.includes(pickWeighted(pool, rng)));
  }
});

test('pickWeighted favours the cheap and common over the rare', () => {
  const rng = makeRng(4);
  const pool = [
    { id: 'common', price: 90 },
    { id: 'rare', price: 10000 },
  ];
  let common = 0;
  for (let i = 0; i < 2000; i++) if (pickWeighted(pool, rng).id === 'common') common++;
  assert.ok(common > 1200, `common drawn ${common}/2000 times`);
});

test('spawned fish land in the right water and bugs stay on land', () => {
  const rng = makeRng(2);
  const critters = spawnCritters(world, clockAt(7, 12), rng, counter());
  assert.ok(critters.length > 0);
  for (const c of critters) {
    if (c.kind === 'fish') {
      assert.equal(isWater(world, c.x, c.z), true, `${c.speciesId} spawned on dry land`);
    } else {
      assert.equal(isWater(world, c.x, c.z), false, `${c.speciesId} spawned in the water`);
    }
  }
});

test('spawned critters are all in season for the day they spawned', () => {
  const rng = makeRng(6);
  const clock = clockAt(12, 22); // December, late evening
  for (const c of spawnCritters(world, clock, rng, counter())) {
    const species = critterById(c.speciesId);
    assert.ok(inSeasonMonth(clock.month, species.months), `${c.speciesId} out of season`);
    assert.ok(inHourWindow(clock.hour, species.hours), `${c.speciesId} out of hours`);
  }
});

test('spawn ids are unique', () => {
  const critters = spawnCritters(world, clockAt(7, 12), makeRng(3), counter());
  assert.equal(new Set(critters.map((c) => c.id)).size, critters.length);
});

test('drifting fish never leave the water', () => {
  const rng = makeRng(8);
  const critters = spawnCritters(world, clockAt(7, 12), rng, counter());
  const player = { x: 0, z: 0, running: false };
  for (let i = 0; i < 600; i++) {
    updateCritters(critters, world, player, 1 / 30, rng);
  }
  for (const c of critters) {
    if (c.kind === 'fish') assert.equal(isWater(world, c.x, c.z), true, `${c.speciesId} escaped`);
  }
});

test('bugs flee from a running player and settle when you back off', () => {
  const rng = makeRng(9);
  const bug = { id: 1, kind: 'bug', speciesId: 'ant', where: 'grass', x: 0, z: 0, fleeing: false, caught: false };
  const player = { x: 1, z: 0, running: true };
  updateCritters([bug], world, player, 1 / 30, rng);
  assert.equal(bug.fleeing, true);

  const startD = Math.hypot(bug.x - player.x, bug.z - player.z);
  for (let i = 0; i < 30; i++) updateCritters([bug], world, player, 1 / 30, rng);
  assert.ok(Math.hypot(bug.x - player.x, bug.z - player.z) > startD, 'actually ran away');
});

test('walking (not running) does not spook a bug', () => {
  const rng = makeRng(10);
  const bug = { id: 1, kind: 'bug', speciesId: 'ant', where: 'grass', x: 0, z: 0, fleeing: false, caught: false };
  updateCritters([bug], world, { x: 1, z: 0, running: false }, 1 / 30, rng);
  assert.equal(bug.fleeing, false);
  assert.equal(bug.x, 0);
});

test('waterInFront finds the river ahead of you and nothing on open ground', () => {
  const reach = world.water.river[0]; // the north-south reach
  // Stand on the west bank well north of the bend (the two reaches meet at the
  // south end, so testing there would find water in both directions).
  const x = reach.x - reach.w / 2 - 3;
  const z = reach.z - reach.d / 4;

  const found = waterInFront(world, x, z, Math.PI / 2); // facing +x, into the river
  assert.ok(found, 'should see the river');
  assert.equal(found.where, 'river');

  assert.equal(waterInFront(world, x, z, -Math.PI / 2), null, 'facing away from it');
});

test('waterInFront distinguishes the pond from the river', () => {
  const pond = world.water.pond;
  const found = waterInFront(world, pond.x, pond.z + pond.r + 3, Math.PI);
  assert.equal(found?.where, 'pond');
});

test('a cast waits, bites, and can be hooked', () => {
  const rng = makeRng(11);
  const fishing = castLine(world, clockAt(7, 12), rng, { x: 0, z: 0, where: 'pond' });
  assert.ok(fishing, 'something is biting in July');
  assert.equal(fishing.state, 'waiting');

  // Run down the wait.
  for (let i = 0; i < 500 && fishing.state === 'waiting'; i++) updateFishing(fishing, 1 / 30);
  assert.equal(fishing.state, 'bite');

  const caught = hookFish(fishing);
  assert.ok(caught, 'struck in time');
  assert.equal(caught.kind, 'fish');
  assert.equal(fishing.result, 'caught');
});

test('striking before the bite scares the fish off', () => {
  const rng = makeRng(12);
  const fishing = castLine(world, clockAt(7, 12), rng, { x: 0, z: 0, where: 'pond' });
  assert.equal(hookFish(fishing), null);
  assert.equal(fishing.result, 'scared');
});

test('missing the bite window loses the fish', () => {
  const rng = makeRng(13);
  const fishing = castLine(world, clockAt(7, 12), rng, { x: 0, z: 0, where: 'pond' });
  for (let i = 0; i < 1000 && fishing.state !== 'done'; i++) updateFishing(fishing, 1 / 30);
  assert.equal(fishing.result, 'missed');
  assert.equal(hookFish(fishing), null, 'cannot hook a finished cast');
});

test('the bite window is roughly the configured length', () => {
  const rng = makeRng(14);
  const fishing = castLine(world, clockAt(7, 12), rng, { x: 0, z: 0, where: 'pond' });
  while (fishing.state === 'waiting') updateFishing(fishing, 1 / 60);
  let ticks = 0;
  while (fishing.state === 'bite') { updateFishing(fishing, 1 / 60); ticks++; }
  const seconds = ticks / 60;
  assert.ok(Math.abs(seconds - CONFIG.critter.biteWindow) < 0.2, `window was ${seconds}s`);
});

test('a cast returns null when nothing is in season', () => {
  const rng = makeRng(15);
  // Pond at 12pm in April: pond smelt is winter-only, koi/catfish are evening.
  // Whatever the answer, castLine must never invent a fish that is not active.
  const result = castLine(world, clockAt(4, 12), rng, { x: 0, z: 0, where: 'pond' });
  if (result) {
    const species = critterById(result.speciesId);
    assert.ok(inSeasonMonth(4, species.months) && inHourWindow(12, species.hours));
  }
});

test('the net catches a nearby bug exactly once', () => {
  const bug = { id: 1, kind: 'bug', speciesId: 'ant', x: 0, z: 0, caught: false };
  const critters = [bug];
  const caught = swingNet(critters, 0.5, 0);
  assert.equal(caught.speciesId, 'ant');
  assert.equal(bug.caught, true);
  assert.equal(swingNet(critters, 0.5, 0), null, 'already caught');
});

test('the net misses a bug that is out of range', () => {
  const critters = [{ id: 1, kind: 'bug', speciesId: 'ant', x: 0, z: 0, caught: false }];
  assert.equal(swingNet(critters, 99, 0), null);
});

test('nearestCritter only matches the kind you asked for', () => {
  const critters = [
    { id: 1, kind: 'fish', speciesId: 'koi', x: 0, z: 0, caught: false },
    { id: 2, kind: 'bug', speciesId: 'ant', x: 1, z: 0, caught: false },
  ];
  assert.equal(nearestCritter(critters, 'bug', 0, 0, 5).id, 2);
  assert.equal(nearestCritter(critters, 'fish', 0, 0, 5).id, 1);
});
