import './style.css';
import { Egan, egan, eganLength, lowerBound, recursive } from './build.ts';
import { factorial, format, isSuperpermutation, parse, rankAt, read } from './perms.ts';
import type { Reading } from './perms.ts';
import type { Ask, Tell } from './worker.ts';
import page from '../runs/page.json';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const fmt = (x: number | bigint): string => x.toLocaleString('en-US');
const COLORS = ['#338ced', '#e76624', '#d9b45a', '#4fb286', '#b57be0', '#e0709a', '#7f93a8'];

// ---------- reading a string ----------
let n = 5, text: number[] = [], reading: Reading = { steps: [], distinct: 0, wasted: 0 }, pos = 0, timer = 0;
let minimal: string[] = page.five;

const kinds = (k: number): [string, () => number[]][] => {
  const out: [string, () => number[]][] = [];
  if (k === 5) minimal.forEach((s, i) => out.push([`153, minimal no. ${i + 1}`, () => parse(s)]));
  out.push([`${recursive(k).length}, recursive`, () => recursive(k)]);
  if (k >= 4) out.push([`${eganLength(k)}, Egan`, () => egan(k)]);
  return out;
};

function load(): void {
  text = kinds(n)[$<HTMLSelectElement>('kind').selectedIndex][1]();
  reading = read(text, n);
  $<HTMLInputElement>('pos').max = String(text.length);
  move(text.length);
}

function pickN(k: number): void {
  n = k;
  $('kind').replaceChildren(...kinds(k).map(([name]) => new Option(name)));
  load();
}

/** how many symbols per row, so that long strings still fit */
const layout = (width: number): { size: number; per: number } => {
  const size = text.length < 200 ? 24 : text.length < 1000 ? 14 : 6;
  return { size, per: Math.max(1, Math.floor(width / size)) };
};

function prepare(id: string, height: (w: number) => number): [CanvasRenderingContext2D, number] {
  const c = $<HTMLCanvasElement>(id), w = c.clientWidth, h = height(w), dpr = window.devicePixelRatio || 1;
  c.style.height = `${h}px`;
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return [g, w];
}

