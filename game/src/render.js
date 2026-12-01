// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Dark
// indigo garden, glowing amber embers with trails, violet wisps with pulsing
// cores, neon outlines, a vignette. HUD: score big top centre, three lantern
// flames top left, wave top right, combo meter under the score.

import { EMBER, FIELD, FONT, LIVES, PALETTE, PLAYER, WISP } from './config.js';
import { KIND_EMBER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const FLAME_SIZE = 26;
const FLAME_GAP = 10;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Distant firefly dots, drifting slowly with time.
    context.fillStyle = 'rgba(255, 215, 106, 0.35)';
    for (let i = 0; i < 26; i += 1) {
      const bx = (i * 173 + state.elapsed * (6 + (i % 5) * 3)) % FIELD.width;
      const by = 60 + ((i * 97) % 480) + Math.sin(state.elapsed * 0.7 + i) * 8;
      context.beginPath();
      context.arc(bx, by, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
      context.fill();
    }

    // Garden floor: dark grass with a soft lantern glow in the middle.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.grass;
    for (let x = 0; x < FIELD.width; x += 46) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY);
      context.lineTo(x + 8, FIELD.groundY - 14 - ((x * 7) % 9));
      context.lineTo(x + 16, FIELD.groundY);
      context.fill();
    }
    const glow = context.createRadialGradient(
      FIELD.width / 2, FIELD.height * 0.62, 20,
      FIELD.width / 2, FIELD.height * 0.62, 340,
    );
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.10)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawFlame(x, y, size, lit, flicker) {
    const h = size * (lit ? 1 + Math.sin(flicker) * 0.06 : 1);
    context.save();
    context.translate(x, y);
    context.beginPath();
    context.moveTo(0, -h);
    context.bezierCurveTo(size * 0.55, -h * 0.3, size * 0.4, size * 0.45, 0, size * 0.5);
    context.bezierCurveTo(-size * 0.4, size * 0.45, -size * 0.55, -h * 0.3, 0, -h);
    context.fillStyle = lit ? PALETTE.firefly : '#3a4066';
    context.shadowColor = lit ? PALETTE.firefly : 'transparent';
    context.shadowBlur = lit ? 14 : 0;
    context.fill();
    context.restore();
    if (lit) {
      context.fillStyle = PALETTE.fireflyCore;
      context.beginPath();
      context.arc(x, y + size * 0.1, size * 0.18, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawEmber(e, now) {
    const pulse = 1 + Math.sin(now * 6 + e.phase) * 0.12;
    const r = EMBER.radius * pulse;
    const color = e.risk ? PALETTE.riskEmber : PALETTE.ember;
    context.save();
    context.shadowColor = color;
    context.shadowBlur = 18;
    context.fillStyle = color;
    context.beginPath();
    context.arc(e.x, e.y, r, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.emberCore;
    context.beginPath();
    context.arc(e.x, e.y, r * 0.45, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (e.risk) {
      context.strokeStyle = 'rgba(255, 122, 89, 0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(e.x, e.y, r + 6 + Math.sin(now * 8) * 2, 0, Math.PI * 2);
      context.stroke();
      text('x3', e.x, e.y - r - 8, 13, PALETTE.riskEmber, 'center', '700');
    }
  }

  function drawWisp(w, now) {
    const pulse = 1 + Math.sin(w.pulse) * 0.14;
    const r = WISP.radius * pulse;
    context.save();
    context.globalAlpha = 0.92;
    context.shadowColor = PALETTE.wisp;
    context.shadowBlur = 22;
    context.fillStyle = PALETTE.wisp;
    context.beginPath();
    // A wobbling shadow blob: three overlapping circles.
    context.arc(w.x, w.y, r * 0.72, 0, Math.PI * 2);
    context.arc(w.x - r * 0.45, w.y + r * 0.3, r * 0.5, 0, Math.PI * 2);
    context.arc(w.x + r * 0.45, w.y + r * 0.3, r * 0.5, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.wispCore;
    context.beginPath();
    context.arc(w.x, w.y - r * 0.08, r * 0.34 * (1 + Math.sin(w.pulse * 1.7) * 0.2), 0, Math.PI * 2);
    context.fill();
    // Two narrow eyes: the nearest threat reads at a glance.
    context.fillStyle = '#1a1033';
    context.beginPath();
    context.arc(w.x - r * 0.24, w.y - r * 0.12, r * 0.11, 0, Math.PI * 2);
    context.arc(w.x + r * 0.24, w.y - r * 0.12, r * 0.11, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawFirefly(state, now) {
    const p = state.player;
    // Dash after-images.
    if (p.dashTime > 0) {
      context.save();
      context.globalAlpha = 0.35;
      context.fillStyle = PALETTE.firefly;
      context.beginPath();
      context.arc(p.x - p.dashX * 34, p.y - p.dashY * 34, PLAYER.radius * 0.8, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    const blink = p.invulnerable > 0 && Math.floor(now * 12) % 2 === 0;
    if (blink) return;
    const glow = context.createRadialGradient(p.x, p.y, 4, p.x, p.y, PLAYER.radius * 3.1);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.55)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius * 3.1, 0, Math.PI * 2);
    context.fill();
    // Body: a glowing abdomen, a dark head, two wings.
    context.save();
    context.shadowColor = PALETTE.firefly;
    context.shadowBlur = 20;
    context.fillStyle = PALETTE.firefly;
    context.beginPath();
    context.ellipse(p.x, p.y + 4, PLAYER.radius * 0.62, PLAYER.radius * 0.72, 0, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = '#2b2118';
    context.beginPath();
    context.arc(p.x, p.y - PLAYER.radius * 0.55, PLAYER.radius * 0.34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 243, 196, 0.75)';
    const flap = Math.sin(now * 26) * 0.5;
    context.beginPath();
    context.ellipse(p.x - PLAYER.radius * 0.7, p.y - 6 + flap * 4, 12, 5, -0.5 - flap * 0.3, 0, Math.PI * 2);
    context.ellipse(p.x + PLAYER.radius * 0.7, p.y - 6 - flap * 4, 12, 5, 0.5 + flap * 0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fireflyCore;
    context.beginPath();
    context.arc(p.x, p.y + 6, PLAYER.radius * 0.3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawField(state, now) {
    drawBackground(state);
    for (const e of state.embers) if (e.active) drawEmber(e, now);
    for (const w of state.wisps) if (w.active) drawWisp(w, now);
    drawParticles(state);
    drawFirefly(state, now);
  }

  function drawHud(state, screen) {
    context.textBaseline = 'top';
    // Score big at top centre.
    text(scoreLabel(state.score), FIELD.width / 2, 14, 40, PALETTE.text, 'center', '800');
    // Combo meter under the score.
    if (state.combo >= 2) {
      const mult = Math.min(8, 1 + state.combo);
      text(`COMBO x${mult}`, FIELD.width / 2, 60, 20, PALETTE.combo, 'center', '700');
      const w = 130;
      const frac = Math.min(1, state.combo / 12);
      context.fillStyle = '#2a3050';
      context.fillRect(FIELD.width / 2 - w / 2, 86, w, 6);
      context.fillStyle = PALETTE.combo;
      context.fillRect(FIELD.width / 2 - w / 2, 86, w * frac, 6);
    }
    // Three lantern flames top left.
    text('LIGHT', 24, 18, 15, PALETTE.muted, 'left', '700');
    for (let i = 0; i < LIVES; i += 1) {
      drawFlame(40 + i * (FLAME_SIZE + FLAME_GAP), 62, FLAME_SIZE, i < state.lives, state.elapsed * 5 + i * 1.3);
    }
    // Wave number top right.
    text(waveLabel(state.wave), FIELD.width - 24, 14, 28, PALETTE.text, 'right', '800');
    text('WAVE', FIELD.width - 24, 46, 14, PALETTE.muted, 'right', '700');
    if (screen === SCREEN_PLAY && state.banner > 0) {
      context.textBaseline = 'alphabetic';
      text(`WAVE ${state.wave}`, FIELD.width / 2, 250, 64, PALETTE.banner, 'center', '800');
      text(state.wave >= 3 ? 'Wisp walls ahead — slip through the gap!' : 'Catch embers. Dodge the wisps.', FIELD.width / 2, 292, 22, PALETTE.text, 'center');
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(7, 10, 26, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, accent || PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.combo, 'center', '700');
  }

  const TITLE_LINES = [
    'You are the lantern-keeper firefly of a dark garden.',
    'Catch falling embers to keep your light alive.',
    'Never touch a shadow wisp — each one snuffs a flame.',
    'Embers near a wisp are worth x3. Dash through one for x2.',
    'Move: arrows / WASD   Dash: Space or click   Pause: P   Mute: M',
    '',
  ];
  const PAUSED_LINES = ['The garden waits for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best, now) {
    const t = now || 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state, t);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = best > 0 ? bestLabel(best) : 'First flight? Your light is ready.';
      drawPanel('EMBERLIGHT', TITLE_LINES, 'Press Space or click to begin', PALETTE.banner);
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `Waves survived: ${Math.max(0, state.wave - 1)}   Embers caught: ${state.caught}   Best combo: x${Math.min(8, 1 + state.bestCombo)}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('The light went out', OVER_LINES, 'Press R to play again', PALETTE.wispDanger);
    }
    // Vignette: darkened corners keep the eye on the firefly.
    const vig = context.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.42,
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.85,
    );
    vig.addColorStop(0, 'rgba(7, 10, 26, 0)');
    vig.addColorStop(1, 'rgba(7, 10, 26, 0.42)');
    context.fillStyle = vig;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
