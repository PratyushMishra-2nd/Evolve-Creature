// Make your own creature: start from a working body, drag its parts, and see at once how far it would walk.
import * as B from "./body.ts";
import type { Run } from "./engine.ts";
import { COATS, INK, creature, shape } from "./draw.ts";
import { lay, race } from "./evolve.ts";
import { BOXES, LIMITS, START, copy, type Genome, type Limb, type Part } from "./genome.ts";
import { Runners, type Life } from "./life.ts";
import { name } from "./names.ts";
import type { Scene, Stage } from "./stage.ts";
import { ramp } from "./worlds.ts";
export interface Maker { down(e: PointerEvent): void; move(e: PointerEvent): void; up(e: PointerEvent): void; /** Enter chooses the next part and the arrows move it. */ key(e: KeyboardEvent): void; frame(dt: number, s: Scene): void; stop(): void }
const grid = (v: number) => Math.round(v * 4096) / 4096, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function maker(box: HTMLElement, stage: Stage, life: Life, run: Run, from: Genome, done: (g: Genome | null) => void): Maker {
  let g = copy(from), held = -1, chosen = 0, trying: Runners | null = null, owed = 0, distance = 0, shift = 0; g.mark = Math.floor(Math.random() * 4096);
  const parts = (): Part[] => [g.head, ...g.torso, ...g.legs, ...(g.tail ? [g.tail] : [])], boxOf = (i: number) => i === 0 ? BOXES.head : i <= g.torso.length ? BOXES.torso : i <= g.torso.length + g.legs.length ? BOXES.foot : BOXES.tail;
  const kind = (i: number) => i === 0 ? "Head" : i <= g.torso.length ? "Body" : i <= g.torso.length + g.legs.length ? `Foot ${i - g.torso.length}` : "Tail";
  const measure = () => { distance = Math.max(0, race(run, [g], life.world)[0]!); trying = null; words(); };
  const button = (what: string, text: string, off = false, style = "link") => `<button class="${style}" data-make="${what}"${off ? " disabled" : ""}>${text}</button>`;
  box.innerHTML = `<h2>Make your own</h2><p>Drag the parts. Choose one to change its size.<span class="sr"> With the keyboard, go to the picture. Enter chooses the next part and the arrow keys move it.</span></p><p id="walks" role="status"></p><label><span id="part"></span><input id="size" type="range" min="0" max="100"></label><label><span>Rhythm</span><input id="beat" type="range" min="0" max="100"></label><label><span>Colour</span><input id="hue" type="range" min="0" max="${COATS.length - 1}"></label><div class="row" id="edits"></div><p class="row main"><button class="solid" data-make="try">Try it</button><button class="solid" data-make="free">Let it into the herd</button>${button("cancel", "Cancel")}</p>`;
  const el = <T extends HTMLElement>(q: string) => box.querySelector(q) as T, size = el<HTMLInputElement>("#size"), beat = el<HTMLInputElement>("#beat"), hue = el<HTMLInputElement>("#hue");
  function words() {
    const p = parts()[chosen]!, b = boxOf(chosen); el("#walks").textContent = distance > 0.5 ? `${name(g)} would walk ${distance.toFixed(1)} m.` : `${name(g)} would fall over at once.`; el("#part").textContent = `${kind(chosen)} size`; size.value = String((p.r - b[4]) / (b[5] - b[4]) * 100); beat.value = String((g.rate - LIMITS.rate[0]) / (LIMITS.rate[1] - LIMITS.rate[0]) * 100); hue.value = String(Math.floor(g.hue * COATS.length));
    el("#edits").innerHTML = button("leg", "Add a leg", g.legs.length >= LIMITS.legs[1]) + button("less", "Remove a leg", g.legs.length <= LIMITS.legs[0]) + button("tail", g.tail ? "Remove the tail" : "Add a tail") + button("lump", g.torso.length < LIMITS.torso[1] ? "Longer body" : "Shorter body") + button("shuffle", "Shuffle the muscles");
  }
  const pull = () => ({ amp: grid(0.08 + Math.random() * 0.17), phase: Math.floor(Math.random() * 4096) / 4096, duty: grid(0.3 + Math.random() * 0.4) });
  const limb = (p: Part): Limb => { const near = g.torso.map((t, i) => ({ i, d: Math.hypot(t.x - p.x, t.y - p.y) })).sort((a, b) => a.d - b.d); return { ...p, grip: 1, a: near[0]!.i, b: near[1]!.i, pa: pull(), pb: pull() }; };
  /** Tries a few muscle patterns and keeps the best, so that a shuffle usually gives something that moves. */
  function shuffle() { let best = g, far = -1e9; const tries = Array.from({ length: 60 }, () => { const q = copy(g); for (const l of q.tail ? [...q.legs, q.tail] : q.legs) { l.pa = pull(); l.pb = pull(); } return q; }); race(run, tries, life.world).forEach((v, i) => { if (v > far) { far = v; best = tries[i]!; } }); g = best; }
  box.onclick = e => {
    const what = (e.target as HTMLElement).closest<HTMLElement>("[data-make]")?.dataset.make; if (!what) return;
    if (what === "cancel") return done(null); if (what === "free") return done(g); if (what === "try") { trying = trying ? null : new Runners([copy(g)], life.world, run); el("[data-make=try]").textContent = trying ? "Stop" : "Try it"; return; }
    if (what === "leg") { const x = grid(clamp(g.legs.at(-1)!.x + (Math.random() - 0.5) * 1.2, -1, 1)); g.legs.push(limb({ x, y: grid(0.1), r: grid(0.1) })); chosen = g.torso.length + g.legs.length; }
    if (what === "less") { const i = chosen > g.torso.length && chosen <= g.torso.length + g.legs.length ? chosen - g.torso.length - 1 : g.legs.length - 1; g.legs.splice(i, 1); chosen = 0; }
    if (what === "tail") { g.tail = g.tail ? null : limb({ x: grid(-1.1), y: grid(1.2), r: grid(0.1) }); chosen = 0; }
    if (what === "lump") { if (g.torso.length < LIMITS.torso[1]) { const p = g.torso[0]!; g.torso.push({ x: grid(clamp(p.x - 0.4, BOXES.torso[0], BOXES.torso[1])), y: p.y, r: grid(0.18) }); } else { g.torso.pop(); for (const l of g.tail ? [...g.legs, g.tail] : g.legs) { const n = g.torso.length; if (l.a >= n) l.a = 0; if (l.b >= n) l.b = 0; if (l.a === l.b) l.b = (l.a + 1) % n; } } chosen = 0; }
    if (what === "shuffle") shuffle(); el("[data-make=try]").textContent = "Try it"; measure();
  };
  box.oninput = e => { const p = parts()[chosen]!, b = boxOf(chosen); if (e.target === size) p.r = grid(b[4] + (b[5] - b[4]) * +size.value / 100); if (e.target === beat) g.rate = grid(LIMITS.rate[0] + (LIMITS.rate[1] - LIMITS.rate[0]) * +beat.value / 100); if (e.target === hue) g.hue = grid((+hue.value + 0.5) / COATS.length); const at = document.activeElement; el("[data-make=try]").textContent = "Try it"; measure(); (at as HTMLElement | null)?.focus?.(); };
  // The body stands still in the middle of the window, large enough to grab.
  const zoom = () => Math.min(stage.w / (stage.w < 640 ? 3.2 : 5), stage.ground(0) / 2.9), middle = () => stage.w < 640 ? 0.5 : 0.56, floor = () => stage.ground(0);
  const spot = (p: Part) => ({ x: stage.w * middle() + p.x * zoom(), y: floor() - (p.y + shift) * zoom() }), place = (e: PointerEvent) => ({ x: (e.clientX - stage.w * middle()) / zoom(), y: (floor() - e.clientY) / zoom() - shift });
  const find = (e: PointerEvent) => { let best = -1, gap = 34; parts().forEach((p, i) => { const q = spot(p), d = Math.hypot(q.x - e.clientX, q.y - e.clientY); if (d < Math.max(gap, 0)) { gap = d; best = i; } }); return best; };
  box.hidden = false; measure();
  return {
    down(e) { if (trying) return; held = find(e); if (held >= 0) { chosen = held; stage.canvas.setPointerCapture(e.pointerId); words(); } },
    move(e) { stage.canvas.style.cursor = trying ? "" : held >= 0 ? "grabbing" : find(e) >= 0 ? "grab" : ""; if (held < 0) return; const p = parts()[held]!, q = place(e), b = boxOf(held); p.x = grid(clamp(q.x, b[0], b[1])); p.y = grid(clamp(q.y, b[2], b[3])); },
    key(e) {
      if (trying) return; const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (e.key === "Enter") { chosen = (chosen + 1) % parts().length; words(); } else if (way) { const p = parts()[chosen]!, b = boxOf(chosen); p.x = grid(clamp(p.x + way[0]! * 0.04, b[0], b[1])); p.y = grid(clamp(p.y + way[1]! * 0.04, b[2], b[3])); measure(); } else return; e.preventDefault();
    },
    up() { if (held >= 0) { held = -1; measure(); } },
    stop() { stage.low = 0; box.hidden = true; box.onclick = box.oninput = null; stage.canvas.style.cursor = ""; },
    frame(dt, s) {
      s.dig = 0; stage.low = stage.w < 640 ? stage.h - box.offsetHeight - 40 : 0; if (trying) { owed += dt * 60; while (owed >= 1) { owed--; if (trying.frame < 1100) trying.step(); } s.cast = trying; s.stars = [{ i: 0, label: name(g) }]; s.crowd = false; const x = trying.body[B.HEAD + B.NODE]!; stage.follow(s, dt, x, stage.zoom); stage.draw(s); el("#walks").textContent = `${Math.max(0, trying.score(0)).toFixed(1)} m`; return; }
      s.cast = null; s.stars = []; stage.cut(START); stage.draw(s); const { c } = stage, k = zoom(), body = lay([g], life.world).body; shift = Math.max(...parts().map(p => ramp(life.world.land, START + p.x) + p.r - p.y));
      c.save(); c.translate(stage.w * middle(), floor()); c.scale(k, -k); c.translate(-START, 0); creature(c, shape(body, 0, g), g, { out: false, time: s.time, id: 0, pulls: Array(10).fill(0) }); c.restore();
      parts().forEach((p, i) => { const q = spot(p); c.beginPath(); c.arc(q.x, q.y, 9, 0, 7); c.fillStyle = i === chosen ? "#ffe45c" : "#fff"; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); });
    },
  };
}