function draw(): void {
  const [g, w] = prepare('strip', (x) => { const l = layout(x); return Math.ceil(text.length / l.per) * (l.size + 2); });
  const { size, per } = layout(w);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${Math.round(size * 0.58)}px ui-monospace, Menlo, monospace`;
  text.forEach((x, i) => {
    const px = (i % per) * size, py = Math.floor(i / per) * (size + 2);
    const wasted = i >= n - 1 && reading.steps[i - n + 1] !== 'new';
    g.globalAlpha = i < pos ? 1 : 0.18;
    g.fillStyle = COLORS[x];
    if (wasted) {
      g.globalAlpha *= 0.55;
      g.fillRect(px + size * 0.2, py + size * 0.2, size * 0.6, size * 0.6);
    } else g.fillRect(px + 0.5, py, size - 1, size);
    if (size >= 14) { g.fillStyle = '#101114'; g.globalAlpha = i < pos ? 1 : 0.5; g.fillText(String(x + 1), px + size / 2, py + size / 2 + 0.5); }
    if (i >= pos - n && i < pos) { g.globalAlpha = 1; g.fillStyle = '#ecebe7'; g.fillRect(px, py + size, size, 2); }
  });
  g.globalAlpha = 1;

  const total = factorial(n);
  const cell = (x: number): { s: number; cols: number } => {
    const cols = n <= 3 ? 6 : n === 4 ? 24 : n === 5 ? 40 : n === 6 ? 60 : 120;
    return { s: Math.min(24, x / cols), cols };
  };
  const [q, gw] = prepare('grid', (x) => { const c = cell(x); return Math.ceil(total / c.cols) * c.s; });
  const { s, cols } = cell(gw);
  const seen = new Uint8Array(total);
  for (let i = 0; i + n <= pos; i++) { const r = rankAt(text, i, n); if (r >= 0) seen[r] = 1; }
  const now = pos >= n ? rankAt(text, pos - n, n) : -1;
  for (let r = 0; r < total; r++) {
    q.fillStyle = r === now ? '#ecebe7' : seen[r] ? COLORS[Math.floor(r / (total / n))] : '#272a30';
    const gap = s > 6 ? 1.5 : 0.5;
    q.fillRect((r % cols) * s, Math.floor(r / cols) * s, s - gap, s - gap);
  }
}

function move(p: number): void {
  pos = Math.max(0, Math.min(text.length, p));
  $<HTMLInputElement>('pos').value = String(pos);
  const upto = reading.steps.slice(0, Math.max(0, pos - n + 1));
  const seen = upto.filter((x) => x === 'new').length;
  $('sWin').textContent = pos ? format(text.slice(Math.max(0, pos - n), pos)) : '–';
  $('sStep').textContent = pos < n ? 'start' : { new: 'new order', repeat: 'seen before', none: 'not an order' }[upto[upto.length - 1]];
  $('sSeen').textContent = `${fmt(seen)} / ${fmt(factorial(n))}`;
  $('sWaste').textContent = fmt(upto.length - seen);
  $('gridNote').textContent = `One square per order (${fmt(factorial(n))}), grouped by first symbol. White: the order just completed.`;
  draw();
}

function stop(): void { cancelAnimationFrame(timer); timer = 0; $('play').textContent = 'play'; }
$('play').onclick = () => {
  if (timer) { stop(); return; }
  if (pos >= text.length) move(0);
  $('play').textContent = 'pause';
  let last = 0;
  const every = text.length < 200 ? 70 : 16, jump = text.length > 1000 ? 8 : 1;
  const tick = (t: number): void => {
    if (t - last >= every) { last = t; move(pos + jump); }
    if (pos >= text.length) stop(); else timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
};
$('pos').oninput = () => { stop(); move(+$<HTMLInputElement>('pos').value); };
$('strip').onclick = (e) => {
  stop();
  const r = $('strip').getBoundingClientRect(), l = layout(r.width);
  move(Math.floor((e.clientY - r.top) / (l.size + 2)) * l.per + Math.min(l.per - 1, Math.floor((e.clientX - r.left) / l.size)) + 1);
};
$('n').replaceChildren(...[3, 4, 5, 6, 7].map((k) => new Option(String(k))));
$<HTMLSelectElement>('n').value = '5';
$('n').onchange = () => { stop(); pickN(+$<HTMLSelectElement>('n').value); };
$('kind').onchange = () => { stop(); load(); };
window.addEventListener('resize', draw);

// ---------- your own string ----------
const BEST: Record<number, string> = { 2: '3 is the minimum', 3: '9 is the minimum', 4: '33 is the minimum', 5: '153 is the minimum', 6: 'the best known is 872', 7: 'the best known is 5,905' };
function own(): void {
  const el = $<HTMLInputElement>('own'), a = parse(el.value.trim()), k = Math.max(0, ...a) + 1;
  const bad = a.some((x) => !(x >= 0)) || k > 7;
  el.classList.toggle('bad', bad);
  if (bad || k < 2) { $('ownInfo').textContent = bad ? 'Use the digits 1 to 7.' : 'Type digits, for example 123121321.'; return; }
  const r = read(a, k);
  const full = isSuperpermutation(a, k);
  $('ownInfo').textContent = `${k} symbols, ${a.length} characters, ${fmt(r.distinct)} of ${fmt(factorial(k))} orders, ${r.wasted} wasted. ${full ? `Complete! For ${k} symbols, ${BEST[k]}.` : ''}`;
}
$('own').oninput = own;
$<HTMLInputElement>('own').value = '1234123142312431213421324';
own();

// ---------- proof ----------
const make = (): Worker => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
$('go').onclick = () => {
  const btn = $<HTMLButtonElement>('go'), bar = $<HTMLProgressElement>('prog'), table = $<HTMLTableElement>('proof');
  btn.disabled = true; bar.hidden = false; bar.value = 0;
  table.innerHTML = '<tr><th class="r">wasted w</th><th class="r">most orders</th><th class="r">strings</th><th class="r">search nodes</th></tr>';
  $('verdict').textContent = 'searching…';
  const t0 = performance.now(), first = make(), pool = [first];
  let nodes = 0, head = '';
  const fail = (): void => { pool.forEach((k) => k.terminate()); $('verdict').textContent = 'The worker stopped with an error.'; btn.disabled = false; bar.hidden = true; };
  first.onerror = fail;
  first.onmessage = (e: MessageEvent<Tell>) => {
    const m = e.data;
    if (m.kind === 'row') {
      nodes += m.nodes;
      const tr = table.insertRow();
      tr.innerHTML = `<td class="num">${m.w}</td><td class="num">${m.max ?? 'not 120'}</td><td class="num">${m.max === null ? '–' : m.count}</td><td class="num">${fmt(m.nodes)}</td>`;
      if (m.w === 28) {
        tr.className = 'hit';
        head = m.max === null
          ? `<b class="ok">Proved in ${(m.ms / 1000).toFixed(1)} s:</b> with 28 wasted symbols no string contains all 120 orders, so 152 characters are not enough.`
          : `<b class="ng">Unexpected: 28 wasted symbols were enough.</b>`;
        $('verdict').innerHTML = `${head} Now looking for every string with 153…`;
      }
    } else if (m.kind === 'units') {
      const { units, best } = m;
      const found: string[] = [];
      let sent = 0, back = 0;
      while (pool.length < Math.min(12, Math.max(1, (navigator.hardwareConcurrency || 4) - 1))) pool.push(make());
      const feed = (k: Worker): void => { if (sent < units.length) { const id = sent++; k.postMessage({ kind: 'unit', id, best, prefix: units[id] } satisfies Ask); } };
      for (const k of pool) {
        k.onerror = fail;
        k.onmessage = (ev: MessageEvent<Tell>) => {
          const d = ev.data;
          if (d.kind !== 'done') return;
          back++; nodes += d.nodes; found.push(...d.found); bar.value = back / units.length;
          if (back < units.length) { feed(k); return; }
          pool.forEach((x) => x.terminate());
          found.sort();
          const ok = found.every((x) => x.length === 153 && isSuperpermutation(parse(x), 5));
          const tr = table.insertRow();
          tr.className = 'hit';
          tr.innerHTML = `<td class="num">29</td><td class="num">120</td><td class="num">${found.length}</td><td class="num"></td>`;
          $('verdict').innerHTML = `${head}<br><b class="ok">${found.length} strings with 153 characters</b>${ok ? ', each one checked' : ' (check failed)'}. ${fmt(nodes)} search nodes, ${((performance.now() - t0) / 1000).toFixed(1)} s in total. Pick them under "string" with 5 symbols.`;
          if (ok && found.length) { minimal = found; if (n === 5) pickN(5); }
          btn.disabled = false; bar.hidden = true;
          document.body.dataset.proof = String(found.length);
        };
        feed(k);
      }
    }
  };
  first.postMessage({ kind: 'proof' } satisfies Ask);
};

// ---------- Haruhi ----------
let walk = new Egan(14), watched: number[] = [];
const YEAR = 365.25 * 24 * 60;
const years = (eps: bigint): string => {
  const y = (Number(eps) * 24) / YEAR;
  return y >= 1 ? `${fmt(y >= 100 ? Math.round(y) : +y.toFixed(1))} years` : `${fmt(+((Number(eps) * 24) / 1440).toFixed(1))} days`;
};
function season(k: number): void {
  walk = new Egan(k);
  // rename the episodes so that the first viewing is 1, 2, 3, ...
  const start = walk.start();
  name = new Map(start.map((x, i) => [x, i + 1]));
  watched = start.map((x) => name.get(x)!);
  const lo = lowerBound(k), hi = eganLength(k);
  $('haruhi').innerHTML = `<tr><th>orders</th><td class="num">${fmt(BigInt(factorial(k)))}</td><td></td></tr>
    <tr><th>at least</th><td class="num">${fmt(lo)}</td><td class="num">${years(lo)}</td></tr>
    <tr><th>enough</th><td class="num">${fmt(hi)}</td><td class="num">${years(hi)}</td></tr>`;
  watch(60);
}
let name = new Map<number, number>();
function watch(more: number): void {
  const total = eganLength(+$<HTMLSelectElement>('eps').value);
  for (let i = 0; i < more && BigInt(watched.length) < total; i++) watched.push(name.get(walk.next())!);
  $('watch').textContent = watched.join(' ');
  $('watch').scrollTop = $('watch').scrollHeight;
  $('watchNote').textContent = `${fmt(watched.length)} episodes watched, ${fmt(total - BigInt(watched.length))} to go. The list follows Egan's construction. Years assume 24 minutes per episode and no sleep.`;
}
$('eps').replaceChildren(...Array.from({ length: 11 }, (_, i) => new Option(String(i + 4))));
$<HTMLSelectElement>('eps').value = '14';
$('eps').onchange = () => season(+$<HTMLSelectElement>('eps').value);
$('more').onclick = () => watch(200);
season(14);

// ---------- six symbols ----------
$('six').innerHTML = '<tr><th class="r">wasted w</th><th class="r">most orders</th><th class="r">strings</th><th class="r">seconds</th></tr>'
  + page.six.map((r) => `<tr><td class="num">${r[0]}</td><td class="num">${r[1]}</td><td class="num">${fmt(r[2])}</td><td class="num">${(r[3] / 1000).toFixed(1)}</td></tr>`).reverse().join('');
$('sixNote').textContent = page.sixNote;

pickN(5);
if (new URLSearchParams(location.search).has('run')) $('go').click();
