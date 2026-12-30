# 6. Critic: numbers and technical plan

**The method holds, but fix 1 to 4 before building on it.** Measured in `council/lab/critic/` (run with `bun`) unless marked. Breeding tests used 1 to 3 seeds.

1. **Step corners fire creatures into the air.** Only the ground under a node's centre is checked. Crossing into a ramp leaves the node suddenly deep in the ground, and the push out becomes speed.
   - A frictionless ball rolling at 3 m/s reached 24 m/s and 20 m high, 46 times its energy (`kick.ts`). Limp creatures gained up to 270%. `energy.ts` never tested steps; the other grounds are clean.
   - *Fix:* a touching node keeps no speed away from the ground (`bodyfix.ts`, two lines). The ball then gains nothing, limp bodies 0.2%, and flat scores don't change. Two step champions fell from 21 m to 17 and 15, but breeding with the fix reached 23 and 19 (`fixtest.ts`). Change Blood too; redo the steps table.

2. **The planned animal does not fit the engine.** Five torso nodes, head, tail and six feet make 13 nodes and about 23 links [arithmetic]. The limits are 10 and 20, unchecked: an 11th node overwrites the links [read].
   - *Fix:* raise the limits in both engines before any save exists, and make `pack` refuse oversize bodies.

3. **The upright rule stops somersaults, not belly-sliding.**
   - Free-wired champions made under 1 spin. With the lead's body plan, one of two champions had a non-foot on the ground 62% of the time. The other stood on its nose with its feet swung through its body (`animal.ts`, `look.ts`): nothing keeps a foot below the hips.
   - *Fix, not tested:* also faint when a torso node touches the ground, and keep feet on their side of the hips. Put this in both engines.

4. **Replays are exact only from the same start and for exactly 900 frames.** Starting 2 m further on turned 27.4 m into 25.7 on flat. One extra second gave 29.5 instead of 27.4, because the engine has no finish line (`replay.ts`).
   - *Fix:* always simulate from x = 10 and offset only the drawing. Stop scoring at 900 frames inside the engine. Store ground, gravity, grip and engine version with each fossil.
   - Live matched headless (`small.ts`).

5. **Rounded share codes make a different creature.** At 3 decimals, one of the top 20 kept 44% of its distance. Full JSON was exact (`small.ts`).
   - *Fix:* snap genes to a fixed grid at birth and mutation. Check counts, ranges and link ends on load: a bad position gave a NaN score, which breaks sorting.

6. **The action log must store results, not clicks** [read]. *Fix:* log the generation number of each world change, the full genes and slot of each released creature, and the engine version.

7. **Moon and ice are not in the engine.** `pack` always uses 9.81, so moon muscles are 6 times too strong: airborne 92% of the time, against 59% with scaled force (one seed, `worlds.ts`). Ground grip has no setting. *Fix:* pass both into `pack`.

8. **One second is too short to settle.** 30% of newborns still move when the muscles wake. Toppling alone earns up to 1.0 m, or 1.6 on the moon (`settle.ts`). *Fix:* start clock and score once the body is slow, after 3 s at most.

9. **Speed and breeding numbers need a rerun.**
   - Evolved bodies shrink to 5.4 nodes and 7.7 links; the lead's animals average 8.6 and 15.2. A generation took 719 ms against 402 (Bun, one thread; animals ran without fainting): "skip 100" is nearer 20 s than 11 [estimate].
   - In `schemes.ts`, `top20`, `cap` and `bigwild` now run the same settings, so the breeding table can't be reproduced.
   - 20% of newborn muscles exceed the 25% limit; `link()` uses 0.3.
   - *Fix:* time the real body plan, spell out every scheme, use `lim.amp`.

10. **Workers and saving on file:// are unproven.** I opened no browser. Pages may share storage, or lose it when the file moves [from memory]. *Fix:* try a one-page spike in Chrome and Firefox first. Inline worker and wasm, fall back to the main thread, prefix storage keys, offer file export.
