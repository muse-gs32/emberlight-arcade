// Keyboard + mouse input for EMBERLIGHT. Arrow keys / WASD move the
// firefly in any direction, Space (or a mouse click) dashes toward the
// cursor, R restarts instantly, P pauses, M mutes. Actions are consumed
// once by takeActions(); direction() is read every frame.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_DASH = 16;

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false };
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseSeen = false;

  function onKeyDown(event) {
    const dir = KEYS[event.code];
    if (dir) {
      held[dir] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      // Starts the game from the title / game-over screens and dashes in play.
      actions |= ACTION_DASH | ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    }
  }

  function onKeyUp(event) {
    const dir = KEYS[event.code];
    if (dir) held[dir] = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseSeen = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    actions |= ACTION_DASH | ACTION_CONFIRM;
  }

  function onBlur() {
    held.left = held.right = held.up = held.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  /** Normalised 2D movement vector from the keys held down right now. */
  function direction() {
    const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  /** Where the mouse is over the canvas, in CSS pixels; null until moved. */
  function mouse() {
    return mouseSeen ? { x: mouseX, y: mouseY } : null;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { direction, mouse, takeActions };
}
