// A creature as plain data: a body plan and a row of numbers. Every number starts near 0 and changes by small steps.
import * as B from "./body.ts";
import { height } from "./land.ts";
import type { Random } from "../genome.ts";
import { MUSCLE, SUB, GRIP } from "./rules.ts";

/** `pairs` of legs, which way each pair's knee bends (1 is backward, like ours; -1 is forward, like a dog's elbow), and hidden brain cells. */
export interface Plan { pairs: number; bend: number[]; hidden: number }
export interface Genome { plan: Plan; x: Float64Array; family: number }
/** Body numbers shared by the whole animal, then those of each pair of legs. Each is [lowest, highest]. */
const WHOLE = { long: [0.45, 0.95], fat: [0.1, 0.17], deep: [0.9, 1.35], rate: [0.7, 2], head: [0.075, 0.125], neck: [0.12, 0.4], rise: [0.1, 0.95], tail: [0.2, 0.7], wide: [0.7, 1.15] } as const;
const PAIR = { upper: [0.16, 0.34], lower: [0.16, 0.34], thick: [0.032, 0.06], at: [-0.5, 0.5], lean: [-0.35, 0.35], crouch: [0.25, 1.1], when: [-1, 1], apart: [0.25, 0.75], foot: [0.035, 0.065] } as const;
type Whole = keyof typeof WHOLE; type Pair = keyof typeof PAIR;
const WK = Object.keys(WHOLE) as Whole[], PK = Object.keys(PAIR) as Pair[];
export const weights = (p: Plan) => B.OUTPUTS * B.INPUTS + p.hidden * (B.INPUTS + B.OUTPUTS);
export const genes = (p: Plan) => WK.length + p.pairs * (PK.length + weights(p));
/** Where the brain of pair `i` starts. */
export const brainAt = (p: Plan, i: number) => WK.length + p.pairs * PK.length + i * weights(p);
/** How far each number usually moves in one generation, next to the others. Bodies change more slowly than brains. */
export function pace(p: Plan): Float64Array { const v = new Float64Array(genes(p)).fill(1), b = brainAt(p, 0); v.fill(0.5, 0, b); return v; }
const squash = (x: number) => x / (1 + Math.abs(x)), within = (r: readonly [number, number], x: number) => r[0] + (r[1] - r[0]) * (0.5 + 0.5 * squash(x));

export function birth(r: Random, plan: Plan, family: number): Genome {
  const x = new Float64Array(genes(plan)), b = brainAt(plan, 0);
  for (let i = 0; i < x.length; i++) x[i] = r.bell() * (i < b ? 0.6 : 0.25);
  // The start of a rhythm: each leg swings a little with its clock. When, how far and which way is left to chance.
  for (let p = 0; p < plan.pairs; p++) for (let o = 0; o < 2; o++) { const k = brainAt(plan, p) + o * B.INPUTS; x[k + 1] = r.bell() * 0.5; x[k + 2] = r.bell() * 0.5; }
  return { plan, x, family };
}

export interface Shape { whole: Record<Whole, number>; legs: Record<Pair, number>[] }
export function shape(g: Genome): Shape {
  const whole = {} as Record<Whole, number>, n = g.plan.pairs; WK.forEach((k, i) => whole[k] = within(WHOLE[k], g.x[i]!));
  const legs = Array.from({ length: n }, (_, p) => { const o = {} as Record<Pair, number>; PK.forEach((k, i) => o[k] = within(PAIR[k], g.x[WK.length + p * PK.length + i]!)); return o; });
  return { whole, legs };
}
type Vec = [number, number, number];
const turn = (a: Vec): [number, number, number, number] => { const x = a[0] / 4, y = a[1] / 4, z = a[2] / 4, s = x * x + y * y + z * z, d = 1 / (1 + s); return [2 * x * d, 2 * y * d, 2 * z * d, (1 - s) * d]; };
const mul = (a: number[], b: number[]) => [a[3]! * b[0]! + a[0]! * b[3]! + a[1]! * b[2]! - a[2]! * b[1]!, a[3]! * b[1]! - a[0]! * b[2]! + a[1]! * b[3]! + a[2]! * b[0]!, a[3]! * b[2]! + a[0]! * b[1]! - a[1]! * b[0]! + a[2]! * b[3]!, a[3]! * b[3]! - a[0]! * b[0]! - a[1]! * b[1]! - a[2]! * b[2]!];
const spin = (q: number[], v: Vec): Vec => { const [x, y, z, w] = q as [number, number, number, number], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };

