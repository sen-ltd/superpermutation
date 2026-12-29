// Strings over the symbols 0..n-1. A string position "shows" a permutation when its last n symbols are all different.

export const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));

export const parse = (s: string): number[] => [...s].map((c) => parseInt(c, 36) - 1);
export const format = (a: ArrayLike<number>): string => Array.from(a, (x) => (x + 1).toString(36)).join('');

/** Lehmer rank of the permutation a[at .. at+n-1]; -1 if those symbols are not a permutation of 0..n-1. */
export function rankAt(a: ArrayLike<number>, at: number, n: number): number {
  let used = 0, r = 0;
  for (let i = 0; i < n; i++) {
    const x = a[at + i];
    const bit = 1 << x;
    if (x < 0 || x >= n || used & bit) return -1;
    let below = used & (bit - 1), c = 0;
    while (below) { below &= below - 1; c++; }
    used |= bit;
    r = r * (n - i) + (x - c);
  }
  return r;
}

export type Step = 'new' | 'repeat' | 'none';
export interface Reading {
  /** what each symbol from position n-1 on completes */
  steps: Step[];
  distinct: number;
  /** symbols after the first n-1 that do not complete a new permutation */
  wasted: number;
}

/** Read a string and count which permutations it contains. */
export function read(a: ArrayLike<number>, n: number): Reading {
  const seen = new Uint8Array(factorial(n));
  const steps: Step[] = [];
  let distinct = 0;
  for (let i = 0; i + n <= a.length; i++) {
    const r = rankAt(a, i, n);
    if (r < 0) steps.push('none');
    else if (seen[r]) steps.push('repeat');
    else { seen[r] = 1; distinct++; steps.push('new'); }
  }
  return { steps, distinct, wasted: steps.length - distinct };
}

export const isSuperpermutation = (a: ArrayLike<number>, n: number): boolean => read(a, n).distinct === factorial(n);

/** Rename the symbols in order of first appearance, so equal strings up to relabelling become equal. */
export function relabel(a: ArrayLike<number>): number[] {
  const m = new Map<number, number>();
  return Array.from(a, (x) => { if (!m.has(x)) m.set(x, m.size); return m.get(x)!; });
}
