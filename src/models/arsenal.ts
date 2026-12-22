import type { BufferGeometry, Mesh } from 'three';
import { geo, part, PartOpts, prop } from '../core/kit';
import { TAU } from '../core/util';
import { Bow, BowLook, makeShield, makeSword } from './weapons';

/* Weapon set options. Every sword has the same reach and every shield the same size, so they all play alike. */
const PI = Math.PI, H = PI / 2, gold = { metal: 0.9, rough: 0.32, ao: 0.1 }, steel = { metal: 0.95, rough: 0.25, ao: 0 };
type V3 = [number, number, number];
const handle = (col: string, wrap: string, o: PartOpts = {}) => [part(geo.cyl(0.016, 0.018, 0.17, 10), col, { p: [0, 0, -0.01], r: [H, 0, 0], rough: 0.85 }), ...[-0.06, -0.02, 0.02, 0.06].map((z) => part(geo.torus(0.0175, 0.0035, 12, 6), wrap, { p: [0, 0, z - 0.01], ...gold, ...o }))];
const grips = (col: string) => [part(geo.cyl(0.014, 0.014, 0.15, 8), col, {}), part(geo.box(0.03, 0.02, 0.05), col, { p: [0, 0.075, -0.02] }), part(geo.box(0.03, 0.02, 0.05), col, { p: [0, -0.075, -0.02] })];

