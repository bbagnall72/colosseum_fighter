import { geo, RigDef } from '../core/kit';
import { TAU } from '../core/util';
import { bronze, fighterWeapon, RaiderKind, raiderDef } from './creatures';

/* Ground fighter options. All share the skeleton's bones and weapons, so they move and fight the same way. */
const PI = Math.PI, H = PI / 2;
type P3 = [number, number, number];
const COLOR = { club: '#a8322a', sword: '#2d5f8a', axe: '#4e7a35' };
function bones(): RigDef {
  return new RigDef().bone('hips', null, 0, 0.92, 0).bone('torso', 'hips', 0, 0.1, 0).bone('head', 'torso', 0, 0.56, 0)
    .bone('armR', 'torso', 0.23, 0.42, 0).bone('foreR', 'armR', 0, -0.29, 0).bone('weapon', 'foreR', 0, -0.29, 0).bone('armL', 'torso', -0.23, 0.42, 0).bone('foreL', 'armL', 0, -0.29, 0)
    .bone('legR', 'hips', 0.1, -0.04, 0).bone('shinR', 'legR', 0, -0.42, 0).bone('legL', 'hips', -0.1, -0.04, 0).bone('shinL', 'legL', 0, -0.42, 0);
}
/** Strips of cloth or leather hanging from the belt. */
function skirt(d: RigDef, n: number, r: number, h: number, a: string, b: string, y = -0.13) { for (let i = 0; i < n; i++) { const t = (i / n) * TAU; d.add('hips', geo.box((TAU * r) / n * 0.95, h, 0.016, 0.005), i % 2 ? a : b, { p: [Math.sin(t) * r, y, Math.cos(t) * r * 0.86], r: [-0.16 * Math.cos(t), t, 0.16 * Math.sin(t)], vary: 0.1 }); } }

