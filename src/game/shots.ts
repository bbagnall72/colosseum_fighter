import { DynamicDrawUsage, InstancedMesh, Matrix4, Object3D, Quaternion, Scene, Vector3 } from 'three';
import { charMaterial } from '../core/kit';
import { lookQuat, range, UP, v3 } from '../core/util';
import { arrowGeometry, dartGeometry } from '../models/weapons';
import type { Enemy } from '../enemies/base';
import type { Game } from './game';

interface Shot { on: boolean; stuck: boolean; pos: Vector3; vel: Vector3; q: Quaternion; life: number; dmg: number; bone: Object3D | null; m: Matrix4; owner: { gone: boolean } | null; spin: number; dead: boolean; }
const mk = (): Shot => ({ on: false, stuck: false, pos: v3(), vel: v3(), q: new Quaternion(), life: 0, dmg: 0, bone: null, m: new Matrix4(), owner: null, spin: 0, dead: false });
const _m = new Matrix4(), _n = v3(), _p = v3(), _d = v3(), ONE = v3(1, 1, 1), ZERO = new Matrix4().makeScale(0, 0, 0), _q = new Quaternion();

/** Arrows from the player and darts from sky beasts. Each kind is one instanced draw call. */
export class Shots {
  arrows = Array.from({ length: 28 }, mk); darts = Array.from({ length: 48 }, mk); private am: InstancedMesh; private dm: InstancedMesh; private ai = 0; private di = 0;
  constructor(private g: Game, scene: Scene) { const mat = charMaterial(); this.am = new InstancedMesh(arrowGeometry(), mat, 28); this.dm = new InstancedMesh(dartGeometry(), mat, 48); for (const m of [this.am, this.dm]) { m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); scene.add(m); } }
  private fire(s: Shot, p: Vector3, v: Vector3, dmg: number, life: number) { s.on = true; s.stuck = s.dead = false; s.bone = null; s.owner = null; s.spin = 0; s.pos.copy(p); s.vel.copy(v); s.dmg = dmg; s.life = life; lookQuat(v, UP, s.q); }
  arrow(p: Vector3, dir: Vector3, pow: number) { this.fire(this.arrows[this.ai++ % 28], p, _n.copy(dir).multiplyScalar(10 + 22 * pow), 18 + 34 * pow, 12); }
  dart(p: Vector3, dir: Vector3, speed: number, dmg: number) { this.fire(this.darts[this.di++ % 48], p, _n.copy(dir).multiplyScalar(speed), dmg, 5); }
  clear() { for (const s of [...this.arrows, ...this.darts]) s.on = false; }

  update(dt: number) {
    const g = this.g;
    this.arrows.forEach((s, i) => {
      if (s.on && (s.life -= dt) <= 0) s.on = false; if (s.on && s.bone && (!s.owner || s.owner.gone)) s.on = false; if (!s.on) { this.am.setMatrixAt(i, ZERO); return; }
      if (s.bone) { _m.multiplyMatrices(s.bone.matrixWorld, s.m); this.am.setMatrixAt(i, _m); return; }
      if (!s.stuck) {
        s.vel.y -= (s.dead ? 9.8 : 4.5) * dt; _n.copy(s.pos).addScaledVector(s.vel, dt);
        if (!s.dead) { let best: Enemy | null = null; for (const e of g.enemies) { if (!e.alive) continue; if (e.pos.distanceTo(s.pos) > 4 + s.vel.length() * dt) continue; const v = e.touch(s.pos, _n, 0.035, _p); if (!v) continue; best = e; const r = e.hit({ dmg: s.dmg, dir: _d.copy(s.vel).normalize().clone(), point: _p.clone(), kind: 'arrow', vol: v });
            if (r === 'clang') { g.clang(_p, e); s.dead = true; s.life = 2; _n.copy(_p).addScaledVector(_d, -0.12); s.vel.multiplyScalar(-0.16); s.vel.x += range(-1.5, 1.5); s.vel.y = range(1.5, 3); s.vel.z += range(-1.5, 1.5); s.spin = range(9, 16); }
            else if (r === 'hurt') { g.audio.play('thunk', _p, 1.1); g.audio.play(e.kind === 'sky' ? 'wood' : 'hit', _p, 0.8); g.fx.burst(_p, '#ffe6b0', 10, 2.6, 0.05, 0.4, 6); g.stats.arrowHits++; s.pos.copy(_p).addScaledVector(_d, 0.1); lookQuat(s.vel, UP, s.q); s.bone = v.bone; s.owner = e; s.life = 6; _m.compose(s.pos, s.q, ONE); s.m.copy(v.bone.matrixWorld).invert().multiply(_m); }
            else best = null; if (best) break; } if (best && s.bone) { this.am.setMatrixAt(i, _m); return; }
          if (!best && g.practise(s.pos, _n, _p)) { s.pos.copy(_p); lookQuat(s.vel, UP, s.q); s.stuck = true; s.life = 25; this.am.setMatrixAt(i, _m.compose(s.pos, s.q, ONE)); return; }
          const fan = best ? null : g.arena.fans?.hit(s.pos, _n, g); if (fan) { g.onFan(); fan.o.updateMatrix(); s.pos.copy(fan.o.position); s.pos.y += 0.5; lookQuat(s.vel, UP, s.q); s.bone = fan.o; s.owner = fan; s.life = 12; _m.compose(s.pos, s.q, ONE); s.m.copy(fan.o.matrix).invert().multiply(_m); this.am.setMatrixAt(i, _m); return; } }
        s.pos.copy(_n); if (s.dead) { s.q.premultiply(_q.setFromAxisAngle(_d.set(1, 0, 0), s.spin * dt)); if (s.pos.y < 0.03) { s.pos.y = 0.03; s.vel.set(0, 0, 0); s.spin = 0; } } else { lookQuat(s.vel, UP, s.q); if (g.arena.blocked(s.pos)) { s.stuck = true; s.life = 5; g.audio.play('thunk', s.pos, 0.6); g.fx.puff(s.pos, g.arena.T.dust, 3, 0.5, 0.2, 0.5); } else if (Math.random() < dt * 50) g.fx.mote(s.pos, _d.set(0, 0, 0), '#ffdf9a', 0.035, 0.25); }
      }
      this.am.setMatrixAt(i, _m.compose(s.pos, s.q, ONE));
    });
    this.darts.forEach((s, i) => {
      if (s.on && (s.life -= dt) <= 0) s.on = false; if (!s.on) { this.dm.setMatrixAt(i, ZERO); return; }
      if (!s.stuck) {
        s.vel.y -= (s.dead ? 9.8 : 0.6) * dt; _n.copy(s.pos).addScaledVector(s.vel, dt);
        if (!s.dead) {
          const b = g.player.guard(s.pos, _n, _p); if (b) { s.dead = true; s.life = 1.6; _n.copy(_p); s.vel.multiplyScalar(-0.3); s.vel.x += range(-1, 1); s.vel.y = range(1, 2.6); s.spin = range(10, 20); g.audio.play(b === 'shield' ? 'wood' : 'parry', _p, b === 'shield' ? 0.9 : 0.5); g.fx.burst(_p, '#ffe0a0', 5, 1.8, 0.04, 0.3, 6); g.stats.blocks++; (b === 'shield' ? g.player.hands.off : g.player.hands.main).pulse(0.5, 45); }
          else if (g.player.bodyHit(s.pos, _n, 0.02)) { s.on = false; g.hurt(s.dmg, s.pos, 'dart'); this.dm.setMatrixAt(i, ZERO); return; }
        }
        s.pos.copy(_n); if (s.dead) { s.q.premultiply(_q.setFromAxisAngle(_d.set(1, 0.3, 0).normalize(), s.spin * dt)); if (s.pos.y < 0.02) { s.pos.y = 0.02; s.vel.set(0, 0, 0); s.spin = 0; } } else { lookQuat(s.vel, UP, s.q); if (g.arena.blocked(s.pos)) { s.stuck = true; s.life = 3; g.audio.play('thunk', s.pos, 0.35, 1.5); } }
      }
      this.dm.setMatrixAt(i, _m.compose(s.pos, s.q, ONE));
    });
    this.am.instanceMatrix.needsUpdate = this.dm.instanceMatrix.needsUpdate = true;
  }
}
