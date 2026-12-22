import { ExtrudeGeometry, Mesh, Shape, Vector3 } from 'three';
import { geo, part, prop } from '../core/kit';
import { clamp, range, rnd, v3 } from '../core/util';
import type { Game } from './game';

interface Drop { m: Mesh; on: boolean; t: number; vy: number; }
const LIFE = 16, _a = v3(), _b = v3();
/** A plump heart, about 36 cm wide, with its middle at the origin. */
function heart() { const h = new Shape(); h.moveTo(0, -0.17); h.bezierCurveTo(-0.24, 0, -0.17, 0.18, -0.07, 0.15); h.bezierCurveTo(-0.03, 0.14, 0, 0.11, 0, 0.08); h.bezierCurveTo(0, 0.11, 0.03, 0.14, 0.07, 0.15); h.bezierCurveTo(0.17, 0.18, 0.24, 0, 0, -0.17); const g = new ExtrudeGeometry(h, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 4, curveSegments: 9 }); g.translate(0, 0, -0.015); return g; }
/** Hearts that some enemies leave behind. Walk over one, or reach for it, to get health back. */
export class Pickups {
  drops: Drop[] = []; private since = 0; private told = false;
  constructor(private g: Game) {
    const R = '#ff3348', o = { glow: 0.75, rough: 0.25 }; for (let i = 0; i < 5; i++) { const m = prop([part(heart(), R, { p: [0, 0, 0], ...o }), part(geo.torus(0.27, 0.016, 28, 6), '#ffd84a', { p: [0, 0, 0], glow: 0.9, metal: 0.6 })]) as Mesh; m.visible = false; m.castShadow = false; g.scene.add(m); this.drops.push({ m, on: false, t: 0, vy: 0 }); }
  }
  clear() { for (const d of this.drops) { d.on = false; d.m.visible = false; } }
  /** An enemy has fallen; now and then it leaves a heart, more often when the player is badly hurt or has waited long. */
  fallen(at: Vector3, always: boolean) {
    const p = this.g.player, k = this.g.diff.hearts; this.since++; if (!always && rnd() > k + (p.hp < 40 ? 0.25 : 0) && !(this.since >= 4 && p.hp < 65)) return; const d = this.drops.find((x) => !x.on); if (!d) return; this.since = 0;
    _a.set(at.x, 0, at.z); const R = this.g.arena.R - 1.4, l = Math.hypot(_a.x, _a.z); if (l > R) _a.multiplyScalar(R / l); this.g.arena.collide(_a, 0.45); d.m.position.set(_a.x, clamp(at.y + 0.9, 0.9, 6), _a.z); d.on = d.m.visible = true; d.t = 0; d.vy = 2.6; this.g.audio.play('drop', d.m.position, 1);
    if (!this.told && this.g.phase === 'fight') { this.told = true; this.g.banner.show('A heart!', 'Walk over hearts to get health back', p.head, p.yaw, 3); }
  }
  update(dt: number) {
    const g = this.g, p = g.player; for (const d of this.drops) {
      if (!d.on) continue; d.t += dt; const q = d.m.position; d.vy -= 9 * dt; q.y += d.vy * dt; const rest = 0.95 + 0.07 * Math.sin(d.t * 3); if (q.y < rest) { q.y = rest; d.vy = Math.max(0, -d.vy * 0.35); } d.m.rotation.y += dt * 2; const left = LIFE - d.t; d.m.visible = left > 4 || Math.sin(left * 14) > -0.2; d.m.scale.setScalar(clamp(d.t * 5) * (1 + 0.08 * Math.sin(d.t * 6)));
      if (rnd() < dt * 22) g.fx.mote(_a.set(q.x + range(-0.16, 0.16), range(0.05, 0.5), q.z + range(-0.16, 0.16)), _b.set(0, range(1.4, 2.4), 0), '#ff8a94', 0.06, 1.2); g.fx.shadow(q.x, q.z, 0.2);
      if (p.hp > 0 && p.hp < 100 && d.t > 0.35 && (Math.hypot(p.head.x - q.x, p.head.z - q.z) < 0.75 || Math.min(q.distanceTo(p.main.pos), q.distanceTo(p.off.pos)) < 0.35)) { p.hp = Math.min(100, p.hp + g.diff.heart); g.stats.hearts++; d.on = d.m.visible = false; g.audio.play('heal', null, 0.9, 1.15); g.fx.burst(q, '#ff8a94', 26, 2.6, 0.08, 0.8, 1); for (const h of [p.hands.main, p.hands.off]) h.pulse(0.5, 120); }
      else if (left <= 0) { d.on = d.m.visible = false; g.fx.burst(q, '#ff8a94', 8, 1.2, 0.05, 0.5, 1); }
    }
  }
}
