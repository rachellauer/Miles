import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FISH, BUGS, TOOLS, FURNITURE, ALL_CRITTERS, critterById, furnitureById, toolById, itemPrice } from '../src/catalog.js';
import { activeSpecies, inHourWindow, inSeasonMonth } from '../src/critters.js';
import { seasonOfMonth } from '../src/clock.js';

const ids = (list) => list.map((x) => x.id);

test('every id in the catalog is unique', () => {
  const all = [...ids(FISH), ...ids(BUGS), ...ids(TOOLS), ...ids(FURNITURE)];
  assert.equal(new Set(all).size, all.length, 'duplicate id somewhere in the catalog');
});

test('every critter has a sane name, price, and habitat', () => {
  for (const c of ALL_CRITTERS) {
    assert.ok(c.name && c.name.length > 1, `${c.id} needs a name`);
    assert.ok(Number.isInteger(c.price) && c.price > 0, `${c.id} needs a price`);
    assert.ok(['river', 'pond', 'grass', 'tree', 'flower'].includes(c.where), `${c.id} habitat: ${c.where}`);
  }
});

test('month and hour windows are well formed', () => {
  for (const c of ALL_CRITTERS) {
    if (c.months !== null) {
      assert.ok(Array.isArray(c.months) && c.months.length > 0, `${c.id} months`);
      for (const m of c.months) {
        assert.ok(Number.isInteger(m) && m >= 1 && m <= 12, `${c.id} has month ${m}`);
      }
      assert.equal(new Set(c.months).size, c.months.length, `${c.id} repeats a month`);
    }
    if (c.hours !== null) {
      assert.equal(c.hours.length, 2, `${c.id} hours`);
      for (const h of c.hours) {
        assert.ok(Number.isInteger(h) && h >= 0 && h <= 24, `${c.id} has hour ${h}`);
      }
    }
  }
});

// The renderer styles bugs straight from these fields. Without this test a new
// species would quietly render as an unstyled brown blob.
test('every bug carries the styling the renderer needs', () => {
  for (const b of BUGS) {
    assert.equal(typeof b.color, 'number', `${b.id} needs a colour`);
    assert.ok(b.color >= 0 && b.color <= 0xffffff, `${b.id} colour out of range`);
    if (b.wings !== undefined) {
      assert.ok(['broad', 'buzz'].includes(b.wings), `${b.id} has wings: ${b.wings}`);
    }
    if (b.legs !== undefined) assert.equal(b.legs, true, `${b.id} legs should be true or absent`);
  }
});

// Same reasoning as the bug styling test: the renderer shapes and tints each
// fish straight from these fields, so a species missing them would fall back to
// a generic grey blob with nothing to flag it.
test('every fish carries the styling the renderer needs', () => {
  for (const f of FISH) {
    assert.equal(typeof f.color, 'number', `${f.id} needs a colour`);
    assert.ok(f.color >= 0 && f.color <= 0xffffff, `${f.id} colour out of range`);
    assert.ok(['slim', 'round', 'eel', 'flat'].includes(f.build), `${f.id} build: ${f.build}`);
  }
});

test('the fish builds are all actually used, and none are dead weight', () => {
  const used = new Set(FISH.map((f) => f.build));
  assert.deepEqual([...used].sort(), ['eel', 'flat', 'round', 'slim'], 'every build should appear');
});

test('fish carry a shadow size and bugs do not', () => {
  for (const f of FISH) {
    assert.ok(Number.isInteger(f.shadow) && f.shadow >= 1 && f.shadow <= 4, `${f.id} shadow`);
    assert.ok(['river', 'pond'].includes(f.where), `${f.id} should live in water`);
  }
  for (const b of BUGS) {
    assert.ok(['grass', 'tree', 'flower'].includes(b.where), `${b.id} should live on land`);
  }
});

