// Bodies in three dimensions, in f64, using only + - * / sqrt floor and comparisons, so every computer agrees.
// `blood/body3.blood` holds the same sums; tests require identical bytes. Units: metres, seconds, kilograms.
// x is forward, y is up, z is to the right. Each creature is one block of SIZE numbers:
// a head, then bodies, joints, contact points, legs and the weights of its brain.
export const HEAD = 32, MAX_B = 16, BODY = 36, MAX_J = 15, JOINT = 86, MAX_C = 28, CONTACT = 28, MAX_L = 6, LEG = 20;
export const INPUTS = 16, OUTPUTS = 4, MAX_HIDDEN = 8, PAIR = OUTPUTS * INPUTS + MAX_HIDDEN * (INPUTS + OUTPUTS);
export const BODIES = HEAD, JOINTS = BODIES + MAX_B * BODY, CONTACTS = JOINTS + MAX_J * JOINT, LEGS = CONTACTS + MAX_C * CONTACT, BRAIN = LEGS + MAX_L * LEG, SIZE = BRAIN + 3 * PAIR;
/** Head slots. FELL is 1 once it has fainted. The sums from SLIDE on stop then. */
export const TICK = 0, NB = 1, NJ = 2, NC = 3, NL = 4, FELL = 5, LIVE = 6, RATE = 7, X0 = 8, Z0 = 9, DIST = 10, SLIDE = 11, WORK = 12, AIR = 13, DIRX = 14, DIRZ = 15, WOBBLE = 16, BOUNCE = 17, HIDDEN = 18, GAIN = 19, CAP = 20, ASTRAY = 21, MASS = 22, WHY = 23, LIMP = 24, SIDE = 25, TILT = 26, JERK = 27;
/** Body slots: place, turn (quaternion, w last), speed, spin, 1/mass, 1/inertia, rotation matrix, world 1/inertia, half axis and radius of its capsule. */
export const P = 0, Q = 3, V = 7, W = 10, IM = 13, II = 14, R = 17, IW = 26, HALF = 32, RAD = 35;
/** Joint slots. Angles are 4*tan(a/4), which is close to the angle and needs no trigonometry. */
export const JA = 0, JB = 1, LA = 2, LB = 5, WANT = 8, GAM = 11, BET = 14, MAX = 17, PULL = 20, HOLD = 23, LO = 26, HI = 29, RA = 32, RB = 35, KI = 38, AX = 44, ME = 53, ERR = 56, ANG = 59, GAP = 62, GE = 65, IA = 68, IB = 77;
/** Contact slots. */
export const CB = 0, CL = 1, CR = 4, MU = 5, LN = 6, L1 = 7, L2 = 8, SEP = 9, N = 10, T1 = 13, T2 = 16, RV = 19, MN = 22, M1 = 23, M2 = 24, GH = 25, NEAR = 26, FOOT = 27;
/** Leg slots. */
export const SD = 0, PR = 1, PHASE = 2, HIP = 3, KNEE = 4, C0 = 5, CN = 6, TOUCH = 7, NSW = 8, NKN = 9, NOUT = 10, RSW = 11, RKN = 12, ROUT = 13, DUTY = 14, STEPS = 15, UP = 16, LIFT = 17, LIFTS = 18, STEP0 = 19;
/** The ground is a square of heights that repeats for ever. */
export const GRID = 256, CELL = 0.25;
export const SETTLE = 30;

/** Height and normal of the ground under (x, z), written at `at`: normal first, height in GH. */
function under(b: Float64Array, k: number, land: Float64Array, x: number, z: number) {
  let u = x * 4, w = z * 4; const fu = Math.floor(u), fw = Math.floor(w); u -= fu; w -= fw;
  const i = fu - Math.floor(fu / 256) * 256, j = fw - Math.floor(fw / 256) * 256, i2 = i + 1 === 256 ? 0 : i + 1, j2 = j + 1 === 256 ? 0 : j + 1;
  const a = land[j * 256 + i]!, d = land[j2 * 256 + i2]!; let gx = 0, gz = 0;
  if (u > w) { const c = land[j * 256 + i2]!; gx = c - a; gz = d - c; } else { const c = land[j2 * 256 + i]!; gz = c - a; gx = d - c; }
  b[k + GH] = a + gx * u + gz * w;
  const nx = -gx * 4, nz = -gz * 4, m = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
  b[k + N] = nx * m; b[k + N + 1] = m; b[k + N + 2] = nz * m;
}

