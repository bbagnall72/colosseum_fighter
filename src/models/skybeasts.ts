import { geo, RigDef } from '../core/kit';
import { TAU } from '../core/util';
import { helicoid, skyDef } from './creatures';

/* Sky beast options: all light wood and cloth under Da Vinci's aerial screw, all about the size of a barrel. They share the bones of the first one. */
const PI = Math.PI, H = PI / 2, D = '#8a5f33', DK = '#5f3f20', CLOTH = '#fbf0d4', W = ['#e3c48c', '#d8b577', '#ecd3a1', '#cfa968'];
type P3 = [number, number, number];
function bones(o: { screw: P3; nose: P3; jaw?: P3; tail: P3; fin: P3 }): RigDef {
  const [fx, fy, fz] = o.fin; return new RigDef().bone('body', null).bone('screw', 'body', ...o.screw).bone('nose', 'body', ...o.nose).bone('jaw', 'nose', ...(o.jaw ?? [0, -0.05, 0])).bone('tail', 'body', ...o.tail).bone('finL', 'body', -fx, fy, fz).bone('finR', 'body', fx, fy, fz);
}
/** The aerial screw: a cloth spiral on a mast, with spars and a cane edge. */
function screw(d: RigDef, turns: number, h: number, r0: number, r1: number, cloth: string, tip: string) {
  d.add('screw', geo.cyl(0.018, 0.026, h + 0.26, 8), D, { p: [0, (h + 0.26) / 2 - 0.03, 0] }).add('screw', geo.cyl(0.085, 0.105, 0.055, 14), '#a3753f').add('screw', helicoid(turns, h, r0, r1), cloth, { p: [0, 0.12, 0], vary: 0.04, ao: 0.1, rough: 0.95 });
  const n = Math.round(turns * 8), m = Math.round(turns * 25); for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU, r = r0 + (r1 - r0) * t; d.add('screw', geo.cyl(0.006, 0.01, r, 5), D, { p: [Math.cos(a) * r / 2, 0.105 + t * h, Math.sin(a) * r / 2], r: [0, -a, H] }); }
  for (let i = 0; i < m; i++) { const t = (i + 0.5) / m, a = t * turns * TAU, r = r0 + (r1 - r0) * t; d.add('screw', geo.cyl(0.009, 0.009, (turns * TAU * r) / m + 0.02, 5), '#c79a5c', { p: [Math.cos(a) * r, 0.09 + t * h, Math.sin(a) * r], r: [H, 0, a] }); }
  d.add('screw', geo.sphere(0.034, 10, 8), tip, { p: [0, h + 0.24, 0] });
}
const rod = (d: RigDef, b: string, a: P3, c: P3, r: number, col: string) => { const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...v), rx = Math.acos(Math.max(-1, Math.min(1, v[1] / l))), ry = Math.atan2(v[0], v[2]), g = geo.cyl(r, r, l, 6); g.rotateX(rx); d.add(b, g, col, { p: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], r: [0, ry, 0] }); };
const eye = (d: RigDef, b: string, p: P3, r: number, side: number, brow = true) => { d.add(b, geo.cyl(r * 1.15, r * 1.25, r * 0.7, 20), D, { p, r: [H, 0, 0] }).add(b, geo.sphere(r, 16, 12), '#fff7e2', { p: [p[0], p[1], p[2] - r * 0.15], s: [1, 1, 0.65], rough: 0.3, ao: 0 }).add(b, geo.sphere(r * 0.44, 12, 8), '#2a1608', { p: [p[0] - side * r * 0.15, p[1] - r * 0.15, p[2] - r * 0.72], s: [1, 1, 0.45], rough: 0.2, ao: 0 }); if (brow) d.add(b, geo.box(r * 2.2, r * 0.4, r * 0.7, 0.01), DK, { p: [p[0], p[1] + r * 1.12, p[2] - r * 0.4], r: [0, 0, side * 0.4] }); };

