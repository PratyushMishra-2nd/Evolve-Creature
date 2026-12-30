// Races a herd on several processor cores. Each worker gets a slice, and the scores go back into the same places,
// so the number of workers can never change a result.
import { ts, wasm, type Run } from "./engine.ts";
import { race } from "./evolve.ts";
import type { Racer } from "./life.ts";
import { world } from "./worlds.ts";
declare const WORKER: string; declare const BODY_WASM: string;
export const bytes = () => Uint8Array.from(atob(BODY_WASM), c => c.charCodeAt(0));
/** The Blood engine, or the TypeScript one if this browser cannot run it. */
export async function engine(): Promise<{ run: Run; blood: boolean }> { try { return { run: await wasm(bytes()), blood: true }; } catch { return { run: ts, blood: false }; } }
export function farm(run: Run): Racer {
  let workers: Worker[] = [], job = 0;
  try { const url = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" })), n = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 2)); workers = Array.from({ length: n }, () => new Worker(url)); } catch { workers = []; }
  return async (herd, w) => {
    if (workers.length) try {
      const id = ++job, size = Math.ceil(herd.length / workers.length), parts = await Promise.all(workers.map((k, i) => new Promise<number[]>((done, fail) => { const slow = setTimeout(() => fail(new Error("slow")), 20000), hear = (e: MessageEvent) => { if (e.data.id !== id) return; k.removeEventListener("message", hear); clearTimeout(slow); done(e.data.scores); }; k.addEventListener("message", hear); k.onerror = e => { clearTimeout(slow); fail(e); }; k.postMessage({ id, world: w.id, herd: herd.slice(i * size, (i + 1) * size) }); })));
      return parts.flat();
    } catch { workers.forEach(k => k.terminate()); workers = []; }
    // No workers: race here in small pieces, so the page stays alive.
    const out: number[] = []; for (let i = 0; i < herd.length; i += 20) { out.push(...race(run, herd.slice(i, i + 20), world(w.id))); await new Promise(r => setTimeout(r)); } return out;
  };
}
