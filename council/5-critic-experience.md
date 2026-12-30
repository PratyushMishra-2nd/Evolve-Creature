# 5. Critic: idea, experience, look

**Verdict:** keep "Wake the dead". As planned, most visitors won't find it, and it reads poorly when they do. Nothing was run live. **[C]** = calculated, **[G]** = my guess.

1. **The signature is hidden, and its key clashes.**
   - *Failure:* it needs a scroll, then a held Space, with no hint in the plan. After a click on "Next surprise", Space normally presses that button again. Touch has no Space.
   - *Fix:* a visible "Wake the dead" button that starts and stops it. Play it once, unasked, after the fifth layer.

2. **The dig view is a chart of slabs, not a crowd.**
   - *Failure:* `dig-head.png` has 33 layers about 25 px high, with cream bodies about 45 px wide. Bounding runners will cross layers. In a 400 px window bodies shrink to about 11 px [C].
   - *Fix:* store every record but show at most 12, chosen by distance gained (6 in narrow windows). Use family colours and draw bodies above true scale.

3. **"Stops on its own bones" fails at the bell.**
   - *Failure:* champions are airborne 20–77% of the time, so many races end in mid-air. The body freezes there or lands past its bones.
   - *Fix:* score at the bell, switch the muscles off, let it flop, and lay the bones where it settles. Replay the flop too.

4. **"Next surprise" often won't surprise.**
   - *Failure:* early on, many generations beat the record by 10%, so it equals "next generation". Later, droughts last 17–36 generations. A ghost only 10% behind overlaps the new champion for most of the race.
   - *Fix:* race the champion from about half the distance, in its own lane. After one quiet result, the button becomes "Change the ground".

5. **The first minute is undecided.**
   - *Failure:* Wild wants 12 live generations over 3 minutes; Feel wants a walker within 60 s; the plan says "then quick". If it waits for a click after generation 1, people see fainting blobs and leave.
   - *Fix:* no clicks: generation 1, then 2–10 at about 3 s each, then generation 1's champion against today's. Only then show the button.

6. **The new bodies are unproven.**
   - *Failure:* all walking and upright results come from generic bodies. The plan's feet hang from two muscles with no bone, so they could flip through the torso and make the drawn knee snap [G].
   - *Fix:* before any interface work, run 3 seeds for 50 generations on flat ground and steps, and look at the drawn champions. If feet flip, add one bone per leg.

7. **The live screen shows clutter, not the story.**
   - *Failure:* in `live-head.png` the footprints look like rivets, several layers look identical (4–6, 8–9), and no bones are in view.
   - *Fix:* prints on the newest layer only. As the leader passes old bones, light them up: "Gen 3 stopped here".

8. **Turf controls won't fit or read.**
   - *Failure:* the turf is 16 px high but must hold about a dozen controls. On that red, ink is 3.8:1 and cream 3.6:1 [C]; small text needs 4.5:1. Pink creatures on the coral hills sky are about 1.5:1 [C].
   - *Fix:* put the words on the soil below, where cream is 8.8:1. Show Next surprise, Ground and Wake the dead; put the rest behind "More". Test family colours on every sky.

9. **Changing worlds looks like breaking the herd.**
   - *Failure:* the ice herd returns to the meadow and runs, say, 12 m under "best ever 59 m", with no new layers [G].
   - *Fix:* on return, put that world's champion back in the herd. Launch with meadow, ice and steps. Hold the editor and family backing until the signature works.

10. **Missing states.**
    - *Loading:* a double-clicked file can't rely on separate worker, wasm or font files. Embed them all.
    - *Reduced motion:* camera cuts still leave a stampede. Start paused, with one runner and a Play button.
    - *Keyboard:* canvas creatures can't take focus. Arrows pick one, Enter opens it, Escape leaves the dig.
    - *Window size:* cap the metres shown, so ultra-wide screens don't shrink creatures. In narrow windows, show 4 runners.