/** A wicker wasp: striped cane rings, paper wings, and the dart tube in its snout. */
export function wasp(): RigDef {
  const d = bones({ screw: [0, 0.33, 0.02], nose: [0, -0.1, -0.52], tail: [0, -0.02, 0.24], fin: [0.2, 0.14, 0.02] });
  // middle, head and a long striped tail that tapers to a stinger, each woven from hoops
  const hoop = (b: string, z: number, y: number, r: number, i: number) => d.add(b, geo.torus(r, 0.031, 26, 7), i % 3 === 2 ? '#4a3018' : W[i % 4], { p: [0, y, z], rough: 0.65, vary: 0.1 });
  for (let i = 0; i < 8; i++) { const t = i / 7; hoop('body', -0.18 + t * 0.37, 0, 0.15 + 0.1 * Math.sin(t * PI), i); } d.add('body', geo.sphere(0.2, 18, 12), '#b98f50', { s: [1.05, 1.05, 1.05] }).add('body', geo.cyl(0.13, 0.16, 0.1, 16), '#a3753f', { p: [0, 0.25, 0.02] });
  for (let i = 0; i < 12; i++) { const t = i / 11, r = 0.03 + 0.2 * Math.sin((0.16 + t * 0.84) * PI) ** 0.8; hoop('tail', 0.04 + t * 0.52, -0.05 - t * t * 0.2, r, i); } d.add('tail', geo.sphere(0.2, 16, 12), '#b98f50', { p: [0, -0.09, 0.26], s: [0.95, 0.95, 1.35], r: [0.35, 0, 0] }).add('tail', geo.cone(0.03, 0.24, 8), '#3a2413', { p: [0, -0.31, 0.64], r: [H + 0.65, 0, 0] });
  d.add('body', geo.sphere(0.2, 20, 14), '#e3c48c', { p: [0, 0.03, -0.35], s: [1.08, 0.95, 0.9], rough: 0.6 }); for (let i = 0; i < 4; i++) d.add('body', geo.torus(0.2, 0.011, 24, 6), D, { p: [0, 0.03, -0.35], r: [0, (i / 4) * PI, 0], s: [1.05, 0.96, 1] });
  for (const s of [-1, 1]) {
    // big cane-woven eyes
    d.add('body', geo.sphere(0.115, 18, 14), '#b3261c', { p: [s * 0.135, 0.085, -0.44], s: [0.8, 1.15, 0.85], rough: 0.2, glow: 0.2 }); for (let i = 0; i < 3; i++) d.add('body', geo.torus(0.112, 0.007, 20, 5), '#e8c98f', { p: [s * 0.137, 0.085, -0.442], r: [H + (i - 1) * 0.55, 0, 0], s: [0.86, 1, 1.18] }); d.add('body', geo.box(0.17, 0.035, 0.06, 0.012), DK, { p: [s * 0.1, 0.2, -0.48], r: [0, 0, s * 0.45] });
    rod(d, 'body', [s * 0.05, 0.19, -0.42], [s * 0.12, 0.4, -0.55], 0.009, DK); rod(d, 'body', [s * 0.12, 0.4, -0.55], [s * 0.2, 0.42, -0.72], 0.007, DK); d.add('body', geo.sphere(0.022, 8, 6), '#d23b2a', { p: [s * 0.2, 0.42, -0.72] });
    for (let i = 0; i < 3; i++) { const z = -0.14 + i * 0.13; rod(d, 'body', [s * 0.15, -0.12, z], [s * 0.36, -0.2, z - 0.03], 0.014, D); rod(d, 'body', [s * 0.36, -0.2, z - 0.03], [s * 0.3, -0.46, z + 0.05], 0.011, DK); d.add('body', geo.sphere(0.02, 8, 6), '#f1e4c4', { p: [s * 0.36, -0.2, z - 0.03] }); }
    // paper wings on cane ribs
    const f = s < 0 ? 'finL' : 'finR'; for (const [l, w, a, z] of [[0.62, 0.24, 0.32, 0], [0.44, 0.18, 0.75, 0.13]]) { const c = Math.cos(a), q = Math.sin(a); d.add(f, geo.cyl(w / 2, w / 2, 0.008, 20), '#fff6de', { p: [s * (l / 2) * c, 0.01, z + (l / 2) * q * 0.7], r: [0, -s * a * 0.7, 0], s: [l / w, 1, 1], rough: 0.8, glow: 0.12 }); for (const k of [-0.25, 0, 0.25]) rod(d, f, [0, 0.016, z], [s * l * Math.cos(a * 0.7 + k), 0.018, z + l * Math.sin(a * 0.7 + k) * 0.95], 0.006, D); }
  }
  d.add('nose', geo.cyl(0.036, 0.065, 0.2, 12), '#c79a5c', { p: [0, 0, -0.09], r: [-H, 0, 0] }).add('nose', geo.torus(0.04, 0.012, 16, 6), DK, { p: [0, 0, -0.19] }).add('nose', geo.cyl(0.028, 0.028, 0.01, 12), '#160c05', { p: [0, 0, -0.194], r: [H, 0, 0] }); for (const s of [-1, 1]) d.add('jaw', geo.cone(0.026, 0.15, 7), DK, { p: [s * 0.065, 0.0, -0.06], r: [-H, 0, s * 0.35] });
  screw(d, 1.6, 0.5, 0.7, 0.34, CLOTH, '#e8b23c'); return d.done();
}

