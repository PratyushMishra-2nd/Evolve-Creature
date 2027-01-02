// One living animal on screen. The physics decides every pose; this only dresses it.
// What is added here is small and passive: breath, blinking, the eyes, a soft tail and ears that lag, fur that sways.
import * as THREE from "three";
import * as B from "./body.ts";
import type { Genome } from "./genome.ts";
import { Animal, EAR0, HEAD, LEG0, PER_LEG, TAIL, TAIL0 } from "./skin-body.ts";
import { build, materials, type Shared } from "./skin-fur.ts";
import { about, arc, blend, clamp, ease, hash, mix, qinv, qmul, turn, unit, type Q4, type V3 } from "./skin-mesh.ts";

export interface Skin {
  object: THREE.Object3D;
  /** Takes the pose of creature `c`. `seconds` is a running clock, not the time since the last call. */
  update(block: Float64Array, c: number, seconds: number): void;
  dispose(): void;
}
/** Soft dark patches on the ground: one under each foot and a wide one under the body. */
function patches(legs: number) {
  const N = 6, at = new Float32Array((legs + 1) * (N + 1) * (N + 1) * 3), uv: number[] = [], own: number[] = [], index: number[] = [];
  for (let p = 0; p <= legs; p++) { const o = p * (N + 1) * (N + 1); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { uv.push(i / N * 2 - 1, j / N * 2 - 1); own.push(p); if (i < N && j < N) { const a = o + j * (N + 1) + i; index.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("own", new THREE.Float32BufferAttribute(own, 1)); g.setIndex(index);
  const dark = { value: new Float32Array(8) }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, uniforms: { dark },
    vertexShader: `attribute float own; uniform float dark[8]; varying vec3 v; void main() { v = vec3(uv, dark[int(own + .5)]); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: "varying vec3 v; void main() { float r = 1. - min(1., length(v.xy)); gl_FragColor = vec4(vec3(.012, .01, .006), r * r * (3. - 2. * r) * v.z); }" });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; return { mesh, at, N, dark: dark.value, g, m };
}

export function makeSkin(genome: Genome, detail: "hero" | "herd"): Skin {
  const A = new Animal(genome), G = build(A, detail), n = A.bones.length, bones = new Float32Array(n * 12), legs = A.legs.length, axes = [A.eyeAxis(-1), A.eyeAxis(1)];
  const gaze = axes.map(a => new THREE.Vector3(...a)), u: Shared = { bones: { value: bones }, lag: { value: new THREE.Vector3() }, time: { value: 0 }, pixel: { value: 0.001 }, swell: { value: new THREE.Vector2(1, 1) }, breath: { value: new THREE.Vector4(A.half * 0.35, 0, A.fat * 2, 0) }, blink: { value: 0 }, gaze: { value: gaze }, iris: { value: new THREE.Vector3(...A.colour.eye) } };
  const M = materials(n, u), object = new THREE.Group(), skin = new THREE.Mesh(G.skin, M.skin), hair = new THREE.Mesh(G.hair, M.hair), part = new THREE.Mesh(G.bits, M.part), ground = patches(legs), reach = Math.max(...A.hi.map(Math.abs), ...A.lo.map(Math.abs)) * 1.25 + 0.1;
  for (const m of [skin, hair, part]) { m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach); m.receiveShadow = true; object.add(m); }
  skin.castShadow = part.castShadow = true; skin.customDepthMaterial = M.depth; part.customDepthMaterial = M.partDepth; object.add(ground.mesh);
  // Far away, fewer but wider hairs give the same coat for less work.
  const all = G.hair.instanceCount, px = new THREE.Vector2(), eye = new THREE.Vector3();
  hair.onBeforeRender = (r, _s, camera) => {
    const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(px).y, zoom = (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5]!; u.pixel.value = 2 / (zoom * h);
    const tall = A.half * 2 / Math.max(0.3, eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(object.position)) * zoom * h / 2, full = detail === "hero" ? 620 : 420, f = clamp((tall / full) ** 1.3, 0.06, 1); G.hair.instanceCount = Math.ceil(all * f); (u.swell.value as THREE.Vector2).x = f ** -0.62;
  };
  const bone = (i: number, q: Q4, p: V3) => { const b = A.bones[i]!, f = qmul(q, qinv(b.turn)), [x, y, z, w] = f, o = i * 12, m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; for (let r = 0; r < 3; r++) { const a = m[r * 3]!, c = m[r * 3 + 1]!, d = m[r * 3 + 2]!; bones[o + r * 4] = a; bones[o + r * 4 + 1] = c; bones[o + r * 4 + 2] = d; bones[o + r * 4 + 3] = p[r]! - a * b.at[0] - c * b.at[1] - d * b.at[2]; } return f; };
  let last = -1, look: V3 = [1, 0, 0]; const tail: Q4[] = [], ears: Q4[] = [], level = new Float32Array(legs), was: V3 = [0, 0, 0], lag: V3 = [0, 0, 0], start = hash(A.seed, 1, 2, 3) * 9, curl = mix(-0.12, 0.2, A.t.curl);
  return {
    object,
    update(b, c, seconds) {
      const o = c * B.SIZE, at = (i: number): V3 => { const k = o + B.BODIES + i * B.BODY; return [b[k]!, b[k + 1]!, b[k + 2]!]; }, tq = (i: number): Q4 => { const k = o + B.BODIES + i * B.BODY + B.Q; return [b[k]!, b[k + 1]!, b[k + 2]!, b[k + 3]!]; }, half = (i: number, a: number) => b[o + B.BODIES + i * B.BODY + B.HALF + a]!;
      const root = at(0), from = (i: number, v: V3): V3 => { const p = at(i), d = turn(tq(i), v); return [p[0] + d[0] - root[0], p[1] + d[1] - root[1], p[2] + d[2] - root[2]]; };
      let dt = seconds - last; const fresh = last < 0 || dt < 0 || dt > 0.5; if (fresh) dt = 0; last = seconds; const soon = (rate: number) => fresh ? 1 : 1 - Math.exp(-dt * rate);
      object.position.set(...root); u.time.value = seconds + start;
      const T = tq(0), H = tq(1); bone(0, T, [0, 0, 0]); bone(1, blend(T, H, 0.5), turn(T, A.neck0)); const F = bone(HEAD, H, from(1, [0, 0, 0]));
      // The tail follows its bone like a soft rope, and the ears trail the head a little.
      const tip = half(2, 0); let p = from(2, [tip, 0, 0]), prev = tq(2); const bend = about([0, 0, 1], curl), dir: V3 = [-1, 0, 0];
      for (let i = 0; i < TAIL; i++) { const want = i ? qmul(prev, bend) : prev; tail[i] = i && tail[i] ? blend(tail[i]!, want, soon(16 - i * 2)) : want; bone(TAIL0 + i, tail[i]!, p); const d = turn(tail[i]!, dir); p = [p[0] + d[0] * tip * 2 / TAIL, p[1] + d[1] * tip * 2 / TAIL, p[2] + d[2] * tip * 2 / TAIL]; prev = tail[i]!; }
      for (let e = 0; e < 2; e++) { const beat = Math.floor((seconds + start) / 2.7 + e * 0.5), part = ((seconds + start) / 2.7 + e * 0.5) % 1, flick = hash(beat, e, A.seed & 255, 4) > 0.72 ? Math.sin(clamp(part * 9) * Math.PI) * 0.3 : 0; ears[e] = ears[e] ? blend(ears[e]!, H, soon(20)) : H; const q = fresh ? H : blend(H, ears[e]!, 0.8); bone(EAR0 + e, flick ? qmul(q, about([0, 1, 0], flick * (e ? 1 : -1))) : q, turnAt(F, A.bones[EAR0 + e]!.at, HEAD)); }
      for (let i = 0; i < legs; i++) {
        const th = 3 + i * 2, k = LEG0 + i * PER_LEG, l = o + B.LEGS + i * B.LEG, q = o + B.CONTACTS + b[l + B.C0]! * B.CONTACT, hip = from(th, [0, half(th, 1), 0]), knee = from(th + 1, [0, half(th + 1, 1), 0]), foot = from(th + 1, [0, -half(th + 1, 1), 0]), t1 = tq(th), t2 = tq(th + 1);
        bone(k, blend(T, t1, 0.5), hip); bone(k + 1, t1, hip); bone(k + 2, blend(t1, t2, 0.5), knee); const S = bone(k + 3, t2, knee);
        // A paw lies flat when it is down and hangs loosely when it is up. Where it is comes from the physics alone.
        const up = turn(S, A.up), N: V3 = b[q + B.N + 1]! > 0 ? [b[q + B.N]!, b[q + B.N + 1]!, b[q + B.N + 2]!] : [0, 1, 0], gap = b[q + B.SEP]!; level[i] = mix(level[i]!, ease(0.07, 0.004, gap), soon(22)); const f = A.biped ? S : qmul(flat(unit(up), N, mix(0.35, 1, level[i]!)), S); bone(k + 4, f, foot);
      }
      // Breath, blinking and where the eyes point.
      const v = o + B.BODIES + B.V, speed = Math.hypot(b[v]!, b[v + 2]!), time = seconds + start; (u.breath.value as THREE.Vector4).w = A.fat * mix(0.018, 0.035, clamp(speed)) * Math.sin(time * mix(1.9, 4.2, 0.3));
      const beat = time / 3.4, w = (beat % 1) * 3.4, when = 0.4 + hash(Math.floor(beat), 7, A.seed & 255, 1) * 2.4, lid = clamp(1 - Math.abs(w - when) / 0.11); u.blink.value = b[o + B.FELL] ? mix(u.blink.value as number, 0.85, soon(2)) : Math.max(0.07, lid * lid * (3 - 2 * lid));
      const still = Math.floor(time / 1.6), stray = (hash(still, 3, A.seed & 255, 2) - 0.5) * 0.5, goal = turn(qinv(F), unit([b[o + B.DIRX]! || 1, -0.12, (b[o + B.DIRZ]! || 0) + stray])); look = blendDir(look, goal, soon(18)); axes.forEach((a, i) => { const d = unit([a[0] + look[0] * 0.34, a[1] + look[1] * 0.34, a[2] + look[2] * 0.34]); gaze[i]!.set(...d); });
      // Loose fur lags behind when the body speeds up or stops.
      const V: V3 = [b[v]!, b[v + 1]!, b[v + 2]!]; for (let i = 0; i < 3; i++) { const push = dt > 0 ? clamp((was[i]! - V[i]!) / dt * 0.045, -0.7, 0.7) : 0; lag[i] = mix(lag[i]!, push - V[i]! * 0.06, fresh ? 0 : soon(9)); was[i] = V[i]!; } (u.lag.value as THREE.Vector3).set(...lag);
      shade(b, o, root);
    },
    dispose() { for (const g of [G.skin, G.hair, G.bits, ground.g]) g.dispose(); for (const m of [M.skin, M.hair, M.part, M.depth, M.partDepth, ground.m]) m.dispose(); object.removeFromParent(); },
  };
  function turnAt(f: Q4, p: V3, i: number): V3 { const o = i * 12; void f; return [0, 1, 2].map(r => bones[o + r * 4]! * p[0] + bones[o + r * 4 + 1]! * p[1] + bones[o + r * 4 + 2]! * p[2] + bones[o + r * 4 + 3]!) as V3; }
  /** A turn from `a` towards `b`, never further than an ankle can go. */
  function flat(a: V3, b: V3, t: number): Q4 { const q = arc(a, b), r = 2 * Math.acos(clamp(q[3])); return blend([0, 0, 0, 1], q, r > 1e-4 ? Math.min(t, 0.75 / r) : t); }
  function blendDir(a: V3, b: V3, t: number): V3 { return unit([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]); }
  /** Lays the dark patches on the ground, whose height is known under every contact point. */
  function shade(b: Float64Array, o: number, root: V3) {
    const nc = b[o + B.NC]!, pts: [number, number, number][] = []; let any = false;
    for (let i = 0; i < nc; i++) { const k = o + B.CONTACTS + i * B.CONTACT, q = o + B.BODIES + b[k]! * B.BODY, R = q + B.R, x = b[k + 1]!, y = b[k + 2]!, z = b[k + 3]!; if (b[k + B.N + 1]! > 0) any = true; pts.push([b[q]! + b[R]! * x + b[R + 1]! * y + b[R + 2]! * z, b[k + B.GH]!, b[q + 2]! + b[R + 6]! * x + b[R + 7]! * y + b[R + 8]! * z]); }
    ground.mesh.visible = any; if (!any) return;
    const ground0 = (x: number, z: number) => { let s = 0, w = 0; for (const p of pts) { const d = 1 / ((p[0] - x) ** 2 + (p[2] - z) ** 2 + 1e-4) ** 2; s += p[1] * d; w += d; } return s / w; }, r = o + B.BODIES + B.R, l = Math.hypot(b[r]!, b[r + 6]!) || 1, fx = b[r]! / l, fz = b[r + 6]! / l, N = ground.N, low = root[1] - ground0(root[0], root[2]);
    for (let p = 0; p <= legs; p++) {
      let x = root[0], z = root[2], a = A.half * 1.7, w = A.fat * 2.6, d = clamp(0.78 - low * 0.5, 0.15, 0.62);
      if (p < legs) { const q = o + B.CONTACTS + b[o + B.LEGS + p * B.LEG + B.C0]! * B.CONTACT, i = (q - o - B.CONTACTS) / B.CONTACT; x = pts[i]![0] + fx * A.legs[p]!.r * 0.3; z = pts[i]![2] + fz * A.legs[p]!.r * 0.3; a = A.legs[p]!.r * (A.biped ? 4 : 2.3); w = A.legs[p]!.r * 1.9; d = 0.85 * ease(0.1, 0, b[q + B.SEP]!); }
      ground.dark[p] = d; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const s = (i / N * 2 - 1) * a, t = (j / N * 2 - 1) * w, X = x + fx * s - fz * t, Z = z + fz * s + fx * t, k = (p * (N + 1) * (N + 1) + j * (N + 1) + i) * 3; ground.at[k] = X - root[0]; ground.at[k + 1] = ground0(X, Z) + 0.006 - root[1]; ground.at[k + 2] = Z - root[2]; }
    }
    (ground.g.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}
