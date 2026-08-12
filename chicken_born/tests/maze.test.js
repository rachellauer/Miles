import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeRng } from '../src/rng.js';
import { generateMaze, cellIndexAt, flowField } from '../src/maze.js';
import { CONFIG } from '../src/config.js';

// Reconstructs cell adjacency from the wall segments and floods from the center
// to confirm every cell is reachable (no trapped cells / unreachable chests).
function isFullyConnected(maze) {
  const { cellCenters, cols, rows } = maze;
  const key = (i, j) => `${i},${j}`;
  const byIJ = new Map(cellCenters.map((c) => [key(c.i, c.j), c]));
  const wallBetween = (a, b) => {
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    return maze.walls.some((w) => Math.abs(w.x - mx) < 0.5 && Math.abs(w.z - mz) < 0.5);
  };
  const seen = new Set([key(0, 0)]);
  const q = [[0, 0]];
  while (q.length) {
    const [i, j] = q.shift();
    const a = byIJ.get(key(i, j));
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || ni >= cols || nj < 0 || nj >= rows || seen.has(key(ni, nj))) continue;
      if (!wallBetween(a, byIJ.get(key(ni, nj)))) { seen.add(key(ni, nj)); q.push([ni, nj]); }
    }
  }
  return seen.size === cols * rows;
}

test('maze has the configured grid of cells and a centered spawn', () => {
  const m = generateMaze(makeRng(1));
  assert.equal(m.cellCenters.length, CONFIG.maze.cols * CONFIG.maze.rows);
  assert.equal(m.center.x, 0);
  assert.equal(m.center.z, 0);
  assert.ok(m.walls.length > 0);
});

test('every maze cell is reachable from the center (no traps)', () => {
  for (let seed = 1; seed <= 25; seed++) {
    assert.ok(isFullyConnected(generateMaze(makeRng(seed))), `seed ${seed} left a cell trapped`);
  }
});

test('all walls stay within the maze footprint', () => {
  const m = generateMaze(makeRng(7));
  const half = (CONFIG.maze.cols * CONFIG.maze.cellSize) / 2 + CONFIG.maze.wallThickness;
  for (const w of m.walls) {
    assert.ok(Math.abs(w.x) <= half + 1e-6 && Math.abs(w.z) <= half + 1e-6);
  }
});

test('maze generation is deterministic for a seed', () => {
  assert.deepEqual(generateMaze(makeRng(42)), generateMaze(makeRng(42)));
});

test('braiding keeps it open (not a fully-walled grid)', () => {
  // a solid grid of 7x7 would have far more walls than a carved+braided maze
  const m = generateMaze(makeRng(3));
  const solidUpperBound = CONFIG.maze.cols * CONFIG.maze.rows * 2;
  assert.ok(m.walls.length < solidUpperBound);
});

test('cellIndexAt finds the center cell and rejects outside points', () => {
  const m = generateMaze(makeRng(2));
  const c = cellIndexAt(m, 0, 0);
  assert.ok(c >= 0);
  assert.equal(m.cellCenters[c].x, 0);
  assert.equal(m.cellCenters[c].z, 0);
  assert.equal(cellIndexAt(m, 9999, 0), -1);
});

test('flow field routes every cell to the target through open passages', () => {
  const m = generateMaze(makeRng(9));
  const target = cellIndexAt(m, 0, 0);
  const next = flowField(m, target);
  const total = m.cols * m.rows;
  for (let c = 0; c < total; c++) {
    let cur = c, steps = 0;
    while (cur !== target && steps < total) {
      const nx = next[cur];
      assert.ok(nx >= 0, `cell ${cur} has a next step`);
      assert.ok(m.adjacency[cur].includes(nx), 'step follows an open passage');
      cur = nx;
      steps++;
    }
    assert.equal(cur, target, `cell ${c} reaches the target`);
  }
});
