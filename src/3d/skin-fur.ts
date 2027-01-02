// Turns an animal into things the graphics chip can draw: a skin, hairs, eyes, horns and claws.
// Every hair is a thin curved ribbon rooted in the skin, so it bends with the skin and catches light like hair.
import * as THREE from "three";
import { random } from "../genome.ts";
import { Animal, EAR0, HEAD, LEG0, PER_LEG, type Spot } from "./skin-body.ts";
import { add, cells, clamp, cross, dot, ease, mix, noise, size, sub, surface, unit, type V3 } from "./skin-mesh.ts";

export interface Quality { body: number; face: number; hairs: number; parts: number; thick: number; few: boolean }
export const QUALITY: Record<"hero" | "herd", Quality> = {
  hero: { body: 0.0095, face: 0.0044, hairs: 520000, parts: 6, thick: 0.85, few: false },
  herd: { body: 0.021, face: 0.011, hairs: 52000, parts: 3, thick: 2.1, few: true },
};
const MAX = 4;
/** Skin as arrays: places, normals, four bones each, fur direction, colour, shade. */
interface Skin { at: Float32Array; normal: Float32Array; tri: Uint32Array; bone: Uint8Array; share: Uint8Array; lie: Float32Array; spots: Spot[]; shade: Float32Array; ear: Float32Array; own: Uint8Array }
const byte = (x: number) => Math.round(clamp(x) * 255), signed = (x: number) => Math.round(clamp(x, -1, 1) * 127), colour = (x: number) => byte(Math.sqrt(x));

