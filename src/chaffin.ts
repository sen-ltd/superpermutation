// Ben Chaffin's method (2014): for w = 0, 1, 2, ... find the largest number of different permutations of n symbols
// that a string can contain when w of its symbols (after the first n-1) are "wasted", i.e. complete no new permutation.
// best[w] prunes every later search: with r wasted symbols left, at most best[r] more permutations can follow.

export interface Tables { n: number; states: number; perms: number; next: Int32Array; perm: Int32Array; cycle: Int32Array; cycles: number }

export function tables(n: number): Tables {
  // state = the last n-1 symbols as a base-n number
  const states = n ** (n - 1);
  const next = new Int32Array(states * n), perm = new Int32Array(states * n).fill(-1);
  const cycle: number[] = [];
  const ids = new Map<string, number>();
  const d = new Array<number>(n);
  let perms = 0;
  for (let s = 0; s < states; s++) {
    for (let i = n - 2, x = s; i >= 0; i--) { d[i] = x % n; x = Math.floor(x / n); }
    for (let c = 0; c < n; c++) {
      d[n - 1] = c;
      next[s * n + c] = (s * n + c) % states;
      if (new Set(d).size < n) continue;
      perm[s * n + c] = perms++;
      const z = d.indexOf(0);
      const key = [...d.slice(z), ...d.slice(0, z)].join();
      if (!ids.has(key)) ids.set(key, ids.size);
      cycle.push(ids.get(key)!);
    }
  }
  return { n, states, perms, next, perm, cycle: Int32Array.from(cycle), cycles: ids.size };
}

/** Where the best value found so far lives. Threads can share one through `sync`. */
export interface Hooks { sync?: (best: number) => number }

export class Search {
  readonly t: Tables;
  readonly best: number[];
  private readonly seen: Uint8Array;
  /** permutations of each rotation class not used yet, and how many classes have k left */
  private readonly left: Int32Array;
  private readonly hist: Int32Array;
  private readonly path: number[] = [];
  goal = 0;
  nodes = 0;
  found: string[] = [];
  count = 0;
  keep = 0;
  private sync: ((b: number) => number) | undefined;
  private frontier: number[][] | null = null;
  private depth = 0;

  constructor(n: number, best: number[] = []) {
    this.t = tables(n);
    this.best = best;
    this.seen = new Uint8Array(this.t.perms);
    this.left = new Int32Array(this.t.cycles).fill(n);
    this.hist = new Int32Array(n + 1);
    this.hist[n] = this.t.cycles;
  }

  /**
   * Upper bound from the rotation classes. Permutations that follow each other without waste are rotations of one
   * another, so every new class costs at least one wasted symbol: with `runs` runs to come, take the fullest classes.
   */
  private room(cur: number, runs: number): number {
    const { hist } = this;
    let lc = 0, total = 0;
    if (cur >= 0) { lc = this.left[cur]; total = lc; }
    for (let k = this.t.n; k > 0 && runs > 0; k--) {
      let h = hist[k];
      if (k === lc) h--;
      if (h > runs) h = runs;
      total += h * k;
      runs -= h;
    }
    return total;
  }

  private go(s: number, p: number, r: number, last: number, d: number): void {
    if (this.frontier && d === this.depth) { this.frontier.push(this.path.slice()); return; }
    this.nodes++;
    if (this.sync && (this.nodes & 0xffff) === 0) this.raise(this.sync(this.goal));
    const { t, best, seen, left, hist, path } = this;
    const n = t.n;
    for (let c = 0; c < n; c++) {
      if (c === last) continue; // "xx" never helps: drop one x and nothing is lost
      const k = s * n + c, q = t.perm[k];
      if (q >= 0 && seen[q] === 0) {
        if (p + best[r] < this.goal) continue;
        const y = t.cycle[q];
        seen[q] = 1; hist[left[y]--]--; hist[left[y]]++;
        path.push(c);
        if (p + 1 > this.goal) { this.goal = p + 1; this.count = 0; this.found = []; if (this.sync) this.raise(this.sync(this.goal)); }
        if (p + 1 === this.goal && r === 0) { this.count++; if (this.found.length < this.keep) this.found.push(this.text()); }
        if (p + 1 + this.room(y, r) >= this.goal) this.go(t.next[k], p + 1, r, c, d + 1);
        path.pop();
        seen[q] = 0; hist[left[y]++]--; hist[left[y]]++;
      } else if (r > 0 && p + best[r - 1] >= this.goal && p + this.room(-1, r) >= this.goal) {
        path.push(c);
        this.go(t.next[k], p, r - 1, c, d + 1);
        path.pop();
      }
    }
  }

