// One run of the game: the herd, the records of every world, and a log that can replay all of it.
import * as B from "./body.ts";
import { ts, type Run } from "./engine.ts";
import { HERD, RACE, first, lay, next, rank, rules } from "./evolve.ts";
import { mix, mutate, random, type Genome } from "./genome.ts";
import { read, write } from "./code.ts";
import { world, type World } from "./worlds.ts";

/** A champion that beat every earlier one in its world. `gen` counts from 1. */
export interface Record { gen: number; genome: Genome; score: number }
export interface Result { gen: number; world: World; herd: Genome[]; order: number[]; scores: ArrayLike<number>; record: Record | null; leader: number }
/** What the player did, and before which generation. With the seed, this is the whole run. */
export type Deed = [gen: number, what: "world" | "guest", value: string];
export type Racer = (herd: Genome[], w: World) => Promise<ArrayLike<number>>;
/** Generations without a record before newcomers arrive, and how many of them come. */
export const STUCK = 12, NEW = 40;

export class Life {
  gen = 1; world: World; herd: Genome[]; records: { [world: string]: Record[] } = {}; log: Deed[] = []; quiet = 0;
  constructor(readonly seed: number, at = "meadow") { this.world = world(at); this.herd = first(seed); if (at !== "meadow") this.log.push([1, "world", at]); }
  get history(): Record[] { return this.records[this.world.id] ??= []; }
  get best(): Record | null { return this.history.at(-1) ?? null; }
  /** Moves the herd somewhere else. A world's old champion rejoins, so its record is never out of reach. */
  move(id: string) { if (id === this.world.id) return; this.log.push([this.gen, "world", id]); this.world = world(id); this.quiet = 0; if (this.best) this.herd = [...this.herd.slice(0, -1), this.best.genome]; }
  /** Lets a creature from outside in, with a family of its own. */
  guest(g: Genome) { this.log.push([this.gen, "guest", write(g)]); const r = random(mix(this.seed, this.gen, -1)); this.herd = [...this.herd.slice(0, -NEW), g, ...Array.from({ length: NEW - 1 }, () => mutate(r, g, { rate: 0.1, size: 0.08, shape: 0 }))]; }
  async step(racer: Racer): Promise<Result> {
    const { gen, world: w, herd } = this, scores = await racer(herd, w), order = rank(scores), top = order[0]!, score = scores[top]!, record = !this.best || score > this.best.score + 0.05 ? { gen, genome: herd[top]!, score } : null;
    if (record) this.history.push(record);
    this.quiet = record ? 0 : this.quiet + 1; this.herd = next(this.seed, gen, herd, order, this.quiet >= STUCK).herd; this.gen = gen + 1;
    return { gen, world: w, herd, order, scores, record, leader: herd[top]!.family };
  }
  save(): string { return JSON.stringify({ v: 2, seed: this.seed, gen: this.gen, world: this.world.id, quiet: this.quiet, log: this.log, herd: this.herd.map(write), records: Object.fromEntries(Object.entries(this.records).map(([k, r]) => [k, r.map(x => [x.gen, x.score, write(x.genome)])])) }); }
  static load(text: string): Life | null {
    try {
      const d = JSON.parse(text), life = new Life(d.seed), herd = d.herd.map(read) as (Genome | null)[]; if (d.v !== 2 || herd.length !== HERD || herd.some(g => !g) || !Number.isInteger(d.gen)) return null;
      life.herd = herd as Genome[]; life.gen = d.gen; life.world = world(d.world); life.quiet = d.quiet; life.log = d.log;
      for (const [k, list] of Object.entries(d.records) as [string, [number, number, string][]][]) life.records[k] = list.map(([gen, score, code]) => { const genome = read(code); if (!genome) throw 0; return { gen, score, genome }; });
      return life;
    } catch { return null; }
  }
  /** Plays a run again from its seed and log, up to the start of generation `gen`. */
  static async replay(seed: number, log: Deed[], gen: number, racer: Racer): Promise<Life> { const life = new Life(seed); for (let k = 0; ; ) { while (k < log.length && log[k]![0] === life.gen) { const [, what, v] = log[k++]!; if (what === "world") life.move(v); else { const g = read(v); if (g) life.guest(g); } } if (life.gen >= gen) return life; await life.step(racer); } }
}

/** Live creatures that keep their muscles until they faint or the bell rings, then flop. The distance never changes after that. */
export class Runners {
  readonly body: Float64Array; frame = 0; private limp: Uint8Array; /** 1 for those still walking when the bell rang. */ readonly made: Uint8Array; private readonly herd;
  constructor(readonly genomes: Genome[], readonly world: World, private readonly run: Run = ts) { this.herd = lay(genomes, world); this.body = this.herd.body; this.limp = new Uint8Array(genomes.length); this.made = new Uint8Array(genomes.length); }
  get done() { return this.frame >= RACE; }
  score(i: number) { return this.body[i * B.SIZE + B.SCORE]!; }
  out(i: number) { return this.body[i * B.SIZE + B.FELL] !== 0; }
  step(frames = 1) {
    for (let f = 0; f < frames; f++) {
      this.run(this.herd, this.world.land, 0, this.herd.count, 1, rules(this.world), false); this.frame++;
      for (let i = 0; i < this.genomes.length; i++) { const o = i * B.SIZE; if (this.frame === RACE && !this.body[o + B.FELL]) this.body[o + B.FELL] = this.made[i] = 1; if (this.limp[i] || !this.body[o + B.FELL]) continue; this.limp[i] = 1; for (let l = 0; l < B.MAX_LINKS; l++) { const k = o + B.LINKS_AT + l * B.LINK; if (this.body[k + B.AMP]! > 0) { this.body[k + B.AMP] = 0; this.body[k + B.CAP] = this.body[k + B.CAP]! * 0.12; } } }
    }
  }
}
/** How long a body gets to come to rest after the bell. Things fall slowly on the moon. */
export const flop = (w: World) => w.gravity < 5 ? 420 : 150;
/** Where a champion trod and how it came to lie. `body` is its last pose; footprints are [metres from the start, foot size]. */
export interface Story { body: Float64Array; prints: [number, number][]; rest: number }
export function story(r: Record, w: World, run: Run = ts): Story {
  const one = new Runners([r.genome], w, run), b = one.body, first = 1 + r.genome.torso.length, feet = r.genome.legs.length, down = Array(feet).fill(true), prints: [number, number][] = [];
  for (let f = 0; f < RACE + flop(w); f++) { one.step(); if (f < 60 || f >= RACE) continue; for (let i = 0; i < feet; i++) { const k = B.HEAD + (first + i) * B.NODE, on = b[k + B.PUSH]! > 0; if (on && !down[i]) prints.push([b[k]! - b[B.START]!, b[k + B.R]!]); down[i] = on; } }
  let x = 0; for (let i = 0; i < r.genome.torso.length; i++) x += b[B.HEAD + (1 + i) * B.NODE]! / r.genome.torso.length;
  return { body: b, prints, rest: x - b[B.START]! };
}
/** At most `most` champions that tell the story best: the first, the last, and those that gained the most ground between. */
export function pick(all: Record[], most: number): Record[] {
  if (all.length <= most) return all; const out = [all[0]!], last = all.at(-1)!, gap = (last.score - all[0]!.score) / (most - 1);
  for (const r of all) if (out.length < most - 1 && r !== last && r.score >= all[0]!.score + gap * out.length && last.score - r.score > gap * 0.3) out.push(r);
  return [...out, last];
}
