// The physics of one herd, in f64, using only + - * / sqrt floor and comparisons. `blood/body.blood` holds the
// same sums; tests require identical bytes. Units: metres, seconds, kilograms.
export const MAX_NODES = 10, MAX_LINKS = 20;
/** Numbers per creature: a head, then the nodes, then the links. */
export const HEAD = 8, NODE = 10, LINK = 8, LINKS_AT = HEAD + MAX_NODES * NODE, SIZE = LINKS_AT + MAX_LINKS * LINK;
/** Bytes per creature in the wiring: node count, link count, then two node numbers per link. */
export const WIRE = 2 + MAX_LINKS * 2;
/** Head slots. FELL is 1 once the creature has fainted; SCORE stops changing then.
 *  Feet are the FEET nodes from node FOOT on. AIR counts the frames since a foot last touched the ground. */
export const TICK = 0, RATE = 1, FELL = 2, START = 3, SCORE = 4, FOOT = 5, FEET = 6, AIR = 7;
/** Node slots. PUSH is how hard the ground pressed in the last substep. */
export const X = 0, Y = 1, PX = 2, PY = 3, VX = 4, VY = 5, W = 6, R = 7, GRIP = 8, PUSH = 9;
/** Link slots. ON and OFF are 1/duty and 1/(1-duty); GAIN is 1/(wa+wb+compliance/h^2); CAP is force*h^2. */
export const REST = 0, AMP = 1, PHASE = 2, DUTY = 3, ON = 4, OFF = 5, GAIN = 6, CAP = 7;
/** Numbers per ground cell: height at its left edge, slope, and the ground's normal. */
export const CELL = 4, CELLS_PER_M = 4;
export const SETTLE = 1, TOP_SPEED = 30;

/** Rules: substeps per 1/60 s, gravity, share of speed the air takes per second, and whether a creature faints when its head
 *  touches the ground or drops below the middle of its body. */
export interface Rules { substeps: number; gravity: number; drag: number; headRule: number; /** Frames without a foot on the ground before a creature faints, as in race walking. 0 allows any leap. */ air: number; /** How near the ground, in metres, the torso may come before a creature faints. Below 0 it may lie down. */ belly: number }

/** Moves creatures `from`..`to` on by `frames` sixtieths of a second. With `stop`, fainted creatures are skipped. */
export function run(b: Float64Array, wire: Uint8Array, land: Float64Array, from: number, to: number, frames: number, substeps: number, gravity: number, drag: number, headRule: number, air: number, belly: number, stop: number): void {
  const h = 1 / (60 * substeps), inv = 1 / h, fall = gravity * h, keep = 1 - drag * h, last = land.length / CELL - 1, far = TOP_SPEED * h;
  for (let c = from; c < to; c++) {
    const o = c * SIZE, w = c * WIRE, nodes = wire[w]!, links = wire[w + 1]!, nEnd = o + HEAD + nodes * NODE, legs = o + HEAD + b[o + FOOT]! * NODE, rate = b[o + RATE]!;
    for (let f = 0; f < frames; f++) {
      if (stop !== 0 && b[o + FELL]! !== 0) break;
      let tick = b[o + TICK]!, hit = 0;
      for (let s = 0; s < substeps; s++) {
        const t = tick * h, wake = (t - SETTLE) * 2, ramp = wake < 0 ? 0 : wake > 1 ? 1 : wake;
        tick += 1;
        for (let n = o + HEAD; n < nEnd; n += NODE) {
          const vx = b[n + VX]! * keep, vy = (b[n + VY]! - fall) * keep, x = b[n]!, y = b[n + Y]!;
          b[n + PX] = x; b[n + PY] = y; b[n] = x + vx * h; b[n + Y] = y + vy * h;
        }
        for (let i = 0; i < links; i++) {
          const l = o + LINKS_AT + i * LINK, p = o + HEAD + wire[w + 2 + i * 2]! * NODE, q = o + HEAD + wire[w + 3 + i * 2]! * NODE;
          const beat = t * rate + b[l + PHASE]!, part = beat - Math.floor(beat), duty = b[l + DUTY]!;
          const u = part < duty ? part * b[l + ON]! : (part - duty) * b[l + OFF]!, bump = 4 * u * (1 - u), wave = part < duty ? bump : -bump;
          const want = b[l]! * (1 + b[l + AMP]! * ramp * wave);
          const dx = b[q]! - b[p]!, dy = b[q + Y]! - b[p + Y]!, len = Math.sqrt(dx * dx + dy * dy + 1e-12), cap = b[l + CAP]!;
          let pull = (len - want) * b[l + GAIN]!;
          pull = pull > cap ? cap : pull < -cap ? -cap : pull;
          pull = pull / len;
          const wp = pull * b[p + W]!, wq = pull * b[q + W]!;
          b[p] = b[p]! + dx * wp; b[p + Y] = b[p + Y]! + dy * wp; b[q] = b[q]! - dx * wq; b[q + Y] = b[q + Y]! - dy * wq;
        }
        for (let n = o + HEAD; n < nEnd; n += NODE) {
          let x = b[n]!, y = b[n + Y]!; const px = b[n + PX]!, py = b[n + PY]!;
          const at = x * CELLS_PER_M, cell = at > 0 ? (at < last ? Math.floor(at) : last) : 0, g = cell * CELL, nx = land[g + 2]!, ny = land[g + 3]!;
          const push = b[n + R]! - (y - (land[g]! + land[g + 1]! * (x - cell * (1 / CELLS_PER_M)))) * ny;
          if (push > -belly && n > o + HEAD && n < legs) hit = 1;
          if (push > 0) {
            x += nx * push; y += ny * push;
            const slip = (x - px) * ny - (y - py) * nx, most = push * b[n + GRIP]!, stopIt = slip > most ? most : slip < -most ? -most : slip;
            x -= ny * stopIt; y += nx * stopIt;
            b[n + PUSH] = push;
            if (n === o + HEAD) hit = 1;
          } else b[n + PUSH] = 0;
          const ex = x - px, ey = y - py, mx = ex > far ? far : ex < -far ? -far : ex, my = ey > far ? far : ey < -far ? -far : ey;
          let vx = mx * inv, vy = my * inv;
          // The ground stops a node but never throws it, or the corners of steps would fire creatures into the air.
          if (push > 0) { const away = vx * nx + vy * ny; if (away > 0) { vx -= away * nx; vy -= away * ny; } }
          b[n] = px + mx; b[n + Y] = py + my; b[n + VX] = vx; b[n + VY] = vy;
        }
      }
      b[o + TICK] = tick;
      let sum = 0, high = 0;
      for (let n = o + HEAD; n < nEnd; n += NODE) { sum += b[n]!; high += b[n + Y]!; }
      if (b[o + HEAD + Y]! * nodes < high) hit = 1;
      const feet = legs + b[o + FEET]! * NODE; let off = b[o + AIR]! + 1;
      for (let n = legs; n < feet; n += NODE) if (b[n + PUSH]! > 0) off = 0;
      b[o + AIR] = off; if (air !== 0 && off > air) hit = 1;
      const x = sum / nodes;
      if (tick * h <= SETTLE) b[o + START] = x;
      else if (b[o + FELL]! === 0) { if (hit !== 0 && headRule !== 0) b[o + FELL] = 1; b[o + SCORE] = x - b[o + START]!; }
    }
  }
}
