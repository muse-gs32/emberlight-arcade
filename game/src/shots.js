// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the nearest ember, steer clear of wisps),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 600;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 0.9;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;
const DIRECTIONS = [
  { x: 0, y: 0 }, { x: -1, y: 0 }, { x: 1, y: 0 },
  { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: -1 },
  { x: 1, y: -1 }, { x: -1, y: 1 }, { x: 1, y: 1 },
];
/** Extra room, each side, it keeps between the firefly and a wisp. */
const MARGIN = 26;

/** Seconds until moving in `dir` runs the firefly into a wisp; Infinity if never. */
function timeToHit(state, dir, horizon) {
  const p = state.player;
  const len = Math.hypot(dir.x, dir.y) || 1;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - 30, Math.max(30, p.x + (dir.x / len) * PLAYER.speed * t));
    const y = Math.min(680, Math.max(90, p.y + (dir.y / len) * PLAYER.speed * t));
    for (const w of state.wisps) {
      if (!w.active) continue;
      const wy = w.mode === 'circle' ? w.y : w.y + w.vy * t;
      const wx = w.mode === 'circle' ? w.x : w.x + w.vx * t;
      if (Math.hypot(wx - x, wy - y) < PLAYER.radius + 19 + MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest ember; else the safest. */
function autopilot(state, horizon) {
  const p = state.player;
  let ember = null;
  for (const e of state.embers) {
    if (e.active && (ember === null || e.y > ember.y)) ember = e;
  }
  let wanted = { x: 0, y: 0 };
  if (ember !== null) {
    wanted = {
      x: ember.x > p.x + 10 ? 1 : ember.x < p.x - 10 ? -1 : 0,
      y: ember.y > p.y + 10 ? 1 : ember.y < p.y - 10 ? -1 : 0,
    };
  } else {
    wanted = { x: p.x < FIELD.width / 2 ? 1 : -1, y: 0 };
  }
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const dir of DIRECTIONS) {
    if (bestTime === Infinity) break;
    const time = timeToHit(state, dir, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = dir;
    }
  }
  const len = Math.hypot(best.x, best.y) || 1;
  return { x: best.x / len, y: best.y / len };
}

/** The end scene's pilot is reckless: it chases the lowest ember and never
 * dodges, so it is caught out once the wisps speed up, as a hurried player is. */
function recklessPilot(state) {
  const p = state.player;
  let ember = null;
  for (const e of state.embers) {
    if (e.active && (ember === null || e.y > ember.y)) ember = e;
  }
  if (ember === null) return { x: 0, y: 0 };
  const dx = ember.x > p.x + 10 ? 1 : ember.x < p.x - 10 ? -1 : 0;
  const dy = ember.y > p.y + 10 ? 1 : ember.y < p.y - 10 ? -1 : 0;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, recklessPilot(world.state), false, false) & EVENT_OVER) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state, HORIZON_PLAY), false, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
