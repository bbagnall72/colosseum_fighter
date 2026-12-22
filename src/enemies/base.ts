import type { Nav, Round } from '../arenas/nav';
import { Bone, Color, Object3D, Quaternion, Vector3 } from 'three';
import { RigDef, RigInst } from '../core/kit';
import type { Game } from '../game/game';
import { clamp, damp, range, segSeg, turnTo, v3 } from '../core/util';

/** Capsule in bone space. Armour deflects everything. */
export interface Volume { bone: Bone; a: Vector3; b: Vector3; r: number; armor: boolean; wa: Vector3; wb: Vector3; }
export interface Hit { dmg: number; dir: Vector3; point: Vector3; kind: 'blade' | 'arrow'; vol: Volume; }
export type HitResult = 'hurt' | 'clang' | 'none';
/** The parts of a walking enemy that react on their own. */
export type Part = 'head' | 'torso' | 'armR' | 'armL' | 'legR' | 'legL';
const PART: Record<string, Part> = { head: 'head', armR: 'armR', foreR: 'armR', weapon: 'armR', armL: 'armL', foreL: 'armL', legR: 'legR', shinR: 'legR', legL: 'legL', shinL: 'legL' };
/** How much a blow to each part takes off the enemy's health. */
const HARM: Record<Part, number> = { head: 1.7, torso: 1, armR: 0.65, armL: 0.65, legR: 0.75, legL: 0.75 };
const SPARE = new Object3D() as unknown as Bone; // stands in for a lost limb while the body moves
interface Loose { b: Bone; v: Vector3; w: Vector3; t: number; r: number; }

const pools = new Map<RigDef, RigInst[]>();
const take = (d: RigDef) => pools.get(d)?.pop() ?? d.instance();

const _q = new Quaternion(), _q2 = new Quaternion(), _v = v3(), _w = v3(), _c1 = v3(), _c2 = v3(), WHITE = new Color(1, 1, 1);
interface Debris { b: Bone; v: Vector3; w: Vector3; }

export abstract class Enemy {
  rig: RigInst; pos = v3(); yaw = 0; vel = v3(); hp: number; alive = true; gone = false; vols: Volume[] = []; stagger = 0; t = 0; state = 'enter'; st = 0; flying = false; entering = true; barAt = 0; lastHit = -9; shown = 0; knock = v3(); scale = 1;
  /** Where it stands, for others to walk round. */
  get spot() { const s = this.stand; s.x = this.pos.x; s.z = this.pos.z; s.r = this.radius; return s; } private stand = { x: 0, z: 0, r: 0 };
  radius = 0.35; barY = 2; shadow = 0.42; counts = true; private debris: Debris[] = [];
  /** Parts that can come off, and the share of full health that takes. Empty for enemies that stay whole. */
  protected limbs: Partial<Record<Part, number>> = {}; readonly lost = new Set<Part>(); private cut = new Set<Object3D>(); private worn: Partial<Record<Part, number>> = {}; private loose: Loose[] = [];
  /** The bones to animate. Lost ones are swapped for a spare, so that they can lie still. */
  protected b: Record<string, Bone>;
  private deadT = 0; abstract kind: string;
  constructor(public g: Game, private def: RigDef, public maxHp: number) { this.rig = take(def); this.b = this.rig.b; this.hp = maxHp; this.t = range(0, 9); g.scene.add(this.rig.root); }
  protected vol(bone: string, a: [number, number, number], b: [number, number, number], r: number, armor = false) { this.vols.push({ bone: this.rig.b[bone], a: v3(...a), b: v3(...b), r, armor, wa: v3(), wb: v3() }); }
  place(p: Vector3, yaw: number) { this.pos.copy(p); this.yaw = yaw; this.sync(); }
  set(s: string) { this.state = s; this.st = 0; }

