// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world, steered by an autopilot that pathfinds to the nearest firefly and then
// to the gate, so the frame is what a real game looks like and the same seed always gives
// the same frame.
import { STEP } from './config.js';
import { EVENT_LEVEL_DONE } from './world.js';
import { SCREEN_LEVEL_DONE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

/** Seconds of ambient drift on the title screen before the capture. */
const START_SECONDS = 4;
/** How far along the first level's route the play scene walks (0 to 1). */
const PLAY_FRACTION = 0.45;

/** Next cell toward the nearest uncollected firefly, else toward the gate. */
function autopilotTarget(world) {
  const s = world.state;
  let target = null;
  let bestDist = Infinity;
  for (const fly of s.fireflies) {
    if (fly.taken) continue;
    const path = world.findPathFromPlayer(fly.x, fly.y);
    if (path !== null && path.length < bestDist) {
      bestDist = path.length;
      target = path;
    }
  }
  if (target !== null) return target;
  return world.findPathFromPlayer(s.exit[0], s.exit[1]);
}

/** Walk the world forward until `stop` says to, feeding the autopilot's path each step. */
function walk(world, stop) {
  let steps = 0;
  while (!stop(steps)) {
    const s = world.state;
    if (!s.moving && s.queue.length === 0) {
      const path = autopilotTarget(world);
      if (path === null) break;
      world.setPath(path);
    }
    const events = world.step(STEP, null, true);
    steps += 1;
    if (events & EVENT_LEVEL_DONE) return { done: true, steps };
    if (steps > 60 * 600) break; // never spin forever
  }
  return { done: false, steps };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it, whether it is a new best, and the level-done record to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null, false);
    return { screen: SCREEN_TITLE, isNewBest: false };
  }
  if (name === 'play') {
    // Walk partway to the gate so the minimap is half filled in and fireflies are mid-collect.
    const s = world.state;
    const full = world.findPathFromPlayer(s.exit[0], s.exit[1]);
    const targetSteps = Math.floor(((full ? full.length : 0) * PLAY_FRACTION));
    walk(world, (steps) => world.state.steps >= targetSteps);
    return { screen: SCREEN_PLAY, isNewBest: false };
  }
  // end: play all three levels to the finish, collecting fireflies on the way.
  for (let level = 0; level < 3; level += 1) {
    const result = walk(world, () => false);
    if (!result.done) break;
    if (level < 2) world.nextLevel();
  }
  const won = world.state.levelIndex === 2 && world.state.levelDone !== null;
  return { screen: won ? SCREEN_WON : SCREEN_LEVEL_DONE, isNewBest: true };
}