/** The brain: reads the senses of each leg and sets where its muscles pull to. Runs 60 times a second. */
function think(b: Float64Array, o: number) {
  const t = o + BODIES, legs = b[o + NL]!, nh = b[o + HIDDEN]!;
  const fx = b[t + R]!, fy = b[t + R + 3]!, fz = b[t + R + 6]!, sx = b[t + R + 2]!, sy = b[t + R + 5]!, sz = b[t + R + 8]!;
  const wx = b[t + W]!, wy = b[t + W + 1]!, wz = b[t + W + 2]!, vx = b[t + V]!, vy = b[t + V + 1]!, vz = b[t + V + 2]!;
  const ux = b[t + R + 1]!, uy = b[t + R + 4]!, uz = b[t + R + 7]!;
  const roll = (wx * fx + wy * fy + wz * fz) * 0.25, pitch = (wx * sx + wy * sy + wz * sz) * 0.25, yaw = (wx * ux + wy * uy + wz * uz) * 0.25;
  const dx = b[o + DIRX]!, dz = b[o + DIRZ]!, ahead = vx * dx + vz * dz - 1, across = vx * sx + vy * sy + vz * sz, off = (fx * dz - fz * dx) * 2;
  for (let i = 0; i < legs; i++) {
    const l = o + LEGS + i * LEG, s = b[l + SD]!, hip = o + JOINTS + b[l + HIP]! * JOINT, knee = o + JOINTS + b[l + KNEE]! * JOINT, g = o + BRAIN + b[l + PR]! * PAIR;
    let ph = b[l + PHASE]!; ph -= Math.floor(ph);
    const u = ph * 2, c = ph + 0.25, cc = (c - Math.floor(c)) * 2;
    const sin = u < 1 ? 4 * u * (1 - u) : -4 * (u - 1) * (2 - u), cos = cc < 1 ? 4 * cc * (1 - cc) : -4 * (cc - 1) * (2 - cc);
    const mate = o + LEGS + (s > 0 ? i - 1 : i + 1) * LEG;
    const in3 = b[l + TOUCH]!, in4 = b[hip + ANG + 2]! - b[l + NSW]!, in5 = b[knee + ANG + 2]! - b[l + NKN]!, in6 = s * b[hip + ANG]!, in7 = fy * 2, in8 = s * sy * 2, in10 = s * roll, in11 = s * yaw, in12 = s * off, in14 = s * across, in15 = b[mate + TOUCH]!;
    let o0 = 0, o1 = 0, o2 = 0, o3 = 0;
    for (let r = 0; r < OUTPUTS + nh; r++) {
      const w = g + r * INPUTS;
      const sum = b[w]! + b[w + 1]! * sin + b[w + 2]! * cos + b[w + 3]! * in3 + b[w + 4]! * in4 + b[w + 5]! * in5 + b[w + 6]! * in6 + b[w + 7]! * in7 + b[w + 8]! * in8 + b[w + 9]! * pitch + b[w + 10]! * in10 + b[w + 11]! * in11 + b[w + 12]! * in12 + b[w + 13]! * ahead + b[w + 14]! * in14 + b[w + 15]! * in15;
      if (r === 0) o0 = sum; else if (r === 1) o1 = sum; else if (r === 2) o2 = sum; else if (r === 3) o3 = sum;
      else {
        const y = sum / (1 + (sum < 0 ? -sum : sum)), h = g + OUTPUTS * INPUTS + MAX_HIDDEN * INPUTS + (r - OUTPUTS) * OUTPUTS;
        o0 += y * b[h]!; o1 += y * b[h + 1]!; o2 += y * b[h + 2]!; o3 += y * b[h + 3]!;
      }
    }
    o0 = o0 / (1 + (o0 < 0 ? -o0 : o0)); o1 = o1 / (1 + (o1 < 0 ? -o1 : o1)); o2 = o2 / (1 + (o2 < 0 ? -o2 : o2)); o3 = o3 / (1 + (o3 < 0 ? -o3 : o3));
    const a0 = b[l + NSW]! + b[l + RSW]! * o0, a1 = b[l + NKN]! + b[l + RKN]! * o1, a2 = s * (b[l + NOUT]! + b[l + ROUT]! * o2);
    const j0 = a0 - b[hip + WANT + 2]!, j1 = a1 - b[knee + WANT + 2]!;
    if (b[o + FELL] === 0) b[o + JERK] = b[o + JERK]! + j0 * j0 + j1 * j1;
    b[hip + WANT + 2] = a0; b[knee + WANT + 2] = a1; b[hip + WANT] = a2;
    b[l + PHASE] = ph + b[o + RATE]! * (1 + 0.5 * o3) / 60;
  }
}

