// Emberfall Accord — tiny synthesized sound effects (WebAudio, no files, no network).
// The context is created on the first user gesture, as browsers require.
let ctx = null;
let muted = false;
let unlocked = false;

/** Call from a real user gesture; before that, tones stay silent (no console warnings). */
export function unlockAudio() { unlocked = true; ensure(); }

export function setMuted(value) { muted = value; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted || !unlocked || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(320, 0.12, 'sine', 0.04, 440),
  strike: () => { tone(180, 0.16, 'sawtooth', 0.07, 70); tone(920, 0.08, 'square', 0.03, 500); },
  bow: () => tone(1200, 0.14, 'triangle', 0.05, 300),
  miss: () => tone(500, 0.18, 'sine', 0.04, 240),
  crit: () => { tone(880, 0.2, 'square', 0.06); tone(1320, 0.24, 'square', 0.05, null, 0.07); },
  mend: () => { tone(523, 0.22, 'sine', 0.06); tone(784, 0.3, 'sine', 0.06, null, 0.1); },
  death: () => tone(220, 0.5, 'triangle', 0.08, 55),
  bell: () => { tone(196, 0.9, 'sine', 0.1); tone(294, 0.7, 'sine', 0.05, null, 0.02); },
  turn: () => tone(440, 0.1, 'triangle', 0.045, 587),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.07, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.07, null, i * 0.17)),
};
