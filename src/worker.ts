import { race } from "./evolve.ts"; import { engine } from "./farm.ts"; import { world } from "./worlds.ts";
const ready = engine();
self.onmessage = async (e: MessageEvent) => { const { run } = await ready; postMessage({ id: e.data.id, scores: race(run, e.data.herd, world(e.data.world)) }); };
