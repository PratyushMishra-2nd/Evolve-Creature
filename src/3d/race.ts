// One trial: a creature walks for a few seconds, and this turns what happened into numbers and a score.
import * as B from "./body.ts";
import { put, type Genome } from "./genome.ts";
import { GRAVITY, SUB } from "./rules.ts";
export type Run = (b: Float64Array, land: Float64Array, from: number, to: number, ticks: number, sub: number, gravity: number, stop: number) => void;
/** One generation's conditions, the same for every creature in it. `shove` is a sideways speed given to the body at frame `when`. */
export interface Trial { frames: number; x: number; z: number; face: number; shove: number; when: number }
export const calm: Trial = { frames: 480, x: 0, z: 0, face: 0, shove: 0, when: 0 };
export interface Report { dist: number; side: number; live: number; slide: number; work: number; air: number; wobble: number; bounce: number; gain: number; astray: number; tilt: number; jerk: number; why: number; duty: number[]; steps: number[]; lift: number[]; fell: boolean; mass: number }
export function report(b: Float64Array, c: number): Report {
  const o = c * B.SIZE, v = (k: number) => b[o + k]!, legs = Array.from({ length: v(B.NL) }, (_, i) => o + B.LEGS + i * B.LEG), live = Math.max(1, v(B.LIVE));
  return { dist: v(B.DIST), side: v(B.SIDE), live: v(B.LIVE), slide: v(B.SLIDE), work: v(B.WORK) / (v(B.MASS) * 9.81), air: v(B.AIR) / live, wobble: v(B.WOBBLE) / live, bounce: v(B.BOUNCE) / live, gain: v(B.GAIN), astray: v(B.ASTRAY) / live, tilt: v(B.TILT) / live, jerk: v(B.JERK) / live, why: v(B.WHY), fell: v(B.FELL) !== 0, mass: v(B.MASS),
    duty: legs.map(l => b[l + B.DUTY]! / live), steps: legs.map(l => b[l + B.STEPS]!), lift: legs.map(l => b[l + B.LIFTS]! / Math.max(1, b[l + B.STEPS]!)) };
}
export const shove = (b: Float64Array, c: number, v: number) => { const k = c * B.SIZE + B.BODIES + B.V + 2; b[k] = b[k]! + v; };
export function race(run: Run, genomes: Genome[], land: Float64Array, t: Trial): Report[] {
  const b = new Float64Array(B.SIZE);
  return genomes.map(g => {
    put(b, 0, g, land, t.x, t.z, t.face); const total = B.SETTLE + t.frames, first = t.shove ? Math.min(total, B.SETTLE + t.when) : total;
    run(b, land, 0, 1, first * SUB, SUB, GRAVITY, 1);
    if (first < total && !b[B.FELL]) { shove(b, 0, t.shove); run(b, land, 0, 1, (total - first) * SUB, SUB, GRAVITY, 1); }
    return report(b, 0);
  });
}
/** What counts as good walking. Metres earn; each fault below divides what they are worth, so standing still earns nothing. */
export const TASTE = { slide: 0.6, work: 0.25, wobble: 0.08, bounce: 1.5, astray: 1, air: 1, jerk: 2, idle: 0.6, side: 0.3, tilt: 5 };
export function score(r: Report, t: Trial, w = TASTE): number {
  const s = Math.max(0.5, r.live / 60), n = r.steps.length, m = Math.max(0.5, r.gain); let idle = 0;
  // Every leg should carry weight for a fair share of the time, and be lifted again and again.
  for (let i = 0; i < n; i++) idle += Math.max(0, 0.35 - r.duty[i]!) / 0.35 + Math.max(0, 0.8 - r.steps[i]! / s) / 0.8;
  const faults = w.slide * r.slide / n / m * 2 + w.work * r.work / m + w.wobble * r.wobble + w.bounce * r.bounce + w.astray * r.astray + w.air * r.air + w.jerk * r.jerk + w.idle * idle / n + w.tilt * r.tilt;
  // Falling early spoils the whole walk, so diving forward is never the best plan.
  const upright = 0.2 + 0.8 * Math.min(1, r.live / t.frames);
  return r.gain <= 0 ? r.gain : upright * r.gain / (1 + faults) - w.side * Math.abs(r.side) * r.gain / (t.frames / 60);
}
