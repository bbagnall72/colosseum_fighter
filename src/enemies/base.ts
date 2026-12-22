import { Bone, Color, Quaternion, Vector3 } from 'three';
import { RigDef, RigInst } from '../core/kit';
import type { Game } from '../game/game';
import { clamp, damp, range, segSeg, turnTo, v3 } from '../core/util';

/** Capsule in bone space. Armour deflects everything. */
export interface Volume { bone: Bone; a: Vector3; b: Vector3; r: number; armor: boolean; wa: Vector3; wb: Vector3; }
export interface Hit { dmg: number; dir: Vector3; point: Vector3; kind: 'blade' | 'arrow'; vol: Volume; }
export type HitResult = 'hurt' | 'clang' | 'none';

const pools = new Map<RigDef, RigInst[]>();
const take = (d: RigDef) => pools.get(d)?.pop() ?? d.instance();

const _q = new Quaternion(), _v = v3(), _w = v3(), _c1 = v3(), _c2 = v3(), WHITE = new Color(1, 1, 1);
interface Debris { b: Bone; v: Vector3; w: Vector3; }

export abstract class Enemy {
  rig: RigInst; pos = v3(); yaw = 0; vel = v3(); hp: number; alive = true; gone = false; vols: Volume[] = []; stagger = 0; t = 0; state = 'enter'; st = 0; flying = false; entering = true; barAt = 0; lastHit = -9; shown = 0; knock = v3(); scale = 1;
  radius = 0.35; barY = 2; shadow = 0.42; counts = true; private debris: Debris[] = []; private deadT = 0; abstract kind: string;
  constructor(public g: Game, private def: RigDef, public maxHp: number) { this.rig = take(def); this.hp = maxHp; this.t = range(0, 9); g.scene.add(this.rig.root); }
  protected vol(bone: string, a: [number, number, number], b: [number, number, number], r: number, armor = false) { this.vols.push({ bone: this.rig.b[bone], a: v3(...a), b: v3(...b), r, armor, wa: v3(), wb: v3() }); }
  place(p: Vector3, yaw: number) { this.pos.copy(p); this.yaw = yaw; this.sync(); }
  set(s: string) { this.state = s; this.st = 0; }

  abstract think(dt: number): void; abstract animate(dt: number): void;
  update(dt: number) {
    this.t += dt; this.st += dt; const f = this.rig.mat.flash.value; f.multiplyScalar(Math.exp(-14 * dt));
    if (!this.alive) { this.updateDead(dt); return; }
    this.stagger = Math.max(0, this.stagger - dt); this.think(dt); if (!this.alive) return;
    this.pos.addScaledVector(this.vel, dt); this.pos.addScaledVector(this.knock, dt); this.knock.multiplyScalar(Math.exp(-7 * dt));
    if (!this.entering && !this.flying) this.g.arena.collide(this.pos, this.radius);
    this.animate(dt); this.sync();
  }
  sync() { const r = this.rig.root; r.position.copy(this.pos); r.rotation.y = this.yaw; r.scale.setScalar(this.scale); r.updateMatrixWorld(true); for (const v of this.vols) { v.wa.copy(v.a).applyMatrix4(v.bone.matrixWorld); v.wb.copy(v.b).applyMatrix4(v.bone.matrixWorld); } }
  /** First volume a moving capsule touches; soft parts win over armour so close calls go to the player. */
  touch(p: Vector3, q: Vector3, r: number, point: Vector3): Volume | null { let arm: Volume | null = null; for (const v of this.vols) { if (!this.open(v)) continue; const d = segSeg(p, q, v.wa, v.wb, _c1, _c2); if (d < r + v.r * this.scale) { if (!v.armor) { point.copy(_c1); return v; } if (!arm) { arm = v; point.copy(_c1); } } } return arm; }
  protected open(_v: Volume) { return true; }
  hit(h: Hit): HitResult { if (!this.alive) return 'none'; if (h.vol.armor) { this.onClang(h); return 'clang'; } this.lastHit = this.t; this.hp -= this.damage(h); this.shown = 4; this.rig.mat.flash.value.copy(WHITE).multiplyScalar(0.55); this.onHurt(h); if (this.hp <= 0) this.die(h.dir); return 'hurt'; }
  protected damage(h: Hit) { return h.dmg; }
  protected onHurt(_h: Hit) {} protected onClang(_h: Hit) {}
  heal(v: number) { if (this.alive && this.hp < this.maxHp) { this.hp = Math.min(this.maxHp, this.hp + v); this.shown = 2; } }
  blocked() { this.stagger = 1.1; this.set('recover'); }

