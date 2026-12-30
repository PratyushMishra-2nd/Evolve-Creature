# Speed: the physics method, its cheats, and its cost

**Keep the drafted XPBD method, in scalar f64 with 8 substeps. Skip SIMD. Spend the effort on workers and on the limits below, which decide whether you get walkers or cheats.**

Results are *measured* in `council/lab/speed/` (script named) unless marked otherwise. The machine was noisy. No browser was tested, Firefox included.

## Does it learn? Yes
Champion's distance in metres (`bun learn.ts 3 50 '{}' <ground>`, 400 creatures, 15 s race):

| Ground | Gen 0 | 10 | 25 | 50 |
|---|---|---|---|---|
| Flat, 3 seeds | 3 to 4 | 12 to 15 | 26 to 36 | 46 to 59 |
| Bumpy meadow, 2 | 3 to 4 | 11 to 19 | 29 to 30 | 42 to 49 |
| Hills, 2 | 3 to 4 | 12 to 13 | 30 to 32 | 42 to 56 |
| Steps, 2 | 2 | 8 to 11 | 21 | 30 to 31 |

Most gaits are bounding runs, airborne 20 to 70% of the time, not true walks.

On fixed ground the champion never gets worse, because elites are kept and races repeat exactly. Test the champion: the herd's middle wobbles.

## Cheats and fixes

| Cheat | Evidence | Fix |
|---|---|---|
| **Perpetual motion:** bones whose lengths cannot fit together | Limp bodies gained up to 177% energy; one moved 7.6 m in 5 s (`energy.ts clash`) | Take rest lengths only from node positions, never clamp them. Gain is then at most 0.16% |
| Skating | With grip down to 0.05, one champion slid 1.02 m per metre travelled | Grip 0.5 to 1.2 (slide 0.14 to 0.34) |
| Buzzing | With a 10 Hz limit, beats rose to 4.2 Hz | 0.4 to 1.2 Hz; evolution sits at the limit |
| Flying | Strong, fast muscles: airborne 90% | All muscles share 2 body weights of force; length change up to 25% |
| Crawling on the face | Without a head rule, one champion in 3 held its head at 36% of starting height | Race ends when the head touches the ground |
| Falling over for distance | Not measured | Muscles sleep for 1 s; distance counts from there |

Make air drag per second, not per substep.

## Substeps: 8
At generation 50 on flat ground, 4 substeps gave 54 to 57 m, 8 gave 46 to 59 and 16 gave 52 to 61, so coarse steps are not being farmed for distance.

Champions are specialists: replayed at 64 substeps, some keep about 90% of their distance and others fall early. Fix the count for good, because changing it breaks saved creatures.

## Speed
Milliseconds for one 15 s race (`run.sh bench.ts`: 8 substeps, on average 7 nodes and 9.5 links):

| | TypeScript | Blood |
|---|---|---|
| Node 22 | 1.79 | **1.19** |
| Bun 1.3 | **1.26** | 1.41 |

Blood is 1.5 times faster in Node, which shares Chrome's engine, and about 10% slower than TypeScript in Bun. The README should say both.

- The same sums in C (clang -O3) were no faster than Blood, so its safety checks cost nothing visible.
- One live frame of 400 creatures in Node takes 0.52 ms in Blood and 0.86 in TypeScript (`live.ts`).
- One generation in Node takes 387 ms on 1 thread, 202 on 2 and 111 on 4. Skip 100 should take about 11 s on 4 threads (calculated, not timed).

## SIMD: no
- **f64x2, two creatures with different wiring:** bit-identical, but only 9 to 11% faster. Gathering scattered nodes eats the gain.
- **f32x4, link solver only:** 1.6 times faster than scalar f64 in Bun, 1.8 in Node. A full engine would gain less, and in Node the `fround` TypeScript copy takes 27 ns per link against 8 for Blood f64.

## Identical results
TypeScript and Blood, in Node and Bun, gave the same bytes in 12 mixes of ground and substeps (`match.ts`), and the same herd after 12 generations (`same.ts`). Rules:

1. Only `+ - * /`, `sqrt`, `floor` and comparisons, in breeding too. `sin`, `exp`, `log`, `pow` and `hypot` all differed between Node and Bun; `sqrt` matched.
2. Never create NaN, whose bits may vary: add 1e-12 inside the square root.
3. Range-check before float to integer. Blood saturates; JavaScript's `|0` wraps.
4. Clamp with `<` and `>`; `min` and `max` can treat -0 and NaN differently.
5. No fused multiply-add. Time is a whole tick count times h.
6. Seed each child from (seed, generation, slot) and break ties by slot, so worker order cannot matter.

## Breeding
Median champion at generation 50, 6 seeds (`schemes.ts`):

| Scheme | Metres |
|---|---|
| Top 20%, small changes (0.1) | 34 |
| Tournament of 3, small changes | 35 |
| Family cap, small changes | 46 |
| No cap, bigger changes (0.2) | 50 |
| Family cap, bigger changes | 53 |
| **Same, body plan changes 40%** | **55** |

The last three are within noise. The cap's clear benefit is variety: without it one family owns the herd by generation 20; with it 4 or 5 survive.

Over 100 generations, 16 runs ended between 39 and 78 m. Progress slows after about 60, with typical droughts of 17 to 36 generations.

## Use these numbers
400 creatures; 4 elites; parents from the top 80, at most 20 per family. Each number changes with chance 0.15, by about 0.2 of its range; the body plan with chance 0.4. 5 to 10 nodes, radius 8 to 20 cm, mass 100 r². Compliance: bones 2e-6, muscles 1e-4. Drag 0.1 per second.

Reuse `body.ts`, `body.blood`, `genome.ts`, `evolve.ts` and `engine.ts`.
