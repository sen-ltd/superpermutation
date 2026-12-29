// Chaffin's table for n symbols: node tools/census.mts <n> <threads> <minutes>  -> runs/census-<n>.json
import { writeFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { Search } from '../src/chaffin.ts';

const [n, threads, minutes] = process.argv.slice(2).map(Number);
const shared = new Int32Array(new SharedArrayBuffer(8));
const workers = Array.from({ length: threads }, () => new Worker(new URL('./census-worker.mts', import.meta.url), { workerData: { n, shared } }));
const main = new Search(n);
const rows: { w: number; max: number; count: number; nodes: number; ms: number; example: string }[] = [];
const t0 = Date.now();
type Out = { goal: number; count: number; nodes: number; found: string[] };

for (let w = 0; Date.now() - t0 < minutes * 60000; w++) {
  const t = Date.now();
  let row;
  if (w < 6 || (n === 5 && w < 24)) {
    const r = main.run(w, { keep: 1 });
    row = { max: r.max!, count: r.count, nodes: r.nodes, example: r.found[0] };
  } else {
    let units: number[][] = [];
    for (let d = 10; d < main.best[w - 1] / 2; d += 4) { units = main.split(w, d); if (units.length >= 2000) break; }
    shared[0] = main.best[w - 1] + 1; shared[1] = 0;
    const best = main.best.slice(0, w + 1);
    const outs = await Promise.all(workers.map((k) => new Promise<Out>((ok) => { k.once('message', ok); k.postMessage({ w, best, units }); })));
    const max = Math.max(...outs.map((o) => o.goal));
    const hit = outs.filter((o) => o.goal === max);
    row = { max, count: hit.reduce((a, o) => a + o.count, 0), nodes: outs.reduce((a, o) => a + o.nodes, 0), example: hit[0].found[0] };
    main.best[w] = max;
  }
  rows.push({ w, ...row, ms: Date.now() - t });
  console.log(w, row.max, row.count, row.nodes, `${Date.now() - t} ms`);
  writeFileSync(`runs/census-${n}.json`, JSON.stringify({ n, threads, totalMs: Date.now() - t0, rows }, null, 1));
  if (row.max === main.t.perms) break;
}
for (const k of workers) void k.terminate();