/* ---- Dragon: red scales, horn and hot eyes ---- */
function dragonSword(): Mesh {
  const gs: BufferGeometry[] = [...handle('#3a1a14', '#e0b04a')]; const n = 9;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), z = -0.15 - t * 0.66, w = 0.07 - t * 0.022, y = Math.sin(t * PI) * 0.012; gs.push(part(geo.box(0.012, w, 0.1, 0.004), i % 2 ? '#c9ced6' : '#dfe4ea', { p: [0, y, z], ...steel }), part(geo.box(0.016, w * 0.34, 0.09, 0.004), '#b3261c', { p: [0, y + w * 0.36, z], rough: 0.4 })); if (i < n - 1) gs.push(part(geo.cone(0.014, 0.05, 4), '#7d1a14', { p: [0, y + w * 0.5 + 0.014, z - 0.02], r: [-0.7, 0, 0], rough: 0.4 })); }
  gs.push(part(geo.cone(0.03, 0.12, 4), '#dfe4ea', { p: [0, 0.0, -0.868], r: [-H, 0, 0], s: [0.3, 1, 1], ...steel }));
  // the guard is a dragon's head biting the blade
  gs.push(part(geo.sphere(0.045, 14, 10), '#b3261c', { p: [0, 0.004, -0.105], s: [0.95, 0.9, 1.1], rough: 0.45 }), part(geo.box(0.055, 0.022, 0.09, 0.009), '#c8342a', { p: [0, 0.03, -0.155], r: [0.12, 0, 0], rough: 0.45 }), part(geo.box(0.05, 0.016, 0.08, 0.007), '#9c2018', { p: [0, -0.032, -0.148], r: [-0.2, 0, 0], rough: 0.45 }));
  for (const s of [-1, 1]) { gs.push(part(geo.sphere(0.0115, 10, 8), '#ffd23a', { p: [s * 0.032, 0.03, -0.132], glow: 1.8, ao: 0 })); for (let i = 0; i < 4; i++) gs.push(part(geo.cone(0.017 - i * 0.003, 0.05, 8), '#f0e2c0', { p: [s * (0.045 + i * 0.03), 0.012 + i * i * 0.006, -0.085 + i * 0.012], r: [0.25, 0, -s * (H - i * 0.28)], rough: 0.4 })); for (let i = 0; i < 3; i++) gs.push(part(geo.cone(0.0045, 0.02, 5), '#fffbe8', { p: [s * 0.02, 0.014, -0.15 - i * 0.018], r: [PI, 0, 0], ao: 0 })); }
  gs.push(part(geo.sphere(0.026, 14, 10), '#ff6a1a', { p: [0, 0, 0.098], glow: 0.9, rough: 0.2 }), ...[0, 1, 2, 3].map((i) => part(geo.cone(0.009, 0.06, 5), '#7d1a14', { p: [Math.cos(i * H) * 0.024, Math.sin(i * H) * 0.024, 0.1], r: [H, 0, 0] }))); return prop(gs);
}
function dragonShield(): Mesh {
  const gs: BufferGeometry[] = [part(geo.cyl(0.325, 0.325, 0.03, 40), '#5e1510', { p: [0, 0, -0.045], r: [H, 0, 0], ao: 0 }), part(geo.torus(0.33, 0.02, 40, 8), '#e0b04a', { p: [0, 0, -0.05], ...gold }), ...grips('#3a1a14')];
  // overlapping scales in rings, outside first
  for (let k = 0; k < 5; k++) { const r = 0.28 - k * 0.045, n = Math.round(24 - k * 3.4); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * TAU; gs.push(part(geo.sphere(0.041, 9, 6), ['#b3261c', '#cc3a24', '#9c2018'][(i + k) % 3], { p: [Math.cos(a) * r, Math.sin(a) * r, -0.062 - k * 0.006], r: [0, 0, a], s: [1.15, 0.92, 0.3], rough: 0.38, vary: 0.12 })); } }
  gs.push(part(geo.torus(0.085, 0.022, 28, 8), '#e0b04a', { p: [0, 0, -0.092], ...gold }), part(geo.sphere(0.078, 20, 14), '#ffb02e', { p: [0, 0, -0.088], s: [1, 1, 0.5], glow: 0.9, rough: 0.15, ao: 0 }), part(geo.sphere(0.05, 14, 10), '#140a06', { p: [0, 0, -0.112], s: [0.28, 1.25, 0.4], rough: 0.15, ao: 0 })); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; gs.push(part(geo.cone(0.018, 0.075, 7), '#f0e2c0', { p: [Math.cos(a) * 0.345, Math.sin(a) * 0.345, -0.06], r: [0, 0, a - H], rough: 0.4 })); } return prop(gs);
}
const dragonBow: BowLook = {
  seg: (i, r, l, at) => { const [, y, z] = at.p, a = at.r[0]; return [part(geo.capsule(r * 1.15, l, 8), i % 2 ? '#b3261c' : '#cc3a24', { ...at, s: [1.2, 1, 0.9], rough: 0.4, ao: 0 }), part(geo.cone(0.011 - i * 0.0006, 0.05, 5), '#f0e2c0', { p: [0, y + Math.sin(a) * 0.026, z - Math.cos(a) * 0.026], r: [-H + a, 0, 0], ao: 0, rough: 0.4 })]; }, string: '#ffb04a',
  tip: (p) => [part(geo.sphere(0.021, 10, 8), '#b3261c', { p, rough: 0.4 }), part(geo.cone(0.012, 0.07, 6), '#f0e2c0', { p: [p[0], p[1] + 0.03, p[2] - 0.012], r: [-0.4, 0, 0], rough: 0.4 }), part(geo.sphere(0.0075, 8, 6), '#ffd23a', { p: [0.018, p[1] + 0.005, p[2] - 0.006], glow: 1.8, ao: 0 }), part(geo.sphere(0.0075, 8, 6), '#ffd23a', { p: [-0.018, p[1] + 0.005, p[2] - 0.006], glow: 1.8, ao: 0 })],
  grip: () => [part(geo.capsule(0.022, 0.11, 10), '#3a1a14', { rough: 0.9 }), part(geo.torus(0.024, 0.006, 16, 6), '#e0b04a', { p: [0, 0.055, 0], r: [H, 0, 0], ...gold }), part(geo.torus(0.024, 0.006, 16, 6), '#e0b04a', { p: [0, -0.055, 0], r: [H, 0, 0], ...gold })],
};

