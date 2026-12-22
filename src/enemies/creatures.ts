import { Color, Vector3 } from 'three';
import type { LoopHandle } from '../core/audio';
import { RigDef } from '../core/kit';
import type { Game } from '../game/game';
import { bruteDef, healerDef, RaiderKind, raiderDef, skyDef, toiletDef } from '../models/creatures';
import { birdDoctor, stump, toadstool } from '../models/healers';
import { pilot, puffer, wasp } from '../models/skybeasts';
import { BRUTE_DESIGNS } from '../models/brutes';
import { FIGHTER_DESIGNS } from '../models/fighters';
import { gentleman, gladiator, swamp } from '../models/toilets';
import { clamp, damp, lerp, range, rnd, smooth, v3, wrapAngle } from '../core/util';
import type { Looks } from '../game/looks';
import { Enemy, Hit, HitResult, Volume } from './base';

/** 'toilet' is the plain white one the player meets first. */
export type ToiletStyle = 'toilet' | 'gentleman' | 'swamp' | 'gladiator';
/** 'healer' is the bird doctor the player meets first; 'sky' is the barrel. */
export type HealerStyle = 'healer' | 'hermit' | 'toadstool' | 'stump';
export type SkyStyle = 'sky' | 'wasp' | 'puffer' | 'pilot';
export type EnemyType = RaiderKind | 'brute' | HealerStyle | SkyStyle | ToiletStyle | 'king' | 'dummy';
const defs = new Map<string, RigDef>();
const def = (k: string, f: () => RigDef) => { let d = defs.get(k); if (!d) defs.set(k, (d = f())); return d; };
const MODELS: Record<Exclude<EnemyType, 'dummy'>, () => RigDef> = {
  club: () => raiderDef('club'), sword: () => raiderDef('sword'), axe: () => raiderDef('axe'), brute: bruteDef, healer: birdDoctor, hermit: healerDef, toadstool, stump, sky: skyDef, wasp, puffer, pilot,
  toilet: () => toiletDef(), gentleman, swamp, gladiator, king: () => toiletDef(true),
};
/** Every creature, so all of them can be built before the first fight. */
export const ALL_TYPES = Object.keys(MODELS) as EnemyType[];
export const defOf = (k: EnemyType) => { const m = k === 'dummy' ? 'club' : k; return def(m, MODELS[m]); };

const _a = v3(), _b = v3(), _c = v3(), RED = new Color('#ff3a10');

/** The model of a ground fighter or brute in one of its looks. */
const lookOf = (k: RaiderKind | 'brute', look: string) => (look === 'a' ? defOf(k) : def(k + '-' + look, () => (k === 'brute' ? BRUTE_DESIGNS[look]() : FIGHTER_DESIGNS[look](k))));
/** Builds every model the current looks need, so nothing is made during a fight. */
export const buildModels = (l: Looks) => { for (const k of ALL_TYPES) defOf(k); for (const f of new Set(l.fighters.join(''))) for (const k of ['club', 'sword', 'axe'] as const) lookOf(k, f); for (const b of new Set(l.brutes.join(''))) lookOf('brute', b); };
let bruteTurn = 0; const nextBrute = (letters = 'a') => letters[bruteTurn++ % letters.length];
const oneOf = (letters: string | undefined) => (letters ? letters[Math.floor(rnd() * letters.length)] : 'a');