/** One short step: forces, then joints and ground pushing back, then movement. */
function step(b: Float64Array, o: number, land: Float64Array, h: number, fall: number, soft: number, mass: number, ease: number) {
  const bEnd = o + BODIES + b[o + NB]! * BODY, jEnd = o + JOINTS + b[o + NJ]! * JOINT, cEnd = o + CONTACTS + b[o + NC]! * CONTACT, limp = b[o + LIMP]!;
  for (let k = o + BODIES; k < bEnd; k += BODY) {
    const x = b[k + Q]!, y = b[k + Q + 1]!, z = b[k + Q + 2]!, w = b[k + Q + 3]!;
    const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y - w * z), r2 = 2 * (x * z + w * y), r3 = 2 * (x * y + w * z), r4 = 1 - 2 * (x * x + z * z), r5 = 2 * (y * z - w * x), r6 = 2 * (x * z - w * y), r7 = 2 * (y * z + w * x), r8 = 1 - 2 * (x * x + y * y);
    b[k + R] = r0; b[k + R + 1] = r1; b[k + R + 2] = r2; b[k + R + 3] = r3; b[k + R + 4] = r4; b[k + R + 5] = r5; b[k + R + 6] = r6; b[k + R + 7] = r7; b[k + R + 8] = r8;
    const a = b[k + II]!, c = b[k + II + 1]!, d = b[k + II + 2]!;
    b[k + IW] = r0 * r0 * a + r1 * r1 * c + r2 * r2 * d; b[k + IW + 1] = r0 * r3 * a + r1 * r4 * c + r2 * r5 * d; b[k + IW + 2] = r0 * r6 * a + r1 * r7 * c + r2 * r8 * d;
    b[k + IW + 3] = r3 * r3 * a + r4 * r4 * c + r5 * r5 * d; b[k + IW + 4] = r3 * r6 * a + r4 * r7 * c + r5 * r8 * d; b[k + IW + 5] = r6 * r6 * a + r7 * r7 * c + r8 * r8 * d;
    b[k + V + 1] = b[k + V + 1]! - fall;
  }
  for (let j = o + JOINTS; j < jEnd; j += JOINT) {
    const p = o + BODIES + b[j + JA]! * BODY, q = o + BODIES + b[j + JB]! * BODY;
    const ax = b[j + LA]!, ay = b[j + LA + 1]!, az = b[j + LA + 2]!, bx = b[j + LB]!, by = b[j + LB + 1]!, bz = b[j + LB + 2]!;
    const rax = b[p + R]! * ax + b[p + R + 1]! * ay + b[p + R + 2]! * az, ray = b[p + R + 3]! * ax + b[p + R + 4]! * ay + b[p + R + 5]! * az, raz = b[p + R + 6]! * ax + b[p + R + 7]! * ay + b[p + R + 8]! * az;
    const rbx = b[q + R]! * bx + b[q + R + 1]! * by + b[q + R + 2]! * bz, rby = b[q + R + 3]! * bx + b[q + R + 4]! * by + b[q + R + 5]! * bz, rbz = b[q + R + 6]! * bx + b[q + R + 7]! * by + b[q + R + 8]! * bz;
    b[j + RA] = rax; b[j + RA + 1] = ray; b[j + RA + 2] = raz; b[j + RB] = rbx; b[j + RB + 1] = rby; b[j + RB + 2] = rbz;
    b[j + GAP] = b[q]! + rbx - b[p]! - rax; b[j + GAP + 1] = b[q + 1]! + rby - b[p + 1]! - ray; b[j + GAP + 2] = b[q + 2]! + rbz - b[p + 2]! - raz;
    const a0 = b[p + IW]!, a1 = b[p + IW + 1]!, a2 = b[p + IW + 2]!, a3 = b[p + IW + 3]!, a4 = b[p + IW + 4]!, a5 = b[p + IW + 5]!, b0 = b[q + IW]!, b1 = b[q + IW + 1]!, b2 = b[q + IW + 2]!, b3 = b[q + IW + 3]!, b4 = b[q + IW + 4]!, b5 = b[q + IW + 5]!;
    // How easily the two bodies move apart at the joint, as a 3x3 matrix, then its inverse.
    const m = b[p + IM]! + b[q + IM]!;
    const k0 = m + raz * raz * a3 - 2 * ray * raz * a4 + ray * ray * a5 + rbz * rbz * b3 - 2 * rby * rbz * b4 + rby * rby * b5;
    const k1 = -raz * raz * a1 + rax * raz * a4 + ray * raz * a2 - rax * ray * a5 - rbz * rbz * b1 + rbx * rbz * b4 + rby * rbz * b2 - rbx * rby * b5;
    const k2 = ray * raz * a1 - rax * raz * a3 - ray * ray * a2 + rax * ray * a4 + rby * rbz * b1 - rbx * rbz * b3 - rby * rby * b2 + rbx * rby * b4;
    const k3 = m + raz * raz * a0 - 2 * rax * raz * a2 + rax * rax * a5 + rbz * rbz * b0 - 2 * rbx * rbz * b2 + rbx * rbx * b5;
    const k4 = -ray * raz * a0 + rax * raz * a1 + rax * ray * a2 - rax * rax * a4 - rby * rbz * b0 + rbx * rbz * b1 + rbx * rby * b2 - rbx * rbx * b4;
    const k5 = m + ray * ray * a0 - 2 * rax * ray * a1 + rax * rax * a3 + rby * rby * b0 - 2 * rbx * rby * b1 + rbx * rbx * b3;
    const c0 = k3 * k5 - k4 * k4, c1 = k2 * k4 - k1 * k5, c2 = k1 * k4 - k2 * k3, det = 1 / (k0 * c0 + k1 * c1 + k2 * c2);
    b[j + KI] = c0 * det; b[j + KI + 1] = c1 * det; b[j + KI + 2] = c2 * det; b[j + KI + 3] = (k0 * k5 - k2 * k2) * det; b[j + KI + 4] = (k1 * k2 - k0 * k4) * det; b[j + KI + 5] = (k0 * k3 - k1 * k1) * det;
    // The turn between the bodies, and the axes half way between them.
    const px = b[p + Q]!, py = b[p + Q + 1]!, pz = b[p + Q + 2]!, pw = b[p + Q + 3]!; let qx = b[q + Q]!, qy = b[q + Q + 1]!, qz = b[q + Q + 2]!, qw = b[q + Q + 3]!;
    if (px * qx + py * qy + pz * qz + pw * qw < 0) { qx = -qx; qy = -qy; qz = -qz; qw = -qw; }
    const cw = pw * qw + px * qx + py * qy + pz * qz, t = 4 / (1 + cw);
    b[j + ANG] = (pw * qx - px * qw - py * qz + pz * qy) * t; b[j + ANG + 1] = (pw * qy + px * qz - py * qw - pz * qx) * t; b[j + ANG + 2] = (pw * qz - px * qy + py * qx - pz * qw) * t;
    let x = px + qx, y = py + qy, z = pz + qz, w = pw + qw; const len = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= len; y *= len; z *= len; w *= len;
    b[j + AX] = 1 - 2 * (y * y + z * z); b[j + AX + 1] = 2 * (x * y + w * z); b[j + AX + 2] = 2 * (x * z - w * y); b[j + AX + 3] = 2 * (x * y - w * z); b[j + AX + 4] = 1 - 2 * (x * x + z * z); b[j + AX + 5] = 2 * (y * z + w * x); b[j + AX + 6] = 2 * (x * z + w * y); b[j + AX + 7] = 2 * (y * z - w * x); b[j + AX + 8] = 1 - 2 * (x * x + y * y);
    let sx = 0, sy = 0, sz = 0, tx = 0, ty = 0, tz = 0;
    for (let i = 0; i < 3; i++) {
      const u = b[j + AX + i * 3]!, v = b[j + AX + i * 3 + 1]!, s = b[j + AX + i * 3 + 2]!;
      const ix = a0 * u + a1 * v + a2 * s, iy = a1 * u + a3 * v + a4 * s, iz = a2 * u + a4 * v + a5 * s, jx = b0 * u + b1 * v + b2 * s, jy = b1 * u + b3 * v + b4 * s, jz = b2 * u + b4 * v + b5 * s;
      b[j + IA + i * 3] = ix; b[j + IA + i * 3 + 1] = iy; b[j + IA + i * 3 + 2] = iz; b[j + IB + i * 3] = jx; b[j + IB + i * 3 + 1] = jy; b[j + IB + i * 3 + 2] = jz;
      const angle = b[j + ANG + i]!, lo = b[j + LO + i]!, hi = b[j + HI + i]!; let g = b[j + GAM + i]!, e = (angle - b[j + WANT + i]!) * b[j + BET + i]!;
      // Past the end of a joint's reach, bone stops bone, however strong the muscle.
      if (angle < lo) { g = 0; e = (angle - lo) * soft; } else if (angle > hi) { g = 0; e = (angle - hi) * soft; }
      b[j + GE + i] = g; b[j + ERR + i] = e; b[j + ME + i] = 1 / (u * (ix + jx) + v * (iy + jy) + s * (iz + jz) + g);
      const l = b[j + PULL + i]!; sx += ix * l; sy += iy * l; sz += iz * l; tx += jx * l; ty += jy * l; tz += jz * l;
    }
    const fx = b[j + HOLD]!, fy = b[j + HOLD + 1]!, fz = b[j + HOLD + 2]!, pm = b[p + IM]!, qm = b[q + IM]!;
    const cx = ray * fz - raz * fy, cy = raz * fx - rax * fz, cz = rax * fy - ray * fx, dx = rby * fz - rbz * fy, dy = rbz * fx - rbx * fz, dz = rbx * fy - rby * fx;
    b[p + V] = b[p + V]! - fx * pm; b[p + V + 1] = b[p + V + 1]! - fy * pm; b[p + V + 2] = b[p + V + 2]! - fz * pm; b[q + V] = b[q + V]! + fx * qm; b[q + V + 1] = b[q + V + 1]! + fy * qm; b[q + V + 2] = b[q + V + 2]! + fz * qm;
    b[p + W] = b[p + W]! - sx - (a0 * cx + a1 * cy + a2 * cz); b[p + W + 1] = b[p + W + 1]! - sy - (a1 * cx + a3 * cy + a4 * cz); b[p + W + 2] = b[p + W + 2]! - sz - (a2 * cx + a4 * cy + a5 * cz);
    b[q + W] = b[q + W]! + tx + (b0 * dx + b1 * dy + b2 * dz); b[q + W + 1] = b[q + W + 1]! + ty + (b1 * dx + b3 * dy + b4 * dz); b[q + W + 2] = b[q + W + 2]! + tz + (b2 * dx + b4 * dy + b5 * dz);
  }
  for (let k = o + CONTACTS; k < cEnd; k += CONTACT) {
    const q = o + BODIES + b[k + CB]! * BODY, lx = b[k + CL]!, ly = b[k + CL + 1]!, lz = b[k + CL + 2]!, rad = b[k + CR]!;
    let rx = b[q + R]! * lx + b[q + R + 1]! * ly + b[q + R + 2]! * lz, ry = b[q + R + 3]! * lx + b[q + R + 4]! * ly + b[q + R + 5]! * lz, rz = b[q + R + 6]! * lx + b[q + R + 7]! * ly + b[q + R + 8]! * lz;
    const y = b[q + 1]! + ry; under(b, k, land, b[q]! + rx, b[q + 2]! + rz);
    const nx = b[k + N]!, ny = b[k + N + 1]!, nz = b[k + N + 2]!, sep = (y - b[k + GH]!) * ny - rad; b[k + SEP] = sep;
    if (sep > 0.03) { b[k + NEAR] = 0; b[k + LN] = 0; b[k + L1] = 0; b[k + L2] = 0; continue; }
    b[k + NEAR] = 1; rx -= nx * rad; ry -= ny * rad; rz -= nz * rad; b[k + RV] = rx; b[k + RV + 1] = ry; b[k + RV + 2] = rz;
    const m = 1 / Math.sqrt(nx * nx + ny * ny), ux = ny * m, uy = -nx * m, vx = -nz * uy, vy = nz * ux, vz = nx * uy - ny * ux;
    b[k + T1] = ux; b[k + T1 + 1] = uy; b[k + T1 + 2] = 0; b[k + T2] = vx; b[k + T2 + 1] = vy; b[k + T2 + 2] = vz;
    const a0 = b[q + IW]!, a1 = b[q + IW + 1]!, a2 = b[q + IW + 2]!, a3 = b[q + IW + 3]!, a4 = b[q + IW + 4]!, a5 = b[q + IW + 5]!, im = b[q + IM]!;
    for (let i = 0; i < 3; i++) {
      const s = k + N + i * 3, ex = b[s]!, ey = b[s + 1]!, ez = b[s + 2]!, cx = ry * ez - rz * ey, cy = rz * ex - rx * ez, cz = rx * ey - ry * ex;
      b[k + MN + i] = 1 / (im + cx * (a0 * cx + a1 * cy + a2 * cz) + cy * (a1 * cx + a3 * cy + a4 * cz) + cz * (a2 * cx + a4 * cy + a5 * cz));
    }
    const l = b[k + LN]!, l1 = b[k + L1]!, l2 = b[k + L2]!, fx = nx * l + ux * l1 + vx * l2, fy = ny * l + uy * l1 + vy * l2, fz = nz * l + vz * l2, cx = ry * fz - rz * fy, cy = rz * fx - rx * fz, cz = rx * fy - ry * fx;
    b[q + V] = b[q + V]! + fx * im; b[q + V + 1] = b[q + V + 1]! + fy * im; b[q + V + 2] = b[q + V + 2]! + fz * im;
    b[q + W] = b[q + W]! + a0 * cx + a1 * cy + a2 * cz; b[q + W + 1] = b[q + W + 1]! + a1 * cx + a3 * cy + a4 * cz; b[q + W + 2] = b[q + W + 2]! + a2 * cx + a4 * cy + a5 * cz;
  }
  solve(b, o, jEnd, cEnd, soft, mass, ease, 1 / h, limp);
  const half = h * 0.5;
  for (let k = o + BODIES; k < bEnd; k += BODY) {
    let wx = b[k + W]!, wy = b[k + W + 1]!, wz = b[k + W + 2]!; const ww = wx * wx + wy * wy + wz * wz;
    if (ww > 1600) { const s = 40 / Math.sqrt(ww); wx *= s; wy *= s; wz *= s; b[k + W] = wx; b[k + W + 1] = wy; b[k + W + 2] = wz; }
    b[k] = b[k]! + b[k + V]! * h; b[k + 1] = b[k + 1]! + b[k + V + 1]! * h; b[k + 2] = b[k + 2]! + b[k + V + 2]! * h;
    const x = b[k + Q]!, y = b[k + Q + 1]!, z = b[k + Q + 2]!, w = b[k + Q + 3]!;
    const nx = x + half * (wx * w + wy * z - wz * y), ny = y + half * (wy * w + wz * x - wx * z), nz = z + half * (wz * w + wx * y - wy * x), nw = w - half * (wx * x + wy * y + wz * z), m = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
    b[k + Q] = nx * m; b[k + Q + 1] = ny * m; b[k + Q + 2] = nz * m; b[k + Q + 3] = nw * m;
  }
  // Once more without pushing errors out, so that corrections do not turn into speed.
  solve(b, o, jEnd, cEnd, 0, 1, 0, 0, limp);
}

