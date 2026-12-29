// Ways to write a superpermutation down directly, and the known bounds on its length.
import { rankAt } from './perms.ts';

/** The classic recursive construction, length 1! + 2! + ... + n!. */
export function recursive(n: number): number[] {
  let s = [0];
  for (let k = 2; k <= n; k++) {
    // each permutation p of the shorter string, in order of appearance, becomes p k p; overlaps are merged
    const out: number[] = [];
    const seen = new Set<number>();
    for (let i = 0; i + k - 1 <= s.length; i++) {
      const r = rankAt(s, i, k - 1);
      if (r < 0 || seen.has(r)) continue;
      seen.add(r);
      const p = s.slice(i, i + k - 1);
      const block = [...p, k - 1, ...p];
      let o = Math.min(out.length, block.length);
      while (o > 0 && !block.slice(0, o).every((x, j) => out[out.length - o + j] === x)) o--;
      out.push(...block.slice(o));
    }
    s = out;
  }
  return s;
}

/**
 * Greg Egan's construction (2018, from Aaron Williams' Hamiltonian path), one symbol at a time.
 * Needs memory for one permutation only, so it also runs for n = 14. Requires n >= 4.
 */
export class Egan {
  readonly n: number;
  /** current permutation, 1-based, as a ring buffer starting at `head` */
  private readonly p: Uint8Array;
  private head = 0;
  private spliced = false;
  private readonly pending: number[] = [];
  perms = 1;

  constructor(n: number) {
    this.n = n;
    // start at n-1, ..., 2, n, 1
    this.p = new Uint8Array(n);
    for (let i = 0; i < n - 2; i++) this.p[i] = n - 1 - i;
    this.p[n - 2] = n;
    this.p[n - 1] = 1;
  }

  /** the permutation the walk starts at */
  start(): number[] {
    const { n, p, head } = this;
    return Array.from({ length: n }, (_, i) => p[(head + i) % n] - 1);
  }

  /** 1 = rotate left (costs one symbol), 2 = move two and swap them (costs two) */
  private weight(): 1 | 2 {
    const { n, p, head } = this;
    const f = p[head];
    if (f === n) return 1;
    // the one place where the two halves of the walk are joined: 1, n, n-1, ..., 2
    if (!this.spliced && f === 1) {
      let i = 1;
      while (i < n && p[(head + i) % n] === n + 1 - i) i++;
      if (i === n) { this.spliced = true; return 1; }
    }
    let at = head;
    while (p[at] !== n) at = at + 1 === n ? 0 : at + 1;
    let right = at + 1 === n ? 0 : at + 1;
    if (right === head) right = right + 1 === n ? 0 : right + 1; // skip f itself
    return p[right] === 1 + ((f - 2 + (n - 1)) % (n - 1)) ? 2 : 1;
  }

  /** next symbol (0-based) of the string after the start permutation */
  next(): number {
    if (this.pending.length) return this.pending.pop()!;
    const { n, p, head } = this;
    this.perms++;
    const f = p[head];
    if (this.weight() === 1) {
      this.head = head + 1 === n ? 0 : head + 1; // p[head] is now the last symbol
      return f - 1;
    }
    const h2 = head + 1 === n ? 0 : head + 1;
    const g = p[h2];
    p[head] = g; p[h2] = f;
    this.head = h2 + 1 === n ? 0 : h2 + 1;
    this.pending.push(f - 1);
    return g - 1;
  }
}

export function egan(n: number): number[] {
  const w = new Egan(n);
  const out = w.start();
  const len = Number(eganLength(n));
  while (out.length < len) out.push(w.next());
  return out;
}

const fact = (n: number): bigint => (n <= 1 ? 1n : BigInt(n) * fact(n - 1));

/** n! + (n-1)! + (n-2)! + n - 3: no string can be shorter (2011, anonymous; written up in 2018). Valid for n >= 2. */
export const lowerBound = (n: number): bigint => fact(n) + fact(n - 1) + fact(n - 2) + BigInt(n - 3);
/** n! + (n-1)! + (n-2)! + (n-3)! + n - 3, the length of Egan's string */
export const eganLength = (n: number): bigint => lowerBound(n) + fact(n - 3);
/** 1! + 2! + ... + n! */
export const recursiveLength = (n: number): bigint => (n === 0 ? 0n : fact(n) + recursiveLength(n - 1));
