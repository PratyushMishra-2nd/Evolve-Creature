# 1. Wild: Wake the dead

**The app in one line:** the ground is made of everyone who ran before, and you can wake them up.

I read the lead's draft before forming my own idea. I keep its fossil soil but change what is in it and what it does.

## Fix this first: they don't walk
Rewarding distance alone breeds cartwheels. I built a small throwaway simulator (400 creatures, 60 generations, flat ground, 15 s).

| Rule | Champion at generation 60 | Seeds |
|---|---|---|
| Distance only | 22 to 29 full spins, 81–85% of the time in the air | 3 of 3 tumble |
| Faint if the head touches the ground | 34 and 41 spins on two seeds, none on the third | 2 of 3 tumble |
| **Faint if the head drops below the body's middle** | **under 1 spin**, 83–114 m | 4 of 4 stay upright |

*Measured: `node sim.mjs 8; node spin.mjs` and `node sim-head.mjs 8; node spin-head.mjs`, seeds 7, 8, 9 (plus 10 for the last rule). The middle rule's code was overwritten. This is not the product engine: repeat it there.*

Use the third rule. The head is the highest node at birth and carries the eyes. Fainting is also the best joke: eyes cross, body drops, distance stops. Champions still bound (20–77% airborne).

## Signature: Wake the dead
- **Each layer holds a trackway, not just a body.** Every footfall of that champion is pressed into its layer, with its bones where it stopped. Early layers are smears; later ones are even strides. You see *how* they learned, not only how far.
- **Only record-breakers get a layer.** A layer per generation makes a wall of identical fossils. Records gave 27–33 layers in 61 generations (measured, four seeds).
- **Scroll down to dig.** The camera sinks and pulls back until the whole track fits.
- **Hold Space to wake the dead.** Every champion climbs out and runs at once in its original world. Each stops exactly on its own bones. You can see that the same seed gives the same creature.
- Click one fossil to race it against today's herd.

## The first 10 minutes
| Time | What happens |
|---|---|
| 0–10 s | No title, no menu. 400 blobs drop from the sky, splat, twitch and faint. One huge number: the leader's metres. |
| 10–15 s | The best one is pressed into the soil with a thud. Its children drop in. |
| to 3 min | 12 generations live. In my runs the best went from 4–7 m to 22–41 m. |
| 3 min | First hint: "Scroll down". |
| 4 min | The user turns the ground to ice. The herd falls over. A new soil colour begins. |
| 5–8 min | Skip 10. Draw a creature and drop it in. |
| 10 min | Wake the dead: the whole history runs together. |

## Look: a hot screen-printed poster
| Part | Hex |
|---|---|
| Meadow sky / sun | `#FFC53D` / `#FFD876` |
| Hills, steps, ice, moon skies | `#FF8F7A`, `#9BE0C8`, `#D5ECF7`, `#8C93A8` |
| Soil bands | `#0F4A55`, `#0C3F4B` |
| Turf line | `#E8432E` |
| Bones and soil text | `#FFF1CF` |
| Ink | `#0A2A33` |

- **Fonts:** Bagel Fat One for the number and big words; Schibsted Grotesk for the rest. Both are on fontsource (measured: installed and rendered).
- **Creatures:** solid jelly bodies with an ink outline, darker underside, small wet highlights and big eyes. Muscles are dark spindles that fatten as they shorten.
- **Fill every enclosed gap.** Without this, evolved bodies look like scaffolding. My prototype still leaves some holes and sharp armpits.
- **Herd:** the front dozen in full detail, the rest as flat silhouettes in receding lanes. Full detail for all made an unreadable pile.
- **No cards or panels.** Controls sit on the turf line as plain words: world, skip, draw, sound.

## Interaction, motion, sound
- Click a creature: the race slows to quarter speed and its muscles light up in rhythm.
- Only physics moves the bodies. The interface moves only for the thud, the dig and the waking; with reduced motion these become cuts.
- Sound is off until the first click. Footfalls are soft drums pitched by foot size, so a good gait becomes a beat.

## Features
| Rank | Feature | Why |
|---|---|---|
| Must | Upright rule and fainting | Otherwise the promise is false |
| Must | Trackways, record layers, dig, wake the dead | The signature |
| Must | Inherited colour | You see one family win without a chart |
| Must | Meadow, ice, steps | Three clearly different problems |
| Must | Skip 1 / 10, seed in the address | Pace, and repeatable runs |
| Should | Footfall sound | High charm for little interface |
| Should | Draw a creature in one stroke | Personal stake; the app places the muscles |
| Should | Moon, then hills | Moon is funnier; hills are closest to meadow |
| Should | Skip 100 | Only after generation 12; it hides the best part |
| Skip | Sliders for mutation and population | Turns a toy into a lab |
| Skip | Line charts, family tree | The soil and colours already say it |
| Skip | Full editor, badges, tutorial, 3D | A second app, or noise |

## Where critics should push
1. Does the upright rule hold in the real engine and on steps?
2. Does yellow tire the eyes after 10 minutes? (My guess: slightly.)
3. Can this drawing hold 60 frames a second? Not measured.
4. Must layers from different worlds share one distance scale?

## Pictures
In `council/lab/wild/`: `dig-head.png` (the signature), `live-head.png`, `close-head.png`. `close.png` shows the older tumblers. Bodies and footprints come from real runs. I placed and coloured the herd in the live picture by hand. No browser was opened.