/** A round basket pufferfish that is all spikes and lips. */
export function puffer(): RigDef {
  const d = bones({ screw: [0, 0.4, 0], nose: [0, -0.06, -0.38], jaw: [0, -0.02, 0], tail: [0, 0.02, 0.36], fin: [0.36, -0.02, 0] }), R = 0.37;
  d.add('body', geo.sphere(R - 0.02, 26, 18), '#c99f5e', { vary: 0.06, rough: 0.7 }); // basket weave: uprights with staggered bands
  for (let i = 0; i < 14; i++) d.add('body', geo.torus(R - 0.005, 0.012, 32, 5, PI), i % 2 ? '#e3c48c' : '#b98a48', { r: [0, (i / 14) * TAU, H] });
  for (let j = 1; j < 10; j++) { const a = (j / 10) * PI, r = Math.sin(a) * R, y = Math.cos(a) * R; d.add('body', geo.torus(r, 0.017, 36, 6), j < 5 ? ['#5f9f94', '#4c8a86'][j % 2] : W[j % 4], { p: [0, y, 0], r: [H, 0, 0], vary: 0.13, rough: 0.7 }); }
  // spikes: whittled darts pointing outward, none on the face or under the mast
  const n = 46; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < -0.62 || y > 0.86 || (Math.abs(x) > 0.86 && Math.abs(y) < 0.35)) continue; const g = geo.cone(0.021, 0.15, 6); g.rotateX(Math.acos(y)); d.add('body', g, '#f3dcae', { p: [x * (R + 0.06), y * (R + 0.06), z * (R + 0.06)], r: [0, Math.atan2(x, z), 0], ao: 0.3 }); }
  for (const s of [-1, 1]) { eye(d, 'body', [s * 0.17, 0.14, -0.33], 0.095, s); d.add('body', geo.sphere(0.045, 10, 8), '#e08a5a', { p: [s * 0.24, -0.05, -0.29], s: [1, 0.7, 0.5] }); const f = s < 0 ? 'finL' : 'finR'; for (let i = 0; i < 5; i++) { const a = -0.7 + i * 0.35; rod(d, f, [0, 0, 0], [s * 0.32 * Math.cos(a), 0.0, 0.3 * Math.sin(a) + 0.04], 0.009, D); } d.add(f, geo.cyl(0.29, 0.29, 0.009, 20), '#5f9f94', { p: [s * 0.16, 0, 0.03], s: [0.55, 1, 0.82], rough: 0.9 }); }
  d.add('nose', geo.torus(0.074, 0.036, 22, 10), '#d8704a', { p: [0, 0, -0.03], s: [1.15, 1, 1], rough: 0.5 }).add('nose', geo.cyl(0.072, 0.072, 0.02, 16), '#2a1208', { p: [0, 0, -0.02], r: [H, 0, 0] }).add('nose', geo.cyl(0.034, 0.034, 0.16, 12), '#c79a5c', { p: [0, 0, -0.07], r: [H, 0, 0] }).add('nose', geo.cyl(0.025, 0.025, 0.01, 12), '#160c05', { p: [0, 0, -0.151], r: [H, 0, 0] }).add('jaw', geo.box(0.1, 0.035, 0.03, 0.01), '#fff1d0', { p: [0, 0.075, -0.045], ao: 0 });
  for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; rod(d, 'tail', [0, 0, 0], [0, 0.34 * Math.sin(a), 0.34 * Math.cos(a)], 0.011, D); } const tf = geo.cyl(0.2, 0.2, 0.01, 18); tf.rotateZ(H); d.add('tail', tf, '#5f9f94', { p: [0, 0, 0.18], s: [1, 1.15, 0.8], rough: 0.9 }); d.add('body', geo.cyl(0.13, 0.17, 0.08, 16), '#a3753f', { p: [0, 0.37, 0] });
  screw(d, 1.5, 0.54, 0.68, 0.32, '#f6e2bd', '#5f9f94'); return d.done();
}