/* ---------------- Ground fighters: walk in, circle, wind up, strike, recover ---------------- */
abstract class Melee extends Enemy {
  speed = 1.5; reach = 1.35; dmg = 10; windup = 0.75; recover = 1.1; ring = 2.7; heavy = false; private slot = range(-1, 1); private struck = false; protected walk = 0; private stepAt = 0;
  think(dt: number) {
    const g = this.g, p = g.player.head, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); this.vel.multiplyScalar(Math.exp(-9 * dt));
    if (this.entering) return this.enter(dt, 1.7);
    if (this.stagger > 0 && !(this.heavy && this.state === 'windup')) { g.release(this); if (this.state === 'windup' || this.state === 'strike') this.set('recover'); return; }
    if (this.state !== 'strike') this.face(p, this.state === 'windup' ? 2.2 : 5, dt);
    if (this.state === 'go') {
      const want = g.request(this); let r = this.reach * 0.88; if (!want) r = this.ring;
      const a = want ? Math.atan2(this.pos.x - p.x, this.pos.z - p.z) : g.frontAngle(this.slot + 0.12 * Math.sin(this.t * 0.5)); _a.set(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r); g.arena.collide(_a, this.radius);
      this.steer(_a, want ? this.speed : this.speed * 0.75, dt); if (d < 0.85) { this.fwd(_b); this.vel.addScaledVector(_b, -1.6); }
      if (want && d < this.reach + 0.12 && this.st > 0.35) { this.set('windup'); this.struck = false; g.audio.play(this.heavy ? 'roar' : 'grunt', this.pos, 0.8, range(0.9, 1.15)); }
    } else if (this.state === 'windup') { if (d > this.reach * 0.8) this.steer(p, this.speed * 0.6, dt); if (this.st > this.windup * g.diff.slow) { this.set('strike'); g.audio.play('swing', this.pos, 1, this.heavy ? 0.6 : 0.9); } }
    else if (this.state === 'strike') { if (!this.struck && this.st > 0.13) { this.struck = true; this.impact(); } if (this.state === 'strike' && this.st > 0.32) this.set('recover'); }
    else if (this.state === 'recover') { if (this.st > this.recover * g.diff.slow) { g.release(this); this.set('go'); } }
  }
  protected impact() { this.g.melee(this, this.dmg, this.reach + 0.45); }
  protected onHurt(h: Hit) { const k = this.heavy ? 0.7 : 2.2; this.knock.set(h.dir.x * k, 0, h.dir.z * k); const late = this.state === 'windup' && this.st > this.windup * this.g.diff.slow * 0.6; if (!late && (!this.heavy || h.dmg > 38)) this.stagger = 0.42; } // a blow that lands late in the wind-up does not stop it
  animate(dt: number) {
    const b = this.rig.b, s = Math.hypot(this.vel.x, this.vel.z), T = this.t, A = clamp(s / 1.2); this.walk += dt * (2.2 + s * (this.heavy ? 2.6 : 4.2)) * (s > 0.08 ? 1 : 0);
    if (s > 0.3 && this.walk - this.stepAt > Math.PI) { this.stepAt = this.walk; this.g.audio.play(this.heavy ? 'stomp' : 'step', this.pos, this.heavy ? 0.5 : 0.3, 1, 0.08); if (this.heavy) this.g.fx.puff(this.pos, this.g.arena.T.dust, 2, 0.6, 0.3, 0.6); }
    const w = Math.sin(this.walk), lift = (x: number) => Math.max(0, x), k = this.st, r = (o: { x: number }, v: number, q = 14) => { o.x = damp(o.x, v, q, dt); };
    r(b.legR.rotation, w * 0.6 * A); r(b.legL.rotation, -w * 0.6 * A); r(b.shinR.rotation, -lift(-Math.cos(this.walk)) * 0.9 * A - 0.08); r(b.shinL.rotation, -lift(Math.cos(this.walk)) * 0.9 * A - 0.08);
    b.hips.position.y = this.rig.rest[0].y + Math.abs(Math.cos(this.walk)) * 0.035 * A - 0.02 + Math.sin(T * 2) * 0.006; b.hips.rotation.z = Math.sin(this.walk) * 0.05 * A;
    let aR = 0.55 + Math.sin(T * 2) * 0.05, fR = 1.05, wp = -0.25, tx = 0.06, ty = 0, aL = 0.35 - w * 0.3 * A, fL = 0.8, sp = 10;
    if (this.state === 'windup') { const u = smooth(k / (this.windup * this.g.diff.slow * 0.8)); aR = lerp(0.6, 2.75, u); fR = lerp(1, 0.75, u); wp = lerp(-0.25, 0.5, u); tx = -0.2 * u; ty = -0.35 * u; aL = this.heavy ? aR * 0.8 : 0.9 * u; sp = 16; }
    else if (this.state === 'strike') { aR = 0.75; fR = 0.12; wp = -0.55; tx = 0.42; ty = 0.3; aL = this.heavy ? 0.8 : -0.3; sp = 26; }
    if (this.stagger > 0.15) { tx = -0.35; aR = 0.2; aL = 0.9; ty = 0.3 * Math.sin(T * 20) * this.stagger; sp = 14; }
    r(b.armR.rotation, aR, sp); r(b.foreR.rotation, fR, sp); r(b.weapon.rotation, wp, sp); r(b.torso.rotation, -tx, sp); b.torso.rotation.y = damp(b.torso.rotation.y, ty, sp, dt); r(b.armL.rotation, aL, sp); r(b.foreL.rotation, fL, sp); b.armR.rotation.z = 0.12; b.armL.rotation.z = -0.15;
    b.head.rotation.x = damp(b.head.rotation.x, tx * 0.8 + 0.05, 8, dt); b.head.rotation.y = 0.12 * Math.sin(T * 1.3); this.rig.mat.glow.value = this.state === 'windup' ? 1 + 2.2 * Math.abs(Math.sin(k * 14)) : 1;
  }
}

