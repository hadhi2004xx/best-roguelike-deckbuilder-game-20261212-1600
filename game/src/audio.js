// Tiny WebAudio synth: card snaps, hits, coin ticks. No audio files,
// everything is oscillators shaped here. Starts on first user gesture.
let ctx = null;
function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.05, slide = 0) {
  const c = ac();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(g).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
}
export const sfx = {
  card: () => tone(620, 0.09, 'triangle', 0.045, 240),
  hit: () => tone(150, 0.16, 'sawtooth', 0.05, -80),
  block: () => tone(240, 0.12, 'square', 0.03, -40),
  coin: () => { tone(980, 0.08, 'sine', 0.04); setTimeout(() => tone(1320, 0.1, 'sine', 0.04), 60); },
  turn: () => tone(330, 0.14, 'triangle', 0.04, -110),
  win: () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.05), i * 110)),
};
