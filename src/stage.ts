// Draws the place: sky, herd, turf, and the soil with its champions. It reads the game and never changes it.
import * as B from "./body.ts";
import { BONE, INK, bones, coat, creature, shape, type Shape } from "./draw.ts";
import { Crowd } from "./crowd.ts";
import type { Genome } from "./genome.ts";
import { START } from "./genome.ts";
import { RACE } from "./evolve.ts";
import { flop, type Record, type Runners, type Story } from "./life.ts";
import { name } from "./names.ts";
import { ramp, type World } from "./worlds.ts";

export interface Skin { sky: string; sun: string; far: string; near: string; crowd: string; turf: string; soil: string; deep: string }
export const SKINS: { [id: string]: Skin } = {
  meadow: { sky: "#ffc53d", sun: "#ffd876", far: "#fbb52c", near: "#f5a61d", crowd: "#d98a14", turf: "#e8432e", soil: "#0f4a55", deep: "#0c3f4b" },
  hills: { sky: "#ff9d86", sun: "#ffb7a3", far: "#fb8c75", near: "#f27a64", crowd: "#d2604d", turf: "#ffd23f", soil: "#4b2350", deep: "#3f1c45" },
  steps: { sky: "#9be0c8", sun: "#bdeedd", far: "#86d3b9", near: "#70c5a9", crowd: "#4fa78b", turf: "#ff7a4d", soil: "#233a66", deep: "#1c3059" },
  ice: { sky: "#d5ecf7", sun: "#eef8fd", far: "#bfe0f0", near: "#a8d3e8", crowd: "#83b6d1", turf: "#ffffff", soil: "#1d5a86", deep: "#174c74" },
  moon: { sky: "#b3b1dd", sun: "#fdf6e0", far: "#a19fd0", near: "#8f8dc2", crowd: "#8583bc", turf: "#f4ead2", soil: "#38335f", deep: "#2e2a52" },
};
/** A runner drawn in full. Only those with a label are named all the time. `back` is a lane behind the first: 1, 2, 3.
 *  `off` is how far behind the line it lined up, so that bodies do not start in a heap. Its distance counts from there. */
export interface Star { i: number; label: string; back?: number; off?: number }
/** The rest of the herd lines up in rows on the hillside, nearest row first, always behind the line. */
const ROWS = [0.6, 0.5, 0.41, 0.33, 0.26], LANE = 0.13;
const row = (i: number) => ({ r: i % ROWS.length, off: -((Math.floor(i / ROWS.length) + (i * 7919 % 97) / 97) * 0.55) });
export const behind = (i: number) => row(i).off;
export interface Fossil { record: Record; story: Story; shape: Shape; /** When it last lit up. */ lit: number; /** When it was laid down. */ born: number }
export interface Scene {
  time: number; world: World; cast: Runners | null; stars: Star[]; crowd: boolean; picked: number; /** The runner under the pointer. */ point: number; fossils: Fossil[]; /** 0 is the race, 1 is the dig. */ dig: number;
  wake: Runners | null; hover: number; calm: boolean; dust: { x: number; y: number; age: number; size: number }[]; /** The creature maker is open: no bones and no metres. */ still: boolean;
}
const FONT = "\"Schibsted Grotesk Variable\", system-ui, sans-serif", ease = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t;

