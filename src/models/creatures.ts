import { BufferAttribute, BufferGeometry, ColorRepresentation, Euler, Vector3 } from 'three';
import { geo, RigDef } from '../core/kit';
import { TAU } from '../core/util';

/* Every creature faces -Z and stands on y = 0. */

const PI = Math.PI;
export const bronze = { metal: 0.9, rough: 0.34, ao: 0.15 }, iron = { metal: 0.9, rough: 0.42, ao: 0.15 };

/* ---------------- Raider: a clattering bone gladiator ---------------- */
export type RaiderKind = 'club' | 'sword' | 'axe';
/** The three ground fighter weapons, held at the fist and pointing forward. */
export function fighterWeapon(d: RigDef, kind: RaiderKind) {
  if (kind === 'club') { d.add('weapon', geo.cyl(0.062, 0.02, 0.62, 10), '#7b5230', { p: [0, 0, -0.27], r: [-PI / 2, 0, 0], vary: 0.14 }); for (let i = 0; i < 10; i++) { const a = i * 2.4, z = -0.36 - (i % 4) * 0.055; d.add('weapon', geo.cone(0.014, 0.06, 5), '#c8ccd2', { p: [Math.cos(a) * 0.065, Math.sin(a) * 0.065, z], r: [0, 0, a - PI / 2], ...iron }); } }
  if (kind === 'sword') d.add('weapon', geo.box(0.07, 0.014, 0.56, 0.006), '#aeb7c0', { p: [0, 0, -0.36], ...iron }).add('weapon', geo.cone(0.05, 0.12, 4), '#c5cdd5', { p: [0, 0, -0.69], r: [-PI / 2, PI / 4, 0], s: [1, 1, 0.2], ...iron }).add('weapon', geo.box(0.16, 0.03, 0.03), '#b57a2f', { p: [0, 0, -0.07], ...bronze }).add('weapon', geo.cyl(0.016, 0.016, 0.15, 8), '#4b2816', { r: [PI / 2, 0, 0] });
  if (kind === 'axe') { d.add('weapon', geo.cyl(0.017, 0.019, 0.72, 8), '#6b4526', { p: [0, 0, -0.22], r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) d.add('weapon', geo.cyl(0.13, 0.13, 0.018, 18), '#aeb7c0', { p: [0, s * 0.075, -0.5], r: [0, 0, PI / 2], s: [1, 0.62, 1], ...iron }); d.add('weapon', geo.box(0.05, 0.09, 0.07), '#b57a2f', { p: [0, 0, -0.5], ...bronze }); }
}
export function raiderDef(kind: RaiderKind): RigDef {
  const d = new RigDef(), B = '#e9dcc0', cloth = { club: '#a8322a', sword: '#2d5f8a', axe: '#4e7a35' }[kind];
  d.bone('hips', null, 0, 0.92, 0).bone('torso', 'hips', 0, 0.1, 0).bone('head', 'torso', 0, 0.56, 0)
    .bone('armR', 'torso', 0.23, 0.42, 0).bone('foreR', 'armR', 0, -0.29, 0).bone('weapon', 'foreR', 0, -0.29, 0)
    .bone('armL', 'torso', -0.23, 0.42, 0).bone('foreL', 'armL', 0, -0.29, 0)
    .bone('legR', 'hips', 0.1, -0.04, 0).bone('shinR', 'legR', 0, -0.42, 0).bone('legL', 'hips', -0.1, -0.04, 0).bone('shinL', 'legL', 0, -0.42, 0);
  const bone = (n: string, l: number, r = 0.026) => d.add(n, geo.capsule(r, l - 0.07), B, { p: [0, -l / 2, 0] }).add(n, geo.sphere(r * 1.65, 10, 8), B, { p: [0, -0.01, 0] }).add(n, geo.sphere(r * 1.5, 10, 8), B, { p: [0, -l + 0.02, 0] });
  // pelvis, belt and cloth
  d.add('hips', geo.sphere(0.13, 14, 8), B, { s: [1.15, 0.62, 0.8] }).add('hips', geo.cyl(0.155, 0.165, 0.075, 16), '#5b321b', { p: [0, 0.03, 0], s: [1, 1, 0.82] })
    .add('hips', geo.sphere(0.045), '#c99a3e', { p: [0, 0.03, -0.135], s: [1, 1, 0.5], ...bronze });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; d.add('hips', geo.box(0.092, 0.3, 0.014, 0.005), i % 2 ? cloth : '#6a3c20', { p: [Math.sin(a) * 0.165, -0.13, Math.cos(a) * 0.14], r: [-0.16 * Math.cos(a), a, 0.16 * Math.sin(a)], vary: 0.1 }); }
  // spine and ribs
  for (let i = 0; i < 5; i++) d.add('torso', geo.sphere(0.038, 8, 6), B, { p: [0, i * 0.085, 0.045], s: [1.1, 0.8, 1] });
  for (let i = 0; i < 5; i++) { const w = [0.12, 0.15, 0.168, 0.165, 0.13][i]; d.add('torso', geo.torus(w, 0.016, 20, 6), B, { p: [0, 0.12 + i * 0.066, -0.01], r: [PI / 2 - 0.16, 0, 0], s: [1, 0.76, 1.15] }); }
  d.add('torso', geo.box(0.05, 0.25, 0.022), B, { p: [0, 0.29, -0.135], r: [0.12, 0, 0] }).add('torso', geo.sphere(0.075, 12, 8), kind === 'club' ? '#ff5a2a' : kind === 'sword' ? '#4db8ff' : '#8dff5a', { p: [0, 0.27, -0.01], glow: 0.9, ao: 0 })
    .add('torso', geo.capsule(0.022, 0.36), B, { p: [0, 0.43, -0.02], r: [0, 0, PI / 2] }).add('torso', geo.capsule(0.03, 0.06), B, { p: [0, 0.49, 0.01] })
    .add('torso', geo.box(0.06, 0.62, 0.012, 0.004), '#5b321b', { p: [0, 0.22, -0.158], r: [0.05, 0, 0.62] });
  // skull and helmet
  d.add('head', geo.sphere(0.118, 18, 14), B, { p: [0, 0.12, 0], s: [0.94, 1.02, 1.08] }).add('head', geo.box(0.115, 0.07, 0.11, 0.025), B, { p: [0, 0.03, -0.055] }).add('head', geo.box(0.1, 0.03, 0.09, 0.012), B, { p: [0, -0.022, -0.05], r: [0.18, 0, 0] });
  for (const s of [-1, 1]) d.add('head', geo.sphere(0.034, 12, 8), '#1a0f0a', { p: [s * 0.045, 0.115, -0.103], s: [1, 1.1, 0.6] }).add('head', geo.sphere(0.0135, 8, 6), '#ffb13a', { p: [s * 0.045, 0.113, -0.122], glow: 2.2, ao: 0 });
  d.add('head', geo.cone(0.018, 0.035, 4), '#1a0f0a', { p: [0, 0.07, -0.118], r: [0.2, 0, 0], s: [1, 1, 0.4] });
  for (let i = -2; i <= 2; i++) d.add('head', geo.box(0.015, 0.024, 0.012, 0.003), '#fff6e0', { p: [i * 0.019, 0.004, -0.109 + Math.abs(i) * 0.004], ao: 0 });
  d.add('head', geo.dome(0.142, 0.52, 22, 10), '#b57a2f', { p: [0, 0.13, 0.008], s: [0.97, 1.03, 1.08], ...bronze }).add('head', geo.torus(0.142, 0.013, 26, 6), '#d9a348', { p: [0, 0.128, 0.008], r: [PI / 2, 0, 0], s: [0.97, 1.08, 1], ...bronze }).add('head', geo.box(0.022, 0.1, 0.014, 0.005), '#d9a348', { p: [0, 0.1, -0.148], ...bronze });
  for (const s of [-1, 1]) d.add('head', geo.box(0.012, 0.14, 0.085, 0.006), '#b57a2f', { p: [s * 0.128, 0.05, -0.035], r: [0, s * 0.15, 0], ...bronze });
  for (let i = 0; i < 11; i++) { const a = -0.6 + (i / 10) * 2.7; d.add('head', geo.box(0.032, 0.09, 0.05, 0.008), cloth, { p: [0, 0.13 + Math.cos(a) * 0.185, 0.008 + Math.sin(a) * 0.195], r: [a, 0, 0], vary: 0.18 }); }
  // arms and legs
  for (const s of ['R', 'L']) {
    bone('arm' + s, 0.29); bone('fore' + s, 0.29, 0.023); bone('leg' + s, 0.42, 0.032); bone('shin' + s, 0.42, 0.027);
    d.add('fore' + s, geo.sphere(0.042, 10, 8), B, { p: [0, -0.3, 0], s: [0.8, 1.1, 1] }).add('shin' + s, geo.box(0.075, 0.045, 0.19, 0.018), '#5b321b', { p: [0, -0.435, -0.045] })
      .add('shin' + s, geo.cyl(0.05, 0.042, 0.25, 12), '#b57a2f', { p: [0, -0.19, -0.008], ...bronze }).add('leg' + s, geo.sphere(0.05, 10, 8), '#d9a348', { p: [0, -0.42, -0.02], ...bronze });
  }
  d.add('armR', geo.dome(0.1, 0.5, 16, 7), '#b57a2f', { p: [0.015, 0, 0], r: [0, 0, -0.45], ...bronze }).add('armR', geo.dome(0.085, 0.5, 16, 7), '#d9a348', { p: [0.035, -0.045, 0], r: [0, 0, -0.6], ...bronze }).add('foreL', geo.cyl(0.045, 0.036, 0.17, 12), '#5b321b', { p: [0, -0.16, 0] });
  fighterWeapon(d, kind);
  return d.done();
}

