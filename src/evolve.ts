// One generation after another. Racing can be split between workers; breeding depends only on the seed and the scores.
import * as B from "./body.ts";
import type { Run } from "./engine.ts";
import { birth, mix, mutate, pack, random, type Genome } from "./genome.ts";
import type { World } from "./worlds.ts";
/** Changing SUBSTEPS or RACE would change how every saved creature walks. */
export const SUBSTEPS = 8, REST = 60, RACE = 960;
export const HERD = 400, ELITE = 4, PARENTS = 80, PER_FAMILY = 20, MUTATION = { rate: 0.15, size: 0.2, shape: 0.4 };
export const rules = (w: World): B.Rules => ({ substeps: SUBSTEPS, gravity: w.gravity, drag: w.drag, headRule: 1, air: w.air, belly: w.belly });
export const lay = (g: Genome[], w: World) => pack(g, w.land, SUBSTEPS, w.grip);
/** How far each creature walks in one race, in metres. */
export function race(run: Run, genomes: Genome[], w: World): number[] { const h = lay(genomes, w); run(h, w.land, 0, h.count, RACE, rules(w), true); return genomes.map((_, i) => h.body[i * B.SIZE + B.SCORE]!); }
/** Places from first to last. Ties go to the lower number, so the order never depends on a browser's sort. */
export const rank = (scores: ArrayLike<number>): number[] => Array.from(scores, (_, i) => i).sort((a, b) => scores[b]! - scores[a]! || a - b);
export const first = (seed: number, count = HERD): Genome[] => Array.from({ length: count }, (_, i) => birth(random(mix(seed, 0, i)), i));
/** The next generation. When the herd is stuck, a tenth of it are newcomers and changes are bigger. No family may fill more than a quarter of the parents, so several ways of walking stay alive. */
export function next(seed: number, gen: number, herd: Genome[], order: number[], stuck = false): { herd: Genome[]; parents: number[] } {
  const seen = new Map<number, number>(), pool: number[] = [];
  for (const i of order) { const f = herd[i]!.family, n = seen.get(f) ?? 0; if (n < PER_FAMILY && pool.length < PARENTS) { pool.push(i); seen.set(f, n + 1); } }
  const parents = herd.map((_, i) => i < ELITE ? pool[i]! : -1);
  return { herd: herd.map((_, i) => { if (i < ELITE) return herd[pool[i]!]!; const r = random(mix(seed, gen, i)); if (stuck && i >= herd.length - herd.length / 10) return birth(r, (gen * 7 + i) % 400); const p = pool[r.below(pool.length)]!; parents[i] = p; return mutate(r, herd[p]!, stuck ? { ...MUTATION, size: 0.3 } : MUTATION); }), parents };
}
