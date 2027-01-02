// Plays a page in hidden Chrome, throws the ball and takes pictures. node tools/play-shots.mjs page.html folder
import { chromium } from "playwright-core"; import { pathToFileURL } from "node:url"; import { resolve } from "node:path"; import { mkdirSync } from "node:fs";
const [, , page, dir] = process.argv; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--use-angle=d3d11", "--force_high_performance_gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on("pageerror", e => console.log("ERROR", e.message)); p.on("request", r => { if (/^https?:/.test(r.url())) console.log("REQUEST", r.url()); });
  await p.goto(pathToFileURL(resolve(page)).href); await p.waitForFunction(() => window.look?.done > 60, null, { timeout: 60000 });
  const state = () => p.evaluate(() => { const l = window.look, g = l.renderer.getContext(), e = g.getExtension("WEBGL_debug_renderer_info"); return { t: +(l.block[0] / 360).toFixed(1), x: +l.block[32].toFixed(2), fell: l.block[5], hits: l.toy.hits, frames: l.done, chip: g.getParameter(e.UNMASKED_RENDERER_WEBGL), text: document.getElementById("far").textContent }; });
  const snap = async n => { await p.screenshot({ path: `${dir}/${n}.png` }); console.log(n, JSON.stringify(await state())); };
  await p.waitForTimeout(3000); await snap("1-walking"); const a = await state(), t = Date.now(); await p.waitForTimeout(3000); const c = await state(); console.log("fps", ((c.frames - a.frames) / (Date.now() - t) * 1000).toFixed(0)); await snap("2-later");
  await p.click("#throw"); await p.waitForTimeout(230); await snap("3-ball-hits"); await p.waitForTimeout(1500); await snap("4-after-ball");
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(700); await p.click("#throw"); await p.waitForTimeout(1500); console.log("throw", i + 2, JSON.stringify(await state())); }
  await p.click("#next"); await p.waitForTimeout(3600); await snap("6-first-try"); await p.click("#next"); await p.waitForTimeout(4500);
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(2500); await snap("5-large");
} finally { await b.close(); }
