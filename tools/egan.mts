// Walk Egan's string for n symbols and check with a bitmap that every permutation appears: node tools/egan.mts <n>
import { writeFileSync } from 'node:fs';
import { Egan, eganLength } from '../src/build.ts';
const n = Number(process.argv[2]);
let total = 1;
for (let i = 2; i <= n; i++) total *= i;
const bits = new Uint8Array(Math.ceil(total / 8));
const w = new Egan(n), len = Number(eganLength(n)), t0 = Date.now();
const win = Int32Array.from(w.start());
let head = 0, seen = 0, repeats = 0;
const look = (): void => {
  let used = 0, r = 0;
  for (let i = 0, j = head; i < n; i++) {
    const x = win[j], bit = 1 << x;
    if (used & bit) return;
    let b = used & (bit - 1), c = 0;
    while (b) { b &= b - 1; c++; }
    used |= bit; r = r * (n - i) + x - c;
    if (++j === n) j = 0;
  }
  const at = Math.floor(r / 8), m = 1 << (r % 8);
  if (bits[at] & m) repeats++; else { bits[at] |= m; seen++; }
};
look();
for (let i = n; i < len; i++) { win[head] = w.next(); if (++head === n) head = 0; look(); }
const out = { n, length: len, orders: seen, total, repeats, complete: seen === total, ms: Date.now() - t0 };
console.log(JSON.stringify(out));
writeFileSync(`runs/egan-${n}.json`, JSON.stringify(out));
