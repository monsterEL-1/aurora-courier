// Aurora Courier sound: tiny WebAudio synth — engine hum tied to speed,
// ring chimes that rise with the combo, thuds and route fanfares. No assets.

let ctx = null, engine = null, muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), osc2 = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sawtooth'; osc2.type = 'triangle';
    osc.frequency.value = 82; osc2.frequency.value = 164;
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    osc.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc2.start();
    engine = { osc, osc2, gain };
  } catch { ctx = null; }
}

export function engineSound(speed, flying) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.osc.frequency.setTargetAtTime(58 + speed * 0.34, t, 0.1);
  engine.osc2.frequency.setTargetAtTime(116 + speed * 0.68, t, 0.1);
  engine.gain.gain.setTargetAtTime(muted || !flying ? 0 : 0.028, t, 0.15);
}

function tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, slide = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const ringChime = combo => { const base = 660 * Math.pow(1.059, Math.min(combo, 12)); tone(base, 0.22, 'sine', 0.14); tone(base * 1.5, 0.3, 'sine', 0.10, 0.07); };
export const missSound = () => tone(220, 0.25, 'triangle', 0.08, 0, -90);
export const crashSound = () => { tone(90, 0.35, 'square', 0.14, 0, -45); tone(55, 0.45, 'sine', 0.18, 0, -20); };
export const fanfare = () => [523, 659, 784, 1047].forEach((n, i) => tone(n, 0.34, 'triangle', 0.13, i * 0.13));
export const failSound = () => [392, 330, 262].forEach((n, i) => tone(n, 0.36, 'triangle', 0.11, i * 0.16));
export function toggleMute() { muted = !muted; return muted; }
