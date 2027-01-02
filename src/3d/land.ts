// The ground: a square of heights, 64 metres wide, that repeats for ever. Same number in, same hills out.
import { GRID } from "./body.ts";
import { mix } from "../genome.ts";
const chance = (seed: number, x: number, z: number) => (mix(seed, x, z) >>> 0) / 4294967296;
/** Hills `high` metres tall with bumps `rough` metres tall on top. */
export function land(seed: number, high: number, rough: number): Float64Array {
  const out = new Float64Array(GRID * GRID);
  const layer = (step: number, tall: number, salt: number) => {
    if (!tall) return; const n = GRID / step;
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const u = i / step, v = j / step, a = Math.floor(u), b = Math.floor(v), s = (u - a) * (u - a) * (3 - 2 * (u - a)), t = (v - b) * (v - b) * (3 - 2 * (v - b)), at = (x: number, z: number) => chance(seed + salt, x % n, z % n) - 0.5;
      const p = at(a, b), q = at(a + 1, b), r = at(a, b + 1), w = at(a + 1, b + 1); out[j * GRID + i]! += tall * (p + (q - p) * s + (r - p) * t + (p - q - r + w) * s * t);
    }
  };
  layer(64, high, 1); layer(32, high * 0.5, 2); layer(8, rough, 3); layer(4, rough * 0.6, 4);
  return out;
}
/** The height at any point, as the physics sees it. */
export function height(l: Float64Array, x: number, z: number): number {
  const u = x * 4, w = z * 4, fu = Math.floor(u), fw = Math.floor(w), i = fu & 255, j = fw & 255, i2 = (i + 1) & 255, j2 = (j + 1) & 255, s = u - fu, t = w - fw, a = l[j * 256 + i]!, d = l[j2 * 256 + i2]!;
  if (s > t) { const c = l[j * 256 + i2]!; return a + (c - a) * s + (d - c) * t; } const c = l[j2 * 256 + i]!; return a + (d - c) * s + (c - a) * t;
}