export class Raider extends Melee {
  kind: string; constructor(g: Game, k: RaiderKind) {
    super(g, lookOf(k, oneOf(g.looks.fighters[g.level])), 72 * g.diff.hp); this.kind = k; this.scale = range(0.94, 1.03); this.barY = 2.02;
    if (k === 'sword') { this.speed = 1.75; this.dmg = 11; this.windup = 0.65; } else if (k === 'axe') { this.speed = 1.4; this.dmg = 15; this.windup = 0.9; this.maxHp = this.hp = 95 * g.diff.hp; }
    this.vol('torso', [0, 0, 0], [0, 0.42, 0], 0.21); this.vol('head', [0, 0.1, 0], [0, 0.13, 0], 0.17); this.vol('hips', [0, -0.5, 0], [0, 0, 0], 0.17);
  }
}
export class Brute extends Melee {
  kind = 'brute'; constructor(g: Game) { super(g, lookOf('brute', nextBrute(g.looks.brutes[g.level])), 210 * g.diff.hp); this.speed = 1.05; this.reach = 1.75; this.dmg = 24; this.windup = 1.15; this.recover = 1.7; this.heavy = true; this.radius = 0.55; this.barY = 2.45; this.shadow = 0.72; this.ring = 3.3; this.scale = 1.02;
    this.vol('torso', [0, 0.1, 0], [0, 0.5, 0], 0.4); this.vol('head', [0, 0, -0.08], [0, 0, 0], 0.22); this.vol('hips', [0, -0.55, 0], [0, 0, 0], 0.27); this.vol('armR', [0, -0.35, 0], [0, 0, 0], 0.15); this.vol('armL', [0, -0.35, 0], [0, 0, 0], 0.15); }
  protected impact() { super.impact(); this.fwd(_a).multiplyScalar(1.35).add(this.pos); _a.y = 0.05; this.g.fx.puff(_a, this.g.arena.T.dust, 14, 2.2, 0.55, 0.9); this.g.audio.play('stomp', _a, 1.2); }
  protected deathSound() { this.g.audio.play('roar', this.pos, 1.1, 0.8); }
}

/** Harmless practice partner in the hall. It never dies. */
export class Dummy extends Enemy {
  kind = 'dummy'; counts = false; constructor(g: Game) { super(g, defOf('dummy'), 60); this.entering = false; this.barY = 2.02; this.vol('torso', [0, 0, 0], [0, 0.42, 0], 0.21); this.vol('head', [0, 0.1, 0], [0, 0.13, 0], 0.17); this.vol('hips', [0, -0.5, 0], [0, 0, 0], 0.17); }
  think(dt: number) { this.vel.set(0, 0, 0); this.face(this.g.player.head, 3, dt); if (this.t - this.lastHit > 3) this.hp = this.maxHp; }
  hit(h: Hit): HitResult { this.hp = Math.max(h.dmg + 1, this.hp); const r = super.hit(h); if (this.hp < 8) this.hp = this.maxHp; this.stagger = 0.4; return r; }
  animate(dt: number) { const b = this.rig.b, s = this.stagger; b.torso.rotation.x = damp(b.torso.rotation.x, s > 0 ? 0.4 : 0, 14, dt); b.torso.rotation.y = s * Math.sin(this.t * 30); b.armR.rotation.x = 0.15; b.armL.rotation.x = 0.15; b.weapon.rotation.x = -1.2; b.armR.rotation.z = 0.15; b.armL.rotation.z = -0.15; }
}