/** Da Vinci's flying machine with a wooden puppet at the crank and a crossbow on the bow. */
export function pilot(): RigDef {
  const d = bones({ screw: [0, 0.62, 0.1], nose: [0, -0.12, -0.34], tail: [0, -0.08, 0.38], fin: [0.36, -0.16, 0.05] });
  // open tub of staves
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, x = Math.sin(a), z = Math.cos(a); d.add('body', geo.box(0.103, 0.36, 0.028, 0.008), W[i % 4], { p: [x * 0.325, -0.24, z * 0.325], r: [0, a, 0], vary: 0.1 }); } d.add('body', geo.cyl(0.32, 0.29, 0.03, 22), '#b98a48', { p: [0, -0.41, 0] }); for (const y of [-0.08, -0.36]) d.add('body', geo.torus(0.338, 0.02, 34, 6), DK, { p: [0, y, 0], r: [H, 0, 0] }); d.add('body', geo.cyl(0.3, 0.3, 0.012, 22), '#7a5530', { p: [0, -0.2, 0] });
  // four posts hold the screw bearing
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod(d, 'body', [x * 0.22, -0.08, z * 0.23], [x * 0.055, 0.6, 0.1 + z * 0.05], 0.014, D); d.add('body', geo.cyl(0.1, 0.1, 0.045, 16), '#a3753f', { p: [0, 0.59, 0.1] }); rod(d, 'body', [0, -0.2, 0.1], [0, 0.6, 0.1], 0.016, DK);
  d.add('body', geo.cyl(0.1, 0.1, 0.03, 12), '#c79a5c', { p: [0, 0.0, 0.1] }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; d.add('body', geo.box(0.022, 0.028, 0.03, 0.003), D, { p: [Math.sin(a) * 0.112, 0, 0.1 + Math.cos(a) * 0.112], r: [0, a, 0] }); }
  // the puppet: jointed arms on the crank, pointed hat, painted scowl
  const S = '#ecd3a1', C = '#b3261c'; d.add('body', geo.lathe([[0.001, 0], [0.12, 0], [0.105, 0.1], [0.075, 0.24], [0.001, 0.26]], 16), C, { p: [0, -0.2, -0.1] }).add('body', geo.cyl(0.04, 0.04, 0.06, 10), S, { p: [0, 0.07, -0.1] }).add('body', geo.sphere(0.125, 20, 14), S, { p: [0, 0.18, -0.12], s: [1, 1.05, 0.98], rough: 0.5 }).add('body', geo.cone(0.028, 0.15, 10), '#d8a86a', { p: [0, 0.165, -0.3], r: [-H, 0, 0] });
  for (const s of [-1, 1]) { eye(d, 'body', [s * 0.052, 0.205, -0.222], 0.036, s); d.add('body', geo.sphere(0.024, 8, 6), '#e0704a', { p: [s * 0.085, 0.145, -0.205], s: [1, 1, 0.4] }); rod(d, 'body', [s * 0.09, 0.02, -0.1], [s * 0.21, -0.07, -0.16], 0.022, C); rod(d, 'body', [s * 0.21, -0.07, -0.16], [s * 0.11, -0.03, -0.31], 0.018, S); d.add('body', geo.sphere(0.03, 10, 8), S, { p: [s * 0.11, -0.03, -0.31] }).add('body', geo.sphere(0.026, 8, 6), D, { p: [s * 0.21, -0.07, -0.16] }); }
  d.add('body', geo.box(0.085, 0.012, 0.012, 0.004), '#5a1a10', { p: [0, 0.112, -0.232], r: [0, 0, 0] }).add('body', geo.cone(0.12, 0.25, 16), '#2f6b8a', { p: [0, 0.38, -0.08], r: [0.18, 0, 0] }).add('body', geo.torus(0.115, 0.022, 20, 6), '#e8b23c', { p: [0, 0.272, -0.105], r: [H + 0.18, 0, 0] }).add('body', geo.sphere(0.03, 8, 6), '#fff', { p: [0, 0.51, -0.055] }); rod(d, 'body', [-0.13, -0.03, -0.31], [0.13, -0.03, -0.31], 0.012, DK);
  // crossbow that throws the darts
  d.add('nose', geo.box(0.06, 0.05, 0.34, 0.012), DK, { p: [0, 0, -0.08] }).add('nose', geo.cyl(0.014, 0.014, 0.26, 8), '#f3dcae', { p: [0, 0.036, -0.12], r: [H, 0, 0] }).add('nose', geo.cone(0.024, 0.07, 6), '#6b4522', { p: [0, 0.036, -0.28], r: [-H, 0, 0] }); for (const s of [-1, 1]) { rod(d, 'nose', [0, 0.01, -0.2], [s * 0.17, 0.01, -0.17], 0.018, '#c79a5c'); rod(d, 'nose', [s * 0.17, 0.01, -0.17], [s * 0.27, 0.01, -0.08], 0.013, '#c79a5c'); rod(d, 'nose', [s * 0.27, 0.01, -0.08], [0, 0.03, 0.03], 0.004, '#fff7e2'); } d.add('jaw', geo.box(0.02, 0.07, 0.03, 0.006), '#e8b23c', { p: [0, 0, 0.02] });
  // bat-wing side sails and a rudder
  for (const s of [-1, 1]) { const f = s < 0 ? 'finL' : 'finR'; for (let i = 0; i < 4; i++) rod(d, f, [0, 0, 0], [s * (0.52 - i * 0.07), 0.01, -0.16 + i * 0.19], 0.01, D); d.add(f, geo.box(0.4, 0.009, 0.32, 0.003), '#f3e6c6', { p: [s * 0.22, 0.004, 0.08], r: [0, s * 0.22, 0], rough: 0.95 }); }
  rod(d, 'tail', [0, 0, -0.06], [0, 0.03, 0.4], 0.014, D); d.add('tail', geo.box(0.01, 0.34, 0.24, 0.004), CLOTH, { p: [0, 0.07, 0.3] }).add('tail', geo.torus(0.07, 0.014, 20, 6), C, { p: [0.008, 0.08, 0.3], r: [0, H, 0] }).add('tail', geo.box(0.34, 0.01, 0.16, 0.004), C, { p: [0, -0.03, 0.33] }); for (const s of [-1, 1]) { d.add('body', geo.cyl(0.016, 0.016, 0.72, 8), D, { p: [s * 0.2, -0.54, 0], r: [H, 0, 0] }); for (const z of [-0.18, 0.18]) rod(d, 'body', [s * 0.17, -0.41, z], [s * 0.2, -0.54, z], 0.012, '#c79a5c'); }
  screw(d, 1.75, 0.56, 0.72, 0.34, CLOTH, C); return d.done();
}
export const SKY_DESIGNS: Record<string, () => RigDef> = { a: () => skyDef(), b: wasp, c: puffer, d: pilot };