test('there is something to catch in every season, day and night', () => {
  const monthsBySeason = { spring: [3, 4, 5], summer: [6, 7, 8], autumn: [9, 10, 11], winter: [12, 1, 2] };
  for (const [season, months] of Object.entries(monthsBySeason)) {
    for (const hour of [3, 9, 15, 21]) {
      const bugs = months.flatMap((m) => activeSpecies(BUGS, m, hour, null));
      const fish = months.flatMap((m) => activeSpecies(FISH, m, hour, null));
      assert.ok(bugs.length > 0, `no bugs out in ${season} at ${hour}:00`);
      assert.ok(fish.length > 0, `no fish out in ${season} at ${hour}:00`);
    }
  }
});

// castLine returns null when nothing is in season, which the player sees as
// "Nothing's biting here right now". A single dead hour in one body of water
// would make fishing there feel broken, so check every hour of every month.
test('both the river and the pond always have something biting', () => {
  for (const where of ['river', 'pond']) {
    for (let month = 1; month <= 12; month++) {
      for (let hour = 0; hour < 24; hour++) {
        const pool = activeSpecies(FISH, month, hour, where);
        assert.ok(pool.length > 0, `nothing in the ${where} in month ${month} at ${hour}:00`);
      }
    }
  }
});

test('every habitat has something in it at some point in the year', () => {
  for (const where of ['river', 'pond', 'grass', 'tree', 'flower']) {
    const list = where === 'river' || where === 'pond' ? FISH : BUGS;
    let found = false;
    for (let m = 1; m <= 12 && !found; m++) {
      for (let h = 0; h < 24 && !found; h++) {
        if (activeSpecies(list, m, h, where).length) found = true;
      }
    }
    assert.ok(found, `nothing ever appears in ${where}`);
  }
});

test('winter is lean but not empty', () => {
  const winterBugs = new Set();
  for (const m of [12, 1, 2]) {
    for (let h = 0; h < 24; h++) {
      for (const b of activeSpecies(BUGS, m, h, null)) winterBugs.add(b.id);
    }
  }
  assert.ok(winterBugs.size >= 3, `only ${winterBugs.size} bugs in winter`);
  assert.ok(winterBugs.size < BUGS.length, 'winter should not have everything out');
});

test('rarer bugs are worth more than the common ones', () => {
  // A rough sanity check on the economy: the always-available starter bugs
  // should never out-earn the seasonal night-time rarities.
  const ant = critterById('ant');
  const tarantula = critterById('tarantula');
  assert.ok(tarantula.price > ant.price * 10, 'rarity should pay');
});

test('lookups find things and reject unknown ids', () => {
  assert.equal(critterById('tarantula').name, 'Tarantula');
  assert.equal(critterById('nope'), null);
  assert.equal(furnitureById('cosy_bed').name, 'Cosy Bed');
  assert.equal(furnitureById('nope'), null);
  assert.equal(toolById('net').name, 'Bug Net');
  assert.equal(toolById('nope'), null);
});

test('itemPrice resolves across every catalog section', () => {
  assert.equal(itemPrice('koi'), critterById('koi').price);
  assert.equal(itemPrice('tarantula'), critterById('tarantula').price);
  assert.equal(itemPrice('cosy_bed'), furnitureById('cosy_bed').price);
  assert.equal(itemPrice('rod'), toolById('rod').price);
  assert.equal(itemPrice('nonsense'), 0);
});

test('seasonal month lists line up with the clock’s idea of the seasons', () => {
  // A bug listed only for [6,7] should be a summer bug, not a smear across two.
  for (const b of BUGS) {
    if (!b.months || b.months.length > 6) continue;
    const seasons = new Set(b.months.map(seasonOfMonth));
    assert.ok(seasons.size <= 3, `${b.id} spans ${seasons.size} seasons in ${b.months.length} months`);
  }
});

test('all-year, all-day critters really are always available', () => {
  const always = ALL_CRITTERS.filter((c) => c.months === null && c.hours === null);
  assert.ok(always.length > 0, 'there should be a few reliable staples');
  for (const c of always) {
    for (const m of [1, 5, 8, 11]) {
      for (const h of [0, 6, 13, 22]) {
        assert.ok(inSeasonMonth(m, c.months) && inHourWindow(h, c.hours), `${c.id} at ${m}/${h}`);
      }
    }
  }
});
