import { WEAPON_SETS } from '../models/arsenal';
import type { Gear } from '../game/looks';
import { Group, Mesh, Object3D, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Game } from '../game/game';
import { Hand } from '../core/input';
import { clamp, damp, lookQuat, segSeg, UP, v3 } from '../core/util';
import { Enemy, Volume } from '../enemies/base';
import { BLADE_END, BLADE_START, Bow, BOW_REST, makeGlove, makeShield, makeSword, WRIST } from '../models/weapons';

const _v = v3(), _w = v3(), _q = new Quaternion(), _p = v3(), _c1 = v3(), _c2 = v3(), _a = v3(), _b = v3();
/** Speed of the sword's tip, in metres a second, above which the air can be heard. */
const SWISH = 7.5;
interface WHand { pos: Vector3; quat: Quaternion; aimPos: Vector3; aimDir: Vector3; }
const wh = (): WHand => ({ pos: v3(), quat: new Quaternion(), aimPos: v3(), aimDir: v3() });

export class Player {
  rig = new Group(); head = v3(0, 1.65, 0); headQuat = new Quaternion(); yaw = 0; vel = v3(); hp = 100; mode: 'melee' | 'bow' = 'melee'; lastHurt = -99; hurtFlash = 0; tunnel = 0;
  main = wh(); off = wh(); sword = makeSword(); shield = makeShield(); bow = new Bow(); nock: Object3D; gloves: Record<'left' | 'right', Mesh>;
  blade0 = v3(); blade1 = v3(); private pb0 = v3(); private pb1 = v3(); private lt = v3(); private fresh = true; tipSpeed = 0; private cool = new Map<Enemy, number>(); private swished = 0;
  shieldPos = v3(); shieldDir = v3(0, 0, -1); drawing = false; drawDist = 0; private ticks = 0; private snapReady = true; time = 0; private prev = v3(); private stepD = 0;
  /** Puts the chosen looks of the weapons in the player's hands. */
  equip(gear: Gear) { const s = this.g.scene, old = [this.sword, this.shield, this.bow.root]; this.sword = WEAPON_SETS[gear.sword].sword(); this.shield = WEAPON_SETS[gear.shield].shield(); this.bow = WEAPON_SETS[gear.bow].bow(); s.remove(...old); for (const o of old) o.traverse((m) => (m as Mesh).geometry?.dispose()); s.add(this.sword, this.shield, this.bow.root); }
  constructor(private g: Game, public cam: PerspectiveCamera, arrow: Object3D) { this.rig.add(cam); this.nock = arrow; arrow.visible = false; this.gloves = { left: makeGlove(-1), right: makeGlove(1) }; g.scene.add(this.rig, this.sword, this.shield, this.bow.root, arrow, this.gloves.left, this.gloves.right); }
  get hands(): { main: Hand; off: Hand } { const i = this.g.input; return this.g.save.settings.left ? { main: i.left, off: i.right } : { main: i.right, off: i.left }; }
  get shieldUp() { return this.g.save.shield && this.mode === 'melee'; }

  /** Puts the player's real head over a spot, looking along a yaw. */
  place(x: number, z: number, yaw: number) { const i = this.g.input, hy = this.localYaw(); this.rig.rotation.y = yaw - hy; _v.copy(i.headPos).setY(0).applyAxisAngle(UP, this.rig.rotation.y); this.rig.position.set(x - _v.x, this.g.save.settings.seated ? 0.45 : 0, z - _v.z); this.fresh = true; this.toWorld(0); this.vel.set(0, 0, 0); }
  private localYaw() { _v.set(0, 0, -1).applyQuaternion(this.g.input.headQuat); if (Math.abs(_v.y) > 0.95) _v.set(0, 1, 0).applyQuaternion(this.g.input.headQuat).multiplyScalar(-Math.sign(_v.y)); return Math.atan2(-_v.x, -_v.z); }

  toWorld(dt: number) {
    const i = this.g.input, r = this.rig; r.updateMatrixWorld(true); this.prev.copy(this.head); this.head.copy(i.headPos).applyMatrix4(r.matrixWorld); this.headQuat.copy(r.quaternion).multiply(i.headQuat); this.yaw = r.rotation.y + this.localYaw();
    if (dt > 0 && !this.fresh) { _v.subVectors(this.head, this.prev).divideScalar(dt); _v.y = 0; if (_v.lengthSq() < 64) this.vel.lerp(_v, 1 - Math.exp(-8 * dt)); }
    const { main, off } = this.hands; for (const [h, w] of [[main, this.main], [off, this.off]] as const) { w.pos.copy(h.pos).applyMatrix4(r.matrixWorld); w.quat.copy(r.quaternion).multiply(h.quat); w.aimPos.copy(h.aimPos).applyMatrix4(r.matrixWorld); w.aimDir.set(0, 0, -1).applyQuaternion(h.aimQuat).applyQuaternion(r.quaternion); }
    if (i.mode !== 'xr') { this.cam.position.copy(i.headPos); this.cam.quaternion.copy(i.headQuat); }
  }

