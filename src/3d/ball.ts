// A ball with real weight. It bounces on the ground and knocks the parts of an animal it touches, and they knock it back.
import * as B from "./body.ts";
import { height } from "./land.ts";
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; mass: number; hits: number }
export const ball = (r = 0.16, mass = 4): Ball => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r, mass, hits: 0 });
/** One short step of `h` seconds against creature `c`. */
export function roll(s: Ball, b: Float64Array, c: number, land: Float64Array, h: number, gravity: number): void {
  if (s.y < -20) return;
  s.vy -= gravity * h; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
  const e = 0.05, g = height(land, s.x, s.z), sx = (height(land, s.x + e, s.z) - height(land, s.x - e, s.z)) / (2 * e), sz = (height(land, s.x, s.z + e) - height(land, s.x, s.z - e)) / (2 * e), m = 1 / Math.sqrt(1 + sx * sx + sz * sz), low = (s.y - g) * m - s.r;
  if (low < 0) {
    const nx = -sx * m, nz = -sz * m, v = s.vx * nx + s.vy * m + s.vz * nz; s.x -= nx * low; s.y -= m * low; s.z -= nz * low;
    if (v < 0) { const k = -v * (v < -0.6 ? 1.45 : 1); s.vx += nx * k; s.vy += m * k; s.vz += nz * k; } const d = 1 - 0.9 * h; s.vx *= d; s.vz *= d;
  }
  const o = c * B.SIZE;
  for (let i = 0; i < b[o + B.NB]!; i++) {
    const k = o + B.BODIES + i * B.BODY, a0 = b[k + B.HALF]!, a1 = b[k + B.HALF + 1]!, a2 = b[k + B.HALF + 2]!, R = k + B.R;
    const ax = b[R]! * a0 + b[R + 1]! * a1 + b[R + 2]! * a2, ay = b[R + 3]! * a0 + b[R + 4]! * a1 + b[R + 5]! * a2, az = b[R + 6]! * a0 + b[R + 7]! * a1 + b[R + 8]! * a2, dx = s.x - b[k]!, dy = s.y - b[k + 1]!, dz = s.z - b[k + 2]!, aa = ax * ax + ay * ay + az * az;
    const t = aa > 0 ? Math.max(-1, Math.min(1, (dx * ax + dy * ay + dz * az) / aa)) : 0, px = ax * t, py = ay * t, pz = az * t, ex = dx - px, ey = dy - py, ez = dz - pz, d = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-9, deep = s.r + b[k + B.RAD]! - d; if (deep <= 0) continue;
    const nx = ex / d, ny = ey / d, nz = ez / d, rx = px + nx * b[k + B.RAD]!, ry = py + ny * b[k + B.RAD]!, rz = pz + nz * b[k + B.RAD]!, wx = b[k + B.W]!, wy = b[k + B.W + 1]!, wz = b[k + B.W + 2]!;
    const v = (s.vx - b[k + B.V]! - wy * rz + wz * ry) * nx + (s.vy - b[k + B.V + 1]! - wz * rx + wx * rz) * ny + (s.vz - b[k + B.V + 2]! - wx * ry + wy * rx) * nz; s.x += nx * deep; s.y += ny * deep; s.z += nz * deep; if (v >= 0) continue;
    const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx, I = k + B.IW, tx = b[I]! * cx + b[I + 1]! * cy + b[I + 2]! * cz, ty = b[I + 1]! * cx + b[I + 3]! * cy + b[I + 4]! * cz, tz = b[I + 2]! * cx + b[I + 4]! * cy + b[I + 5]! * cz;
    const im = b[k + B.IM]!, j = -1.3 * v / (1 / s.mass + im + cx * tx + cy * ty + cz * tz); s.hits++;
    s.vx += nx * j / s.mass; s.vy += ny * j / s.mass; s.vz += nz * j / s.mass; b[k + B.V]! -= nx * j * im; b[k + B.V + 1]! -= ny * j * im; b[k + B.V + 2]! -= nz * j * im; b[k + B.W]! -= tx * j; b[k + B.W + 1]! -= ty * j; b[k + B.W + 2]! -= tz * j;
  }
}
