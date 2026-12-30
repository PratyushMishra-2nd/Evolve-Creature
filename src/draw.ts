// Draws one creature from its live body. Everything here is looks only: knees, eyes and squash never touch the physics.
import * as B from "./body.ts";
import type { Genome } from "./genome.ts";
export const INK = "#0a2a33", BONE = "#fff1cf";
/** Body, underside and far-leg colours. A family keeps its colour for life. */
export const COATS: [string, string, string][] = [
  ["#ff4f9a", "#d81f72", "#a81558"], ["#7b45ff", "#5522d6", "#3f16a6"], ["#2f6bff", "#1746cf", "#1035a0"], ["#12b886", "#088a66", "#056a4f"], ["#f4432c", "#bf2314", "#94180d"], ["#c43be0", "#9320ad", "#711586"],
  ["#1fa8ef", "#0d7cbc", "#095f92"], ["#5cb51f", "#3f8810", "#2e680a"], ["#fff3dc", "#e2bf94", "#bd9566"], ["#9c5a34", "#733c1e", "#572b13"], ["#35507a", "#223657", "#172741"], ["#ff8a5c", "#dd5c2b", "#ae4218"],
];
export const coat = (g: Genome) => COATS[Math.floor(g.hue * COATS.length) % COATS.length]!;

export type P = { x: number; y: number; r: number };
/** Adds the skin around two circles: a tapered sausage. */
function link(c: Path2D, a: P, b: P) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d <= Math.abs(a.r - b.r) + 1e-6) { const o = a.r > b.r ? a : b; c.moveTo(o.x + o.r, o.y); c.arc(o.x, o.y, o.r, 0, Math.PI * 2); return; }
  const at = Math.atan2(dy, dx), open = Math.acos((a.r - b.r) / d);
  c.moveTo(a.x + Math.cos(at + open) * a.r, a.y + Math.sin(at + open) * a.r); c.arc(a.x, a.y, a.r, at + open, at - open + Math.PI * 2); c.arc(b.x, b.y, b.r, at - open, at + open); c.closePath();
}
/** A filled triangle, always wound the same way round, so that overlaps never leave a hole. */
function tri(c: Path2D, a: P, b: P, d: P) { const flip = (b.x - a.x) * (d.y - a.y) < (b.y - a.y) * (d.x - a.x); c.moveTo(a.x, a.y); c.lineTo(flip ? d.x : b.x, flip ? d.y : b.y); c.lineTo(flip ? b.x : d.x, flip ? b.y : d.y); c.closePath(); }
/** Bends a limb of fixed length between hip and foot. The knee is where two circles would meet. */
function knee(h: P, f: P, long: number, side: number) { const dx = f.x - h.x, dy = f.y - h.y, d = Math.max(0.01, Math.hypot(dx, dy)), up = Math.sqrt(Math.max(0, long * long - d * d)) / 2 * side; return { x: (h.x + f.x) / 2 - dy / d * up, y: (h.y + f.y) / 2 + dx / d * up }; }

