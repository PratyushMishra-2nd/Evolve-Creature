// How a family learns. A family is one middle animal and a width for each of its numbers: how much children differ there.
// Every generation is a crowd of children in opposite pairs. The middle moves to the average of the better half, and the
// widths grow where change helped (this is the "separable CMA-ES" method). Same seed, same family, however many workers
// share the races: only + - * / and sqrt are used, so every browser agrees.
import { birth, genes, pace, type Genome, type Plan } from "./genome.ts";
import { calm, score, type Report, type Trial } from "./race.ts";
import { mix, random, type Random } from "../genome.ts";

export const CROWD = 400, HILLS = [3, 0.3, 0.06] as const;
export type Racer = (herd: Genome[], t: Trial) => Promise<Report[]>;
/** Every generation starts somewhere else, turned a little, and often gets a push from the side, so a fixed rhythm is not enough.
 *  Pushes grow up to `hard` metres a second over the first 150 generations. */
export function trial(seed: number, gen: number, hard = 2.4): Trial {
  const r = random(mix(seed, gen, 77)), x = r.between(0, 60), z = r.between(0, 60), face = r.between(-0.3, 0.3), hit = r.next() < 0.75, most = hard * Math.min(1, 0.4 + gen / 250);
  return { ...calm, x, z, face, shove: hit ? r.between(0.4, 1) * most * (r.next() < 0.5 ? -1 : 1) : 0, when: 60 + r.below(260) };
}
const order = (s: number[]) => s.map((_, i) => i).sort((a, b) => s[b]! - s[a]! || a - b);
export class Family {
  gen = 0; best!: Genome; width = 0.25; private readonly r: Random; private readonly n: number; private readonly step: Float64Array;
  private readonly spread: Float64Array; private readonly path: Float64Array; private readonly trail: Float64Array; private fade = 1; private readonly w: number[]; private readonly k;
  constructor(readonly seed: number, readonly plan: Plan, readonly crowd = CROWD) {
    const n = this.n = genes(plan); this.r = random(seed * 7919); this.step = pace(plan); this.spread = new Float64Array(n).fill(1); this.path = new Float64Array(n); this.trail = new Float64Array(n);
    const half = crowd >> 1, w = Array.from({ length: half }, (_, i) => (half - i) * (half - i)), all = w.reduce((a, b) => a + b, 0); this.w = w.map(v => v / all);
    const me = 1 / this.w.reduce((a, b) => a + b * b, 0), cs = (me + 2) / (n + me + 5), c1 = 2 / ((n + 1.3) * (n + 1.3) + me) * (n + 2) / 3;
    this.k = { me, cs, ds: 1 + cs + 2 * Math.max(0, Math.sqrt((me - 1) / (n + 1)) - 1), cc: (4 + me / n) / (n + 4 + 2 * me / n), c1, cm: Math.min(1 - c1, 2 * (me - 2 + 1 / me) / ((n + 2) * (n + 2) + me) * (n + 2) / 3), usual: Math.sqrt(n) * (1 - 1 / (4 * n)) };
  }
  /** Strangers race first, twice as many as a generation, and the best one founds the family. */
  async found(go: Racer): Promise<void> {
    const t = trial(this.seed, 0), all = Array.from({ length: this.crowd * 2 }, (_, i) => birth(this.r, this.plan, i)), s = (await go(all, t)).map(r => score(r, t)), g = all[order(s)[0]!]!;
    this.best = { ...g, x: g.x.slice() };
  }
  /** One generation. `best` is the new middle. Returns the children with their scores and places. */
  async next(go: Racer): Promise<{ herd: Genome[]; order: number[]; scores: number[] }> {
    const t = trial(this.seed, ++this.gen), { n, crowd, step, spread, path, trail, w, width } = this, { me, cs, ds, cc, c1, cm, usual } = this.k, z: Float64Array[] = [], m = this.best.x.slice(), sd = spread.map(Math.sqrt);
    for (let i = 0; i < crowd; i++) z.push(i % 2 ? z[i - 1]!.map(v => -v) : Float64Array.from({ length: n }, () => this.r.bell()));
    const herd = z.map(v => ({ ...this.best, x: m.map((a, j) => a + width * step[j]! * sd[j]! * v[j]!) })), scores = (await go(herd, t)).map(r => score(r, t)), o = order(scores), way = new Float64Array(n), wide = new Float64Array(n);
    w.forEach((a, i) => { const v = z[o[i]!]!; for (let j = 0; j < n; j++) { way[j]! += a * v[j]!; wide[j]! += a * v[j]! * v[j]!; } });
    let long = 0; for (let j = 0; j < n; j++) { path[j] = (1 - cs) * path[j]! + Math.sqrt(cs * (2 - cs) * me) * way[j]!; long += path[j]! * path[j]!; }
    long = Math.sqrt(long); this.fade *= (1 - cs) * (1 - cs); const sure = long / Math.sqrt(1 - this.fade) / usual < 1.4 + 2 / (n + 1) ? 1 : 0;
    for (let j = 0; j < n; j++) { const y = sd[j]! * way[j]!; m[j]! += width * step[j]! * y; trail[j] = (1 - cc) * trail[j]! + sure * Math.sqrt(cc * (2 - cc) * me) * y; spread[j] = (1 - c1 - cm) * spread[j]! + c1 * trail[j]! * trail[j]! + cm * spread[j]! * wide[j]!; }
    const e = Math.max(-0.3, Math.min(0.3, cs / ds * (long / usual - 1))); this.width = Math.max(0.03, Math.min(0.5, width * (1 + e + e * e / 2)));
    this.best = { ...this.best, x: m }; return { herd, order: o, scores };
  }
}
