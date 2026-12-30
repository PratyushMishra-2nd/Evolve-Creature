// Presses random buttons in the real page, then replays the run from its seed and log and compares every creature.
import { chromium } from "playwright-core"; import { pathToFileURL } from "node:url"; import { resolve } from "node:path";
let n = Number(process.argv[2] ?? 1); const dice = k => (n = n * 48271 % 2147483647) % k, b = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--use-angle=d3d11"] }), p = await b.newPage({ viewport: { width: 1200, height: 800 } }); let errors = 0;
p.on("pageerror", e => { errors++; console.log("ERROR", e.message, e.stack?.slice(0, 300)); }); await p.goto(pathToFileURL(resolve("dist/index.html")).href + "#seed=" + n);
for (let i = 0; i < 160; i++) {
  await p.evaluate(k => { const all = [...document.querySelectorAll("button")].filter(b => b.offsetParent && !b.disabled); all[k % all.length]?.click(); }, dice(9973)); if (dice(4) === 0) await p.mouse.click(dice(1200), dice(700)); if (dice(5) === 0) await p.mouse.wheel(0, dice(2) ? 300 : -300); if (dice(6) === 0) await p.keyboard.press(["Escape", "ArrowRight", "Enter"][dice(3)]); await p.waitForTimeout(dice(500));
}
await p.evaluate(async () => { document.querySelectorAll("[data-make=cancel]").forEach(b => b.click()); const g = document.querySelector("#go"); if (g.textContent === "Stop here") g.click(); await new Promise(r => setTimeout(r, 1500)); await evolve.idle; });
console.log(await p.evaluate(async () => { const a = evolve.life.save(), l = evolve.life, b = (await evolve.replay()).save(); return { same: a === b, gen: l.gen, deeds: l.log.length, world: l.world.id, best: l.best?.score }; }), "errors", errors); await b.close(); process.exit(errors ? 1 : 0);