/* ---------------- Brute: horned hammer-swinger ---------------- */
export function bruteDef(): RigDef {
  const d = new RigDef(), S = '#8a4a35', S2 = '#a86248', F = '#3a2119';
  d.bone('hips', null, 0, 1.0, 0).bone('torso', 'hips', 0, 0.12, 0).bone('head', 'torso', 0, 0.72, -0.2)
    .bone('armR', 'torso', 0.48, 0.52, 0).bone('foreR', 'armR', 0.03, -0.42, 0).bone('weapon', 'foreR', 0, -0.44, 0).bone('armL', 'torso', -0.48, 0.52, 0).bone('foreL', 'armL', -0.03, -0.42, 0)
    .bone('legR', 'hips', 0.2, -0.05, 0).bone('shinR', 'legR', 0, -0.45, 0).bone('legL', 'hips', -0.2, -0.05, 0).bone('shinL', 'legL', 0, -0.45, 0);
  d.add('hips', geo.sphere(0.3, 18, 12), S, { s: [1.05, 0.75, 0.85] }).add('hips', geo.cyl(0.315, 0.33, 0.13, 20), '#4a2817', { p: [0, 0.05, 0], s: [1, 1, 0.86] }).add('hips', geo.cyl(0.12, 0.12, 0.05, 20), '#d9a348', { p: [0, 0.05, -0.28], r: [PI / 2, 0, 0], ...bronze });
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; d.add('hips', geo.box(0.17, 0.38, 0.02, 0.008), i % 2 ? '#7d2a20' : '#4a2817', { p: [Math.sin(a) * 0.32, -0.17, Math.cos(a) * 0.275], r: [-0.14 * Math.cos(a), a, 0.14 * Math.sin(a)], vary: 0.12 }); }
  d.add('torso', geo.sphere(0.36, 22, 16), S, { p: [0, 0.2, 0.0], s: [1, 0.95, 0.85] }).add('torso', geo.sphere(0.44, 24, 16), S, { p: [0, 0.46, 0.04], s: [1.12, 0.74, 0.82] }).add('torso', geo.sphere(0.27, 18, 12), F, { p: [0, 0.7, 0.13], s: [1.35, 0.8, 1], vary: 0.25 });
  for (const s of [-1, 1]) d.add('torso', geo.sphere(0.2, 16, 12), S2, { p: [s * 0.19, 0.48, -0.24], s: [1.05, 0.78, 0.55] });
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) d.add('torso', geo.sphere(0.085, 12, 8), S2, { p: [s * 0.085, 0.28 - r * 0.115, -0.285 + r * 0.012], s: [1, 0.72, 0.5] });
  d.add('torso', geo.torus(0.45, 0.035, 26, 8), '#4a2817', { p: [0, 0.42, 0.02], r: [0, 0.0, 0.72], s: [0.62, 1.02, 0.85] });
  // bull head
  d.add('head', geo.sphere(0.2, 18, 14), F, { p: [0, 0.03, 0.02], s: [1, 1.02, 1], vary: 0.2 }).add('head', geo.box(0.2, 0.18, 0.26, 0.07, 4), S, { p: [0, -0.05, -0.18], r: [0.2, 0, 0] }).add('head', geo.sphere(0.115, 16, 10), S2, { p: [0, -0.09, -0.31], s: [1.05, 0.8, 0.7] })
    .add('head', geo.torus(0.045, 0.011, 18, 8), '#e5b04e', { p: [0, -0.155, -0.375], ...bronze }).add('head', geo.box(0.17, 0.035, 0.17, 0.015), '#5e2f22', { p: [0, -0.175, -0.21], r: [0.25, 0, 0] });
  for (const s of [-1, 1]) {
    d.add('head', geo.sphere(0.022, 8, 6), '#1a0a06', { p: [s * 0.045, -0.075, -0.385] }).add('head', geo.sphere(0.034, 12, 8), '#ff4a1c', { p: [s * 0.105, 0.045, -0.19], glow: 2, ao: 0 }).add('head', geo.box(0.11, 0.035, 0.05, 0.012), F, { p: [s * 0.1, 0.09, -0.19], r: [0, 0, s * 0.42] })
      .add('head', geo.sphere(0.07, 10, 8), S2, { p: [s * 0.25, 0.03, 0.02], s: [1.3, 0.5, 0.35], r: [0, 0, s * 0.2] }).add('head', geo.cone(0.02, 0.07, 6), '#fff2d8', { p: [s * 0.065, -0.135, -0.3] });
    let x = 0.15, y = 0.13, a = 0.2; for (let i = 0; i < 7; i++) { const l = 0.075, r = 0.05 - i * 0.0066; a += 0.2; const dx = Math.cos(a) * l, dy = Math.sin(a) * l; d.add('head', geo.capsule(r, l * 0.8, 10), i > 4 ? '#fff4dc' : i % 2 ? '#cdb58a' : '#dcc79c', { p: [s * (x + dx / 2), y + dy / 2, 0], r: [0, 0, s * (a - PI / 2)], rough: 0.4, ao: 0 }); x += dx; y += dy; }
  }
  for (const s of ['R', 'L']) {
    const m = s === 'R' ? 1 : -1;
    d.add('arm' + s, geo.sphere(0.2, 16, 12), S, { p: [0.01 * m, 0, 0], s: [1, 1, 0.95] }).add('arm' + s, geo.capsule(0.14, 0.24, 14), S, { p: [0.02 * m, -0.21, 0] }).add('fore' + s, geo.capsule(0.12, 0.26, 14), S2, { p: [0, -0.2, 0] }).add('fore' + s, geo.cyl(0.145, 0.12, 0.2, 16), '#7f858c', { p: [0, -0.21, 0], ...iron }).add('fore' + s, geo.sphere(0.125, 14, 10), S2, { p: [0, -0.44, 0], s: [0.9, 1, 1.05] });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; d.add('fore' + s, geo.cone(0.025, 0.08, 6), '#c8ccd2', { p: [Math.cos(a) * 0.15, -0.2, Math.sin(a) * 0.15], r: [Math.sin(a) * PI / 2, 0, -Math.cos(a) * PI / 2], ...iron }); }
    d.add('leg' + s, geo.capsule(0.155, 0.28, 14), S, { p: [0, -0.2, 0] }).add('shin' + s, geo.capsule(0.105, 0.26, 12), F, { p: [0, -0.2, 0.02], vary: 0.2 }).add('shin' + s, geo.cyl(0.1, 0.145, 0.13, 14), '#1e1512', { p: [0, -0.435, -0.02], rough: 0.4 });
  }
  d.add('armR', geo.dome(0.25, 0.5, 20, 8), '#7f858c', { p: [0.02, 0.01, 0], r: [0, 0, -0.35], ...iron }); for (let i = 0; i < 3; i++) d.add('armR', geo.cone(0.035, 0.13, 8), '#c8ccd2', { p: [0.08 + i * 0.075, 0.27 - i * 0.075, 0], r: [0, 0, -0.35 - i * 0.4], ...iron });
  d.add('weapon', geo.cyl(0.03, 0.034, 1.15, 10), '#6b4526', { p: [0, 0, -0.32], r: [PI / 2, 0, 0], vary: 0.1 }).add('weapon', geo.box(0.26, 0.5, 0.27, 0.03), '#8b8f96', { p: [0, 0, -0.86], rough: 0.8, vary: 0.12 }).add('weapon', geo.box(0.28, 0.07, 0.29, 0.02), '#b57a2f', { p: [0, 0.17, -0.86], ...bronze }).add('weapon', geo.box(0.28, 0.07, 0.29, 0.02), '#b57a2f', { p: [0, -0.17, -0.86], ...bronze });
  return d.done();
}

