// The animal around the bones: a soft distance field for its flesh, and for every point of its skin
// which bones carry it, which way the fur lies, how long it is and what colour. All of it follows from the genome.
import * as B from "./body.ts";
import { put, shape, type Genome } from "./genome.ts";
import { random, mix as seed } from "../genome.ts";
import { add, cells, clamp, cross, dot, ease, hash, lerp, mix, noise, qinv, qmul, rough, sub, turn, unit, type Q4, type V3 } from "./skin-mesh.ts";

/** Bones: trunk, half way to the head, head, a chain for the tail, two ears, then five for each leg. */
export const TAIL = 5, NECK = 1, HEAD = 2, TAIL0 = 3, EAR0 = TAIL0 + TAIL, LEG0 = EAR0 + 2, PER_LEG = 5;
export interface Bone { at: V3; turn: Q4 }
export interface Leg { hip: V3; knee: V3; foot: V3; r: number; thick: number; side: number; front: boolean; bow: V3; mid: V3; heel: V3; toe: V3; long: number }
type RGB = V3;
const hex = (n: number): RGB => [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as RGB;
/** Coats: back, sides, belly, dark ends, woolly undercoat, and eyes. `mark` is the kind of marking. */
const COATS: { back: number; side: number; pale: number; dark: number; wool: number; eye: number; mark: "plain" | "rings" | "stripes" | "painted" | "fawn" | "zebra" }[] = [
  { back: 0x7c3d20, side: 0xb3683a, pale: 0xf0e4d2, dark: 0x1c1210, wool: 0x6e5344, eye: 0xb5741c, mark: "plain" },
  { back: 0x3d3833, side: 0x93836d, pale: 0xdccfb9, dark: 0x2a211c, wool: 0x5d554c, eye: 0xc08a2c, mark: "plain" },
  { back: 0xa39a8b, side: 0xc4bbab, pale: 0xf3eee4, dark: 0x2a2522, wool: 0x7d766c, eye: 0x9db0a0, mark: "rings" },
  { back: 0xa4682a, side: 0xc98f45, pale: 0xf3dfb8, dark: 0x3a2114, wool: 0x86633c, eye: 0x7a4716, mark: "fawn" },
  { back: 0x17110f, side: 0x38261d, pale: 0x7e5d42, dark: 0x0c0908, wool: 0x3a2c25, eye: 0xc9962e, mark: "plain" },
  { back: 0x3c1a10, side: 0x5b2a19, pale: 0xeadfca, dark: 0x1a0e0b, wool: 0x45281d, eye: 0x4d2a12, mark: "zebra" },
  { back: 0xad5a1e, side: 0xc97a32, pale: 0xf4e6cc, dark: 0x19110d, wool: 0x7a5330, eye: 0xb98a25, mark: "stripes" },
  { back: 0x39444d, side: 0x7e8b94, pale: 0xdfe3e2, dark: 0x1a1e22, wool: 0x505a62, eye: 0xa8b8bd, mark: "plain" },
  { back: 0x2b1e17, side: 0xb07a3a, pale: 0xefe5d3, dark: 0x120d0b, wool: 0x5b4431, eye: 0x6b3d14, mark: "painted" },
  { back: 0xcfc3ad, side: 0xe2d9c8, pale: 0xf7f3ea, dark: 0x6d6255, wool: 0xa39883, eye: 0x6e4a22, mark: "plain" },
];
export interface Spot { len: number; wide: number; dense: number; lie: V3; lift: number; tip: RGB; root: RGB; bare: number }

const soft = (a: number, b: number, k: number) => { const h = k - Math.abs(a - b); return (a < b ? a : b) - (h > 0 ? h * h / (4 * k) : 0); };
const carve = (a: number, b: number, k: number) => -soft(-a, b, k);
/** Distance to a round bar from a to b whose thickness goes from r to s; `flat` squeezes it sideways. */
function bar(x: number, y: number, z: number, a: V3, b: V3, r: number, s: number, flat = 1) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = (b[2] - a[2]) / flat, px = x - a[0], py = y - a[1], pz = (z - a[2]) / flat; let t = (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz); t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = px - ux * t, dy = py - uy * t, dz = pz - uz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r + (s - r) * t);
}
function egg(x: number, y: number, z: number, cx: number, cy: number, cz: number, a: number, b: number, c: number) {
  x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; const k = Math.sqrt(x * x + y * y + z * z), x2 = x / a, y2 = y / b, z2 = z / c, m = Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2); return m < 1e-9 ? -Math.min(a, b, c) : k * (k - 1) / m;
}

