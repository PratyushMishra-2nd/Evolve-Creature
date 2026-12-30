# 3. Feel: what could sink this

**Verdict:** the physics won't lose people. Waiting, sameness and stalling will.

Linked = sourced, **[C]** = arithmetic; **[G]** and unmarked design advice = my guess. Nothing was prototyped. itch.io and Steam quotes came through a page summariser.

## What people loved
- **Rooting for someone.** "I just spent half an hour of my life rooting for imaginary cars that ceased to exist as soon as I closed the tab" ([HN][a]).
- **Bursts.** One viewer was about to quit at generation 70 when walkers went from 1 step to 4 in five generations ([HN][c]).
- **Odd winners.** Keiwan's players name and show off tumbleweeds and pinwheels ([itch][d]).

## Why they stopped
- **Plateau.** Someone ran rednuht's walkers for 18,000 generations; 98% of the gain came by generation 183 ([HN][e]).
- **Slowness.** Ecosystem's opening is called "very boring", its pace too slow even at 2x ([Steam][g]). Keiwan can't offer fast-forward because Unity's physics isn't deterministic ([issue 5][h]). We can.
- **"The best wasn't kept."** Champions replayed differently, so a player thought selection was broken ([issue 18][i]).
- **Confusion, silence, loss.** "Not quite sure what's going on" ([HN][j]); "without sound effects or atleast music it feels so empty" ([itch][k]).

## Exploits to expect
| Exploit | Rule |
|---|---|
| Tall bodies fall over and somersault ([Lehman][l]) | Settle first with no muscles and no friction until the body stops sinking ([Sims' fix][m]); start line = where it settles |
| Tiny parts twitch for free energy; ground overlap makes bodies buzz along ([Lehman][l]) | Limit muscle rhythm to about 0.5-2.5 Hz [G], limit muscle speed, set a minimum node size, fail any body that gains energy with muscles off |
| Stretching at the bell | Score the average of all nodes, never the front one |
| One launch, then lying still | Require progress in the last third of the race [G] |
| Sliding, dragging, seizures | Break near-ties by energy used; test "head touches ground = bonk, score stops" [G] |

Don't ban rolling; give rollers their own family.

## Where the draft fails

**1. 15-second races shown live.** 100 generations take 25 minutes [C]. Instead [G]:
- **0-10 s:** generation 1 at normal speed. Cut once the leader stops.
- **10-40 s:** generations 2-10, about 3 s each, sped up.
- **After that:** evolve in workers, stopping only for news: a record beaten by 10%, a new gait, a family taking over. Show it for 6-8 s beside the old champion.
- **Target:** first real walker within 60 s, generation 100 within 3 minutes. That is 600,000 creature-seconds [C]; the engine seat must confirm it. If it misses, shorten early races to 6 s.
- Key moments play at normal speed; sped-up gaits look like twitching.

**2. The whole herd on screen.** 400 overlapping bodies are mush, and the leader leaves the frame. Draw about 12 in full (leader, family bests, your pick, one glorious failure) and the rest as faint silhouettes. Save the full stampede for generation 1 and big moments.

**3. Inherited colour.** Once one family wins, everything is one colour. Protect at least four body-plan families. Hue means founder; markings drift with mutation.

**4. A fossil every generation.** A plateau gives a column of identical fossils, and early ones bunch up at the left, off camera. Keep the idea, but:
- only record-breakers become fossils; quiet generations become thin bands;
- between scenes, pull back to show the whole cross-section;
- each world gets its own ground, or switching to ice looks like failure.

**5. "Skip 1 / 10 / 100".** Visitors must guess. Make the main button **Next surprise**; numbers are secondary.

**6. Drawing a creature.** Keiwan's beginners get legs that just shake ([itch][n]). Start from an editable working body.

**7. Same seed, same creature.** Switching worlds or adding a creature breaks that unless the share code is seed plus a log of actions by generation number.

## Plateaus
- 15 generations [G] without a record: bring in newcomers and widen mutation in the weakest family.
- 40 [G]: say so. "This herd has peaked", then offer hills or ice.
- Keep an untouched champion and a fixed test track, so records never drop.

## Minute 5
At generation 1, tap a creature to back its family; its fate is always reported. By minute 5 they should have seen a takeover, raced generation 1 against today's champion, and been offered a new world. Autosave, with file export.

## Lovable, not twitching sticks [G]
- One head, two eyes, always readable. Eyes look where it's going, widen in a fall, blink at rest.
- Weight: slow rhythms, squash on landing, a soft plop per footfall. Sound starts at the first click.
- Muscles are a subtle bulge; anatomy waits for a click.
- Inherited surnames.
- Soda Constructor's creatures went from "lovely and life-like" to "grotesque and unnerving" when a player's dragging changed their motion ([HN][p]).
- Face and squash are drawing only; they never touch the physics.

## Understood without reading
It starts by itself. Generation 1 flops; seconds later its great-grandchild walks past a ghost of it. Show only generation, distance and one button.

**Pass test:** show five people for 60 seconds, no help. Four should say some version of "they're learning to walk"; three should press again.

## Build first
Settling, the energy check, and the 60-second opening.

[a]: https://news.ycombinator.com/item?id=5943099
[c]: https://news.ycombinator.com/item?id=8913293
[d]: https://itch.io/t/227065/fastest-creature-youve-ever-made
[e]: https://news.ycombinator.com/item?id=8920248
[g]: https://steamcommunity.com/app/1133120/reviews?browsefilter=toprated
[h]: https://github.com/keiwando/evolution/issues/5
[i]: https://github.com/keiwando/evolution/issues/18
[j]: https://news.ycombinator.com/item?id=390089
[k]: https://itch.io/t/7095793/we-need-music
[l]: https://arxiv.org/pdf/1803.03453
[m]: https://www.karlsims.com/papers/siggraph94.pdf
[n]: https://itch.io/t/6416612/strugling-with-just-the-basics
[p]: https://news.ycombinator.com/item?id=8071775