function skin(A: Animal, q: Quality): Skin {
  const at: number[] = [], normal: number[] = [], tri: number[] = [], ear: number[] = [], own: number[] = [], R = A.R;
  const take = (s: { at: number[]; normal: number[]; tri: number[] }, mine: (x: number, y: number, z: number) => boolean) => { const o = at.length / 3; for (const v of s.at) at.push(v); for (const v of s.normal) normal.push(v); for (const v of s.tri) tri.push(v + o); for (let i = 0; i < s.at.length; i += 3) { ear.push(0); own.push(mine(s.at[i]!, s.at[i + 1]!, s.at[i + 2]!) ? 1 : 0); } };
  take(surface(A.field, A.lo, A.hi, q.body, (x, y, z) => A.face(x, y, z) < q.body * 1.3), (x, y, z) => A.face(x, y, z) < q.body * 0.5);
  const c = A.onHead([0.45, -0.05, 0]), e = R * 1.75; take(surface(A.field, [c[0] - e, c[1] - e, -R], [c[0] + e, c[1] + e, R], q.face, (x, y, z) => A.face(x, y, z) > -q.face), (x, y, z) => A.face(x, y, z) > -q.face * 0.5);
  // Ears: a bent leaf with an outer and an inner face.
  const T = A.t, long = R * mix(0.85, 1.7, T.ear), broad = R * mix(0.3, 0.44, T.earWide) * mix(1.1, 0.85, T.ear), point = mix(0.5, 1.15, T.earTip), nu = q.few ? 7 : 14, nv = q.few ? 6 : 12;
  for (const s of [-1, 1]) {
    const root = A.onHead(A.earBase(s)), axis = A.earAxis(s), open = unit(add(add([0, 0, 0], A.fwd, 0.82), A.right, s * 0.58)), f = unit(add(open, axis, -dot(open, axis))), side = cross(axis, f);
    for (const inner of [false, true]) {
      const o = at.length / 3, P = (u: number, v: number): V3 => { const w = broad * Math.pow(Math.max(0, 1 - u ** 1.7), point) * mix(0.78, 1, Math.sin(Math.min(1, u * 2.2) * 1.57)) + 0.0012, a = v * 1.15, tip = (1 - u) ** 0.5; return add(add(add(root, axis, long * u - R * 0.12), side, w * Math.sin(a) * 1.06), f, -w * Math.cos(a) * 0.95 + w * 0.4 + long * 0.1 * u * u - (inner ? 0 : 0.0035 * tip)); };
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv * 2 - 1, p = P(u, v), h = 0.01, n = unit(cross(sub(P(Math.min(1, u + h), v), P(Math.max(0, u - h), v)), sub(P(u, v + h), P(u, v - h)))); const k = dot(n, f) * Math.cos(v) > 0 === inner ? 1 : -1; at.push(...p); normal.push(n[0] * k, n[1] * k, n[2] * k); ear.push((inner ? -1 : 1) * Math.max(0.001, u)); own.push(1); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1, t = [a, b, a + 1, a + 1, b, b + 1]; const x = (k: number): V3 => [at[k * 3]!, at[k * 3 + 1]!, at[k * 3 + 2]!], face = cross(sub(x(t[1]!), x(t[0]!)), sub(x(t[2]!), x(t[0]!))), nn: V3 = [normal[a * 3]!, normal[a * 3 + 1]!, normal[a * 3 + 2]!]; if (dot(face, nn) < 0) tri.push(t[0]!, t[2]!, t[1]!, t[3]!, t[5]!, t[4]!); else tri.push(...t); }
    }
  }
  // Which bones carry each point, evened out across the skin so that joints fold softly.
  const n = at.length / 3, N = A.bones.length; let w = new Float32Array(n * N);
  for (let i = 0; i < n; i++) { const x = at[i * 3]!, y = at[i * 3 + 1]!, z = at[i * 3 + 2]!; if (ear[i]) { const k = ease(0.02, 0.35, Math.abs(ear[i]!)); w[i * N + HEAD] = 1 - k; w[i * N + EAR0 + (z < 0 ? 0 : 1)] = k; } else A.carry(x, y, z, w, i * N); }
  const sum = new Float32Array(n * N), count = new Float32Array(n), rounds = Math.round((0.02 / q.body) ** 2 * 1.5) + 1;
  for (let r = 0; r < rounds; r++) {
    sum.fill(0); count.fill(0);
    for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k]!, b = tri[t + (k + 1) % 3]!; count[a]!++; count[b]!++; for (let j = 0; j < N; j++) { const p = w[a * N + j]!, c = w[b * N + j]!; if (c) sum[a * N + j]! += c; if (p) sum[b * N + j]! += p; } }
    for (let i = 0; i < n; i++) if (count[i]) for (let j = 0; j < N; j++) w[i * N + j] = w[i * N + j]! * 0.4 + sum[i * N + j]! / count[i]! * 0.6;
  }
  const bone = new Uint8Array(n * MAX), share = new Uint8Array(n * MAX), lie = new Float32Array(n * 3), shade = new Float32Array(n), spots: Spot[] = [];
  for (let i = 0; i < n; i++) {
    const top: [number, number][] = []; for (let j = 0; j < N; j++) { const v = w[i * N + j]!; if (v > 0.004) top.push([v, j]); } top.sort((a, b) => b[0] - a[0]); top.length = Math.min(top.length, MAX); const s = top.reduce((a, b) => a + b[0], 0) || 1; let left = 255; top.forEach(([v, j], k) => { const b = Math.min(left, Math.round(v / s * 255)); bone[i * MAX + k] = j; share[i * MAX + k] = b; left -= b; }); share[i * MAX]! += left;
    const p: V3 = [at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!], m: V3 = [normal[i * 3]!, normal[i * 3 + 1]!, normal[i * 3 + 2]!], spot = A.spot(...p, m, Math.abs(ear[i]!), ear[i]! < 0); spots.push(spot);
    const d = unit(add(spot.lie, m, -dot(spot.lie, m))); lie.set(d, i * 3);
    // Soft darkening: how much flesh stands close in front of this point.
    let dark = 0; if (!ear[i]) for (const [h, k] of [[0.015, 7], [0.04, 4], [0.09, 2.2], [0.17, 1.1]] as const) dark += Math.max(0, h * 0.92 - A.field(p[0] + m[0] * h, p[1] + m[1] * h, p[2] + m[2] * h)) * k; else dark = ear[i]! < 0 ? 0.75 * (1 - Math.abs(ear[i]!)) + 0.1 : 0;
    shade[i] = clamp(1 - dark * 1.15, 0.16, 1);
  }
  return { at: new Float32Array(at), normal: new Float32Array(normal), tri: new Uint32Array(tri), bone, share, lie, spots, shade, ear: new Float32Array(ear), own: new Uint8Array(own) };
}