export class Animal {
  readonly half; readonly fat; readonly R; readonly legs: Leg[] = []; readonly bones: Bone[] = []; readonly up: V3; readonly rest = new Float64Array(B.SIZE);
  /** Head directions: forward, up, right; `skull` is its middle. */
  readonly fwd: V3; readonly top: V3; readonly right: V3; readonly skull: V3; readonly neck0: V3; readonly tailDir: V3; readonly tailAt: V3; readonly tailLong: number;
  readonly t; readonly coat; readonly seed; readonly lo: V3; readonly hi: V3; eyes: V3[]; readonly eyeR: number; readonly nose: V3; readonly colour: Record<"back" | "side" | "pale" | "dark" | "wool" | "eye", RGB>;
  private readonly dy; private readonly dz; readonly biped;
  constructor(readonly g: Genome) {
    const s = shape(g), b = this.rest, f = this.fat = s.whole.fat; this.half = s.whole.long / 2; this.biped = g.plan.pairs === 1;
    put(b, 0, g, new Float64Array(B.GRID * B.GRID));
    const at = (i: number): V3 => [b[B.BODIES + i * B.BODY]!, b[B.BODIES + i * B.BODY + 1]!, b[B.BODIES + i * B.BODY + 2]!], tq = (i: number): Q4 => { const k = B.BODIES + i * B.BODY + B.Q; return [b[k]!, b[k + 1]!, b[k + 2]!, b[k + 3]!]; };
    const q0 = qinv(tq(0)), p0 = at(0), rel = (p: V3) => turn(q0, sub(p, p0)), relq = (i: number) => qmul(q0, tq(i)), inBody = (i: number, v: V3) => rel(add(at(i), turn(tq(i), v)));
    this.up = turn(q0, [0, 1, 0]);
    // Looks are a family matter; the children's own numbers shift them a little.
    this.seed = seed(g.family, 4177, 3); const r = random(this.seed), body = Array.from({ length: 9 + g.plan.pairs * 9 }, (_, i) => g.x[i]!);
    const look = (salt: number, by = 0.22) => { const base = r.next(); let d = 0; body.forEach((v, i) => d += v * (hash(i, salt, 5, 9) - 0.5)); return clamp(base + by * d / (1 + Math.abs(d))); };
    const coat = this.coat = COATS[Math.abs(g.family | 0) % COATS.length]!;
    this.t = { shag: look(1), mane: look(2), bush: look(3), muzzle: look(4), ear: look(5), earTip: look(6), earWide: look(7), socks: look(8), mask: look(9), blaze: look(10), horn: r.next(), hornKind: r.next(), hornLong: look(13), tone: look(14), warm: look(15), curl: look(16), tail: look(17), grey: look(18), pattern: look(19) };
    const tint = (n: number): RGB => { const c = hex(n), l = mix(0.8, 1.22, this.t.tone), w = mix(-0.07, 0.07, this.t.warm); return [c[0] * l * (1 + w), c[1] * l, c[2] * l * (1 - w)]; };
    this.colour = { back: tint(coat.back), side: tint(coat.side), pale: hex(coat.pale), dark: hex(coat.dark), wool: tint(coat.wool), eye: hex(coat.eye) };
    this.dy = mix(0.94, 1.14, (s.whole.deep - 0.9) / 0.45); this.dz = 0.86;
    // Head: it looks level and slightly down, however the neck stands.
    this.R = s.whole.head * 1.04; this.skull = rel(at(1)); const level = turn(q0, unit([1, -0.2, 0])), z: V3 = [0, 0, 1]; this.fwd = unit([level[0], level[1], 0]); this.top = cross(z, this.fwd); this.right = z;
    this.neck0 = [this.half + f * 0.3, f * 0.55, 0]; this.eyeR = this.R * 0.17; this.eyes = [-1, 1].map(e => this.onHead([0.5, 0.2, e * 0.445]));
    const m = mix(0.62, 1.2, this.t.muzzle); this.nose = [0.5 + m + 0.16, -0.25 - m * 0.06, 0];
    const head: Bone = { at: this.skull, turn: relq(1) }; this.bones.push({ at: [0, 0, 0], turn: [0, 0, 0, 1] }, { at: this.neck0, turn: blendHalf(head.turn) }, head);
    const n = b[B.BODIES + 2 * B.BODY + B.HALF]!; this.tailAt = inBody(2, [n, 0, 0]); this.tailLong = n * 2; this.tailDir = unit(sub(inBody(2, [-n, 0, 0]), this.tailAt));
    for (let i = 0; i < TAIL; i++) this.bones.push({ at: add(this.tailAt, this.tailDir, this.tailLong * i / TAIL), turn: relq(2) });
    for (const e of [-1, 1]) this.bones.push({ at: this.onHead(this.earBase(e)), turn: head.turn });
    s.legs.forEach((l, p) => { for (const side of [-1, 1]) {
      const i = 3 + p * 4 + (side > 0 ? 2 : 0), hip = inBody(i, [0, l.upper / 2, 0]), knee = inBody(i + 1, [0, l.lower / 2, 0]), foot = inBody(i + 1, [0, -l.lower / 2, 0]), front = !this.biped && p < g.plan.pairs / 2 && p !== g.plan.pairs - 1;
      const shin = unit(sub(foot, knee)), back = unit(cross(shin, [0, 0, 1])), sign = back[0] < 0 ? 1 : -1, bends = knee[0] > (hip[0] + foot[0]) / 2, bow = add([0, 0, 0], back, sign * l.lower * (front ? 0.035 : bends ? 0.13 : 0.03)), mid = add(lerp(knee, foot, front ? 0.55 : 0.62), bow);
      this.legs.push({ hip, knee, foot, r: l.foot, thick: l.thick, side, front, bow, mid, heel: this.biped ? inBody(i + 1, [-0.07, -l.lower / 2, 0]) : foot, toe: this.biped ? inBody(i + 1, [0.13, -l.lower / 2 + 0.05, side * 0.03]) : foot, long: l.lower });
      const tq1 = relq(i), tq2 = relq(i + 1); this.bones.push({ at: hip, turn: blendHalf(tq1) }, { at: hip, turn: tq1 }, { at: knee, turn: blendQ(tq1, tq2) }, { at: knee, turn: tq2 }, { at: foot, turn: [0, 0, 0, 1] });
    } });
    const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9], grow = (p: V3, e: number) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i]!, p[i]! - e); hi[i] = Math.max(hi[i]!, p[i]! + e); } };
    grow([this.half, 0, 0], f * 1.6); grow([-this.half, 0, 0], f * 1.6); grow(this.onHead(this.nose), this.R * 0.5); grow(this.skull, this.R * 1.3); grow(add(this.tailAt, this.tailDir, this.tailLong), 0.04); for (const l of this.legs) { grow(l.foot, l.r * 2.3); grow(l.knee, l.thick * 2); grow(l.toe, l.r * 2.5); } this.lo = lo; this.hi = hi;
    // Sink each eye into the head until only its front shows.
    this.eyes = this.eyes.map((c, i) => { const a = this.eyeAxis(i ? 1 : -1); let p = c; for (let k = 0; k < 20; k++) p = add(p, a, -this.head(...p) * 0.8); return add(p, a, -this.eyeR * 0.6); });
  }
  /** From head measures (in head sizes) to the body's frame, and back. */
  onHead(p: V3): V3 { return add(add(add(this.skull, this.fwd, p[0] * this.R), this.top, p[1] * this.R), this.right, p[2] * this.R); }
  toHead(x: number, y: number, z: number): V3 { const d: V3 = [x - this.skull[0], y - this.skull[1], z - this.skull[2]]; return [dot(d, this.fwd) / this.R, dot(d, this.top) / this.R, d[2] / this.R]; }
  earBase(e: number): V3 { return this.horned ? [-0.34, 0.46, e * 0.52] : [-0.16, 0.56, e * 0.44]; }
  get horned() { return this.t.horn > 0.62; }

  /** Flesh of the trunk, neck, head and tail. */
  torso(x: number, y: number, z: number, arms = true) {
    const f = this.fat, h = this.half, yy = y / this.dy, zz = z / this.dz, sz = this.dz;
    const two = this.biped; let d = two ? egg(x, yy, zz, h * 0.4, -f * 0.02, 0, h * 0.5 + f * 0.7, f * 0.98, f * 0.92) : egg(x, yy, zz, h * 0.48, -f * 0.1, 0, h * 0.5 + f * 0.75, f * 1.1, f * 1.0);
    d = soft(d, bar(x, yy, zz, [h * 0.3, f * 0.08, 0], [-h * 0.85, f * 0.2, 0], f * 0.86, f * 0.72), f * 0.5);
    d = soft(d, egg(x, yy, zz, -h * 0.97, f * 0.14, 0, f * 0.98, f * 0.84, f * 0.9), f * 0.35);
    d = soft(d, egg(x, yy, zz, h + f * 0.12, -f * 0.16, 0, f * 0.78, f * 0.82, f * 0.74), f * 0.4);
    d = soft(d, bar(x, yy, zz, [h * 0.82, f * 0.58, 0], [h * 0.3, f * 0.48, 0], f * 0.52, f * 0.42), f * 0.4) * sz;
    // Two-legged animals carry small folded arms.
    if (two && arms) { const w = Math.abs(z), a: V3 = [h * 0.86, -f * 0.42, f * 0.58], e: V3 = [h * 0.72, -f * 1.12, f * 0.66], k: V3 = [h * 0.98 + f * 0.2, -f * 1.2, f * 0.46]; let m = soft(bar(x, y, w, a, e, f * 0.3, f * 0.17), bar(x, y, w, e, k, f * 0.17, f * 0.11), f * 0.1); m = soft(m, egg(x, y, w, k[0] + f * 0.1, k[1] - f * 0.06, k[2], f * 0.2, f * 0.11, f * 0.13), f * 0.06); d = soft(d, m, f * 0.16); }
    const c = this.skull, R = this.R, a: V3 = [h * 0.9 + f * 0.02, f * 0.16, 0], e: V3 = [c[0] - this.fwd[0] * R * 0.35, c[1] - R * 0.15, 0];
    d = soft(d, bar(x, y, z, a, e, f * 0.84, R * 0.72, 0.86), f * 0.42);
    const t = this.tailAt, v = this.tailDir, l = this.tailLong; d = soft(d, bar(x, y, z, [t[0] + f * 0.35, t[1] - v[1] * f * 0.3, 0], [t[0] + v[0] * l * 0.97, t[1] + v[1] * l * 0.97, 0], 0.04, 0.011), 0.09);
    const dx = x - c[0], dy = y - c[1]; if (dx * dx + dy * dy + z * z < R * R * 9) { const k = this.head(x, y, z); d = soft(d, k, R * 0.35); }
    return d;
  }
  head(x: number, y: number, z: number) {
    const [u, v, w] = this.toHead(x, y, z), W = Math.abs(w), n = this.nose, ml = n[0] - 0.66, deep = mix(1.12, 0.92, this.t.muzzle);
    let d = egg(u, v, w, -0.08, 0.06, 0, 0.84, 0.68, 0.7);
    d = soft(d, egg(u, v, W, 0.16, -0.16, 0.36, 0.56, 0.44, 0.36), 0.25);
    d = soft(d, egg(u, v, W, 0.36, 0.31, 0.32, 0.36, 0.15, 0.22), 0.2);
    d = soft(d, bar(u, v, w, [0.34, -0.1, 0], [0.5 + ml, n[1] + 0.0, 0], 0.46 * deep, 0.265 * deep, 0.86), 0.24);
    // Whisker pads, then the lower jaw as its own piece, so that a real mouth line stays between them.
    d = soft(d, egg(u, v, W, 0.38 + ml, n[1] - 0.09, 0.12, 0.28, 0.19, 0.17), 0.1);
    const jaw = soft(bar(u, v, w, [-0.05, -0.42, 0], [0.38 + ml * 0.97, n[1] - 0.285, 0], 0.3, 0.135, 0.95), egg(u, v, W, 0.0, -0.38, 0.3, 0.34, 0.26, 0.2), 0.15); d = soft(d, jaw, 0.03);
    d = soft(d, egg(u, v, w, n[0] - 0.04, n[1] + 0.1, 0, 0.13, 0.115, 0.165), 0.05);
    d = carve(d, egg(u, v, W, n[0] + 0.05, n[1] + 0.085, 0.085, 0.07, 0.04, 0.04), 0.03);
    // Eye sockets, with a brow above.
    d = carve(d, egg(u, v, W, 0.69, 0.2, 0.66, 0.2, 0.16, 0.18), 0.2);
    return d * this.R;
  }
  leg(l: Leg, x: number, y: number, z: number) {
    const f = this.fat, { hip: h, knee: k, foot: a, mid: m, side: s, thick: t, r } = l, shank = Math.max(0.0125, Math.min(t * 0.4, r * 0.42));
    const above = l.front ? bar(x, y, z, [h[0] - f * 0.12, f * 0.48, s * f * 0.42], h, f * 0.42, Math.max(t * 1.3, f * 0.36), 0.8) : bar(x, y, z, [h[0] - f * 0.1, f * 0.22, s * f * 0.38], lerp(h, k, 0.42), f * 0.56, Math.max(t * 1.2, f * 0.3), 0.82);
    let d = soft(above, bar(x, y, z, h, k, Math.max(t * 1.2, f * 0.3), t * 0.72, 0.94), f * 0.25);
    const hock = Math.max(shank * 1.18, t * 0.38); d = soft(d, bar(x, y, z, k, m, t * 0.72, hock), t * 0.5); d = soft(d, bar(x, y, z, m, a, hock, shank * 1.1), t * 0.25);
    return soft(d, this.paw(l, x, y, z), r * 0.35);
  }
  paw(l: Leg, x: number, y: number, z: number) {
    const r = l.r, U = this.up, F: V3 = [U[1], -U[0], 0]; let d = 1e9;
    if (this.biped) {
      const t = l.toe, h = l.heel; const low = (p: V3, k: number) => add(p, U, -r * k); d = bar(x, y, z, low(h, 0.3), low(l.foot, 0.3), r * 0.5, r * 0.66, 0.95); d = soft(d, bar(x, y, z, low(l.foot, 0.3), t, r * 0.66, r * 0.52, 1.15), 0.02);
      const dx = x - t[0], dy = y - t[1], u = dx * F[0] + dy * F[1], v = dx * U[0] + dy * U[1], w = z - t[2];
      for (let i = -1; i <= 1; i++) d = soft(d, egg(u, v, w, r * (i ? 0.5 : 0.75), -r * 0.28, i * r * 0.58, r * 0.8, r * 0.42, r * 0.33), 0.007);
      return d;
    }
    const a = l.foot, dx = x - a[0], dy = y - a[1], u = (dx * F[0] + dy * F[1]) / r, v = (dx * U[0] + dy * U[1]) / r, w = (z - a[2]) / r;
    d = soft(egg(u, v, w, 0.2, -0.42, 0, 0.95, 0.56, 0.8), egg(u, v, w, -0.12, 0.05, 0, 0.56, 0.62, 0.52), 0.35);
    for (let i = 0; i < 4; i++) { const q = i - 1.5, o = Math.abs(q) > 1; d = soft(d, egg(u, v, w, o ? 0.84 : 1.1, o ? -0.6 : -0.56, q * 0.43, 0.48, 0.4, 0.25), 0.09); }
    return d * r;
  }
  field = (x: number, y: number, z: number) => {
    const t = this.torso(x, y, z); let d = t;
    for (const l of this.legs) { if ((z < 0 ? -1 : 1) !== l.side && Math.abs(z) > 0.05) continue; const cx = (l.hip[0] + l.foot[0]) / 2, cy = (l.hip[1] + l.foot[1]) / 2, e = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2), reach = Math.max(l.long * 1.6, this.fat * 2.4) + 0.12; if (e - reach > d + 0.05) continue; const q = soft(t, this.leg(l, x, y, z), this.fat * 0.3); if (q < d) d = q; }
    return d;
  };
  /** Above zero in the part of the skin that is made in finer detail; metres from its edge. */
  face = (x: number, y: number, z: number) => { const p = this.toHead(x, y, z); return Math.min(p[0] + 0.55, p[0] * 0.6 + p[1] * 0.8 + 0.95) * this.R; };

  /** Share of each bone in carrying the point; written into `w`. */
  carry(x: number, y: number, z: number, w: Float32Array, o: number) {
    const a = this.neck0, c = this.skull, L = sub(c, a), len = Math.sqrt(dot(L, L)), s = ((x - a[0]) * L[0] + (y - a[1]) * L[1]) / (len * len), up = ease(-0.45 * this.fat / len - 0.1, 0.55, s), on = ease(0.05, 0.85, s);
    let rest = 1; const give = (i: number, v: number) => { w[o + i]! += v * rest; };
    // Tail.
    const t = (x - this.tailAt[0]) * this.tailDir[0] + (y - this.tailAt[1]) * this.tailDir[1], tr = Math.hypot(x - this.tailAt[0] - this.tailDir[0] * t, y - this.tailAt[1] - this.tailDir[1] * t, z), tl = ease(-0.05, 0.045, t) * ease(0.1, 0.05, tr);
    if (tl > 0 && x < -this.half * 0.7) { const u = clamp(t / this.tailLong * TAIL - 0.5, 0, TAIL - 1), i = Math.min(TAIL - 2, Math.floor(u)), k = ease(0, 1, u - i); give(TAIL0 + i, tl * (1 - k)); give(TAIL0 + i + 1, tl * k); rest *= 1 - tl; }
    let best = -1, near = 1e9; this.legs.forEach((l, i) => { if (l.side * z < -0.01) return; const d = Math.min(bar(x, y, z, l.hip, l.knee, l.thick, l.thick * 0.85), bar(x, y, z, l.knee, l.mid, l.thick * 0.8, l.thick * 0.5), bar(x, y, z, l.mid, l.foot, l.thick * 0.5, l.r), this.biped ? bar(x, y, z, l.heel, l.toe, l.r, l.r) : 9); if (d < near) { near = d; best = i; } });
    if (best >= 0 && up < 0.5) {
      const l = this.legs[best]!, k = LEG0 + best * PER_LEG, v = sub(l.knee, l.hip), n = Math.sqrt(dot(v, v)), p: V3 = [x, y, z], t = dot(sub(p, l.hip), v) / (n * n), q = sub(l.foot, l.knee), m = Math.sqrt(dot(q, q)), u = dot(sub(p, l.knee), q) / m, e = dot(sub(p, l.knee), v) / n;
      const body = this.torso(x, y, z), a = ease(-0.045, 0.05, body - Math.max(near, -0.03)), all = Math.max(a * ease(-0.25, 0.5, t), ease(0.03, 0.09, body) * (t > 0.3 ? 1 : 0)), s1 = ease(0.1, 0.75, t);
      // Around the knee, measured along the line that halves its angle.
      const r = l.thick * 1.5, g = (u + e) / 2, shin = ease(-r * 0.1, r * 1.1, g), thigh = 1 - ease(-r * 1.1, r * 0.1, g), half = 1 - shin - thigh, toe = this.biped ? 0 : ease(-l.r * 1.5, -l.r * 0.1, u - m);
      give(k, all * (1 - s1) * thigh); give(k + 1, all * s1 * thigh); give(k + 2, all * half); give(k + 3, all * shin * (1 - toe)); give(k + 4, all * shin * toe); rest *= 1 - all;
    }
    give(HEAD, on); give(NECK, up - on > 0 ? up - on : 0); give(0, 1 - Math.max(up, on));
  }

  /** What the coat is like at a point of the skin. */
  spot(x: number, y: number, z: number, n: V3, ear = 0, inside = false): Spot {
    const f = this.fat, h = this.half, T = this.t, C = this.colour, [u, v, w] = this.toHead(x, y, z), W = Math.abs(w), S = this.seed & 1023, m = this.coat.mark;
    const base = mix(0.019, 0.04, T.shag) * (f / 0.135), wob = rough(x * 9, y * 9, z * 9, S) - 0.5, fine = noise(x * 60, y * 60, z * 60, S + 7) - 0.5;
    const a = this.neck0, L = sub(this.skull, a), ll = dot(L, L), s = ((x - a[0]) * L[0] + (y - a[1]) * L[1]) / ll, neck = ease(-0.5, 0.15, s), head = ear ? 1 : neck * ease(-1.15, -0.45, u);
    // Body: dark back, warm sides, pale below.
    const hy = (y + wob * f * 0.55) / f; let tip = lerp(C.side, C.back, ease(0.15, 0.85, hy)), len = base, dense = 1, lift = 0.5, bare = 0; tip = lerp(tip, C.pale, ease(-0.45, -0.95, hy + n[1] * 0.25) * 0.95);
    let lie: V3 = unit([-1, -0.3 - 0.5 * ease(0.2, 0.9, Math.abs(n[2])) - 1.6 * ease(0.2, 0.8, -n[0]), 0]); len *= mix(1, 1.35, ease(-0.5, -1, hy)) * mix(1, 1.12, ease(0.6, 1, hy));
    // Neck and mane.
    if (neck > 0) { const d = unit([-L[0], -L[1] * 0.6 - Math.sqrt(ll) * 0.5, 0]); lie = unit(lerp(lie, d, neck)); len *= mix(1, mix(1.25, 2.3, T.mane), neck); tip = lerp(tip, C.pale, neck * ease(-0.1, 0.7, -n[1] + n[0] * 0.5) * 0.85); lift = mix(lift, 0.62, neck); if (T.mane > 0.5) tip = lerp(tip, C.dark, neck * ease(0.45, 0.95, n[1]) * (T.mane - 0.5) * 1.5); }
    // Legs.
    let leg = 0, down = 0; let L1: Leg | undefined; if (!ear && head < 0.5 && y < f * 0.3) { let near = 0.03; for (const l of this.legs) { const d = Math.min(Math.hypot(x - l.toe[0] - l.r * 0.5, y - l.toe[1], z - l.toe[2]) - l.r * 1.7, bar(x, y, z, l.hip, l.knee, l.thick * 1.2, l.thick * 0.9), bar(x, y, z, l.knee, l.mid, l.thick * 0.85, l.thick * 0.55), bar(x, y, z, l.mid, l.foot, l.thick * 0.5, l.r), this.biped ? bar(x, y, z, l.heel, l.toe, l.r, l.r) : 9); if (d < near) { near = d; L1 = l; } } }
    if (L1) {
      const l = L1, p: V3 = [x, y, z], k1 = sub(l.knee, l.hip), k2 = sub(l.foot, l.knee), t0 = dot(sub(p, l.hip), k1) / dot(k1, k1), t1 = clamp(t0), t2 = clamp(dot(sub(p, l.knee), k2) / dot(k2, k2), 0, 1.2); leg = ease(0.1, 0.8, t1) * (1 - ease(0.008, 0.03, this.leg(l, x, y, z))); down = t2;
      const d = unit(add(unit(lerp(unit(k1), unit(k2), ease(0, 0.3, t2))), [-0.25, 0, 0])); lie = unit(lerp(lie, d, leg)); const back = ease(0, 0.9, -n[0]); len *= mix(1, mix(mix(0.62, 1.1, back * (l.front ? 0.5 : 1)), 0.2 + back * 0.1, ease(0, 0.55, t2)), leg); lift = mix(lift, 0.3, leg);
      const sock = ease(mix(0.75, 0.05, T.socks) - 0.15, mix(0.75, 0.05, T.socks) + 0.25, t2 + wob * 0.35), toe = T.socks > 0.45 ? C.dark : T.socks > 0.25 ? C.side : C.pale; tip = lerp(tip, lerp(C.side, C.pale, ease(0.3, 0.9, -n[2] * l.side) * 0.75 * (1 - t2)), ease(-0.45, 0.1, t0) * ease(0.05, -0.3, hy)); tip = lerp(tip, toe, leg * sock * 0.94);
      const U = this.up, foot = l.foot, hi = (x - foot[0]) * U[0] + (y - foot[1]) * U[1], low = ease(0.15 * l.r, -0.3 * l.r, hi) * leg; if (low > 0) { lie = unit(lerp(lie, [U[1], -U[0], 0], low)); len *= mix(1, 0.85, low); } if (n[0] * U[0] + n[1] * U[1] < -0.75 && hi < -l.r * 0.6) { bare = leg; dense = 0; }
      dense *= mix(1, 2.2, leg * ease(0, 0.5, t2));
    }
    if (this.biped && !ear && head < 0.3 && x > h * 0.4) { const arm = ease(0.004, 0.025, this.torso(x, y, z, false)) * (L1 ? 0 : 1); len *= mix(1, 0.3, arm); lie = unit(lerp(lie, [0.55, -0.8, 0], arm)); tip = lerp(tip, lerp(C.side, C.dark, ease(-1.05, -1.25, y / f) * ease(0.4, 0.5, T.socks)), arm); lift = mix(lift, 0.3, arm); dense *= mix(1, 1.8, arm); }
    // Tail.
    const ta = (x - this.tailAt[0]) * this.tailDir[0] + (y - this.tailAt[1]) * this.tailDir[1]; if (ta > -0.02 && x < -h && !L1 && !ear) { const off = Math.hypot(x - this.tailAt[0] - this.tailDir[0] * ta, y - this.tailAt[1] - this.tailDir[1] * ta, z), q = ease(-0.02, 0.06, ta) * ease(0.085, 0.045, off), e = clamp(ta / this.tailLong); lie = unit(lerp(lie, unit(add(this.tailDir, n, 0.12)), q)); const plume = Math.sin(Math.PI * clamp(0.12 + e * 0.72)) ; len = mix(len, mix(0.022, 0.085, T.bush) * (0.55 + plume * 0.75) * mix(0.8, 1.2, this.tailLong / 0.5), q); lift = mix(lift, 0.55, q); dense *= mix(1, 2.6, q); tip = lerp(tip, lerp(C.side, C.back, ease(-0.4, 0.5, n[1])), q); const end = ease(0.66, 0.8, e + wob * 0.1) * q; tip = lerp(tip, T.tail > 0.5 ? C.pale : C.dark, end * 0.96); }
    // Markings on the body.
    const on = (1 - head) * (1 - ease(-0.5, -0.9, hy)), sc = 1 / (f * mix(0.42, 0.7, T.pattern));
    if (m === "rings") { const c = cells(x * sc * 0.9 + wob * 0.5, y * sc + fine * 0.2, z * sc, S), gap = ease(0.16, 0.28, noise(x * 55, y * 55, z * 55, S + 9)), ring = gap * ease(0.16, 0.27, c.a) * (1 - ease(0.4, 0.5, c.a + fine * 0.14)) * ease(0.05, 0.14, c.b - c.a), dot1 = 1 - ease(0.2, 0.3, c.a + fine * 0.1), k = leg > 0.5 || head > 0.3 || x < -h - f ? dot1 : ring; tip = lerp(tip, C.dark, k * (1 - ease(-0.7, -1, hy)) * 0.9); if (k === ring) tip = lerp(tip, C.back, (1 - ease(0.16, 0.27, c.a)) * 0.55 * on); }
    if (m === "stripes") { const q = x * (leg > 0.4 ? 0.35 : 1) + (leg > 0.4 ? y : 0) + (rough(x * 5, y * 5, z * 5, S + 3) - 0.5) * f * 1.5, k = Math.sin(q / f * 9) * 0.5 + 0.5, thin = mix(0.64, 0.9, ease(0.3, -0.7, hy)) + (noise(x * 14, y * 7, z * 7, S + 5) - 0.5) * 0.35; tip = lerp(tip, C.dark, ease(thin, thin + 0.1, k) * 0.93 * (1 - head * 0.7) * (1 - ease(-0.8, -1.1, hy))); }
    if (m === "zebra" && (leg > 0.1 || x < -h * 0.75)) { const q = (leg > 0.1 ? dot([x, y, z], this.up) : y) + (noise(x * 16, y * 16, z * 16, S) - 0.5) * 0.035, k = Math.sin(q * 155 + (x < 0 ? 0 : 2)) * 0.5 + 0.5; tip = lerp(tip, C.pale, ease(0.5, 0.64, k) * Math.max(ease(0.1, 0.35, leg), ease(h * 0.75, h * 0.98, -x) * ease(0.55, 0.1, hy)) * 0.95); }
    if (m === "painted") { const q = rough(x * 5.5, y * 5.5, z * 5.5, S + 11) + fine * 0.05, k = rough(x * 6.5 + 9, y * 6.5, z * 6.5, S + 21) + fine * 0.05; tip = lerp(C.side, C.dark, ease(0.47, 0.5, q) * (1 - head)); tip = lerp(tip, C.pale, ease(0.58, 0.61, k) * (1 - head)); }
    if (m === "fawn" && hy > -0.5) { const c = cells(x * sc * 1.25, y * sc * 1.25, z * sc * 1.25, S), k = 1 - ease(0.2, 0.28, c.a + fine * 0.08); tip = lerp(tip, C.pale, k * on * (1 - leg) * (1 - neck) * 0.85); tip = lerp(tip, C.dark, ease(0.9, 1.06, hy) * (1 - neck) * 0.6); }
    // Face: short fur that flows back from the nose, pale cheeks, a dark line down the nose and round the eyes.
    if (head > 0 && !ear) {
      const N = this.nose, away = unit([u - N[0] - 0.1, (v - N[1]) * 0.9, w * 1.25]), back: V3 = add(add([0, 0, 0], this.fwd, away[0]), this.top, away[1]); back[2] = away[2]; const fr = ease(-0.55, 0.15, u); lie = unit(lerp(lie, unit(back), head)); const cheek = ease(0.28, -0.3, u) * ease(0.1, 0.45, W) * ease(0.35, -0.1, v);
      len = mix(len, this.R * mix(mix(0.2, 0.11, ease(-0.2, 0.5, u)), 0.045, ease(0.5, N[0] - 0.25, u)) * mix(0.85, 1.25, T.shag) * (1 + cheek * mix(1, 2.2, T.mane)), head * mix(0.35, 1, fr)); lift = mix(lift, mix(0.42, 0.24, fr), head); dense = mix(dense, mix(2.2, 5, fr), head);
      let c = lerp(C.side, C.back, ease(0.1, 0.62, v + wob * 0.2) * 0.75), pale = ease(0.02, -0.22, v - (u - 0.4) * -0.06 + wob * 0.14) * ease(-0.7, 0.1, u); c = lerp(c, C.pale, pale * 0.95);
      const bridge = ease(0.2, 0.08, W + wob * 0.05) * ease(0.42, 0.8, u) * ease(-0.2, 0.0, v - N[1] + 0.12); c = lerp(c, T.blaze > 0.62 ? C.pale : lerp(C.back, C.dark, 0.5), bridge * 0.75); if (T.blaze > 0.62) c = lerp(c, C.pale, ease(0.16, 0.06, W) * ease(0.1, 0.5, u) * 0.85);
      const eh = this.toHead(...this.eyes[w < 0 ? 0 : 1]!), ex = u - eh[0], ey = v - eh[1], ez = W - Math.abs(eh[2]), e = Math.sqrt(ex * ex + ey * ey + ez * ez), tear = ease(0.085, 0.03, Math.abs(ey + ex * 0.9 + 0.03)) * ease(0.02, 0.12, ex) * ease(0.62, 0.3, ex); c = lerp(c, C.dark, Math.max(ease(0.3, 0.19, e), tear * 0.8 * T.mask) * 0.92); if (T.mask > 0.66) c = lerp(c, C.dark, ease(0.52, 0.34, e + wob * 0.2) * 0.85); c = lerp(c, C.pale, ease(0.1, 0.05, Math.hypot(u - 0.44, v - 0.47, W - 0.33) - 0.05) * 0.7 * (T.mask > 0.66 ? 0.4 : 1));
      if (m === "stripes" || m === "rings") { const k = Math.sin(w * 34 + Math.sin(v * 7)) * 0.5 + 0.5; c = lerp(c, C.dark, ease(0.72, 0.86, k) * ease(0.3, 0.5, v) * ease(0.45, 0.1, u) * 0.85); }
      tip = lerp(tip, c, head * ease(-0.5, 0.0, u));
      // Lips and nose are bare.
      const nose = ease(0.185, 0.155, Math.hypot((u - N[0] - 0.02) * 0.85, (v - N[1] - 0.075) * mix(1.3, 1.05, ease(N[1] + 0.06, N[1], v)), w * (v < N[1] ? 1.5 : 0.95))), lip = ease(0.035, 0.015, Math.abs(v - (N[1] - 0.185 - ease(N[0] - 0.3, 0.25, u) * 0.03))) * ease(0.3, 0.55, u) * ease(0.32, 0.12, Math.abs(n[1])); tip = lerp(tip, C.dark, lip * 0.8); bare = Math.max(bare, nose); if (nose > 0.25) dense = 0; const q = this.eyes[w < 0 ? 0 : 1]!, ax = this.eyeAxis(w < 0 ? -1 : 1), dq = sub([x, y, z], q), al = dot(dq, ax), pr = Math.sqrt(Math.max(0, dot(dq, dq) - al * al)) / this.eyeR; if (al > 0 && pr < 0.84) { dense = 0; bare = Math.max(bare, 0.5); } if (al > 0) len *= mix(0.5, 1, ease(0.8, 2.2, pr));
    }
    if (ear) { lie = unit(this.earAxis(z < 0 ? -1 : 1)); len = base * (inside ? mix(1.1, 0.25, ear) : mix(0.7, 0.3, ear)) ; lift = inside ? 0.7 : 0.25; dense = inside ? 1.5 : 3; tip = inside ? lerp(C.pale, [0.55, 0.3, 0.24], 0.25) : lerp(lerp(C.side, C.back, 0.5), C.dark, T.earTip > 0.35 ? ease(0.1, 0.8, ear) * 0.9 : 0); if (T.ear > 0.7 && ear > 0.93) len *= 2.6; }
    tip = lerp(tip, [tip[0] * 0.55, tip[1] * 0.5, tip[2] * 0.48], clamp(wob * 0.9 + 0.12, 0, 0.4)); len *= 1 + wob * 0.5;
    const root = lerp(C.wool, tip, 0.74);
    return { len: Math.max(0.0025, len), wide: mix(0.00042, 0.00105, ease(0.004, 0.03, len)), dense, lie, lift, tip, root, bare };
  }
  /** The way each eye faces: forward and well out to the side. */
  eyeAxis(e: number): V3 { return unit(add(add(add([0, 0, 0], this.fwd, 0.72), this.top, 0.06), this.right, e * 0.7)); }
  earAxis(e: number): V3 { const o = mix(0.35, 0.85, this.t.earWide) + (this.horned ? 0.3 : 0), d = unit([-0.22, 1, e * o]); return unit(add(add(add([0, 0, 0], this.fwd, d[0]), this.top, d[1]), this.right, d[2])); }
}
const blendHalf = (q: Q4): Q4 => blendQ([0, 0, 0, 1], q);
const blendQ = (a: Q4, b: Q4): Q4 => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => v + s * b[i]!) as Q4, l = Math.hypot(...q); return q.map(v => v / l) as Q4; };