export interface Shape { near: Path2D; far: Path2D; torso: P[]; head: P; hips: { a: P; b: P; foot: P }[]; x: number; y: number; vx: number; vy: number; top: number }
/** Where the parts of a body go. A figure is drawn from sausages between two circles, triangles and feet. */
export interface Pen { sausage(a: P, b: P, far: boolean): void; triangle(a: P, b: P, c: P): void; foot(f: P, far: boolean): void }
interface Pose { torso: P[]; head: P; hips: Shape["hips"] }
export function pose(b: Float64Array, o: number, g: Genome, pen: Pen): Pose {
  const at = (i: number): P => { const k = o + B.HEAD + i * B.NODE; return { x: b[k]!, y: b[k + 1]!, r: b[k + B.R]! }; }, t = g.torso.length, torso = g.torso.map((_, i) => at(1 + i)), head = at(0), feet = g.legs.map((_, i) => at(1 + t + i)), hips: Shape["hips"] = [];
  let floor = head.y; for (const p of [...torso, ...feet]) floor = Math.min(floor, p.y - p.r);
  // Every other leg is on the far side, so the body has some depth.
  g.legs.forEach((l, i) => {
    const f = feet[i]!, a = torso[l.a]!, c = torso[l.b]!, hip = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, r: Math.min(0.15, Math.max(0.09, (a.r + c.r) * 0.32)) }, ra = g.torso[l.a]!, rb = g.torso[l.b]!, rest = Math.hypot(l.x - (ra.x + rb.x) / 2, l.y - (ra.y + rb.y) / 2), far = i % 2 === 1, k = { ...knee(hip, f, rest * 1.12, 1), r: 0.075 };
    k.y = Math.max(k.y, floor + 0.09); hips.push({ a, b: c, foot: f }); pen.sausage(hip, k, far); pen.sausage(k, { x: f.x, y: f.y + f.r * 0.25, r: 0.055 }, far); pen.foot(f, far);
  });
  if (g.tail) { const l = g.tail, f = at(1 + t + g.legs.length), a = torso[l.a]!, c = torso[l.b]!, root = a.x < c.x ? a : c, m = { x: (root.x + f.x) / 2, y: (root.y + f.y) / 2 - 0.05, r: 0.085 }; hips.push({ a, b: c, foot: f }); pen.sausage({ ...root, r: root.r * 0.7 }, m, true); pen.sausage(m, { ...f, r: f.r * 0.8 }, true); }
  for (let i = 0; i < t; i++) for (let j = i + 1; j < t; j++) { pen.sausage(torso[i]!, torso[j]!, false); for (let k = j + 1; k < t; k++) pen.triangle(torso[i]!, torso[j]!, torso[k]!); }
  const near = (p: P) => (p.x - head.x) ** 2 + (p.y - head.y) ** 2, [n1, n2] = [...torso].sort((p, q) => near(p) - near(q)) as [P, P]; pen.sausage(head, { ...n1, r: n1.r * 0.9 }, false); pen.sausage({ ...head, r: head.r * 0.8 }, { ...n2, r: n2.r * 0.7 }, false); pen.triangle(head, n1, n2);
  return { torso, head, hips };
}
export function shape(b: Float64Array, o: number, g: Genome): Shape {
  const near = new Path2D(), far = new Path2D(), { torso, head, hips } = pose(b, o, g, { sausage: (a, c, f) => link(f ? far : near, a, c), triangle: (a, c, d) => tri(near, a, c, d), foot: (f, isFar) => { const into = isFar ? far : near; into.moveTo(f.x + f.r * 1.5, f.y - f.r * 0.15); into.ellipse(f.x + f.r * 0.25, f.y - f.r * 0.15, f.r * 1.25, f.r * 0.85, 0, 0, Math.PI * 2); } });
  const k = o + B.HEAD + B.NODE, t = torso.length; let top = head.y + head.r; for (const p of torso) top = Math.max(top, p.y + p.r);
  return { near, far, torso, head, hips, x: torso.reduce((s, p) => s + p.x, 0) / t, y: torso.reduce((s, p) => s + p.y, 0) / t, vx: b[k + B.VX]!, vy: b[k + B.VY]!, top };
}
export interface Look { /** Fainted. */ out: boolean; /** Finished, and asleep where it lies. */ rest?: boolean; time: number; id: number; /** Shows the muscles: how hard each pulls, -1 to 1, two for each limb. */ pulls?: number[]; happy?: boolean }
/** Draws a whole creature. The canvas is already scaled to metres, with y up. */
export function creature(c: CanvasRenderingContext2D, s: Shape, g: Genome, look: Look) {
  const [skin, under, behind] = coat(g), line = 0.055; c.lineJoin = "round"; c.lineCap = "round";
  c.strokeStyle = INK; c.lineWidth = line * 2; c.stroke(s.far); c.fillStyle = behind; c.fill(s.far); c.stroke(s.near); c.fillStyle = under; c.fill(s.near);
  c.save(); c.clip(s.near); c.translate(-0.03, 0.055); c.fillStyle = skin; c.fill(s.near); c.translate(0.03, -0.055);
  if (look.pulls) s.hips.forEach((h, i) => { for (const [k, from] of [h.a, h.b].entries()) spindle(c, from, h.foot, look.pulls![i * 2 + k] ?? 0, under); }); else marks(c, s, g, under);
  c.restore();
  c.fillStyle = "#ffffffcc"; for (const p of [s.head, ...s.torso]) { if (p.r < 0.12) continue; c.beginPath(); c.ellipse(p.x - p.r * 0.45, p.y + p.r * 0.5, p.r * 0.2, p.r * 0.1, 0.7, 0, 7); c.fill(); }
  face(c, s, look);
}
function spindle(c: CanvasRenderingContext2D, a: P, b: P, pull: number, rest: string) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, wide = 0.04 + 0.05 * Math.max(0, -pull), nx = -dy / d * wide * 2, ny = dx / d * wide * 2, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx + nx, my + ny, b.x, b.y); c.quadraticCurveTo(mx - nx, my - ny, a.x, a.y); c.fillStyle = pull < -0.05 ? "#ffe45c" : rest; c.fill();
}
/** Spots or stripes, inherited with small changes. */
function marks(c: CanvasRenderingContext2D, s: Shape, g: Genome, tone: string) {
  const kind = g.mark % 4, a = s.torso[0]!, b = s.torso[1]!; c.fillStyle = c.strokeStyle = tone;
  if (kind === 1) for (let i = 0; i < 5; i++) { const p = s.torso[i % s.torso.length]!, turn = (g.mark >> 2) + i * 2.4, far = p.r * (0.35 + (i % 3) * 0.3); c.beginPath(); c.arc(p.x + Math.cos(turn) * far, p.y + Math.sin(turn) * far, 0.035 + (i % 2) * 0.022, 0, 7); c.fill(); }
  if (kind === 2) { c.lineWidth = 0.055; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; for (const v of [0.1, 0.5, 0.9]) { const x = a.x + dx * v, y = a.y + dy * v; c.beginPath(); c.moveTo(x - dy / d * 0.4, y + dx / d * 0.4); c.lineTo(x + dy / d * 0.02, y - dx / d * 0.02); c.stroke(); } }
}
function face(c: CanvasRenderingContext2D, s: Shape, look: Look) {
  const { x, y, r } = s.head, wide = Math.max(0.12, r * 0.74), turn = look.out ? 0 : Math.max(-1, Math.min(1, s.vx / 2)), drop = Math.max(-1, Math.min(1, s.vy / 2)), blink = look.rest || !look.out && (look.time + look.id * 0.77) % 3.1 < 0.11, scared = !look.rest && (s.vy < -2.4 || s.vy > 4);
  for (const side of [-1, 1]) {
    const ex = x + r * 0.28 + side * wide * 0.72, ey = y + r * 0.34, er = wide * (scared ? 0.88 : 0.76);
    c.beginPath(); c.arc(ex, ey, er, 0, 7); c.fillStyle = "#fff"; c.lineWidth = 0.028; c.strokeStyle = INK; if (blink) { c.lineWidth = 0.036; c.beginPath(); c.arc(ex, ey + er * 0.35, er * 0.66, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); continue; } c.fill(); c.stroke();
    if (look.out) { const q = er * 0.5; c.lineWidth = 0.034; c.beginPath(); c.moveTo(ex - q, ey - q); c.lineTo(ex + q, ey + q); c.moveTo(ex - q, ey + q); c.lineTo(ex + q, ey - q); c.stroke(); }
    else { c.fillStyle = INK; c.beginPath(); c.arc(ex + turn * er * 0.38, ey + drop * er * 0.3, er * 0.5, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(ex + turn * er * 0.38 + er * 0.16, ey + drop * er * 0.3 + er * 0.2, er * 0.15, 0, 7); c.fill(); }
  }
  c.strokeStyle = INK; c.lineWidth = 0.028; c.beginPath(); const mx = x + r * 0.42, my = y - r * 0.38;
  if (look.out && !look.rest) { c.moveTo(mx - r * 0.25, my); c.quadraticCurveTo(mx - r * 0.1, my + r * 0.2, mx, my); c.quadraticCurveTo(mx + r * 0.1, my - r * 0.2, mx + r * 0.25, my); } else if (scared) c.ellipse(mx, my - r * 0.05, r * 0.13, r * 0.19, 0, 0, 7); else c.arc(mx, my + r * 0.14, r * 0.3, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
}
/** Bones for the soil: the same parts, lying as they stopped, with a skull. */
export function bones(c: CanvasRenderingContext2D, s: Shape, tone = BONE, soil = INK) {
  c.strokeStyle = c.fillStyle = tone; c.lineCap = "round"; const rod = (a: P, b: P, w: number) => { c.lineWidth = w; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }, knob = (p: P, r: number) => { c.beginPath(); c.arc(p.x - r * 0.55, p.y + r * 0.5, r, 0, 7); c.arc(p.x + r * 0.55, p.y - r * 0.5, r, 0, 7); c.fill(); };
  const t = s.torso; for (let i = 0; i < t.length; i++) { rod(t[i]!, t[(i + 1) % t.length]!, 0.095); knob(t[i]!, 0.1); }
  let neck = t[0]!; for (const p of t) if (Math.hypot(p.x - s.head.x, p.y - s.head.y) < Math.hypot(neck.x - s.head.x, neck.y - s.head.y)) neck = p; rod(s.head, neck, 0.1);
  for (const h of s.hips) { rod({ x: (h.a.x + h.b.x) / 2, y: (h.a.y + h.b.y) / 2, r: 0 }, h.foot, 0.085); knob(h.foot, 0.075); }
  const { x, y } = s.head, r = Math.max(0.2, s.head.r * 1.25); c.beginPath(); c.arc(x, y + r * 0.15, r, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - r * 0.45, y - r * 1.2, r * 1.1, r * 0.7, r * 0.2); c.fill(); c.fillStyle = soil; for (const e of [-0.32, 0.45]) { c.beginPath(); c.arc(x + r * e, y + r * 0.1, r * 0.27, 0, 7); c.fill(); }
}
