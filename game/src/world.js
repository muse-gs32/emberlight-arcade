// EMBERLIGHT's rules and state, with no drawing and no browser in it: the
// lantern-keeper firefly, falling embers, drifting shadow wisps, waves,
// combo scoring and risk embers. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react (sound, shake, banner)
// without the world knowing about screens or sound. Pools are allocated once.

import { COMBO, EMBER, FIELD, LIVES, PLAYER, POOL, WAVE, WISP } from './config.js';

export const KIND_EMBER = 0;
export const KIND_WISP = 1;

export const EVENT_CATCH = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_MISS = 16;
export const EVENT_DASH = 32;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height * 0.62,
    dashX: 0, dashY: -1, dashTime: 0, dashCooldown: 0, invulnerable: 0,
  };
  const embers = [];
  for (let i = 0; i < POOL.ember; i += 1) {
    embers.push({ active: false, x: 0, y: 0, speed: 0, drift: 0, phase: 0, risk: false });
  }
  const wisps = [];
  for (let i = 0; i < POOL.wisp; i += 1) {
    wisps.push({
      active: false, mode: 'drift', x: 0, y: 0, vx: 0, vy: 0,
      cx: 0, cy: 0, radius: 0, angle: 0, spin: 0, phase: 0, pulse: 0,
    });
  }
  const particles = [];
  for (let i = 0; i < POOL.particle; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffd76a' });
  }
  const state = {
    player, embers, wisps, particles,
    score: 0, lives: LIVES, wave: 1, combo: 0, bestCombo: 0,
    elapsed: 0, waveElapsed: 0, banner: 0, emberTimer: 0, wispTimer: 0,
    caught: 0, missed: 0, shake: 0,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height * 0.62;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    for (const e of embers) e.active = false;
    for (const w of wisps) w.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.bestCombo = 0;
    state.elapsed = 0;
    state.waveElapsed = 0;
    state.banner = 0;
    state.emberTimer = 0.4;
    state.wispTimer = 2.2;
    state.caught = 0;
    state.missed = 0;
    state.shake = 0;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - 40;
      p.maxLife = 0.45 + random() * 0.35;
      p.life = p.maxLife;
      p.size = 2 + random() * 3;
      p.color = color;
      made += 1;
    }
  }

  function freeEmber() {
    for (const e of embers) if (!e.active) return e;
    return null;
  }

  function freeWisp() {
    for (const w of wisps) if (!w.active) return w;
    return null;
  }

  function countWisps() {
    let n = 0;
    for (const w of wisps) if (w.active) n += 1;
    return n;
  }

  function spawnEmber() {
    const e = freeEmber();
    if (e === null) return;
    e.active = true;
    e.x = 40 + random() * (FIELD.width - 80);
    e.y = -20;
    e.speed = EMBER.fallSpeed + EMBER.fallPerWave * (state.wave - 1) + random() * EMBER.fallJitter;
    e.drift = (random() - 0.5) * EMBER.drift * 2;
    e.phase = random() * Math.PI * 2;
    e.risk = false;
  }

  /** Wave 1 drifts, wave 2 circles, wave 3+ sends walls with a gap to slip through. */
  function wispMode() {
    if (state.wave >= 3 && random() < 0.45) return 'wall';
    if (state.wave >= 2 && random() < 0.5) return 'circle';
    return 'drift';
  }

  function spawnWisp() {
    if (countWisps() >= Math.min(WISP.maxConcurrent, WISP.perWave * state.wave + 1)) return;
    const mode = wispMode();
    if (mode === 'wall') {
      const gapX = 140 + random() * (FIELD.width - 280);
      const gapW = 210;
      for (let x = 60; x < FIELD.width - 40; x += 95) {
        if (x > gapX - 50 && x < gapX + gapW) continue;
        const w = freeWisp();
        if (w === null) return;
        w.active = true;
        w.mode = 'wall';
        w.x = x; w.y = -30;
        w.vx = 0; w.vy = 62 + WISP.speedPerWave * (state.wave - 1);
        w.phase = random() * Math.PI * 2;
        w.pulse = random() * Math.PI * 2;
      }
      return;
    }
    const w = freeWisp();
    if (w === null) return;
    w.active = true;
    w.mode = mode;
    w.phase = random() * Math.PI * 2;
    w.pulse = random() * Math.PI * 2;
    if (mode === 'circle') {
      w.cx = 200 + random() * (FIELD.width - 400);
      w.cy = 140 + random() * 320;
      w.radius = 70 + random() * 110;
      w.angle = random() * Math.PI * 2;
      w.spin = (0.5 + random() * 0.5) * (random() < 0.5 ? -1 : 1);
      w.x = w.cx + Math.cos(w.angle) * w.radius;
      w.y = w.cy + Math.sin(w.angle) * w.radius;
      w.vx = 0; w.vy = 0;
    } else {
      w.x = 40 + random() * (FIELD.width - 80);
      w.y = -30;
      w.vx = (random() - 0.5) * 120;
      w.vy = WISP.speed + WISP.speedPerWave * (state.wave - 1) + random() * 40;
    }
  }

  function emberInterval() {
    const storm = state.wave >= 4 ? 0.8 : 1;
    return Math.max(EMBER.minInterval, EMBER.interval * (EMBER.intervalScale ** (state.wave - 1)) * storm);
  }

  function wispInterval() {
    return Math.max(WISP.minInterval, WISP.interval * (WISP.intervalScale ** (state.wave - 1)));
  }

  function comboMultiplier() {
    return Math.min(COMBO.max, 1 + state.combo);
  }

  function magnetRadius() {
    return Math.min(PLAYER.magnetMax, PLAYER.magnetBase + PLAYER.magnetPerCombo * state.combo);
  }

  /**
   * One fixed step. `dir` is a normalised {x, y} movement vector, `dash` asks
   * for a dash this step. With `harmless` set (the title screen's backdrop)
   * embers fall and wisps drift but nothing scores and nothing can hurt.
   */
  function step(dt, dir, dash, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // Wave clock: a banner pauses spawning while the next wave is announced.
    if (state.banner > 0) {
      state.banner -= dt;
    } else {
      state.waveElapsed += dt;
      if (state.waveElapsed >= WAVE.seconds && state.wave < WAVE.max) {
        state.wave += 1;
        state.waveElapsed = 0;
        state.banner = WAVE.banner;
        events |= EVENT_WAVE;
      }
    }

    // Dash: a short burst toward the movement keys (or straight up if still).
    if (dash && player.dashCooldown <= 0 && player.dashTime <= 0) {
      const dx = dir.x !== 0 || dir.y !== 0 ? dir.x : 0;
      const dy = dir.x !== 0 || dir.y !== 0 ? dir.y : -1;
      const len = Math.hypot(dx, dy) || 1;
      player.dashX = dx / len;
      player.dashY = dy / len;
      player.dashTime = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      player.invulnerable = Math.max(player.invulnerable, PLAYER.dashTime + 0.12);
      events |= EVENT_DASH;
    }
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    if (player.dashTime > 0) {
      player.dashTime -= dt;
      player.x += player.dashX * PLAYER.dashSpeed * dt;
      player.y += player.dashY * PLAYER.dashSpeed * dt;
    } else {
      player.x += dir.x * PLAYER.speed * dt;
      player.y += dir.y * PLAYER.speed * dt;
    }
    player.x = Math.min(FIELD.width - 30, Math.max(30, player.x));
    player.y = Math.min(FIELD.groundY - 10, Math.max(90, player.y));

    // Spawning (paused during the wave banner).
    if (state.banner <= 0) {
      state.emberTimer -= dt;
      if (state.emberTimer <= 0) {
        spawnEmber();
        state.emberTimer += emberInterval() + random() * EMBER.intervalJitter;
      }
      state.wispTimer -= dt;
      if (state.wispTimer <= 0) {
        spawnWisp();
        state.wispTimer += wispInterval();
      }
    }

    // Embers fall, drift, get magnetised, get caught or hit the ground.
    const magnet = magnetRadius();
    for (const e of embers) {
      if (!e.active) continue;
      e.phase += dt * 2;
      e.y += e.speed * dt;
      e.x += (e.drift + Math.sin(e.phase) * 26) * dt;
      const d = distance(e.x, e.y, player.x, player.y);
      if (d < magnet && d > 1) {
        const pull = 420 * dt;
        e.x += ((player.x - e.x) / d) * pull;
        e.y += ((player.y - e.y) / d) * pull;
      }
      // An ember close to a wisp is a risk ember, worth 3x.
      e.risk = false;
      for (const w of wisps) {
        if (w.active && distance(e.x, e.y, w.x, w.y) < EMBER.riskRadius) { e.risk = true; break; }
      }
      if (e.y > FIELD.groundY) {
        e.active = false;
        if (!harmless) {
          state.combo = 0;
          state.missed += 1;
          events |= EVENT_MISS;
        }
        continue;
      }
      if (harmless) continue;
      if (d < PLAYER.radius + EMBER.radius) {
        e.active = false;
        const mult = comboMultiplier() * (e.risk ? EMBER.riskMultiplier : 1) * (player.dashTime > 0 ? EMBER.dashMultiplier : 1);
        state.score += EMBER.points * mult;
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        state.caught += 1;
        burst(e.x, e.y, e.risk ? '#ff7a59' : '#ffd76a', e.risk ? 14 : 9, 260);
        events |= EVENT_CATCH;
      }
    }

    // Wisps move by their pattern; touching one costs a flame.
    for (const w of wisps) {
      if (!w.active) continue;
      w.pulse += dt * 3;
      if (w.mode === 'circle') {
        w.angle += w.spin * dt;
        w.cy += Math.sin(w.pulse * 0.4) * 12 * dt;
        w.x = w.cx + Math.cos(w.angle) * w.radius;
        w.y = w.cy + Math.sin(w.angle) * w.radius;
      } else {
        w.x += w.vx * dt + Math.sin(w.phase + state.elapsed) * 18 * dt;
        w.y += w.vy * dt;
      }
      if (w.y > FIELD.groundY + 60 || w.x < -60 || w.x > FIELD.width + 60) {
        w.active = false;
        continue;
      }
      if (harmless) continue;
      if (player.invulnerable === 0 && distance(w.x, w.y, player.x, player.y) < PLAYER.radius + WISP.radius - 4) {
        w.active = false;
        state.lives -= 1;
        state.combo = 0;
        player.invulnerable = PLAYER.invulnerable;
        state.shake = 1;
        burst(player.x, player.y, '#8b5cf6', 18, 320);
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }

    // Particles fade and drift.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      p.vx *= 0.98;
    }

    return events;
  }

  reset();
  return { state, reset, step, comboMultiplier, magnetRadius };
}
