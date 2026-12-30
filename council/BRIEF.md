# Evolve a creature: council brief

## Goal
A browser app, one local HTML file: blobs with muscles learn to walk, hundreds per generation. Physics in Blood
(github.com/anomalyco/blood) compiled to WebAssembly, with a TypeScript copy that gives identical results. Built for fun,
not money: only the best version, everything that makes sense, and top-notch interface and experience.

## Fixed by the owner
Same seed gives the same creature. Later generations walk farther (proved by a test). Blood and TypeScript match. Speed is
measured in Node and Bun. The page opens locally. Nothing is published.

## The lead's draft (beat it or break it; write down your own idea before you read it)
- 2D side view. Creature = up to 10 round nodes (own size and grip) joined by up to 20 links (bones, or muscles that change
  length on a shared rhythm, each with amplitude, phase and duty), drawn as one gummy skin with eyes and visible muscles.
- XPBD physics in f64 using only + - * / sqrt and floor, about 8 substeps per 1/60 s, Coulomb friction, height-map ground.
- 400 per generation, 15 s race. The whole herd runs live on the main thread; "skip 1 / 10 / 100" evolves in workers.
- Colour is inherited, so you see one family take over. Worlds: meadow, hills, steps, ice, moon; switching mid-run forces adaptation.
- Signature: the soil under the track is the progress chart. Each generation is a layer, and its champion is a fossil lying at
  the distance it reached. Click a fossil to bring it back; race ancestors against descendants.
- Also: click a creature to see its anatomy and gait timing; draw your own creature and release it into the herd.

## Who reads your report
The lead, then critics who try to break it, then the owner, who likes bold ideas and plain words.

## What is here
- Windows 11, i7-14650HX, Bun 1.3, Node 22. Blood 0.0.28 and clang 21 in WSL Ubuntu (not the default distro):
  `MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu -e bash -lc '. ~/blood-env.sh; blood --version'`. `blood guide list` has the docs.
- Working Blood-in-browser example, read only: `C:\Users\Pratyush Mishra\kill-the-clock` (blood/, src/storm.ts, tools/bench.ts).
- WSL has about 7 GB in total, shared with another session. Keep builds modest. Benchmarks are noisy tonight: interleave and take medians.
- Do not touch `C:\Users\Pratyush Mishra\string-art`, WSL `~/string-art`, or its keep-awake task.

## How to work
- Prototype in your own folder only: `evolve-creature/council/lab/<name>/` and WSL `~/evolve-creature-lab/<name>/`.
- A hidden browser may be used only to test our own prototypes, not to visit other sites; use web search and fetch for those.
- No publishing, posting, messaging or pushing. Don't start agents of your own. Stop only processes you started.
- Mark each claim measured (give the command), sourced (link) or guess. Report under 900 words, in `council/<n>-<name>.md`.