export class Stage {
  readonly c: CanvasRenderingContext2D; w = 0; h = 0; x = START - 3; scale = 100; dock = 110; /** Bottom of the words at the top left. */ under = 200; /** Right edge of those words. */ words = 300; private crowd = new Crowd();
  /** Where things were last drawn, for clicks: runners and dig rows. */
  spots: { i: number; x: number; y: number; r: number; /** Drawn in full, so it wins a click over the crowd. */ front?: boolean }[] = [];
  /** How far the metre marks and the bones are moved, so that they fit a creature that lined up behind the start. */
  shift = 0; /** A panel covers the right side, so the leader stays more to the left. */ aside = false; rows: { top: number; bottom: number }[] = [];
  constructor(readonly canvas: HTMLCanvasElement) { this.c = canvas.getContext("2d", { alpha: false })!; }
  resize() { const d = Math.min(2, devicePixelRatio || 1), r = this.canvas.getBoundingClientRect(); this.w = r.width; this.h = r.height; this.canvas.width = Math.round(r.width * d); this.canvas.height = Math.round(r.height * d); this.c.setTransform(d, 0, 0, d, 0, 0); }
  /** Pixels per metre in the race. Very wide windows show more sky, not smaller creatures. */
  get zoom() { return this.w < 640 ? Math.min(this.w / 4.5, this.h * 0.64 / 4) : Math.max(60, Math.min(170, this.w / 11, this.h * 0.64 / 4)); }
  /** Where on the screen the leader stays, from left to right. */
  get lead() { return this.w < 640 ? 0.62 : this.aside ? 0.4 : 0.6; }
  /** Moves the camera towards the leader. */
  follow(s: Scene, dt: number, to: number, scale: number) { const k = s.calm ? 1 : 1 - Math.pow(0.02, dt); this.scale += (scale - this.scale) * (s.calm ? 1 : 1 - Math.pow(0.12, dt)); const want = to - this.w / this.scale * this.lead; this.x += (want - this.x) * k; }
  cut(to: number) { this.scale = this.zoom; this.x = to - this.w / this.scale * this.lead; }
  /** Where the ground is when a panel covers the bottom of a narrow window. */
  low = 0;
  ground(dig: number) { return mix(this.low || this.h * (this.w < 640 ? 0.68 : 0.64), Math.max(120, this.h * 0.2), ease(dig)); }

  draw(s: Scene) {
    const { c, w, h } = this, skin = SKINS[s.world.id]!, dig = ease(s.dig), line = this.ground(s.dig); this.spots = []; this.rows = [];
    c.globalAlpha = 1; c.fillStyle = skin.sky; c.fillRect(0, 0, w, h);
    const sun = Math.min(w, h) * 0.24; c.fillStyle = skin.sun; c.beginPath(); c.arc(w * 0.76, line - h * 0.3 + dig * h * 0.1, sun, 0, 7); c.fill();
    if (s.world.id === "moon") { c.fillStyle = "#efe6c8"; for (const [x, y, r] of [[-0.35, -0.3, 0.17], [0.3, 0.1, 0.24], [-0.15, 0.42, 0.13], [0.35, -0.5, 0.1]] as const) { c.beginPath(); c.arc(w * 0.76 + x * sun, line - h * 0.3 + dig * h * 0.1 + y * sun, r * sun, 0, 7); c.fill(); } }
    this.scenery(skin, s, line);
    if (dig < 0.98) this.race(s, skin, line, dig);
    this.soil(s, skin, line, dig);
  }
  private scenery(skin: Skin, s: Scene, line: number) {
    const { c, w } = this, kind = s.world.id;
    for (const [tone, part, tall, long, seed] of [[skin.far, 0.12, 0.24, 520, 3], [skin.near, 0.3, 0.13, 340, 8]] as const) {
      const off = this.x * this.scale * part; c.fillStyle = tone; c.beginPath(); c.moveTo(0, line);
      for (let k = Math.floor(off / long) - 1; k * long - off < w + long; k++) {
        const x = k * long - off, up = this.h * tall * (0.55 + ((k * 7919 + seed * 31) % 97 + 97) % 97 / 200);
        if (kind === "steps") { c.lineTo(x, line - up); c.lineTo(x + long, line - up); } else if (kind === "ice") { c.lineTo(x, line - this.h * tall * 0.2); c.lineTo(x + long * 0.35, line - up * 1.15); c.lineTo(x + long * 0.55, line - up * 0.6); c.lineTo(x + long * 0.72, line - up * 0.85); } else { const low = this.h * tall * 0.24; c.lineTo(x, line - low); c.bezierCurveTo(x + long * 0.3, line - up * 1.5, x + long * 0.7, line - up * 1.5, x + long, line - low); }
      }
      c.lineTo(w + long, line); c.closePath(); c.fill();
    }
  }
  /** Screen x for a distance from the start line, somewhere between the race view and the dig view. */
  private across(metres: number, dig: number, most: number) { const side = this.w < 640 ? 92 : 96, live = (START + metres + this.shift - this.x) * this.scale, all = side + metres * (this.w - side - (this.w < 640 ? 116 : 150)) / Math.max(4, most); return mix(live, all, dig); }

