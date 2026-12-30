import { expect, test } from "bun:test"; import { readFileSync } from "node:fs";
import * as B from "../src/body.ts"; import { print, ts, wasm } from "../src/engine.ts"; import { MUTATION, RACE, first, lay, race, rules } from "../src/evolve.ts"; import { mix, mutate, random } from "../src/genome.ts"; import { read, write } from "../src/code.ts"; import { WORLDS } from "../src/worlds.ts";
const blood = await wasm(readFileSync("src/body.wasm"));
const herd = first(3, 60).map((g, i) => { const r = random(mix(9, 1, i)); for (let k = 0; k < i % 12; k++) g = mutate(r, g, { ...MUTATION, shape: 0.8 }); return g; });
test("Blood and TypeScript agree on every bit, on every ground", () => { for (const w of WORLDS) { const a = lay(herd, w), b = lay(herd, w); ts(a, w.land, 0, a.count, RACE, rules(w), false); blood(b, w.land, 0, b.count, RACE, rules(w), false); expect(print(b.body)).toBe(print(a.body)); expect(a.body.every(Number.isFinite)).toBe(true); } }, 60000);
test("a race seen live, frame by frame, ends where the hidden race does", () => { const w = WORLDS[1]!, all = race(blood, herd, w), h = lay(herd, w); for (let f = 0; f < RACE; f++) blood(h, w.land, 0, h.count, 1, rules(w), false); all.forEach((s, i) => expect(h.body[i * B.SIZE + B.SCORE]!).toBe(s)); }, 60000);
test("limp creatures gain no energy", () => {
  const w = { ...WORLDS[0]!, drag: 0 }, h = lay(herd, w), b = h.body; for (let i = 0; i < h.count; i++) for (let l = 0; l < B.MAX_LINKS; l++) b[i * B.SIZE + B.LINKS_AT + l * B.LINK + B.AMP] = 0;
  const energy = (c: number) => { let s = 0; for (let i = 0; i < h.wire[c * B.WIRE]!; i++) { const k = c * B.SIZE + B.HEAD + i * B.NODE; s += (0.5 * (b[k + B.VX]! ** 2 + b[k + B.VY]! ** 2) + 9.81 * b[k + B.Y]!) / b[k + B.W]!; } return s; };
  for (let c = 0; c < h.count; c++) for (let i = 0; i < h.wire[c * B.WIRE]!; i++) { const k = c * B.SIZE + B.HEAD + i * B.NODE; b[k + B.Y]! += 1; b[k + B.VX] = 2; }
  const start = Array.from({ length: h.count }, (_, c) => energy(c)); blood(h, w.land, 0, h.count, 600, { ...rules(w), headRule: 0 }, false); start.forEach((e, c) => expect(energy(c)).toBeLessThan(e));
});
test("a creature survives being written down", () => { const w = WORLDS[0]!; for (const g of herd) { const back = read(write(g))!; expect(back).toEqual(g); } expect(race(blood, herd.map(g => read(write(g))!), w)).toEqual(race(blood, herd, w)); for (const bad of ["", "B", "hello", write(herd[0]!) + "A", write(herd[0]!).slice(1), "_".repeat(200)]) expect(read(bad)).toBeNull(); });
