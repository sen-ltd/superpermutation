import { describe, expect, it } from 'vitest';
import { Egan, egan, eganLength, lowerBound, recursive, recursiveLength } from '../src/build.ts';
import { Search } from '../src/chaffin.ts';
import { factorial, format, isSuperpermutation, parse, rankAt, read, relabel } from '../src/perms.ts';

/** every string of length len starting with 12..n, by brute force: the most permutations for each number of wasted symbols */
function brute(n: number, extra: number): Map<number, { max: number; count: number }> {
  const out = new Map<number, { max: number; count: number }>();
  const a = Array.from({ length: n }, (_, i) => i);
  const walk = (): void => {
    const r = read(a, n), o = out.get(r.wasted);
    if (!o || r.distinct > o.max) out.set(r.wasted, { max: r.distinct, count: 1 });
    else if (r.distinct === o.max) o.count++;
    if (a.length === n + extra) return;
    for (let c = 0; c < n; c++) { a.push(c); walk(); a.pop(); }
  };
  walk();
  return out;
}

describe('reading strings', () => {
  it('ranks permutations without collisions', () => {
    const seen = new Set<number>();
    for (let x = 0; x < 256; x++) { const p = [x >> 6, (x >> 4) & 3, (x >> 2) & 3, x & 3]; const r = rankAt(p, 0, 4); if (r >= 0) { expect(new Set(p).size).toBe(4); seen.add(r); } }
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i));
  });
  it('reads 123121321', () => {
    const r = read(parse('123121321'), 3);
    expect(r.distinct).toBe(6);
    expect(r.wasted).toBe(1);
    expect(r.steps[3]).toBe('none');
  });
  it('relabels by first appearance', () => expect(format(relabel(parse('3123')))).toBe('1231'));
});

describe('constructions', () => {
  it('recursive strings are complete, palindromic and have length 1! + ... + n!', () => {
    for (let n = 1; n <= 7; n++) {
      const s = recursive(n);
      expect(BigInt(s.length)).toBe(recursiveLength(n));
      expect(isSuperpermutation(s, n)).toBe(true);
      expect(s.slice().reverse()).toEqual(s);
    }
  });
  it("Egan's string is complete for n = 4..8", () => {
    for (let n = 4; n <= 8; n++) {
      const s = egan(n);
      expect(BigInt(s.length)).toBe(eganLength(n));
      expect(isSuperpermutation(s, n)).toBe(true);
    }
  });
  it('gives the published numbers for 14 episodes', () => {
    expect(lowerBound(14)).toBe(93884313611n);
    expect(eganLength(14)).toBe(93924230411n);
    expect(lowerBound(6)).toBe(867n);
    expect(lowerBound(7)).toBe(5884n);
  });
  it('streams n = 14 without repeating an order', () => {
    const w = new Egan(14), a = w.start(), seen = new Set<string>();
    while (a.length < 50000) a.push(w.next());
    let orders = 0;
    for (let i = 0; i + 14 <= a.length; i++) if (rankAt(a, i, 14) >= 0) { orders++; seen.add(format(a.slice(i, i + 14))); }
    expect(seen.size).toBe(orders);
    expect(orders).toBeGreaterThan(45000);
  });
});

describe('search', () => {
  it('agrees with brute force over all strings', () => {
    for (const [n, extra] of [[3, 8], [4, 8]] as const) {
      const b = brute(n, extra), s = new Search(n);
      for (let w = 0; w <= 2; w++) {
        const r = s.run(w);
        // brute force saw every string of this length only when max + w fits
        if (r.max! + w > extra + 1) continue;
        expect([r.max, r.count]).toEqual([b.get(w)!.max, b.get(w)!.count]);
        if (r.max === factorial(n)) break;
      }
    }
  });
  it('minimum for 3 and 4 symbols: 9 and 33, one string each', () => {
    for (const [n, w, len] of [[3, 1, 9], [4, 6, 33]] as const) {
      const s = new Search(n);
      for (let i = 0; i < w; i++) expect(s.run(i).max!).toBeLessThan(factorial(n));
      const r = s.run(w, { keep: 9 });
      expect(r.max).toBe(factorial(n));
      expect(r.found).toEqual([format(recursive(n))]);
      expect(r.found[0].length).toBe(len);
    }
  });
  it("reproduces Chaffin's table for 5 symbols and proves that 152 characters are not enough", () => {
    const table = [5, 10, 15, 20, 23, 28, 33, 36, 41, 46, 49, 53, 58, 62, 66, 70, 74, 79, 83, 87, 92, 96, 99, 103, 107, 111, 114, 116];
    const s = new Search(5);
    expect(table.map((_, w) => s.run(w).max)).toEqual(table);
    expect(s.run(28, { goal: 120 }).max).toBeNull();
  });
  it('finds the same strings when the work is split into units', () => {
    const s = new Search(5);
    for (let w = 0; w <= 21; w++) s.run(w);
    const whole = s.run(22, { keep: 99 }), units = s.split(22, 14), goal = whole.max!;
    expect(units.length).toBeGreaterThan(5);
    const got = units.flatMap((u) => { const r = s.runUnit(22, u, goal, (b) => b); return r.count ? r.found : []; });
    expect(goal).toBe(99);
    expect(got.sort()).toEqual(whole.found.sort());
  });
});