  private raise(b: number): void { if (b > this.goal) { this.goal = b; this.count = 0; this.found = []; } }

  private text(): string {
    let s = '';
    for (let i = 1; i <= this.t.n; i++) s += i;
    for (const c of this.path) s += c + 1;
    return s;
  }

  /** put the search for `w` wasted symbols at the end of `prefix` (symbols after 12...n) and run it from there */
  private from(w: number, prefix: number[], goal: number): void {
    const { t, seen, left, hist } = this;
    const n = t.n;
    this.best[w] = w === 0 ? n : Math.min(t.perms, this.best[w - 1] + n);
    this.goal = goal; this.count = 0; this.found = [];
    let s = 0;
    for (let i = 0; i < n - 1; i++) s = s * n + i;
    const undo: number[] = [];
    let p = 0, r = w, last = -1;
    this.path.length = 0;
    [n - 1, ...prefix].forEach((c, i) => {
      const k = s * n + c, q = t.perm[k];
      if (q >= 0 && !seen[q]) { const y = t.cycle[q]; seen[q] = 1; undo.push(q); hist[left[y]--]--; hist[left[y]]++; p++; } else r--;
      s = t.next[k]; last = c;
      if (i) this.path.push(c);
    });
    if (p === goal && r === 0) { this.count++; if (this.keep) this.found.push(this.text()); }
    this.go(s, p, r, last, prefix.length);
    for (const q of undo) { const y = t.cycle[q]; seen[q] = 0; hist[left[y]++]--; hist[left[y]]++; }
    this.path.length = 0;
  }

  /**
   * Largest number of permutations with w wasted symbols; best[0..w-1] must be known. best[w] >= best[w-1] + 1 always
   * (as long as permutations are left), so the search starts there. With `goal` it only looks for strings that reach
   * `goal`, and returns goal - 1 at most when there are none.
   */
  run(w: number, opts: { goal?: number; keep?: number } = {}): { max: number | null; count: number; found: string[]; nodes: number } {
    this.nodes = 0;
    this.keep = opts.keep ?? 0;
    const start = opts.goal ?? (w === 0 ? 1 : this.best[w - 1] + 1);
    this.from(w, [], start);
    const reached = this.count > 0;
    // when nothing reaches the goal, goal - 1 is still a valid upper bound for later searches
    this.best[w] = reached ? this.goal : start - 1;
    return { max: reached ? this.goal : null, count: this.count, found: this.found, nodes: this.nodes };
  }

  /** all search nodes at depth d, as prefixes: work units for threads (complete strings shorter than d are not cut) */
  split(w: number, d: number): number[][] {
    this.frontier = []; this.depth = d;
    this.from(w, [], this.best[w - 1] + 1);
    const f = this.frontier;
    this.frontier = null;
    return f;
  }

  /** run one work unit */
  runUnit(w: number, prefix: number[], goal: number, sync: (b: number) => number): { goal: number; count: number; found: string[]; nodes: number } {
    this.nodes = 0; this.sync = sync;
    this.from(w, prefix, goal);
    return { goal: this.goal, count: this.count, found: this.found, nodes: this.nodes };
  }
}