/* ---------------- Healer: keeps its distance and mends the others ---------------- */
export class Healer extends Enemy {
  kind = 'healer'; private target: Enemy | null = null; private pulse = 0; private raise = 0; private mush = v3(); private side = rnd() < 0.5 ? -1 : 1; healed = 0;
  constructor(g: Game, private style: HealerStyle = 'healer') { super(g, defOf(style), 55 * g.diff.hp); this.barY = style === 'stump' ? 2.25 : 2.05; if (style === 'toadstool') this.vol('head', [0, 0.2, 0.03], [0, 0.26, 0.03], 0.32); this.vol('hips', [0, -0.55, 0], [0, 0, 0], 0.27); this.vol('torso', [0, 0, 0], [0, 0.4, 0], 0.22); this.vol('head', [0, 0.08, 0], [0, 0.2, 0.03], 0.17); }
  think(dt: number) {
    const g = this.g, p = g.player.head; this.vel.multiplyScalar(Math.exp(-6 * dt)); if (this.entering) return this.enter(dt, 1.4); if (this.stagger > 0) { this.target = null; return; }
    const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    if (!this.target || !this.target.alive || this.target.hp >= this.target.maxHp || (this.pulse > 4 && this.state === 'heal')) { this.target = null; let best = 0.97; if (this.state !== 'rest' || this.st > 2.2) for (const e of g.enemies) if (e.alive && e !== this && e.counts && e.hp / e.maxHp < best && e.pos.distanceTo(this.pos) < 13) { best = e.hp / e.maxHp; this.target = e; } if (this.target) { this.pulse = 0; this.set('heal'); g.audio.play('mutter', this.pos, 0.8); } else if (this.state === 'heal') this.set('rest'); }
    if (this.target && this.state === 'heal') { this.face(this.target.pos, 5, dt); if (d < 2.6) this.away(p, 1.0, dt); if (this.st > 0.6) { this.pulse += dt; const v = 9 * dt * (this.target.maxHp < 20 ? 0.02 : 1) * g.diff.heal; this.target.heal(v); this.healed += v; this.stream(dt); } return; }
    this.face(p, 4, dt); if (d < 5) this.away(p, 1.35, dt); else if (d > 8.5) this.steer(p, 1.1, dt); else { _a.set(p.x - this.pos.x, 0, p.z - this.pos.z).normalize(); _b.set(_a.z * this.side, 0, -_a.x * this.side).multiplyScalar(2).add(this.pos); if (Math.hypot(_b.x, _b.z) > g.arena.R - 2) this.side *= -1; this.steer(_b, 0.6, dt); }
  }
  private away(p: Vector3, s: number, dt: number) { _a.set(this.pos.x - p.x, 0, this.pos.z - p.z).normalize(); _b.copy(this.pos).addScaledVector(_a, 2); const R = this.g.arena.R - 1.5, l = Math.hypot(_b.x, _b.z); if (l > R) { _b.multiplyScalar(R / l); _b.x += -_a.z * this.side * 2; _b.z += _a.x * this.side * 2; } this.steer(_b, s, dt); }
  private stream(dt: number) { const e = this.target!; this.mush.set(-0.2, -0.13, 0).applyMatrix4(this.rig.b.foreL.matrixWorld); _a.copy(e.pos); _a.y += e.flying ? 0 : 1.0; const T = 0.7; if (Math.random() < dt * 60) { _b.subVectors(_a, this.mush).divideScalar(T); _b.x += range(-0.35, 0.35); _b.y += range(-0.3, 0.5); _b.z += range(-0.35, 0.35); this.g.fx.mote(this.mush, _b, rnd() < 0.7 ? '#4dff7a' : '#d8ffb0', range(0.07, 0.15), T); } this.g.fx.beam(this.mush, _a, 0.018 + 0.008 * Math.sin(this.t * 22), '#3cff78', 0.5); if ((this.st % 0.9) < dt) { this.g.audio.play('heal', this.pos, 0.7); this.g.fx.burst(_a, '#5dff86', 8, 1, 0.08, 0.8, -1); } }
  protected onHurt(h: Hit) { this.stagger = 0.9; this.knock.set(h.dir.x * 2, 0, h.dir.z * 2); this.set('rest'); this.g.audio.play('mutter', this.pos, 0.9, 1.5); }
  protected deathSound() { this.g.audio.play('mutter', this.pos, 1, 0.7); this.g.fx.burst(this.pos.clone().setY(1.1), { healer: '#9b4fd6', hermit: '#e23b3b', toadstool: '#3fb6d8', stump: '#ff8a3c' }[this.style], 22, 2.5, 0.09, 1, 3); }
  animate(dt: number) { const b = this.rig.b, h = this.state === 'heal' && this.target ? 1 : 0, s = Math.hypot(this.vel.x, this.vel.z); this.raise = damp(this.raise, h, 7, dt); const u = this.raise; b.hips.position.y = this.rig.rest[0].y + Math.sin(this.t * (2 + s * 5)) * 0.02; b.hips.rotation.z = Math.sin(this.t * 5) * 0.05 * clamp(s); b.torso.rotation.x = lerp(-0.12, 0.08, u) + (this.stagger > 0 ? 0.35 : 0); b.armL.rotation.set(lerp(0.45, 1.75, u), 0, lerp(-0.35, -0.3, u)); b.foreL.rotation.x = lerp(0.9, 0.15, u) + 0.08 * Math.sin(this.t * 9) * u; b.armR.rotation.set(lerp(0.7, 1.1, u), 0, 0.2); b.foreR.rotation.x = lerp(0.8, 1.1, u); b.weapon.rotation.x = -(b.armR.rotation.x + b.foreR.rotation.x) - b.torso.rotation.x + 0.05; b.head.rotation.y = 0.15 * Math.sin(this.t * 1.7); this.rig.mat.glow.value = 1 + u * (1.4 + Math.sin(this.t * 12)); }
}

