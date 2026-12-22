import { geo, RigDef } from '../core/kit';
import { TAU } from '../core/util';
import { healerDef, shroom } from './creatures';

/* Healer options. All of them grow the healing mushroom on the left forearm, and share the bones of the first one. */
const PI = Math.PI, H = PI / 2;
type P3 = [number, number, number];
function bones(): RigDef {
  return new RigDef().bone('hips', null, 0, 0.78, 0).bone('torso', 'hips', 0, 0.08, 0).bone('head', 'torso', 0, 0.56, -0.13).bone('armR', 'torso', 0.22, 0.42, -0.02).bone('foreR', 'armR', 0, -0.26, 0).bone('weapon', 'foreR', 0, -0.27, 0).bone('armL', 'torso', -0.22, 0.42, -0.02).bone('foreL', 'armL', 0, -0.26, 0);
}
const rod = (d: RigDef, b: string, a: P3, c: P3, r0: number, r1: number, col: string, vary = 0.12) => { const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...v), g = geo.cyl(r1, r0, l, 8); g.rotateX(Math.acos(Math.max(-1, Math.min(1, v[1] / l)))); d.add(b, g, col, { p: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], r: [0, Math.atan2(v[0], v[2]), 0], vary }); };
/** The healing mushroom on the arm, in the colour of the design. */
function armShrooms(d: RigDef, big: string, small: string) {
  shroom(d, 'foreL', [-0.045, -0.13, 0], [0, 0, H - 0.35], 1.25, big, 0.45); shroom(d, 'foreL', [-0.03, -0.04, -0.03], [0, 0, H + 0.2], 0.5, small, 0.5); shroom(d, 'armL', [-0.045, -0.1, 0.02], [0, 0, H - 0.6], 0.62, big); shroom(d, 'armL', [-0.03, 0.03, 0], [0, 0, 0.55], 0.42, small);
}

