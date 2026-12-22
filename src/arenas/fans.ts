import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, Quaternion, Vector3 } from 'three';
import type { Game } from '../game/game';
import { charMaterial, geo, merge, part } from '../core/kit';
import { clamp, range, segSeg, smooth, TAU, v3 } from '../core/util';

/** The ways a spectator can go. */
type Act = 'dive' | 'top' | 'plank' | 'encore' | 'domino';
const ACTS: Act[] = ['dive', 'top', 'plank', 'encore', 'domino'], MAX = 10, NONE = new Matrix4().makeScale(0, 0, 0);
interface Fan { gone: boolean; first: boolean; i: number; act: Act; t: number; wait: number; o: Object3D; home: Vector3; inward: Vector3; side: number; vel: Vector3; turn: number; bounces: number; size: number; flail: number; dead: boolean; ghost: number; ghostAt: Vector3; slot: number; q0: Quaternion; }
const _a = v3(), _b = v3(), _c1 = v3(), _c2 = v3(), _q = new Quaternion(), _m = new Matrix4(), Y = v3(0, 1, 0);

/** Spectators who have been hit by an arrow. They make a show of it, a small ghost floats off, and later somebody new takes the seat. */
export class Fans {
  private down: Fan[] = []; private bodies: InstancedMesh; private ghosts: InstancedMesh; private flail = new InstancedBufferAttribute(new Float32Array(MAX), 1); private U = { value: 0 }; private n = 0; private empty: { i: number; t: number; m: Matrix4 }[] = []; private seat = new Matrix4();
  constructor(private crowd: InstancedMesh, private R: number, private ground: (d: number) => number) {
    const mat = new MeshLambertMaterial({ vertexColors: true }); mat.onBeforeCompile = (s) => { s.uniforms.uT = this.U; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; attribute float flail;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif(abs(position.x)>.13) transformed.y+=flail*.34*sin(uT*31.+sign(position.x)*1.6)*(position.y-.2);'); };
    const g = crowd.geometry.clone(); g.setAttribute('flail', this.flail); this.bodies = new InstancedMesh(g, mat, MAX); for (let i = 0; i < MAX; i++) this.bodies.setColorAt(i, new Color('#ffffff'));
    const W = '#f4fbff', wing = (s: number) => part(geo.sphere(0.16, 10, 6), W, { p: [s * 0.2, 0.34, 0.08], s: [1.1, 0.5, 0.16], r: [0, s * -0.5, s * 0.6], glow: 0.9 });
    this.ghosts = new InstancedMesh(merge([part(geo.dome(0.17, 0.5, 14, 7), W, { p: [0, 0.4, 0], s: [1, 1.2, 1], glow: 0.8 }), part(geo.cyl(0.17, 0.2, 0.36, 14), W, { p: [0, 0.22, 0], glow: 0.7 }), wing(1), wing(-1), part(geo.torus(0.12, 0.018, 18, 6), '#ffd84a', { p: [0, 0.72, 0], r: [Math.PI / 2, 0, 0], glow: 1.8 }), ...[-1, 1].map((s) => part(geo.sphere(0.024, 7, 5), '#20304a', { p: [s * 0.065, 0.45, 0.155] })), part(geo.sphere(0.03, 8, 6), '#20304a', { p: [0, 0.36, 0.17], s: [1, 1.4, 0.5] })]), charMaterial(), MAX);
    for (const m of [this.bodies, this.ghosts]) { m.frustumCulled = false; m.count = 0; crowd.parent!.add(m); }
  }
  /** The first spectator an arrow passes through, or null. What comes back holds the arrow while they fall. */
  hit(p: Vector3, q: Vector3, g: Game): { gone: boolean; o: Object3D } | null {
    const d = Math.hypot(q.x, q.z); if (d < this.R + 0.4 || d > this.R + 7.4 || this.down.length >= MAX) return null; const A = this.crowd.instanceMatrix.array, n = this.crowd.count; let best = -1, k = 9;
    for (let i = 0; i < n; i++) { const j = i * 16, x = A[j + 12], y = A[j + 13], z = A[j + 14]; if (A[j] === 0 && A[j + 2] === 0) continue; if (Math.abs(x - q.x) > 1 || Math.abs(z - q.z) > 1 || Math.abs(y - q.y) > 1.6) continue; const m = segSeg(p, q, _a.set(x, y + 0.15, z), _b.set(x, y + 0.95, z), _c1, _c2); if (m < 0.27 && m < k) { k = m; best = i; } }
    if (best < 0) return null; const act = ACTS[this.n++ % ACTS.length], f = this.fell(best, act, 0); g.audio.play('yelp', f.home, 1.5, range(0.8, 1.35)); g.audio.play('thunk', f.home, 0.9);
    if (act === 'domino') { const row = Math.hypot(f.home.x, f.home.z); for (let s = 1; s <= 4 && this.down.length < MAX; s++) { const w = (s * 1.02 * f.side) / row, c = Math.cos(w), t = Math.sin(w), x = f.home.x * c - f.home.z * t, z = f.home.x * t + f.home.z * c; for (let i = 0; i < n; i++) { const j = i * 16; if (Math.abs(A[j + 13] - f.home.y) < 0.1 && Math.hypot(A[j + 12] - x, A[j + 14] - z) < 0.5) { this.fell(i, 'domino', s * 0.24).side = f.side; break; } } } }
    return f;
  }
  private fell(i: number, act: Act, wait: number): Fan {
    this.crowd.getMatrixAt(i, _m); const o = new Object3D(); _m.decompose(o.position, o.quaternion, o.scale); const home = o.position.clone(); this.empty.push({ i, t: 0, m: _m.clone() }); this.crowd.setMatrixAt(i, NONE); this.crowd.instanceMatrix.needsUpdate = true;
    const f: Fan = { gone: false, first: !wait, i, act, t: 0, wait, o, home, inward: v3(-home.x, 0, -home.z).normalize(), side: Math.random() < 0.5 ? -1 : 1, vel: v3(), turn: 0, bounces: 0, size: o.scale.x, flail: 0, dead: false, ghost: -1, ghostAt: v3(), slot: this.down.length, q0: o.quaternion.clone() }; this.down.push(f); this.tint(); return f;
  }
  private tint() { const c = new Color(); this.down.forEach((f, k) => { f.slot = k; this.crowd.getColorAt(f.i, c); this.bodies.setColorAt(k, c); }); this.bodies.instanceColor!.needsUpdate = true; }
  /** Lies down by turning round an axis; 0 is upright, 1 is flat. */
  private lean(f: Fan, k: number, axis: Vector3) { f.o.quaternion.copy(f.q0).premultiply(_q.setFromAxisAngle(axis, k * 1.5)); f.o.position.copy(f.home).addScaledVector(Y, 0.13 * Math.min(1, Math.abs(k)) * f.size); }
  private end(f: Fan, g: Game) { if (f.dead) return; f.dead = true; f.flail = 0; f.ghost = 0; f.ghostAt.copy(f.o.position); g.audio.play('angel', f.o.position, 0.8, range(0.9, 1.15)); }
  update(dt: number, g: Game) {
    this.U.value += dt; if (!this.down.length && !this.empty.length) return; let left = false;
    for (const f of this.down) {
      if ((f.wait -= dt) > 0) continue; const t0 = f.t; f.t += dt; const t = f.t, o = f.o, at = (s: number) => t0 < s && t >= s;
      if (f.act === 'dive') { // springs up, sails over the wall, bounces across the arena
        if (t < 0.45) { f.flail = 1; o.position.y = f.home.y + 0.25 * Math.abs(Math.sin(t * 21)); } else if (!f.dead) {
          if (t0 < 0.45) { f.vel.copy(f.inward).multiplyScalar(range(3.6, 5.2)); f.vel.y = 5.4; f.turn = 9; g.audio.play('boing', o.position, 1); } f.vel.y -= 9.8 * dt; o.position.addScaledVector(f.vel, dt); _a.set(-f.inward.z, 0, f.inward.x).negate(); o.quaternion.premultiply(_q.setFromAxisAngle(_a, -f.turn * dt));
          const y = this.ground(Math.hypot(o.position.x, o.position.z)) + 0.16; if (o.position.y < y && f.vel.y < 0) { o.position.y = y; f.bounces++; g.fx.puff(o.position, g.arena.T.dust, 5, 1.2, 0.35, 0.7); if (f.bounces > 2) { o.quaternion.copy(f.q0).premultiply(_q.setFromAxisAngle(_a, -1.5)); g.audio.play('thunk', o.position, 0.8, 0.7); this.end(f, g); } else { g.audio.play('boing', o.position, 1, 1 + 0.25 * f.bounces); f.vel.y = 4.6 / f.bounces; f.vel.x *= 0.6; f.vel.z *= 0.6; f.turn *= 0.8; } } }
      } else if (f.act === 'top') { // spins like a top, rises, wobbles and drops
        const k = clamp(t / 1.7); f.flail = 0.6; if (t < 1.7) { o.quaternion.copy(f.q0).premultiply(_q.setFromAxisAngle(Y, t * t * 11)); o.quaternion.premultiply(_q.setFromAxisAngle(f.inward, 0.35 * k * Math.sin(t * 13))); o.position.y = f.home.y + 1.1 * smooth(k); if (at(0.05)) g.audio.play('whirl', f.home, 1); } else { const q = clamp((t - 1.7) / 0.28); this.lean(f, q * q * f.side, f.inward); o.position.y += 1.1 * (1 - q * q); if (at(1.98)) { g.audio.play('thunk', f.home, 1, 0.7); g.fx.puff(f.home, '#ffffff', 6, 1, 0.3, 0.6); this.end(f, g); } }
      } else if (f.act === 'plank') { // goes over as stiff as a board, then lifts one last finger
        const q = clamp((t - 0.55) / 0.8), k = q * q * q, b = t > 1.35 ? 0.16 * Math.abs(Math.sin((t - 1.35) * 9)) * Math.exp(-(t - 1.35) * 4) : 0; this.lean(f, (k - b) * f.side, f.inward); if (at(1.35)) g.audio.play('wood', f.home, 1.6, 0.6); f.flail = t > 2.1 && t < 2.6 ? 1 : 0; if (at(2.6)) this.end(f, g);
      } else if (f.act === 'encore') { // falls, gets up to take a bow, and falls again
        const k = t < 0.5 ? smooth(t / 0.5) : t < 1.3 ? 1 : t < 1.8 ? 1 - smooth((t - 1.3) / 0.5) : t < 3 ? 0 : smooth((t - 3) / 0.35); this.lean(f, k * f.side, f.inward); if (at(0.5) || at(3.35)) g.audio.play('thunk', f.home, 0.9, 0.8); if (t > 1.8 && t < 3) { _a.set(-f.inward.z, 0, f.inward.x); const w = Math.sin((t - 1.8) / 1.2 * TAU); o.quaternion.premultiply(_q.setFromAxisAngle(_a, 0.5 * Math.abs(w))); } if (at(3)) g.audio.play('yelp', f.home, 1.2, 1.5); f.flail = t < 0.5 || (t > 2.9 && t < 3.3) ? 1 : 0; if (at(3.5)) this.end(f, g);
      } else { // knocks the whole row over; the neighbours get up again
        const q = clamp(t / 0.42); this.lean(f, q * q * -f.side * 0.92, f.inward); f.flail = t < 0.42 ? 0.8 : 0; if (at(0.42)) g.audio.play('wood', f.home, 1.1, range(0.8, 1.2)); if (f.first === false) { if (t > 2.4) { this.lean(f, (1 - smooth((t - 2.4) / 0.5)) * -f.side * 0.92, f.inward); if (t > 2.9) { f.gone = true; const e = this.empty.find((x) => x.i === f.i); if (e) e.t = 99; } } } else if (at(1)) this.end(f, g);
      }
      if (f.ghost >= 0) f.ghost += dt; if (f.dead && f.ghost > 6) { o.scale.setScalar(Math.max(0.001, f.size * (1 - (f.ghost - 6) * 2.5))); if (f.ghost > 6.4) f.gone = true; } if (f.gone) left = true;
    }
    if (left) { this.down = this.down.filter((f) => !f.gone); this.tint(); }
    let k = 0; for (const f of this.down) { f.o.updateMatrix(); f.o.matrixWorld.copy(f.o.matrix); this.bodies.setMatrixAt(f.slot, f.o.matrix); this.flail.setX(f.slot, f.flail); if (f.ghost >= 0 && f.ghost < 4) { const u = f.ghost, s = 1.25 * f.size * smooth(u / 0.4) * (1 - smooth((u - 3.2) / 0.8)); _a.copy(f.ghostAt).addScaledVector(Y, 0.3 + u * 1.15).addScaledVector(f.inward, 0.2 + 0.25 * Math.sin(u * 3)); _q.setFromAxisAngle(Y, Math.atan2(f.inward.x, f.inward.z) + 0.3 * Math.sin(u * 4)); this.ghosts.setMatrixAt(k++, _m.compose(_a, _q, _b.setScalar(Math.max(0.001, s)))); } }
    this.bodies.count = this.down.length; this.ghosts.count = k; this.bodies.instanceMatrix.needsUpdate = this.ghosts.instanceMatrix.needsUpdate = this.flail.needsUpdate = true;
    // after a while someone else takes the seat
    this.empty = this.empty.filter((e) => { e.t += dt; const u = e.t >= 99 ? 1 : clamp((e.t - 14) / 0.4); if (u <= 0) return true; this.crowd.setMatrixAt(e.i, this.seat.copy(e.m).scale(_b.setScalar(smooth(u)))); this.crowd.instanceMatrix.needsUpdate = true; return u < 1; });
  }
  dispose() { this.bodies.geometry.dispose(); (this.bodies.material as MeshLambertMaterial).dispose(); this.bodies.dispose(); this.ghosts.dispose(); (this.ghosts.material as MeshLambertMaterial).dispose(); }
}
