import { parentPort, workerData } from 'node:worker_threads';
import { Search } from '../src/chaffin.ts';
const { n, shared } = workerData as { n: number; shared: Int32Array };
const s = new Search(n);
s.keep = 1;
const sync = (b: number): number => {
  for (;;) {
    const x = Atomics.load(shared, 0);
    if (x >= b) return x;
    if (Atomics.compareExchange(shared, 0, x, b) === x) return b;
  }
};
parentPort!.on('message', ({ w, best, units }: { w: number; best: number[]; units: number[][] }) => {
  best.forEach((b, i) => { s.best[i] = b; });
  const out = { goal: 0, count: 0, nodes: 0, found: [] as string[] };
  for (;;) {
    const i = Atomics.add(shared, 1, 1);
    if (i >= units.length) break;
    const r = s.runUnit(w, units[i], Atomics.load(shared, 0), sync);
    out.nodes += r.nodes;
    if (r.count === 0) continue;
    if (r.goal > out.goal) { out.goal = r.goal; out.count = 0; out.found = r.found; }
    if (r.goal === out.goal) out.count += r.count;
  }
  parentPort!.postMessage(out);
});
