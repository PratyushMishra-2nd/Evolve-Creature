// Shares races between worker threads, eight creatures at a time. Scores go back to their own places.
import type { Genome } from "../src/3d/genome.ts"; import type { Report, Trial } from "../src/3d/race.ts";
export function pool(n: number) {
  const ws = Array.from({ length: n }, () => new Worker(new URL("./teach-worker.ts", import.meta.url).href)), size = 8;
  const go = async (g: Genome[], t: Trial, hills: readonly [number, number, number]): Promise<Report[]> => {
    const out: Report[][] = []; let next = 0;
    await Promise.all(ws.map(w => new Promise<void>((ok, fail) => { w.onerror = fail; const give = () => { const i = next; if (i * size >= g.length) return ok(); next++; w.onmessage = e => { out[i] = e.data; give(); }; w.postMessage({ g: g.slice(i * size, (i + 1) * size), t, hills }); }; give(); }))); return out.flat();
  };
  return { go, close: () => ws.forEach(w => w.terminate()) };
}
