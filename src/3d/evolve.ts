// How a family learns. One animal is its middle; each generation is a crowd of children around it, in opposite pairs.
// The middle then moves towards the children that walked best. Same seed, same family, however many workers share the races.
import { birth, genes, pace, type Genome, type Plan } from "./genome.ts";
import { calm, score, type Report, type Trial } from "./race.ts";
import { mix, random, type Random } from "../genome.ts";

export const CROWD = 400, HILLS = [3, 0.3, 0.06] as const;
export type Racer = (herd: Genome[], t: Trial) => Promise<Report[]>;
/** Every generation starts somewhere else, turned a little, and often gets a push from the side, so a fixed rhythm is not enough. */
export function trial(seed: number, gen: number): Trial {
  const r = random(mix(seed, gen, 77)), x = r.between(0, 60), z = r.between(0, 60), face = r.between(-0.3, 0.3), hit = r.next() < 0.6;
  return { ...calm, x, z, face, shove: hit ? r.between(-1.6, 1.6) : 0, when: 60 + r.below(300) };
}
const order = (s: number[]) => s.map((_, i) => i).sort((a, b) => s[b]! - s[a]! || a - b);
export class Family {
  gen = 0; best!: Genome; private readonly r: Random; private readonly n: number; private readonly step: Float64Array; private readonly drift: Float64Array; private readonly size: Float64Array; private width = 0.25; private a = 1; private b = 1;
  constructor(readonly seed: number, readonly plan: Plan, readonly crowd = CROWD) { this.r = random(seed * 7919); this.n = genes(plan); this.step = pace(plan); this.drift = new Float64Array(this.n); this.size = new Float64Array(this.n); }
  /** Strangers race first, twice as many as a generation, and the best one founds the family. */
  async found(go: Racer): Promise<void> {
    const t = trial(this.seed, 0), all = Array.from({ length: this.crowd * 2 }, (_, i) => birth(this.r, this.plan, i)), s = (await go(all, t)).map(r => score(r, t));
    const g = all[order(s)[0]!]!; this.best = { ...g, x: g.x.slice() };
  }
  /** One generation. `best` is the new middle. Returns the children and their places, first to last. */
  async next(go: Racer): Promise<{ herd: Genome[]; order: number[]; scores: number[] }> {
    const g = ++this.gen, { n, crowd, step } = this, t = trial(this.seed, g), z: Float64Array[] = [], m = this.best.x.slice();
    for (let i = 0; i < crowd; i++) z.push(i % 2 ? z[i - 1]!.map(v => -v) : Float64Array.from({ length: n }, () => this.r.bell()));
    const herd = z.map(v => ({ ...this.best, x: m.map((a, j) => a + this.width * step[j]! * v[j]!) })), scores = (await go(herd, t)).map(r => score(r, t)), o = order(scores), way = new Float64Array(n);
    o.forEach((i, rank) => { const u = 0.5 - rank / (crowd - 1), v = z[i]!; for (let j = 0; j < n; j++) way[j]! += u * v[j]!; });
    this.a *= 0.9; this.b *= 0.99;
    for (let j = 0; j < n; j++) { const q = way[j]! / crowd / 0.08; this.drift[j] = 0.9 * this.drift[j]! + 0.1 * q; this.size[j] = 0.99 * this.size[j]! + 0.01 * q * q; m[j]! += 0.06 * step[j]! * this.drift[j]! / (1 - this.a) / (Math.sqrt(this.size[j]! / (1 - this.b)) + 1e-8); }
    this.width = Math.max(0.08, this.width * 0.995); this.best = { ...this.best, x: m }; return { herd, order: o, scores };
  }
}
