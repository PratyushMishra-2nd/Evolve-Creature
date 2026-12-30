// The game's flow: what is on the stage, when it changes, and what the buttons do.
import * as B from "./body.ts";
import { read, write } from "./code.ts";
import { coat, INK } from "./draw.ts";
import { RACE } from "./evolve.ts";
import { engine, farm } from "./farm.ts";
import { START, copy, type Genome } from "./genome.ts";
import { Life, flop, Runners, pick, story, type Record, type Result } from "./life.ts";
import { maker, type Maker } from "./maker.ts";
import { clan, name } from "./names.ts";
import { SKINS, Stage, behind, fossil, pulls, type Scene, type Star } from "./stage.ts";
import { WORLDS } from "./worlds.ts";
import * as snd from "./sound.ts";

const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T, KEY = "evolve-creature:run", calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stage = new Stage($("#stage")), { run, blood } = await engine(), racer = farm(run);
const asked = Number(/seed=(\d+)/.exec(location.hash)?.[1]), kept = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const saved = kept ? Life.load(kept) : null, back = saved && (!asked || saved.seed === asked);
let life = back ? saved : new Life(asked || newSeed());
const s: Scene = { time: 0, world: life.world, cast: null, stars: [], crowd: true, picked: -1, point: -1, fossils: [], dig: 0, wake: null, hover: -1, calm, dust: [], still: false };
let speed = 1, digging = false, turn = 0, keep = false, seenWake = !!back, shownBest = back ? life.best?.score ?? 0 : 0, shownLeader = -1, breeding = false, last: Result | null = null, make: Maker | null = null, zoomOut = 0, stale = false, sure = false;
function newSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]! % 100000 + 1; }
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms)), store = () => { try { localStorage.setItem(KEY, life.save()); } catch { /* a full or blocked store only means no resume */ } };

// Words on the stage.
let newsOff = 0; function news(text: string, ms = 2600) { const n = $("#news"); n.textContent = text; n.classList.add("on"); $("#live").textContent = text; clearTimeout(newsOff); if (ms) newsOff = window.setTimeout(() => n.classList.remove("on"), ms); }
const quiet = () => { clearTimeout(newsOff); $("#news").classList.remove("on"); };
let hintOff = 0; function hint(text: string, ms = 7000) { if (digging && innerWidth < 640) { $("#sub").textContent = text; return; } const n = $("#hint"); n.textContent = text; n.classList.add("on"); clearTimeout(hintOff); hintOff = window.setTimeout(() => n.classList.remove("on"), ms); }
function sub(tell = true) { const b = life.best, gen = last?.gen ?? Math.max(1, life.gen - 1); $("#sub").textContent = digging ? `${s.fossils.length < life.history.length ? `${s.fossils.length} of ${life.history.length} champions lie` : life.history.length === 1 ? "1 champion lies" : `${life.history.length} champions lie`} under the ${life.world.name.toLowerCase()}` : `Generation ${gen}${b && tell ? `, best ever ${b.score.toFixed(1)} m` : ""}`; }
let shown = ""; function far(v: number) { const t = Math.max(0, v).toFixed(1); if (t !== shown) { shown = t; $("#far").innerHTML = `${t}<small>m</small>`; } }