/** A round toadstool person: huge spotted cap, moss poncho, lantern of fireflies. */
export function toadstool(): RigDef {
  const d = bones(), S = '#f2e3c2', S2 = '#dcc49a', M = '#6b9a45', M2 = '#4f7a35', RED = '#e23b3b';
  d.add('hips', geo.lathe([[0.001, -0.77], [0.27, -0.77], [0.33, -0.68], [0.32, -0.45], [0.25, -0.15], [0.22, 0.1], [0.2, 0.14]], 24), S, { vary: 0.08, rough: 0.8 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; rod(d, 'hips', [Math.sin(a) * 0.3, -0.72, Math.cos(a) * 0.3], [Math.sin(a) * 0.4, -0.77, Math.cos(a) * 0.4], 0.05, 0.02, S2); }
  d.add('torso', geo.lathe([[0.2, -0.02], [0.22, 0.2], [0.2, 0.42], [0.13, 0.54], [0.001, 0.56]], 20), S, { vary: 0.08 });
  // moss poncho in ragged leaf layers
  for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) { const a = ((i + (k % 2) / 2) / 16) * TAU, r = 0.3 - k * 0.055, y = 0.06 + k * 0.15; d.add('torso', geo.sphere(0.075, 8, 6), [M, M2, '#83b356'][(i + k) % 3], { p: [Math.sin(a) * r, y, Math.cos(a) * r], r: [0.35 * Math.cos(a), 0, -0.35 * Math.sin(a)], s: [0.9, 1.7, 0.6], vary: 0.2 }); }
  d.add('hips', geo.torus(0.235, 0.028, 24, 7), '#8f5a2e', { p: [0, 0.03, 0], r: [H, 0, 0] }); for (const [x, c] of [[-0.12, '#7b4bb0'], [0.02, '#e8b23c'], [0.14, '#3f9ad0']] as const) d.add('hips', geo.cyl(0.028, 0.036, 0.085, 10), c, { p: [x, -0.05, -0.24], rough: 0.2, glow: 0.35 }).add('hips', geo.cyl(0.016, 0.016, 0.035, 8), '#b98a48', { p: [x, 0.005, -0.24] });
  // sleepy round face under the cap
  d.add('head', geo.sphere(0.17, 20, 14), S, { p: [0, 0.05, 0.02], s: [1.05, 1.05, 0.95] }).add('head', geo.sphere(0.042, 12, 8), '#e9b48a', { p: [0, 0.02, -0.155] });
  for (const s of [-1, 1]) d.add('head', geo.sphere(0.036, 12, 10), '#1f1710', { p: [s * 0.075, 0.075, -0.125], s: [1, 1.15, 0.6], rough: 0.15, ao: 0 }).add('head', geo.sphere(0.012, 8, 6), '#ffffff', { p: [s * 0.075 + 0.01, 0.092, -0.148], glow: 1, ao: 0 }).add('head', geo.sphere(0.03, 10, 8), '#f09a7a', { p: [s * 0.115, 0.0, -0.105], s: [1, 0.7, 0.5] }).add('head', geo.capsule(0.017, 0.09, 6), '#ffffff', { p: [s * 0.052, -0.03, -0.155], r: [0, 0, s * (H - 0.45)] }).add('head', geo.box(0.075, 0.02, 0.03, 0.008), '#ffffff', { p: [s * 0.078, 0.135, -0.125], r: [0, 0, s * 0.3] });
  d.add('head', geo.lathe([[0.001, 0.12], [0.2, 0.1], [0.4, 0.06], [0.415, 0.085], [0.39, 0.17], [0.3, 0.29], [0.16, 0.37], [0.001, 0.395]], 32), RED, { r: [0.08, 0, 0], p: [0, 0.03, 0.03], rough: 0.35 });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; d.add('head', geo.box(0.008, 0.03, 0.2, 0.003), '#ffe9cf', { p: [Math.sin(a) * 0.28, 0.105, 0.03 + Math.cos(a) * 0.28], r: [0, a, 0] }); }
  for (const [a, r, y, k] of [[3.1, 0.33, 0.28, 1.1], [2.3, 0.24, 0.36, 0.8], [4.1, 0.26, 0.345, 1], [5.2, 0.33, 0.275, 1.1], [0.2, 0.28, 0.335, 1.2], [1.2, 0.34, 0.265, 0.9], [3.4, 0.09, 0.415, 1.2], [1.7, 0.12, 0.405, 0.7], [4.7, 0.38, 0.2, 0.7], [2.7, 0.395, 0.16, 0.7]]) d.add('head', geo.sphere(0.05 * k, 12, 8), '#fff6e6', { p: [Math.sin(a) * r, y + 0.005, 0.04 + Math.cos(a) * r], s: [1, 0.55, 1], rough: 0.7 });
  for (const s of ['R', 'L']) d.add('arm' + s, geo.capsule(0.052, 0.2, 10), S, { p: [0, -0.12, 0] }).add('fore' + s, geo.capsule(0.046, 0.18, 10), S2, { p: [0, -0.12, 0] }).add('fore' + s, geo.sphere(0.056, 12, 8), S, { p: [0, -0.27, 0] });
  armShrooms(d, '#3fb6d8', '#ffd24a'); d.add('foreL', geo.torus(0.062, 0.022, 14, 6), M, { p: [0, -0.13, 0], r: [H, 0, 0], vary: 0.25 });
  // crooked branch with a firefly lantern
  d.add('weapon', geo.cyl(0.02, 0.028, 1.4, 8), '#7a5530', { vary: 0.15 }); rod(d, 'weapon', [0, 0.69, 0], [0, 0.8, -0.15], 0.022, 0.014, '#7a5530'); rod(d, 'weapon', [0, 0.8, -0.15], [0, 0.72, -0.24], 0.014, 0.01, '#7a5530'); d.add('weapon', geo.sphere(0.085, 16, 12), '#ffe27a', { p: [0, 0.56, -0.24], s: [1, 1.15, 1], glow: 1.3, ao: 0 }); for (let i = 0; i < 3; i++) d.add('weapon', geo.torus(0.09, 0.007, 20, 5), '#5f3f20', { p: [0, 0.56, -0.24], r: [0, (i / 3) * PI, 0], s: [1, 1.15, 1] }); for (const y of [0.46, 0.66]) d.add('weapon', geo.cyl(0.045, 0.045, 0.02, 12), '#5f3f20', { p: [0, y, -0.24] });
  return d.done();
}

