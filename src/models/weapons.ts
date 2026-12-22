import { BufferAttribute, BufferGeometry, Group, Line, LineBasicMaterial, Mesh, Object3D } from 'three';
import { charMaterial, geo, merge, part, prop } from '../core/kit';
import { v3 } from '../core/util';

/* Weapons point along -Z from the hand, with +Y up. */

export const BLADE_START = 0.12, BLADE_END = 0.92;
export function makeSword(): Mesh {
  const steel = { metal: 0.95, rough: 0.24, ao: 0, vary: 0.02 }, brass = { metal: 0.9, rough: 0.35, ao: 0.1 };
  const blade = geo.cone(0.032, 0.1, 4);
  return prop([
    part(geo.box(0.052, 0.012, 0.7, 0.005), '#cfd6dd', { p: [0, 0, -0.47], ...steel }),
    part(geo.box(0.016, 0.017, 0.62, 0.004), '#8d97a3', { p: [0, 0, -0.43], ...steel }),
    part(blade, '#dfe6ec', { p: [0, 0, -0.868], r: [-Math.PI / 2, Math.PI / 4, 0], s: [1, 1, 0.26], ...steel }),
    part(geo.box(0.19, 0.03, 0.035, 0.012), '#c08a35', { p: [0, 0, -0.105], ...brass }),
    part(geo.sphere(0.021), '#c08a35', { p: [0.098, 0, -0.105], ...brass }), part(geo.sphere(0.021), '#c08a35', { p: [-0.098, 0, -0.105], ...brass }),
    part(geo.cyl(0.016, 0.018, 0.17, 10), '#5a2d1a', { p: [0, 0, -0.01], r: [Math.PI / 2, 0, 0], rough: 0.85 }),
    ...[-0.06, -0.02, 0.02, 0.06].map((z) => part(geo.torus(0.0175, 0.0035, 12, 6), '#c08a35', { p: [0, 0, z - 0.01], ...brass })),
    part(geo.sphere(0.028), '#c08a35', { p: [0, 0, 0.092], ...brass }), part(geo.sphere(0.013), '#c8342a', { p: [0, 0, 0.117], glow: 0.35, rough: 0.2 }),
  ]);
}

/** Shield faces -Z. */
export function makeShield(): Mesh {
  const gs: BufferGeometry[] = [], R = 0.33;
  gs.push(part(geo.cyl(R, R, 0.02, 40), '#96653a', { p: [0, 0, -0.05], r: [Math.PI / 2, 0, 0], ao: 0, vary: 0.07 }));
  // planks: thin strips on both faces, cut to follow the round edge, with dark seams showing between them
  for (let i = 0; i < 7; i++) { const w = (2 * R) / 7, x = -R + w * (i + 0.5), h = 2 * Math.sqrt(Math.max(0.004, R * R - (Math.abs(x) + w * 0.42) ** 2)); gs.push(part(geo.box(w * 0.93, h, 0.028, 0.004), ['#8e5f34', '#a67643', '#7f5229', '#9f6e3e'][i % 4], { p: [x, 0, -0.05], vary: 0.1, ao: 0.1 })); }
  const br = { metal: 0.9, rough: 0.32, ao: 0.1 };
  gs.push(part(geo.torus(R, 0.019, 36, 8), '#b9812f', { p: [0, 0, -0.05], ...br }), part(geo.dome(0.1, 0.5, 20, 8), '#d2a04a', { p: [0, 0, -0.06], r: [-Math.PI / 2, 0, 0], s: [1, 0.8, 1], ...br }), part(geo.torus(0.105, 0.012, 24, 6), '#b9812f', { p: [0, 0, -0.063], ...br }));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; gs.push(part(geo.sphere(0.013, 8, 6), '#e0b565', { p: [Math.cos(a) * (R - 0.035), Math.sin(a) * (R - 0.035), -0.063], ...br })); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; gs.push(part(geo.box(0.035, 0.17, 0.01, 0.004), '#b8301f', { p: [Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.064], r: [0, 0, a - Math.PI / 2], rough: 0.6 })); }
  gs.push(part(geo.cyl(0.014, 0.014, 0.15, 8), '#4b2816', { p: [0, 0, 0] }), part(geo.box(0.03, 0.02, 0.05), '#4b2816', { p: [0, 0.075, -0.02] }), part(geo.box(0.03, 0.02, 0.05), '#4b2816', { p: [0, -0.075, -0.02] }));
  return prop(gs);
}