  abstract think(dt: number): void; abstract animate(dt: number): void;
  update(dt: number) {
    if (this.loose.length) this.drop(dt); this.t += dt; this.st += dt; const f = this.rig.mat.flash.value; f.multiplyScalar(Math.exp(-14 * dt));
    if (!this.alive) { this.updateDead(dt); return; }
    this.stagger = Math.max(0, this.stagger - dt); this.think(dt); if (!this.alive) return;
    this.pos.addScaledVector(this.vel, dt); this.pos.addScaledVector(this.knock, dt); this.knock.multiplyScalar(Math.exp(-7 * dt));
    if (!this.entering && !this.flying) this.g.arena.collide(this.pos, this.radius);
    this.animate(dt); this.sync();
  }
  sync() { const r = this.rig.root; r.position.copy(this.pos); r.rotation.y = this.yaw; r.scale.setScalar(this.scale); r.updateMatrixWorld(true); for (const v of this.vols) { v.wa.copy(v.a).applyMatrix4(v.bone.matrixWorld); v.wb.copy(v.b).applyMatrix4(v.bone.matrixWorld); } }
  /** The volume a moving capsule touches most squarely; soft parts win over armour so close calls go to the player. */
  touch(p: Vector3, q: Vector3, r: number, point: Vector3): Volume | null { let best: Volume | null = null, k = 1; for (const v of this.vols) { if (!this.open(v) || this.cut.has(v.bone) || (best && !best.armor && v.armor)) continue; const m = segSeg(p, q, v.wa, v.wb, _c1, _c2) / (r + v.r * this.scale); if (m < 1 && (m < k || (best?.armor && !v.armor))) { k = m; best = v; point.copy(_c1); } } return best; }
  protected open(_v: Volume) { return true; }
  hit(h: Hit): HitResult { if (!this.alive) return 'none'; if (h.vol.armor) { this.onClang(h); return 'clang'; } this.lastHit = this.t; const part = PART[h.vol.bone.name] ?? 'torso', whole = this.limbs[part] === undefined; this.hp -= this.damage(h) * (this.limbs.head ? HARM[part] : 1); this.shown = 4; this.rig.mat.flash.value.copy(WHITE).multiplyScalar(0.55); this.onHurt(h, part);
    if (!whole) { const w = (this.worn[part] = (this.worn[part] ?? 0) + h.dmg); if (w >= this.limbs[part]! * this.maxHp || (this.hp <= 0 && part === 'head')) this.sever(part, h.dir); }
    if (this.hp <= 0) this.die(h.dir); return 'hurt'; }
  /** Takes a limb or the head clean off. It tumbles away and stays on the ground for a while. */
  sever(part: Part, dir: Vector3) {
    if (this.lost.has(part) || !this.alive) return; const b = this.rig.b[part]; if (!b) return; this.lost.add(part); this.b = { ...this.b }; b.traverse((o) => { this.cut.add(o); if (this.rig.b[o.name]) this.b[o.name] = SPARE; });
    this.g.scene.attach(b); _v.copy(b.position); const up = part === 'head' ? 4.2 : 2.6; this.loose.push({ b, v: v3(dir.x * 2.4 + range(-0.8, 0.8), up + range(0, 1), dir.z * 2.4 + range(-0.8, 0.8)), w: v3(range(-9, 9), range(-5, 5), range(-9, 9)), t: 0, r: part === 'head' ? 0.13 : 0.07 });
    this.g.fx.burst(_v, '#ffe9b8', 22, 3.4, 0.055, 0.5, 7, dir); this.g.fx.puff(_v, this.g.arena.T.dust, 4, 0.8, 0.22, 0.6); this.g.audio.play('crack', _v, 1.2, part === 'head' ? 1.25 : 1); this.g.audio.play('bone', _v, 0.9, 0.8); this.g.onSever(this, part); this.onLost(part);
  }
  protected onLost(_p: Part) {}
  private drop(dt: number) {
    for (const d of this.loose) {
      d.t += dt; const p = d.b.position; d.v.y -= 9.8 * dt; p.addScaledVector(d.v, dt); const s = d.w.length() * dt; if (s > 1e-4) d.b.quaternion.premultiply(_q.setFromAxisAngle(_v.copy(d.w).normalize(), s));
      if (p.y < d.r) { p.y = d.r; if (d.v.y < -1) this.g.fx.puff(p, this.g.arena.T.dust, 2, 0.5, 0.22, 0.5); d.v.y *= -0.3; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.5); _v.set(0, 1, 0).applyQuaternion(d.b.quaternion); _w.set(_v.x, 0, _v.z); if (_w.lengthSq() < 1e-4) _w.set(1, 0, 0); _q2.identity().slerp(_q.setFromUnitVectors(_v, _w.normalize()), Math.min(1, dt * 9)); d.b.quaternion.premultiply(_q2); } // lie flat
      if (d.t > 6) d.b.scale.setScalar(Math.max(0.001, this.scale * (1 - (d.t - 6) * 2))); d.b.updateMatrixWorld(true);
    }
  }
  /** Puts lost parts back on. */
  protected regrow() { const r = this.rig; r.list.forEach((b, i) => { if (!this.cut.has(b)) return; const d = this.def.bones[i]; r.b[d.parent!].add(b); b.position.copy(r.rest[i]); b.quaternion.identity(); b.scale.setScalar(1); }); this.lost.clear(); this.cut.clear(); this.worn = {}; this.loose.length = 0; this.b = r.b; }
  protected damage(h: Hit) { return h.dmg; }
  protected onHurt(_h: Hit, _p: Part) {} protected onClang(_h: Hit) {}
  heal(v: number) { if (this.alive && this.hp < this.maxHp) { this.hp = Math.min(this.maxHp, this.hp + v); this.shown = 2; } }
  blocked() { this.stagger = 1.1; this.set('recover'); }

  protected face(p: Vector3, rate: number, dt: number) { this.yaw = turnTo(this.yaw, Math.atan2(this.pos.x - p.x, this.pos.z - p.z), rate * dt); }
  /** The way it is following: corners still to pass, and when to look again. */
  private way: Vector3[] = []; private left = 0; private corner = 0; private look = 0; private headed = v3();
  /** Where to head right now to get to p. `last` says whether that is p itself, rather than a corner on the way. */
  protected toward(nav: Nav, p: Vector3, r: number, crowd: Round[], dt: number): { to: Vector3; last: boolean } {
    this.look -= dt; if (nav.straight(this.pos, p, r, crowd)) { this.left = 0; return { to: p, last: true }; }
    if (!this.left || this.look <= 0 || Math.hypot(p.x - this.headed.x, p.z - this.headed.z) > 1) { const k = nav.route(this.pos, p, r, crowd, this.g.arena.time, this.way); if (k >= 0) { this.left = k; this.corner = 0; this.look = range(0.4, 0.6); this.headed.copy(p); } }
    while (this.left > 1 && (Math.hypot(this.way[this.corner].x - this.pos.x, this.way[this.corner].z - this.pos.z) < 0.15 || nav.straight(this.pos, this.way[this.corner + 1], r, crowd))) { this.corner++; this.left--; }
    return this.left ? { to: this.way[this.corner], last: this.left < 2 } : { to: p, last: true };
  }
  /** Walks to a spot, round props, the player and anyone standing in the way. Returns the straight distance to it. */
  protected steer(p: Vector3, speed: number, dt: number) {
    const g = this.g, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (d < 0.08) { this.vel.multiplyScalar(Math.exp(-10 * dt)); return d; } const { to, last } = this.toward(g.arena.nav, p, this.radius, g.crowd(this, p), dt);
    _v.subVectors(to, this.pos).setY(0); const l = _v.length() || 1; _v.multiplyScalar(Math.min(speed, last ? l * 3 : 9) / l); this.vel.x = damp(this.vel.x, _v.x, 8, dt); this.vel.z = damp(this.vel.z, _v.z, 8, dt); return d;
  }
  protected fwd(out: Vector3) { return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  /** Walks in a straight line out of the gate until clear of the wall. */
  protected enter(dt: number, speed: number) { const d = Math.hypot(this.pos.x, this.pos.z); if (d < this.g.arena.R - 1.6) { this.entering = false; this.set('go'); return; } _w.set(0, 0, 0); this.face(_w, 6, dt); this.fwd(this.vel).multiplyScalar(speed); }

  protected deathSound() { this.g.audio.play('bone', this.pos, 1); }
  die(dir: Vector3) {
    if (!this.alive) return; this.alive = false; this.deadT = 0; this.deathSound(); this.g.onKill(this); const root = this.rig.root; root.updateMatrixWorld(true);
    for (const b of this.rig.list) { if (this.cut.has(b)) continue; root.attach(b); _v.copy(b.position); const inv = _q.copy(root.quaternion).invert(); const o = v3(dir.x * 2.2 + range(-1.3, 1.3), range(1.4, 3.6), dir.z * 2.2 + range(-1.3, 1.3)).applyQuaternion(inv); this.debris.push({ b, v: o, w: v3(range(-9, 9), range(-9, 9), range(-9, 9)) }); }
  }
  private updateDead(dt: number) {
    this.deadT += dt; const gy = -this.pos.y / this.scale + 0.06; for (const d of this.debris) { d.v.y -= 9.8 * dt; d.b.position.addScaledVector(d.v, dt / this.scale); const s = Math.min(1, d.w.length() * dt); _q.setFromAxisAngle(_v.copy(d.w).normalize(), s); d.b.quaternion.premultiply(_q); if (d.b.position.y < gy) { d.b.position.y = gy; if (d.v.y < -0.6) this.g.fx.puff(_v.copy(d.b.position).applyMatrix4(this.rig.root.matrixWorld), this.g.arena.T.dust, 1, 0.4, 0.25, 0.5); d.v.y *= -0.32; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.55); } }
    const k = clamp((this.deadT - 1.7) / 0.6); if (k > 0) for (const b of this.rig.list) b.scale.setScalar(Math.max(0.001, 1 - k)); this.rig.root.updateMatrixWorld(true); if (k >= 1) this.remove();
  }
  /** Puts the body back together and returns it to the pool. */
  remove() { if (this.gone) return; this.gone = true; this.alive = false; const r = this.rig; r.root.removeFromParent(); r.root.visible = true; r.list.forEach((b, i) => { const d = this.def.bones[i]; if (d.parent) r.b[d.parent].add(b); else r.root.add(b); b.position.copy(r.rest[i]); b.quaternion.identity(); b.scale.setScalar(1); }); r.mat.flash.value.setScalar(0); r.mat.glow.value = 1; r.root.scale.setScalar(1); let p = pools.get(this.def); if (!p) pools.set(this.def, (p = [])); p.push(r); this.cleanup(); }
  protected cleanup() {}
}
