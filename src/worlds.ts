// The places a herd can live. Heights come from whole-number randomness, so every browser builds the same hills.
import * as B from "./body.ts";
export interface World { id: string; name: string; land: Float64Array; gravity: number; drag: number; grip: number; /** Frames a creature may spend with no foot on the ground. 0 is no limit. */ air: number; /** How near the ground the torso may come, in metres, before a creature faints. */ belly: number }
const CELLS = 2000;
/** Turns heights, one every 1/4 m, into what the physics reads. */
export function ground(heights: number[]): Float64Array {
  const out = new Float64Array(heights.length * B.CELL);
  heights.forEach((v, i) => { const m = ((heights[i + 1] ?? v) - v) * B.CELLS_PER_M, n = 1 / Math.sqrt(1 + m * m); out.set([v, m, -m * n, n], i * B.CELL); });
  return out;
}
/** The height of the ground at x. */
export function ramp(land: Float64Array, x: number) { const at = x * B.CELLS_PER_M, last = land.length / B.CELL - 1, cell = at > 0 ? at < last ? Math.floor(at) : last : 0; return land[cell * B.CELL]! + land[cell * B.CELL + 1]! * (x - cell / B.CELLS_PER_M); }
function dice(seed: number) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
/** Smooth bumps `long` cells apart and up to `tall` metres high. The first 14 m are flat, so every race starts fairly. */
function bumps(seed: number, long: number, tall: number) { const r = dice(seed), h: number[] = []; let a = 0, b = 0; for (let i = 0; i < CELLS; i++) { const k = i % long, u = k / long; if (!k) { a = b; b = i < 56 ? 0 : r() * tall; } h.push(a + (b - a) * u * u * (3 - 2 * u)); } return ground(h); }
function stairs(seed: number, wide: number, tall: number) { const r = dice(seed), h: number[] = []; let v = 0; for (let i = 0; i < CELLS; i++) { if (i > 56 && i % wide === 0) v = Math.floor(r() * 4) / 3 * tall; h.push(v); } return ground(h); }
const flat = ground(Array(CELLS).fill(0));
export const WORLDS: World[] = [
  { id: "meadow", name: "Meadow", land: flat, gravity: 9.81, drag: 0.1, grip: 1, air: 12, belly: 0.4 },
  { id: "hills", name: "Hills", land: bumps(11, 12, 0.7), gravity: 9.81, drag: 0.1, grip: 1, air: 12, belly: 0.4 },
  { id: "steps", name: "Steps", land: stairs(5, 7, 0.27), gravity: 9.81, drag: 0.1, grip: 1, air: 12, belly: 0.4 },
  { id: "ice", name: "Ice", land: flat, gravity: 9.81, drag: 0.1, grip: 0.15, air: 12, belly: 0.4 },
  { id: "moon", name: "Moon", land: bumps(29, 20, 0.5), gravity: 1.62, drag: 0, grip: 1, air: 0, belly: 0.4 },
];
export const world = (id: string) => WORLDS.find(w => w.id === id) ?? WORLDS[0]!;