function solve(b: Float64Array, o: number, jEnd: number, cEnd: number, soft: number, mass: number, ease: number, inv: number, limp: number) {
  for (let j = o + JOINTS; j < jEnd; j += JOINT) {
    const p = o + BODIES + b[j + JA]! * BODY, q = o + BODIES + b[j + JB]! * BODY;
    let px = b[p + W]!, py = b[p + W + 1]!, pz = b[p + W + 2]!, qx = b[q + W]!, qy = b[q + W + 1]!, qz = b[q + W + 2]!;
    for (let i = 0; i < 3; i++) {
      const u = b[j + AX + i * 3]!, v = b[j + AX + i * 3 + 1]!, s = b[j + AX + i * 3 + 2]!, g = b[j + GE + i]!, l = b[j + PULL + i]!; let most = b[j + MAX + i]! * limp, e = b[j + ERR + i]!;
      if (g === 0) { most = 1e9; if (inv === 0) e = 0; }
      let n = l - b[j + ME + i]! * ((qx - px) * u + (qy - py) * v + (qz - pz) * s + e + g * l); n = n > most ? most : n < -most ? -most : n;
      const d = n - l; b[j + PULL + i] = n;
      px -= b[j + IA + i * 3]! * d; py -= b[j + IA + i * 3 + 1]! * d; pz -= b[j + IA + i * 3 + 2]! * d; qx += b[j + IB + i * 3]! * d; qy += b[j + IB + i * 3 + 1]! * d; qz += b[j + IB + i * 3 + 2]! * d;
    }
    const ax = b[j + RA]!, ay = b[j + RA + 1]!, az = b[j + RA + 2]!, bx = b[j + RB]!, by = b[j + RB + 1]!, bz = b[j + RB + 2]!, hx = b[j + HOLD]!, hy = b[j + HOLD + 1]!, hz = b[j + HOLD + 2]!;
    const cx = b[q + V]! + qy * bz - qz * by - b[p + V]! - py * az + pz * ay + b[j + GAP]! * soft, cy = b[q + V + 1]! + qz * bx - qx * bz - b[p + V + 1]! - pz * ax + px * az + b[j + GAP + 1]! * soft, cz = b[q + V + 2]! + qx * by - qy * bx - b[p + V + 2]! - px * ay + py * ax + b[j + GAP + 2]! * soft;
    const fx = -mass * (b[j + KI]! * cx + b[j + KI + 1]! * cy + b[j + KI + 2]! * cz) - ease * hx, fy = -mass * (b[j + KI + 1]! * cx + b[j + KI + 3]! * cy + b[j + KI + 4]! * cz) - ease * hy, fz = -mass * (b[j + KI + 2]! * cx + b[j + KI + 4]! * cy + b[j + KI + 5]! * cz) - ease * hz;
    b[j + HOLD] = hx + fx; b[j + HOLD + 1] = hy + fy; b[j + HOLD + 2] = hz + fz;
    const pm = b[p + IM]!, qm = b[q + IM]!, sx = ay * fz - az * fy, sy = az * fx - ax * fz, sz = ax * fy - ay * fx, tx = by * fz - bz * fy, ty = bz * fx - bx * fz, tz = bx * fy - by * fx;
    b[p + V] = b[p + V]! - fx * pm; b[p + V + 1] = b[p + V + 1]! - fy * pm; b[p + V + 2] = b[p + V + 2]! - fz * pm; b[q + V] = b[q + V]! + fx * qm; b[q + V + 1] = b[q + V + 1]! + fy * qm; b[q + V + 2] = b[q + V + 2]! + fz * qm;
    b[p + W] = px - (b[p + IW]! * sx + b[p + IW + 1]! * sy + b[p + IW + 2]! * sz); b[p + W + 1] = py - (b[p + IW + 1]! * sx + b[p + IW + 3]! * sy + b[p + IW + 4]! * sz); b[p + W + 2] = pz - (b[p + IW + 2]! * sx + b[p + IW + 4]! * sy + b[p + IW + 5]! * sz);
    b[q + W] = qx + (b[q + IW]! * tx + b[q + IW + 1]! * ty + b[q + IW + 2]! * tz); b[q + W + 1] = qy + (b[q + IW + 1]! * tx + b[q + IW + 3]! * ty + b[q + IW + 4]! * tz); b[q + W + 2] = qz + (b[q + IW + 2]! * tx + b[q + IW + 4]! * ty + b[q + IW + 5]! * tz);
  }
  for (let k = o + CONTACTS; k < cEnd; k += CONTACT) {
    if (b[k + NEAR] === 0) continue;
    const q = o + BODIES + b[k + CB]! * BODY, rx = b[k + RV]!, ry = b[k + RV + 1]!, rz = b[k + RV + 2]!, im = b[q + IM]!, nx = b[k + N]!, ny = b[k + N + 1]!, nz = b[k + N + 2]!, ux = b[k + T1]!, uy = b[k + T1 + 1]!, wx = b[k + T2]!, wy = b[k + T2 + 1]!, wz = b[k + T2 + 2]!;
    const sx = b[q + W]!, sy = b[q + W + 1]!, sz = b[q + W + 2]!, vx = b[q + V]! + sy * rz - sz * ry, vy = b[q + V + 1]! + sz * rx - sx * rz, vz = b[q + V + 2]! + sx * ry - sy * rx;
    const sep = b[k + SEP]!, l = b[k + LN]!, l1 = b[k + L1]!, l2 = b[k + L2]!; let bias = 0, ms = 1, es = 0;
    if (sep > 0) bias = sep * inv; else if (inv > 0) { bias = (sep + 0.002) * soft; if (bias > 0) bias = 0; if (bias < -2) bias = -2; ms = mass; es = ease; }
    // In the second pass a foot that is still above the ground must not be stopped early.
    if (sep > 0 && inv === 0) bias = sep * 1e3;
    let n = l - ms * b[k + MN]! * (vx * nx + vy * ny + vz * nz + bias) - es * l; if (n < 0) n = 0;
    let a = l1 - b[k + M1]! * (vx * ux + vy * uy), c = l2 - b[k + M2]! * (vx * wx + vy * wy + vz * wz); const most = n * b[k + MU]!, size = a * a + c * c;
    if (size > most * most) { const s = most / Math.sqrt(size); a *= s; c *= s; }
    b[k + LN] = n; b[k + L1] = a; b[k + L2] = c;
    const dn = n - l, d1 = a - l1, d2 = c - l2, fx = nx * dn + ux * d1 + wx * d2, fy = ny * dn + uy * d1 + wy * d2, fz = nz * dn + wz * d2, cx = ry * fz - rz * fy, cy = rz * fx - rx * fz, cz = rx * fy - ry * fx;
    b[q + V] = b[q + V]! + fx * im; b[q + V + 1] = b[q + V + 1]! + fy * im; b[q + V + 2] = b[q + V + 2]! + fz * im;
    b[q + W] = sx + b[q + IW]! * cx + b[q + IW + 1]! * cy + b[q + IW + 2]! * cz; b[q + W + 1] = sy + b[q + IW + 1]! * cx + b[q + IW + 3]! * cy + b[q + IW + 4]! * cz; b[q + W + 2] = sz + b[q + IW + 2]! * cx + b[q + IW + 4]! * cy + b[q + IW + 5]! * cz;
  }
}

