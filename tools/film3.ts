// Film strips of trained creatures as bare bones, to judge how they walk. bun tools/film3.ts out.png a.json b.json ... [shove=2]
// Each row: 14 pictures, a tenth of a second apart, from the side; then the view from the front.
import * as B from "../src/3d/body.ts"; import { put, type Genome } from "../src/3d/genome.ts"; import { land, height } from "../src/3d/land.ts"; import { GRAVITY, SUB } from "../src/3d/rules.ts"; import { shove } from "../src/3d/race.ts";
const args = process.argv.slice(2), push = +(args.find(a => a.startsWith("shove="))?.slice(6) ?? 0), at = +(args.find(a => a.startsWith("at="))?.slice(3) ?? 4), gap = +(args.find(a => a.startsWith("gap="))?.slice(4) ?? 6), [out, ...files] = args.filter(a => !a.includes("=")) as [string, ...string[]], ground = land(3, 0.3, 0.06), W = 130, H = 130;
let svg = ""; const turn = (b: Float64Array, k: number, v: number[]) => { const [x, y, z, w] = [b[k + 3]!, b[k + 4]!, b[k + 5]!, b[k + 6]!], a = 2 * (y * v[2]! - z * v[1]!), c = 2 * (z * v[0]! - x * v[2]!), d = 2 * (x * v[1]! - y * v[0]!); return [v[0]! + w * a + y * d - z * c, v[1]! + w * c + z * a - x * d, v[2]! + w * d + x * c - y * a]; };
for (const [row, file] of files.entries()) {
  const j = JSON.parse(await Bun.file(file).text()), g: Genome = { plan: j.plan, x: Float64Array.from(j.x), family: 0 }, b = new Float64Array(B.SIZE); put(b, 0, g, ground, 5, 5);
  const go = (n: number) => B.run(b, ground, 0, 1, n * SUB, SUB, GRAVITY, 0); go(30 + at * 60); if (push) { shove(b, 0, push); }
  for (let f = 0; f < 14; f++) {
    for (const front of [false, true]) {
      if (front && f % 2) continue; const ox = front ? 14 * W + f / 2 * W : f * W, oy = row * H * 1.0, cx = b[B.BODIES]!, cz = b[B.BODIES + 2]!, gy = height(ground, cx, cz), s = 105, X = (p: number[]) => ox + W / 2 + (front ? -(p[2]! - cz) : p[0]! - cx) * s, Y = (p: number[]) => oy + H - 14 - (p[1]! - gy) * s;
      const order = [...Array(b[B.NB]!).keys()].sort((a, c) => { const z = (i: number) => b[B.BODIES + i * B.BODY + (front ? 0 : 2)]!; return z(a) - z(c); });
      let pts = ""; for (let q = -8; q <= 8; q++) { const p = front ? [cx, height(ground, cx, cz - q / 10), cz - q / 10] : [cx + q / 10, height(ground, cx + q / 10, cz), cz]; pts += `${X(p).toFixed(1)},${Y(p).toFixed(1)} `; } svg += `<svg x="${ox}" y="${oy}" width="${W - 2}" height="${H - 2}" viewBox="${ox} ${oy} ${W - 2} ${H - 2}"><rect x="${ox}" y="${oy}" width="${W}" height="${H}" fill="${front ? "#eef" : "#f4f1ea"}"/><polyline points="${pts}" fill="none" stroke="#333"/>`;
      for (const i of order) { const k = B.BODIES + i * B.BODY, h = turn(b, k, [b[k + B.HALF]!, b[k + B.HALF + 1]!, b[k + B.HALF + 2]!]), p = [b[k]! - h[0]!, b[k + 1]! - h[1]!, b[k + 2]! - h[2]!], q = [b[k]! + h[0]!, b[k + 1]! + h[1]!, b[k + 2]! + h[2]!], right = i > 2 && i % 4 >= 1 && (i - 3) % 4 >= 2; svg += `<line x1="${X(p).toFixed(1)}" y1="${Y(p).toFixed(1)}" x2="${(X(q) + 0.01).toFixed(1)}" y2="${Y(q).toFixed(1)}" stroke="${i === 0 ? "#b98" : i < 3 ? "#a87" : right ? "#d33" : "#36a"}" stroke-width="${b[k + B.RAD]! * 2 * s}" stroke-linecap="round" opacity="0.9"/>`; }
      for (let l = 0; l < b[B.NL]!; l++) { const c = B.CONTACTS + b[B.LEGS + l * B.LEG + B.C0]! * B.CONTACT, k = B.BODIES + b[c]! * B.BODY, h = turn(b, k, [b[c + 1]!, b[c + 2]!, b[c + 3]!]), p = [b[k]! + h[0]!, b[k + 1]! + h[1]!, b[k + 2]! + h[2]!]; svg += `<circle cx="${X(p).toFixed(1)}" cy="${Y(p).toFixed(1)}" r="${b[c + B.CR]! * s}" fill="${b[B.LEGS + l * B.LEG + B.TOUCH] ? "#111" : "#fff"}" stroke="#111"/>`; }
      svg += `<text x="${ox + 4}" y="${oy + 12}" font-size="10" font-family="sans-serif">${(cx - 5).toFixed(1)} m</text></svg>`;
    }
    go(gap);
  }
  svg += `<text x="4" y="${row * H + 24}" font-size="10" font-family="sans-serif" fill="#900">${file.split("/").pop()}</text>`;
}
const w = 21 * W, h = files.length * H; await Bun.write("council/lab/film3.html", `<body style="margin:0"><svg width="${w}" height="${h}">${svg}</svg>`);
// Chrome is driven from Node: under Bun on Windows it never answers.
await Bun.spawn(["node", "tools/still.mjs", "council/lab/film3.html", out, String(w), String(h)], { stdout: "inherit", stderr: "inherit" }).exited;