// The soil.
const stories = new WeakMap<Record, ReturnType<typeof fossil>>();
function lay(fresh = false) { const most = innerWidth < 640 ? 6 : 12; s.fossils = pick(life.history, most).map(r => { let f = stories.get(r); if (!f) { f = fossil(r, story(r, life.world, run), fresh ? s.time : -9); stories.set(r, f); } return f; }); if (s.wake) { s.wake = null; $("#dead").textContent = "Wake the dead"; } }
function dress() { const k = SKINS[life.world.id]!; for (const [a, b] of [["--soil", k.soil], ["--turf", k.turf === "#ffffff" ? "#d5ecf7" : k.turf], ["--sky", k.sky]] as const) document.documentElement.style.setProperty(a, b); $("#land").textContent = `Ground: ${life.world.name}`; s.world = life.world; document.querySelectorAll<HTMLElement>("#lands button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.land === life.world.id))); }

// Shows. Each one belongs to a turn; starting anything new ends the turn, and the old show stops at its next check.
interface Show { cast: Genome[]; stars: Star[]; crowd: boolean; speed?: number; /** Race seconds to show. */ until?: number }
function put(show: Show) { waiting = false; if (!breeding) button(); s.cast = new Runners(show.cast, life.world, run); s.stars = show.stars; s.crowd = show.crowd; s.dust = []; speed = show.speed ?? 1; s.picked = -1; $("#who").hidden = true; zoomOut = 0; if (s.dig < 0.5) { stage.cut(START); snd.pop(); } }
/** True once nothing more will happen: the front runner is out, or nobody in front has gained anything for a while. */
let watched: { cast: Runners; best: number; at: number } | null = null;
function over() {
  const c = s.cast; if (!c) return true; const best = Math.max(...s.stars.map(q => c.score(q.i))), rest = life.world.gravity < 5 ? 300 : 100; if (watched?.cast !== c) watched = { cast: c, best, at: c.frame }; if (best > watched.best + 0.05) { watched.best = best; watched.at = c.frame; }
  if (c.frame >= RACE + flop(life.world) * 0.8) return true; if (c.frame < 120 || s.picked >= 0 && !c.out(s.picked)) return false; return c.frame - watched.at > (c.out(s.stars[0]!.i) ? rest : 300);
}
async function play(show: Show, mine: number) { put(show); const end = Math.round((show.until ?? 15) * 60) + 60; while (mine === turn && s.cast && s.cast.frame < end && !over()) await wait(30); return mine === turn && !!s.cast; }
const label = (g: Genome) => name(g);
/** Runners-up line up behind the leader, a body apart and a lane back, so that each can be read. */
const phone = () => innerWidth < 640, slot = (k: number) => k ? phone() ? { back: 2 * k - 1, off: -0.4 - 1.2 * k } : { back: Math.min(2, k), off: -k * 2.3 } : {}, full = () => phone() ? 3 : 4;
/** The race of a whole generation: the leaders of the biggest families in full, everyone else in the crowd. */
function heat(r: Result, full: number): Show { const seen = new Map<number, number>(), front: number[] = []; for (const i of r.order) { const f = r.herd[i]!.family, n = seen.get(f) ?? 0; if (n < 4 && front.length < full) { front.push(i); seen.set(f, n + 1); } } return { cast: r.herd, stars: front.map((i, k) => ({ i, label: k < 1 ? label(r.herd[i]!) : "", ...slot(k) })), crowd: true }; }
/** Today's champion against an old one, with the best of the other families behind them. */
function duel(now: Record, old: Record | null, r: Result | null): Show {
  const cast = [now.genome], stars: Star[] = [{ i: 0, label: label(now.genome) }]; if (old && old !== now) { cast.push(old.genome); stars.push({ i: 1, label: `Generation ${old.gen}`, ...slot(1) }); }
  // After a reload there is no last race, but the herd is still in order of its parents.
  const herd = r?.herd ?? life.herd, order = r?.order ?? herd.map((_, i) => i), seen = new Set([now.genome.family]); for (const i of order) { const g = herd[i]!; if (seen.has(g.family) || stars.length > full()) continue; seen.add(g.family); stars.push({ i: cast.length, label: "", ...slot(stars.length) }); cast.push(g); } for (const i of order.slice(4, 200)) cast.push(herd[i]!);
  return { cast, stars, crowd: true };
}
const rival = (): Record | null => { const b = life.best!; let out: Record | null = null; for (const r of life.history) if (r.score <= b.score * 0.6) out = r; return out ?? (life.history.length > 1 ? life.history[0]! : null); };

/** Everything that changes the herd waits its turn here. Two generations racing at once would break "same seed, same creatures". */
let work: Promise<unknown> = Promise.resolve();
function queue<T>(f: () => T | Promise<T>): Promise<T> { const p = work.then(f); work = p.catch(() => {}); return p; }
const step = () => { const own = life; return queue(async () => { const r = await own.step(racer); if (own === life) last = r; return r; }); };
let opening = 0;
async function intro() {
  const mine = opening = ++turn; s.crowd = true; const r = await step(); if (mine !== turn) return; shownBest = r.record!.score; shownLeader = r.leader; sub(false); news(`${r.herd.length} creatures. None of them can walk.`, 4200);
  if (!await play({ ...heat(r, full()), until: 8 }, mine)) return; sub(); lay(true); snd.thud(); news(`${label(r.record!.genome)} got the farthest. Its children go next.`, 2400); await wait(1500); if (mine !== turn) return;
  for (let k = 0; k < 9; k++) { const q = await step(); if (mine !== turn) return; shownBest = life.best!.score; shownLeader = life.best!.genome.family; sub(false); news(`Generation ${q.gen}`, 0); if (!await play({ ...heat(q, full()), speed: 5, until: 12 }, mine)) return; sub(); lay(true); if (q.record) snd.thud(); }
  store(); const b = life.best!; shownBest = b.score; shownLeader = b.genome.family; news("Generation 10 against generation 1", 3600); if (!await play(duel(b, life.history[0]!, last), mine)) return; await finish(mine, b, true); if (mine === turn) { opening = 0; hint("Press Next surprise, or click a creature to look closer"); loop(mine); }
}
/** After the bell: the runners flop, and a new champion sinks into the soil. */
async function finish(mine: number, r: Record, fresh: boolean) { zoomOut = 1; while (mine === turn && !over()) await wait(30); if (mine !== turn) return; if (fresh) { stories.delete(r); lay(); const f = stories.get(r); if (f) f.born = s.time; snd.thud(); snd.cheer(); } news(`${label(r.genome)} walked ${r.score.toFixed(1)} m`, 3200); await wait(1800); }
/** Puts something worth watching on an empty stage. */
function home() { if (!life.best) return void intro(); const mine = ++turn; put(duel(life.best, rival(), last)); void loop(mine); }
/** Keeps the last race going round while nobody presses anything. */
async function loop(mine: number) {
  while (mine === turn) {
    while (mine === turn && s.cast && !over()) await wait(50); await wait(2000); if (mine !== turn || digging || make) return;
    if (keep) return void surprise(); if (!s.cast) return home(); const { stars, crowd } = s, was = s.picked, again = play({ cast: s.cast.genomes, stars, crowd }, mine); if (was >= 0) choose(was); if (!await again) return; zoomOut = 1;
  }
}

let breeder = 0;
async function breed(most: number, news_: boolean) {
  if (make) return;
  const mine = ++turn; await leaveDig(); if (mine !== turn) return; breeding = true; breeder = mine; $("#go").textContent = "Stop here"; quiet(); s.picked = -1; $("#who").hidden = true; let why = "", first = life.gen;
  if (!s.cast && life.best) put({ cast: [life.best.genome], stars: [{ i: 0, label: label(life.best.genome) }], crowd: false }); if (s.cast?.done && life.best) put({ cast: [life.best.genome], stars: [{ i: 0, label: label(life.best.genome) }], crowd: false }); speed = 1;
  for (let k = 0; k < most && mine === turn; k++) {
    const r = await step(); sub(); if (mine !== turn) break; if (r.record) { lay(true); snd.thud(); } news(`Generation ${r.gen}`, 0); if (s.cast?.done && life.best) put({ cast: [life.best.genome], stars: [{ i: 0, label: label(life.best.genome) }], crowd: false });
    if (news_) { if (life.best!.score > shownBest * 1.1 + 0.3) { why = `New record: ${life.best!.score.toFixed(1)} m`; break; } if (shownLeader >= 0 && r.leader !== shownLeader && k > 0) { why = `The ${clan(r.leader)} take the lead`; break; } }
    await wait(calm ? 0 : 90);
  }
  if (breeder === mine) breeding = false; store(); const cut = mine !== turn; if (cut) { button(); return; }
  stale = news_ && !why; button(); const b = life.best!, grew = b.score > shownBest + 0.05; shownBest = b.score; shownLeader = last!.leader; const n = life.gen - first;
  news(why || (stale ? `${n} generations and no big step. Try another ground.` : n === 1 ? grew ? "A new record" : "No new record this time" : `${n} generations later`), stale ? 6000 : 3000);
  const show = n === 1 && !news_ ? heat(last!, full()) : duel(b, rival(), last); if (!await play(show, mine)) return; await finish(mine, n === 1 && !news_ && !grew ? { ...b, genome: last!.herd[last!.order[0]!]!, score: last!.scores[last!.order[0]!]! } : b, grew); if (mine !== turn) return;
  if (!seenWake && life.history.length >= 5 && !keep) { seenWake = true; news("These have all held the record", 2800); await wait(400); if (mine === turn) void dead(); return; }
  void loop(mine);
}
const surprise = () => breed(40, true);
/** With reduced motion nothing starts until Start is pressed. */
let waiting = false;
function button() { $("#go").textContent = waiting ? "Start" : breeding ? "Stop here" : stale ? "Change the ground" : "Next surprise"; }

// The dig, and waking the dead.
async function dig(on: boolean) { if (on === digging) return; if (on && !life.history.length) return; digging = on; document.body.classList.toggle("digging", on); s.hover = -1; if (!on) s.wake = null; $("#dead").textContent = "Wake the dead"; sub(); quiet(); }
async function leaveDig() { if (digging) { await dig(false); await wait(calm ? 0 : 350); } }
async function dead() {
  if (s.wake && !s.wake.done) { s.wake = null; $("#dead").textContent = "Wake the dead"; return; } if (!life.history.length) return void hint("Nobody has died here yet");
  const mine = ++turn; closeSheets(); choose(-1); lay(); await dig(true); await wait(calm ? 0 : 900); if (mine !== turn) return; seenWake = true;
  const wake = s.wake = new Runners(s.fossils.map(f => f.record.genome), life.world, run); $("#dead").textContent = "Let them rest"; snd.womp(); const lit = s.fossils.map(() => false); let n = 0;
  while (mine === turn && s.wake === wake && wake.frame < RACE + flop(life.world)) { s.fossils.forEach((f, i) => { if (!lit[i] && wake.out(i)) { lit[i] = true; f.lit = s.time + n * 0.05; const k = n++; setTimeout(() => snd.ping(k), k * 50); } }); await wait(30); }
  if (mine !== turn || s.wake !== wake) return; $("#dead").textContent = "Wake the dead"; hint(`Each one stopped on its own bones. ${phone() ? "Tap one to race it, or swipe down to go back" : "Click one to race it, or scroll up to go back"}`); await wait(1500); if (s.wake === wake) s.wake = null;
}
async function challenge(r: Record) { const mine = ++turn; await leaveDig(); if (mine !== turn) return; const b = life.best; if (!b) return home(); news(r === b ? `${label(b.genome)}, champion of generation ${b.gen}` : `Generation ${r.gen} against generation ${b.gen}`); if (await play(duel(b, r === b ? null : r, null), mine)) { zoomOut = 1; await wait(2500); void loop(mine); } }

async function go() { snd.wakeSound(); closeSheets(); if (waiting) return void intro(); if (breeding) { ++turn; const b = life.best; breeding = false; button(); if (!b) return home(); const mine = turn; news(`Stopped at generation ${last?.gen ?? 1}`); shownBest = b.score; store(); if (await play(duel(b, rival(), last), mine)) void loop(mine); return; } if (stale) { openLands(); return; } void surprise(); }
async function land(id: string) {
  closeSheets(); if (id === life.world.id) return; const mine = ++turn; breeding = false; stale = false; await leaveDig(); await queue(() => life.move(id)); if (mine !== turn) { dress(); return; } shownBest = life.best?.score ?? 0; shownLeader = -1; dress(); button(); s.cast = null; lay(); quiet(); const r = await step(); if (mine !== turn) return; sub(); store(); const b = life.best!; shownBest = b.score; shownLeader = r.leader; stories.delete(b);
  news({ meadow: "Back to the meadow", hills: "Same herd, new hills", steps: "Now with steps", ice: "Nobody told them about ice", moon: "A sixth of the weight" }[id]!, 3400); if (!await play(heat(r, full()), mine)) return; await finish(mine, r.record ?? { gen: r.gen, genome: r.herd[r.order[0]!]!, score: r.scores[r.order[0]!]! }, !!r.record); if (mine === turn) void loop(mine);
}
function restart(seed: number) { ++turn; closeSheets(); breeding = false; stale = false; digging = false; document.body.classList.remove("digging"); life = new Life(seed); last = null; shownBest = 0; shownLeader = -1; seenWake = false; s.cast = null; s.wake = null; s.dig = 0; history.replaceState(null, "", `#seed=${seed}`); dress(); lay(); button(); void intro(); }
/** A family of its own for a guest, with the surname it came with: names repeat every 400 families. */
const guestFamily = (family: number) => 400 * (1 + life.log.length % 9) + family % 400;
/** Lets a creature into the herd and shows how it does. */
async function admit(g: Genome) { const mine = ++turn; breeding = false; closeSheets(); await leaveDig(); g = copy(g); await queue(() => { g.family = guestFamily(g.family); life.guest(g); }); const r = await step(); if (mine !== turn) return; sub(); store(); if (r.record) lay(true); shownBest = life.best!.score; shownLeader = r.leader; const at = r.herd.indexOf(g), place = r.order.indexOf(at) + 1; news(`${label(g)} joins the herd with 39 of its children`, 3400); const show = heat(r, full()); if (!show.stars.some(q => q.i === at)) show.stars.push({ i: at, label: label(g), back: 1 }); else show.stars.find(q => q.i === at)!.label = label(g); if (r.order[0] !== at && r.leader === g.family) show.stars[0]!.label = `Child of ${label(g)}`; if (!await play(show, mine)) return; news(`${label(g)} came ${place}${place % 100 > 10 && place % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][place % 10] ?? "th"} of ${r.herd.length}`, 3600); await wait(2600); void loop(mine); }

// Looking closely at one creature.
function choose(i: number) { /* A click can land just after the runners changed. */ if (!s.cast?.genomes[i]) i = -1; s.picked = i; const box = $("#who"); if (i < 0 || !s.cast) { box.hidden = true; speed = 1; return; } if (!s.stars.some(q => q.i === i)) s.stars = [...s.stars, { i, label: "", off: behind(i) }]; const g = s.cast.genomes[i]!; speed = 0.25; box.hidden = false; const kin = life.herd.filter(q => q.family === g.family).length; box.querySelector("h2")!.textContent = name(g); box.querySelector(".about")!.textContent = `${g.legs.length} legs${g.tail ? " and a tail" : ""}, ${g.rate.toFixed(1)} strides a second. ${kin > 1 ? `${kin} of the herd are ${clan(g.family)}.` : `The last of the ${clan(g.family)}.`}`; box.querySelector(".gait")!.textContent = "Slowed down. Bars show when each muscle shortens."; }
function gait() {
  const box = $("#who"), i = s.picked; if (box.hidden || !s.cast || i < 0) return; const k = box.querySelector("canvas")!, c = k.getContext("2d")!, g = s.cast.genomes[i]!, limbs = g.tail ? [...g.legs, g.tail] : g.legs, t = s.cast.body[i * B.SIZE + B.TICK]! / 480 * g.rate, now = pulls(s.cast, i), row = 224 / limbs.length; c.clearRect(0, 0, 572, 224); c.font = "600 22px 'Schibsted Grotesk Variable'"; c.textBaseline = "middle";
  limbs.forEach((l, r) => { const y = r * row; c.fillStyle = INK; c.fillText(l === g.tail ? "Tail" : `Leg ${r + 1}`, 0, y + row / 2); [l.pa, l.pb].forEach((p, m) => { const top = y + 4 + m * (row / 2 - 3), tall = row / 2 - 8; c.fillStyle = "#0a2a331f"; c.fillRect(84, top, 488, tall); c.fillStyle = now[r * 2 + m]! < -0.05 ? "#e8432e" : coat(g)[0]; for (let b = -1; b < 3; b++) { const from = b + p.duty - p.phase + Math.ceil(p.phase), x = 84 + (from - 0) * 244, w = (1 - p.duty) * 244, a = Math.max(84, x), z = Math.min(572, x + w); if (z > a && p.amp > 0.01) c.fillRect(a, top + tall * (1 - Math.min(1, p.amp * 4)) / 2, z - a, tall * Math.min(1, p.amp * 4)); } }); });
  c.fillStyle = INK; c.fillRect(84 + (t - Math.floor(t / 2) * 2) * 244 - 2, 0, 4, 224);
}

// Making a creature.
function startMaking() { const mine = ++turn; void mine; closeSheets(); breeding = false; button(); digging = false; document.body.classList.remove("digging"); document.body.classList.add("making"); s.wake = null; s.cast = null; s.dust = []; s.still = true; $("#who").hidden = true; make = maker($("#maker"), stage, life, run, life.best?.genome ?? life.herd[0]!, g => { stopMaking(); if (g) void admit(g); else home(); }); }
function stopMaking() { make?.stop(); make = null; s.still = false; document.body.classList.remove("making"); $("#maker").hidden = true; }

// Buttons and keys.
function closeSheets() { for (const [q, b] of [["#more", "#menu"], ["#lands", "#land"]] as const) { $(q).hidden = true; $(b).setAttribute("aria-expanded", "false"); } }
function toggle(q: string, b: string) { const open = $(q).hidden; closeSheets(); $(q).hidden = !open; $(b).setAttribute("aria-expanded", String(open)); if (open) $(q).querySelector<HTMLElement>("button")?.focus({ preventScroll: true }); }
const openLands = () => { $("#lands").hidden = true; toggle("#lands", "#land"); };
$("#lands").innerHTML = WORLDS.map(w => `<button data-land="${w.id}"><i style="background:linear-gradient(${SKINS[w.id]!.sky} 74%,${SKINS[w.id]!.near} 74%);border-color:${SKINS[w.id]!.turf}"></i>${w.name}</button>`).join("");
$("#go").onclick = () => { if (make) return; void go(); }; $("#land").onclick = () => { if (make) return; toggle("#lands", "#land"); }; $("#menu").onclick = () => { if (make) return; ($("#seed") as HTMLInputElement).value = String(life.seed); toggle("#more", "#menu"); }; $("#dead").onclick = () => { snd.wakeSound(); if (!make) void dead(); };
$("#lands").onclick = e => { const id = (e.target as HTMLElement).closest<HTMLElement>("[data-land]")?.dataset.land; if (id) { snd.wakeSound(); void land(id); } };
$("#more").onclick = e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-do]"); if (!b) return; snd.wakeSound(); const note = (t: string) => { $("#note").textContent = t; };
  switch (b.dataset.do) {
    case "one": closeSheets(); void breed(1, false); break; case "ten": closeSheets(); void breed(10, false); break;
    case "keep": keep = !keep; b.setAttribute("aria-pressed", String(keep)); b.textContent = keep ? "Stop going by itself" : "Keep going by itself"; if (keep) { closeSheets(); if (!breeding) void surprise(); } break;
    case "sound": snd.sound.on = !snd.sound.on; b.setAttribute("aria-pressed", String(snd.sound.on)); b.textContent = `Sound: ${snd.sound.on ? "on" : "off"}`; break;
    case "make": startMaking(); break; case "table": closeSheets(); table(); break;
    case "paste": { const g = read(($("#code") as HTMLInputElement).value.trim()); if (g) { ($("#code") as HTMLInputElement).value = ""; void admit(g); } else note("That code is damaged. Copy the whole code from a creature and try again."); break; }
    case "new": { const v = ($("#seed") as HTMLInputElement).value.trim(), n = Number(v); if (/^\d{1,9}$/.test(v) && n > 0) { if (life.gen > 12 && !sure) { sure = true; note(`This ends the herd at generation ${life.gen - 1}. Press New herd again to go ahead.`); setTimeout(() => { sure = false; }, 6000); break; } sure = false; note("The same seed always grows the same creatures."); restart(n === life.seed ? newSeed() : n); } else note("A seed is a whole number from 1 to 999999999."); break; }
  }
};
$("#who").onclick = async e => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-do]"); if (!b || !s.cast) return; const g = s.cast.genomes[s.picked]!; if (b.dataset.do === "close") choose(-1); if (b.dataset.do === "copy") { const text = write(g); try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { $("#who .gait").textContent = text; } setTimeout(() => { b.textContent = "Copy its code"; }, 1500); } if (b.dataset.do === "race" && life.best) { const mine = ++turn; const best = life.best; news(`${name(g)} against ${name(best.genome)}`); if (await play({ cast: [g, best.genome], stars: [{ i: 0, label: name(g) }, { i: 1, label: g === best.genome ? "" : name(best.genome) }], crowd: false }, mine)) void loop(mine); } };
function table() { const d = $<HTMLDialogElement>("#table"); d.innerHTML = `<h2>Records: ${life.world.name}</h2><table><thead><tr><th>Generation</th><th>Champion</th><th>Distance</th></tr></thead><tbody>${[...life.history].reverse().map(r => `<tr><td>${r.gen}</td><td>${name(r.genome)}</td><td>${r.score.toFixed(1)} m</td></tr>`).join("")}</tbody></table><p><button class="solid">Close</button></p>`; d.querySelector("button")!.onclick = () => d.close(); d.onclick = e => { if (e.target === d) d.close(); }; d.showModal(); }
const canvas = stage.canvas; let downAt: [number, number] | null = null;
canvas.onpointerdown = e => { snd.wakeSound(); closeSheets(); if (make) return make.down(e); downAt = [e.clientX, e.clientY]; };
canvas.onpointermove = e => { if (make) return make.move(e); if (digging) { const i = stage.rows.findIndex(r => r && e.clientY >= r.top && e.clientY < r.bottom); s.hover = i; canvas.style.cursor = i >= 0 ? "pointer" : ""; } else { s.point = near(e.clientX, e.clientY); canvas.style.cursor = s.point >= 0 || e.clientY > stage.ground(0) + 40 ? "pointer" : ""; } };
canvas.onpointerleave = () => { s.point = -1; };
canvas.onpointerup = e => { if (make) return make.up(e); if (!downAt) return; const dy = e.clientY - downAt[1]; downAt = null; if (Math.abs(dy) > 60) { void (dy < 0 ? enterDig() : digging && exitDig()); return; } if (digging) { const i = stage.rows.findIndex(r => r && e.clientY >= r.top && e.clientY < r.bottom); if (i >= 0 && s.fossils[i]) void challenge(s.fossils[i]!.record); else if (e.clientY < stage.ground(1)) void exitDig(); return; } const i = near(e.clientX, e.clientY); if (i >= 0) choose(i === s.picked ? -1 : i); else if (e.clientY > stage.ground(0) + 40) void enterDig(); else choose(-1); };
/** The creature under a point. Those drawn in full come before the crowd behind them. */
function near(x: number, y: number) { for (const front of [true, false]) { let best = -1, gap = 0; for (const p of stage.spots) { const d = Math.hypot(p.x - x, p.y - y) - p.r; if (!!p.front === front && d < gap) { gap = d; best = p.i; } } if (best >= 0) return best; } return -1; }
async function enterDig() { if (digging || !life.history.length || make || breeding) return; if (opening === turn) return hint("You can dig after generation 10", 3000); ++turn; choose(-1); lay(); await dig(true); hint("Press Wake the dead to see them all run again"); }
async function exitDig() { if (!digging) return; const mine = ++turn; await leaveDig(); if (mine !== turn) return; if (s.cast) void loop(mine); else home(); }
let rolled = 0; addEventListener("wheel", (e: WheelEvent) => { if (make || (e.target as HTMLElement).closest(".sheet,dialog")) return; const now = performance.now(); if (now - rolled < 500 || Math.abs(e.deltaY) < 8) return; rolled = now; if (e.deltaY > 0) void enterDig(); else void exitDig(); }, { passive: true });
addEventListener("keydown", (e: KeyboardEvent) => {
  if (e.key === "Escape") { if ($<HTMLDialogElement>("#table").open) return; if (make) { stopMaking(); home(); } else if (!$("#more").hidden || !$("#lands").hidden) { const b = $("#more").hidden ? "#land" : "#menu"; closeSheets(); $(b).focus(); } else if (s.picked >= 0) choose(-1); else if (digging) void exitDig(); return; }
  if (document.activeElement !== canvas) return; if (make) return make.key(e); const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (digging) { if (step) { s.hover = (Math.max(s.hover, step < 0 ? -1 : 0) - step + s.fossils.length) % s.fossils.length; const f = s.fossils[s.hover]!; $("#live").textContent = `${name(f.record.genome)}, generation ${f.record.gen}, ${f.record.score.toFixed(1)} metres`; e.preventDefault(); } if (e.key === "Enter" && s.hover >= 0) void challenge(s.fossils[s.hover]!.record); }
  else if (step && s.cast && s.stars.length) { const at = s.stars.findIndex(q => q.i === s.picked), n = s.stars.length, q = s.stars[((at < 0 && step < 0 ? 0 : at) + step + n) % n]!; choose(q.i); $("#live").textContent = name(s.cast!.genomes[q.i]!); e.preventDefault(); } else if (e.key === "Enter" && s.stars[0]) choose(s.picked < 0 ? s.stars[0].i : -1);
});

