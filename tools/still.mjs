// One picture of a local page in hidden Chrome. node tools/still.mjs page.html out.png width height
import { chromium } from "playwright-core"; import { resolve } from "node:path"; import { pathToFileURL } from "node:url";
const [, , page, out, w, h] = process.argv, b = await chromium.launch({ channel: "chrome", headless: true });
try { const p = await b.newPage({ viewport: { width: +w, height: +h } }); await p.goto(pathToFileURL(resolve(page)).href); await p.screenshot({ path: out }); } finally { await b.close(); }
