// How well do herds learn? bun tools/learn.ts <seeds> <generations> <world>
import { readFileSync } from "node:fs";
import * as B from "../src/body.ts";
import { ts, wasm } from "../src/engine.ts";
import { first, lay, next, race, RACE, rank, rules } from "../src/evolve.ts";
import type { Genome } from "../src/genome.ts";
import { LIMITS } from "../src/genome.ts";
import { world } from "../src/worlds.ts";
Object.assign(LIMITS, JSON.parse(process.env.L ?? '{}'));
const [seeds = "3", gens = "50", id = "meadow"] = process.argv.slice(2), w = world(id), run = process.env.TS ? ts : await wasm(readFileSync("src/body.wasm"));
function look(g: Genome) { const h = lay([g], w), b = h.body, n = h.wire[0]!; let belly = 0, air = 0, frames = 0, downs = 0, slide = 0; const on = Array(n).fill(false);
  for (let f = 0; f < RACE && !b[B.FELL]; f++) { run(h, w.land, 0, 1, 1, rules(w), true); if (f < 60) continue; frames++; let any = 0; for (let i = 0; i < n; i++) { const k = B.HEAD + i * B.NODE, d = b[k + B.PUSH]! > 0; if (d) { any++; slide += Math.abs(b[k + B.VX]!) / 60; if (!on[i]) downs++; } on[i] = d; } if (!any) air++; for (let i = 1; i <= g.torso.length; i++) if (b[B.HEAD + i * B.NODE + B.PUSH]! > 0) { belly++; break; } }
  return `belly ${(belly / frames * 100).toFixed(0)}% air ${(air / frames * 100).toFixed(0)}% steps/s ${(downs / frames * 60).toFixed(1)} slide/m ${(slide / b[B.SCORE]!).toFixed(2)} fell ${b[B.FELL]} legs ${g.legs.length} tail ${g.tail ? 1 : 0} torso ${g.torso.length} rate ${g.rate.toFixed(2)}`; }
for (let seed = 1; seed <= +seeds; seed++) { let herd = first(seed), line = ""; const t = performance.now();
  for (let gen = 0; ; gen++) { const s = race(run, herd, w), o = rank(s); if (gen % 10 === 0) line += `${gen}:${s[o[0]!]!.toFixed(1)}/${s[o[200]!]!.toFixed(1)}  `; if (gen === +gens) { console.log(`${process.env.L ?? ''} ${id} seed ${seed}  ${line}| families ${new Set(herd.map(g => g.family)).size} | ${look(herd[o[0]!]!)} | ${((performance.now() - t) / 1000).toFixed(0)}s`); await Bun.write(`dist/champ-${id}-${seed}${process.env.T ?? ''}.json`, JSON.stringify(herd[o[0]!])); break; } herd = next(seed, gen + 1, herd, o).herd; } }