/** Writes one creature into block `c`, standing on the ground at (x, z), turned to the left by about `face` radians. */
export function put(b: Float64Array, c: number, g: Genome, land: Float64Array, x = 0, z = 0, face = 0, grip = 1, pitch = 0): void {
  const o = c * B.SIZE, { whole: w, legs } = shape(g), h = 1 / (60 * SUB); b.fill(0, o, o + B.SIZE);
  let nb = 0, nj = 0, nc = 0, mass = 0;
  const body = (half: Vec, r: number, density: number, q: number[], at: Vec) => {
    const k = o + B.BODIES + nb * B.BODY, l = 2 * Math.sqrt(half[0] * half[0] + half[1] * half[1] + half[2] * half[2]), m = density * Math.PI * r * r * (l + 4 / 3 * r), a = l + 2 * r, along = 0.45 * m * r * r, across = m * (a * a / 13 + r * r / 4);
    mass += m; b.set(at, k); b.set(q, k + B.Q); b[k + B.IM] = 1 / m; for (let i = 0; i < 3; i++) b[k + B.II + i] = 1 / (Math.abs(half[i]!) > 1e-9 ? along : l < 1e-9 ? 0.4 * m * r * r : across);
    b.set(half, k + B.HALF); b[k + B.RAD] = r; return nb++;
  };
  /** `stiff` and `damp` per axis; 0 stiffness locks the axis. */
  const joint = (a: number, kid: number, la: Vec, lb: Vec, want: Vec, stiff: Vec, damp: Vec, power: Vec, lo: Vec, hi: Vec) => {
    const k = o + B.JOINTS + nj * B.JOINT; b[k] = a; b[k + 1] = kid; b.set(la, k + B.LA); b.set(lb, k + B.LB); b.set(want, k + B.WANT); b.set(lo, k + B.LO); b.set(hi, k + B.HI);
    for (let i = 0; i < 3; i++) { const s = stiff[i]!, d = damp[i]!; b[k + B.GAM + i] = s ? 1 / (h * (d + h * s)) : 0; b[k + B.BET + i] = s ? s / (d + h * s) : 20; b[k + B.MAX + i] = power[i]! * h; } return nj++;
  };
  const touch = (at: number, l: Vec, r: number, foot: number, mu: number) => { const k = o + B.CONTACTS + nc * B.CONTACT; b[k] = at; b.set(l, k + 1); b[k + B.CR] = r; b[k + B.MU] = mu; b[k + B.FOOT] = foot; return nc++; };
  const place = (parent: number, la: Vec, lb: Vec, want: Vec): [number[], Vec] => { const k = o + B.BODIES + parent * B.BODY, pq = [...b.subarray(k + 3, k + 7)], q = mul(pq, turn(want)), a = spin(pq, la), d = spin(q, lb); return [q, [b[k]! + a[0] - d[0], b[k + 1]! + a[1] - d[1], b[k + 2]! + a[2] - d[2]]]; };
  const half = w.long / 2, trunk = body([half, 0, 0], w.fat, 500, mul(turn([0, face, 0]), turn([0, 0, pitch])), [x, 0, z]);
  // Hide on the belly, flanks and back, so that a fallen animal lies on the ground.
  for (const s of [-1, 1]) { touch(trunk, [s * half, -w.fat * 0.25, 0], w.fat * 0.85, 0, 0.8); touch(trunk, [0, w.fat * 0.2, s * w.fat * 0.2], w.fat * 0.8, 0, 0.8); }
  { const n = w.neck, r = w.head, lb: Vec = [-n, -0.02, 0], la: Vec = [half + w.fat * 0.3, w.fat * 0.55, 0], [q, at] = place(trunk, la, lb, [0, 0, w.rise]), head = body([0, 0, 0], r, 500, q, at);
    joint(trunk, head, la, lb, [0, 0, w.rise], [60, 60, 60], [4, 4, 4], [25, 25, 25], [-0.6, -0.9, -0.6], [0.6, 0.9, 1.4]); touch(head, [0, 0, 0], r, 0, 0.6); }
  { const n = w.tail / 2, la: Vec = [-half - w.fat * 0.7, w.fat * 0.3, 0], lb: Vec = [n, 0, 0], [q, at] = place(trunk, la, lb, [0, 0, 0.3]), tail = body([n, 0, 0], 0.028, 600, q, at); joint(trunk, tail, la, lb, [0, 0, 0.3], [2, 2, 2], [0.15, 0.15, 0.15], [3, 3, 3], [-0.9, -0.9, -1], [0.9, 0.9, 1]); }
  legs.forEach((l, p) => {
    const bend = -g.plan.bend[p]!, spot = g.plan.pairs === 1 ? 0 : (0.5 - p / (g.plan.pairs - 1)) * w.long * 0.95, hx = spot + l.at * (g.plan.pairs === 1 ? 0.3 : 0.16);
    // Thicker legs are stronger and heavier, as in real animals.
    const power = MUSCLE * l.thick * l.thick * l.thick, kp = power * 2.6, kd = kp * 0.055, rl = l.thick * 0.72;
    for (const s of [-1, 1]) {
      const la: Vec = [hx, -w.fat * 0.45, s * w.fat * w.wide * 0.8], top: Vec = [0, l.upper / 2, 0], want: Vec = [s * -0.06, 0, l.lean - bend * l.crouch * 0.5], [q, at] = place(trunk, la, top, want), thigh = body([0, l.upper / 2, 0], l.thick, 900, q, at);
      const hip = joint(trunk, thigh, la, top, want, [kp, 0, kp], [kd, 0, kd], [power, 0, power], [-0.7, 0, -1.3], [0.7, 0, 1.3]);
      const lb: Vec = [0, l.lower / 2, 0], under: Vec = [0, -l.upper / 2, 0], kw: Vec = [0, 0, bend * l.crouch], [q2, at2] = place(thigh, under, lb, kw), shin = body([0, l.lower / 2, 0], rl, 800, q2, at2);
      const knee = joint(thigh, shin, under, lb, kw, [0, 0, kp], [0, 0, kd], [0, 0, power], [0, 0, bend > 0 ? 0 : -2.3], [0, 0, bend > 0 ? 2.3 : 0]);
      touch(thigh, under, l.thick, 0, 0.8);
      const c0 = nc; touch(shin, [0, -l.lower / 2, 0], l.foot, 1, GRIP * grip); if (g.plan.pairs === 1) { touch(shin, [0.13, -l.lower / 2 + 0.05, s * 0.03], l.foot * 0.8, 1, GRIP * grip); touch(shin, [-0.07, -l.lower / 2, 0], l.foot * 0.8, 1, GRIP * grip); }
      const i = p * 2 + (s > 0 ? 1 : 0), k = o + B.LEGS + i * B.LEG, when = l.when + (s > 0 ? l.apart : 0);
      b.set([s, p, when - Math.floor(when), hip, knee, c0, nc - c0, 0, want[2], kw[2], -0.06, 0.8, 0.9, 0.35], k);
    }
    for (let i = 0; i < weights(g.plan); i++) b[o + B.BRAIN + p * B.PAIR + (i < (B.OUTPUTS + g.plan.hidden) * B.INPUTS ? i : B.OUTPUTS * B.INPUTS + B.MAX_HIDDEN * B.INPUTS + i - (B.OUTPUTS + g.plan.hidden) * B.INPUTS)] = g.x[brainAt(g.plan, p) + i]!;
  });
  if (pitch === 0 && legs.length > 1) {
    // Legs of different lengths: tip the back so that the first and last feet stand on level ground.
    const foot = (i: number) => { const k = o + B.BODIES + b[o + B.JOINTS + b[o + B.LEGS + i * B.LEG + B.KNEE]! * B.JOINT + 1]! * B.BODY, l = legs[i >> 1]!, v = spin([...b.subarray(k + 3, k + 7)], [0, -l.lower / 2, 0]); return [v[0] + b[k]!, v[1] + b[k + 1]! - l.foot, v[2] + b[k + 2]!] as Vec; }, f = foot(0), r = foot(legs.length * 2 - 2), flat = Math.sqrt((f[0] - r[0]) * (f[0] - r[0]) + (f[2] - r[2]) * (f[2] - r[2]));
    return put(b, c, g, land, x, z, face, grip, Math.max(-0.5, Math.min(0.5, (r[1] - f[1]) / flat)) || 1e-9);
  }
  b[o + B.NB] = nb; b[o + B.NJ] = nj; b[o + B.NC] = nc; b[o + B.NL] = legs.length * 2; b[o + B.RATE] = w.rate; b[o + B.HIDDEN] = g.plan.hidden; b[o + B.DIRX] = 1; b[o + B.CAP] = 1.3; b[o + B.MASS] = mass; b[o + B.LIMP] = 1;
  let lift = -1e9;
  for (let i = 0; i < nc; i++) { const k = o + B.CONTACTS + i * B.CONTACT, q = o + B.BODIES + b[k]! * B.BODY, v = spin([...b.subarray(q + 3, q + 7)], [b[k + 1]!, b[k + 2]!, b[k + 3]!]), up = height(land, b[q]! + v[0], b[q + 2]! + v[2]) + b[k + B.CR]! - b[q + 1]! - v[1]; if (up > lift) lift = up; }
  for (let i = 0; i < nb; i++) b[o + B.BODIES + i * B.BODY + 1]! += lift + 0.005;
}
