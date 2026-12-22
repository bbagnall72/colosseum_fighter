import { Vector3 } from 'three';

/** Something to walk around: a prop, another enemy standing still, or the player. */
export interface Round { x: number; z: number; r: number }
const CELL = 0.35, GAP = 0.06, CROWD = 5, D = Math.SQRT2;
const STEP: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, D], [1, -1, D], [-1, 1, D], [-1, -1, D]];

/** Finds ways round the props of one arena, with A* on a grid that knows how much room there is at each spot. */
export class Nav {
  private n: number; private room: Float32Array; private g: Float32Array; private f: Float32Array; private from: Int32Array; private seen: Uint8Array; private extra: Float32Array; private heap: number[] = []; private cells: number[] = []; private built = -1;
  /** When the last search ran. One search per frame is enough, and keeps the frame rate steady. */
  private last = -1;
  constructor(private props: Round[], private R: number) {
    this.n = Math.ceil(R / CELL) * 2 + 1; const s = this.n * this.n; this.room = new Float32Array(s); this.g = new Float32Array(s); this.f = new Float32Array(s); this.from = new Int32Array(s); this.seen = new Uint8Array(s); this.extra = new Float32Array(s);
  }
  private at(i: number) { return (i - (this.n - 1) / 2) * CELL; }
  private index(v: number) { return Math.max(0, Math.min(this.n - 1, Math.round(v / CELL + (this.n - 1) / 2))); }
  /** Measures the free room at every spot: the distance to the nearest prop or the wall. */
  private build() {
    this.built = this.props.length; for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) { const x = this.at(i), z = this.at(j); let m = this.R - 0.15 - Math.hypot(x, z); for (const o of this.props) m = Math.min(m, Math.hypot(x - o.x, z - o.z) - o.r); this.room[j * this.n + i] = m; }
  }
  /** Can a body of radius r walk straight from a to b? Whatever it already leans on at either end does not count. */
  straight(a: Vector3, b: Vector3, r: number, crowd: Round[]): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-9;
    for (const list of [this.props, crowd]) for (const o of list) { const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / l2)); if (Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < Math.min(o.r + r + GAP, Math.hypot(a.x - o.x, a.z - o.z) - 0.01, Math.hypot(b.x - o.x, b.z - o.z) - 0.01)) return false; }
    return true;
  }
  /** The open cell nearest to a point. */
  private open(p: Vector3, r: number): number {
    const ci = this.index(p.x), cj = this.index(p.z); let best = -1, bd = 1e9; for (let k = 0; k < this.n; k++) { if (best >= 0 && (k - 1) * CELL > bd) break; for (let j = Math.max(0, cj - k); j <= Math.min(this.n - 1, cj + k); j++) for (let i = Math.max(0, ci - k); i <= Math.min(this.n - 1, ci + k); i++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== k || this.room[j * this.n + i] < r) continue; const d = Math.hypot(this.at(i) - p.x, this.at(j) - p.z); if (d < bd) { bd = d; best = j * this.n + i; } } } return best;
  }
  private push(c: number) { const h = this.heap, f = this.f; let i = h.length; h.push(c); while (i) { const p = (i - 1) >> 1; if (f[h[p]] <= f[c]) break; h[i] = h[p]; i = p; } h[i] = c; }
  private pop(): number { const h = this.heap, f = this.f, top = h[0], c = h.pop()!; if (h.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= h.length) break; if (k + 1 < h.length && f[h[k + 1]] < f[h[k]]) k++; if (f[h[k]] >= f[c]) break; h[i] = h[k]; i = k; } h[i] = c; } return top; }
  /**
   * Fills `out` with the corners of the shortest way from a to b and returns how many there are, or -1 if another
   * search already ran this frame. If b cannot be reached, the way leads as near to it as possible.
   */
  route(a: Vector3, b: Vector3, radius: number, crowd: Round[], now: number, out: Vector3[]): number {
    if (now === this.last) return -1; this.last = now; if (this.built !== this.props.length) this.build();
    const n = this.n, r = radius + GAP, s = this.open(a, r), e = this.open(b, r); if (s < 0 || e < 0) return 0;
    this.seen.fill(0); this.extra.fill(0); this.heap.length = 0; const ei = e % n, ej = (e / n) | 0, guess = (c: number) => { const x = Math.abs((c % n) - ei), z = Math.abs(((c / n) | 0) - ej); return Math.max(x, z) + (D - 1) * Math.min(x, z); };
    for (const o of crowd) { const m = o.r + r, i0 = this.index(o.x - m), i1 = this.index(o.x + m), j0 = this.index(o.z - m), j1 = this.index(o.z + m); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(this.at(i) - o.x, this.at(j) - o.z) < m) this.extra[j * n + i] = CROWD; }
    this.g[s] = 0; this.f[s] = guess(s); this.from[s] = -1; this.seen[s] = 1; this.push(s); let near = s, nd = guess(s);
    while (this.heap.length) {
      const c = this.pop(); if (this.seen[c] === 2) continue; this.seen[c] = 2; const h = guess(c); if (h < nd) { nd = h; near = c; } if (c === e) break; const ci = c % n, cj = (c / n) | 0;
      for (const [di, dj, w] of STEP) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= n || j >= n) continue; const q = j * n + i; if (this.seen[q] === 2 || this.room[q] < r) continue; const v = this.g[c] + w * (1 + this.extra[q]); if (this.seen[q] && v >= this.g[q]) continue; this.g[q] = v; this.f[q] = v + guess(q); this.from[q] = c; this.seen[q] = 1; this.push(q); }
    }
    // keep only the corners
    const C = this.cells; C.length = 0; for (let c = near; c >= 0; c = this.from[c]) C.push(c); C.reverse(); let k = 0; const put = (c: number) => { (out[k] ??= new Vector3()).set(this.at(c % n), 0, this.at((c / n) | 0)); return out[k++]; };
    let here = a, i = -1; while (i < C.length - 1) { let j = C.length - 1; for (; j > i + 1; j--) if (this.straight(here, _p.set(this.at(C[j] % n), 0, this.at((C[j] / n) | 0)), radius, crowd)) break; here = put(C[j]); i = j; }
    if (near === e) { if (k > 1 || this.straight(a, b, radius, crowd)) k--; (out[k] ??= new Vector3()).copy(b).setY(0); k++; } return k;
  }
}
const _p = new Vector3();