/* ---------------- Healer: a robed shaman with a mushroom growing on its arm ---------------- */
export function shroom(d: RigDef, bone: string, p: [number, number, number], r: [number, number, number], s: number, cap: ColorRepresentation, glow = 0.35) {
  // Built pointing along local +Y, then tilted. Parts share one origin so the tilt stays consistent.
  const at = (y: number, x = 0, z = 0): [number, number, number] => { const v = new Vector3(x, y, z).multiplyScalar(s).applyEuler(new Euler(...r)); return [p[0] + v.x, p[1] + v.y, p[2] + v.z]; };
  d.add(bone, geo.lathe([[0.001, 0], [0.05, 0], [0.036, 0.08], [0.032, 0.17], [0.04, 0.2]], 14), '#f2e6cf', { p: at(0), r, s }).add(bone, geo.lathe([[0.001, 0.3], [0.06, 0.295], [0.12, 0.27], [0.165, 0.225], [0.182, 0.18], [0.17, 0.165], [0.1, 0.178], [0.001, 0.185]], 22), cap, { p: at(0), r, s, glow, rough: 0.35, ao: 0.1 });
  for (let i = 0; i < 7; i++) { const a = i * 2.4, rr = i === 0 ? 0 : 0.075 + (i % 3) * 0.03, y = 0.3 - rr * rr * 4.2; d.add(bone, geo.sphere(0.02 + (i % 2) * 0.007, 8, 6), '#fff8e6', { p: at(y, Math.cos(a) * rr, Math.sin(a) * rr), s, glow: glow * 0.8, ao: 0 }); }
}
export function healerDef(): RigDef {
  const d = new RigDef(), R = '#2f6b58', R2 = '#234f45', skin = '#9db58a';
  d.bone('hips', null, 0, 0.78, 0).bone('torso', 'hips', 0, 0.08, 0).bone('head', 'torso', 0, 0.56, -0.13).bone('armR', 'torso', 0.22, 0.42, -0.02).bone('foreR', 'armR', 0, -0.26, 0).bone('weapon', 'foreR', 0, -0.27, 0).bone('armL', 'torso', -0.22, 0.42, -0.02).bone('foreL', 'armL', 0, -0.26, 0);
  d.add('hips', geo.lathe([[0.36, -0.77], [0.33, -0.72], [0.27, -0.45], [0.215, -0.15], [0.19, 0.1], [0.2, 0.14]], 22), R, { vary: 0.1 }).add('hips', geo.torus(0.355, 0.022, 26, 6), '#d8b45a', { p: [0, -0.74, 0], r: [PI / 2, 0, 0] }).add('hips', geo.torus(0.2, 0.026, 22, 6), '#c9a35a', { p: [0, 0.06, 0], r: [PI / 2, 0, 0] });
  for (let i = 0; i < 3; i++) d.add('hips', geo.sphere(0.045, 10, 8), ['#8f5a2e', '#5b7d3a', '#a94f3c'][i], { p: [-0.13 + i * 0.13, -0.03, -0.2] });
  d.add('torso', geo.lathe([[0.2, -0.02], [0.22, 0.15], [0.235, 0.32], [0.19, 0.46], [0.09, 0.54], [0.001, 0.56]], 20), R, { r: [-0.13, 0, 0], vary: 0.1 }).add('torso', geo.torus(0.17, 0.055, 20, 8), '#5d8c3f', { p: [0, 0.46, -0.05], r: [PI / 2 - 0.2, 0, 0], vary: 0.25 });
  d.add('head', geo.sphere(0.13, 16, 12), skin, { p: [0, 0.06, -0.015], s: [0.95, 1.08, 1] }).add('head', geo.cone(0.03, 0.13, 8), '#8aa676', { p: [0, 0.035, -0.16], r: [-PI / 2 - 0.35, 0, 0] })
    .add('head', geo.lathe([[0.175, -0.1], [0.185, 0.02], [0.17, 0.14], [0.11, 0.25], [0.045, 0.36], [0.001, 0.42]], 20), R2, { p: [0, 0, 0.045], r: [0.3, 0, 0], vary: 0.08 });
  for (const s of [-1, 1]) d.add('head', geo.sphere(0.027, 10, 8), '#c9ff7a', { p: [s * 0.05, 0.08, -0.123], glow: 1.6, ao: 0 }).add('head', geo.box(0.07, 0.02, 0.03, 0.008), '#dfe6cf', { p: [s * 0.053, 0.118, -0.125], r: [0, 0, -s * 0.25] });
  for (let i = 0; i < 7; i++) d.add('head', geo.capsule(0.02, 0.16 - Math.abs(i - 3) * 0.03, 6), '#e6ead6', { p: [(i - 3) * 0.026, -0.11 + Math.abs(i - 3) * 0.018, -0.115 + Math.abs(i - 3) * 0.012], r: [0.15, 0, (i - 3) * 0.1], vary: 0.15 });
  for (const s of ['R', 'L']) d.add('arm' + s, geo.capsule(0.062, 0.2, 10), R, { p: [0, -0.12, 0] }).add('fore' + s, geo.lathe([[0.05, 0.03], [0.065, -0.08], [0.105, -0.2], [0.09, -0.2], [0.001, -0.15]], 14), R2, {}).add('fore' + s, geo.capsule(0.03, 0.1, 8), skin, { p: [0, -0.2, 0] }).add('fore' + s, geo.sphere(0.045, 10, 8), skin, { p: [0, -0.275, 0] });
  // The big one grows out of the left forearm, with a cluster around it.
  shroom(d, 'foreL', [-0.045, -0.13, 0], [0, 0, PI / 2 - 0.35], 1.25, '#e23b3b', 0.45); shroom(d, 'foreL', [-0.03, -0.04, -0.03], [0, 0, PI / 2 + 0.2], 0.5, '#ff8a3c', 0.5); shroom(d, 'armL', [-0.045, -0.1, 0.02], [0, 0, PI / 2 - 0.6], 0.62, '#e23b3b'); shroom(d, 'armL', [-0.03, 0.03, 0], [0, 0, 0.55], 0.42, '#ff8a3c');
  d.add('foreL', geo.torus(0.07, 0.022, 14, 6), '#5d8c3f', { p: [0, -0.13, 0], r: [PI / 2, 0, 0], vary: 0.25 });
  d.add('weapon', geo.cyl(0.018, 0.024, 1.5, 8), '#6d4a2c', { p: [0, 0.0, 0], vary: 0.15 }); for (let i = 0; i < 9; i++) { const a = i * 0.62; d.add('weapon', geo.sphere(0.024 - i * 0.0012, 8, 6), '#6d4a2c', { p: [Math.sin(a) * 0.085, 0.76 + (1 - Math.cos(a)) * 0.075, 0] }); }
  d.add('weapon', geo.sphere(0.052, 14, 10), '#7dff8e', { p: [0.005, 0.83, 0], glow: 1.8, ao: 0 });
  return d.done();
}

