// Turkey Run — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// fit the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** How far the fence (freedom) is, in metres. */
export const GOAL_METRES = 600;
/** Metres per scrolled pixel: ties the distance to the on-screen speed. */
export const METRES_PER_PIXEL = 1 / 42;

export const TURKEY = {
  width: 66,
  height: 54,
  speed: 430,
  dashSpeed: 880,
  dashTime: 0.32,
  dashCooldown: 1.25,
  invulnerable: 1.6,
  minX: 90,
  maxX: 1060,
  minY: 110,
  maxY: 620,
};

export const FARMER = {
  width: 76,
  height: 98,
  /** Starting gap (px) between the farmer and the turkey. */
  startGap: 250,
  maxGap: 340,
  /** Gap regained per second while simply running. */
  regain: 15,
  /** Extra gap per second while moving right, lost while moving left. */
  rightBonus: 20,
  leftPenalty: 22,
  /** Gap lost when the turkey stumbles on hay or a fence. */
  stumbleLoss: 70,
  /** Gap lost when a knife or the oven hits. */
  hitLoss: 45,
  /** Gap lost while stuck in mud. */
  mudLoss: 25,
  /** Below this gap the warning banner shows and the farmer lunges. */
  warnGap: 95,
};

export const LIVES = 3;

export const SCROLL = { base: 240, perLevel: 17, max: 430 };

export const LEVEL = { seconds: 12, max: 10 };

export const KNIFE = {
  width: 34,
  height: 62,
  fallSpeed: 500,
  fallSpeedPerLevel: 22,
  interval: 1.4,
  intervalScale: 0.92,
  minInterval: 0.5,
};

export const THROWN = {
  width: 40,
  height: 26,
  speed: 430,
  /** First thrown knife at this level; the farmer only throws then. */
  minLevel: 3,
  interval: 6.5,
};

export const CORN = {
  size: 30,
  points: 25,
  interval: 1.5,
  intervalJitter: 0.9,
  cluster: 3,
};

export const FEATHER = {
  size: 34,
  points: 100,
  interval: 24,
};

export const OBSTACLE = {
  hay: { width: 74, height: 48 },
  fence: { width: 26, height: 76 },
  mud: { width: 118, height: 26 },
  oven: { width: 98, height: 112 },
  interval: 1.35,
  intervalScale: 0.92,
  minInterval: 0.55,
};

/** How many moving things can exist at once; the pool is allocated once. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#241430',
  skyTop: '#3b2364',
  skyMid: '#b8446c',
  skyLow: '#ff8c52',
  sun: '#ffd76a',
  cloud: '#ffd9c2',
  hillFar: '#6b3a63',
  hillNear: '#54324e',
  barn: '#a63d40',
  barnRoof: '#7e2d30',
  barnTrim: '#f3e2c7',
  fence: '#7a5230',
  dirt: '#9c6b3f',
  path: '#b98a56',
  grass: '#6f9e4e',
  grassDark: '#557a3a',
  turkey: '#8a5a2e',
  turkeyDark: '#6b4220',
  tail: ['#b5651d', '#d98e32', '#e8b64c'],
  head: '#7a9cc6',
  wattle: '#e5534b',
  beak: '#e8a33c',
  farmerShirt: '#c94f4f',
  farmerOveralls: '#3f6fb5',
  farmerHat: '#e8c96a',
  farmerSkin: '#e8b88a',
  ovenBrick: '#8a4a3a',
  ovenDark: '#5e2f26',
  fire: '#ff7b2f',
  fireCore: '#ffd23e',
  knife: '#d7dde6',
  knifeEdge: '#9aa5b5',
  handle: '#6b4226',
  corn: '#f2c94c',
  cornHusk: '#5e8c4a',
  feather: '#f3e2c7',
  panel: 'rgba(24, 16, 32, 0.90)',
  panelEdge: '#ffd23e',
  text: '#fff3e0',
  muted: '#d8c8b8',
  accent: '#ffd23e',
  danger: '#ff5346',
  heart: '#ff5a6e',
  dashFull: '#7be0a3',
  dashEmpty: '#5a4a68',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
