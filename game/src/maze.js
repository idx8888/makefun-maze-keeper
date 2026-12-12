// Maze generation and pathfinding. A maze is a grid of cells: 1 is a hedge wall, 0 is open
// path. Recursive backtracker carves passages on odd coordinates, so every floor cell is
// reachable from every other; the same seed always carves the same maze.
import { createRandom } from './random.js';

export const WALL = 1;
export const OPEN = 0;

/** Carve a maze of `cols` x `rows` cells (both odd) from `seed`. */
export function generateMaze(cols, rows, seed) {
  const random = createRandom(seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [[1, 1]];
  grid[1][1] = OPEN;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === WALL) {
        options.push([nx, ny, cx + dx / 2, cy + dy / 2]);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny, wx, wy] = options[Math.floor(random() * options.length)];
    grid[wy][wx] = OPEN;
    grid[ny][nx] = OPEN;
    stack.push([nx, ny]);
  }
  return grid;
}

/** True when the cell is inside the grid and open. */
export function isOpen(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === OPEN;
}

/** Breadth-first shortest path from (sx, sy) to (tx, ty) as a list of [x, y] cells, or null. */
export function findPath(grid, sx, sy, tx, ty) {
  if (!isOpen(grid, tx, ty)) return null;
  const rows = grid.length;
  const cols = grid[0].length;
  const prev = Array.from({ length: rows }, () => new Array(cols).fill(null));
  const queue = [[sx, sy]];
  prev[sy][sx] = [-1, -1];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    if (cx === tx && cy === ty) break;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isOpen(grid, nx, ny) && prev[ny][nx] === null) {
        prev[ny][nx] = [cx, cy];
        queue.push([nx, ny]);
      }
    }
  }
  if (prev[ty][tx] === null) return null;
  const path = [];
  let at = [tx, ty];
  while (at[0] !== -1) {
    path.push(at);
    at = prev[at[1]][at[0]];
  }
  path.reverse();
  return path;
}

/** All open cells, in reading order. */
export function openCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[0].length; x += 1) {
      if (grid[y][x] === OPEN) cells.push([x, y]);
    }
  }
  return cells;
}

/** Manhattan distance between two cells. */
export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}
