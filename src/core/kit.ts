import {
  Bone, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ColorRepresentation, ConeGeometry, CylinderGeometry, Euler, IcosahedronGeometry,
  LatheGeometry, Material, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, Texture, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/* Modelling kit: characters and props are built from primitives, then merged so each one is a single draw call. */

export interface PartOpts {
  p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] | number;
  metal?: number; rough?: number; glow?: number;
  /** Random brightness per vertex, for a hand-made look. */
  vary?: number;
  /** Darkens the lower part, as fake ambient occlusion. */
  ao?: number;
  /** Scenery only: wrap the texture around the arena centre at this radius. */
  ring?: number;
}

export const geo = {
  box: (w: number, h: number, d: number, r = 0.02, seg = Math.min(w, h, d) < 0.06 ? 1 : 2) => (r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new BoxGeometry(w, h, d)),
  sphere: (r: number, w = 14, h = 10) => new SphereGeometry(r, w, h),
  dome: (r: number, frac = 0.5, w = 16, h = 8) => new SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI * frac),
  cyl: (rt: number, rb: number, h: number, seg = 12, open = false) => new CylinderGeometry(rt, rb, h, seg, 1, open),
  cone: (r: number, h: number, seg = 10) => new ConeGeometry(r, h, seg),
  capsule: (r: number, len: number, seg = 10) => new CapsuleGeometry(r, len, 4, seg),
  torus: (r: number, t: number, seg = 20, ts = 8, arc = Math.PI * 2) => new TorusGeometry(r, t, ts, seg, arc),
  rock: (r: number, d = 0) => new IcosahedronGeometry(r, d),
  lathe: (pts: [number, number][], seg = 20, arc = Math.PI * 2) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg, 0, arc),
};

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _c = new Color(), _hsl = { h: 0, s: 0, l: 0 };
export function xf(o: PartOpts, out = new Matrix4()): Matrix4 {
  const s = o.s ?? 1;
  return out.compose(new Vector3(...(o.p ?? [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r ?? [0, 0, 0]))), typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s));
}

let vs = 7;
const vr = () => { vs = (vs * 16807) % 2147483647; return vs / 2147483647; };

/** Applies transform, colour and surface attributes to a primitive. */
export function part(g: BufferGeometry, color: ColorRepresentation, o: PartOpts = {}): BufferGeometry {
  if (g.index) g = g.toNonIndexed();
  g = g.clone(); g.computeBoundingBox();
  const n = g.attributes.position.count, col = new Float32Array(n * 3), mat = new Float32Array(n * 3);
  const minY = g.boundingBox!.min.y, hY = Math.max(1e-4, g.boundingBox!.max.y - minY), pos = g.attributes.position;
  _c.set(color); _c.getHSL(_hsl);
  // Same jitter for vertices at the same position, so smooth surfaces stay smooth.
  const seen = new Map<string, number>(), vary = o.vary ?? 0.05, ao = o.ao ?? 0.18;
  for (let i = 0; i < n; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let j = seen.get(k); if (j === undefined) { j = 1 + (vr() - 0.5) * 2 * vary; seen.set(k, j); }
    const f = j * (1 - ao * (1 - (pos.getY(i) - minY) / hY));
    col[i * 3] = _c.r * f; col[i * 3 + 1] = _c.g * f; col[i * 3 + 2] = _c.b * f;
    mat[i * 3] = o.metal ?? 0; mat[i * 3 + 1] = o.rough ?? 0.75; mat[i * 3 + 2] = o.glow ?? 0;
  }
  g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('aMat', new BufferAttribute(mat, 3));
  g.applyMatrix4(xf(o, _m));
  if (_m.determinant() < 0) flip(g);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aMat'].includes(k)) g.deleteAttribute(k);
  return g;
}
function flip(g: BufferGeometry) {
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k] as BufferAttribute, s = a.itemSize, d = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3) for (let j = 0; j < s; j++) { const t = d[(i + 1) * s + j]; d[(i + 1) * s + j] = d[(i + 2) * s + j]; d[(i + 2) * s + j] = t; }
  }
}
export const merge = (gs: BufferGeometry[]): BufferGeometry => mergeGeometries(gs, false)!;

export type CharMaterial = MeshStandardMaterial & { flash: { value: Color }; glow: { value: number } };
/** Shared character shader: vertex colour, metal, roughness and glow per vertex, plus a rim light and a hit flash. */
export function charMaterial(): CharMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.9 }) as CharMaterial;
  m.flash = { value: new Color(0, 0, 0) }; m.glow = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlash = m.flash; s.uniforms.uGlow = m.glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat; uniform vec3 uFlash; uniform float uGlow;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x;')
      .replace('#include <emissivemap_fragment>', `
        float rimK = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * vMat.z * uGlow * 0.85 + diffuseColor.rgb * rimK * rimK * rimK * 0.55 + uFlash;`);
  };
  m.customProgramCacheKey = () => 'char';
  return m;
}
const propMat = charMaterial();
/** One-draw-call prop. */
export const prop = (gs: BufferGeometry[], mat: Material = propMat) => new Mesh(merge(gs), mat);

/* ---------- Rigid-skinned characters ---------- */

