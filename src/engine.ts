// The two engines behind one call: `ts` is body.ts, `wasm` is the Blood build of the same sums.
import { run, type Rules } from "./body.ts";
import type { Herd } from "./genome.ts";
export type Run = (herd: Herd, land: Float64Array, from: number, to: number, frames: number, rules: Rules, stop: boolean) => void;
export const ts: Run = (h, land, from, to, frames, r, stop) => run(h.body, h.wire, land, from, to, frames, r.substeps, r.gravity, r.drag, r.headRule, r.air, r.belly, stop ? 1 : 0);
/** Copies the herd in and out on each call, which costs far less than one frame of physics. */
export async function wasm(bytes: Uint8Array): Promise<Run> {
  const x = new WebAssembly.Instance(await WebAssembly.compile(bytes as BufferSource), {}).exports as Record<string, any>, spots = [0, 0, 0], sizes = [0, 0, 0];
  x.__wasm_call_ctors?.();
  return (h, land, from, to, frames, r, stop) => {
    const data = [h.body, h.wire, land], raw = (d: Float64Array | Uint8Array) => new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    data.forEach((d, i) => { if (sizes[i]! < d.byteLength) { if (spots[i]) x.blood_free(spots[i], sizes[i]); spots[i] = x.blood_alloc(d.byteLength, 16) >>> 0; sizes[i] = d.byteLength; } });
    data.forEach((d, i) => new Uint8Array(x.memory.buffer).set(raw(d), spots[i]!));
    x.ev_run(...data.flatMap((d, i) => [spots[i]!, d.length]), from, to, frames, r.substeps, r.gravity, r.drag, r.headRule, r.air, r.belly, stop ? 1 : 0);
    raw(h.body).set(new Uint8Array(x.memory.buffer, spots[0]!, h.body.byteLength));
  };
}
/** A fingerprint of every bit of the herd. Tells -0 from 0 and one NaN from another. */
export function print(d: Float64Array): string { const v = new Uint32Array(d.buffer, d.byteOffset, d.length * 2); let a = 1, b = 2; for (const n of v) { a = Math.imul(a ^ n, 0x01000193); b = Math.imul((b ^ n) + (b << 7), 0x85ebca6b) ^ (b >>> 13); } return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0"); }
