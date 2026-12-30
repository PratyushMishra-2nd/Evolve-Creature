// Puts everything into one page, dist/index.html, which opens with a double click.
import { mkdir } from "node:fs/promises";
const base = async (path: string) => Buffer.from(await Bun.file(path).arrayBuffer()).toString("base64"), wasm = JSON.stringify(await base("src/body.wasm")), page = await Bun.file("src/index.html").text();
const pack = async (path: string, define: Record<string, string>) => { const out = await Bun.build({ entrypoints: [path], target: "browser", format: "esm", minify: true, define }); if (!out.success) throw new AggregateError(out.logs, "build failed"); return (await out.outputs[0]!.text()).replaceAll("</script", "<\\/script"); };
const worker = await pack("src/worker.ts", { BODY_WASM: wasm, WORKER: '""' }), js = await pack("src/main.ts", { BODY_WASM: wasm, WORKER: JSON.stringify(worker) });
const font = async (family: string, weight: string, path: string) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${await base(`node_modules/${path}`)}) format("woff2")}`;
const fonts = await font("Bagel Fat One", "400", "@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2") + await font("Schibsted Grotesk Variable", "400 900", "@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2");
await mkdir("dist", { recursive: true });
const html = page.replace("/*FONT*/", () => fonts).replace("<script>/*SCRIPT*/", () => `<script type="module">${js}`); await Bun.write("dist/index.html", html); console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
export {};