/* ---- Crystal: glowing ice-blue shards in silver ---- */
const ICE = ['#7fe3ff', '#4fc4f5', '#b8f2ff'], silver = { metal: 0.95, rough: 0.22, ao: 0.1 };
const shard = (p: V3, r: V3, w: number, h: number, i: number, glow = 0.55) => { const g = geo.cyl(w * 0.72, w, h * 0.68, 6); g.translate(0, h * 0.34, 0); const t = geo.cone(w * 0.72, h * 0.32, 6); t.translate(0, h * 0.84, 0); return [part(g, ICE[i % 3], { p, r, rough: 0.08, glow, ao: 0 }), part(t, ICE[(i + 2) % 3], { p, r, rough: 0.08, glow: glow * 1.4, ao: 0 })]; };
function crystalSword(): Mesh {
  const gs: BufferGeometry[] = [...handle('#2b3350', '#dfe6ee', silver)], g = geo.cyl(0.03, 0.036, 0.62, 6), t = geo.cone(0.03, 0.17, 6); gs.push(part(g, ICE[1], { p: [0, 0, -0.44], r: [-H, 0, 0], s: [1, 1, 0.42], rough: 0.06, glow: 0.6, ao: 0 }), part(t, ICE[2], { p: [0, 0, -0.835], r: [-H, 0, 0], s: [1, 1, 0.42], rough: 0.06, glow: 0.9, ao: 0 }), part(geo.box(0.007, 0.034, 0.58, 0.002), '#f2fdff', { p: [0, 0, -0.42], glow: 1.4, ao: 0 }));
  for (const s of [-1, 1]) gs.push(...shard([s * 0.022, 0, -0.14], [-H, 0, -s * 0.5], 0.014, 0.14, 0), ...shard([s * 0.03, 0, -0.105], [-H, 0, -s * 1.15], 0.015, 0.11, 1), part(geo.capsule(0.012, 0.07, 8), '#dfe6ee', { p: [s * 0.045, 0, -0.098], r: [0, 0, H], ...silver })); gs.push(part(geo.sphere(0.03, 12, 10), '#dfe6ee', { p: [0, 0, -0.105], ...silver }), part(geo.sphere(0.021, 12, 8), ICE[1], { p: [0, 0.018, -0.105], glow: 1, ao: 0, rough: 0.05 }), ...shard([0, 0, 0.075], [H, 0, 0], 0.018, 0.065, 2)); return prop(gs);
}
function crystalShield(): Mesh {
  const gs: BufferGeometry[] = [part(geo.cyl(0.335, 0.335, 0.025, 6), '#3b4a78', { p: [0, 0, -0.04], r: [H, 0, 0], rough: 0.3, metal: 0.5, ao: 0 }), ...grips('#2b3350')]; const e = 0.325;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = ((i + 0.5) / 6) * TAU, x = Math.sin(b) * e * 0.866, y = Math.cos(b) * e * 0.866; gs.push(part(geo.capsule(0.017, e - 0.03, 8), '#dfe6ee', { p: [x, y, -0.052], r: [0, 0, -b + H], ...silver }), part(geo.sphere(0.03, 12, 8), '#dfe6ee', { p: [Math.sin(a) * e, Math.cos(a) * e, -0.052], ...silver }), part(geo.sphere(0.017, 10, 8), ICE[1], { p: [Math.sin(a) * e, Math.cos(a) * e, -0.075], glow: 1, ao: 0 }));
    // six facets sloping up to a central gem
    const f = geo.cyl(0.02, 0.15, 0.24, 3); gs.push(part(f, ICE[i % 3], { p: [Math.sin(b) * 0.165, Math.cos(b) * 0.165, -0.058], r: [0, 0, -b + PI], s: [1, 1, 0.22], rough: 0.06, glow: 0.35, ao: 0 }), part(geo.capsule(0.007, 0.26, 6), '#dfe6ee', { p: [Math.sin(a) * 0.18, Math.cos(a) * 0.18, -0.078], r: [0, 0, -a], ...silver })); }
  gs.push(part(geo.torus(0.07, 0.013, 6, 8), '#dfe6ee', { p: [0, 0, -0.09], ...silver }), part(geo.cone(0.068, 0.06, 6), ICE[2], { p: [0, 0, -0.115], r: [-H, 0, 0], rough: 0.04, glow: 1, ao: 0 })); return prop(gs);
}
const crystalBow: BowLook = {
  seg: (i, r, l, at) => { const [, y, z] = at.p, a = at.r[0]; return [part(geo.cyl(r * 0.95, r * 1.15, l * 1.25, 6), ICE[i % 3], { ...at, rough: 0.06, glow: 0.55, ao: 0 }), ...(i % 2 ? [part(geo.torus(r * 1.2, 0.004, 6, 6), '#dfe6ee', { p: [0, y, z], r: [H + a, 0, 0], ...silver })] : shard([0, y, z], [-1.25 + a, 0, 0], 0.009, 0.06, i))]; }, string: '#c8f6ff',
  tip: (p) => shard([p[0], p[1] - 0.01, p[2]], [0.15, 0, 0], 0.013, 0.075, 2, 0.9), grip: () => [part(geo.capsule(0.022, 0.11, 10), '#2b3350', { rough: 0.8 }), ...[0.052, -0.052].map((y) => part(geo.cyl(0.027, 0.027, 0.02, 6), '#dfe6ee', { p: [0, y, 0], ...silver })), part(geo.sphere(0.013, 10, 8), ICE[1], { p: [0, 0.0, -0.022], glow: 1.2, ao: 0 })],
};