/* ---------------- Sky beast: a balsa barrel under Da Vinci's aerial screw ---------------- */
export function helicoid(turns: number, h: number, r0: number, r1: number, inner = 0.02, seg = 60): BufferGeometry {
  const p: number[] = [], at = (t: number, k: number) => { const a = t * turns * TAU, r = k ? r0 + (r1 - r0) * t : inner; return [Math.cos(a) * r, t * h - (k ? 0.03 : 0), Math.sin(a) * r]; };
  for (let i = 0; i < seg; i++) { const a = at(i / seg, 0), b = at(i / seg, 1), c = at((i + 1) / seg, 0), e = at((i + 1) / seg, 1); p.push(...a, ...c, ...b, ...c, ...e, ...b); p.push(...a, ...b, ...c, ...c, ...b, ...e); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g;
}
export function skyDef(): RigDef {
  const d = new RigDef(), W = ['#e3c48c', '#d8b577', '#ecd3a1', '#cfa968'], D = '#8a5f33';
  d.bone('body', null, 0, 0, 0).bone('screw', 'body', 0, 0.4, 0).bone('nose', 'body', 0, -0.04, -0.33).bone('jaw', 'nose', 0, -0.05, 0).bone('tail', 'body', 0, 0.02, 0.4).bone('finL', 'body', -0.36, 0, 0.02).bone('finR', 'body', 0.36, 0, 0.02);
  // barrel of bamboo staves
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, x = Math.sin(a), z = Math.cos(a);
    d.add('body', geo.capsule(0.055, 0.3, 8), W[i % 4], { p: [x * 0.315, 0, z * 0.315], rough: 0.6 }).add('body', geo.capsule(0.05, 0.14, 8), W[(i + 1) % 4], { p: [x * 0.265, 0.245, z * 0.265], r: [-0.55 * z, 0, 0.55 * x], rough: 0.6 }).add('body', geo.capsule(0.05, 0.14, 8), W[(i + 2) % 4], { p: [x * 0.265, -0.245, z * 0.265], r: [0.55 * z, 0, -0.55 * x], rough: 0.6 });
  }
  for (const [y, r] of [[0.13, 0.368], [-0.13, 0.368], [0.31, 0.262], [-0.31, 0.262]]) d.add('body', geo.torus(r, 0.02, 30, 6), D, { p: [0, y, 0], r: [PI / 2, 0, 0], vary: 0.14 });
  d.add('body', geo.cyl(0.24, 0.24, 0.03, 20), '#c79a5c', { p: [0, 0.33, 0] }).add('body', geo.cyl(0.24, 0.24, 0.03, 20), '#c79a5c', { p: [0, -0.33, 0] });
  // rope lashings and skids
  for (const s of [-1, 1]) { d.add('body', geo.cyl(0.017, 0.017, 0.78, 8), D, { p: [s * 0.24, -0.52, 0], r: [PI / 2, 0, 0] }); for (const z of [-0.2, 0.2]) d.add('body', geo.cyl(0.014, 0.014, 0.28, 6), '#c79a5c', { p: [s * 0.2, -0.41, z], r: [0, 0, s * 0.3] }).add('body', geo.torus(0.024, 0.009, 10, 6), '#f1e4c4', { p: [s * 0.24, -0.52, z], r: [0, PI / 2 * 0, 0] }); }
  // face
  for (const s of [-1, 1]) d.add('body', geo.cyl(0.105, 0.115, 0.07, 20), D, { p: [s * 0.135, 0.12, -0.36], r: [PI / 2, 0, -s * 0.0] }).add('body', geo.sphere(0.092, 16, 12), '#fff7e2', { p: [s * 0.135, 0.12, -0.375], s: [1, 1, 0.6], rough: 0.3, ao: 0 }).add('body', geo.sphere(0.04, 12, 8), '#2a1608', { p: [s * 0.122, 0.105, -0.43], s: [1, 1, 0.45], rough: 0.2, ao: 0 }).add('body', geo.box(0.2, 0.035, 0.06, 0.012), '#6b4522', { p: [s * 0.135, 0.225, -0.4], r: [0, 0, s * 0.4] });
  d.add('nose', geo.cyl(0.05, 0.085, 0.2, 14), '#c79a5c', { p: [0, 0, -0.12], r: [-PI / 2, 0, 0] }).add('nose', geo.torus(0.052, 0.014, 18, 6), D, { p: [0, 0, -0.22] }).add('nose', geo.cyl(0.036, 0.036, 0.01, 14), '#160c05', { p: [0, 0, -0.222], r: [PI / 2, 0, 0] });
  d.add('jaw', geo.box(0.26, 0.05, 0.1, 0.02), D, { p: [0, -0.1, -0.03] }); for (let i = -2; i <= 2; i++) d.add('jaw', geo.cone(0.02, 0.055, 4), '#fff1d0', { p: [i * 0.05, -0.055, -0.065] });
  // canvas side fins and tail
  for (const [b, s] of [['finL', -1], ['finR', 1]] as const) { for (let i = 0; i < 4; i++) { const a = -0.5 + i * 0.36; d.add(b, geo.cyl(0.009, 0.012, 0.46, 6), D, { p: [s * 0.23 * Math.cos(a * 0.5), -0.02, Math.sin(a) * 0.23], r: [PI / 2, 0, 0].map((v, k) => (k === 1 ? 0 : v)) as any, s: 1 }); }
    d.add(b, geo.box(0.4, 0.012, 0.34, 0.004), '#f3e6c6', { p: [s * 0.22, 0, 0.02], r: [0, s * 0.15, 0], vary: 0.06 }).add(b, geo.cyl(0.014, 0.014, 0.44, 6), D, { p: [s * 0.22, 0.005, -0.16], r: [0, 0, PI / 2] }); }
  d.add('tail', geo.cyl(0.018, 0.024, 0.42, 8), D, { p: [0, 0, 0.12], r: [PI / 2, 0, 0] }).add('tail', geo.box(0.012, 0.34, 0.26, 0.004), '#f3e6c6', { p: [0, 0.06, 0.34] }).add('tail', geo.box(0.36, 0.012, 0.2, 0.004), '#f3e6c6', { p: [0, 0, 0.36] }).add('tail', geo.cyl(0.011, 0.011, 0.36, 6), D, { p: [0, 0.06, 0.22] });
  // the aerial screw: linen spiral on a mast with spars
  d.add('screw', geo.cyl(0.02, 0.028, 0.92, 8), D, { p: [0, 0.42, 0] }).add('screw', geo.cyl(0.1, 0.12, 0.06, 14), '#a3753f', { p: [0, 0, 0] }).add('screw', helicoid(1.75, 0.66, 0.74, 0.36), '#fbf0d4', { p: [0, 0.12, 0], vary: 0.04, ao: 0.1, rough: 0.95 });
  for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * 1.75 * TAU, r = 0.74 + (0.36 - 0.74) * t; d.add('screw', geo.cyl(0.006, 0.01, r, 5), D, { p: [Math.cos(a) * r / 2, 0.105 + t * 0.66, Math.sin(a) * r / 2], r: [0, -a, PI / 2] }); }
  for (let i = 0; i < 44; i++) { const t = (i + 0.5) / 44, a = t * 1.75 * TAU, r = 0.74 + (0.36 - 0.74) * t; d.add('screw', geo.cyl(0.009, 0.009, (1.75 * TAU * r) / 44 + 0.02, 5), '#c79a5c', { p: [Math.cos(a) * r, 0.09 + t * 0.66, Math.sin(a) * r], r: [PI / 2, 0, a] }); }
  d.add('screw', geo.sphere(0.035, 10, 8), '#d23b2a', { p: [0, 0.89, 0] });
  return d.done();
}

