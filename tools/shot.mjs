// Takes a picture of a local page in hidden Chrome: node tools/shot.mjs <file.html> <out.png> [width] [height] [wait ms]
import { chromium } from "playwright-core"; import { pathToFileURL } from "node:url"; import { resolve } from "node:path";
const [page, out, w = 1440, h = 900, wait = 500] = process.argv.slice(2), b = await chromium.launch({ channel: "chrome", headless: true }), p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on("pageerror", e => console.log("ERROR", e.message)); p.on("console", m => console.log(m.text())); await p.goto(pathToFileURL(resolve(page)).href); await p.waitForTimeout(+wait); await p.screenshot({ path: out }); await b.close();