/* ---- Bathroom: beat the toilets with their own brush ---- */
const PORC = { rough: 0.12, ao: 0.1 }, chrome = { metal: 0.95, rough: 0.12, ao: 0.1 };
function brushSword(): Mesh {
  const gs: BufferGeometry[] = [part(geo.cyl(0.018, 0.021, 0.18, 12), '#2f8fd0', { r: [H, 0, 0], rough: 0.4 }), ...[-0.055, -0.018, 0.018, 0.055].map((z) => part(geo.torus(0.021, 0.004, 14, 6), '#1f6da8', { p: [0, 0, z] })), part(geo.sphere(0.027, 12, 10), '#2f8fd0', { p: [0, 0, 0.1], rough: 0.4 }), part(geo.torus(0.014, 0.004, 14, 6), '#dfe6ee', { p: [0, 0, 0.132], r: [0, H, 0], ...chrome }), part(geo.cyl(0.0125, 0.0125, 0.44, 10), '#fbfbf8', { p: [0, 0, -0.32], r: [H, 0, 0], ...PORC }), part(geo.lathe([[0.001, 0], [0.075, 0.0], [0.07, 0.014], [0.03, 0.03], [0.014, 0.045]], 24), '#fbfbf8', { p: [0, 0, -0.09], r: [-H, 0, 0], ...PORC })];
  // bristles all round the head, in blue and white rows
  gs.push(part(geo.capsule(0.03, 0.25, 12), '#d8ecf8', { p: [0, 0, -0.7], r: [H, 0, 0], rough: 0.9 })); for (let k = 0; k < 11; k++) for (let i = 0; i < 12; i++) { const a = ((i + (k % 2) / 2) / 12) * TAU, z = -0.565 - k * 0.028, r = 0.056 - Math.max(0, k - 8) * 0.008; gs.push(part(geo.cone(0.008, 0.052, 4), k % 3 === 1 ? '#3fa4e0' : '#ffffff', { p: [Math.cos(a) * r, Math.sin(a) * r, z], r: [0, 0, a - H], rough: 0.9, ao: 0.4 })); } for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.034 * Math.sqrt(i / 9); gs.push(part(geo.cone(0.009, 0.06, 4), i % 3 ? '#ffffff' : '#3fa4e0', { p: [Math.cos(a) * r, Math.sin(a) * r, -0.885], r: [-H, 0, 0], rough: 0.9 })); } return prop(gs);
}
function lidShield(): Mesh {
  const gs: BufferGeometry[] = [...grips('#dfe6ee'), part(geo.sphere(0.33, 34, 16), '#fbfbf8', { p: [0, -0.01, -0.055], s: [0.94, 1.08, 0.1], ...PORC }), part(geo.torus(0.3, 0.026, 42, 10), '#ffffff', { p: [0, -0.01, -0.052], s: [0.95, 1.1, 1], ...PORC }), part(geo.torus(0.2, 0.008, 36, 6), '#cfe0ea', { p: [0, -0.02, -0.084], s: [0.92, 1.1, 1], ...PORC })];
  for (const s of [-1, 1]) gs.push(part(geo.box(0.07, 0.055, 0.045, 0.014), '#fbfbf8', { p: [s * 0.1, 0.335, -0.045], ...PORC }), part(geo.cyl(0.013, 0.013, 0.085, 12), '#dfe6ee', { p: [s * 0.1, 0.352, -0.045], r: [0, 0, H], ...chrome }), part(geo.sphere(0.013, 10, 8), '#dfe6ee', { p: [s * 0.1, 0.33, -0.075], ...chrome }));
  // a rubber duck coat of arms over crossed plungers
  for (const s of [-1, 1]) { const a = s * 0.75; gs.push(part(geo.cyl(0.009, 0.009, 0.3, 8), '#b98a48', { p: [0, -0.02, -0.092], r: [0, 0, a] }), part(geo.lathe([[0.001, 0.004], [0.05, 0], [0.045, 0.012], [0.018, 0.035], [0.012, 0.05], [0.001, 0.052]], 18), '#c8342a', { p: [Math.sin(a) * 0.165, -0.02 - Math.cos(a) * 0.165, -0.094], r: [0, 0, a], s: [1, 1, 0.6], rough: 0.5 })); }
  gs.push(part(geo.sphere(0.066, 18, 12), '#ffd23a', { p: [0, -0.03, -0.1], s: [1.2, 0.85, 0.6], rough: 0.35 }), part(geo.sphere(0.043, 16, 12), '#ffd23a', { p: [0.045, 0.045, -0.112], s: [1, 1, 0.8], rough: 0.35 }), part(geo.cone(0.021, 0.048, 8), '#ff8a1e', { p: [0.098, 0.04, -0.114], r: [0, 0, -H], s: [1, 1, 0.6] }), part(geo.sphere(0.0075, 8, 6), '#1a1210', { p: [0.06, 0.056, -0.144], ao: 0 }), part(geo.cone(0.027, 0.055, 8), '#f0bf22', { p: [-0.085, 0.002, -0.1], r: [0, 0, 0.8], s: [1, 1, 0.5] }), part(geo.sphere(0.03, 12, 8), '#f0bf22', { p: [-0.012, -0.026, -0.138], s: [1.25, 0.7, 0.4] })); return prop(gs);
}
const pipeBow: BowLook = {
  seg: (i, r, l, at) => [part(geo.capsule(0.015, l, 10), '#d98a4a', { ...at, metal: 0.9, rough: 0.25, ao: 0 }), ...(i === 2 || i === 5 ? [part(geo.cyl(0.022, 0.022, 0.032, 8), '#b86a30', { ...at, metal: 0.9, rough: 0.3 })] : [])], string: '#ffffff',
  tip: (p) => [part(geo.lathe([[0.012, 0.0], [0.016, 0.012], [0.04, 0.034], [0.044, 0.05], [0.001, 0.044]], 18), '#c8342a', { p: [p[0], p[1] - 0.004, p[2]], r: [-0.2, 0, 0], rough: 0.5 })],
  grip: () => [part(geo.cyl(0.024, 0.024, 0.13, 14), '#ffffff', { rough: 0.95 }), part(geo.torus(0.0245, 0.0035, 16, 5), '#e4e4de', { p: [0, 0.03, 0], r: [H, 0, 0] }), part(geo.torus(0.0245, 0.0035, 16, 5), '#e4e4de', { p: [0, -0.03, 0], r: [H, 0, 0] }), ...[0.074, -0.074].map((y) => part(geo.cyl(0.021, 0.021, 0.022, 6), '#b86a30', { p: [0, y, 0], metal: 0.9, rough: 0.3 })), part(geo.torus(0.024, 0.006, 14, 6), '#e0554a', { p: [0.0, 0.0, -0.045], r: [0, H, 0] }), part(geo.cyl(0.005, 0.005, 0.025, 6), '#dfe6ee', { p: [0, 0, -0.03], r: [H, 0, 0], ...chrome })],
};

export interface WeaponSet { sword(): Mesh; shield(): Mesh; bow(): Bow; }
export const WEAPON_SETS: Record<string, WeaponSet> = {
  a: { sword: makeSword, shield: makeShield, bow: () => new Bow() }, b: { sword: dragonSword, shield: dragonShield, bow: () => new Bow(dragonBow) }, c: { sword: crystalSword, shield: crystalShield, bow: () => new Bow(crystalBow) }, d: { sword: brushSword, shield: lidShield, bow: () => new Bow(pipeBow) },
};