/* ---------------- Rolling porcelain toilet with a laser-eyed head ---------------- */
export function toiletDef(king = false): RigDef {
  const d = new RigDef(), P = king ? '#ffc93f' : '#fbfaf6', P2 = king ? '#e8a723' : '#eceef0', po = king ? { metal: 0.95, rough: 0.2, ao: 0.12, vary: 0.01 } : { rough: 0.1, ao: 0.12, vary: 0.008 }, chrome = { metal: 1, rough: 0.16, ao: 0.1 }, skin = '#f0b48c';
  d.bone('base', null, 0, 0.16, 0).bone('lid', 'base', 0, 0.56, 0.2).bone('neck', 'base', 0, 0.2, -0.08).bone('head', 'neck', 0, 0.24, 0).bone('jaw', 'head', 0, 0.045, -0.02).bone('handle', 'base', -0.24, 0.92, 0.27);
  const W: [string, number, number][] = [['wFL', -0.2, -0.26], ['wFR', 0.2, -0.26], ['wBL', -0.2, 0.26], ['wBR', 0.2, 0.26]]; for (const [n, x, z] of W) d.bone(n, 'base', x, -0.09, z);
  d.add('base', geo.lathe([[0.001, 0], [0.2, 0], [0.205, 0.04], [0.15, 0.1], [0.135, 0.18], [0.19, 0.3], [0.27, 0.42], [0.285, 0.5], [0.275, 0.535], [0.225, 0.54], [0.205, 0.5], [0.17, 0.4], [0.08, 0.32]], 32), P, { p: [0, 0, -0.06], s: [0.95, 1, 1.18], ...po });
  d.add('base', geo.lathe([[0.2, 0.5], [0.16, 0.38], [0.001, 0.36]], 24), king ? '#8c5a10' : '#6db7d6', { p: [0, 0, -0.06], s: [0.95, 1, 1.18], rough: 0.08 });
  d.add('base', geo.box(0.26, 0.42, 0.24, 0.06, 4), P, { p: [0, 0.21, 0.2], ...po }).add('base', geo.box(0.56, 0.46, 0.22, 0.045, 4), P, { p: [0, 0.76, 0.35], ...po }).add('base', geo.box(0.6, 0.055, 0.26, 0.025, 4), P2, { p: [0, 1.01, 0.35], ...po }).add('base', geo.cyl(0.035, 0.035, 0.025, 16), '#d9dde2', { p: [0, 1.045, 0.35], ...chrome });
  d.add('base', geo.torus(0.24, 0.034, 32, 10), king ? '#7a1f3d' : '#fdfdfb', { p: [0, 0.555, -0.06], r: [PI / 2, 0, 0], s: [0.98, 1.2, 0.7], ...(king ? { rough: 0.7 } : po) });
  d.add('base', geo.box(0.46, 0.035, 0.6, 0.015), '#a9b0b8', { p: [0, -0.015, 0], ...chrome });
  d.add('handle', geo.capsule(0.014, 0.09, 8), '#d9dde2', { p: [-0.02, 0, -0.045], r: [PI / 2 - 0.3, 0, 0.3], ...chrome }).add('handle', geo.sphere(0.022, 10, 8), '#d9dde2', { ...chrome });
  // lid closes flat over the seat; it hinges at the back
  d.add('lid', geo.cyl(0.262, 0.268, 0.032, 32), P, { p: [0, 0.034, -0.262], s: [1, 1, 1.17], ...po }).add('lid', geo.sphere(0.25, 28, 8), P, { p: [0, 0.045, -0.262], s: [0.98, 0.1, 1.14], ...po }).add('lid', geo.cyl(0.02, 0.02, 0.3, 10), '#d9dde2', { p: [0, 0.02, 0.02], r: [0, 0, PI / 2], ...chrome });
  if (king) { d.add('base', geo.sphere(0.06, 14, 10), '#e0264a', { p: [0, 0.8, 0.235], s: [1, 1, 0.5], glow: 0.4, rough: 0.1 }); for (const s of [-1, 1]) d.add('base', geo.sphere(0.045, 12, 8), '#3a7bff', { p: [s * 0.17, 0.8, 0.235], s: [1, 1, 0.5], glow: 0.4, rough: 0.1 }).add('base', geo.cone(0.04, 0.16, 8), '#ffc93f', { p: [s * 0.24, 1.1, 0.35], ...po }).add('base', geo.sphere(0.035, 10, 8), '#ffc93f', { p: [s * 0.24, 1.19, 0.35], ...po }); }
  // wheels
  for (const [n] of W) { d.add(n, geo.cyl(0.07, 0.07, 0.04, 18), '#2b2b30', { r: [0, 0, PI / 2], rough: 0.6 }).add(n, geo.cyl(0.038, 0.038, 0.05, 12), '#c99a3e', { r: [0, 0, PI / 2], ...bronze }); for (let i = 0; i < 4; i++) { const a = i * PI / 2; d.add(n, geo.box(0.046, 0.018, 0.018, 0.004), '#fff', { p: [0, Math.cos(a) * 0.05, Math.sin(a) * 0.05], ao: 0 }); } }
  for (const [, x, z] of W) d.add('base', geo.box(0.02, 0.1, 0.05, 0.006), '#a9b0b8', { p: [x + 0.036, -0.06, z], ...chrome }).add('base', geo.box(0.02, 0.1, 0.05, 0.006), '#a9b0b8', { p: [x - 0.036, -0.06, z], ...chrome });
  // the head: bald, moustached and furious
  d.add('neck', geo.cyl(0.062, 0.075, 0.34, 14), skin, { p: [0, 0.07, 0] }).add('neck', geo.torus(0.085, 0.025, 20, 8), king ? '#fff' : '#d23b2a', { p: [0, 0.13, 0], r: [PI / 2, 0, 0] });
  d.add('head', geo.sphere(0.155, 24, 18), skin, { p: [0, 0.15, 0], s: [0.94, 1.12, 1], rough: 0.45, ao: 0.08 }).add('head', geo.sphere(0.045, 14, 10), '#f39a7a', { p: [0, 0.12, -0.165], s: [1, 0.95, 1.1], rough: 0.45 });
  for (const s of [-1, 1]) d.add('head', geo.sphere(0.047, 16, 12), '#ffffff', { p: [s * 0.058, 0.18, -0.122], rough: 0.12, ao: 0 }).add('head', geo.sphere(0.022, 12, 8), '#ff2418', { p: [s * 0.056, 0.178, -0.158], s: [1, 1, 0.6], glow: 1.3, ao: 0 }).add('head', geo.capsule(0.017, 0.065, 8), '#3b2415', { p: [s * 0.062, 0.243, -0.137], r: [0, 0, PI / 2 + s * 0.42] })
    .add('head', geo.sphere(0.038, 10, 8), skin, { p: [s * 0.15, 0.14, 0.01], s: [0.5, 1, 0.8] }).add('head', geo.capsule(0.022, 0.075, 8), '#3b2415', { p: [s * 0.045, 0.078, -0.152], r: [0, 0, PI / 2 - s * 0.35] }).add('head', geo.sphere(0.028, 10, 8), '#f3957a', { p: [s * 0.09, 0.115, -0.115], s: [1, 0.8, 0.5] });
  d.add('head', geo.box(0.085, 0.03, 0.03, 0.01), '#4a1010', { p: [0, 0.045, -0.128] }).add('jaw', geo.sphere(0.075, 14, 10), skin, { p: [0, -0.012, -0.075], s: [1, 0.6, 0.85] });
  if (king) { d.add('head', geo.cyl(0.13, 0.12, 0.07, 20, true), '#ffc93f', { p: [0, 0.31, 0], ...po }).add('head', geo.cyl(0.125, 0.115, 0.07, 20), '#7a1f3d', { p: [0, 0.3, 0] }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; d.add('head', geo.cone(0.032, 0.09, 6), '#ffc93f', { p: [Math.sin(a) * 0.125, 0.385, Math.cos(a) * 0.125], ...po }).add('head', geo.sphere(0.015, 8, 6), i % 2 ? '#e0264a' : '#3a7bff', { p: [Math.sin(a) * 0.13, 0.31, Math.cos(a) * 0.13], glow: 0.6 }); } }
  else for (let i = 0; i < 3; i++) d.add('head', geo.capsule(0.005, 0.06, 5), '#3b2415', { p: [(i - 1) * 0.022, 0.34, 0], r: [0.2, 0, (1 - i) * 0.5] });
  return d.done();
}
