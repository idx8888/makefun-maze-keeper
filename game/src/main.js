// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between five screens: title, play, paused, level done and won.
//
// ?seed=N fixes the maze layout. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUMP, EVENT_LEVEL_DONE, EVENT_PICKUP, EVENT_STING } from './world.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_LEVEL_DONE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest(), scene.isNewBest, world.state.levelTime);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => {
    // A click on a menu screen is a confirm; on the maze it is click-to-move.
    if (screen === SCREEN_TITLE || screen === SCREEN_WON) {
      startGame();
      return;
    }
    if (screen === SCREEN_LEVEL_DONE) {
      world.nextLevel();
      screen = SCREEN_PLAY;
      announce(`Level ${world.state.levelIndex + 1}. Find the glowing gate.`);
      return;
    }
    // Click-to-move: translate the click into a maze cell and pathfind there.
    const s = world.state;
    const cx = Math.floor((x - s.mazeX) / s.tile);
    const cy = Math.floor((y - s.mazeY) / s.tile);
    if (screen !== SCREEN_PLAY) return;
    if (cx < 0 || cy < 0 || cx >= s.cols || cy >= s.rows) return;
    const path = world.findPathFromPlayer(cx, cy);
    if (path !== null) {
      world.setPath(path);
      audio.unlock();
    }
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let isNewBest = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    isNewBest = false;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Find the glowing gate.');
  }

  function finishLevel() {
    if (world.state.levelIndex >= 2) {
      screen = SCREEN_WON;
      const totalMs = Math.round(world.state.totalTime * 1000);
      if (best === 0 || totalMs < best) {
        best = totalMs;
        isNewBest = true;
        saveBest(best);
      }
      audio.gameWin();
      announce(`Maze crossed! Total time ${world.state.totalTime.toFixed(1)} seconds. Score ${world.state.score}.`);
    } else {
      screen = SCREEN_LEVEL_DONE;
      audio.levelWin();
      announce(`Level ${world.state.levelIndex + 1} cleared.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WON)) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_LEVEL_DONE) {
      world.nextLevel();
      screen = SCREEN_PLAY;
      announce(`Level ${world.state.levelIndex + 1}. Find the glowing gate.`);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function handleEvents(events) {
    if (events & EVENT_PICKUP) audio.pickup(world.state.combo);
    if (events & EVENT_BUMP) audio.bump();
    if (events & EVENT_STING) {
      audio.sting();
      announce('A hedge wisp stung you: plus 5 seconds.');
    }
    if (events & EVENT_LEVEL_DONE) finishLevel();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, false);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input.direction(), true);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, isNewBest, now / 1000);
  }

  announce('Lantern Keeper\'s Maze. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
