import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnMaterials, nearestMaterial, materialsFrom, pickMaterial } from '../src/materials.js';
import { MATERIALS, materialById } from '../src/catalog.js';
import { generateWorld, isWater } from '../src/world.js';
import { makeRng } from '../src/rng.js';
import { CONFIG } from '../src/config.js';
import { pointInBox } from '../src/physics.js';

const world = generateWorld(1);
const counter = () => { let n = 0; return () => ++n; };

test('every material has a source the world can actually provide', () => {
  for (const m of MATERIALS) {
    assert.ok(['tree', 'rock', 'ground'].includes(m.source), `${m.id} source: ${m.source}`);
    assert.ok(Number.isInteger(m.weight) && m.weight > 0, `${m.id} weight`);
    assert.equal(typeof m.color, 'number', `${m.id} needs a colour for the renderer`);
    assert.ok(m.price > 0, `${m.id} price`);
  }
});

test('materialsFrom groups by source and covers every material', () => {
  const grouped = ['tree', 'rock', 'ground'].flatMap(materialsFrom);
  assert.equal(grouped.length, MATERIALS.length, 'nothing orphaned');
  for (const source of ['tree', 'rock', 'ground']) {
    assert.ok(materialsFrom(source).length > 0, `${source} yields nothing`);
  }
});

test('pickMaterial always returns a member of the pool', () => {
  const rng = makeRng(2);
  const pool = materialsFrom('rock');
  for (let i = 0; i < 200; i++) assert.ok(pool.includes(pickMaterial(pool, rng)));
  assert.equal(pickMaterial([], rng), null);
});

test('pickMaterial favours the common over the scarce', () => {
  const rng = makeRng(5);
  const pool = materialsFrom('rock'); // stone 3, clay 2, iron 1
  const tally = {};
  for (let i = 0; i < 3000; i++) {
    const m = pickMaterial(pool, rng);
    tally[m.id] = (tally[m.id] ?? 0) + 1;
  }
  assert.ok(tally.stone > tally.iron_nugget * 2, `stone ${tally.stone} vs iron ${tally.iron_nugget}`);
});

test('spawned materials land on dry, in-bounds ground', () => {
  const rng = makeRng(4);
  const materials = spawnMaterials(world, rng, counter());
  assert.ok(materials.length > 0);
  const limit = world.half - CONFIG.world.edgeMargin;
  for (const m of materials) {
    assert.ok(materialById(m.materialId), `${m.materialId} is real`);
    assert.equal(isWater(world, m.x, m.z), false, `${m.materialId} spawned in the water`);
    assert.ok(Math.abs(m.x) <= limit && Math.abs(m.z) <= limit, 'inside the village');
  }
});

test('spawn ids are unique and everything starts un-gathered', () => {
  const materials = spawnMaterials(world, makeRng(6), counter());
  assert.equal(new Set(materials.map((m) => m.id)).size, materials.length);
  assert.ok(materials.every((m) => m.taken === false));
});

test('tree and rock materials turn up near trees and rocks', () => {
  const materials = spawnMaterials(world, makeRng(7), counter());
  const near = (list, m, range) => list.some((o) => Math.hypot(o.x - m.x, o.z - m.z) <= range);
  for (const m of materials) {
    const source = materialById(m.materialId).source;
    if (source === 'tree') assert.ok(near(world.trees, m, 4), `${m.materialId} nowhere near a tree`);
    if (source === 'rock') assert.ok(near(world.rocks, m, 4), `${m.materialId} nowhere near a rock`);
  }
});

test('the same seed lays out the same materials', () => {
  const a = spawnMaterials(world, makeRng(9), counter());
  const b = spawnMaterials(world, makeRng(9), counter());
  assert.deepEqual(a, b);
});

test('nearestMaterial finds what you are standing over', () => {
  const materials = [
    { id: 1, materialId: 'wood', x: 0, z: 0, taken: false },
    { id: 2, materialId: 'stone', x: 1, z: 0, taken: false },
  ];
  assert.equal(nearestMaterial(materials, 0.9, 0)?.id, 2, 'picks the closer one');
  assert.equal(nearestMaterial(materials, 50, 50), null, 'nothing in reach');
});

test('an already-gathered material is no longer offered', () => {
  const materials = [{ id: 1, materialId: 'wood', x: 0, z: 0, taken: false }];
  assert.equal(nearestMaterial(materials, 0, 0)?.id, 1);
  materials[0].taken = true;
  assert.equal(nearestMaterial(materials, 0, 0), null);
});

test('a day yields enough materials to be worth gathering', () => {
  const cfg = CONFIG.material;
  const materials = spawnMaterials(world, makeRng(11), counter());
  // Placement rejects water and out-of-bounds spots, so allow a shortfall.
  const requested = cfg.treeMin + cfg.rockMin + cfg.groundMin;
  assert.ok(materials.length > requested * 0.6, `only ${materials.length} spawned`);
});

// Regression: loose ground spawns used to land inside houses roughly 1.4% of
// the time, where they can never be picked up. One seed passed by luck, so this
// sweeps a few hundred days' worth.
test('materials never spawn inside a building, across many days', () => {
  let checked = 0;
  for (let seed = 1; seed <= 200; seed++) {
    for (const m of spawnMaterials(world, makeRng(seed), counter())) {
      checked++;
      for (const b of world.buildings) {
        if (pointInBox(m.x, m.z, b.box)) {
          assert.fail(`${m.materialId} spawned inside ${b.id} on seed ${seed}`);
        }
      }
    }
  }
  assert.ok(checked > 2000, `only checked ${checked} placements`);
});
