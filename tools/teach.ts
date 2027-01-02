// Teaches families to walk with the same code the game will use, then examines them on 32 starts they never saw.
// bun tools/teach.ts seeds generations workers folder
import { Family, HILLS, type Racer } from "../src/3d/evolve.ts"; import { calm, type Report, type Trial } from "../src/3d/race.ts"; import { random, mix } from "../src/genome.ts"; import { pool } from "./teach-pool.ts";
const [seeds = "1", gens = "120", workers = "8", dir = "council/lab"] = process.argv.slice(2), p = pool(+workers), plan = { pairs: 2, bend: [-1, 1], hidden: 0 }, go: Racer = (g, t) => p.go(g, t, HILLS);
for (const seed of seeds.split(",").map(Number)) {
  const f = new Family(seed, plan), t0 = performance.now(), secs = () => ((performance.now() - t0) / 1000).toFixed(0); await f.found(go); await Bun.write(`${dir}/first-${seed}.json`, JSON.stringify({ plan, family: seed, first: true, x: [...f.best.x] })); if (!+gens) continue;
  while (f.gen < +gens) { await f.next(go); if (f.gen % 30 === 0) { const [r] = await p.go([f.best], { ...calm, x: 5, z: 5 }, HILLS); console.log(`seed ${seed} generation ${f.gen} ${secs()} s: ${r!.dist.toFixed(1)} m in ${(r!.live / 60).toFixed(1)} s, steps ${r!.steps.join("/")}, width ${f.width.toFixed(2)}`); } }
  const learned = secs(), exam = async (v: number) => { const out: Report[] = []; for (let k = 0; k < 32; k++) { const r = random(mix(999, k, 5)), t: Trial = { ...calm, x: r.between(0, 60), z: r.between(0, 60), face: r.between(-0.2, 0.2), shove: k % 2 ? v : -v, when: 150 + k * 3 }; out.push((await p.go([f.best], t, [77, 0.5, 0.08]))[0]!); } const a = (q: (r: Report) => number) => out.reduce((s, r) => s + q(r), 0) / 32; return `up ${out.filter(r => !r.fell).length}/32, ${a(r => r.dist).toFixed(1)} m, slide ${(a(r => r.slide / 4 / Math.max(0.5, r.dist)) * 100).toFixed(0)}%`; };
  console.log(`EXAM seed ${seed}, ${gens} generations in ${learned} s. No push: ${await exam(0)}. Push 1.5 m/s: ${await exam(1.5)}. Push 2.5 m/s: ${await exam(2.5)}`);
  await Bun.write(`${dir}/walker-${seed}.json`, JSON.stringify({ plan, family: seed, x: [...f.best.x] }));
}
p.close();