function skinGeometry(s: Skin, near: number) {
  const g = new THREE.BufferGeometry(), n = s.ear.length, tip = new Uint8Array(n * 4), root = new Uint8Array(n * 4), fur = new Float32Array(n * 2);
  s.spots.forEach((p, i) => { tip.set([colour(p.tip[0]), colour(p.tip[1]), colour(p.tip[2]), byte(s.shade[i]!)], i * 4); const c = [0, 1, 2].map(k => colour(mix(p.root[k]!, p.tip[k]!, near))); root.set([c[0]!, c[1]!, c[2]!, near > 0.5 ? 255 : 0], i * 4); fur[i * 2] = p.len; fur[i * 2 + 1] = p.bare; });
  g.setAttribute("position", new THREE.BufferAttribute(s.at, 3)); g.setAttribute("normal", new THREE.BufferAttribute(s.normal, 3)); g.setAttribute("aTip", new THREE.BufferAttribute(s.lie, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(tip, 4, true)); g.setAttribute("aRoot", new THREE.BufferAttribute(root, 4, true)); g.setAttribute("aFur", new THREE.BufferAttribute(fur, 2)); g.setAttribute("aBone", new THREE.BufferAttribute(s.bone, 4)); g.setAttribute("aShare", new THREE.BufferAttribute(s.share, 4, true)); g.setIndex(new THREE.BufferAttribute(s.tri, 1)); return g;
}

/** Scatters hairs over the skin. They are in random order, so drawing the first part of them gives thinner but even fur. */
function hairs(A: Animal, s: Skin, q: Quality) {
  const r = random(A.seed ^ 0x5f3759df), nt = s.tri.length / 3, sum = new Float64Array(nt), V = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!]; const share = (i: number) => { const d = s.spots[i]!.dense; return q.few ? Math.sqrt(d) : d; }; let total = 0;
  for (let t = 0; t < nt; t++) { const a = s.tri[t * 3]!, b = s.tri[t * 3 + 1]!, c = s.tri[t * 3 + 2]!; if (s.own[a]! + s.own[b]! + s.own[c]! > 1) { const p = V(s.at, a); total += size(cross(sub(V(s.at, b), p), sub(V(s.at, c), p))) * (share(a) + share(b) + share(c)); } sum[t] = total; }
  const whiskers = q.few ? 8 : 26, n = q.hairs + whiskers, P = new Float32Array(n * 3), N = new Int8Array(n * 4), D = new Int8Array(n * 4), F = new Float32Array(n * 2), C = new Uint8Array(n * 4), K = new Uint8Array(n * 4), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), clump = 1 / mix(0.011, 0.02, A.t.shag);
  for (let i = 0; i < whiskers; i++) {
    // Long stiff hairs on the lip.
    const e = i & 1 ? 1 : -1, row = (i >> 1) % 4, col = Math.floor(i / 8), ml = A.nose[0] - 0.66; let p = A.onHead([0.52 + ml - col * 0.09 - row * 0.02, A.nose[1] - 0.02 - row * 0.05, e * 0.4]);
    for (let k = 0; k < 14; k++) { const d = A.field(...p); p = [p[0], p[1], p[2] - e * d * 0.7]; }
    const d = unit(add(add(add([0, 0, 0], A.fwd, 0.05 - col * 0.22), A.top, 0.12 - row * 0.13), A.right, e)); P.set(p, i * 3); N.set([0, 0, e * 127, 0], i * 4); D.set([signed(d[0]), signed(d[1]), signed(d[2]), 0], i * 4); F.set([A.R * mix(0.7, 1.15, r.next()), 0.0006 * Math.sqrt(q.thick)], i * 2); C.set([235, 230, 222, 255], i * 4); K.set([190, 180, 170, 255], i * 4); I.set([HEAD, 0, 0, 0], i * 4); W.set([255, 0, 0, 0], i * 4);
  }
  for (let i = whiskers; i < n; i++) {
    const x = r.next() * total; let lo = 0, hi = nt - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m]! < x) lo = m + 1; else hi = m; }
    const a = s.tri[lo * 3]!, b = s.tri[lo * 3 + 1]!, c = s.tri[lo * 3 + 2]!; let u = r.next(), v = r.next(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, on = (f: Float32Array): V3 => [0, 1, 2].map(k => f[a * 3 + k]! * w + f[b * 3 + k]! * u + f[c * 3 + k]! * v) as V3;
    const p = on(s.at), m = unit(on(s.normal)), g = on(s.lie), A1 = s.spots[a]!, B1 = s.spots[b]!, C1 = s.spots[c]!, of = (k: "len" | "wide" | "lift" | "bare" | "dense") => A1[k] * w + B1[k] * u + C1[k] * v, ear = s.ear[a]!;
    const bare = of("bare"), rnd = r.next(); let len = of("len") * mix(0.62, 1.18, Math.sqrt(r.next())), wide = of("wide") * mix(0.75, 1.25, r.next()); 
    // Colour is looked up at the root of the hair itself, so markings have hair-sharp edges.
    const spot = q.few ? A1 : A.spot(...p, m, Math.abs(ear), ear < 0); if (spot.dense <= 0 || r.next() < (q.few ? bare : spot.bare) * 1.6) len = 0;
    // Comb, with slow swirls; then hairs lean together into tufts.
    const sw = (noise(p[0] * 22, p[1] * 22, p[2] * 22, 5) - 0.5) * 0.9 + (r.next() - 0.5) * 0.45, side = cross(m, g), lay = add(g, side, sw), lift = of("lift") * mix(0.7, 1.35, r.next()); let d = add(lay, m, lift);
    if (!q.few && len > 0.007) { const c = cells(p[0] * clump, p[1] * clump, p[2] * clump, 31), to: V3 = [(c.at[0] / clump - p[0]), (c.at[1] / clump - p[1]), (c.at[2] / clump - p[2])], t = add(to, m, -dot(to, m)); d = add(unit(d), t, (0.25 + r.next() * 0.45) / len * ease(0.007, 0.02, len)); }
    d = unit(d); const grey = mix(0.84, 1.16, r.next()), tick = A.coat.mark === "plain" && r.next() < 0.3 * A.t.grey && len > 0.01 ? 0.25 : 1, sh = s.shade[a]! * w + s.shade[b]! * u + s.shade[c]! * v;
    P.set(p, i * 3); N.set([signed(m[0]), signed(m[1]), signed(m[2]), 0], i * 4); D.set([signed(d[0]), signed(d[1]), signed(d[2]), 0], i * 4); F[i * 2] = len; F[i * 2 + 1] = wide * q.thick;
    C.set([colour(spot.tip[0] * grey * tick), colour(spot.tip[1] * grey * tick), colour(spot.tip[2] * grey * tick), byte(sh)], i * 4); K.set([colour(spot.root[0] * grey), colour(spot.root[1] * grey), colour(spot.root[2] * grey), byte(rnd)], i * 4); for (let k = 0; k < 4; k++) { const from = w > u && w > v ? a : u > v ? b : c; I[i * 4 + k] = s.bone[from * 4 + k]!; W[i * 4 + k] = s.share[from * 4 + k]!; }
  }
  const G = new THREE.InstancedBufferGeometry(), shape: number[] = [], index: number[] = []; for (let k = 0; k < q.parts; k++) { shape.push(-1, k / q.parts, 0, 1, k / q.parts, 0); if (k) { const o = k * 2; index.push(o - 2, o - 1, o, o, o - 1, o + 1); } } shape.push(0, 1, 0); { const o = q.parts * 2; index.push(o - 2, o - 1, o); }
  G.setAttribute("position", new THREE.Float32BufferAttribute(shape, 3)); G.setAttribute("normal", G.getAttribute("position")); G.setIndex(index);
  const put = (name: string, a: THREE.TypedArray, size: number, norm = false) => G.setAttribute(name, new THREE.InstancedBufferAttribute(a, size, norm));
  put("aAt", P, 3); put("aNor", N, 4, true); put("aTip", D, 4, true); put("aFur", F, 2); put("aCol", C, 4, true); put("aRoot", K, 4, true); put("aBone", I, 4); put("aShare", W, 4, true); G.instanceCount = n; return G;
}

