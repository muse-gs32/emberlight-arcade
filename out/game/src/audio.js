// All sound is synthesised with WebAudio — no audio files, no network.
// A tiny helper builds short blips and sweeps; the game calls one named
// sound per event. Audio starts only after the first user gesture.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqStart, freqEnd, duration, type, volume, delay) {
    if (!ensure() || muted || context.state === 'suspended') return;
    const when = context.currentTime + (delay || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), when + duration);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  /** A warm pluck that rises with the combo, so long chains sound brighter. */
  function catchSound(combo) {
    const base = 520 * (1 + Math.min(combo, 8) * 0.06);
    tone(base, base * 1.6, 0.14, 'sine', 0.5, 0);
    tone(base * 2, base * 2.4, 0.1, 'triangle', 0.18, 0.02);
  }

  function dashSound() {
    tone(300, 900, 0.12, 'sawtooth', 0.12, 0);
    tone(180, 60, 0.16, 'sine', 0.25, 0);
  }

  function hitSound() {
    tone(220, 55, 0.35, 'sawtooth', 0.4, 0);
    tone(110, 40, 0.4, 'square', 0.2, 0.02);
  }

  function missSound() {
    tone(340, 240, 0.12, 'sine', 0.15, 0);
  }

  function waveSound() {
    tone(392, 392, 0.12, 'triangle', 0.3, 0);
    tone(523, 523, 0.12, 'triangle', 0.3, 0.12);
    tone(659, 659, 0.2, 'triangle', 0.3, 0.24);
  }

  function overSound() {
    tone(392, 392, 0.18, 'triangle', 0.3, 0);
    tone(311, 311, 0.18, 'triangle', 0.3, 0.18);
    tone(233, 180, 0.4, 'triangle', 0.3, 0.36);
  }

  function startSound() {
    tone(262, 262, 0.1, 'triangle', 0.3, 0);
    tone(392, 392, 0.1, 'triangle', 0.3, 0.1);
    tone(523, 784, 0.16, 'triangle', 0.3, 0.2);
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return {
    unlock, toggleMute, isMuted,
    catchSound, dashSound, hitSound, missSound, waveSound, overSound, startSound,
  };
}
