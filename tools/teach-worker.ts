import { run } from "../src/3d/body.ts"; import { land } from "../src/3d/land.ts"; import { race } from "../src/3d/race.ts";
const lands = new Map<string, Float64Array>();
globalThis.onmessage = (e: MessageEvent) => { const { g, t, hills } = e.data, k = hills.join(); if (!lands.has(k)) lands.set(k, land(hills[0], hills[1], hills[2])); postMessage(race(run, g, lands.get(k)!, t)); };