/** Eyes, lids, horns and claws. `kind`: 0 eye, 1 lid, 2 horn, 3 claw. */
function bits(A: Animal, fine: boolean) {
  const at: number[] = [], shut: number[] = [], kind: number[] = [], tri: number[] = [], grain: number[] = [], R = A.R, put = (p: V3, c: V3, k: number, b: number, g: V3) => { at.push(...p); shut.push(...c); kind.push(k, b); grain.push(...g); };
  const sheet = (nu: number, nv: number, f: (u: number, v: number) => void, flip = false) => { const o = at.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) f(i / nu, j / nv); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1; if (flip) tri.push(a, a + 1, b, a + 1, b + 1, b); else tri.push(a, b, a + 1, a + 1, b, b + 1); } };
  const er = A.eyeR, q = fine ? 24 : 10;
  A.eyes.forEach((c, i) => {
    const e = i ? 1 : -1, o = A.eyeAxis(e), side0 = unit(cross(A.top, o)), up0 = cross(o, side0), tilt = -e * 0.2, hx = add(add([0, 0, 0], side0, Math.cos(tilt)), up0, Math.sin(tilt)), hy = cross(o, hx), on = (ax: number, ay: number, r: number): V3 => { const l = Math.hypot(ax, ay) || 1e-6, s = Math.sin(l) / l; return add(add(add(c, o, Math.cos(l) * r), hx, ax * s * r), hy, ay * s * r); };
    sheet(q, q, (u, v) => { const t = v * 1.75, f = u * Math.PI * 2, p = on(Math.cos(f) * t, Math.sin(f) * t, er); put(p, p, 0, HEAD, unit(sub(p, c))); }, true);
    const edge = (x: number, h: number) => h * Math.pow(Math.max(0, 1 - x * x), 0.72), thick = [1.0, 1.1, 1.13, 1.1, 1.04, 0.95];
    for (const up of [1, -1]) sheet(q, 5, (u, v) => { const x = (u * 2 - 1) * 1.02, k = Math.round(v * 5), w = [0, 0.02, 0.14, 0.32, 0.6, 1][k]!, open = edge(x, up > 0 ? 0.5 : 0.56) * up, low = -edge(x, 0.56) + 0.02, far = 1.5 * up, wide = x * (1 + w * 0.45), r = er * thick[k]!; const p = on(wide, mix(open, far, w), r), s = up > 0 ? on(wide, mix(low, far, w), r * 1.03) : p; put(p, s, 1, HEAD, [v, 0, 0]); }, up < 0);
  });
  if (A.horned) for (const e of [-1, 1]) {
    const T = A.t, long = mix(1.1, 3.1, T.hornLong), kindOf = T.hornKind, path = (t: number): V3 => kindOf < 0.45 ? [-0.02 - Math.sin(t * 2.1) * long * 0.52, 0.56 + (1 - Math.cos(t * 2.1)) * -0.1 * long + Math.sin(t * 1.6) * long * 0.52, e * (0.24 + t * t * long * 0.24)] : [-0.02 - t * long * 0.42 + Math.cos(t * 9.5) * 0.1 * long * t * (1 - t * 0.6), 0.56 + t * long * 0.66, e * (0.24 + t * long * 0.2 + Math.sin(t * 9.5) * 0.13 * long * t)];
    sheet(fine ? 70 : 18, fine ? 14 : 7, (u, v) => { const c = A.onHead(path(u)), d = unit(sub(A.onHead(path(u + 0.01)), A.onHead(path(u - 0.01)))), s = unit(cross(d, A.fwd)), f = cross(s, d), a = v * Math.PI * 2, ring = 1 + 0.075 * Math.sin(u * long * 26) * (1 - u), r = R * 0.165 * Math.pow(1 - u, 0.72) * ring, p = add(add(c, s, Math.cos(a) * r), f, Math.sin(a) * r); put(p, p, 2, HEAD, [u, v, long]); });
  }
  const U = A.up, F: V3 = [U[1], -U[0], 0];
  A.legs.forEach((l, i) => { const n = A.biped ? 3 : 4, c = A.biped ? l.toe : l.foot, r = l.r; for (let k = 0; k < n; k++) { const w = A.biped ? (k - 1) * 0.58 : (k - 1.5) * 0.45, mid = A.biped ? k === 1 : k === 1 || k === 2, x0 = A.biped ? (mid ? 1.36 : 1.1) : mid ? 1.42 : 1.17, y0 = A.biped ? -0.25 : -0.6, long = A.biped ? 0.55 : 0.32;
    sheet(fine ? 5 : 2, 6, (u, v) => { const a = v * Math.PI * 2, rr = r * 0.115 * (1 - u * 0.93), p = add(add(add(c, F, (x0 + u * long) * r + Math.sin(a) * rr * 0.3), U, (y0 - u * u * 0.3) * r + Math.sin(a) * rr), [0, 0, 1], w * r + Math.cos(a) * rr * 0.7); put(p, p, 3, LEG0 + i * PER_LEG + PER_LEG - 1, [u, v, 0]); }, true); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("aShut", new THREE.Float32BufferAttribute(shut, 3)); g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 2)); g.setAttribute("aGrain", new THREE.Float32BufferAttribute(grain, 3)); g.setIndex(tri); g.computeVertexNormals(); return g;
}

