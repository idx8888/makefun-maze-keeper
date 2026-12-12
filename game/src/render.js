// Canvas painting: a dusk hedge maze lit by one lantern, a glowing gate, fireflies, wisps,
// the HUD, the fog-of-war minimap, and the title / pause / level-done / win screens. The
// playfield is a fixed 1280x720 logical area; the canvas backing store is the same size.
import { FIELD, LEVELS, PALETTE } from './config.js';
import { isOpen } from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEVEL_DONE = 'leveldone';
export const SCREEN_WON = 'won';

/** Panel on the right of the maze: minimap on top, objective and controls below. */
const PANEL = { x: 920, y: 76, width: 336, height: 636 };
const HUD = { x: 0, y: 0, width: 1280, height: 60 };

/** Deterministic speckle for a cell, so the floor and hedges never shimmer between frames. */
function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function formatTime(seconds) {
  const total = Math.max(0, seconds);
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const d = Math.floor((total % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  mask.width = FIELD.width;
  mask.height = FIELD.height;
  const mctx = mask.getContext('2d');

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawBackground(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, '#12172c');
    sky.addColorStop(1, PALETTE.page);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawMaze(state, t) {
    const { grid, cols, rows, tile, mazeX, mazeY } = state;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const px = mazeX + x * tile;
        const py = mazeY + y * tile;
        if (grid[y][x] === 1) {
          ctx.fillStyle = PALETTE.hedgeDark;
          ctx.fillRect(px, py, tile, tile);
          ctx.fillStyle = PALETTE.hedge;
          ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
          ctx.fillStyle = PALETTE.hedgeLight;
          ctx.fillRect(px + 2, py + 2, tile - 4, 4);
          // Leaf speckles, fixed per cell.
          ctx.fillStyle = 'rgba(109,163,104,0.5)';
          for (let i = 0; i < 3; i += 1) {
            const lx = px + 5 + hash(x, y, i * 3 + 1) * (tile - 10);
            const ly = py + 8 + hash(x, y, i * 3 + 2) * (tile - 14);
            ctx.beginPath();
            ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(px + 2, py + tile - 5, tile - 4, 3);
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
          ctx.fillRect(px, py, tile, tile);
          ctx.fillStyle = 'rgba(255,220,150,0.05)';
          for (let i = 0; i < 2; i += 1) {
            const lx = px + 4 + hash(x, y, i * 7 + 5) * (tile - 8);
            const ly = py + 4 + hash(x, y, i * 7 + 6) * (tile - 8);
            ctx.fillRect(lx, ly, 2, 2);
          }
        }
      }
    }
    // A soft edge around the whole maze.
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(mazeX - 1, mazeY - 1, cols * tile + 2, rows * tile + 2);
  }

  function drawGate(state, t) {
    const [gx, gy] = [state.exit[0], state.exit[1]];
    const cx = state.mazeX + (gx + 0.5) * state.tile;
    const cy = state.mazeY + (gy + 0.5) * state.tile;
    const r = state.tile * 0.42;
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.4);
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.4);
    glow.addColorStop(0, `rgba(125,255,176,${0.5 * pulse})`);
    glow.addColorStop(1, 'rgba(125,255,176,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Golden arch.
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.25, r * 0.8, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.8, cy + r * 0.25);
    ctx.lineTo(cx - r * 0.8, cy + r * 0.7);
    ctx.moveTo(cx + r * 0.8, cy + r * 0.25);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.7);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gate;
    ctx.font = `bold ${Math.max(11, Math.floor(state.tile * 0.26))}px ${'system-ui, sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GATE', cx, cy - r * 0.55);
  }

  function drawFireflies(state, t) {
    for (const fly of state.fireflies) {
      if (fly.taken) continue;
      const cx = state.mazeX + (fly.x + 0.5) * state.tile;
      const cy = state.mazeY + (fly.y + 0.5) * state.tile;
      const bob = Math.sin(t * 2 + fly.phase) * 3;
      const pulse = 0.6 + 0.4 * Math.sin(t * 3.2 + fly.phase);
      const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, 16);
      glow.addColorStop(0, `rgba(216,255,122,${0.55 * pulse})`);
      glow.addColorStop(1, 'rgba(216,255,122,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.firefly;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWisps(state, t) {
    for (const wisp of state.wisps) {
      const cx = state.mazeX + wisp.x * state.tile;
      const cy = state.mazeY + wisp.y * state.tile + Math.sin(wisp.phase) * 3;
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
      glow.addColorStop(0, 'rgba(191,232,255,0.5)');
      glow.addColorStop(1, 'rgba(191,232,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      // Ghostly body with a wavy tail.
      ctx.fillStyle = 'rgba(220,242,255,0.9)';
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.quadraticCurveTo(cx - 4, cy + 12 + Math.sin(wisp.phase * 1.7) * 3, cx, cy + 9);
      ctx.quadraticCurveTo(cx + 4, cy + 12 - Math.sin(wisp.phase * 1.7) * 3, cx + 8, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#16233a';
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 4, 1.8, 0, Math.PI * 2);
      ctx.arc(cx + 3, cy - 4, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawKeeper(state, t) {
    const px = state.px;
    const py = state.py;
    const blink = state.invulnerable > 0 && Math.floor(t * 12) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    // Warm halo around the lantern.
    const halo = ctx.createRadialGradient(px + 14, py + 6, 2, px + 14, py + 6, 46);
    halo.addColorStop(0, 'rgba(255,184,77,0.55)');
    halo.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px + 14, py + 6, 46, 0, Math.PI * 2);
    ctx.fill();
    // Hooded cloak.
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.moveTo(px, py - 13);
    ctx.quadraticCurveTo(px + 11, py - 12, px + 10, py + 2);
    ctx.lineTo(px + 13, py + 12);
    ctx.lineTo(px - 13, py + 12);
    ctx.lineTo(px - 10, py + 2);
    ctx.quadraticCurveTo(px - 11, py - 12, px, py - 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2d8a8';
    ctx.beginPath();
    ctx.arc(px, py - 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.arc(px, py - 9.5, 6.5, Math.PI, 0);
    ctx.fill();
    // The lantern, held out to the side.
    ctx.strokeStyle = '#3a2c1c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 8, py - 2);
    ctx.lineTo(px + 15, py + 2);
    ctx.stroke();
    ctx.fillStyle = '#2c2113';
    roundRect(ctx, px + 11, py + 1, 9, 12, 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(px + 15.5, py + 7, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** The lantern light: punch holes in a darkness sheet over the maze. */
  function drawDarkness(state) {
    mctx.clearRect(0, 0, FIELD.width, FIELD.height);
    mctx.fillStyle = 'rgba(4,7,18,0.94)';
    mctx.fillRect(0, 0, FIELD.width, FIELD.height);
    mctx.globalCompositeOperation = 'destination-out';
    function hole(x, y, r, strength) {
      const g = mctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.75})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.fillStyle = g;
      mctx.beginPath();
      mctx.arc(x, y, r, 0, Math.PI * 2);
      mctx.fill();
    }
    hole(state.px, state.py, state.tile * 3.4, 0.96);
    const [gx, gy] = [state.exit[0], state.exit[1]];
    hole(state.mazeX + (gx + 0.5) * state.tile, state.mazeY + (gy + 0.5) * state.tile, state.tile * 2.2, 0.9);
    for (const fly of state.fireflies) {
      if (fly.taken) continue;
      hole(state.mazeX + (fly.x + 0.5) * state.tile, state.mazeY + (fly.y + 0.5) * state.tile, state.tile * 1.1, 0.55);
    }
    for (const wisp of state.wisps) {
      hole(state.mazeX + wisp.x * state.tile, state.mazeY + wisp.y * state.tile, state.tile * 1.4, 0.6);
    }
    mctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(mask, 0, 0);
  }

  function drawHud(state, screen, bestMs) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(HUD.x, HUD.y, HUD.width, HUD.height);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, HUD.height - 2, HUD.width, 2);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('🏮 Lantern Keeper\'s Maze', 24, 30);
    const level = LEVELS[state.levelIndex];
    const items = [
      ['LEVEL', `${state.levelIndex + 1}/3 · ${level.name}`],
      ['TIME', formatTime(state.levelTime)],
      ['STEPS', String(state.steps)],
      ['FIREFLIES', `${state.levelFirefliesGot}/${state.fireflies.length}`],
      ['SCORE', String(state.score)],
    ];
    let x = 380;
    for (const [label, value] of items) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(label, x, 18);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(value, x, 42);
      x += label === 'LEVEL' ? 210 : 130;
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('BEST TOTAL', 1256, 18);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(bestMs > 0 ? formatTime(bestMs / 1000) : '—', 1256, 42);
    ctx.textAlign = 'left';
    if (state.penaltyFlash > 0) {
      ctx.fillStyle = `rgba(255,107,94,${Math.min(0.25, state.penaltyFlash * 0.4)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawPanel(state, screen) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 10);
    ctx.stroke();
    // Minimap: fog of war — explored cells glow, the rest stays dark.
    const mapPad = 16;
    const mapW = PANEL.width - mapPad * 2;
    const cell = Math.min(mapW / state.cols, 190 / state.rows);
    const mapH = cell * state.rows;
    const mapX = PANEL.x + (PANEL.width - cell * state.cols) / 2;
    const mapY = PANEL.y + 44;
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('MAP — fills in as you explore', PANEL.x + mapPad, PANEL.y + 26);
    ctx.fillStyle = '#05070f';
    ctx.fillRect(mapX - 4, mapY - 4, cell * state.cols + 8, mapH + 8);
    for (let y = 0; y < state.rows; y += 1) {
      for (let x = 0; x < state.cols; x += 1) {
        const key = `${x},${y}`;
        if (!state.explored.has(key)) continue;
        ctx.fillStyle = state.grid[y][x] === 1 ? '#233026' : '#8a6f3f';
        ctx.fillRect(mapX + x * cell, mapY + y * cell, Math.max(1, cell - 0.6), Math.max(1, cell - 0.6));
      }
    }
    for (const fly of state.fireflies) {
      if (fly.taken || !state.explored.has(`${fly.x},${fly.y}`)) continue;
      ctx.fillStyle = PALETTE.firefly;
      ctx.fillRect(mapX + fly.x * cell + cell * 0.25, mapY + fly.y * cell + cell * 0.25, Math.max(2, cell * 0.5), Math.max(2, cell * 0.5));
    }
    ctx.fillStyle = PALETTE.gate;
    ctx.beginPath();
    ctx.arc(mapX + (state.exit[0] + 0.5) * cell, mapY + (state.exit[1] + 0.5) * cell, Math.max(3, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(mapX + (state.cx + 0.5) * cell, mapY + (state.cy + 0.5) * cell, Math.max(3.5, cell * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b0e1a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mapX + (state.cx + 0.5) * cell, mapY + (state.cy + 0.5) * cell, Math.max(3.5, cell * 0.5), 0, Math.PI * 2);
    ctx.stroke();

    let y = mapY + mapH + 30;
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('Tonight\'s task', PANEL.x + mapPad, y);
    y += 24;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '14px system-ui, sans-serif';
    const lines = [
      'Guide the keeper through the hedge,',
      'gather fireflies, dodge the wisps,',
      'and reach the glowing gate.',
      '',
      'WASD / arrows — walk',
      'Click a tile — walk there',
      'P — pause · R — restart · M — mute',
    ];
    for (const line of lines) {
      ctx.fillText(line, PANEL.x + mapPad, y);
      y += 20;
    }
    y += 8;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('A wisp sting costs +5 seconds.', PANEL.x + mapPad, y);
  }

  function dim() {
    ctx.fillStyle = 'rgba(4,7,18,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function panelBox(w, h) {
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = 'rgba(16,20,38,0.97)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 14);
    ctx.stroke();
    return { x, y, w, h };
  }

  function centerText(text, y, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, FIELD.width / 2, y);
    ctx.textAlign = 'left';
  }

  function drawTitle(state, bestMs) {
    dim();
    const box = panelBox(640, 470);
    const cx = box.x + box.w / 2;
    centerText('🏮', box.y + 56, '44px system-ui, sans-serif', PALETTE.text);
    centerText("Lantern Keeper's Maze", box.y + 112, 'bold 38px system-ui, sans-serif', PALETTE.gold);
    centerText('A lantern keeper crosses a dark hedge maze at dusk.', box.y + 152, '16px system-ui, sans-serif', PALETTE.text);
    centerText('Gather fireflies · dodge the hedge wisps · find the glowing gate', box.y + 180, '15px system-ui, sans-serif', PALETTE.muted);
    centerText('Three mazes, each bigger than the last. Your lantern is your only light.', box.y + 206, '15px system-ui, sans-serif', PALETTE.muted);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(cx - 220, box.y + 232, 440, 1);
    centerText('WASD / arrow keys — walk        Click a tile — walk there', box.y + 262, '15px system-ui, sans-serif', PALETTE.text);
    centerText('P — pause · R — restart · M — mute', box.y + 290, '15px system-ui, sans-serif', PALETTE.text);
    centerText('A wisp sting costs +5 seconds. Fireflies are worth 10 points each.', box.y + 318, '14px system-ui, sans-serif', PALETTE.muted);
    if (bestMs > 0) {
      centerText(`Best total time: ${formatTime(bestMs / 1000)}`, box.y + 352, 'bold 15px system-ui, sans-serif', PALETTE.gate);
    }
    centerText('▶  Press Enter or click to begin', box.y + 412, 'bold 20px system-ui, sans-serif', PALETTE.lantern);
  }

  function drawPaused() {
    dim();
    const box = panelBox(460, 220);
    centerText('Paused', box.y + 62, 'bold 32px system-ui, sans-serif', PALETTE.text);
    centerText('The lantern waits. The wisps do not.', box.y + 108, '15px system-ui, sans-serif', PALETTE.muted);
    centerText('P — resume · R — restart', box.y + 158, '15px system-ui, sans-serif', PALETTE.text);
  }

  function drawLevelDone(state) {
    dim();
    const d = state.levelDone;
    const box = panelBox(560, 340);
    centerText(`Level ${d.level} cleared!`, box.y + 62, 'bold 32px system-ui, sans-serif', PALETTE.gate);
    centerText(`The gate swings open. The next hedge is darker.`, box.y + 104, '15px system-ui, sans-serif', PALETTE.muted);
    const rows = [
      ['Time', formatTime(d.time)],
      ['Steps', String(d.steps)],
      ['Fireflies', String(d.fireflies)],
      ['Time bonus', `+${d.bonus}`],
      ['Score', String(state.score)],
    ];
    let y = box.y + 148;
    for (const [label, value] of rows) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'right';
      ctx.fillText(label, FIELD.width / 2 - 20, y);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'left';
      ctx.fillText(value, FIELD.width / 2 + 20, y);
      y += 28;
    }
    ctx.textAlign = 'left';
    const next = d.level < 3 ? `Press Enter for Level ${d.level + 1}` : 'Press Enter for the final tally';
    centerText(`▶  ${next}`, box.y + 300, 'bold 19px system-ui, sans-serif', PALETTE.lantern);
  }

  function drawWon(state, bestMs, isNewBest) {
    dim();
    const box = panelBox(620, 400);
    centerText('🏮  The maze is crossed!  🏮', box.y + 58, 'bold 32px system-ui, sans-serif', PALETTE.gold);
    centerText('Every gate found, every lantern lit. Dawn breaks over the hedge.', box.y + 100, '15px system-ui, sans-serif', PALETTE.muted);
    const totalFireflies = LEVELS.reduce((sum, level) => sum + level.fireflies, 0);
    const rows = [
      ['Total time', formatTime(state.totalTime)],
      ['Total steps', String(state.steps)],
      ['Fireflies', `${state.firefliesGot} / ${totalFireflies}`],
      ['Score', String(state.score)],
    ];
    let y = box.y + 150;
    for (const [label, value] of rows) {
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'right';
      ctx.fillText(label, FIELD.width / 2 - 20, y);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'left';
      ctx.fillText(value, FIELD.width / 2 + 20, y);
      y += 30;
    }
    ctx.textAlign = 'left';
    if (isNewBest) {
      centerText('★ New best total time! ★', box.y + 296, 'bold 17px system-ui, sans-serif', PALETTE.gate);
    } else if (bestMs > 0) {
      centerText(`Best total time: ${formatTime(bestMs / 1000)}`, box.y + 296, '15px system-ui, sans-serif', PALETTE.muted);
    }
    centerText('▶  Press Enter to play again', box.y + 346, 'bold 19px system-ui, sans-serif', PALETTE.lantern);
  }

  function draw(state, screen, bestMs, isNewBest, t) {
    drawBackground(t);
    drawMaze(state, t);
    drawGate(state, t);
    drawFireflies(state, t);
    drawWisps(state, t);
    drawKeeper(state, t);
    drawParticles(state);
    if (screen !== SCREEN_TITLE) drawDarkness(state);
    drawHud(state, screen, bestMs);
    drawPanel(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, bestMs);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_LEVEL_DONE) drawLevelDone(state);
    else if (screen === SCREEN_WON) drawWon(state, bestMs, isNewBest);
  }

  return { draw };
}