export const BOW_TIP = 0.52, BOW_REST = 0.17;
/** What a bow looks like: `seg` adds one of the 8 limb pieces, `tip` finishes the end, `grip` is the handle. */
export interface BowLook { seg(i: number, r: number, l: number, at: { p: [number, number, number]; r: [number, number, number] }): BufferGeometry[]; tip(p: [number, number, number]): BufferGeometry[]; grip(): BufferGeometry[]; string: string; }
const woodBow: BowLook = {
  seg: (i, r, l, at) => [part(geo.capsule(r, l, 8), i % 2 ? '#7a4a22' : '#8a5628', { ...at, s: [1.25, 1, 0.8], rough: 0.45, ao: 0 })], string: '#fff4d6',
  tip: (p) => [part(geo.sphere(0.016), '#d2a04a', { p, metal: 0.9, rough: 0.3 }), part(geo.torus(0.02, 0.006, 12, 6), '#d2a04a', { p: [0, 0.08, 0.004], r: [Math.PI / 2, 0, 0], metal: 0.9, rough: 0.3 })],
  grip: () => [part(geo.capsule(0.021, 0.11, 10), '#4b2816', { rough: 0.9 }), part(geo.box(0.012, 0.012, 0.04), '#d2a04a', { p: [0.02, 0.062, -0.01], metal: 0.9, rough: 0.3 })],
};
export class Bow {
  root = new Group(); private string: Line; private upper: Object3D; private lower: Object3D;
  constructor(look: BowLook = woodBow) {
    const mat = charMaterial();
    const limb = (s: number) => { // curved limb out of short tapered segments
      const gs: BufferGeometry[] = []; let y = 0.05, z = 0, a = 0.12;
      for (let i = 0; i < 8; i++) { const l = 0.066, r = 0.019 - i * 0.0014; a += i < 5 ? 0.11 : -0.2; const dy = Math.cos(a) * l, dz = Math.sin(a) * l; gs.push(...look.seg(i, r, l, { p: [0, y + dy / 2, z + dz / 2], r: [a, 0, 0] })); y += dy; z += dz; }
      gs.push(...look.tip([0, y, z]));
      const m = new Mesh(merge(gs), mat), h = new Group(); m.scale.y = s; if (s < 0) { m.scale.set(1, 1, 1); h.rotation.z = Math.PI; } h.add(m); m.userData.tip = v3(0, y, z); return h;
    };
    this.upper = limb(1); this.lower = limb(-1);
    const grip = prop(look.grip(), mat);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
    this.string = new Line(g, new LineBasicMaterial({ color: look.string })); this.string.frustumCulled = false;
    this.root.add(this.upper, this.lower, grip, this.string); this.pull(0);
  }
  /** Bends the limbs and moves the string; d is the draw distance in metres. */
  pull(d: number) {
    const bend = d * 0.35, p = this.string.geometry.attributes.position as BufferAttribute;
    (this.upper.children[0] as Mesh).rotation.x = bend; (this.lower.children[0] as Mesh).rotation.x = bend;
    const tip = v3().copy(this.upper.children[0].userData.tip).applyAxisAngle(v3(1, 0, 0), bend);
    p.setXYZ(0, 0, tip.y, tip.z); p.setXYZ(1, 0, 0, d > 0.01 ? Math.max(BOW_REST + d, tip.z) : tip.z); p.setXYZ(2, 0, -tip.y, tip.z); p.needsUpdate = true;
  }
}

/** Arrow with its tip at the origin, shaft towards +Z. */
export const arrowGeometry = () => merge([
  part(geo.cyl(0.0055, 0.0055, 0.68, 6), '#c79a5c', { p: [0, 0, 0.4], r: [Math.PI / 2, 0, 0], ao: 0 }),
  part(geo.cone(0.016, 0.07, 4), '#cfd6dd', { p: [0, 0, 0.035], r: [-Math.PI / 2, 0, 0], metal: 0.9, rough: 0.3, ao: 0 }),
  ...[0, 1, 2].map((i) => part(geo.box(0.002, 0.034, 0.11, 0), i ? '#f0e6d0' : '#d23b2a', { p: [Math.sin((i * Math.PI * 2) / 3) * 0.02, Math.cos((i * Math.PI * 2) / 3) * 0.02, 0.67], r: [0, 0, (-i * Math.PI * 2) / 3], ao: 0 })),
]);
/** Wooden dart with its tip at the origin. */
export const dartGeometry = () => merge([
  part(geo.cyl(0.011, 0.014, 0.24, 6), '#d9b071', { p: [0, 0, 0.17], r: [Math.PI / 2, 0, 0], ao: 0 }), part(geo.cone(0.015, 0.08, 6), '#6b4522', { p: [0, 0, 0.04], r: [-Math.PI / 2, 0, 0], ao: 0 }),
  ...[0, 1, 2].map((i) => part(geo.box(0.004, 0.055, 0.08, 0), '#f1dcae', { p: [Math.sin((i * Math.PI * 2) / 3) * 0.028, Math.cos((i * Math.PI * 2) / 3) * 0.028, 0.26], r: [0, 0, (-i * Math.PI * 2) / 3], ao: 0 })),
]);

/** Leather glove, thumb side towards -Z like the grip pose. */
export function makeGlove(side: 1 | -1): Mesh {
  const L = '#7c4a26', gs = [part(geo.box(0.045, 0.085, 0.09, 0.02), L, { p: [0.012 * side, 0.02, 0], rough: 0.85 })];
  for (let i = 0; i < 4; i++) gs.push(part(geo.capsule(0.0125, 0.03, 8), '#8d5830', { p: [-0.022 * side, -0.022, -0.033 + i * 0.022], r: [0, 0, 0.5 * side], rough: 0.85 }));
  gs.push(part(geo.capsule(0.013, 0.035, 8), '#8d5830', { p: [-0.018 * side, 0.0, -0.053], r: [0.5, 0, 0.6 * side], rough: 0.85 }));
  // the forearm is its own part: the player turns it so that it leads back toward the elbow
  const arm = [part(geo.sphere(0.031, 14, 10), L, { rough: 0.85 })], x = 0; arm.push(part(geo.lathe([[0.001, 0], [0.03, 0], [0.036, 0.05], [0.042, 0.15], [0.036, 0.2], [0.001, 0.21]], 14), '#6b3d20', { p: [x, 0.012, 0], rough: 0.85 }));
  for (const y of [0.05, 0.11, 0.17]) arm.push(part(geo.torus(0.038 + (y - 0.05) * 0.05, 0.0045, 16, 6), '#c99a3e', { p: [x, y, 0], r: [Math.PI / 2, 0, 0], metal: 0.85, rough: 0.35 }));
  const hand = prop(gs), fore = prop(arm); fore.position.set(0.01 * side, 0.058, 0.01); fore.quaternion.setFromUnitVectors(v3(0, 1, 0), WRIST); hand.add(fore); return hand;
}
/** Where a relaxed forearm leaves the hand, seen from a controller's grip. */
export const WRIST = v3(0, 0.75, 0.66).normalize();
