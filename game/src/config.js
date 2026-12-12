// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How fast the keeper walks, in maze cells per second. */
export const WALK_SPEED = 7;

/** How fast a hedge wisp drifts, in maze cells per second. */
export const WISP_SPEED = 2.3;

/** Time penalty, in seconds, for blundering into a hedge wisp. */
export const WISP_PENALTY = 5;

/** Points per firefly, and the time bonus for finishing a level quickly. */
export const SCORE = { firefly: 10, levelTimeBonus: 300, levelTimeBonusPerSecond: 2 };

/** The three levels: maze size in cells, fireflies hidden in it, wisps haunting it. */
export const LEVELS = [
  { name: 'Dusk Hedge', cols: 13, rows: 9, seed: 120712, fireflies: 6, wisps: 1 },
  { name: 'Thorn Rows', cols: 17, rows: 11, seed: 120713, fireflies: 9, wisps: 2 },
  { name: 'The Old Maze', cols: 21, rows: 13, seed: 120714, fireflies: 12, wisps: 3 },
];

export const PALETTE = {
  page: '#0b0e1a',
  skyTop: '#1a2140',
  skyBottom: '#0b0e1a',
  hud: '#141a2e',
  hudEdge: '#2a3352',
  panel: '#151b31',
  panelEdge: '#2a3352',
  floor: '#1c2417',
  floorAlt: '#202a1a',
  hedge: '#2e5230',
  hedgeDark: '#1d3a20',
  hedgeLight: '#4a7a45',
  hedgeEdge: '#6da368',
  path: '#3a3222',
  text: '#f2ead8',
  muted: '#9aa3c0',
  gold: '#ffc94d',
  goldDeep: '#e8a020',
  lantern: '#ffb84d',
  firefly: '#d8ff7a',
  wisp: '#bfe8ff',
  gate: '#7dffb0',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total time is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-keepers-maze.best-ms';
