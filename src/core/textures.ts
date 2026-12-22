import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, SRGBColorSpace, Texture, UnsignedByteType } from 'three';
import { clamp, lerp, smooth } from './util';

/* Procedural tiling textures: every surface in the game is generated here, so there are no image downloads. */

const P = new Uint8Array(512);
{ let s = 99; const a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const hash = (x: number, y: number) => P[(P[x & 255] + y) & 255] / 255;
/** Value noise that tiles every `per` cells. */
function noise(x: number, y: number, per: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const x0 = ((xi % per) + per) % per, y0 = ((yi % per) + per) % per, x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
  return lerp(lerp(hash(x0, y0), hash(x1, y0), fx), lerp(hash(x0, y1), hash(x1, y1), fx), fy);
}
function fbm(u: number, v: number, per: number, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(u * per, v * per, per); n += a; a *= 0.5; per *= 2; }
  return s / n;
}

type RGB = [number, number, number];
export interface Surface { map: Texture; normalMap: Texture; }
interface Sample { h: number; c: RGB; }
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function make(size: number, bump: number, fn: (u: number, v: number) => Sample): Surface {
  const H = new Float32Array(size * size), col = new Uint8Array(size * size * 4), nrm = new Uint8Array(size * size * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const s = fn(x / size, y / size); H[i] = s.h;
    col[i * 4] = clamp(s.c[0], 0, 255); col[i * 4 + 1] = clamp(s.c[1], 0, 255); col[i * 4 + 2] = clamp(s.c[2], 0, 255); col[i * 4 + 3] = 255;
  }
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const l = H[y * size + ((x + size - 1) % size)], r = H[y * size + ((x + 1) % size)], d = H[((y + size - 1) % size) * size + x], u = H[((y + 1) % size) * size + x];
    const nx = (l - r) * bump, ny = (d - u) * bump, k = 1 / Math.hypot(nx, ny, 1);
    nrm[i * 4] = (nx * k * 0.5 + 0.5) * 255; nrm[i * 4 + 1] = (ny * k * 0.5 + 0.5) * 255; nrm[i * 4 + 2] = (k * 0.5 + 0.5) * 255; nrm[i * 4 + 3] = 255;
  }
  const wrap = (d: Uint8Array, srgb: boolean) => {
    const t = new DataTexture(d as unknown as BufferSource as any, size, size, RGBAFormat, UnsignedByteType);
    t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    if (srgb) t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t;
  };
  return { map: wrap(col, true), normalMap: wrap(nrm, false) };
}

/** Rows of blocks with mortar. Returns distance to the edge (0 at mortar) and a per-block random value. */
function blocks(u: number, v: number, nx: number, ny: number, stagger = 0.5) {
  const row = Math.floor(v * ny), fx = u * nx + (row % 2) * stagger, col = Math.floor(fx) % nx;
  const lx = fx - Math.floor(fx), ly = v * ny - row;
  const ex = Math.min(lx, 1 - lx) / nx, ey = Math.min(ly, 1 - ly) / ny;
  return { e: Math.min(ex, ey), id: hash(col * 7 + 3, row * 13 + 5), row, col };
}

