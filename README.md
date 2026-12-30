<div align="center">

# Evolve a Creature

**400 blobs with muscles. None of them can walk. Watch them learn.**

The physics is written in [Blood](https://github.com/anomalyco/blood). Everything runs in one HTML file.

<img src="docs/walk.webp" width="900" alt="Generation 1 stumbles two and a half metres and faints. Then generation 69 strides past 15 metres, over the bones of earlier champions">

### [▶ Play it in your browser](https://pratyushmishra-2nd.github.io/Evolve-Creature/)

Best on a laptop. Nothing to install.

</div>

Nobody tells them how to walk. The ones that get the farthest have children, the children are a little different, and the race starts again. In this run, generation 1 falls over after 2.5 metres. By generation 69, the record is 24.8.

Every creature that breaks the record is buried where it fell. So the ground fills up with the bones of champions, and today's best walks right over them.

## Then wake the dead

<img src="docs/dead.webp" width="900" alt="Ten past champions race again under the ground, one above the other. The older ones faint early and the newest goes farthest">

Press **Wake the dead** and the champions get up and race again, each in its own layer of soil. Every one of them stops on its own bones, because the replay is exact.

## Take them to the moon

| | |
| --- | --- |
| <img src="docs/moon.webp" width="440" alt="Creatures bound across the moon with long floating leaps"> | <img src="docs/maker.webp" width="440" alt="The creature maker, with handles on each part of an orange creature and sliders beside it"> |
| **Five grounds.** Meadow, hills, steps, ice and the moon. Move the same herd and watch it struggle, then adapt | **Make your own.** Drag the parts, add a leg, shuffle the muscles, then let it into the herd |

## What to press

| Press | What happens |
| --- | --- |
| nothing | the first ten generations play by themselves |
| **Next surprise** | it evolves until something happens: a big record, a new leading family, or 40 quiet generations |
| **Wake the dead** | up to 12 past champions run again |
| **Ground** | takes the herd to another world |
| any creature | slows it down and shows its muscles working |
| **More** | skip 10 generations, make a creature, share one as a code, or type a seed |

The same seed always grows the same creatures, so you can send a friend a number and they meet the same families.

## Build it yourself

You need [Bun](https://bun.sh).

```sh
git clone https://github.com/PratyushMishra-2nd/Evolve-Creature.git
cd Evolve-Creature
bun install
bun run build
```

Then open `dist/index.html`. It is one file of about 190 KB, and it needs no internet.

## Why Blood

One generation is 400 bodies, each racing for 15 seconds. That is 360,000 body steps, and every step is split into smaller ones so that muscles, bones and feet behave. All of it is 150 lines of Blood, compiled to a 9 KB WebAssembly file.

The same physics is also written in TypeScript. **The two agree on every bit**, on all five grounds, and the tests prove it.

| Milliseconds, lower is better | Node: Blood | Node: TypeScript | Bun: Blood | Bun: TypeScript |
| --- | --- | --- | --- | --- |
| One generation, 400 races, one core | 230 | 391 | 300 | 224 |
| The same on hills | 232 | 359 | 301 | 227 |
| One frame of the live herd | 1.15 | 1.63 | 1.49 | 1.16 |

**Honest result:** Blood is 1.4 to 1.7 times faster in Node, which has the same JavaScript engine as Chrome. In Bun, TypeScript wins by about 1.3 times.

<sub>Measured on an Intel i7-14650HX laptop, the middle of three full runs. Try it with `bun run bench`.</sub>

### What it looks like

This real code is a foot on the ground. It is pushed out of the soil, and it grips until the slip is stronger than the grip:

```rust
if push > 0.0 {
    x = x + nx * push
    y = y + ny * push
    let slip = (x - px) * ny - (y - py) * nx
    let most = push * b[n + 8]
    let halt: f64 = if slip > most { most } else { if slip < -most { -most } else { slip } }
    x = x - ny * halt
    y = y + nx * halt
    b[n + 9] = push
    if i == 0 { hit = true }
}
```

`i == 0` is the head. If the head touches the ground, the creature faints. All of it is in [`blood/body.blood`](blood/body.blood).

## Rules of the race

A race lasts 15 seconds. The distance stops counting when a creature faints, which happens when:

- its head touches the ground or drops below the middle of its body;
- its body comes within 40 cm of the ground;
- no foot has touched the ground for a fifth of a second, as in race walking. The moon has no such limit.

Without the last two rules the winners crawl and leap instead of walking. We tried. [`council/7-decision.md`](council/7-decision.md) has the comparison.

## What the tests prove

- The same seed gives the same creatures, however many workers share the job and whichever engine runs it.
- Later generations walk farther: over 25 generations the champion more than doubles its distance, on three seeds.
- Blood and TypeScript agree on every bit.
- What you see live is exactly what was scored, and champions stop on their own bones.

## Known limits

- **Feet slide**, about half a metre for each metre walked. More grip fixed part of it, but the creatures then walked only 60 to 80% as far. Punishing it bred creatures that lunge and faint. So it stays.
- Late in a run one family often takes over, so the leaders look alike.
- Made for a laptop. It fits a phone screen, but it has not been tried on a real phone, in Firefox or in Safari.

## Work on it

| Command | What it does |
| --- | --- |
| `bun run build` | makes `dist/index.html` |
| `bun test` | proves the promises above |
| `bun run bench` | measures speed in Node, then in Bun |
| `bash tools/blood.sh` | checks, tests and builds the physics, in WSL Ubuntu |
| `bun tools/gait.ts now 1,2,3 5,50` | films the champions of chosen generations, to judge how they walk |
| `node tools/monkey.mjs 1` | presses random buttons in hidden Chrome, then replays the run and compares it |

The compiled `.wasm` is committed, so you only need Blood to change the physics.

| Where | What |
| --- | --- |
| `blood/body.blood`, `src/body.ts` | the same physics twice |
| `src/evolve.ts`, `src/life.ts` | breeding, records and replays |
| `src/main.ts` | runs the show |
| `src/stage.ts`, `src/draw.ts`, `src/crowd.ts` | drawing |
| `council/` | the design reports, the critics and the decisions |

Changing the physics, the muscle limits or the race length changes how every saved creature walks.

## Credits

Letters: [Bagel Fat One](https://fonts.google.com/specimen/Bagel+Fat+One) and [Schibsted Grotesk](https://fonts.google.com/specimen/Schibsted+Grotesk), both SIL Open Font License.