export function build(A: Animal, detail: "hero" | "herd") { const q = QUALITY[detail], s = skin(A, q); return { skin: skinGeometry(s, q.few ? 0.7 : 0.15), hair: hairs(A, s, q), bits: bits(A, detail === "hero") }; }

// ---------------------------------------------------------------- shaders
export type Shared = Record<"bones" | "lag" | "time" | "pixel" | "swell" | "breath" | "blink" | "gaze" | "iris", THREE.IUniform>;
const CARRY = (n: number) => /* glsl */`
uniform vec4 bones[${n * 3}]; uniform vec4 breath;
#ifndef ONE_BONE
attribute vec4 aBone, aShare;
#endif
vec4 m0, m1, m2;
void hold(vec4 b, vec4 w) { m0 = m1 = m2 = vec4(0.); for (int i = 0; i < 4; i++) { int k = int(b[i] + .5) * 3; m0 += bones[k] * w[i]; m1 += bones[k + 1] * w[i]; m2 += bones[k + 2] * w[i]; } }
vec3 place(vec3 p) { vec4 q = vec4(p, 1.); return vec3(dot(m0, q), dot(m1, q), dot(m2, q)); }
vec3 face(vec3 v) { return vec3(dot(m0.xyz, v), dot(m1.xyz, v), dot(m2.xyz, v)); }
float chest(vec3 p) { vec2 d = (p.xy - breath.xy) / breath.z; return breath.w * exp(-dot(d, d)); }
`;
/** How light meets hair: a soft wrapped body light, two glints along the hair, and light that shines through from behind. */
const LIGHT = /* glsl */`
varying vec3 vAlong; varying vec4 vHair; varying vec2 vBare; varying vec3 vSpot;
void furLight(const in IncidentLight directLight, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 C, const in PhysicalMaterial material, inout ReflectedLight o) {
  vec3 L = directLight.direction, T = normalize(vAlong), H = normalize(L + V), albedo = max(material.diffuseColor, vec3(0.)); float t = clamp(vHair.x, 0., 1.), shade = vHair.z, nl = dot(N, L), tl = dot(T, L), stl = sqrt(max(0., 1. - tl * tl));
  float wrap = clamp((nl + .28) / 1.28, 0., 1.); wrap = wrap * mix(wrap, 1., .45);
  vec3 a = normalize(T - N * (.14 + vHair.y * .12)), b = normalize(T + N * (.12 + vHair.y * .16)); float ah = dot(a, H), bh = dot(b, H), sa = sqrt(max(0., 1. - ah * ah)), sb = sqrt(max(0., 1. - bh * bh)), lit = smoothstep(-.15, .4, nl);
  vec3 glint = (vec3(.05) * pow(sa, 110.) + albedo * .3 * pow(sb, 22.)) * lit * smoothstep(.1, .8, t);
  float edge = 1. - abs(dot(N, V)), through = pow(clamp(dot(-L, V) * .5 + .5, 0., 1.), 5.) * edge * edge * smoothstep(.15, 1., t);
  vec3 c = albedo * RECIPROCAL_PI * wrap * mix(.62, 1., stl) + glint + sqrt(albedo) * through * .55;
  // Bare skin: nose and pads are damp.
  float nh = saturate(dot(N, H)), f = pow(1. - saturate(dot(V, H)), 5.); vec3 wet = albedo * RECIPROCAL_PI * saturate(nl) + (.05 + f) * (pow(nh, 90.) * 3.2 + pow(nh, 14.) * .35) * saturate(nl * 3.);
  o.directDiffuse += directLight.color * mix(c * mix(1., shade, .55), wet * shade, vBare.x);
}
void furGlow(const in vec3 irradiance, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 C, const in PhysicalMaterial material, inout ReflectedLight o) { o.indirectDiffuse += irradiance * RECIPROCAL_PI * vHair.z * mix(.55, 1., vHair.z) * (max(material.diffuseColor, vec3(0.)) + vBare.x * (.03 + .32 * pow(1. - saturate(dot(N, V)), 4.))); }
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
#undef RE_Direct_RectArea
#define RE_Direct furLight
#define RE_IndirectDiffuse furGlow
`;
function patch(m: THREE.Material, key: string, u: Partial<Shared>, vertex: [string, string][], fragment: [string, string][] = []) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); const swap = (src: string, list: [string, string][]) => list.reduce((a, [k, v]) => { if (!a.includes(k)) throw new Error(`three changed: ${k}`); return a.replace(k, () => v); }, src); s.vertexShader = swap(s.vertexShader, vertex); s.fragmentShader = swap(s.fragmentShader, fragment); };
  m.customProgramCacheKey = () => key; return m;
}
const COLOURS = (body: string): [string, string][] => [["#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${LIGHT}`], ["#include <color_fragment>", body]];

export function materials(n: number, u: Shared) {
  const carry = CARRY(n), pass = "varying vec3 vAlong; varying vec4 vHair; varying vec2 vBare; varying vec3 vSpot;";
  const hair = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), `hair${n}`, u, [
    ["#include <common>", `#include <common>\n${carry}${pass} varying vec3 vRootCol;
      attribute vec3 aAt; attribute vec4 aNor, aTip, aCol, aRoot; attribute vec2 aFur; uniform vec3 lag; uniform float time, pixel; uniform vec2 swell;`],
    ["#include <beginnormal_vertex>", /* glsl */`
      hold(aBone, aShare); float t = position.y, len = aFur.x, rnd = aRoot.a; vec3 N = normalize(face(aNor.xyz)), D = normalize(face(aTip.xyz)), root = place(aAt + aNor.xyz * chest(aAt)), W0 = (modelMatrix * vec4(root, 1.)).xyz;
      vec3 air = vec3(sin(time * 1.7 + W0.x * 5. + W0.z * 3.) + .5 * sin(time * 4.1 + W0.x * 13. + rnd * 2.), .25 * sin(time * 2.3 + W0.z * 7.), cos(time * 1.3 + W0.z * 6.) * .8) * .09;
      float loose = smoothstep(.012, .06, len); vec3 d1 = normalize(D * .55 + N * .62), tip = normalize(D + (lag + air - vec3(0., .32, 0.)) * loose + lag * .25); tip = normalize(tip + N * max(0., .12 - dot(tip, N)));
      vec3 c1 = d1 * len * .42, c2 = tip * len, at = c1 * 2. * t * (1. - t) + c2 * t * t, along = normalize(mix(c1 * 2., 2. * (c2 - c1), t) + 1e-6);
      vec3 mid = (modelViewMatrix * vec4(root + at, 1.)).xyz, va = mat3(modelViewMatrix) * along, vs = normalize(cross(va, mid) + 1e-7); float wide = aFur.y * swell.x * (1. - t * t * .88), least = -mid.z * pixel * .72; wide = max(wide, least * (1. - t * .5));
      vec3 sd = vs * mat3(modelViewMatrix); if (len <= 0.) wide = 0.;
      vAlong = va; vHair = vec4(t, rnd, aCol.a * mix(.52, 1., smoothstep(0., .7, t)), position.x); vBare = vec2(0.); vSpot = aCol.rgb * aCol.rgb; vRootCol = aRoot.rgb * aRoot.rgb;
      vec3 objectNormal = normalize(N + sd * position.x * .28 + along * .12);`],
    ["#include <begin_vertex>", "vec3 transformed = root + at + sd * position.x * wide * .5;"],
    ["#include <shadowmap_vertex>", "worldPosition.xyz += N * .008;\n#include <shadowmap_vertex>"],
  ], [["#include <common>", "#include <common>\nvarying vec3 vRootCol;"], ["#include <normal_fragment_begin>", "float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;"], ...COLOURS("diffuseColor.rgb = mix(max(vRootCol, 0.) * .88, max(vSpot, 0.), smoothstep(.12, .62, vHair.x));")]);
  const SKIN = "hold(aBone, aShare);";
  const skin = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), `skin${n}`, u, [
    ["#include <common>", `#include <common>\n${carry}${pass} attribute vec3 aTip; attribute vec4 aCol, aRoot; attribute vec2 aFur; varying vec3 vRest;`],
    ["#include <beginnormal_vertex>", `${SKIN} vec3 objectNormal = normalize(face(normal)); vAlong = mat3(modelViewMatrix) * face(aTip); vRest = position; vBare = vec2(aFur.y, aFur.x); vHair = vec4(mix(.35, .8, smoothstep(.016, .004, aFur.x)), .5, aCol.a * mix(mix(.5, .9, max(aRoot.a, smoothstep(.016, .003, aFur.x))), 1., aFur.y), 0.); vSpot = mix(aRoot.rgb * aRoot.rgb, aCol.rgb * aCol.rgb, smoothstep(.02, .005, aFur.x));`],
    ["#include <begin_vertex>", "vec3 transformed = place(position + normal * chest(position));"],
    ["#include <shadowmap_vertex>", "worldPosition.xyz += transformNormalByInverseViewMatrix(transformedNormal, viewMatrix) * .006;\n#include <shadowmap_vertex>"],
  ], [["#include <common>", `#include <common>\nvarying vec3 vRest; vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float pebble(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 1.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z); vec3 r = g + h3(i + g) - f; d = min(d, dot(r, r)); } return sqrt(d); }`],
    ["#include <normal_fragment_maps>", "if (vBare.x > .3) { float b = pebble(vRest * 620.); vec3 q = vec3(dFdx(b), dFdy(b), 0.); normal = normalize(normal + q * .5 * smoothstep(.0, 1., vBare.x) * smoothstep(1.2, .2, length(q) * 2.)); }"],
    ...COLOURS("diffuseColor.rgb = mix(vSpot, vec3(.026, .021, .02), smoothstep(.12, .5, vBare.x));")]);
  const depth = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), `depth${n}`, u, [["#include <common>", `#include <common>\n${carry} attribute vec2 aFur;`], ["#include <begin_vertex>", `${SKIN} vec3 transformed = place(position + normal * aFur.x * .22);`]]);
  const part = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5 }), `bits${n}`, u, [
    ["#include <common>", `#include <common>\n#define ONE_BONE\n${carry} attribute vec3 aShut, aGrain; attribute vec2 aKind; uniform float blink; varying vec3 vGrain; varying float vKind; varying vec3 vLook;`],
    ["#include <beginnormal_vertex>", "hold(vec4(aKind.y, 0., 0., 0.), vec4(1., 0., 0., 0.)); vec3 objectNormal = normalize(face(normal)); vGrain = aGrain; vKind = aKind.x;"],
    ["#include <begin_vertex>", "vec3 transformed = place(mix(position, aShut, blink));"],
    ["#include <worldpos_vertex>", "#include <worldpos_vertex>\nvLook = (modelMatrix * vec4(transformed, 1.)).xyz - cameraPosition;"],
  ], [["#include <common>", "#include <common>\nvarying vec3 vGrain; varying float vKind; varying vec3 vLook; uniform vec3 gaze[2]; uniform vec3 iris;"],
    ["#include <color_fragment>", /* glsl */`float gloss = .5; vec3 shine = vec3(0.);
      if (vKind < .5) { vec3 d = normalize(vGrain), g = gaze[d.z < 0. ? 0 : 1]; float a = acos(clamp(dot(d, g), -1., 1.)); vec3 s = normalize(d - g * dot(d, g)); float f = atan(s.y, s.x + s.z), ray = .5 + .5 * sin(f * 47. + sin(f * 13.) * 3.) ;
        vec3 c = iris * mix(.45, 1.25, smoothstep(.42, .85, a)) * mix(.72, 1.15, ray); c = mix(c, iris * .12, smoothstep(.82, .98, a)); c = mix(vec3(.0025), c, smoothstep(.5, .55, a)); c = mix(c, vec3(.02, .012, .009), smoothstep(.98, 1.06, a)); diffuseColor.rgb = c * .5 * mix(1., .3, smoothstep(.1, .55, d.y)); gloss = .035;
      } else if (vKind < 1.5) { diffuseColor.rgb = vec3(.0085, .0065, .006); gloss = .62; }
      else if (vKind < 2.5) { float r = sin(vGrain.x * vGrain.z * 26.) * .5 + .5; diffuseColor.rgb = mix(vec3(.05, .034, .024), vec3(.13, .09, .058), r) * mix(1.15, .32, smoothstep(.35, 1., vGrain.x)) * (.85 + .3 * fract(sin(floor(vGrain.y * 40.) * 91.7) * 431.)); gloss = mix(.8, .42, vGrain.x); }
      else { diffuseColor.rgb = vec3(.028, .021, .017); gloss = .38; }`],
    ["#include <roughnessmap_fragment>", "float roughnessFactor = gloss;"],
    // The wet eye always mirrors a little sky, even where the page gives it nothing to mirror.
    ["#include <emissivemap_fragment>", "if (vKind < .5) { vec3 nw = transformNormalByInverseViewMatrix(normal, viewMatrix), see = normalize(vLook), m = reflect(see, nw), key = normalize(vec3(0., .34, 0.) - see * .9 + .16 * normalize(cross(see, vec3(0., 1., 0.)))); totalEmissiveRadiance += vec3(.42, .5, .6) * smoothstep(.3, .8, m.y) * .1 + vec3(1., .94, .86) * 1.5 * smoothstep(.962, .984, dot(m, key)); }"]]);
  const partDepth = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), `bitsdepth${n}`, u, [["#include <common>", `#include <common>\n#define ONE_BONE\n${carry} attribute vec2 aKind;`], ["#include <begin_vertex>", "hold(vec4(aKind.y, 0., 0., 0.), vec4(1., 0., 0., 0.)); vec3 transformed = place(position);"]]);
  return { hair, skin, depth, part, partDepth };
}
