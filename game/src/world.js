// The game world: three seeded hedge mazes, the lantern keeper walking them cell by cell,
// fireflies to gather, hedge wisps that sting time away, and a glowing gate at the far end.
// The simulation runs in fixed STEP slices; rendering reads only this state.
import { LEVELS, SCORE, STEP, WALK_SPEED, WISP_PENALTY, WISP_SPEED } from './config.js';
import { createRandom } from './random.js';
import { findPath, generateMaze, isOpen, manhattan, openCells } from './maze.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_STING = 2;
export const EVENT_BUMP = 4;
export const EVENT_LEVEL_DONE = 8;

/** Maze region on the 1280x720 field: left of the side panel, below the HUD. */
export const MAZE_REGION = { x: 24, y: 76, width: 872, height: 636 };

export function createWorld(seed) {
  const state = {
    levelIndex: 0,
    grid: [],
    cols: 0,
    rows: 0,
    tile: 40,
    mazeX: 0,
    mazeY: 0,
    start: [1, 1],
    exit: [1, 1],
    // The keeper's cell, pixel centre, and the cell it is walking toward.
    cx: 1,
    cy: 1,
    px: 0,
    py: 0,
    tx: 1,
    ty: 1,
    moving: false,
    // Click-to-move queue: cells to walk through, in order.
    queue: [],
    fireflies: [],
    wisps: [],
    explored: new Set(),
    particles: [],
    levelTime: 0,
    totalTime: 0,
    steps: 0,
    score: 0,
    firefliesGot: 0,
    levelFirefliesGot: 0,
    combo: 0,
    invulnerable: 0,
    bumpCooldown: 0,
    penaltyFlash: 0,
    levelDone: null,
  };

  function cellCenter(x, y) {
    return [state.mazeX + (x + 0.5) * state.tile, state.mazeY + (y + 0.5) * state.tile];
  }

  function exploreAround(cx, cy) {
    const radius = 2;
    for (let y = cy - radius; y <= cy + radius; y += 1) {
      for (let x = cx - radius; x <= cx + radius; x += 1) {
        if (isOpen(state.grid, x, y)) state.explored.add(`${x},${y}`);
      }
    }
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + state.levelTime;
      const speed = 40 + (i % 3) * 26;
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.6,
        max: 0.6,
        color,
        size: 2 + (i % 3),
      });
    }
  }

  function placeLevel(index) {
    const level = LEVELS[index];
    const grid = generateMaze(level.cols, level.rows, level.seed);
    state.grid = grid;
    state.cols = level.cols;
    state.rows = level.rows;
    state.tile = Math.min(
      Math.floor(MAZE_REGION.width / level.cols),
      Math.floor(MAZE_REGION.height / level.rows),
    );
    state.mazeX = MAZE_REGION.x + Math.floor((MAZE_REGION.width - state.tile * level.cols) / 2);
    state.mazeY = MAZE_REGION.y + Math.floor((MAZE_REGION.height - state.tile * level.rows) / 2);
    state.start = [1, 1];
    state.exit = [level.cols - 2, level.rows - 2];
    state.cx = 1;
    state.cy = 1;
    [state.px, state.py] = cellCenter(1, 1);
    state.tx = 1;
    state.ty = 1;
    state.moving = false;
    state.queue = [];
    state.explored = new Set();
    state.particles = [];
    state.levelTime = 0;
    state.levelFirefliesGot = 0;
    state.combo = 0;
    state.invulnerable = 0;
    state.bumpCooldown = 0;
    state.penaltyFlash = 0;
    state.levelDone = null;

    const random = createRandom(level.seed + 977);
    const cells = openCells(grid).filter(([x, y]) => manhattan(x, y, 1, 1) >= 5 && !(x === state.exit[0] && y === state.exit[1]));
    // Fireflies: spread through the maze, never on the start or the gate.
    state.fireflies = [];
    const pool = [...cells];
    for (let i = 0; i < level.fireflies && pool.length > 0; i += 1) {
      const at = Math.floor(random() * pool.length);
      const [x, y] = pool.splice(at, 1)[0];
      state.fireflies.push({ x, y, taken: false, phase: random() * Math.PI * 2 });
    }
    // Wisps: start far from the keeper and patrol a straight corridor.
    state.wisps = [];
    const far = cells.filter(([x, y]) => manhattan(x, y, 1, 1) >= 8);
    const wispPool = far.length > 0 ? [...far] : [...cells];
    for (let i = 0; i < level.wisps && wispPool.length > 0; i += 1) {
      const at = Math.floor(random() * wispPool.length);
      const [x, y] = wispPool.splice(at, 1)[0];
      const horizontal = isOpen(grid, x + 1, y) && isOpen(grid, x - 1, y);
      const vertical = isOpen(grid, x, y + 1) && isOpen(grid, x, y - 1);
      const axis = horizontal && !vertical ? 'h' : vertical && !horizontal ? 'v' : random() < 0.5 ? 'h' : 'v';
      state.wisps.push({
        x: x + 0.5,
        y: y + 0.5,
        dx: axis === 'h' ? (random() < 0.5 ? 1 : -1) : 0,
        dy: axis === 'v' ? (random() < 0.5 ? 1 : -1) : 0,
        phase: random() * Math.PI * 2,
      });
    }
    exploreAround(1, 1);
  }

  function reset() {
    state.levelIndex = 0;
    state.totalTime = 0;
    state.steps = 0;
    state.score = 0;
    state.firefliesGot = 0;
    placeLevel(0);
  }

  function nextLevel() {
    state.levelIndex += 1;
    placeLevel(state.levelIndex);
  }

  /** Queue a click-to-move path; a keyboard direction cancels it. */
  function setPath(path) {
    if (!path || path.length < 2) return false;
    state.queue = path.slice(1).map(([x, y]) => ({ x, y }));
    return true;
  }

  function tryStepToward(dx, dy) {
    const nx = state.cx + dx;
    const ny = state.cy + dy;
    if (!isOpen(state.grid, nx, ny)) return false;
    state.tx = nx;
    state.ty = ny;
    state.moving = true;
    return true;
  }

  function arrive() {
    state.cx = state.tx;
    state.cy = state.ty;
    state.steps += 1;
    exploreAround(state.cx, state.cy);
    const fly = state.fireflies.find((f) => !f.taken && f.x === state.cx && f.y === state.cy);
    let events = EVENT_NONE;
    if (fly) {
      fly.taken = true;
      state.firefliesGot += 1;
      state.levelFirefliesGot += 1;
      state.combo += 1;
      state.score += SCORE.firefly;
      const [fx, fy] = cellCenter(fly.x, fly.y);
      burst(fx, fy, '#d8ff7a', 10);
      events |= EVENT_PICKUP;
    }
    if (state.cx === state.exit[0] && state.cy === state.exit[1]) {
      const bonus = Math.max(0, SCORE.levelTimeBonus - Math.floor(state.levelTime) * SCORE.levelTimeBonusPerSecond);
      state.score += bonus;
      state.totalTime += state.levelTime;
      state.levelDone = {
        level: state.levelIndex + 1,
        time: state.levelTime,
        steps: state.steps,
        fireflies: state.levelFirefliesGot,
        bonus,
      };
      events |= EVENT_LEVEL_DONE;
    }
    return events;
  }

  function stepWisps(dt) {
    let sting = false;
    for (const wisp of state.wisps) {
      wisp.phase += dt * 3;
      const speed = WISP_SPEED * dt;
      let nx = wisp.x + wisp.dx * speed;
      let ny = wisp.y + wisp.dy * speed;
      // Turn around at a wall or a dead end: check the cell ahead of the wisp's centre.
      const aheadX = Math.floor(nx + wisp.dx * 0.4);
      const aheadY = Math.floor(ny + wisp.dy * 0.4);
      if (!isOpen(state.grid, aheadX, aheadY)) {
        wisp.dx = -wisp.dx;
        wisp.dy = -wisp.dy;
        nx = wisp.x + wisp.dx * speed;
        ny = wisp.y + wisp.dy * speed;
      }
      wisp.x = nx;
      wisp.y = ny;
      if (state.invulnerable <= 0) {
        const [wx, wy] = [state.mazeX + wisp.x * state.tile, state.mazeY + wisp.y * state.tile];
        const dist = Math.hypot(wx - state.px, wy - state.py);
        if (dist < state.tile * 0.55) sting = true;
      }
    }
    return sting;
  }

  /**
   * Advance the world one fixed step. `held` is the held keyboard direction [dx, dy] or null;
   * `playing` is false on the title screen, where the keeper idles and wisps still drift.
   */
  function step(dt, held, playing) {
    let events = EVENT_NONE;
    state.levelTime += playing ? dt : 0;
    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.bumpCooldown > 0) state.bumpCooldown -= dt;
    if (state.penaltyFlash > 0) state.penaltyFlash -= dt;
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    if (playing && stepWisps(dt)) {
      state.levelTime += WISP_PENALTY;
      state.invulnerable = 1.5;
      state.penaltyFlash = 0.5;
      state.combo = 0;
      state.moving = false;
      state.queue = [];
      [state.px, state.py] = cellCenter(state.cx, state.cy);
      state.tx = state.cx;
      state.ty = state.cy;
      burst(state.px, state.py, '#bfe8ff', 14);
      events |= EVENT_STING;
      return events;
    }
    if (!playing) {
      for (const wisp of state.wisps) {
        wisp.phase += dt * 3;
        wisp.x += wisp.dx * WISP_SPEED * dt * 0.5;
        wisp.y += wisp.dy * WISP_SPEED * dt * 0.5;
        const aheadX = Math.floor(wisp.x + wisp.dx * 0.4);
        const aheadY = Math.floor(wisp.y + wisp.dy * 0.4);
        if (!isOpen(state.grid, aheadX, aheadY)) {
          wisp.dx = -wisp.dx;
          wisp.dy = -wisp.dy;
        }
      }
    }

    if (!playing) return events;

    if (state.moving) {
      const [tx, ty] = cellCenter(state.tx, state.ty);
      const speed = WALK_SPEED * state.tile * dt;
      const dx = tx - state.px;
      const dy = ty - state.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) {
        state.px = tx;
        state.py = ty;
        state.moving = false;
        events |= arrive();
        if (events & EVENT_LEVEL_DONE) return events;
      } else {
        state.px += (dx / dist) * speed;
        state.py += (dy / dist) * speed;
      }
      return events;
    }

    // Idle: follow the click-to-move queue first, then the held keys.
    if (state.queue.length > 0) {
      const next = state.queue[0];
      const dx = next.x - state.cx;
      const dy = next.y - state.cy;
      state.queue.shift();
      if (Math.abs(dx) + Math.abs(dy) === 1 && isOpen(state.grid, next.x, next.y)) {
        state.tx = next.x;
        state.ty = next.y;
        state.moving = true;
      }
      return events;
    }
    if (held !== null) {
      const [hx, hy] = held;
      // Prefer the held axis with the larger component; on a diagonal, try x then y.
      const tries = hx !== 0 && hy !== 0 ? [[hx, 0], [0, hy]] : [[hx, hy]];
      let moved = false;
      for (const [dx, dy] of tries) {
        if (dx === 0 && dy === 0) continue;
        if (tryStepToward(dx, dy)) {
          moved = true;
          break;
        }
      }
      if (!moved && state.bumpCooldown <= 0) {
        state.bumpCooldown = 0.25;
        events |= EVENT_BUMP;
      }
    }
    return events;
  }

  reset();

  return {
    state,
    reset,
    nextLevel,
    setPath,
    step,
    cellCenter,
    findPathFromPlayer(tx, ty) {
      return findPath(state.grid, state.cx, state.cy, tx, ty);
    },
  };
}
