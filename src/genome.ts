// Creatures as plain data: how they are born, how children differ, and how they are laid out for the physics.
// Every random number is a whole number first, and nothing here uses sin, exp, log or pow, so every browser agrees.
import * as B from "./body.ts";
import { ramp } from "./worlds.ts";

/** A round part. Places are in metres, with the body's middle near (0, 1) and the front to the right. */
export interface Part { x: number; y: number; r: number }
/** How one muscle pulls: how far (share of its length), when in the beat, and for how much of the beat. */
export interface Pull { amp: number; phase: number; duty: number }
/** A foot, or a tail tip, held by two muscles from torso parts `a` and `b`. */
export interface Limb extends Part { grip: number; a: number; b: number; pa: Pull; pb: Pull }
export interface Genome { family: number; hue: number; mark: number; rate: number; torso: Part[]; head: Part; legs: Limb[]; tail: Limb | null }

export function random(seed: number) {
  let s = seed | 0;
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, below: (n: number) => Math.floor(next() * n), between: (a: number, b: number) => a + (b - a) * next(), bell: () => (next() + next() + next() + next() - 2) * 1.7320508075688772 };
}
export type Random = ReturnType<typeof random>;
/** One seed out of three numbers, so each child has its own stream whatever order the workers finish in. */
export function mix(a: number, b: number, c: number) { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) ^ Math.imul(c + 0x165667b1, 0x297a2d39); return (h ^ (h >>> 13)) | 0; }

/** What a body may be. The council's report on cheats (council/2-speed.md) explains the muscle and grip limits. */
export const LIMITS: { -readonly [k in "amp" | "force" | "muscle" | "bone" | "heavy" | "belly"]: number } & Record<"rate" | "grip" | "legs" | "torso", readonly [number, number]> = { belly: 2, amp: 0.25, rate: [0.4, 1.2], grip: [0.5, 1.2], legs: [2, 4], torso: [3, 4], force: 6, muscle: 1e-4, bone: 2e-6, heavy: 100 };
type Box = readonly [xLo: number, xHi: number, yLo: number, yHi: number, rLo: number, rHi: number];
const TORSO: Box = [-0.6, 0.6, 1.15, 1.6, 0.13, 0.22], HEAD: Box = [0.2, 1, 1.6, 2.2, 0.14, 0.2], FOOT: Box = [-0.6, 0.6, 0, 0.1, 0.09, 0.14], TAIL: Box = [-1.4, -0.7, 1.1, 1.9, 0.07, 0.11];
export const BOXES = { torso: TORSO, head: HEAD, foot: FOOT, tail: TAIL };
const clamp = (v: number, lo: number, hi: number) => v < lo ? lo : v > hi ? hi : v;
/** Keeps numbers short, so a creature fits in a small code and comes back exactly the same. */
const tidy = (v: number) => Math.round(v * 4096) / 4096;
const part = (r: Random, b: Box): Part => ({ x: tidy(r.between(b[0], b[1])), y: tidy(r.between(b[2], b[3])), r: tidy(r.between(b[4], b[5])) });
const pull = (r: Random): Pull => ({ amp: tidy(r.between(0.05, LIMITS.amp)), phase: tidy(r.next()), duty: tidy(r.between(0.25, 0.75)) });
function limb(r: Random, box: Box, torso: number): Limb { const a = r.below(torso), b = (a + 1 + r.below(torso - 1)) % torso; return { ...part(r, box), grip: tidy(r.between(LIMITS.grip[0], LIMITS.grip[1])), a, b, pa: pull(r), pb: pull(r) }; }

export function birth(r: Random, family: number): Genome {
  const n = LIMITS.torso[0] + r.below(2), torso = Array.from({ length: n }, () => part(r, TORSO));
  return { family, hue: tidy(r.next()), mark: r.below(4096), rate: tidy(r.between(LIMITS.rate[0], LIMITS.rate[1])), torso, head: part(r, HEAD), legs: Array.from({ length: 2 + r.below(3) }, () => limb(r, FOOT, n)), tail: r.next() < 0.4 ? limb(r, TAIL, n) : null };
}
export const copy = (g: Genome): Genome => structuredClone(g);