  move(dt: number) {
    const i = this.g.input, S = this.g.save.settings, r = this.rig; let turned = false; r.position.y = S.seated ? 0.45 : 0; this.toWorld(dt);
    if (i.mode === 'xr' || i.mode === 'bot') {
      const x = i.right.x; if (S.snap) { if (Math.abs(x) > 0.6 && this.snapReady) { this.turn(-Math.sign(x) * Math.PI / 6); this.snapReady = false; turned = true; } else if (Math.abs(x) < 0.3) this.snapReady = true; } else if (Math.abs(x) > 0.1) { this.turn(-x * 2.4 * dt); turned = true; }
    }
    const mx = i.left.x, my = i.left.y, m = Math.min(1, Math.hypot(mx, my)); let moving = 0;
    if (m > 0.05 && this.hp > 0) { const sp = 2.7, c = Math.cos(this.yaw), s = Math.sin(this.yaw); r.position.x += (mx * c + my * s) * sp * dt; r.position.z += (-mx * s + my * c) * sp * dt; moving = m; this.stepD += sp * m * dt; if (this.stepD > 0.8) { this.stepD = 0; this.g.audio.play('step', null, 0.22); } }
    // keep the head inside the arena and out of enemies, by sliding the play space
    r.updateMatrixWorld(true); _v.copy(i.headPos).applyMatrix4(r.matrixWorld); _p.copy(_v); this.g.arena.collide(_p, 0.28, true); for (const e of this.g.enemies) if (e.alive && !e.flying) { const dx = _p.x - e.pos.x, dz = _p.z - e.pos.z, d = Math.hypot(dx, dz), k = e.radius + 0.22; if (d < k && d > 0.001) { _p.x = e.pos.x + (dx / d) * k; _p.z = e.pos.z + (dz / d) * k; } }
    r.position.x += _p.x - _v.x; r.position.z += _p.z - _v.z; this.toWorld(0);
    this.tunnel = damp(this.tunnel, S.vignette && i.mode === 'xr' && (moving > 0.1 || (turned && !S.snap)) ? 0.92 : 0, 9, dt);
  }
  private turn(a: number) { const r = this.rig; _v.copy(this.head); r.rotation.y += a; r.updateMatrixWorld(true); _w.copy(this.g.input.headPos).applyMatrix4(r.matrixWorld); r.position.x += _v.x - _w.x; r.position.z += _v.z - _w.z; this.toWorld(0); this.fresh = true; }

  toggle() { const g = this.g; if (!g.hasBow) return; this.mode = this.mode === 'melee' ? 'bow' : 'melee'; this.drawing = false; g.audio.play('click', null, 0.8); this.hands.main.pulse(0.4, 40); this.fresh = true; }