// The clock. The physics always moves in whole 1/60 s steps, so what you see is what was scored.
let before = 0, owed = 0; const down = new Map<number, boolean>();
function feet(run_: Runners, stars: number[], loud: number, dust: boolean) { for (const i of stars) { const g = run_.genomes[i]!, from = 1 + g.torso.length; for (let l = 0; l < g.legs.length; l++) { const k = i * B.SIZE + B.HEAD + (from + l) * B.NODE, on = run_.body[k + B.PUSH]! > 0, id = i * 8 + l; if (on && !down.get(id)) { snd.step(run_.body[k + B.R]!, loud); if (dust && i === stars[0] && s.dust.length < 60) s.dust.push({ x: run_.body[k]!, y: run_.body[k + 1]! - run_.body[k + B.R]!, age: 0, size: run_.body[k + B.R]! * 0.8 }); } down.set(id, on); } } }
function tick(now: number) {
  requestAnimationFrame(tick); const dt = Math.min(0.05, (now - before) / 1000 || 0); before = now; s.time += dt; if (make) { make.frame(dt, s); return; }
  s.dig += ((digging ? 1 : 0) - s.dig) * (calm ? 1 : 1 - Math.pow(0.004, dt)); if (Math.abs(s.dig - (digging ? 1 : 0)) < 0.003) s.dig = digging ? 1 : 0;
  owed += dt * 60 * (digging ? 1 : speed); let n = Math.min(12, Math.floor(owed)); owed = Math.min(1, owed - n); for (const d of s.dust) d.age += dt; s.dust = s.dust.filter(d => d.age < 0.45);
  while (n-- > 0) { if (digging) { if (s.wake && s.wake.frame < RACE + flop(life.world)) { s.wake.step(); if (s.wake.frame > 60) feet(s.wake, s.fossils.map((_, i) => i), 0.45, false); } } else if (s.cast && s.cast.frame < RACE + flop(life.world) * 2) { s.cast.step(); if (s.cast.frame > 45) feet(s.cast, s.stars.slice(0, 2).map(q => q.i), 0.8, true); } }
  let high = 0; let lead = -1e9, second = 1e9, front = -1e9; if (s.cast) { for (const q of s.stars) { const v = s.cast.body[q.i * B.SIZE + B.HEAD + B.NODE]! + (q.off ?? 0); lead = Math.max(lead, s.cast.score(q.i)); if (s.picked < 0 || s.picked === q.i) front = Math.max(front, v); if (q === s.stars[0] || s.picked === q.i) high = Math.max(high, s.cast.body[q.i * B.SIZE + B.HEAD + 1]!); if (q.label.startsWith("Generation")) second = v; }
    const x = front, off = s.stars.find(q => q.i === s.picked)?.off ?? 0, room = Math.max(34, (stage.ground(0) - (phone() && !$("#who").hidden ? $("#who").getBoundingClientRect().bottom : stage.under * 0.7)) / (high + 0.8)), wide = Math.min(room, zoomOut && second < 1e8 ? Math.max(26, Math.min(stage.zoom, stage.w * 0.72 / Math.max(3, x - second))) : s.picked >= 0 ? stage.zoom * 1.25 : stage.zoom); stage.shift += (off - stage.shift) * Math.min(1, dt * 8); stage.follow(s, dt, zoomOut && wide < stage.zoom ? x - stage.w / stage.scale * 0.24 : x, wide); if (!digging) far(s.picked >= 0 ? s.cast.score(s.picked) : lead);
    // Old bones light up as the leader goes by.
    if (!digging) for (const f of s.fossils) if (s.time - f.lit > 6 && Math.abs(s.cast.body[(s.picked >= 0 ? s.picked : s.stars[0]!.i) * B.SIZE + B.HEAD + B.NODE]! - START - f.story.rest) < 0.12 && s.cast.frame < RACE && speed <= 1) f.lit = s.time;
  } else if (!digging) far(0);
  if (digging) far(s.wake ? Math.max(0, ...s.fossils.map((_, i) => s.wake!.score(i))) : life.best?.score ?? 0);
  const deep = $("#dock").offsetHeight; if (deep !== stage.dock) { stage.dock = deep; document.documentElement.style.setProperty("--dock", `${deep}px`); } stage.aside = !$("#who").hidden && stage.w >= 640; const top = $("#top").getBoundingClientRect(); stage.under = top.bottom; stage.words = top.right; stage.draw(s); gait();
}
addEventListener("resize", () => { stage.resize(); lay(); }); stage.resize(); dress(); sub(); button(); requestAnimationFrame(tick);
if (!blood) console.info("This browser cannot run the WebAssembly engine, so the TypeScript copy is running. Results are the same.");
if (back && life.best) { lay(); news(`Welcome back to generation ${life.gen - 1}`, 3000); const mine = ++turn; shownLeader = life.herd[0]!.family; put(duel(life.best, rival(), null)); void loop(mine); }
else if (calm) { waiting = true; button(); news("400 creatures. None of them can walk yet.", 0); far(0); } else void intro();
// For tests in a hidden browser.
(window as any).evolve = { get life() { return life; }, get idle() { return work; }, replay: () => Life.replay(life.seed, life.log, life.gen, racer), s, stage, blood, racer };
