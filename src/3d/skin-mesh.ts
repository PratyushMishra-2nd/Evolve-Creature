// Small vector sums, noise, and turning a distance field into a smooth closed surface.
export type V3 = [number, number, number];
export type Q4 = [number, number, number, number];
export const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const size = (a: V3) => Math.sqrt(dot(a, a));
export const unit = (a: V3): V3 => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const qmul = (a: Q4, b: Q4): Q4 => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = (q: Q4): Q4 => [-q[0], -q[1], -q[2], q[3]];
export const turn = (q: Q4, v: V3): V3 => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
/** Part of the way from turn `a` to turn `b`. */
export const blend = (a: Q4, b: Q4, t: number): Q4 => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, u = 1 - t, x = a[0] * u + b[0] * s, y = a[1] * u + b[1] * s, z = a[2] * u + b[2] * s, w = a[3] * u + b[3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); return [x * l, y * l, z * l, w * l]; };
/** The shortest turn that takes direction `a` to direction `b`. */
export const arc = (a: V3, b: V3): Q4 => { const c = cross(a, b), w = 1 + dot(a, b), l = Math.sqrt(dot(c, c) + w * w) || 1; return [c[0] / l, c[1] / l, c[2] / l, w / l]; };
export const about = (a: V3, r: number): Q4 => { const s = Math.sin(r / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(r / 2)]; };

export const hash = (x: number, y: number, z: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; };
/** Smooth noise, 0 to 1. */
export function noise(x: number, y: number, z: number, s: number) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let u = x - a, v = y - b, w = z - c; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const m = (i: number, j: number) => mix(hash(a, b + i, c + j, s), hash(a + 1, b + i, c + j, s), u);
  return mix(mix(m(0, 0), m(1, 0), v), mix(m(0, 1), m(1, 1), v), w);
}
export const rough = (x: number, y: number, z: number, s: number) => noise(x, y, z, s) * 0.57 + noise(x * 2.1, y * 2.1, z * 2.1, s + 1) * 0.29 + noise(x * 4.3, y * 4.3, z * 4.3, s + 2) * 0.14;
/** Nearest scattered point: its distance, the second distance, and where it is. */
export function cells(x: number, y: number, z: number, s: number): { a: number; b: number; at: V3; id: number } {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9, id = 0, p = 0, q = 0, r = 0;
  for (let n = 0; n < 27; n++) { const u = i + n % 3 - 1, v = j + (n / 3 | 0) % 3 - 1, w = k + (n / 9 | 0) - 1, fx = u + hash(u, v, w, s), fy = v + hash(u, v, w, s + 1), fz = w + hash(u, v, w, s + 2), d = (fx - x) ** 2 + (fy - y) ** 2 + (fz - z) ** 2; if (d < a) { b = a; a = d; p = fx; q = fy; r = fz; id = hash(u, v, w, s + 3); } else if (d < b) b = d; }
  return { a: Math.sqrt(a), b: Math.sqrt(b), at: [p, q, r], id };
}

export type Field = (x: number, y: number, z: number) => number;
export interface Surface { at: number[]; normal: number[]; tri: number[] }
/** The surface where `f` is zero, inside the box. `keep` may leave cells out. Blocks far from the surface are skipped. */
export function surface(f: Field, lo: V3, hi: V3, h: number, keep?: (x: number, y: number, z: number) => boolean): Surface {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 2, nz = Math.ceil((hi[2] - lo[2]) / h) + 2, v = new Float32Array(nx * ny * nz).fill(1), S = 6, far = S * h * 0.87 * 1.5 + h;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const m = f(lo[0] + (i + S / 2) * h, lo[1] + (j + S / 2) * h, lo[2] + (k + S / 2) * h), skip = Math.abs(m) > far;
    for (let c = k; c < Math.min(nz, k + S); c++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) v[(c * ny + b) * nx + a] = skip ? m : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
  }
  const at: number[] = [], normal: number[] = [], tri: number[] = [], id = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny, near = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const e = h * 0.35, grad = (x: number, y: number, z: number): V3 => unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = (k * ny + j) * nx + i; let inside = 0; for (let n = 0; n < 8; n++) if (v[o + near[n]!]! < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, c = 0;
    for (let a = 0; a < 8; a++) for (let d = 1; d < 8; d <<= 1) { if (a & d) continue; const b = a | d, p = v[o + near[a]!]!, q = v[o + near[b]!]!; if (p < 0 === q < 0) continue; const t = p / (p - q); x += (a & 1) + (d === 1 ? t : 0); y += ((a >> 1) & 1) + (d === 2 ? t : 0); z += ((a >> 2) & 1) + (d === 4 ? t : 0); c++; }
    x = lo[0] + (i + x / c) * h; y = lo[1] + (j + y / c) * h; z = lo[2] + (k + z / c) * h;
    if (keep && !keep(x, y, z)) continue;
    let g = grad(x, y, z); for (let r = 0; r < 2; r++) { const d = clamp(f(x, y, z), -h * 0.5, h * 0.5) * 0.8; x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } g = grad(x, y, z);
    id[o] = at.length / 3; at.push(x, y, z); normal.push(...g);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, b, c, d); else tri.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = (k * ny + j) * nx + i, s = v[o]! < 0;
    if (s !== v[o + sx]! < 0) quad(id[o - sy - sz]!, id[o - sz]!, id[o - sy]!, id[o]!, !s);
    if (s !== v[o + sy]! < 0) quad(id[o - sx - sz]!, id[o - sx]!, id[o - sz]!, id[o]!, !s);
    if (s !== v[o + sz]! < 0) quad(id[o - sx - sy]!, id[o - sy]!, id[o - sx]!, id[o]!, !s);
  }
  return { at, normal, tri };
}
