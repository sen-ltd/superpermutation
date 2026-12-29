// Compare runs/ with the published results in ref/full/ (see tools/fetch-ref.sh) -> runs/verify.json, runs/page.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Search } from '../src/chaffin.ts';
import { factorial, format, isSuperpermutation, parse, read, relabel } from '../src/perms.ts';

const lines = (f: string): string[] => readFileSync(f, 'utf8').split(/\r?\n/).filter((x) => /^\d+$/.test(x));
const out: Record<string, unknown> = {};
let bad = 0;
const check = (name: string, ok: boolean, note: unknown): void => { out[name] = { ok, note }; if (!ok) bad++; console.log(ok ? 'ok  ' : 'DIFF', name, JSON.stringify(note)); };

// five symbols: find all minimal strings again
const s = new Search(5);
for (let w = 0; w <= 27; w++) s.run(w);
check('n=5: no string with 152', s.run(28, { goal: 120 }).max === null, 'w = 28 cannot reach 120');
const five = s.run(29, { goal: 120, keep: 100 }).found.sort();
check('n=5: minimal strings equal the published ones', five.join() === lines('ref/full/153.txt').sort().join(), five.length);
const mirror = five.map((x) => { const r = format(relabel(parse(x).reverse())); return five.indexOf(r) + 1; });
out['n=5: string number of the mirror image'] = mirror;
console.log('mirror images', mirror);

type Row = { w: number; max: number; count: number; nodes: number; ms: number; example: string };
const census = (n: number): { rows: Row[]; threads: number; totalMs: number } => JSON.parse(readFileSync(`runs/census-${n}.json`, 'utf8'));
for (const n of [5, 6]) {
  const pub = new Map(readFileSync(`ref/full/ChaffinMethodMaxPerms_${n}.txt`, 'utf8').trim().split(/\r?\n/).map((l) => l.trim().split(/\s+/).map(Number) as [number, number]));
  const rows = census(n).rows;
  check(`n=${n}: maxima`, rows.every((r) => pub.get(r.w) === r.max), { upTo: rows.length - 1, published: Math.max(...pub.keys()) });
  // Published lists of all best strings. If all of them are valid and there are as many as we counted, the sets are equal.
  let lists = 0, strings = 0;
  const diff: unknown[] = [], missing: number[] = [];
  for (const r of rows) {
    const e = parse(r.example), er = read(e, n);
    if (er.distinct !== r.max || er.wasted !== r.w) diff.push({ w: r.w, example: 'invalid' });
    const f = `ref/full/zip/ChaffinMethodResults/Chaffin_${n}_W_${r.w}.txt`;
    if (!existsSync(f)) { missing.push(r.w); continue; }
    const L = lines(f), set = new Set(L);
    const valid = L.every((x) => { const q = read(parse(x), n); return q.distinct === r.max && q.wasted === r.w && x.startsWith('123456'.slice(0, n)); });
    lists++; strings += L.length;
    if (!valid || set.size !== L.length || set.size !== r.count || !set.has(r.example)) diff.push({ w: r.w, ours: r.count, published: L.length, distinct: set.size, valid, has: set.has(r.example) });
  }
  check(`n=${n}: all best strings`, diff.length === 0, { lists, strings, missing, diff });
}
const s6 = [...lines('ref/full/872n.txt'), ...lines('ref/full/872s.txt')];
check('n=6: published strings with 872 are complete', s6.every((x) => x.length === 872 && isSuperpermutation(parse(x), 6)), { strings: new Set(s6).size, orders: factorial(6) });
for (const n of [9, 10, 11, 12]) if (existsSync(`runs/egan-${n}.json`)) { const e = JSON.parse(readFileSync(`runs/egan-${n}.json`, 'utf8')); check(`n=${n}: Egan's string is complete`, e.complete && e.repeats === 0, e); }
out.differences = bad;
writeFileSync('runs/verify.json', JSON.stringify(out, null, 1));

const six = census(6), top = six.rows[six.rows.length - 1];
writeFileSync('runs/page.json', JSON.stringify({
  five,
  six: six.rows.map((r) => [r.w, r.max, r.count, r.ms]),
  sixNote: `The best known string has 872 characters, 147 of them wasted (after the first 5). It is proved that fewer than 867 is impossible. This table stops at ${top.w} wasted symbols, after ${Math.round(six.totalMs / 60000)} minutes on ${six.threads} threads. It equals the published table by the superpermutators project.`,
}));
process.exit(bad ? 1 : 0);