/** `rate` is the chance that each number changes, `size` how far as a share of its range, `shape` the chance of a new body plan. */
export interface Mutation { rate: number; size: number; shape: number }
export function mutate(r: Random, parent: Genome, m: Mutation): Genome {
  const g = copy(parent), move = (v: number, lo: number, hi: number) => r.next() < m.rate ? tidy(clamp(v + r.bell() * m.size * (hi - lo), lo, hi)) : v;
  const turn = (v: number, by: number) => { if (r.next() >= m.rate) return v; v += r.bell() * by; return tidy(v - Math.floor(v)) % 1; };
  const nudge = (p: Part, b: Box) => { p.x = move(p.x, b[0], b[1]); p.y = move(p.y, b[2], b[3]); p.r = move(p.r, b[4], b[5]); };
  const flex = (p: Pull) => { p.amp = move(p.amp, 0, LIMITS.amp); p.phase = turn(p.phase, m.size); p.duty = move(p.duty, 0.2, 0.8); };
  const limbs = (l: Limb, b: Box) => { nudge(l, b); l.grip = move(l.grip, LIMITS.grip[0], LIMITS.grip[1]); flex(l.pa); flex(l.pb); };
  for (const p of g.torso) nudge(p, TORSO);
  nudge(g.head, HEAD); for (const l of g.legs) limbs(l, FOOT); if (g.tail) limbs(g.tail, TAIL);
  g.rate = move(g.rate, LIMITS.rate[0], LIMITS.rate[1]); if (r.next() < m.rate) g.mark = r.below(4096);
  if (r.next() < m.shape) {
    const what = r.below(6), n = g.torso.length;
    if (what === 0 && g.legs.length < LIMITS.legs[1]) { // a new leg is a copy of an old one, moved and out of step
      const l = structuredClone(g.legs[r.below(g.legs.length)]!), late = r.next(), later = (p: Pull) => { const v = p.phase + late; p.phase = tidy(v - Math.floor(v)) % 1; };
      l.x = tidy(clamp(l.x + r.between(-0.8, 0.8), FOOT[0], FOOT[1])); later(l.pa); later(l.pb); g.legs.push(l);
    }
    if (what === 1 && g.legs.length > LIMITS.legs[0]) g.legs.splice(r.below(g.legs.length), 1);
    if (what === 2) { const i = r.below(g.legs.length), l = g.legs[i]!, fresh = limb(r, FOOT, n); l.a = fresh.a; l.b = fresh.b; }
    if (what === 3) g.tail = g.tail ? null : limb(r, TAIL, n);
    if (what === 4) g.legs[r.below(g.legs.length)] = limb(r, FOOT, n);
    if (what === 5) {
      if (n < LIMITS.torso[1]) g.torso.push(part(r, TORSO));
      else { const gone = r.below(n); g.torso.splice(gone, 1); for (const l of g.tail ? [...g.legs, g.tail] : g.legs) { if (l.a > gone) l.a--; else if (l.a === gone) l.a = 0; if (l.b > gone) l.b--; else if (l.b === gone) l.b = 0; if (l.a === l.b) l.b = (l.a + 1) % (n - 1); } }
    }
  }
  return g;
}

/** The same creature as parts and links. Order: head, torso, legs, tail. Bones have no pull. */
export interface Link { a: number; b: number; pull: Pull | null }
export function build(g: Genome): { parts: (Part & { grip: number })[]; links: Link[] } {
  const t = g.torso.length, limbs = g.tail ? [...g.legs, g.tail] : g.legs, links: Link[] = [];
  for (let i = 0; i < t; i++) for (let j = i + 1; j < t; j++) links.push({ a: 1 + i, b: 1 + j, pull: null });
  const near = g.torso.map((p, i) => ({ i, d: (p.x - g.head.x) * (p.x - g.head.x) + (p.y - g.head.y) * (p.y - g.head.y) })).sort((p, q) => p.d - q.d || p.i - q.i);
  for (const { i } of near.slice(0, 2)) links.push({ a: 0, b: 1 + i, pull: null });
  limbs.forEach((l, i) => { links.push({ a: 1 + l.a, b: 1 + t + i, pull: l.pa }, { a: 1 + l.b, b: 1 + t + i, pull: l.pb }); });
  return { parts: [{ ...g.head, grip: 0.8 }, ...g.torso.map(p => ({ ...p, grip: LIMITS.belly })), ...limbs.map(({ x, y, r, grip }) => ({ x, y, r, grip }))], links };
}

export interface Herd { body: Float64Array; wire: Uint8Array; count: number }
export const START = 10;
/** Lays creatures out for the physics, each standing on the ground at the start line. */
export function pack(genomes: Genome[], land: Float64Array, substeps: number, grip = 1): Herd {
  const body = new Float64Array(genomes.length * B.SIZE), wire = new Uint8Array(genomes.length * B.WIRE), h2 = 1 / (3600 * substeps * substeps);
  genomes.forEach((g, c) => {
    const { parts, links } = build(g), o = c * B.SIZE, w = c * B.WIRE; wire[w] = parts.length; wire[w + 1] = links.length; body[o + B.RATE] = g.rate; body[o + B.FOOT] = 1 + g.torso.length; body[o + B.FEET] = g.legs.length;
    if (parts.length > B.MAX_NODES || links.length > B.MAX_LINKS) throw new Error("This body has too many parts");
    let lift = -1e9;
    for (const p of parts) { const v = ramp(land, START + p.x) + p.r - p.y; if (v > lift) lift = v; }
    const inv = parts.map(p => 1 / (LIMITS.heavy * p.r * p.r)), weight = parts.reduce((s, p) => s + LIMITS.heavy * p.r * p.r, 0) * 9.81, muscles = links.filter(l => l.pull).length;
    parts.forEach((p, i) => { const k = o + B.HEAD + i * B.NODE; body[k + B.X] = START + p.x; body[k + B.Y] = p.y + lift; body[k + B.W] = inv[i]!; body[k + B.R] = p.r; body[k + B.GRIP] = p.grip * grip; });
    links.forEach((l, i) => {
      const k = o + B.LINKS_AT + i * B.LINK, a = parts[l.a]!, b = parts[l.b]!, duty = l.pull?.duty ?? 0.5; wire[w + 2 + i * 2] = l.a; wire[w + 3 + i * 2] = l.b;
      // Always the true distance: bones that cannot fit together would make energy out of nothing.
      body[k + B.REST] = Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); body[k + B.AMP] = l.pull?.amp ?? 0; body[k + B.PHASE] = l.pull?.phase ?? 0; body[k + B.DUTY] = duty; body[k + B.ON] = 1 / duty; body[k + B.OFF] = 1 / (1 - duty);
      body[k + B.GAIN] = 1 / (inv[l.a]! + inv[l.b]! + (l.pull ? LIMITS.muscle : LIMITS.bone) / h2); body[k + B.CAP] = l.pull ? LIMITS.force * weight / muscles * h2 : 1e9;
    });
  });
  return { body, wire, count: genomes.length };
}