/** An arena medic in a bird mask, with brass goggles and a glowing flask on a pole. */
export function birdDoctor(): RigDef {
  const d = bones(), K = '#3b3550', K2 = '#2a263b', L = '#8a5a34', B = '#d8a83f', W = '#efe4cc', G = '#7dff8e';
  d.add('hips', geo.lathe([[0.35, -0.77], [0.33, -0.7], [0.27, -0.42], [0.215, -0.12], [0.18, 0.1], [0.19, 0.14]], 24), K, { vary: 0.08 }).add('hips', geo.torus(0.345, 0.016, 28, 6), L, { p: [0, -0.75, 0], r: [H, 0, 0] });
  d.add('hips', geo.lathe([[0.31, -0.52], [0.232, -0.12], [0.195, 0.06]], 12, 1.7), W, { p: [0, 0, -0.02], r: [0, PI - 0.85, 0], vary: 0.05 }); // apron
  d.add('hips', geo.torus(0.195, 0.028, 24, 7), L, { p: [0, 0.05, 0], r: [H, 0, 0] }).add('hips', geo.box(0.08, 0.065, 0.03, 0.01), B, { p: [0, 0.05, -0.21], metal: 0.8, rough: 0.35 });
  for (const s of [-1, 1]) d.add('hips', geo.box(0.12, 0.12, 0.09, 0.025), L, { p: [s * 0.2, -0.05, -0.12], r: [0, s * -0.9, 0] }).add('hips', geo.sphere(0.014, 8, 6), B, { p: [s * 0.225, -0.05, -0.165], metal: 0.8, rough: 0.3 });
  d.add('hips', geo.box(0.12, 0.035, 0.01, 0.003), '#3f9a5a', { p: [0, -0.24, -0.284], r: [0.25, 0, 0] }).add('hips', geo.box(0.035, 0.12, 0.012, 0.003), '#3f9a5a', { p: [0, -0.24, -0.284], r: [0.25, 0, 0] });
  d.add('torso', geo.lathe([[0.18, -0.02], [0.21, 0.15], [0.225, 0.34], [0.17, 0.48], [0.08, 0.55], [0.001, 0.56]], 20), K, { r: [-0.1, 0, 0], vary: 0.08 }).add('torso', geo.lathe([[0.31, 0.2], [0.27, 0.34], [0.16, 0.5], [0.09, 0.56]], 22), K2, { r: [-0.1, 0, 0] });
  for (let i = 0; i < 5; i++) d.add('torso', geo.cyl(0.015, 0.015, 0.06, 8), [G, '#ff8a3c', '#5cc8ff', '#ff6fb0', '#ffe27a'][i], { p: [-0.14 + i * 0.07, 0.13 + i * 0.012, -0.235 + Math.abs(i - 2) * 0.014], glow: 0.7 }); d.add('torso', geo.torus(0.225, 0.017, 24, 6), L, { p: [0, 0.14, 0], r: [H, -0.12, 0] });
  // mask, goggles, long beak and wide hat
  d.add('head', geo.sphere(0.145, 18, 14), W, { p: [0, 0.06, 0], s: [0.95, 1.1, 1], rough: 0.6 }); const beak = geo.lathe([[0.075, 0], [0.066, 0.08], [0.046, 0.19], [0.02, 0.29], [0.001, 0.32]], 16); beak.rotateX(-H - 0.28); d.add('head', beak, W, { p: [0, 0.03, -0.1], rough: 0.6 }); for (const [z, y, r] of [[-0.16, 0.012, 0.072], [-0.25, -0.014, 0.053]]) d.add('head', geo.torus(r, 0.008, 18, 5), L, { p: [0, y, z], r: [-0.28, 0, 0] });
  for (const s of [-1, 1]) d.add('head', geo.cyl(0.054, 0.058, 0.05, 18), B, { p: [s * 0.07, 0.095, -0.13], r: [H, 0, -s * 0.3], metal: 0.85, rough: 0.3 }).add('head', geo.sphere(0.042, 14, 10), G, { p: [s * 0.073, 0.095, -0.15], s: [1, 1, 0.45], glow: 1.3, ao: 0 });
  d.add('head', geo.torus(0.145, 0.014, 24, 6), L, { p: [0, 0.095, 0], r: [H, 0, 0] }).add('head', geo.lathe([[0.001, 0.0], [0.29, -0.015], [0.3, 0.0], [0.28, 0.015], [0.135, 0.03], [0.125, 0.17], [0.105, 0.2], [0.001, 0.205]], 28), K2, { p: [0, 0.165, 0.015], r: [0.1, 0, 0] }).add('head', geo.torus(0.135, 0.018, 24, 6), L, { p: [0, 0.205, 0.018], r: [H + 0.1, 0, 0] }); shroom(d, 'head', [0.1, 0.22, -0.08], [-0.3, 0, -0.5], 0.42, '#b06ae0', 0.4);
  for (const s of ['R', 'L']) d.add('arm' + s, geo.capsule(0.064, 0.2, 10), K, { p: [0, -0.12, 0] }).add('fore' + s, geo.capsule(0.052, 0.12, 10), K, { p: [0, -0.08, 0] }).add('fore' + s, geo.lathe([[0.05, -0.24], [0.055, -0.16], [0.085, -0.12], [0.078, -0.12], [0.001, -0.13]], 14), L, {}).add('fore' + s, geo.sphere(0.052, 12, 8), L, { p: [0, -0.27, 0] });
  armShrooms(d, '#9b4fd6', '#5cf0c0'); for (const y of [-0.09, -0.17]) d.add('foreL', geo.torus(0.066, 0.014, 14, 6), W, { p: [0, y, 0], r: [H, 0.15, 0] });
  // pole with a bubbling flask in a brass ring
  d.add('weapon', geo.cyl(0.016, 0.02, 1.5, 10), '#4a3422', {}).add('weapon', geo.cyl(0.026, 0.026, 0.06, 10), B, { p: [0, 0.71, 0], metal: 0.85, rough: 0.3 }).add('weapon', geo.torus(0.115, 0.013, 26, 7), B, { p: [0, 0.85, 0], metal: 0.85, rough: 0.3 }).add('weapon', geo.sphere(0.078, 16, 12), G, { p: [0, 0.83, 0], glow: 1.1, ao: 0 }).add('weapon', geo.cyl(0.024, 0.03, 0.09, 10), '#d8ffe0', { p: [0, 0.915, 0], glow: 0.4 }).add('weapon', geo.cyl(0.028, 0.022, 0.035, 8), L, { p: [0, 0.97, 0] }); for (let i = 0; i < 2; i++) d.add('weapon', geo.torus(0.028, 0.01, 14, 5), '#d23b2a', { p: [0, 0.55 - i * 0.03, 0], r: [H, 0, 0] });
  return d.done();
}