interface BoneDef { name: string; parent: string | null; p: [number, number, number]; }
/** Describes a character: bones plus primitives glued to them. instance() makes a single SkinnedMesh. */
export class RigDef {
  bones: BoneDef[] = []; private gs: BufferGeometry[] = []; private idx = new Map<string, number>(); private world: Matrix4[] = [];
  geometry!: BufferGeometry;
  bone(name: string, parent: string | null, x = 0, y = 0, z = 0) {
    const w = new Matrix4().makeTranslation(x, y, z); if (parent) w.premultiply(this.world[this.idx.get(parent)!]);
    this.idx.set(name, this.bones.length); this.bones.push({ name, parent, p: [x, y, z] }); this.world.push(w); return this;
  }
  add(bone: string, g: BufferGeometry, color: ColorRepresentation, o: PartOpts = {}) {
    const b = this.idx.get(bone)!, q = part(g, color, o).applyMatrix4(this.world[b]), n = q.attributes.position.count;
    const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
    q.setAttribute('skinIndex', new BufferAttribute(si, 4)); q.setAttribute('skinWeight', new BufferAttribute(sw, 4)); this.gs.push(q); return this;
  }
  done() { this.geometry = merge(this.gs); this.gs = []; return this; }
  instance(): RigInst {
    const map: Record<string, Bone> = {}, list: Bone[] = [];
    for (const d of this.bones) { const b = new Bone(); b.name = d.name; b.position.set(...d.p); map[d.name] = b; list.push(b); if (d.parent) map[d.parent].add(b); }
    const mat = charMaterial(), mesh = new SkinnedMesh(this.geometry, mat), root = new Object3D();
    root.add(list[0]); root.add(mesh); mesh.frustumCulled = false;
    root.updateMatrixWorld(true); mesh.bind(new Skeleton(list), mesh.matrixWorld);
    return { root, mesh, mat, b: map, list, rest: this.bones.map((d) => new Vector3(...d.p)) };
  }
}
export interface RigInst { root: Object3D; mesh: SkinnedMesh; mat: CharMaterial; b: Record<string, Bone>; list: Bone[]; rest: Vector3[]; }

/* ---------- Static scenery batching ---------- */

export type Tint = (p: Vector3, n: Vector3, c: Color) => void;
/** Collects scenery by material and merges it, with world-space UVs so textures keep one scale everywhere. */
export class Batch {
  private sets = new Map<Material, BufferGeometry[]>();
  constructor(public tint?: Tint) {}
  add(mat: Material, g: BufferGeometry, o: PartOpts = {}, color: ColorRepresentation = 0xffffff, uv = 0.25) {
    if (g.index) g = g.toNonIndexed(); g = g.clone().applyMatrix4(xf(o));
    const n = g.attributes.position.count, pos = g.attributes.position, nor = g.attributes.normal, U = new Float32Array(n * 2), C = new Float32Array(n * 3), A = new Float32Array(n * 3);
    const p = new Vector3(), nn = new Vector3(), c = new Color(), fa = new Vector3(), a = new Vector3(), b = new Vector3();
    for (let i = 0; i < n; i++) {
      if (i % 3 === 0) { // one projection axis per triangle avoids UV seams inside it
        a.fromBufferAttribute(pos as BufferAttribute, i); b.fromBufferAttribute(pos as BufferAttribute, i + 1).sub(a); p.fromBufferAttribute(pos as BufferAttribute, i + 2).sub(a); fa.crossVectors(b, p).normalize();
      }
      p.fromBufferAttribute(pos as BufferAttribute, i); nn.fromBufferAttribute(nor as BufferAttribute, i);
      if (Math.abs(fa.y) > 0.7) { U[i * 2] = p.x * uv; U[i * 2 + 1] = p.z * uv; }
      else if (o.ring) { const a0 = Math.atan2(a.x, a.z), da = Math.atan2(Math.sin(Math.atan2(p.x, p.z) - a0), Math.cos(Math.atan2(p.x, p.z) - a0)); U[i * 2] = (a0 + da) * o.ring * uv; U[i * 2 + 1] = p.y * uv; }
      else { const h = Math.hypot(fa.x, fa.z) || 1; U[i * 2] = ((p.x * -fa.z + p.z * fa.x) / h) * uv; U[i * 2 + 1] = p.y * uv; }
      c.set(color); this.tint?.(p, nn, c); C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b;
      A[i * 3] = o.metal ?? 0; A[i * 3 + 1] = o.rough ?? 0.75; A[i * 3 + 2] = o.glow ?? 0;
    }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('uv', new BufferAttribute(U, 2)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setAttribute('aMat', new BufferAttribute(A, 3));
    let l = this.sets.get(mat); if (!l) this.sets.set(mat, (l = [])); l.push(g);
  }
  build(parent: Object3D, shadow = true): Mesh[] {
    const out: Mesh[] = [];
    for (const [m, gs] of this.sets) { const me = new Mesh(merge(gs), m); me.castShadow = shadow; me.receiveShadow = shadow; me.matrixAutoUpdate = false; parent.add(me); out.push(me); }
    this.sets.clear(); return out;
  }
}
export function surfaceMat(s: { map: Texture; normalMap: Texture }, o: { rough?: number; metal?: number; bump?: number; env?: number } = {}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, vertexColors: true, roughness: o.rough ?? 0.9, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 0.8 });
  m.normalScale.setScalar(o.bump ?? 1); return m;
}