  protected face(p: Vector3, rate: number, dt: number) { this.yaw = turnTo(this.yaw, Math.atan2(this.pos.x - p.x, this.pos.z - p.z), rate * dt); }
  protected steer(p: Vector3, speed: number, dt: number) { _v.subVectors(p, this.pos); _v.y = 0; const d = _v.length(); if (d < 0.08) { this.vel.multiplyScalar(Math.exp(-10 * dt)); return d; } _v.multiplyScalar(Math.min(speed, d * 3) / d); // slide round props
    for (const o of this.g.arena.obstacles) { const dx = this.pos.x - o.x, dz = this.pos.z - o.z, q = Math.hypot(dx, dz) - o.r - this.radius; if (q < 0.7 && _v.x * dx + _v.z * dz < 0) { const s = Math.sign(dx * _v.z - dz * _v.x) || 1, l = Math.hypot(dx, dz) || 1, k = (0.7 - q) * 1.6 * speed; _v.x += (-dz / l) * s * k; _v.z += (dx / l) * s * k; const m = Math.hypot(_v.x, _v.z) || 1; if (m > speed) { _v.x *= speed / m; _v.z *= speed / m; } } }
    this.vel.x = damp(this.vel.x, _v.x, 8, dt); this.vel.z = damp(this.vel.z, _v.z, 8, dt); return d; }
  protected fwd(out: Vector3) { return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  /** Walks in a straight line out of the gate until clear of the wall. */
  protected enter(dt: number, speed: number) { const d = Math.hypot(this.pos.x, this.pos.z); if (d < this.g.arena.R - 1.6) { this.entering = false; this.set('go'); return; } _w.set(0, 0, 0); this.face(_w, 6, dt); this.fwd(this.vel).multiplyScalar(speed); }

  protected deathSound() { this.g.audio.play('bone', this.pos, 1); }
  die(dir: Vector3) {
    if (!this.alive) return; this.alive = false; this.deadT = 0; this.deathSound(); this.g.onKill(this); const root = this.rig.root; root.updateMatrixWorld(true);
    for (const b of this.rig.list) { root.attach(b); _v.copy(b.position); const inv = _q.copy(root.quaternion).invert(); const o = v3(dir.x * 2.2 + range(-1.3, 1.3), range(1.4, 3.6), dir.z * 2.2 + range(-1.3, 1.3)).applyQuaternion(inv); this.debris.push({ b, v: o, w: v3(range(-9, 9), range(-9, 9), range(-9, 9)) }); }
  }
  private updateDead(dt: number) {
    this.deadT += dt; const gy = -this.pos.y / this.scale + 0.06; for (const d of this.debris) { d.v.y -= 9.8 * dt; d.b.position.addScaledVector(d.v, dt / this.scale); const s = Math.min(1, d.w.length() * dt); _q.setFromAxisAngle(_v.copy(d.w).normalize(), s); d.b.quaternion.premultiply(_q); if (d.b.position.y < gy) { d.b.position.y = gy; if (d.v.y < -0.6) this.g.fx.puff(_v.copy(d.b.position).applyMatrix4(this.rig.root.matrixWorld), this.g.arena.T.dust, 1, 0.4, 0.25, 0.5); d.v.y *= -0.32; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.55); } }
    const k = clamp((this.deadT - 1.7) / 0.6); if (k > 0) for (const b of this.rig.list) b.scale.setScalar(Math.max(0.001, 1 - k)); this.rig.root.updateMatrixWorld(true); if (k >= 1) this.remove();
  }
  /** Puts the body back together and returns it to the pool. */
  remove() { if (this.gone) return; this.gone = true; this.alive = false; const r = this.rig; r.root.removeFromParent(); r.root.visible = true; r.list.forEach((b, i) => { const d = this.def.bones[i]; if (d.parent) r.b[d.parent].add(b); else r.root.add(b); b.position.copy(r.rest[i]); b.quaternion.identity(); b.scale.setScalar(1); }); r.mat.flash.value.setScalar(0); r.mat.glow.value = 1; r.root.scale.setScalar(1); let p = pools.get(this.def); if (!p) pools.set(this.def, (p = [])); p.push(r); this.cleanup(); }
  protected cleanup() {}
}
