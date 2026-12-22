import { Group, Material, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Vector3 } from 'three';
import { textTexture } from '../arenas/arena';
import { geo, part, prop } from '../core/kit';
import type { Save } from '../core/save';
import { damp, v3 } from '../core/util';
import { WEAPON_SETS } from '../models/arsenal';
import type { Gear } from './looks';

/** The weapon sets. Clearing arena `from` (counted from 0) wins the set; the first one is there from the start. */
export const SETS: { id: string; name: string; from: number }[] = [
  { id: 'a', name: 'Oak and Steel', from: -1 }, { id: 'b', name: 'Dragon', from: 1 }, { id: 'c', name: 'Crystal', from: 2 }, { id: 'd', name: 'Bathroom', from: 3 },
];
const KINDS = ['sword', 'shield', 'bow'] as const, H = Math.PI / 2, W = 1.02, Z = 0.045;
type Kind = (typeof KINDS)[number];
interface Item { set: string; kind: Kind; o: Object3D; at: Vector3; plate: Mesh; skins: Map<Mesh, Material>; open: boolean; }
const dark = new MeshBasicMaterial({ color: '#170f0a' }), _d = v3();

/** The wall of weapons in the hall. Point at a weapon, or hold a hand to it, and pull the trigger to use it. */
export class Rack {
  root = new Group(); private items: Item[] = []; private signs: Mesh[] = []; private hover: Item | null = null;
  constructor() {
    const wood = '#8a5c34', gold = { metal: 0.85, rough: 0.35 }, w = W * SETS.length;
    this.root.add(prop([part(geo.box(w + 0.1, 1.95, 0.06, 0.02), wood, { p: [0, 1.2, 0.12], vary: 0.1 }), ...[0.22, 2.18].map((y) => part(geo.box(w + 0.2, 0.07, 0.12, 0.02), '#c99a3e', { p: [0, y, 0.1], ...gold })), ...Array.from({ length: SETS.length + 1 }, (_, i) => part(geo.box(0.05, 2.2, 0.1, 0.015), i % SETS.length ? '#7a5230' : '#c99a3e', { p: [(i - SETS.length / 2) * W, 1.1, 0.09], ...(i % SETS.length ? {} : gold) }))]));
    SETS.forEach((s, i) => {
      const x = (SETS.length / 2 - 0.5 - i) * W; // seen from the hall, the first set is on the left
      const sign = new Mesh(new PlaneGeometry(0.92, 0.23), new MeshBasicMaterial({ transparent: true, toneMapped: false })); sign.position.set(x, 2.02, 0.07); sign.rotation.y = Math.PI; this.signs.push(sign); this.root.add(sign);
      for (const kind of KINDS) {
        const made = WEAPON_SETS[s.id][kind](), o = made instanceof Object3D ? made : made.root, at = kind === 'sword' ? v3(x - 0.31, 1.76, Z) : kind === 'shield' ? v3(x + 0.14, 1.04, Z) : v3(x - 0.38, 1.04, Z), size = kind === 'sword' ? [0.92, 0.2] : kind === 'shield' ? [0.64, 0.7] : [0.24, 1.08];
        o.position.copy(at); o.scale.setScalar(0.86); if (kind !== 'shield') o.rotation.y = kind === 'sword' ? -H : H; const skins = new Map<Mesh, Material>(); o.traverse((m) => { if ((m as Mesh).material) { m.castShadow = false; skins.set(m as Mesh, (m as Mesh).material as Material); } });
        const plate = prop([part(geo.box(size[0], size[1], 0.02, 0.01), '#e8b23c', { glow: 0.35, ...gold })]); plate.position.set(kind === 'sword' ? x : kind === 'bow' ? x - 0.34 : at.x, at.y, 0.085); plate.castShadow = false; this.root.add(o, plate);
        this.items.push({ set: s.id, kind, o, at: kind === 'sword' ? v3(x, at.y, Z) : at, plate, skins, open: false });
      }
    });
  }
  /** Shows what has been won and what is in use. */
  refresh(save: Save) {
    for (const it of this.items) { it.open = save.won.includes(it.set) && (it.kind === 'sword' || save[it.kind]); it.plate.visible = it.open && save.gear[it.kind] === it.set; for (const [m, k] of it.skins) m.material = it.open ? k : dark; }
    SETS.forEach((s, i) => { const m = this.signs[i].material as MeshBasicMaterial, won = save.won.includes(s.id); m.map?.dispose(); m.map = textTexture([{ t: s.name, size: 60, color: won ? '#ffd878' : '#a8937a' }, { t: won ? 'Yours' : `Beat arena ${s.from + 1} to win`, size: 46, color: '#fff6e0', bold: false }], 640, 160); m.needsUpdate = true; });
  }
  /** Points at the weapons; returns the one that was chosen, and whether the pointer is on the rack. */
  point(from: Vector3, dir: Vector3, press: boolean, dt: number): { on: boolean; pick: { set: string; kind: Kind } | null; open: boolean } {
    let best: Item | null = null, bd = 1; this.root.updateMatrixWorld();
    for (const it of this.items) { _d.copy(it.at).applyMatrix4(this.root.matrixWorld).sub(from); const l = _d.length(), t = Math.max(0, _d.dot(dir)); if (l > 5) continue; const y = Math.abs(_d.y - dir.y * t), h = Math.hypot(_d.x - dir.x * t, _d.z - dir.z * t), k = Math.max(h / (it.kind === 'sword' ? 0.48 : it.kind === 'shield' ? 0.3 : 0.15), y / (it.kind === 'sword' ? 0.13 : 0.55)); if (k < bd) { bd = k; best = it; } }
    this.hover = best; for (const it of this.items) it.o.position.z = damp(it.o.position.z, it === best && it.open ? Z - 0.13 : Z, 12, dt);
    return { on: !!best, pick: best && press ? { set: best.set, kind: best.kind } : null, open: !!best?.open };
  }
}
/** The set in use, or 'Mixed'. */
export const gearName = (g: Gear) => (g.sword === g.shield && g.shield === g.bow ? SETS.find((s) => s.id === g.sword)!.name : 'Mixed');
