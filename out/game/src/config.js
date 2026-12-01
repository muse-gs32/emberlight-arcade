// EMBERLIGHT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 690 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 20,
  speed: 430,
  dashSpeed: 1150,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerable: 1.4,
  magnetBase: 70,
  magnetPerCombo: 4,
  magnetMax: 190,
};

export const LIVES = 3;

export const EMBER = {
  radius: 11,
  fallSpeed: 150,
  fallPerWave: 22,
  fallJitter: 60,
  drift: 34,
  interval: 0.62,
  intervalScale: 0.9,
  minInterval: 0.28,
  intervalJitter: 0.45,
  points: 10,
  riskMultiplier: 3,
  dashMultiplier: 2,
  /** An ember within this distance of a wisp is a risk ember. */
  riskRadius: 130,
};

export const WISP = {
  radius: 19,
  speed: 95,
  speedPerWave: 14,
  /** Seconds between wisp spawns at wave 1; shrinks per wave. */
  interval: 3.4,
  intervalScale: 0.86,
  minInterval: 1.15,
  /** Extra wisps that arrive with each new wave (cap on concurrent wisps). */
  perWave: 2,
  maxConcurrent: 14,
};

/** One wave lasts this long; then a short banner and the next wave. */
export const WAVE = { seconds: 22, banner: 2.2, max: 12 };

/** Combo: each catch without a miss raises the multiplier, capped here. */
export const COMBO = { max: 8, step: 1 };

/** How many embers / wisps / particles can exist at once; pools allocated once. */
export const POOL = { ember: 48, wisp: 20, particle: 240 };

export const PALETTE = {
  backdrop: '#070a1a',
  skyTop: '#0b1030',
  skyBottom: '#141a3d',
  ground: '#1d2447',
  grass: '#2c3a5e',
  firefly: '#ffd76a',
  fireflyCore: '#fff3c4',
  ember: '#ffb347',
  emberCore: '#ffe9a8',
  riskEmber: '#ff7a59',
  wisp: '#8b5cf6',
  wispCore: '#c4b5fd',
  wispDanger: '#e5484d',
  panel: '#12172e',
  panelEdge: '#3b4a7a',
  text: '#f4f1e6',
  muted: '#9aa3c7',
  combo: '#ffcf5c',
  banner: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight.best';
