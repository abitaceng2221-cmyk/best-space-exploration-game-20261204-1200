// Tiny WebAudio synth: scan pings, discovery chimes, engine hum and warning
// blips. Starts on first input (browser policy), mutable with M, no assets.

export function makeAudio() {
  return { ctx: null, muted: false, master: null };
}

export function ensureAudio(audio) {
  if (audio.ctx || typeof window === 'undefined') return;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  audio.ctx = new Ctor();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.16;
  audio.master.connect(audio.ctx.destination);
}

function tone(audio, freq, dur, type = 'sine', gain = 0.5, slideTo = null, delay = 0) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + delay;
  const osc = audio.ctx.createOscillator();
  const env = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(env).connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playScan(audio) { tone(audio, 880, 0.5, 'sine', 0.35, 1760); }
export function playDiscovery(audio) {
  tone(audio, 660, 0.22, 'triangle', 0.4);
  tone(audio, 990, 0.3, 'triangle', 0.4, null, 0.12);
  tone(audio, 1320, 0.42, 'triangle', 0.35, null, 0.24);
}
export function playSample(audio) { tone(audio, 1180, 0.16, 'square', 0.16, 1560); }
export function playThud(audio) { tone(audio, 110, 0.3, 'sawtooth', 0.4, 55); }
export function playDock(audio) {
  tone(audio, 440, 0.2, 'triangle', 0.35);
  tone(audio, 587, 0.34, 'triangle', 0.35, null, 0.14);
}
export function playAlarm(audio) { tone(audio, 1560, 0.14, 'square', 0.14); }
export function playWin(audio) {
  [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, 0.5, 'triangle', 0.4, null, i * 0.16));
}
