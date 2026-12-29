import { Search } from './chaffin.ts';

export type Ask = { kind: 'proof' } | { kind: 'unit'; best: number[]; prefix: number[]; id: number };
export type Tell =
  | { kind: 'row'; w: number; max: number | null; count: number; nodes: number; ms: number }
  | { kind: 'units'; best: number[]; units: number[][]; ms: number }
  | { kind: 'done'; id: number; found: string[]; nodes: number };

const tell = (m: Tell): void => postMessage(m);
const s = new Search(5);

onmessage = (e: MessageEvent<Ask>) => {
  const m = e.data;
  if (m.kind === 'proof') {
    const t0 = performance.now();
    // 153 symbols = 4 + 120 + 29 wasted. Show that 28 wasted symbols are not enough.
    for (let w = 0; w <= 28; w++) {
      const r = s.run(w, w === 28 ? { goal: 120 } : {});
      tell({ kind: 'row', w, max: r.max, count: r.count, nodes: r.nodes, ms: performance.now() - t0 });
    }
    let units: number[][] = [];
    for (let d = 10; units.length < 150 && d < 60; d += 2) units = s.split(29, d);
    tell({ kind: 'units', best: s.best.slice(), units, ms: performance.now() - t0 });
  } else {
    m.best.forEach((b, i) => { s.best[i] = b; });
    s.keep = 100;
    const r = s.runUnit(29, m.prefix, 120, (b) => b);
    tell({ kind: 'done', id: m.id, found: r.count ? r.found : [], nodes: r.nodes });
  }
};
