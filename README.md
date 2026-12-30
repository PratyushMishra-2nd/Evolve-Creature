# Evolve a creature

Blobs with muscles learn to walk, 400 per generation. The physics is written in [Blood](https://github.com/anomalyco/blood) and
compiled to WebAssembly.

**Open it:** double-click `dist/index.html`. It is one file and needs no internet.

## What to do
- Watch. The first ten generations play by themselves.
- **Next surprise** evolves until something happens: a record beaten by 10%, a new leading family, or 40 quiet generations.
- **Wake the dead** makes every past champion run again. Each one stops on its own bones.
- **Ground** moves the same herd to hills, steps, ice or the moon.
- Click a creature to slow it down and see its muscles work. Scroll down to dig.
- **More** has skip 10, make your own creature, creature codes, and the seed.

## Work on it
| Command | What it does |
| --- | --- |
| `bash tools/blood.sh` | Checks, tests and builds the physics in WSL Ubuntu |
| `bun run build` | Makes `dist/index.html` |
| `bun test` | Proves the promises below |
| `bun run bench` | Measures speed in Node, then in Bun |
| `node tools/monkey.mjs 1` | Presses random buttons in hidden Chrome, then replays the run and compares it |

## What the tests prove
- The same seed gives the same creatures, however many workers share the job and whichever engine runs it.
- Later generations walk farther: over 25 generations the champion more than doubles its distance, on three seeds.
- Blood and TypeScript agree on every bit, on all five grounds.
- What you see live is exactly what was scored, and champions stop on their own bones.

## Speed
Milliseconds, middle of many runs, on an i7-14650HX that was busy with other work.

| Job | Node: Blood | Node: TypeScript | Bun: Blood | Bun: TypeScript |
| --- | --- | --- | --- | --- |
| One generation, 400 races of 15 s, one core | 575 | 981 | 568 | 471 |
| The same on hills | 500 | 752 | 576 | 488 |
| One frame of the live herd | 0.84 | 1.14 | 0.94 | 0.80 |

Blood is 1.4 to 1.7 times faster in Node, which has the same JavaScript engine as Chrome. In Bun, TypeScript is about 1.2 times faster.

## Where things are
`blood/body.blood` and `src/body.ts` are the same physics twice. `src/evolve.ts` breeds, `src/life.ts` keeps records and replays,
`src/main.ts` runs the show, `src/stage.ts`, `src/draw.ts` and `src/crowd.ts` draw. `council/` holds the design reports and decisions.

Changing the physics, the muscle limits or the race length changes how every saved creature walks.
