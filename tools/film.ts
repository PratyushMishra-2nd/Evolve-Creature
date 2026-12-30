// A film strip of champions, for checking looks: bun tools/film.ts, then open council/lab/film.html
const out = await Bun.build({ entrypoints: ["tools/film-page.ts"], target: "browser" }); const js = await out.outputs[0]!.text();
const files = process.argv.slice(2), champs = await Promise.all(files.map(f => Bun.file(f).json()));
await Bun.write("council/lab/film.html", `<body style="margin:0;background:#ffc53d"><canvas></canvas><script>window.CHAMPS=${JSON.stringify(champs)}</script><script type="module">${js}</script>`);
export {};