/** A walking stump: bark, roots for feet, a leafy crown and glowing sap eyes. */
export function stump(): RigDef {
  const d = bones(), B = ['#7a5a3c', '#6a4c31', '#8a6746'], DK = '#3f2b1a', LEAF = ['#5f9a3f', '#7ab84d', '#4b8034'], SAP = '#ffc84a';
  d.add('hips', geo.lathe([[0.001, -0.7], [0.27, -0.7], [0.235, -0.5], [0.2, -0.2], [0.205, 0.05], [0.21, 0.14]], 16), B[1], { vary: 0.15 }).add('torso', geo.lathe([[0.2, -0.02], [0.215, 0.18], [0.24, 0.38], [0.19, 0.52], [0.001, 0.55]], 16), B[1], { vary: 0.15 });
  for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, x = Math.sin(a), z = Math.cos(a), w = (i % 3) * 0.012; rod(d, 'hips', [x * 0.2, 0.12, z * 0.2], [x * (0.215 + w), -0.42, z * (0.215 + w)], 0.034, 0.042, B[i % 3]); rod(d, 'torso', [x * 0.2, -0.02, z * 0.2], [x * 0.222, 0.4, z * 0.222], 0.04, 0.03, B[(i + 1) % 3]); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, x = Math.sin(a), z = Math.cos(a), r = 0.4 + (i % 2) * 0.09; rod(d, 'hips', [x * 0.2, -0.4, z * 0.2], [x * 0.32, -0.68, z * 0.32], 0.05, 0.07, B[i % 3]); rod(d, 'hips', [x * 0.31, -0.67, z * 0.31], [x * r, -0.755, z * r], 0.058, 0.018, B[(i + 1) % 3]); }
  // moss, shelf fungus and a sap heart in a knot hole
  for (let i = 0; i < 12; i++) { const a = i * 2.4; d.add('torso', geo.sphere(0.065, 8, 6), LEAF[i % 3], { p: [Math.sin(a) * 0.2, 0.44 + (i % 3) * 0.03, Math.cos(a) * 0.2], s: [1.2, 0.7, 1.2], vary: 0.25 }); }
  for (const [x, y, s] of [[0.17, -0.2, 1], [0.2, -0.3, 0.8], [-0.17, -0.35, 1.1]]) d.add('hips', geo.sphere(0.09 * s, 14, 8), '#f0a04a', { p: [x, y, -0.19], s: [1, 0.3, 0.9], rough: 0.6 }).add('hips', geo.sphere(0.086 * s, 14, 8), '#fff0d0', { p: [x, y - 0.012, -0.19], s: [1, 0.25, 0.9] });
  d.add('torso', geo.torus(0.068, 0.024, 18, 7), DK, { p: [0, 0.2, -0.245] }).add('torso', geo.sphere(0.058, 14, 10), SAP, { p: [0, 0.2, -0.235], s: [1, 1, 0.5], glow: 1.2, ao: 0 });
  // face carved in the stump, with branch antlers and leaves
  d.add('head', geo.lathe([[0.001, -0.1], [0.12, -0.09], [0.15, 0.0], [0.145, 0.14], [0.165, 0.23], [0.15, 0.25], [0.001, 0.24]], 14), B[2], { vary: 0.15 }); for (const r of [0.05, 0.09, 0.13]) d.add('head', geo.torus(r, 0.007, 20, 5), '#d9b98a', { p: [0, 0.248, 0], r: [H, 0, 0] });
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; if (Math.cos(a) < -0.5) continue; rod(d, 'head', [Math.sin(a) * 0.14, -0.06, Math.cos(a) * 0.14], [Math.sin(a) * 0.158, 0.22, Math.cos(a) * 0.158], 0.028, 0.034, B[i % 3]); }
  for (const s of [-1, 1]) {
    d.add('head', geo.sphere(0.042, 12, 8), DK, { p: [s * 0.065, 0.09, -0.13], s: [1.1, 1, 0.6] }).add('head', geo.sphere(0.026, 12, 8), SAP, { p: [s * 0.063, 0.088, -0.15], glow: 1.7, ao: 0 }).add('head', geo.capsule(0.02, 0.08, 7), B[0], { p: [s * 0.068, 0.143, -0.145], r: [0, 0, H - s * 0.28] });
    rod(d, 'head', [s * 0.1, 0.2, 0.02], [s * 0.21, 0.4, 0.03], 0.03, 0.02, B[1]); rod(d, 'head', [s * 0.21, 0.4, 0.03], [s * 0.18, 0.56, 0.0], 0.02, 0.009, B[0]); rod(d, 'head', [s * 0.21, 0.4, 0.03], [s * 0.35, 0.47, 0.05], 0.018, 0.008, B[0]);
    for (const [x, y, z, k] of [[0.18, 0.57, 0, 1], [0.36, 0.48, 0.05, 0.9], [0.24, 0.45, 0.06, 0.8], [0.15, 0.32, 0.05, 0.7]]) for (let j = 0; j < 5; j++) { const a = j * 1.256; d.add('head', geo.sphere(0.055 * k, 8, 6), LEAF[j % 3], { p: [s * x + Math.cos(a) * 0.05 * k, y + Math.sin(a) * 0.04 * k, z + Math.sin(a * 2) * 0.03], r: [0.4, a, a], s: [1.3, 0.35, 0.8], vary: 0.2 }); }
  }
  rod(d, 'head', [0, 0.08, -0.14], [0, 0.03, -0.27], 0.03, 0.016, B[0]); d.add('head', geo.sphere(0.022, 8, 6), LEAF[1], { p: [0, 0.055, -0.28], s: [1.6, 0.4, 1] }).add('head', geo.capsule(0.013, 0.09, 6), DK, { p: [0, -0.02, -0.148], r: [0, 0, H] }); for (let i = -3; i <= 3; i++) d.add('head', geo.capsule(0.016, 0.13 - Math.abs(i) * 0.025, 6), LEAF[(i + 6) % 3], { p: [i * 0.03, -0.11 + Math.abs(i) * 0.012, -0.125 + Math.abs(i) * 0.01], r: [0.1, 0, i * 0.08], vary: 0.2 });
  for (const s of ['R', 'L']) { rod(d, 'arm' + s, [0, 0.02, 0], [0, -0.26, 0], 0.06, 0.045, B[0]); d.add('arm' + s, geo.sphere(0.055, 10, 8), B[1], { p: [0, -0.26, 0] }); rod(d, 'fore' + s, [0, 0, 0], [0, -0.24, 0], 0.045, 0.052, B[2]); d.add('arm' + s, geo.sphere(0.08, 10, 8), LEAF[0], { p: [0, 0.03, 0], s: [1.1, 0.7, 1.1], vary: 0.2 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; rod(d, 'fore' + s, [Math.sin(a) * 0.03, -0.22, Math.cos(a) * 0.03], [Math.sin(a) * 0.045, -0.33, Math.cos(a) * 0.045], 0.018, 0.009, B[1]); } }
  armShrooms(d, '#ff8a3c', '#ffe27a'); rod(d, 'weapon', [0.02, -0.7, 0], [-0.01, 0, 0], 0.018, 0.026, B[1]); rod(d, 'weapon', [-0.01, 0, 0], [0.015, 0.68, 0], 0.026, 0.024, B[1]); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, x = Math.sin(a), z = Math.cos(a); rod(d, 'weapon', [0.015, 0.66, 0], [0.015 + x * 0.09, 0.78, z * 0.09], 0.018, 0.014, B[0]); rod(d, 'weapon', [0.015 + x * 0.09, 0.78, z * 0.09], [0.015 + x * 0.05, 0.92, z * 0.05], 0.014, 0.006, B[0]); } d.add('weapon', geo.sphere(0.06, 14, 10), SAP, { p: [0.015, 0.8, 0], s: [1, 1.2, 1], glow: 1.5, ao: 0 });
  return d.done();
}

export const HEALER_DESIGNS: Record<string, () => RigDef> = { a: () => healerDef(), b: toadstool, c: birdDoctor, d: stump };
