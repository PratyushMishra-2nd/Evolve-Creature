// Races the Blood engine against the TypeScript one on the jobs the game gives them. The same file runs in Node and in Bun.
// The order changes every round and each number is the middle one, because the computer is rarely quiet. Results must match on every bit.
import { readFileSync } from "node:fs"; import { cpus } from "node:os";
import { print, ts, wasm, type Run } from "../src/engine.ts"; import { RACE, first, lay, next, race, rank, rules } from "../src/evolve.ts"; import { WORLDS } from "../src/worlds.ts"; import type { Genome } from "../src/genome.ts";
const blood = await wasm(readFileSync("src/body.wasm")), engines: [string, Run][] = [["Blood", blood], ["TypeScript", ts]], who = (process.versions as any).bun ? `Bun ${(process.versions as any).bun}` : `Node ${process.versions.node}`, w = WORLDS[0]!;
let herd: Genome[] = first(1); for (let g = 1; g <= 20; g++) herd = next(1, g, herd, rank(race(blood, herd, w))).herd;
const jobs: [string, number, () => { herd: ReturnType<typeof lay>; frames: number; stop: boolean; land: Float64Array }][] = [
  ["One generation: 400 races of 15 s", 9, () => ({ herd: lay(herd, w), frames: RACE, stop: true, land: w.land })],
  ["The same on hills", 9, () => ({ herd: lay(herd, WORLDS[1]!), frames: RACE, stop: true, land: WORLDS[1]!.land })],
  ["One frame of the live herd", 400, () => { const h = lay(herd, w); blood(h, w.land, 0, h.count, 200, rules(w), false); return { herd: h, frames: 1, stop: false, land: w.land }; }],
];
console.log(`\n${who}, ${cpus()[0]!.model.trim()}. Milliseconds, middle of many runs.\n\n| Job | Blood | TypeScript | Blood is |\n| --- | --- | --- | --- |`);
for (const [what, rounds, make] of jobs) {
  const times: number[][] = [[], []], start = make();
  for (let k = -2; k < rounds; k++) { const seen: string[] = []; for (let i = 0; i < 2; i++) { const e = (i + k + 2) % 2, h = { ...start.herd, body: start.herd.body.slice() }, t = performance.now(); engines[e]![1](h, start.land, 0, h.count, start.frames, rules(w), start.stop); if (k >= 0) times[e]!.push(performance.now() - t); if (k <= 0) seen.push(print(h.body)); } if (seen.length && seen[0] !== seen[1]) throw new Error(`The engines disagree: ${what}`); }
  const [a, b] = times.map(t => t.sort((x, y) => x - y)[t.length >> 1]!) as [number, number]; console.log(`| ${what} | ${a.toFixed(a < 10 ? 2 : 0)} | ${b.toFixed(b < 10 ? 2 : 0)} | ${b > a ? `${(b / a).toFixed(2)} times faster` : `${(a / b).toFixed(2)} times slower`} |`);
}