  private race(s: Scene, skin: Skin, line: number, dig: number) {
    const { c, w } = this, k = this.scale, land = s.world.land, left = this.x, right = left + w / k; c.save(); c.globalAlpha = 1 - dig; c.translate(-left * k, line); c.scale(k, -k);
    if (s.cast && s.crowd) {
      const stars = new Set(s.stars.map(q => q.i)), b = s.cast.body, d = this.canvas.width / w, list = s.cast.genomes, eye = w / k * this.lead; this.crowd.start();
      // Far rows first. A row is smaller, higher and paler the farther away it is, and moves past more slowly.
      for (let r = ROWS.length - 1; r >= 0; r--) for (let i = r; i < list.length; i += ROWS.length) {
        const o = i * B.SIZE, size = ROWS[r]!, x = b[o + B.HEAD + B.NODE]!, to = eye - (left + eye - behind(i)) * size, at = x * size + to, lift = 0.35 + r * 0.36; if (stars.has(i) || at < -1 || at > w / k + 1) continue;
        this.crowd.body(b, o, list[i]!, size, to, lift, r * LANE + (i * 31 % 7) * 0.07); this.spots.push({ i, x: at * k, y: line - (b[o + B.HEAD + B.NODE + 1]! * size + lift) * k, r: 0.7 * size * k });
      }
      const pic = this.crowd.draw(this.canvas.width, this.canvas.height, k * d, line * d, skin.crowd, skin.near); if (pic) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(pic, 0, 0); c.restore(); }
    }
    c.fillStyle = skin.sun; for (const d of s.dust) { const t = d.age / 0.45; if (t < 1) { c.globalAlpha = (1 - t) * (1 - dig); c.beginPath(); c.arc(d.x - t * 0.12, d.y + 0.05 + t * 0.1, d.size * (0.5 + t), 0, 7); c.fill(); } } c.globalAlpha = 1 - dig;
    // The turf follows the land.
    const from = Math.floor(left * 4) - 1, to = Math.ceil(right * 4) + 1, edge = new Path2D(); edge.moveTo(from / 4, ramp(land, from / 4)); for (let i = from + 1; i <= to; i++) edge.lineTo(i / 4, ramp(land, i / 4)); edge.lineTo(to / 4, -1); edge.lineTo(from / 4, -1); edge.closePath();
    const front = () => { c.save(); c.fillStyle = skin.soil; c.fill(edge); c.lineWidth = 0.15; c.strokeStyle = skin.turf; c.save(); c.clip(edge); c.stroke(edge); c.restore(); c.restore(); };
    front();
    const shapes = s.cast ? s.stars.map(q => ({ q, s: shape(s.cast!.body, q.i * B.SIZE, s.cast!.genomes[q.i]!) })) : [];
    for (const { q, s: body } of [...shapes].reverse()) {
      const { x, size, lift } = lane(q, body.x, land); if (x < left - 3 || x > right + 3) continue; const g = s.cast!.genomes[q.i]!, picked = s.picked === q.i;
      c.save(); c.translate(x, lift); c.scale(size, size); c.translate(-body.x, 0); creature(c, body, g, { out: s.cast!.out(q.i), rest: !!s.cast!.made[q.i], time: s.time, id: q.i, pulls: picked ? pulls(s.cast!, q.i) : undefined }); c.restore(); // Everything you can see of it can be clicked: head, torso, hips, legs and feet.
      const spot = (px: number, py: number, r: number) => this.spots.push({ i: q.i, x: (x + (px - body.x) * size - left) * k, y: line - (py * size + lift) * k, r: r * size * k + 6, front: true });
      spot(body.x, body.y, 0.3); for (const p of [body.head, ...body.torso]) spot(p.x, p.y, p.r); for (const h of body.hips) for (const t of [0.35, 0.7, 1]) spot((h.a.x + h.b.x) / 2 * (1 - t) + h.foot.x * t, (h.a.y + h.b.y) / 2 * (1 - t) + h.foot.y * t, 0.13);
    }
    // A flag where the count stopped, because a body can still tumble on.
    const told = s.stars.find(q => q.i === s.picked) ?? s.stars[0];
    if (told && s.cast?.out(told.i) && !s.cast.made[told.i] && s.cast.score(told.i) > 0.3) { const x = START + s.cast.score(told.i) + (told.off ?? 0), y = ramp(land, x); c.fillStyle = INK; c.fillRect(x - 0.02, y, 0.04, 0.75); c.fillStyle = BONE; c.beginPath(); c.moveTo(x + 0.02, y + 0.75); c.lineTo(x + 0.4, y + 0.62); c.lineTo(x + 0.02, y + 0.48); c.fill(); }
    c.restore();
    // Names, and signs for those who have dropped out of sight.
    c.save(); c.globalAlpha = 1 - Math.min(1, dig * 3); c.textAlign = "center"; let late = 0; const taken: { x: number; y: number; w: number }[] = [];
    const tops = shapes.map(({ q, s: b }) => { const { x, size, lift } = lane(q, b.x, land); return { q, x: (x - left) * k, top: line - (b.top * size + lift) * k, r: 0.8 * size * k, always: !!q.label }; }), seen = this.spots.find(p => p.i === s.point);
    if (seen && s.cast && !tops.some(o => o.q.i === s.point)) tops.push({ q: { i: s.point, label: "" }, x: seen.x, top: seen.y - seen.r, r: seen.r, always: false });
    for (const { q, x, top, r, always } of tops) {
      if (!always && q.i !== s.point && q.i !== s.picked) continue; const text = q.label || name(s.cast!.genomes[q.i]!); c.font = `700 ${this.w < 640 ? 16 : 19}px ${FONT}`; const wide = c.measureText(text).width, mid = Math.max(wide / 2 + 14, Math.min(w - wide / 2 - 14, x));
      if (always && x < 10) { const edge = Math.max(18, Math.min(56, w * 0.036)), y = Math.max(this.under + 34, 0) + late++ * 25; c.textAlign = "left"; c.fillStyle = INK; c.fillText(`${text}, ${Math.max(0, s.cast!.score(q.i)).toFixed(1)} m`, edge + 18, y); c.beginPath(); c.moveTo(edge + 9, y - 11); c.lineTo(edge, y - 5.5); c.lineTo(edge + 9, y); c.fill(); c.textAlign = "center"; continue; }
      let y = top - 18; for (const o of tops) if (Math.abs(o.x - mid) < wide / 2 + r + o.r - 0.3 * k) y = Math.min(y, o.top - 18); for (let t = 0; t < 6 && taken.some(p => Math.abs(p.x - mid) < (p.w + wide) / 2 + 8 && Math.abs(p.y - y) < 27); t++) y -= 28; if (y - 22 < this.under && mid - wide / 2 - 12 < this.words) { if (q !== s.stars[0]) continue; y = this.under + 26; } taken.push({ x: mid, y, w: wide });
      // A backing of sky keeps the name readable over the herd.
      c.fillStyle = skin.sky; c.beginPath(); c.roundRect(mid - wide / 2 - 9, y - 20, wide + 18, 30, 10); c.fill(); c.fillStyle = INK; c.fillText(text, mid, y); c.fillStyle = coat(s.cast!.genomes[q.i]!)[0]; c.fillRect(mid - wide / 2, y + 4, wide, 3);
    }
    c.restore();
  }

  private soil(s: Scene, skin: Skin, line: number, dig: number) {
    const { c, w, h } = this, n = s.fossils.length, most = Math.max(4, ...s.fossils.map(f => Math.max(f.record.score, f.story.rest))), bottom = h - this.dock, tall = Math.min(96, (bottom - line - 14) / Math.max(1, n));
    // Under a bumpy race the turf hangs a little lower, so the soil starts below it.
    c.fillStyle = skin.soil; c.fillRect(0, line + (dig < 0.98 ? 0.4 * this.scale * (1 - dig) : 0), w, h); if (dig > 0) { c.globalAlpha = dig; c.fillStyle = skin.soil; c.fillRect(0, line, w, h); c.fillStyle = skin.turf; c.fillRect(0, line, w, 12); c.globalAlpha = 1; }
    // Metres, cut into the turf.
    c.textAlign = "center"; c.font = `600 16px ${FONT}`; c.fillStyle = BONE;
    if (dig < 0.5 && !(s.still && !s.cast)) { c.globalAlpha = 1 - dig * 2; const every = this.scale > 40 ? 5 : 10; for (let m = 0; m < 400; m += every) { const x = (START + m + this.shift - this.x) * this.scale; if (x < -30) continue; if (x > w + 30) break; c.fillRect(x - 1, line + 0.2 * this.scale, 2, 9); c.fillText(m ? `${m} m` : "Start", x, line + 0.2 * this.scale + 28); } c.globalAlpha = 1; }
    const latest = Math.max(...s.fossils.map(f => f.lit), -9), live = line + 0.55 * this.scale;
    if (!s.still) s.fossils.forEach((f, i) => {
      const row = n - 1 - i, top = line + 14 + row * tall, base = mix(Math.min(live + 0.8 * this.scale, bottom - 6), top + tall - 5, dig), size = mix(this.scale * 0.55, Math.min(this.scale * 0.6, tall / 2.05), dig), x = this.across(f.story.rest, dig, most), tone = blend(coat(f.record.genome)[0], "#ffffff", 0.3), glow = Math.max(0, 1 - (s.time - f.lit) / 1.4), age = s.time - f.born, sink = s.calm ? 1 : Math.min(1, age / 0.7);
      if (dig > 0) {
        this.rows[i] = { top, bottom: top + tall }; c.globalAlpha = dig; if (row % 2) { c.fillStyle = skin.deep; c.fillRect(0, top, w, tall); } if (s.hover === i) { c.fillStyle = "#ffffff18"; c.fillRect(0, top, w, tall); }
        // Its footprints.
        const upto = s.wake && !s.wake.done ? s.wake.body[i * B.SIZE + B.SCORE]! + 0.3 : 1e9; c.fillStyle = tone; for (const [m, r] of f.story.prints) { if (m > upto) break; const px = this.across(m, dig, most); c.beginPath(); c.ellipse(px, base + 1, Math.max(2, r * size * 1.1), 2.2, 0, 0, 7); c.fill(); }
        c.fillStyle = BONE; c.textAlign = "left"; c.font = `700 ${tall < 26 ? 12 : 15}px ${FONT}`; c.fillText(`${f.record.gen}`, 18, top + tall / 2 + 5); c.textAlign = "right"; const far = s.wake ? Math.max(0, s.wake.score(i)) : f.record.score; c.fillText(`${far.toFixed(1)} m`, w - 18, top + tall / 2 + 5);
        c.globalAlpha = 1;
      }
      if (x < -120 || x > w + 120) return;
      c.save(); c.globalAlpha = 1; c.translate(x, base - (1 - ease(sink)) * 1.2 * this.scale); const pop = 1 + 0.25 * glow * (s.calm ? 0 : 1); c.scale(size * pop, -size * pop); c.translate(-f.shape.x, -ramp(s.world.land, f.shape.x)); bones(c, f.shape, blend(blend(skin.soil, BONE, s.wake && !s.wake.done ? 0.4 : mix(0.82, 1, dig)), "#ffe45c", glow), dig > 0.5 && row % 2 ? skin.deep : skin.soil); c.restore();
      if (glow > 0 && dig < 0.5 && f.lit === latest && base + 30 < bottom) { c.globalAlpha = Math.min(1, glow * 2) * (1 - dig * 2); c.fillStyle = BONE; c.textAlign = "center"; c.font = `600 16px ${FONT}`; c.fillText(`Generation ${f.record.gen} stopped here`, x, base + 24); c.globalAlpha = 1; }
      if (dig > 0.5 && s.hover === i) { c.globalAlpha = 1; c.fillStyle = BONE; c.font = `600 17px ${FONT}`; const text = `${name(f.record.genome)}. Click to race`, room = c.measureText(text).width, right = x + size * 1.2 + room < w - 90; c.textAlign = right ? "left" : "right"; c.fillText(text, right ? x + size * 1.2 : x - size * 1.2, top + tall / 2 + 5); }
      if (s.wake && dig > 0.5) { const body = shape(s.wake.body, i * B.SIZE, f.record.genome); c.save(); c.globalAlpha = dig; c.translate(this.across(body.x - s.wake.body[i * B.SIZE + B.START]!, dig, most), base); c.scale(size, -size); c.translate(-body.x, -ramp(s.world.land, body.x)); if (!(s.wake.done && s.wake.frame >= RACE + flop(s.world))) creature(c, body, f.record.genome, { out: s.wake.out(i), rest: !!s.wake.made[i], time: s.time, id: i }); c.restore(); }
    });
    if (dig > 0.5) { c.globalAlpha = (dig - 0.5) * 2; c.fillStyle = INK; c.font = `600 16px ${FONT}`; c.textAlign = "left"; c.fillText("Generation", 18, line - 10); c.textAlign = "right"; c.fillText("Distance", w - 18, line - 10); c.globalAlpha = 1; }
  }
}
/** How large and how high a star is drawn: lanes at the back are smaller. */
const lane = (q: Star, from: number, land: Float64Array) => { const x = from + (q.off ?? 0), size = 1 - 0.12 * (q.back ?? 0), low = ramp(land, from); return { x, size, lift: 0.3 * (q.back ?? 0) + ramp(land, x) - low * size }; };
/** How hard each muscle of a runner pulls now, from -1 (short) to 1 (long), two for each limb. */
export function pulls(run: Runners, i: number): number[] {
  const o = i * B.SIZE, g = run.genomes[i]!, t = run.body[o + B.TICK]! / 480, out: number[] = [];
  for (const l of g.tail ? [...g.legs, g.tail] : g.legs) for (const p of [l.pa, l.pb]) { const beat = t * g.rate + p.phase, part = beat - Math.floor(beat), u = part < p.duty ? part / p.duty : (part - p.duty) / (1 - p.duty), bump = 4 * u * (1 - u); out.push(run.out(i) || t < 1 ? 0 : (part < p.duty ? bump : -bump) * p.amp / 0.25); }
  return out;
}
export function blend(a: string, b: string, t: number) { const n = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16); return `#${[1, 3, 5].map(i => Math.round(mix(n(a, i), n(b, i), t)).toString(16).padStart(2, "0")).join("")}`; }
/** Picks a shape for a fossil from its story. */
export const fossil = (record: Record, story: Story, time: number): Fossil => ({ record, story, shape: shape(story.body, 0, record.genome as Genome), lit: -9, born: time });