  private swish: ((p: Vector3) => void) | null = null;
  /** Where the swish is heard: at the blade, but wider to the side, because ears judge near sounds in front poorly. */
  private swishAt() { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); _w.lerpVectors(this.blade0, this.blade1, 0.8); const side = (_w.x - this.head.x) * c - (_w.z - this.head.z) * s; _w.x += c * side * 1.4; _w.z -= s * side * 1.4; return _w; }
  /** Turns the forearm toward where the elbow should be, but never further than a wrist can bend. */
  private forearm(G: Object3D, side: number) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = 0.27 * side, z = 0.1; _v.set(this.head.x + x * c + z * s, this.head.y - 0.52, this.head.z - x * s + z * c).sub(G.position).normalize().applyQuaternion(_q.copy(G.quaternion).invert());
    const a = _v.angleTo(WRIST), max = 0.95; if (a > max) _v.lerpVectors(WRIST, _v, Math.sin(max) / (Math.sin(max) + Math.sin(a - max) || 1)).normalize(); G.children[0].quaternion.setFromUnitVectors(_w.set(0, 1, 0), _v);
  }

  update(dt: number, live: boolean) {
    this.time += dt; const g = this.g, { main, off } = this.hands, S = g.save.settings, sideM = S.left ? 'left' : 'right', sideO = S.left ? 'right' : 'left', m = S.left ? -1 : 1;
    this.hurtFlash = damp(this.hurtFlash, 0, 3.5, dt); if (live && this.hp > 0 && this.time - this.lastHurt > 6 && this.hp < g.diff.regen) this.hp = Math.min(g.diff.regen, this.hp + 4 * dt);
    if (live && (main.aDown || off.aDown)) this.toggle();
    for (const [s, w] of [[sideM, this.main], [sideO, this.off]] as const) { const G = this.gloves[s]; G.position.copy(w.pos); G.quaternion.copy(w.quat); this.forearm(G, s === 'left' ? -1 : 1); G.visible = g.input.mode !== 'desktop' && this.g.input[s].tracked; }
    const melee = this.mode === 'melee'; this.sword.visible = melee; this.shield.visible = this.shieldUp; this.bow.root.visible = !melee;
    // sword
    _q.setFromAxisAngle(_v.set(1, 0, 0), -[0, 0.3, 0.6][S.swordTilt]); this.sword.position.copy(this.main.pos); this.sword.quaternion.copy(this.main.quat).multiply(_q);
    this.pb0.copy(this.blade0); this.pb1.copy(this.blade1); this.blade0.set(0, 0, -BLADE_START).applyQuaternion(this.sword.quaternion).add(this.main.pos); this.blade1.set(0, 0, -BLADE_END).applyQuaternion(this.sword.quaternion).add(this.main.pos);
    _v.set(0, 0, -BLADE_END).applyQuaternion(_q.premultiply(main.quat)).add(main.pos); // tip relative to the play space, so walking is not a swing
    if (this.fresh) { this.pb0.copy(this.blade0); this.pb1.copy(this.blade1); this.lt.copy(_v); this.tipSpeed = 0; this.fresh = false; } if (dt > 0) this.tipSpeed = Math.max(_v.distanceTo(this.lt) / dt, this.tipSpeed * Math.exp(-16 * dt)); this.lt.copy(_v);
    if (melee && this.tipSpeed > SWISH && this.time - this.swished > 0.35) { this.swished = this.time; this.swish = g.audio.playMoving('swing', this.swishAt(), clamp(0.35 + (this.tipSpeed - SWISH) * 0.11, 0, 1), clamp(0.85 + (this.tipSpeed - SWISH) * 0.04, 0.85, 1.3)); } else if (this.time - this.swished < 0.5) this.swish?.(this.swishAt());
    g.fx.sword(melee ? this.blade0 : null, melee ? this.blade1 : null, this.tipSpeed); if (melee && live) this.strike();
    // shield: faces where the fist or the back of the forearm points
    if (S.shieldArm) this.shieldDir.set(-m, -0.25, -0.1); else this.shieldDir.set(-0.45 * m, -0.68, -0.55); this.shieldDir.normalize().applyQuaternion(this.off.quat); _w.set(0, 0, -1).applyQuaternion(this.off.quat); lookQuat(this.shieldDir, _w, this.shield.quaternion); this.shield.position.copy(this.off.pos).addScaledVector(this.shieldDir, 0.03); this.shieldPos.copy(this.off.pos).addScaledVector(this.shieldDir, 0.09);
    if (!melee) this.archery(live, main, off); else { this.nock.visible = false; }
  }

  private strike() {
    if (this.tipSpeed < 1.7) return; const g = this.g, N = 5;
    for (const e of g.enemies) {
      if (!e.alive || this.time - (this.cool.get(e) ?? -9) < 0.3) continue; if (_v.copy(e.pos).setY(this.head.y).distanceTo(this.head) > 3.4) continue;
      let v: Volume | null = null; for (let i = 1; i <= N; i++) { const t = i / N; _a.lerpVectors(this.pb0, this.blade0, t); _b.lerpVectors(this.pb1, this.blade1, t); const h = e.touch(_a, _b, 0.03, _p); if (h && (!v || !h.armor)) { v = h; _c1.copy(_p); if (!h.armor) break; } }
      if (!v) continue; this.cool.set(e, this.time); _w.subVectors(this.blade1, this.pb1); _w.y *= 0.3; _w.normalize(); _v.subVectors(e.pos, this.head).setY(0).normalize(); _w.addScaledVector(_v, 0.8).normalize();
      const dmg = clamp(14 + this.tipSpeed * 2.6, 16, 42), r = e.hit({ dmg, dir: _w.clone(), point: _c1.clone(), kind: 'blade', vol: v }), h = this.hands.main; g.stats.swings++;
      if (r === 'clang') { g.clang(_c1, e); h.pulse(1, 140); } else if (r === 'hurt') { g.audio.play('hit', _c1, 1); g.audio.play(e.kind === 'sky' ? 'wood' : 'bone', _c1, 0.7); g.fx.burst(_c1, '#ffe6b0', 12, 3.4, 0.05, 0.4, 7, _w); h.pulse(0.75, 70); }
    }
    if (this.cool.size > 30) this.cool.clear();
  }

  private archery(live: boolean, main: Hand, off: Hand) {
    const g = this.g, B = this.off, A = this.main, root = this.bow.root; root.position.copy(B.pos); const up = _w.set(0, 0, -1).applyQuaternion(B.quat).clone();
    const rest = _v.set(0, -0.86, -0.5).applyQuaternion(B.quat).clone(), sx = _a.copy(B.pos).addScaledVector(rest, -BOW_REST); // where the string sits when relaxed
    if (!this.drawing && live && main.trigger > 0.45 && A.pos.distanceTo(sx) < 0.32) { this.drawing = true; this.drawDist = 0; this.ticks = 0; g.audio.play('draw', A.pos, 0.7); main.pulse(0.4, 40); }
    if (this.drawing) {
      const dir = _p.subVectors(B.pos, A.pos), l = dir.length(); dir.normalize(); if (l < 0.05) dir.copy(rest); lookQuat(dir, up, root.quaternion); this.drawDist = clamp(l - BOW_REST, 0, 0.55); this.bow.pull(this.drawDist);
      const tk = Math.floor(this.drawDist / 0.06); if (tk !== this.ticks) { if (tk > this.ticks) main.pulse(0.15 + tk * 0.05, 18); this.ticks = tk; } const back = Math.max(BOW_REST + this.drawDist, 0.2); this.nock.visible = true; this.nock.quaternion.copy(root.quaternion); this.nock.position.copy(B.pos).addScaledVector(dir, 0.73 - back);
      const pow = clamp(this.drawDist / 0.42);
      if (main.trigger <= 0.45 || main.trigUp) { this.drawing = false; if (pow > 0.18 && live) { g.shots.arrow(this.nock.position, g.assist(this.nock.position, dir.clone()), pow); g.audio.play('bow', B.pos, 1, 0.9 + pow * 0.2); main.pulse(0.6, 50); off.pulse(0.8, 60); g.stats.arrows++; } this.drawDist = 0; }
    } else { lookQuat(rest, up, root.quaternion); this.bow.pull(0); this.nock.visible = main.trigger < 0.45 && A.pos.distanceTo(sx) < 0.32; if (this.nock.visible) { this.nock.quaternion.copy(root.quaternion); this.nock.position.copy(B.pos).addScaledVector(rest, 0.73 - 0.2); } }
  }

  /** Does the segment pass through the shield (or the sword, if allowed)? Returns the point where it was stopped. */
  guard(a: Vector3, b: Vector3, out: Vector3, sword = true): 'shield' | 'sword' | null {
    if (this.shieldUp) { const n = this.shieldDir, da = _v.subVectors(a, this.shieldPos).dot(n), db = _w.subVectors(b, this.shieldPos).dot(n); const near = segSeg(a, b, this.shieldPos, this.shieldPos, _c1, _c2); if (near < 0.17 || (da * db <= 0 && (() => { const t = da / (da - db || 1e-6); _c1.lerpVectors(a, b, t); return _c1.distanceTo(this.shieldPos) < 0.42; })())) { out.copy(_c1); return 'shield'; } }
    if (sword && this.mode === 'melee') { if (segSeg(a, b, this.blade0, this.blade1, _c1, _c2) < 0.09) { out.copy(_c1); return 'sword'; } }
    return null;
  }
  /** Is a melee attack from this spot stopped? Generous on purpose: the shield only has to be roughly in the way. */
  blocks(from: Vector3): 'shield' | 'sword' | null {
    _a.set(from.x - this.head.x, 0, from.z - this.head.z).normalize(); const body = this.head.y - 0.35;
    if (this.shieldUp) { _b.subVectors(this.shieldPos, this.head); const fwd = _b.x * _a.x + _b.z * _a.z, side = Math.abs(_b.x * _a.z - _b.z * _a.x); if (fwd > 0.12 && side < 0.38 && Math.abs(this.shieldPos.y - body) < 0.5) return 'shield'; }
    if (this.mode === 'melee') { _p.set(this.head.x, body, this.head.z).addScaledVector(_a, 0.15); _b.set(from.x, body + 0.35, from.z); if (segSeg(_p, _b, this.blade0, this.blade1, _c1, _c2) < 0.17) return 'sword'; }
    return null;
  }
  bodyHit(a: Vector3, b: Vector3, r: number): boolean { _a.copy(this.head).y += 0.05; _b.set(this.head.x, Math.max(0.5, this.head.y - 0.85), this.head.z); return segSeg(a, b, _a, _b, _c1, _c2) < r + 0.17; }
}