/** An upright crocodile with a leather harness, long snout and swinging tail. */
export function croc(kind: RaiderKind): RigDef {
  const d = bones(), G = '#5f8a3c', G2 = '#4a6f2f', Y = '#d9cf8a', C = COLOR[kind];
  d.add('hips', geo.sphere(0.17, 16, 12), G, { s: [1.1, 0.85, 0.95], vary: 0.12 }).add('hips', geo.cyl(0.185, 0.19, 0.07, 18), '#5b321b', { p: [0, 0.06, 0], s: [1, 1, 0.88] }).add('hips', geo.sphere(0.05, 12, 8), '#d9a348', { p: [0, 0.06, -0.165], s: [1, 1, 0.5], ...bronze }); skirt(d, 9, 0.185, 0.26, C, '#6a3c20', -0.08);
  // tail: tapering joints that curve down and back
  let y = -0.05, z = 0.14, a = 0.75; for (let i = 0; i < 10; i++) { const r = 0.115 - i * 0.0102, l = 0.088 - i * 0.005; d.add('hips', geo.sphere(r, 12, 8), i % 2 ? G : G2, { p: [0, y, z], s: [0.95, 0.9, 1.3], vary: 0.1 }).add('hips', geo.cone(0.022 - i * 0.001, 0.065, 4), '#38521f', { p: [0, y + r * 0.93 * Math.cos(a), z + r * 0.93 * Math.sin(a) * 0.6], r: [0.4, 0, 0] }); y -= Math.sin(a) * l; z += Math.cos(a) * l; a = Math.max(-0.15, a - 0.1); }
  d.add('torso', geo.lathe([[0.001, -0.08], [0.15, -0.06], [0.175, 0.08], [0.205, 0.28], [0.2, 0.4], [0.12, 0.5], [0.001, 0.53]], 20), G, { s: [1.05, 1, 0.85], vary: 0.12 });
  for (let i = 0; i < 7; i++) d.add('torso', geo.box(0.2 - Math.abs(i - 3) * 0.012, 0.058, 0.05, 0.02), i % 2 ? Y : '#cbbf78', { p: [0, 0.0 + i * 0.064, -0.137 - Math.sin((i / 6) * PI) * 0.03], r: [(3 - i) * 0.07, 0, 0] });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) d.add('torso', geo.cone(0.03, 0.07, 4), '#38521f', { p: [s * 0.055, 0.08 + i * 0.09, 0.165], r: [H, 0, 0] });
  d.add('torso', geo.torus(0.205, 0.022, 26, 6), '#5b321b', { p: [0, 0.24, -0.005], r: [0, 0.35, 0.65], s: [0.85, 1.3, 0.9] }).add('torso', geo.sphere(0.036, 10, 8), '#d9a348', { p: [0.02, 0.29, -0.2], s: [1, 1, 0.5], ...bronze }).add('torso', geo.capsule(0.09, 0.08), G, { p: [0, 0.51, -0.01] });
  // head: long jaws full of teeth, eyes on top
  d.add('head', geo.sphere(0.125, 18, 12), G, { p: [0, 0.09, 0.01], s: [1.02, 0.85, 1.05], vary: 0.1 }).add('head', geo.box(0.15, 0.07, 0.27, 0.03, 3), G, { p: [0, 0.085, -0.22], r: [0.05, 0, 0], vary: 0.1 }).add('head', geo.box(0.115, 0.055, 0.1, 0.025, 3), G2, { p: [0, 0.092, -0.345] }).add('head', geo.box(0.13, 0.035, 0.29, 0.014), Y, { p: [0, 0.0, -0.2], r: [-0.13, 0, 0] }).add('head', geo.box(0.1, 0.012, 0.24, 0.004), '#b3463c', { p: [0, 0.024, -0.19], r: [-0.13, 0, 0] });
  for (const s of [-1, 1]) {
    d.add('head', geo.sphere(0.042, 12, 8), G2, { p: [s * 0.062, 0.17, -0.06] }).add('head', geo.sphere(0.032, 12, 8), '#ffd23a', { p: [s * 0.072, 0.176, -0.083], glow: 1, ao: 0 }).add('head', geo.sphere(0.014, 8, 6), '#1a0f0a', { p: [s * 0.076, 0.176, -0.11], s: [0.5, 1.4, 0.5], ao: 0 }).add('head', geo.box(0.07, 0.02, 0.05, 0.006), '#38521f', { p: [s * 0.065, 0.205, -0.085], r: [0.15, 0, s * 0.45] }).add('head', geo.sphere(0.018, 8, 6), '#38521f', { p: [s * 0.03, 0.125, -0.37] });
    for (let i = 0; i < 6; i++) d.add('head', geo.cone(0.012, 0.04, 5), '#fffbe8', { p: [s * (0.068 - i * 0.003), 0.043, -0.12 - i * 0.046], r: [PI, 0, 0], ao: 0 }).add('head', geo.cone(0.01, 0.032, 5), '#fffbe8', { p: [s * (0.058 - i * 0.003), 0.028 - i * 0.0055, -0.14 - i * 0.04], ao: 0 });
  }
  d.add('head', geo.torus(0.118, 0.018, 24, 6), C, { p: [0, 0.115, 0.02], r: [H - 0.25, 0, 0] }).add('head', geo.box(0.04, 0.15, 0.012, 0.004), C, { p: [0.03, 0.05, 0.155], r: [0.3, 0, 0.2] }).add('head', geo.box(0.04, 0.13, 0.012, 0.004), C, { p: [-0.02, 0.055, 0.155], r: [0.4, 0, -0.2] });
  for (const s of ['R', 'L']) {
    d.add('arm' + s, geo.capsule(0.062, 0.2, 12), G, { p: [0, -0.13, 0], vary: 0.12 }).add('fore' + s, geo.capsule(0.052, 0.18, 12), G, { p: [0, -0.13, 0], vary: 0.12 }).add('fore' + s, geo.cyl(0.062, 0.056, 0.12, 14), '#5b321b', { p: [0, -0.16, 0] }).add('fore' + s, geo.sphere(0.055, 10, 8), G2, { p: [0, -0.29, 0], s: [0.9, 1, 1.1] });
    d.add('leg' + s, geo.capsule(0.09, 0.3, 12), G, { p: [0, -0.2, 0], vary: 0.12 }).add('shin' + s, geo.capsule(0.066, 0.34, 12), G2, { p: [0, -0.18, 0] }).add('shin' + s, geo.sphere(0.075, 12, 8), G, { p: [0, -0.42, -0.06], s: [1, 0.5, 1.6] }); for (const x of [-0.04, 0, 0.04]) d.add('shin' + s, geo.cone(0.016, 0.06, 6), '#fff2d0', { p: [x, -0.43, -0.19], r: [-H, 0, 0] });
  }
  d.add('armR', geo.dome(0.105, 0.5, 16, 7), '#b57a2f', { p: [0.0, -0.02, 0], r: [0, 0, -0.45], ...bronze }).add('armR', geo.cone(0.02, 0.07, 6), '#d9a348', { p: [0.055, 0.09, 0], r: [0, 0, -0.5], ...bronze }); fighterWeapon(d, kind); return d.done();
}