/* ---------------- Sky beast: hovers in a flock and spits wooden darts ---------------- */
export class SkyBeast extends Enemy {
  kind = 'sky'; flying = true; private goal = v3(); private next = range(1.8, 3.6); private shots = 0; private loop: LoopHandle; private spin = 0; private kick = 0; private want = 0;
  constructor(g: Game, style: SkyStyle = 'sky') { super(g, defOf(style), 45 * g.diff.hp); this.barY = -0.75; this.shadow = 0.5; this.vol('body', [0, -0.12, 0], [0, 0.14, 0], 0.43); this.vol('screw', [0, 0.15, 0], [0, 0.7, 0], 0.3); if (style === 'wasp') { this.vol('body', [0, 0.03, -0.35], [0, 0.03, -0.3], 0.24); this.vol('tail', [0, -0.07, 0.15], [0, -0.17, 0.45], 0.2); } this.loop = g.audio.loop('whirr', this.pos, 0); this.pick(); }
  private over = false;
  /** Rises behind the stands, comes over the top of the wall and swoops down to its place. */
  private flyIn(dt: number) {
    const l = Math.hypot(this.pos.x, this.pos.z) || 1; if (!this.over) { const r = this.g.arena.R + 7.5; _a.set((this.pos.x / l) * r, this.g.arena.rim + 1.6, (this.pos.z / l) * r).sub(this.pos); if (_a.y < 0.5) this.over = true; } if (this.over) _a.subVectors(this.goal, this.pos);
    const d = _a.length(); if (this.over && d < 1.5) { this.entering = false; this.set('fly'); return; } _a.multiplyScalar((this.over ? clamp(d * 1.3, 2.6, 9) : 7) / Math.max(d, 0.01));
    const k = this.over ? 3 : 8; this.vel.x = damp(this.vel.x, _a.x, k, dt); this.vel.y = damp(this.vel.y, _a.y, k, dt); this.vel.z = damp(this.vel.z, _a.z, k, dt); this.face(this.g.player.head, 5, dt); this.loop.set(this.pos, 0.6, 1.1 + 0.12 * Math.sin(this.t * 3));
  }
  /** Picks a new spot to hover, trying to stay where the player can see and shoot it. */
  private pick() { for (let i = 0; i < 6; i++) { this.choose(); if (!this.hidden()) return; } }
  private hidden() { const p = this.g.player.head, dx = this.goal.x - p.x, dz = this.goal.z - p.z, l = Math.hypot(dx, dz) || 1; return this.g.arena.obstacles.some((o) => { const t = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / (l * l)); return t > 0 && t < 1 && Math.hypot(p.x + dx * t - o.x, p.z + dz * t - o.z) < o.r + 0.5; }); }
  private choose() { const a = this.g.frontAngle(range(-1, 1)), r = range(5.5, 8.5), p = this.g.player.head; this.goal.set(p.x + Math.sin(a) * r, range(3.1, 4.9), p.z + Math.cos(a) * r); const l = Math.hypot(this.goal.x, this.goal.z), R = this.g.arena.R - 1.2; if (l > R) { this.goal.x *= R / l; this.goal.z *= R / l; } for (const e of this.g.enemies) if (e !== this && e instanceof SkyBeast && e.alive && e.goal.distanceTo(this.goal) < 2) this.goal.y = this.goal.y > 4 ? this.goal.y - 1.4 : this.goal.y + 1.3; this.want = range(3, 6); }
  think(dt: number) {
    if (this.entering) return this.flyIn(dt); const g = this.g, p = g.player.head; this.want -= dt; if (this.want < 0 && this.state !== 'aim') this.pick();
    _a.subVectors(this.goal, this.pos); const d = _a.length(); _a.multiplyScalar(Math.min(2.6, d * 1.1) / Math.max(d, 0.01)); _a.y += Math.sin(this.t * 2.1) * 0.25; if (this.stagger > 0) _a.multiplyScalar(-0.2);
    this.vel.x = damp(this.vel.x, _a.x, 2.2, dt); this.vel.y = damp(this.vel.y, _a.y, 2.2, dt); this.vel.z = damp(this.vel.z, _a.z, 2.2, dt); this.face(p, 3.5, dt); this.kick = damp(this.kick, 0, 9, dt);
    this.next -= dt; if (this.state !== 'aim' && this.next < 0 && d < 3.5 && this.stagger <= 0) { this.set('aim'); this.shots = 2 + Math.floor(rnd() * 2); g.audio.play('draw', this.pos, 0.7, 1.6); }
    if (this.state === 'aim' && this.st > 0.7) { // short bursts of darts
      this.st = 0.7 - 0.24; this.shots--; _b.set(0, 0, -0.26).applyMatrix4(this.rig.b.nose.matrixWorld); _c.set(p.x, p.y - 0.25, p.z).addScaledVector(g.player.vel, 0.35); const sp = 0.05 + 0.13 * g.diff.slow; _c.x += range(-sp, sp) * 2; _c.y += range(-sp, sp) * 2; _c.z += range(-sp, sp) * 2; g.shots.dart(_b, _c.sub(_b).normalize(), 9.5 / g.diff.slow, 4 * g.diff.dmg); g.audio.play('dart', _b, 1); this.kick = 1; if (this.shots <= 0) { this.set('fly'); this.next = range(2.2, 4.2) * g.diff.slow; } }
    this.loop.set(this.pos, 0.35, 0.9 + 0.12 * Math.sin(this.t * 3));
  }
  protected onHurt(h: Hit) { this.stagger = 0.5; this.vel.addScaledVector(h.dir, 2.5); this.g.fx.burst(h.point, '#e3c48c', 12, 3, 0.05, 0.6, 9); }
  protected deathSound() { this.g.audio.play('crack', this.pos, 1.2); this.g.fx.puff(this.pos, '#d8b577', 10, 1.6, 0.4, 0.9); }
  protected cleanup() { this.loop.stop(); }
  die(d: Vector3) { super.die(d); this.loop.stop(); }
  animate(dt: number) { const b = this.rig.b; this.spin += dt * (this.stagger > 0 ? 7 : 15); b.screw.rotation.y = -this.spin; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), vx = this.vel.x * c - this.vel.z * s, vz = this.vel.x * s + this.vel.z * c; b.body.rotation.x = damp(b.body.rotation.x, clamp(vz * 0.1, -0.3, 0.3) + this.kick * 0.22 + (this.state === 'aim' ? -0.22 : 0), 6, dt); b.body.rotation.z = damp(b.body.rotation.z, clamp(-vx * 0.12, -0.35, 0.35) + this.stagger * Math.sin(this.t * 26) * 0.5, 7, dt); b.finL.rotation.z = 0.3 * Math.sin(this.t * 7); b.finR.rotation.z = -0.3 * Math.sin(this.t * 7); b.tail.rotation.y = 0.35 * Math.sin(this.t * 3); b.jaw.rotation.x = this.state === 'aim' ? 0.35 : 0.06 * Math.sin(this.t * 5); b.nose.position.z = this.rig.rest[2].z + this.kick * 0.12; }
}

