# Evolve a creature

Blobs with muscles learn to walk, 400 per generation. The physics is written in [Blood](https://github.com/anomalyco/blood) and
compiled to WebAssembly.

**Open it:** double-click `dist/index.html`. It is one file and needs no internet.

## What to do
- Watch. The first ten generations play by themselves.
- **Next surprise** evolves until something happens: a record beaten by 10%, a new leading family, or 40 quiet generations.
- **Wake the dead** makes the past champions run again, up to 12 of them. Each one stops on its own bones.
- **Ground** moves the same herd to hills, steps, ice or the moon.
- Click a creature to slow it down and see its muscles work. Scroll down to dig.
- **More** has skip 10, make your own creature, creature codes, and the seed.

## Rules of the race
A race lasts 15 seconds. The distance stops counting when a creature faints, which happens when:
- its head touches the ground or drops below the middle of its body;
- its body comes within 40 cm of the ground;
- no foot has touched the ground for a fifth of a second, as in race walking. The moon has no such limit.

Without the last two rules the winners crawl and leap instead of walking. `council/7-decision.md` has the comparison.

The leader starts on the line. The others line up behind it, so that they do not start in a heap, and each one's distance counts
from where it stood.

## Known limits
- Feet slide: added over all the feet, about half a metre for each metre walked. More grip cut that by 30 to 70%,
  but creatures then walked only 60 to 80% as far. Taking points off for sliding bred creatures that lunge
  and faint. So it stays as it is.
- Late in a run one family often takes over, so the leaders look alike.
- Not tested in Firefox, Safari or on a real phone.

## Work on it
| Command | What it does |
| --- | --- |
| `bash tools/blood.sh` | Checks, tests and builds the physics in WSL Ubuntu |
| `bun run build` | Makes `dist/index.html` |
| `bun test` | Proves the promises below |
| `bun run bench` | Measures speed in Node, then in Bun |
| `bun tools/gait.ts now 1,2,3 5,50` | Films the champions of chosen generations, to judge how they walk |
| `node tools/monkey.mjs 1` | Presses random buttons in hidden Chrome, then replays the run and compares it |

## What the tests prove
- The same seed gives the same creatures, however many workers share the job and whichever engine runs it.
- Later generations walk farther: over 25 generations the champion more than doubles its distance, on three seeds.
- Blood and TypeScript agree on every bit, on all five grounds.
- What you see live is exactly what was scored, and champions stop on their own bones.

## Speed
Milliseconds, middle of many runs, on an i7-14650HX. The middle of three full runs.

| Job | Node: Blood | Node: TypeScript | Bun: Blood | Bun: TypeScript |
| --- | --- | --- | --- | --- |
| One generation, 400 races of 15 s, one core | 230 | 391 | 300 | 224 |
| The same on hills | 232 | 359 | 301 | 227 |
| One frame of the live herd | 1.15 | 1.63 | 1.49 | 1.16 |

Blood is 1.4 to 1.7 times faster in Node, which has the same JavaScript engine as Chrome. In Bun, TypeScript is about 1.3 times faster.

## Where things are
`blood/body.blood` and `src/body.ts` are the same physics twice. `src/evolve.ts` breeds, `src/life.ts` keeps records and replays,
`src/main.ts` runs the show, `src/stage.ts`, `src/draw.ts` and `src/crowd.ts` draw. `council/` holds the design reports and decisions.

Changing the physics, the muscle limits or the race length changes how every saved creature walks.
