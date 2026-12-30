// A creature as a short piece of text. Genes are multiples of 1/4096, so nothing is lost on the way.
import { LIMITS, type Genome, type Limb, type Part, type Pull } from "./genome.ts";
const SIGNS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export function write(g: Genome): string {
  let out = ""; const small = (n: number) => { out += SIGNS[n]!; }, real = (v: number) => { const n = Math.round(v * 4096) + 131072; out += SIGNS[n >> 12]! + SIGNS[n >> 6 & 63]! + SIGNS[n & 63]!; };
  const part = (p: Part) => { real(p.x); real(p.y); real(p.r); }, pull = (p: Pull) => { real(p.amp); real(p.phase); real(p.duty); }, limb = (l: Limb) => { part(l); real(l.grip); small(l.a * 4 + l.b); pull(l.pa); pull(l.pb); };
  small(1); small(g.torso.length * 8 + g.legs.length); small(g.tail ? 1 : 0); small(g.family >> 6 & 63); small(g.family & 63); small(g.mark >> 6 & 63); small(g.mark & 63); real(g.hue); real(g.rate); g.torso.forEach(part); part(g.head); g.legs.forEach(limb); if (g.tail) limb(g.tail);
  return out;
}
/** Reads a code. Gives null if it is damaged or describes a body the game does not allow. */
export function read(text: string): Genome | null {
  let at = 0, bad = false; const small = () => { const n = SIGNS.indexOf(text[at++] ?? "?"); if (n < 0) bad = true; return Math.max(0, n); }, real = (lo: number, hi: number) => { const v = ((small() << 12 | small() << 6 | small()) - 131072) / 4096; if (!(v > lo - 0.0003 && v < hi + 0.0003)) bad = true; return v; };
  const part = (): Part => ({ x: real(-2, 2), y: real(-0.5, 2.5), r: real(0.07, 0.3) }), pull = (): Pull => ({ amp: real(0, LIMITS.amp), phase: real(0, 1), duty: real(0.2, 0.8) });
  if (small() !== 1) return null; const sizes = small(), torso = sizes >> 3, legs = sizes & 7, tail = small(); if (torso < LIMITS.torso[0] || torso > LIMITS.torso[1] || legs < LIMITS.legs[0] || legs > LIMITS.legs[1] || tail > 1) return null;
  const limb = (): Limb => { const p = part(), grip = real(LIMITS.grip[0], LIMITS.grip[1]), ab = small(), a = ab >> 2, b = ab & 3; if (a === b || a >= torso || b >= torso) bad = true; return { ...p, grip, a, b, pa: pull(), pb: pull() }; };
  const family = small() << 6 | small(), mark = small() << 6 | small(), hue = real(0, 1), rate = real(LIMITS.rate[0], LIMITS.rate[1]);
  const g: Genome = { family, hue, mark, rate, torso: Array.from({ length: torso }, part), head: part(), legs: Array.from({ length: legs }, limb), tail: tail ? limb() : null };
  return bad || at !== text.length ? null : g;
}