/* ---------------- Toilet: armoured porcelain; only the head can be hurt, and only while it is out ---------------- */
export class Toilet extends Enemy {
  kind: string; private up = 0; private lid = 0; private eye = 0; private aim = v3(); private from = v3(); private did = false; private squeak: LoopHandle; private goal = v3(); private wheel = 0; private rattle = 0; private burnt = 0; private king: boolean; private hold: number; opens = 0; private voice: number; private splash: string; private flee = 0; private sq = 0;
  constructor(g: Game, king = false, public style: ToiletStyle = 'toilet') {
    super(g, defOf(king ? 'king' : style), king ? 10 : 3); this.king = king; this.kind = king ? 'king' : 'toilet'; this.scale = king ? 1.55 : 1.12; this.radius = king ? 0.72 : 0.5; this.barY = king ? 2.55 : 1.95; this.shadow = king ? 0.8 : 0.5; this.hold = range(1.5, 3); this.voice = king ? 0.62 : { toilet: 1, gentleman: 0.88, swamp: 1.35, gladiator: 0.74 }[style]; this.splash = style === 'swamp' ? '#9dff4a' : '#8fd8ff'; if (style === 'gentleman') this.barY = 2.3; if (style === 'gladiator') { this.radius = 0.58; this.barY = 2.1; }
    this.vol('head', [0, 0.11, -0.01], [0, 0.2, 0], king ? 0.18 : 0.185); this.vol('base', [0, 0.15, -0.06], [0, 0.42, -0.06], 0.26, true); if (style === 'gentleman') { this.vol('head', [0, 0.3, 0.01], [0, 0.44, 0.01], 0.11); this.vol('base', [-0.18, 1.2, 0.33], [0.18, 1.2, 0.33], 0.18, true); this.vol('base', [0, 0.4, 0.31], [0, 1.05, 0.31], 0.05, true); } else { this.vol('base', [-0.18, 0.74, 0.35], [0.18, 0.74, 0.35], 0.2, true); this.vol('base', [-0.18, 0.92, 0.35], [0.18, 0.92, 0.35], 0.14, true); } this.vol('base', [0, 0.02, -0.15], [0, 0.02, 0.2], 0.22, true);
    this.squeak = g.audio.loop('squeak', this.pos, 0); this.newGoal();
  }
  /** The head exists as a target only when it is well clear of the seat. */
  protected open(v: Volume) { return v.armor || this.up > 0.45; }
  get exposed() { return this.up > 0.45 && this.alive; }
  headPos(out: Vector3) { return out.set(0, 0.15, 0).applyMatrix4(this.rig.b.head.matrixWorld); }
  private newGoal() { const a = this.g.frontAngle(range(-0.9, 0.9)), r = range(this.king ? 3.4 : 2.6, this.king ? 6 : 5.5), p = this.g.player.head; this.goal.set(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r); this.g.arena.collide(this.goal, this.radius + 0.3); }
  think(dt: number) {
    const g = this.g, p = g.player.head, fast = this.king ? lerp(0.75, 1, this.hp / this.maxHp) : 1; this.squeak.set(this.pos, clamp(Math.hypot(this.vel.x, this.vel.z) / 1.4) * 0.34, (this.king ? 0.75 : 1) * (0.97 + 0.08 * Math.sin(this.t * 2))); this.rattle = damp(this.rattle, 0, 5, dt);
    if (this.entering) { this.enter(dt, 1.8); return; }
    const S = this.state;
    if (S === 'go') { // roll about, then stop and pop open
      const d = this.steer(this.goal, (this.king ? 1.5 : 1.9) * (this.flee > 0 ? 1.4 : 1), dt); this.flee -= dt; const v = Math.hypot(this.vel.x, this.vel.z); if (v > 0.5) { const want = Math.atan2(-this.vel.x, -this.vel.z); this.yaw += wrapAngle(want - this.yaw) * (1 - Math.exp(-5 * dt)); } else this.face(p, 4, dt);
      if (d < 0.35 && this.st < this.hold - 0.5) this.newGoal(); if (this.st > this.hold * fast && g.toiletTurn(this)) this.set('stop');
    } else {
      this.vel.multiplyScalar(Math.exp(-7 * dt)); this.face(p, S === 'fire' ? 0 : 5, dt);
      if (S === 'stop') { this.rattle = 1; if (this.st > 0.55 * g.diff.slow) { this.set('peek'); this.opens++; g.audio.play('lid', this.pos, 1); g.audio.play('peek', this.pos, 0.9, this.voice); this.g.fx.burst(this.headPos(_a), this.splash, 10, 1.6, 0.05, 0.5, 6); } }
      else if (S === 'peek') { if (this.st > 0.35) { this.set('charge'); g.audio.play('charge', this.pos, 0.9, 1 / (g.diff.slow * fast)); } }
      else if (S === 'charge') { const T = 0.95 * g.diff.slow * fast; this.eye = clamp(this.st / T); if (this.st < T - 0.22) this.aim.copy(p).setY(p.y - 0.22); if (this.st > T) { this.set('fire'); this.did = false; g.audio.play('laser', this.pos, 1.1, this.king ? 0.75 : 1); this.headPos(this.from); this.aim.sub(this.from).normalize(); } }
      else if (S === 'fire') { this.fire(dt); if (this.st > 0.42) this.set('linger'); }
      else if (S === 'linger') { this.eye = damp(this.eye, 0, 12, dt); if (this.st > (this.king ? 0.35 : 0.45) * g.diff.slow) this.duck(); }
      else if (S === 'ouch') { this.eye = 0; if (this.st > (this.king ? 0.3 : 0.38)) this.duck(); }
      else if (S === 'shut' && this.st > 0.3) { this.set('go'); this.hold = range(1.4, 3.2) * g.diff.slow; this.newGoal(); }
    }
    const out = S === 'peek' || S === 'charge' || S === 'fire' || S === 'linger' || (S === 'ouch' && this.st < 0.32); this.lid = damp(this.lid, out || S === 'ouch' ? 1 : 0, out ? 22 : 17, dt); this.up = damp(this.up, out && this.lid > 0.4 ? 1 : 0, out ? 15 : 20, dt);
  }
  private duck() { this.set('shut'); this.g.audio.play('slam', this.pos, 0.9); this.eye = 0; }
  private fire(_dt: number) {
    const g = this.g, R = this.rig.b.head.matrixWorld, col = this.king ? '#ffb020' : '#ff2a1a'; this.eye = 1; const res = g.beamHit(this.from, this.aim);
    for (const s of [-1, 1]) { _a.set(s * 0.056, 0.18, -0.16).applyMatrix4(R); g.fx.beam(_a, res.end, 0.02 + 0.008 * Math.sin(this.st * 90), col, 1 - this.st * 0.9); g.fx.beam(_a, res.end, 0.007, '#ffffff', 1); }
    this.burnt -= _dt; if (this.burnt < 0) { this.burnt = 0.05; g.fx.burst(res.end, res.what === 'shield' ? '#ffd060' : col, 5, 2.5, 0.05, 0.35, 5); }
    if (!this.did && res.what !== 'none') { this.did = true; if (res.what === 'player') g.hurt((this.king ? 20 : 14) * g.diff.dmg, this.from, 'laser'); else g.blockedBeam(res.end); }
  }
  protected damage() { return 1; }
  protected onHurt(h: Hit) { this.g.audio.play('ow', this.pos, 1.2, this.voice * range(0.95, 1.1)); this.g.fx.burst(h.point, '#ffe08a', 16, 3, 0.07, 0.5, 5); this.set('ouch'); this.flee = 2; this.knock.set(h.dir.x, 0, h.dir.z); }
  hit(h: Hit): HitResult { if (this.alive && !h.vol.armor && this.state === 'ouch') return 'none'; return super.hit(h); }
  protected onClang(h: Hit) { this.rattle = 0.7; if (h.kind === 'blade' && this.state === 'go') this.knock.set(h.dir.x * 0.8, 0, h.dir.z * 0.8); }
  blocked() {}
  protected deathSound() { this.g.audio.play('shatter', this.pos, 1.3, this.king ? 0.7 : 1); this.g.audio.play('ow', this.pos, 1.2, this.voice * 0.7); this.g.fx.burst(this.pos.clone().setY(0.8), this.splash, 30, 4, 0.09, 0.9, 8); this.g.fx.puff(this.pos.clone().setY(0.5), '#ffffff', 12, 1.8, 0.5, 1); }
  die(d: Vector3) { this.rig.b.head.scale.setScalar(1); this.rig.b.neck.scale.setScalar(1); super.die(d); this.squeak.stop(); }
  protected cleanup() { this.squeak.stop(); }
  animate(dt: number) {
    const b = this.rig.b, c = Math.cos(this.yaw), s = Math.sin(this.yaw), f = -(this.vel.x * s + this.vel.z * c); this.wheel -= (f * dt) / 0.075; for (const w of ['wFL', 'wFR', 'wBL', 'wBR']) b[w].rotation.x = this.wheel; const v = Math.hypot(this.vel.x, this.vel.z), j = this.rattle;
    this.sq += dt * v; b.base.rotation.set(-v * 0.02 + 0.03 * j * Math.sin(this.t * 47), 0, 0.02 * v * Math.sin(this.sq * 9) + 0.05 * j * Math.sin(this.t * 41)); b.base.position.y = this.rig.rest[0].y + 0.01 * v * Math.abs(Math.sin(this.sq * 12));
    b.lid.rotation.x = this.lid * 1.75 + (this.state === 'stop' ? 0.09 * Math.abs(Math.sin(this.t * 31)) : 0); const u = this.up; b.neck.position.y = lerp(0.06, 0.62, u); const k = lerp(0.35, 1, smooth(u * 1.6)); b.head.scale.setScalar(k); b.neck.scale.set(k, 1, k);
    b.head.rotation.x = this.state === 'charge' ? 0.12 * Math.sin(this.t * 60) * this.eye * 0.3 + 0.1 : this.state === 'ouch' ? 0.6 : 0; b.head.rotation.z = this.state === 'ouch' ? 0.4 * Math.sin(this.t * 40) : 0.06 * Math.sin(this.t * 6) * u; b.jaw.position.y = 0.045 - (this.state === 'fire' || this.state === 'ouch' ? 0.045 : 0.01 * Math.sin(this.t * 9)); b.handle.rotation.x = this.state === 'stop' ? 0.6 : 0;
    this.rig.mat.glow.value = 1 + this.eye * 6; if (this.eye > 0.2 && this.state === 'charge') { for (const q of [-1, 1]) if (Math.random() < dt * 30) { _a.set(q * 0.056, 0.18, -0.17).applyMatrix4(b.head.matrixWorld); this.g.fx.burst(_a, RED, 1, 0.5, 0.09 * this.eye, 0.25, 0); } }
  }
}
export const spawnEnemy = (g: Game, t: EnemyType): Enemy => (t === 'brute' ? new Brute(g) : t === 'healer' || t === 'hermit' || t === 'toadstool' || t === 'stump' ? new Healer(g, t) : t === 'sky' || t === 'wasp' || t === 'puffer' || t === 'pilot' ? new SkyBeast(g, t) : t === 'toilet' || t === 'gentleman' || t === 'swamp' || t === 'gladiator' ? new Toilet(g, false, t) : t === 'king' ? new Toilet(g, true) : t === 'dummy' ? new Dummy(g) : new Raider(g, t));