const cache = new Map<string, Surface>();
const defs: Record<string, () => Surface> = {
  cloud: () => make(256, 1, (u, v) => { const a = fbm(u, v, 4, 5) * 255, b = fbm(u + 0.41, v + 0.77, 8, 4) * 255; return { h: 0, c: [a, b, a] }; }),
  sand: () => make(512, 5, (u, v) => {
    const a = fbm(u, v, 4, 5), rip = 0.5 + 0.5 * Math.sin((v * 14 + a * 2.2) * Math.PI * 2), g = hash(u * 512, v * 512);
    const h = a * 0.6 + rip * 0.13 + g * 0.06;
    return { h, c: mix([176, 132, 84], [230, 192, 138], clamp(a * 0.8 + rip * 0.12 + g * 0.18)) };
  }),
  sandstone: () => make(512, 7, (u, v) => {
    const b = blocks(u, v, 4, 8), n = fbm(u, v, 8, 4), edge = smooth(b.e / 0.012);
    const h = edge * 0.75 + n * 0.32;
    let c = mix([168, 128, 86], [226, 190, 140], b.id * 0.55 + n * 0.5); c = mix([92, 68, 48], c, edge * 0.75 + 0.25);
    return { h, c };
  }),
  planks: () => make(512, 6, (u, v) => {
    const n = 8, i = Math.floor(u * n), lx = u * n - i, off = hash(i, 77), end = Math.abs(((v + off) % 1) - 0.5);
    const e = Math.min(Math.min(lx, 1 - lx) / 0.06, end / 0.004), edge = smooth(e);
    const grain = fbm(u * 1, v * 0.12, 48, 3), ring = 0.5 + 0.5 * Math.sin((lx * 5 + fbm(u, v, 6, 3) * 9) * 3);
    const t = hash(i, 31) * 0.45 + grain * 0.4 + ring * 0.18;
    return { h: edge * 0.7 + grain * 0.25, c: mix([48, 32, 18], mix([140, 98, 54], [214, 172, 108], t), edge * 0.8 + 0.2) };
  }),
  bamboo: () => make(512, 9, (u, v) => {
    const n = 10, i = Math.floor(u * n), lx = (u * n - i) * 2 - 1, round = Math.sqrt(Math.max(0, 1 - lx * lx));
    const nodeV = (v * 3 + hash(i, 5)) % 1, node = Math.exp(-(((nodeV - 0.5) / 0.018) ** 2));
    const g = fbm(u, v * 0.2, 40, 2), t = hash(i, 9) * 0.5 + g * 0.4;
    let c = mix([150, 130, 62], [222, 200, 124], t); c = mix(c, [96, 74, 36], node * 0.7); c = mix([40, 30, 14], c, clamp(round * 1.35));
    return { h: round * 0.9 + node * 0.12, c };
  }),
  mossy: () => make(512, 7, (u, v) => {
    const b = blocks(u, v, 3, 6), n = fbm(u, v, 6, 5), m = smooth((fbm(u + 0.37, v + 0.11, 5, 4) - 0.45) * 5), edge = smooth(b.e / 0.016);
    let c = mix([88, 98, 104], [142, 150, 148], b.id * 0.5 + n * 0.5); c = mix([36, 44, 48], c, edge * 0.8 + 0.2); c = mix(c, mix([46, 92, 48], [112, 158, 72], n), m * 0.85);
    return { h: edge * 0.6 + n * 0.35 + m * 0.18, c };
  }),
  forest: () => make(512, 6, (u, v) => {
    const a = fbm(u, v, 5, 5), m = smooth((fbm(u + 0.2, v + 0.6, 4, 4) - 0.4) * 4), g = hash(u * 512, v * 512);
    return { h: a * 0.7 + m * 0.25 + g * 0.1, c: mix(mix([70, 60, 54], [112, 96, 80], a + g * 0.2), mix([40, 88, 58], [104, 158, 86], a * 0.7 + g * 0.4), m) };
  }),
  tiles: () => make(512, 5, (u, v) => {
    const n = 8, i = Math.floor(u * n), j = Math.floor(v * n), lx = u * n - i, ly = v * n - j, e = Math.min(lx, 1 - lx, ly, 1 - ly), edge = smooth(e / 0.035);
    const vein = Math.pow(1 - Math.abs(fbm(u, v, 5, 5) * 2 - 1), 14), dark = (i + j) % 2;
    const c = mix(dark ? [96, 158, 178] : [236, 238, 234], [150, 160, 176], vein * 0.5 + hash(i, j) * 0.12);
    return { h: edge * 0.5, c: mix([176, 168, 150], c, edge) };
  }),
  marble: () => make(512, 3, (u, v) => {
    const b = blocks(u, v, 2, 4), vein = Math.pow(1 - Math.abs(fbm(u, v, 4, 5) * 2 - 1), 12), vein2 = Math.pow(1 - Math.abs(fbm(u + 0.5, v + 0.3, 9, 4) * 2 - 1), 18), edge = smooth(b.e / 0.006);
    let c = mix([244, 240, 232], [168, 170, 184], vein * 0.7); c = mix(c, [206, 176, 120], vein2 * 0.5);
    return { h: edge * 0.6, c: mix([168, 158, 144], c, edge) };
  }),
  basalt: () => make(512, 8, (u, v) => {
    const b = blocks(u, v, 3, 6), n = fbm(u, v, 8, 5), edge = smooth(b.e / 0.014);
    return { h: edge * 0.7 + n * 0.4, c: mix([22, 18, 26], mix([58, 50, 66], [104, 92, 112], b.id * 0.5 + n * 0.5), edge * 0.8 + 0.2) };
  }),
  ash: () => make(512, 7, (u, v) => {
    const a = fbm(u, v, 5, 5), crack = Math.pow(1 - Math.abs(fbm(u + 0.13, v + 0.71, 5, 4) * 2 - 1), 46), g = hash(u * 512, v * 512);
    return { h: a * 0.7 - crack * 0.5 + g * 0.06, c: mix(mix([52, 44, 52], [104, 88, 92], a + g * 0.15), [255, 110, 24], clamp(crack * 1.3)) };
  }),
};
export function surface(name: string): Surface {
  let s = cache.get(name); if (!s) { s = defs[name](); cache.set(name, s); } return s;
}

let soft: Texture | undefined;
/** Soft round dot, used for glows, particles and blob shadows. */
export function softDot(): Texture {
  if (soft) return soft;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (soft = new CanvasTexture(c));
}
