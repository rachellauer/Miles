// Randomized-DFS maze for the wave arena, lightly "braided" (some extra walls
// removed) so it stays open enough for combat. Pure/deterministic given an rng.
// Returns axis-aligned wall segments in world coords centered on the origin,
// plus the open cell centers (for placing chests) and the center (player spawn).
import { CONFIG } from './config.js';

export function generateMaze(rng) {
  const { cols, rows, cellSize: cell, wallThickness: thick, braid } = CONFIG.maze;
  const idx = (i, j) => j * cols + i;
  const cells = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      cells.push({ i, j, N: true, E: true, S: true, W: true, visited: false });
    }
  }

  // carve a perfect maze with an iterative randomized DFS from the center
  const dirs = [[0, -1, 'N', 'S'], [1, 0, 'E', 'W'], [0, 1, 'S', 'N'], [-1, 0, 'W', 'E']];
  const startI = Math.floor(cols / 2);
  const startJ = Math.floor(rows / 2);
  const start = cells[idx(startI, startJ)];
  start.visited = true;
  const stack = [start];
  while (stack.length) {
    const c = stack[stack.length - 1];
    const options = [];
    for (const [di, dj, wall, opp] of dirs) {
      const ni = c.i + di, nj = c.j + dj;
      if (ni >= 0 && ni < cols && nj >= 0 && nj < rows && !cells[idx(ni, nj)].visited) {
        options.push([cells[idx(ni, nj)], wall, opp]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [n, wall, opp] = options[Math.floor(rng() * options.length)];
    c[wall] = false;
    n[opp] = false;
    n.visited = true;
    stack.push(n);
  }

  // braid: knock down some remaining INTERIOR walls for openness (boundary kept)
  for (const c of cells) {
    for (const [di, dj, wall, opp] of dirs) {
      if (!c[wall]) continue;
      const ni = c.i + di, nj = c.j + dj;
      if (ni < 0 || ni >= cols || nj < 0 || nj >= rows) continue; // keep the outer wall
      if (rng() < braid) { c[wall] = false; cells[idx(ni, nj)][opp] = false; }
    }
  }

  // world-space conversion (grid centered on the origin)
  const originX = -(cols * cell) / 2;
  const originZ = -(rows * cell) / 2;
  const cx = (i) => originX + i * cell + cell / 2;
  const cz = (j) => originZ + j * cell + cell / 2;

  const walls = [];
  for (const c of cells) {
    const x = cx(c.i), z = cz(c.j);
    if (c.E) walls.push({ x: x + cell / 2, z, w: thick, d: cell + thick });
    if (c.S) walls.push({ x, z: z + cell / 2, w: cell + thick, d: thick });
    if (c.i === 0 && c.W) walls.push({ x: x - cell / 2, z, w: thick, d: cell + thick });
    if (c.j === 0 && c.N) walls.push({ x, z: z - cell / 2, w: cell + thick, d: thick });
  }

  const cellCenters = cells.map((c) => ({ i: c.i, j: c.j, x: cx(c.i), z: cz(c.j) }));

  // adjacency: for each cell, the neighbor cell indices reachable (no wall between)
  const adjacency = cells.map(() => []);
  for (const c of cells) {
    const ci = idx(c.i, c.j);
    for (const [di, dj, wall] of dirs) {
      if (c[wall]) continue; // wall present -> no passage
      const ni = c.i + di, nj = c.j + dj;
      if (ni < 0 || ni >= cols || nj < 0 || nj >= rows) continue;
      adjacency[ci].push(idx(ni, nj));
    }
  }

  return {
    walls,
    cols,
    rows,
    cellSize: cell,
    cellCenters,
    adjacency,
    center: { x: cx(startI), z: cz(startJ) },
  };
}

// World position -> cell index (or -1 if outside the grid).
export function cellIndexAt(maze, x, z) {
  const originX = -(maze.cols * maze.cellSize) / 2;
  const originZ = -(maze.rows * maze.cellSize) / 2;
  const i = Math.floor((x - originX) / maze.cellSize);
  const j = Math.floor((z - originZ) / maze.cellSize);
  if (i < 0 || i >= maze.cols || j < 0 || j >= maze.rows) return -1;
  return j * maze.cols + i;
}

// BFS flow field from a target cell. Returns next[cell] = the neighbor cell to
// step to on the way toward the target (next[target] === target).
export function flowField(maze, targetCell) {
  const n = maze.cols * maze.rows;
  const next = new Array(n).fill(-1);
  const seen = new Array(n).fill(false);
  const queue = [targetCell];
  seen[targetCell] = true;
  next[targetCell] = targetCell;
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    for (const nb of maze.adjacency[c]) {
      if (!seen[nb]) { seen[nb] = true; next[nb] = c; queue.push(nb); }
    }
  }
  return next;
}