/** An empty suit of armour with blue fire inside where a person should be. */
export function haunted(kind: RaiderKind): RigDef {
  const d = bones(), S = '#8d97a6', S2 = '#6c7686', B = '#d9a348', C = COLOR[kind], F = '#5fd8ff', D = '#1c2230'; const st = { metal: 0.92, rough: 0.3, ao: 0.2 };
  d.add('hips', geo.cyl(0.15, 0.19, 0.13, 20), S2, { p: [0, 0.0, 0], s: [1, 1, 0.85], ...st }).add('hips', geo.torus(0.158, 0.02, 24, 6), B, { p: [0, 0.055, 0], r: [H, 0, 0], s: [1, 0.86, 1], ...bronze }); skirt(d, 8, 0.19, 0.17, S, S2, -0.12); d.add('hips', geo.box(0.17, 0.44, 0.014, 0.005), C, { p: [0, -0.24, -0.185], r: [0.12, 0, 0] }).add('hips', geo.box(0.17, 0.44, 0.014, 0.005), C, { p: [0, -0.24, 0.185], r: [-0.12, 0, 0] }).add('hips', geo.torus(0.045, 0.012, 16, 6), B, { p: [0, -0.24, -0.2], ...bronze });
  // breastplate with a glowing crack; fire shows at every joint
  d.add('torso', geo.sphere(0.13, 16, 12), F, { p: [0, 0.05, 0], glow: 1.1, ao: 0 }).add('torso', geo.lathe([[0.15, 0.03], [0.16, 0.08], [0.2, 0.22], [0.215, 0.34], [0.18, 0.45], [0.1, 0.5], [0.085, 0.5]], 24), S, { s: [1.05, 1, 0.82], ...st }).add('torso', geo.box(0.022, 0.32, 0.03, 0.008), S2, { p: [0, 0.28, -0.158], r: [0.05, 0, 0], ...st }).add('torso', geo.torus(0.095, 0.022, 22, 7), B, { p: [0, 0.5, 0], r: [H, 0, 0], ...bronze }).add('torso', geo.sphere(0.075, 12, 8), F, { p: [0, 0.52, 0], glow: 1.4, ao: 0 });
  for (const [x, y, r, l] of [[0.09, 0.36, 0.5, 0.09], [0.115, 0.29, -0.5, 0.07], [0.085, 0.23, 0.5, 0.08]] as const) d.add('torso', geo.box(0.013, l, 0.02, 0.003), F, { p: [x, y, -0.158], r: [0, -0.3, r], glow: 2.2, ao: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) d.add('torso', geo.sphere(0.013, 8, 6), B, { p: [s * (0.12 - i * 0.004), 0.17 + i * 0.1, -0.142 - i * 0.006], ...bronze });
  // great helm: dark slit, two burning eyes, flame plume
  d.add('head', geo.cyl(0.118, 0.13, 0.22, 20), S, { p: [0, 0.1, 0], ...st }).add('head', geo.dome(0.119, 0.5, 20, 8), S, { p: [0, 0.205, 0], s: [1, 0.55, 1], ...st }).add('head', geo.box(0.19, 0.036, 0.05, 0.008), D, { p: [0, 0.13, -0.1] }).add('head', geo.box(0.026, 0.23, 0.03, 0.006), B, { p: [0, 0.095, -0.122], ...bronze }).add('head', geo.torus(0.123, 0.012, 24, 6), B, { p: [0, 0.198, 0], r: [H, 0, 0], ...bronze });
  for (const s of [-1, 1]) { d.add('head', geo.sphere(0.02, 10, 8), F, { p: [s * 0.05, 0.131, -0.122], s: [1.4, 0.8, 0.6], glow: 2.6, ao: 0 }); for (let i = 0; i < 6; i++) d.add('head', geo.sphere(0.0075, 6, 5), D, { p: [s * (0.035 + (i % 3) * 0.022), 0.065 - Math.floor(i / 3) * 0.028, -0.124 + (i % 3) * 0.008], ao: 0 }); let x = 0.115, y = 0.17, a = 0.35; for (let i = 0; i < 5; i++) { const l = 0.05; const dx = Math.cos(a) * l, dy = Math.sin(a) * l; d.add('head', geo.capsule(0.027 - i * 0.0045, l * 0.8, 9), '#e6dcc0', { p: [s * (x + dx / 2), y + dy / 2, 0], r: [0, 0, s * (a - H)], rough: 0.4 }); x += dx; y += dy; a += 0.33; } }
  for (let i = 0; i < 6; i++) d.add('head', geo.cone(0.045 - i * 0.004, 0.16 - i * 0.014, 7), i % 2 ? F : '#b8f0ff', { p: [Math.sin(i * 2) * 0.012, 0.3 - i * 0.012, -0.01 + i * 0.033], r: [0.35 + i * 0.12, 0, 0], glow: 1.5, ao: 0 });
  for (const s of ['R', 'L']) {
    const m = s === 'R' ? 1 : -1; d.add('arm' + s, geo.sphere(0.06, 10, 8), F, { p: [0, -0.01, 0], glow: 1.2, ao: 0 }).add('arm' + s, geo.cyl(0.055, 0.05, 0.19, 14), S2, { p: [0, -0.15, 0], ...st }).add('arm' + s, geo.sphere(0.045, 10, 8), F, { p: [0, -0.28, 0], glow: 1.2, ao: 0 });
    for (let i = 0; i < 3; i++) d.add('arm' + s, geo.dome(0.115 - i * 0.012, 0.5, 18, 7), i === 0 ? S : i === 1 ? B : S2, { p: [m * (0.012 + i * 0.024), 0.01 - i * 0.05, 0], r: [0, 0, -m * (0.35 + i * 0.12)], ...(i === 1 ? bronze : st) });
    d.add('fore' + s, geo.cyl(0.058, 0.044, 0.2, 14), S, { p: [0, -0.15, 0], ...st }).add('fore' + s, geo.torus(0.058, 0.01, 16, 5), B, { p: [0, -0.055, 0], r: [H, 0, 0], ...bronze }).add('fore' + s, geo.box(0.085, 0.085, 0.09, 0.025, 3), S2, { p: [0, -0.29, 0], ...st });
    d.add('leg' + s, geo.sphere(0.06, 10, 8), F, { p: [0, -0.02, 0], glow: 1, ao: 0 }).add('leg' + s, geo.cyl(0.078, 0.062, 0.3, 14), S2, { p: [0, -0.2, 0], ...st }).add('leg' + s, geo.sphere(0.066, 12, 8), S, { p: [0, -0.41, -0.012], ...st }).add('leg' + s, geo.cone(0.024, 0.06, 8), B, { p: [0, -0.41, -0.09], r: [-H, 0, 0], ...bronze }).add('shin' + s, geo.cyl(0.062, 0.048, 0.3, 14), S, { p: [0, -0.2, 0], ...st }).add('shin' + s, geo.box(0.02, 0.27, 0.02, 0.006), B, { p: [0, -0.2, -0.058], ...bronze }).add('shin' + s, geo.box(0.095, 0.07, 0.17, 0.028, 3), S2, { p: [0, -0.42, -0.035], ...st }).add('shin' + s, geo.cone(0.045, 0.1, 10), S2, { p: [0, -0.43, -0.15], r: [-H, 0, 0], s: [1, 1, 0.6], ...st });
  }
  fighterWeapon(d, kind); return d.done();
}

/** A desert guard wrapped in bandages, with a gold and blue striped headdress. */
export function mummy(kind: RaiderKind): RigDef {
  const d = bones(), W = ['#e6d8b4', '#d6c69c', '#c8b688', '#efe3c4'], G = '#e0b04a', BL = '#24548f', C = COLOR[kind], E = kind === 'club' ? '#ff6a3a' : kind === 'sword' ? '#5fd0ff' : '#9dff5a', gold = { metal: 0.85, rough: 0.32, ao: 0.15 };
  // bandages: tilted rings stacked along each limb
  const wrap = (b: string, y0: number, y1: number, r0: number, r1: number, n: number, sz = 1, k = 0) => { d.add(b, geo.cyl((y0 > y1 ? r0 : r1) * 0.93, (y0 > y1 ? r1 : r0) * 0.93, Math.abs(y1 - y0), 14), '#a8946a', { p: [0, (y0 + y1) / 2, 0], s: [1, 1, sz] }); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, h = Math.abs(y1 - y0) / n; d.add(b, geo.cyl((r0 + (r1 - r0) * t) * 1.03, (r0 + (r1 - r0) * t) * 1.06, h * 0.93, 16), W[(i * 3 + k) % 4], { p: [0, y0 + (y1 - y0) * t, 0], r: [0.13 * Math.sin(i * 2.1 + k), 0, 0.16 * Math.cos(i * 1.7 + k)], s: [1, 1, sz], vary: 0.1 }); } };
  wrap('hips', -0.12, 0.08, 0.155, 0.15, 4, 0.85); wrap('torso', -0.04, 0.46, 0.145, 0.2, 9, 0.78, 1); d.add('torso', geo.sphere(0.19, 16, 10), W[0], { p: [0, 0.44, 0], s: [1.05, 0.42, 0.78], vary: 0.1 });
  d.add('hips', geo.cyl(0.175, 0.178, 0.06, 20), G, { p: [0, 0.06, 0], s: [1, 1, 0.86], ...gold }).add('hips', geo.lathe([[0.16, 0], [0.2, -0.16], [0.225, -0.33]], 22), '#f2ead6', { p: [0, 0.04, 0], s: [1, 1, 0.85] }); for (let i = 0; i < 5; i++) d.add('hips', geo.box(0.11 - i * 0.004, 0.07, 0.015, 0.004), i % 2 ? G : BL, { p: [0, -0.02 - i * 0.075, -0.168 - i * 0.012], r: [0.16, 0, 0], ...(i % 2 ? gold : {}) });
  // broad collar of beads and a glowing scarab
  for (let k = 0; k < 4; k++) d.add('torso', geo.torus(0.1 + k * 0.034, 0.018, 28, 6), [G, BL, C, G][k], { p: [0, 0.505 - k * 0.032, -0.008 - k * 0.004], r: [H - 0.12, 0, 0], s: [1.08, 0.88, 1], ...(k % 3 ? {} : gold) }); d.add('torso', geo.sphere(0.05, 14, 10), E, { p: [0, 0.33, -0.165], s: [0.85, 1.15, 0.55], glow: 1.1, ao: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) d.add('torso', geo.box(0.06, 0.016, 0.012, 0.004), G, { p: [s * (0.075 + i * 0.006), 0.35 - i * 0.022, -0.157 + i * 0.002], r: [0, -s * 0.35, s * (0.55 - i * 0.22)], ...gold });
  // face and headdress
  d.add('head', geo.sphere(0.115, 18, 14), '#a8946a', { p: [0, 0.11, 0], s: [0.95, 1.12, 1] }); for (let i = 0; i < 7; i++) if (i !== 4) d.add('head', geo.cyl(0.112 - Math.abs(i - 3) * 0.009, 0.114 - Math.abs(i - 3) * 0.009, 0.03, 18), W[(i * 3) % 4], { p: [0, 0.015 + i * 0.031, -0.004], r: [0.08 * Math.sin(i * 2), 0, 0.12 * Math.cos(i * 2.4)], s: [0.98, 1, 1.05], vary: 0.1 });
  for (const s of [-1, 1]) { d.add('head', geo.sphere(0.024, 10, 8), '#1a120a', { p: [s * 0.043, 0.138, -0.105], s: [1.3, 0.9, 0.6] }).add('head', geo.sphere(0.014, 10, 8), E, { p: [s * 0.043, 0.138, -0.12], glow: 2.6, ao: 0 }); for (let i = 0; i < 7; i++) d.add('head', geo.box(0.052 + i * 0.003, 0.05, 0.045, 0.01), i % 2 ? BL : G, { p: [s * (0.13 + i * 0.004), 0.17 - i * 0.047, -0.01 - Math.max(0, i - 3) * 0.018], r: [0, 0, -s * 0.09], ...(i % 2 ? {} : gold) }); }
  for (let i = 0; i < 9; i++) { const a = -0.15 + (i / 8) * 2.1; d.add('head', geo.box(0.255 - Math.max(0, i - 5) * 0.012, 0.062, 0.03, 0.01), i % 2 ? BL : G, { p: [0, 0.115 + Math.cos(a) * 0.138, 0.005 + Math.sin(a) * 0.14], r: [a + H, 0, 0], ...(i % 2 ? {} : gold) }); } for (let i = 0; i < 5; i++) d.add('head', geo.box(0.22, 0.05, 0.03, 0.01), i % 2 ? G : BL, { p: [0, 0.02 - i * 0.047, 0.125 - i * 0.004], ...(i % 2 ? gold : {}) });
  d.add('head', geo.box(0.25, 0.034, 0.02, 0.006), G, { p: [0, 0.205, -0.115], ...gold }); let sy = 0.215, sz = -0.13; for (let i = 0; i < 5; i++) { d.add('head', geo.sphere(0.018 + (i === 4 ? 0.008 : 0), 8, 6), G, { p: [0, sy, sz], ...gold }); sy += 0.024; sz += [-0.012, 0.004, 0.006, -0.012, 0][i]; } d.add('head', geo.cyl(0.013, 0.02, 0.1, 8), BL, { p: [0, -0.045, -0.105], r: [-0.15, 0, 0] });
  for (const s of ['R', 'L']) {
    const k = s === 'R' ? 0 : 2; wrap('arm' + s, 0.03, -0.27, 0.06, 0.047, 6, 1, k); wrap('fore' + s, 0, -0.25, 0.05, 0.04, 6, 1, k + 1); d.add('fore' + s, geo.cyl(0.055, 0.05, 0.075, 14), G, { p: [0, -0.2, 0], ...gold }).add('fore' + s, geo.torus(0.054, 0.007, 16, 5), BL, { p: [0, -0.2, 0], r: [H, 0, 0] }).add('fore' + s, geo.sphere(0.047, 10, 8), W[1], { p: [0, -0.29, 0] });
    wrap('leg' + s, 0, -0.4, 0.078, 0.058, 7, 1, k); wrap('shin' + s, 0.02, -0.4, 0.058, 0.043, 7, 1, k + 1); d.add('shin' + s, geo.box(0.08, 0.05, 0.19, 0.022, 3), W[2], { p: [0, -0.43, -0.04] });
  }
  d.add('foreL', geo.box(0.03, 0.26, 0.008, 0.003), W[3], { p: [-0.04, -0.33, 0.02], r: [0, 0, -0.12] }).add('hips', geo.box(0.035, 0.34, 0.008, 0.003), W[1], { p: [0.13, -0.22, 0.17], r: [-0.12, 0, 0.1] }); fighterWeapon(d, kind); return d.done();
}

export const FIGHTER_DESIGNS: Record<string, (k: RaiderKind) => RigDef> = { a: raiderDef, b: croc, c: haunted, d: mummy };