/** Sixty times a second: who touches the ground, and the sums that scoring uses. */
function measure(b: Float64Array, o: number, sub: number, h: number) {
  const t = o + BODIES, legs = b[o + NL]!, cEnd = o + CONTACTS + b[o + NC]! * CONTACT, jEnd = o + JOINTS + b[o + NJ]! * JOINT, frame = b[o + TICK]! / sub;
  let hit = 0, down = 0, slide = 0;
  for (let i = 0; i < legs; i++) {
    const l = o + LEGS + i * LEG, c = o + CONTACTS + b[l + C0]! * CONTACT; let on = 0, high = 1e9;
    for (let k = c; k < c + b[l + CN]! * CONTACT; k += CONTACT) {
      if (b[k + SEP]! < high) high = b[k + SEP]!;
      if (b[k + LN]! > 0) {
        on = 1; const q = o + BODIES + b[k + CB]! * BODY, rx = b[k + RV]!, ry = b[k + RV + 1]!, rz = b[k + RV + 2]!, sx = b[q + W]!, sy = b[q + W + 1]!, sz = b[q + W + 2]!;
        const vx = b[q + V]! + sy * rz - sz * ry, vy = b[q + V + 1]! + sz * rx - sx * rz, vz = b[q + V + 2]! + sx * ry - sy * rx, u = vx * b[k + T1]! + vy * b[k + T1 + 1]!, w = vx * b[k + T2]! + vy * b[k + T2 + 1]! + vz * b[k + T2 + 2]!;
        slide += Math.sqrt(u * u + w * w);
      }
    }
    if (b[o + FELL] === 0 && frame > SETTLE) {
      if (on !== 0) { b[l + DUTY] = b[l + DUTY]! + 1; if (b[l + UP]! > 3 && b[l + LIFT]! > 0.015) { b[l + STEPS] = b[l + STEPS]! + 1; b[l + LIFTS] = b[l + LIFTS]! + b[l + LIFT]!; } b[l + UP] = 0; b[l + LIFT] = 0; }
      else { b[l + UP] = b[l + UP]! + 1; if (high > b[l + LIFT]!) b[l + LIFT] = high; }
    }
    b[l + TOUCH] = on; down += on;
  }
  for (let k = o + CONTACTS; k < cEnd; k += CONTACT) if (b[k + FOOT] === 0 && b[k + LN]! > 0) hit = 1;
  const up = b[t + R + 4]!; if (up < 0.4) hit = 2;
  if (b[o + FELL] !== 0) return;
  if (frame <= SETTLE) { b[o + X0] = b[t]!; b[o + Z0] = b[t + 2]!; b[o + WORK] = 0; b[o + JERK] = 0; if (hit === 0) return; }
  const dx = b[o + DIRX]!, dz = b[o + DIRZ]!, go = b[t + V]! * dx + b[t + V + 2]! * dz, x = b[t]! - b[o + X0]!, z = b[t + 2]! - b[o + Z0]!;
  b[o + LIVE] = b[o + LIVE]! + 1; b[o + DIST] = x * dx + z * dz; b[o + SIDE] = z * dx - x * dz;
  b[o + GAIN] = b[o + GAIN]! + (go > b[o + CAP]! ? b[o + CAP]! : go) / 60; b[o + SLIDE] = b[o + SLIDE]! + slide / 60;
  b[o + ASTRAY] = b[o + ASTRAY]! + 1 - (b[t + R]! * dx + b[t + R + 6]! * dz); b[o + TILT] = b[o + TILT]! + 1 - up;
  if (down === 0) b[o + AIR] = b[o + AIR]! + 1;
  const wx = b[t + W]!, wy = b[t + W + 1]!, wz = b[t + W + 2]!; b[o + WOBBLE] = b[o + WOBBLE]! + wx * wx + wy * wy + wz * wz; b[o + BOUNCE] = b[o + BOUNCE]! + b[t + V + 1]! * b[t + V + 1]!;
  let work = 0;
  for (let j = o + JOINTS; j < jEnd; j += JOINT) { const p = o + BODIES + b[j + JA]! * BODY, q = o + BODIES + b[j + JB]! * BODY;
    for (let i = 0; i < 3; i++) if (b[j + GAM + i]! > 0) { const a = b[j + PULL + i]! * ((b[q + W]! - b[p + W]!) * b[j + AX + i * 3]! + (b[q + W + 1]! - b[p + W + 1]!) * b[j + AX + i * 3 + 1]! + (b[q + W + 2]! - b[p + W + 2]!) * b[j + AX + i * 3 + 2]!); work += a < 0 ? -a : a; } }
  b[o + WORK] = b[o + WORK]! + work / h / 60;
  if (hit !== 0) { b[o + FELL] = 1; b[o + WHY] = hit; }
}

/** Moves creatures `from`..`to` on by `ticks` short steps, `sub` of which make one sixtieth of a second. With `stop`, fainted ones are skipped. */
export function run(b: Float64Array, land: Float64Array, from: number, to: number, ticks: number, sub: number, gravity: number, stop: number): void {
  const h = 1 / (60 * sub), rate = 60 * sub * 0.25, hz = rate > 60 ? 60 : rate, w = 6.283185307179586 * hz, a1 = 4 + h * w, a2 = h * w * a1, a3 = 1 / (1 + a2), soft = w / a1, mass = a2 * a3;
  for (let c = from; c < to; c++) {
    const o = c * SIZE;
    for (let k = 0; k < ticks; k++) {
      if (stop !== 0 && b[o + FELL] !== 0) break;
      const t = b[o + TICK]!, f = t / sub;
      if (f === Math.floor(f)) think(b, o);
      step(b, o, land, h, gravity * h, soft, mass, a3);
      const u = t + 1, g = u / sub; b[o + TICK] = u;
      if (g === Math.floor(g)) measure(b, o, sub, h);
    }
  }
}
