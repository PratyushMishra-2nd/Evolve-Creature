// Small synthesised sounds. Nothing plays until the first click, as browsers require.
let ctx: AudioContext | null = null, out: GainNode, last = 0; export const sound = { on: true };
export function wakeSound() { if (ctx || !sound.on) return; try { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.5; const soft = ctx.createDynamicsCompressor(); out.connect(soft); soft.connect(ctx.destination); } catch { ctx = null; } }
function tone(from: number, to: number, long: number, loud: number, type: OscillatorType = "sine", wait = 0) { if (!ctx || !sound.on || document.hidden) return; const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g); g.connect(out); o.start(t); o.stop(t + long + 0.02); }
/** A footfall. Bigger feet are lower drums. */
export function step(size: number, loud = 1) { const now = performance.now(); if (now - last < 28) return; last = now; const f = 260 - size * 1100; tone(f, f * 0.55, 0.11, 0.22 * loud); }
export const thud = () => { tone(120, 38, 0.45, 0.8); tone(70, 30, 0.6, 0.5, "triangle"); };
export const pop = () => tone(320, 640, 0.07, 0.12);
export const ping = (n: number) => { const f = 392 * [1, 1.122, 1.26, 1.498, 1.682][n % 5]! * (n >= 5 ? 2 : 1); tone(f, f, 0.5, 0.18, "triangle"); };
export const cheer = () => [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.55, 0.16, "triangle", i * 0.08));
export const womp = () => { tone(233, 220, 0.25, 0.14, "triangle"); tone(196, 140, 0.6, 0.14, "triangle", 0.24); };
