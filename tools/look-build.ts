// Puts one animal and its meadow into a single page, dist/look.html, which opens with a double click.
// The first animal is council/lab/champion.json if it exists; the others only stand.
import { mkdir } from "node:fs/promises";
import * as B from "../src/3d/body.ts";
import { birth, brainAt, put, type Genome } from "../src/3d/genome.ts";
import { land } from "../src/3d/land.ts";
import { GRAVITY, SUB } from "../src/3d/rules.ts";
import { random } from "../src/genome.ts";
const ground = land(5, 0.25, 0), block = new Float64Array(B.SIZE);
/** An animal whose muscles only hold it up. */
function stander(pairs: number, seed: number, family: number): Genome { const bend = pairs === 1 ? [-1] : pairs === 2 ? [-1, 1] : [-1, 1, 1], g = birth(random(seed * 7 + pairs), { pairs, bend, hidden: 0 }, family); g.x.fill(0, brainAt(g.plan, 0)); return g; }
// With names of trained animals, it makes dist/play.html with only those: bun tools/look-build.ts a.json b.json
const list: (Genome & { first?: boolean })[] = [], given = process.argv.slice(2), to = given.length ? "dist/play.html" : "dist/look.html";
for (const path of given.length ? given : ["council/lab/champion.json"]) if (await Bun.file(path).exists()) { const c = await Bun.file(path).json(); list.push({ plan: c.plan, x: Float64Array.from(c.x), family: c.family ?? 0, first: !!c.first }); }
if (!given.length) for (const [pairs, seed, family] of [[2, 9, 0], [2, 11, 2], [3, 5, 8], [2, 6, 1], [2, 4, 5], [3, 10, 6], [2, 7, 3], [2, 1, 7], [2, 10, 4], [3, 6, 9], [1, 3, 3]] as const) list.push(stander(pairs, seed, family));
const walks = list.map(g => { put(block, 0, g, ground); B.run(block, ground, 0, 1, 600 * SUB, SUB, GRAVITY, 1); return block[B.FELL] === 0; }); console.log("stays up for ten seconds:", walks.join(" "));
const out = await Bun.build({ entrypoints: ["src/3d/look.ts"], target: "browser", format: "esm", minify: true, define: { ANIMALS: JSON.stringify(JSON.stringify(list.map(g => ({ plan: g.plan, x: [...g.x], family: g.family, first: g.first })))) } });
if (!out.success) throw new AggregateError(out.logs, "build failed");
const js = (await out.outputs[0]!.text()).replaceAll("</script", "<\\/script"), html = (await Bun.file("src/3d/look.html").text()).replace("<script>/*SCRIPT*/", () => `<script type="module">${js}`);
await mkdir("dist", { recursive: true }); await Bun.write(to, html); console.log(`${to} ${(html.length / 1024).toFixed(0)} KB`);
