import type { Cover } from '../arenas/arena';
import type { Round } from '../arenas/nav';
import { Color, ExtrudeGeometry, Mesh, Shape, Vector3 } from 'three';
import type { LoopHandle } from '../core/audio';
import { part, prop, RigDef } from '../core/kit';
import type { Game } from '../game/game';
import { bruteDef, healerDef, RaiderKind, raiderDef, skyDef, toiletDef } from '../models/creatures';
import { birdDoctor, stump, toadstool } from '../models/healers';
import { pilot, puffer, wasp } from '../models/skybeasts';
import { BRUTE_DESIGNS } from '../models/brutes';
import { FIGHTER_DESIGNS } from '../models/fighters';
import { gentleman, gladiator, swamp } from '../models/toilets';
import { clamp, damp, lerp, range, rnd, segSeg, smooth, v3, wrapAngle } from '../core/util';
import type { Looks } from '../game/looks';
import { Enemy, Hit, HitResult, Part, Volume } from './base';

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

const NOBODY: Round[] = [], _p = v3();
/* ---------------- Ground fighters: walk in, circle, wind up, strike, recover ---------------- */
abstract class Melee extends Enemy {
  speed = 1.5; reach = 1.35; dmg = 10; windup = 0.75; recover = 1.1; ring = 2.7; heavy = false; private slot = range(-1, 1); private struck = false; protected walk = 0; private stepAt = 0;
  /** Where the last blow landed, and how much of the reaction is left. */
  private flinch: Part = 'torso'; private flinchT = 0; private limp = 0; protected headless = 0; private low = 0;
  protected get legs() { return 2 - (this.lost.has('legL') ? 1 : 0) - (this.lost.has('legR') ? 1 : 0); }
  /** The arm it strikes with: the weapon arm, then the other one, then nothing but its forehead. */
  private get fist(): 'R' | 'L' | '' { return !this.lost.has('armR') ? 'R' : !this.lost.has('armL') ? 'L' : ''; }
  private get pace() { return this.speed * [0.34, 0.6, 1][this.legs] * (this.limp > 0 ? 0.4 : 1); }
  private get arm() { return this.reach * (this.fist === 'R' ? 1 : this.fist === 'L' ? 0.85 : 0.72); }
  think(dt: number) {
    const g = this.g, p = g.player.head, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), reach = this.arm; this.vel.multiplyScalar(Math.exp(-9 * dt)); this.flinchT = Math.max(0, this.flinchT - dt); this.limp = Math.max(0, this.limp - dt);
    if (this.headless > 0) { // stumbles about for a moment before it notices
      this.headless -= dt; this.yaw += Math.sin(this.t * 5) * 3.2 * dt; this.fwd(_a); this.vel.lerp(_a.multiplyScalar(1.1), 1 - Math.exp(-5 * dt)); if (this.headless <= 0) this.die(_a.normalize()); return; }
    if (this.entering) return this.enter(dt, 1.7);
    if (this.stagger > 0 && !(this.heavy && this.state === 'windup')) { g.release(this); if (this.state === 'windup' || this.state === 'strike') this.set('recover'); return; }
    if (this.state !== 'strike') this.face(p, this.state === 'windup' ? 2.2 : 5, dt);
    if (this.state === 'go') {
      const want = g.request(this); let r = reach * 0.88; if (!want) r = this.ring;
      const a = want ? Math.atan2(this.pos.x - p.x, this.pos.z - p.z) : g.frontAngle(this.slot + 0.12 * Math.sin(this.t * 0.5)); _a.set(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r); g.arena.collide(_a, this.radius);
      if (want && !g.arena.nav.straight(this.pos, _p.set(p.x, 0, p.z), this.radius, NOBODY)) _a.copy(_p); // something is between them: find a way round it
      this.steer(_a, want ? this.pace : this.pace * 0.75, dt); if (d < 0.85 && this.legs) { this.fwd(_b); this.vel.addScaledVector(_b, -1.6); }
      if (want && d < reach + 0.12 && this.st > 0.35) { this.set('windup'); this.struck = false; g.audio.play(this.heavy ? 'roar' : 'grunt', this.pos, 0.8, range(0.9, 1.15)); }
    } else if (this.state === 'windup') { if (d > reach * 0.8) this.steer(p, this.pace * 0.6, dt); if (this.st > this.windup * g.diff.slow) { this.set('strike'); g.audio.play('swing', this.pos, 1, this.heavy ? 0.6 : 0.9); } }
    else if (this.state === 'strike') { if (!this.struck && this.st > 0.13) { this.struck = true; this.impact(); } if (this.state === 'strike' && this.st > 0.32) this.set('recover'); }
    else if (this.state === 'recover') { if (this.st > this.recover * g.diff.slow) { g.release(this); this.set('go'); } }
  }
  /** A fist does half the harm of the weapon, a headbutt a third. */
  protected impact() { this.g.melee(this, this.dmg * (this.fist === 'R' ? 1 : this.fist === 'L' ? 0.5 : 0.35), this.arm + 0.45); }
  protected onHurt(h: Hit, part: Part) {
    const k = (this.heavy ? 0.7 : 2.2) * (part === 'head' ? 1.2 : part === 'torso' ? 1 : 0.5), late = this.state === 'windup' && this.st > this.windup * this.g.diff.slow * 0.6; this.knock.set(h.dir.x * k, 0, h.dir.z * k); this.flinch = part; this.flinchT = this.heavy ? 0.4 : 0.55;
    if (part === 'legL' || part === 'legR') this.limp = 1.8; if (!late && (!this.heavy || h.dmg > 38)) this.stagger = part === 'head' ? 0.75 : part === 'torso' ? 0.42 : 0.36; // a blow that lands late in the wind-up does not stop it
  }
  protected onLost(part: Part) { this.stagger = Math.max(this.stagger, 0.8); this.g.release(this); this.set('recover'); this.flinchT = 0; if (part === 'head') { this.hp = Math.max(this.hp, 1); this.headless = this.heavy ? 2.2 : 1.7; this.stagger = 0; } if (!this.legs) this.barY = this.barY * 0.62; }
  animate(dt: number) {
    const b = this.b, s = Math.hypot(this.vel.x, this.vel.z), T = this.t, A = clamp(s / 1.2), legs = this.legs; this.walk += dt * (2.2 + s * (this.heavy ? 2.6 : 4.2)) * (s > 0.08 ? 1 : 0) * (legs === 1 ? 1.5 : 1);
    if (s > 0.3 && this.walk - this.stepAt > Math.PI) { this.stepAt = this.walk; this.g.audio.play(this.heavy ? 'stomp' : 'step', this.pos, this.heavy ? 0.5 : 0.3, 1, 0.08); if (this.heavy || legs < 2) this.g.fx.puff(this.pos, this.g.arena.T.dust, 2, 0.6, 0.3, 0.6); }
    const w = Math.sin(this.walk), lift = (x: number) => Math.max(0, x), k = this.st, r = (o: { x: number }, v: number, q = 14) => { o.x = damp(o.x, v, q, dt); }, F = clamp(this.flinchT / 0.3), hit = (p: Part) => (this.flinch === p ? F : 0), hL = Math.max(hit('legL'), this.limp > 0 && this.flinch === 'legL' ? 0.35 : 0), hR = Math.max(hit('legR'), this.limp > 0 && this.flinch === 'legR' ? 0.35 : 0);
    r(b.legR.rotation, w * 0.6 * A * (legs === 1 ? 0.4 : 1) + hR * 0.7); r(b.legL.rotation, -w * 0.6 * A * (legs === 1 ? 0.4 : 1) + hL * 0.7); r(b.shinR.rotation, -lift(-Math.cos(this.walk)) * 0.9 * A - 0.08 - hR * 1.3); r(b.shinL.rotation, -lift(Math.cos(this.walk)) * 0.9 * A - 0.08 - hL * 1.3);
    // on one leg it hops, on none it drags itself along
    const rest = this.rig.rest[0].y, lean = legs === 1 ? (this.lost.has('legL') ? 0.13 : -0.13) : 0; this.low = damp(this.low, legs ? (hL + hR) * 0.13 : rest * 0.76, legs ? 14 : 6, dt);
    b.hips.position.y = rest - this.low + (legs === 1 ? Math.abs(w) * 0.15 * A : Math.abs(Math.cos(this.walk)) * 0.035 * A) - 0.02 + Math.sin(T * 2) * 0.006; b.hips.rotation.z = damp(b.hips.rotation.z, w * (legs ? 0.05 : 0.16) * A + lean + (hL - hR) * 0.18, 16, dt);
    let aR = 0.55 + Math.sin(T * 2) * 0.05, fR = 1.05, wp = -0.25, tx = 0.06, ty = 0, aL = 0.35 - w * 0.3 * A, fL = 0.8, sp = 10, nod = 0; const fist = this.fist;
    if (this.state === 'windup') { const u = smooth(k / (this.windup * this.g.diff.slow * 0.8)); if (fist) { aR = lerp(0.6, 2.75, u); fR = lerp(1, 0.75, u); wp = lerp(-0.25, 0.5, u); tx = -0.2 * u; ty = -0.35 * u; aL = this.heavy ? aR * 0.8 : 0.9 * u; } else { tx = -0.5 * u; nod = -0.5 * u; } sp = 16; }
    else if (this.state === 'strike') { if (fist) { aR = 0.75; fR = 0.12; wp = -0.55; tx = 0.42; ty = 0.3; aL = this.heavy ? 0.8 : -0.3; } else { tx = 0.95; nod = 0.5; } sp = 26; }
    if (fist === 'L') { [aL, aR] = [aR, aL]; fL = fR; ty = -ty; }
    if (!legs && this.state === 'go') { aR = 1.1 + 0.5 * w * A; aL = 1.1 - 0.5 * w * A; tx += 0.25; }
    if (this.stagger > 0.15 && this.flinch === 'torso') { tx = -0.35; aR = 0.2; aL = 0.9; ty = 0.3 * Math.sin(T * 20) * this.stagger; sp = 14; }
    const hd = hit('head'), qR = hit('armR'), qL = hit('armL'); if (hd) { tx = lerp(tx, -0.3, hd); nod = -1.0 * hd; } if (qR) { aR = lerp(aR, -0.9, qR); fR = lerp(fR, 0.3, qR); ty = lerp(ty, 0.45, qR); sp = 18; } if (qL) { aL = lerp(aL, -0.9, qL); fL = lerp(fL, 0.3, qL); ty = lerp(ty, -0.45, qL); sp = 18; } if (hL + hR > 0.4) tx = Math.max(tx, 0.4);
    if (this.headless > 0) { aR = 1.5 + 0.8 * Math.sin(T * 13); aL = 1.5 - 0.8 * Math.sin(T * 11); fR = fL = 0.6; tx = 0.2 * Math.sin(T * 6); ty = 0.4 * Math.sin(T * 7); sp = 12; }
    r(b.armR.rotation, aR, sp); r(b.foreR.rotation, fR, sp); r(b.weapon.rotation, wp, sp); r(b.torso.rotation, -tx, sp); b.torso.rotation.y = damp(b.torso.rotation.y, ty, sp, dt); r(b.armL.rotation, aL, sp); r(b.foreL.rotation, fL, sp); b.armR.rotation.z = 0.12 + qR * 0.7; b.armL.rotation.z = -0.15 - qL * 0.7;
    b.head.rotation.x = damp(b.head.rotation.x, tx * 0.8 + 0.05 - nod, hd ? 24 : 8, dt); b.head.rotation.y = 0.12 * Math.sin(T * 1.3) + hd * 0.7 * Math.sin(T * 26); this.rig.mat.glow.value = this.state === 'windup' ? 1 + 2.2 * Math.abs(Math.sin(k * 14)) : 1;
  }
}
type AddVol = (bone: string, a: [number, number, number], b: [number, number, number], r: number) => void;
/** Arms and legs of a walking body; each limb has two bones of the same length. */
const limbVols = (vol: AddVol, arm: number, leg: number, ra: number, rl: number) => { for (const s of ['R', 'L']) { vol('arm' + s, [0, 0, 0], [0, -arm, 0], ra); vol('fore' + s, [0, 0, 0], [0, -arm, 0], ra); vol('leg' + s, [0, -0.08, 0], [0, -leg, 0], rl); vol('shin' + s, [0, 0, 0], [0, -leg, 0], rl * 0.9); } };
const manVols = (vol: AddVol) => { vol('torso', [0, 0, 0], [0, 0.42, 0], 0.21); vol('head', [0, 0.1, 0], [0, 0.13, 0], 0.17); vol('hips', [0, -0.05, 0], [0, 0, 0], 0.18); limbVols(vol, 0.29, 0.42, 0.075, 0.09); };
/** Share of full health each part of a ground fighter can take before it comes off. */
const MAN = { head: 0.7, armR: 0.56, armL: 0.52, legR: 0.54, legL: 0.54 };


export class Raider extends Melee {
  kind: string; constructor(g: Game, k: RaiderKind) {
    super(g, lookOf(k, oneOf(g.looks.fighters[g.level])), 72 * g.diff.hp); this.kind = k; this.scale = range(0.94, 1.03); this.barY = 2.02;
    if (k === 'sword') { this.speed = 1.75; this.dmg = 11; this.windup = 0.65; } else if (k === 'axe') { this.speed = 1.4; this.dmg = 15; this.windup = 0.9; this.maxHp = this.hp = 95 * g.diff.hp; }
    this.limbs = MAN; manVols((...a) => this.vol(...a));
  }
}
/** How long a brute scrapes the ground before it charges, in seconds. */
const PAW = 1.1;
const _dust = new Color(), WHITE = new Color('#ffffff');
/** A ring of stars for whoever has run into a wall. */
function starRing() {
  const s = new Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 0.045 : 0.11; if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(0, r); } s.closePath(); const star = new ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 });
  const m = prop([0, 1, 2, 3, 4].map((i) => { const a = i * Math.PI * 0.4; return part(star, i % 2 ? '#fff0a0' : '#ffd21f', { p: [Math.sin(a) * 0.46, 0.05 * (i % 2), Math.cos(a) * 0.46], r: [0, a, 0], glow: 1, vary: 0, ao: 0 }); })) as Mesh; m.castShadow = false; return m;
}
let ringShape: Mesh | null = null;
export class Brute extends Melee {
  kind = 'brute'; constructor(g: Game) { super(g, lookOf('brute', nextBrute(g.looks.brutes[g.level])), 210 * g.diff.hp); this.speed = 1.05; this.reach = 1.75; this.dmg = 24; this.windup = 1.05; this.recover = 1.5; this.heavy = true; this.radius = 0.55; this.barY = 2.45; this.shadow = 0.72; this.ring = 3.3; this.scale = 1.02;
    this.vol('torso', [0, 0.1, 0], [0, 0.5, 0], 0.4); this.vol('head', [0, 0, -0.08], [0, 0, 0], 0.22); this.vol('hips', [0, -0.12, 0], [0, 0, 0], 0.28); limbVols((...a) => this.vol(...a), 0.43, 0.45, 0.15, 0.16); this.limbs = { head: 0.5, armR: 0.36, armL: 0.32, legR: 0.4, legL: 0.4 }; }
  /** The charge: rest time before the next one, its direction, how far it has run, whether it has struck, and how much of each pose shows. */
  private rest = range(0.4, 1.6); private dir = v3(); private struck2 = false; private fresh = true; private stars: Mesh | null = null; private kRoar = 0; private kRun = 0; private kDaze = 0; private gallop = 0; private hoof = 0;
  private get charging() { return this.state === 'roar' || this.state === 'lower' || this.state === 'charge' || this.state === 'dazed'; }
  think(dt: number) {
    const g = this.g, p = g.player.head, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), S = this.state; this.rest -= dt;
    if (this.headless > 0 || this.entering || !this.charging) {
      if (!this.entering && this.headless <= 0 && S === 'go' && this.rest <= 0 && d > (this.fresh ? 2 : 3.2) && d < 17 && this.legs === 2 && !this.lost.has('head') && this.stagger <= 0 && g.phase === 'fight' && !g.enemies.some((e) => e !== this && e instanceof Brute && e.alive && e.charging) && g.arena.nav.straight(this.pos, _p.set(this.pos.x + dx * Math.min(1, 3 / d), 0, this.pos.z + dz * Math.min(1, 3 / d)), this.radius, NOBODY)) { this.set('roar'); this.fresh = false; g.audio.play('bellow', this.pos, 1.7, range(0.92, 1.08)); g.arena.cheer = 1; }
      else return super.think(dt);
    }
    this.vel.multiplyScalar(Math.exp(-9 * dt)); if (this.legs < 2) { this.set('recover'); return; } const slow = g.diff.slow;
    if (S === 'roar') { this.face(p, 4, dt); if (this.st > 1.1 * slow) { this.set('lower'); this.hoof = 0.12; } } // rears up and bellows
    else if (S === 'lower') { // horns down, scraping the ground
      if (this.st < PAW * slow - 0.3) this.face(p, 3.5, dt); /* then its line is fixed, which is the moment to step aside */ this.hoof -= dt; if (this.hoof < 0) { this.hoof = PAW * slow / 3; g.audio.play('stomp', this.pos, 0.7, 1.5); this.fwd(_a).multiplyScalar(-0.6).add(this.pos); _dust.set(g.arena.T.dust).lerp(WHITE, 0.35); g.fx.puff(_a, _dust, 12, 1.5, 1, 1.7); _a.addScaledVector(this.fwd(_b), -0.5); g.fx.puff(_a, _dust, 14, 2.4, 0.7, 1.4); }
      if (this.st > PAW * slow) { this.set('charge'); this.fwd(this.dir); this.struck2 = false; g.stats.charges++; }
    } else if (S === 'charge') {
      const v = 7.4 / Math.max(0.85, slow); this.vel.copy(this.dir).multiplyScalar(v * clamp(this.st / 0.3, 0.25, 1)); // dead straight, until something stops it
      this.hoof -= dt; if (this.hoof < 0) { this.hoof = 0.17; g.audio.play('stomp', this.pos, 0.9, range(1.1, 1.35)); g.fx.puff(this.pos, g.arena.T.dust, 4, 1.2, 0.4, 0.7); }
      if (!this.struck2 && d < 1.2 && this.dir.x * dx + this.dir.z * dz > -0.2) { this.struck2 = true; this.gore(); if (this.state !== 'charge') return; }
      // a wall or an obstacle ahead: a glancing touch slides off, anything squarer stops it
      _a.copy(this.pos).addScaledVector(this.dir, v * dt + 0.04); _b.copy(_a); g.arena.collide(_b, this.radius); _b.sub(_a).setY(0); const push = _b.length(); if ((push > 1e-3 && -_b.dot(this.dir) > push * 0.3) || this.st > 6) this.daze();
    } else if (S === 'dazed') { this.vel.set(Math.sin(this.st * 5), 0, Math.cos(this.st * 5)).multiplyScalar(0.55); /* small tottering circles, turning round */ this.yaw = wrapAngle(this.yaw + 1.45 * dt); if (this.st > 2.2) { this.set('go'); this.rest = range(2.5, 4) * slow; } }
  }
  /** The horns reach the player. A raised shield takes most of it and stops the charge. */
  private gore() {
    const g = this.g, p = g.player, b = p.blocks(_b.copy(this.pos).setY(p.head.y)); if (b === 'shield') { g.audio.play('block', p.shieldPos, 1.5, 0.7); g.fx.burst(p.shieldPos, '#ffe08a', 34, 4.4, 0.07, 0.5, 7); p.hands.off.pulse(1, 300); g.stats.blocks++; g.hurt(7 * g.diff.dmg, this.pos, 'melee'); this.daze(); return; }
    g.audio.play('stomp', this.pos, 1.5, 0.8); g.hurt(27 * g.diff.dmg, this.pos, 'charge');
  }
  /** Ran into something hard: it reels about, wide open. */
  private daze() { const g = this.g; this.set('dazed'); g.stats.dazed++; this.vel.set(0, 0, 0); this.knock.copy(this.dir).multiplyScalar(-2.4); g.audio.play('stomp', this.pos, 1.6, 0.7); g.audio.play('crack', this.pos, 1.2, 0.7); g.audio.play('boing', this.pos, 1.3, 0.6); g.audio.play('dizzy', this.pos, 1.3); g.fx.puff(_a.copy(this.dir).multiplyScalar(0.8).add(this.pos).setY(1), g.arena.T.dust, 18, 2.4, 0.5, 1); g.arena.cheer = 1; g.audio.cheer(0.5); }
  /** Its hide takes the force out of arrows, except when it is dazed; being shot from afar makes it want to charge. */
  protected damage(h: Hit) { return h.kind === 'arrow' && this.state !== 'dazed' ? h.dmg * 0.55 : h.dmg; }
  protected onHurt(h: Hit, part: Part) {
    if (this.state === 'charge' && h.kind === 'blade' && part === 'head' && h.dmg > 24) { this.struck2 = true; this.daze(); return; } if (this.charging) { this.stagger = 0; return; }
    super.onHurt(h, part); if (h.kind === 'arrow') { this.stagger = 0; if (this.g.player.head.distanceTo(this.pos) > 3.6) this.rest = Math.min(this.rest, 1.2); }
  }
  protected onLost(part: Part) { super.onLost(part); if (part !== 'head') this.rest = 3; }
  animate(dt: number) {
    super.animate(dt); const b = this.b, S = this.state, T = this.t, k = (now: number, on: boolean, up: number) => damp(now, on ? 1 : 0, on ? up : 7, dt); this.kRoar = k(this.kRoar, S === 'roar', 8); this.kRun = k(this.kRun, S === 'lower' || S === 'charge', 9); this.kDaze = k(this.kDaze, S === 'dazed', 14); if (this.kRoar + this.kRun + this.kDaze < 0.01) { this.stars?.removeFromParent(); return; }
    const mix = (o: { x: number; y: number; z: number }, x: number, y: number, z: number, u: number) => { o.x = lerp(o.x, x, u); o.y = lerp(o.y, y, u); o.z = lerp(o.z, z, u); }, r = this.kRoar, q = this.kRun, z = this.kDaze, sh = 0.05 * Math.sin(T * 52);
    if (r > 0.01) { // chest out, arms wide, head thrown back
      mix(b.torso.rotation, 0.42 + sh * 0.5, sh, 0, r); mix(b.head.rotation, 0.55 + sh, 0.18 * Math.sin(T * 9), sh, r); mix(b.armR.rotation, 0.5, -0.4, 1.15 + sh, r); mix(b.armL.rotation, 0.5, 0.4, -1.15 - sh, r); b.foreR.rotation.x = lerp(b.foreR.rotation.x, 1.35, r); b.foreL.rotation.x = lerp(b.foreL.rotation.x, 1.35, r); b.legR.rotation.z = 0.2 * r; b.legL.rotation.z = -0.2 * r; } else b.legR.rotation.z = b.legL.rotation.z = 0;
    if (q > 0.01) { // bent double, horns to the front, arms swept back; one foot scrapes until it goes
      const run = S === 'charge'; this.gallop += dt * (run ? 15 : 0); const g = Math.sin(this.gallop), paw = !run ? Math.max(0, Math.sin(this.st * 10.5)) : 0, bob = run ? 0.07 * Math.abs(Math.cos(this.gallop)) : 0; b.hips.position.y = lerp(b.hips.position.y, this.rig.rest[0].y - 0.13 + bob, q); mix(b.torso.rotation, -1.12 + (run ? 0.1 * Math.sin(this.gallop * 2) : 0), 0.06 * g, 0, q); mix(b.head.rotation, -0.5 + (run ? 0 : 0.1 * Math.sin(T * 7)), 0, run ? 0 : 0.12 * Math.sin(T * 5), q); mix(b.armR.rotation, -0.55 - 0.35 * g, 0, 0.35, q); mix(b.armL.rotation, -0.55 + 0.35 * g, 0, -0.35, q); b.foreR.rotation.x = lerp(b.foreR.rotation.x, 0.5, q); b.foreL.rotation.x = lerp(b.foreL.rotation.x, 0.5, q); b.weapon.rotation.x = lerp(b.weapon.rotation.x, -0.9, q);
      b.legR.rotation.x = lerp(b.legR.rotation.x, run ? 0.25 + 0.95 * g : 0.15 - 0.8 * paw, q); b.legL.rotation.x = lerp(b.legL.rotation.x, run ? 0.25 - 0.95 * g : 0.35, q); b.shinR.rotation.x = lerp(b.shinR.rotation.x, run ? -0.35 - 0.8 * Math.max(0, -Math.cos(this.gallop)) : -0.3 - 0.7 * paw, q); b.shinL.rotation.x = lerp(b.shinL.rotation.x, run ? -0.35 - 0.8 * Math.max(0, Math.cos(this.gallop)) : -0.5, q); }
    if (z > 0.01) { // reels about: head rolling, arms flopping, knees knocking
      const w = T * 5; mix(b.torso.rotation, 0.12 + 0.28 * Math.sin(w), 0.3 * Math.sin(w * 0.5), 0.34 * Math.cos(w), z); mix(b.head.rotation, 0.15 + 0.5 * Math.sin(w + 1), 0.4 * Math.sin(w * 0.5), 0.55 * Math.cos(w + 1), z); mix(b.armR.rotation, 0.5 * Math.sin(w + 2), 0, 0.5 + 0.35 * Math.cos(w), z); mix(b.armL.rotation, 0.5 * Math.sin(w + 4), 0, -0.5 + 0.35 * Math.cos(w), z);
      b.legR.rotation.x = lerp(b.legR.rotation.x, 0.2 + 0.4 * Math.sin(w * 2), z); b.legL.rotation.x = lerp(b.legL.rotation.x, 0.2 - 0.4 * Math.sin(w * 2), z); b.legR.rotation.z = -0.16 * z; b.legL.rotation.z = 0.16 * z; b.shinR.rotation.x = lerp(b.shinR.rotation.x, -0.45, z); b.shinL.rotation.x = lerp(b.shinL.rotation.x, -0.45, z);
      const m = (this.stars ??= (ringShape ??= starRing()).clone()), root = this.rig.root; if (m.parent !== root) root.add(m); b.head.getWorldPosition(m.position); root.worldToLocal(m.position); m.position.y += 0.52; m.rotation.set(0.16 * Math.sin(w), T * 4.5, 0.16 * Math.cos(w)); m.scale.setScalar(z);
    } else this.stars?.removeFromParent();
    this.rig.mat.glow.value = lerp(this.rig.mat.glow.value, 3.2, Math.max(r, q)); // eyes blaze
  }
  protected impact() { super.impact(); this.fwd(_a).multiplyScalar(1.35).add(this.pos); _a.y = 0.05; this.g.fx.puff(_a, this.g.arena.T.dust, 14, 2.2, 0.55, 0.9); this.g.audio.play('stomp', _a, 1.2); }
  die(d: Vector3) { this.stars?.removeFromParent(); super.die(d); }
  protected cleanup() { this.stars?.removeFromParent(); }
  protected deathSound() { this.g.audio.play('roar', this.pos, 1.1, 0.8); }
}
export class Dummy extends Enemy {
  kind = 'dummy'; counts = false; constructor(g: Game) { super(g, defOf('dummy'), 60); this.entering = false; this.barY = 2.02; manVols((...a) => this.vol(...a)); this.limbs = MAN; }
  think(dt: number) { this.vel.set(0, 0, 0); if (this.lost.size && this.t - this.lastHit > 3) { this.regrow(); this.g.fx.puff(this.pos.clone().setY(1), '#fff0d0', 10, 1, 0.4, 0.7); this.g.audio.play('pickup', this.pos, 0.5, 0.8); } this.face(this.g.player.head, 3, dt); if (this.t - this.lastHit > 3) this.hp = this.maxHp; }
  hit(h: Hit): HitResult { this.hp = Math.max(h.dmg + 1, this.hp); const r = super.hit(h); if (this.hp < 8) this.hp = this.maxHp; this.stagger = 0.4; return r; }
  animate(dt: number) { const b = this.b, s = this.stagger; b.torso.rotation.x = damp(b.torso.rotation.x, s > 0 ? 0.4 : 0, 14, dt); b.torso.rotation.y = s * Math.sin(this.t * 30); b.armR.rotation.x = 0.15; b.armL.rotation.x = 0.15; b.weapon.rotation.x = -1.2; b.armR.rotation.z = 0.15; b.armL.rotation.z = -0.15; }
}

/* ---------------- Healer: keeps its distance, mends the others, hides in a bubble and throws lightning ---------------- */
const BUBBLE = 1.05;
export class Healer extends Enemy {
  kind = 'healer'; private target: Enemy | null = null; private pulse = 0; private raise = 0; private mush = v3(); private side = rnd() < 0.5 ? -1 : 1; healed = 0;
  /** The bubble: seconds left, how grown it is, its rest time, and the blows it has taken. */
  private ward = 0; private grown = 0; private tired = 0.6; private blows = 0; private flash = 0; private shell!: Volume; private heart = v3();
  /** The lightning: rest time, where it comes from and goes to, and whether it has struck. */
  private zapIn = range(4, 6); private aim = v3(); private tip = v3(); private did = false; private arm = 0;
  constructor(g: Game, private style: HealerStyle = 'healer') {
    super(g, defOf(style), 55 * g.diff.hp); this.barY = style === 'stump' ? 2.25 : 2.05; if (style === 'toadstool') this.vol('head', [0, 0.2, 0.03], [0, 0.26, 0.03], 0.32); this.vol('hips', [0, -0.55, 0], [0, 0, 0], 0.27); this.vol('torso', [0, 0, 0], [0, 0.4, 0], 0.22); this.vol('head', [0, 0.08, 0], [0, 0.2, 0.03], 0.17);
    for (const s of ['R', 'L']) { this.vol('arm' + s, [0, -0.06, 0], [0, -0.26, 0], 0.085); this.vol('fore' + s, [0, 0, 0], [0, -0.24, 0], 0.085); } this.limbs = { head: 1, armR: 0.55, armL: 0.55 };
    this.shell = { bone: this.rig.b.hips, a: v3(), b: v3(), r: BUBBLE, armor: true, wa: v3(), wb: v3() };
  }
  get warded() { return this.ward > 0 && this.grown > 0.4; }
  /** Nothing gets through the bubble; it is struck on its surface. */
  touch(p: Vector3, q: Vector3, r: number, point: Vector3): Volume | null {
    if (!this.warded) return super.touch(p, q, r, point); this.heart.copy(this.pos).setY(1.0); if (segSeg(p, q, this.heart, this.heart, _a, _b) > BUBBLE + r) return null;
    _c.subVectors(p, this.heart); if (_c.length() < 0.01) _c.set(0, 0, 1); point.copy(this.heart).addScaledVector(_c.normalize(), BUBBLE); return this.shell;
  }
  protected onClang(h: Hit) { this.flash = 1; if (++this.blows >= 3) this.pop(h); }
  /** Three blows break the bubble, and that leaves the healer dazed. */
  private pop(h: Hit) { this.ward = 0; this.tired = 6 * this.g.diff.slow; this.stagger = 1.5; this.set('rest'); this.zapIn = Math.max(this.zapIn, 3); this.g.audio.play('shatter', this.heart, 0.9, 1.5); for (let i = 0; i < 3; i++) this.g.fx.burst(this.heart, i ? '#7fdcff' : '#ffffff', 16, 4.5, 0.07, 0.6, 5); this.knock.set(h.dir.x * 1.5, 0, h.dir.z * 1.5); }
  private threatened(d: number) { if (d < 2.7) return true; const s = this.g.shots.arrows; for (const a of s) if (a.on && !a.stuck && !a.dead && !a.bone && a.pos.distanceTo(this.heart.copy(this.pos).setY(1.1)) < 4.5 && _c.subVectors(this.heart, a.pos).normalize().dot(_a.copy(a.vel).normalize()) > 0.9) return true; return false; }
  think(dt: number) {
    const g = this.g, p = g.player.head; this.vel.multiplyScalar(Math.exp(-6 * dt)); this.grown = damp(this.grown, this.ward > 0 ? 1 : 0, this.ward > 0 ? 14 : 9, dt); this.flash = damp(this.flash, 0, 6, dt); if (this.grown > 0.03) g.fx.bubble(_c.copy(this.pos).setY(1.0), BUBBLE * (0.6 + 0.4 * this.grown) * (1 + 0.012 * Math.sin(this.t * 7) + 0.05 * this.flash), this.grown, this.flash);
    if (this.entering) return this.enter(dt, 1.4); this.tired -= dt; this.zapIn -= dt; if (this.stagger > 0) { this.target = null; return; }
    const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), S = this.state;
    if (this.ward > 0) { // safe inside, but it cannot heal or throw lightning from there
      this.ward -= dt; this.face(p, 5, dt); if (d < 3.5) this.away(p, 0.7, dt); if (this.ward <= 0) { this.tired = 5.5 * g.diff.slow; g.audio.play('ward', this.pos, 0.5, 0.6); if (d < 9 && !this.lost.has('armR')) this.zapIn = 0; } return; }
    if (S === 'zap') { // the staff crackles: time to raise a shield, step aside or strike first
      const T = 1.15 * g.diff.slow; this.face(p, 5, dt); this.staff(); this.arm = clamp(this.st / T); if (this.st < T - 0.28) this.aim.copy(p).setY(p.y - 0.1); for (let i = 0; i < 2; i++) if (rnd() < 0.7) g.fx.bolt(this.tip, _c.set(range(-1, 1), range(-1, 1), range(-1, 1)).multiplyScalar(0.12 + 0.3 * this.arm).add(this.tip), 0.004 + 0.004 * this.arm, 0.05, 2); if (rnd() < dt * 40) g.fx.burst(this.tip, '#8fc4ff', 1, 0.8, 0.05 + 0.09 * this.arm, 0.3, 0);
      if (this.st > T) { this.set('bolt'); this.did = false; this.aim.sub(this.tip).normalize(); g.audio.play('zap', this.tip, 1.3); } return; }
    if (S === 'bolt') { this.staff(); this.arm = 1; if (this.st > 0.36) { this.set('rest'); this.zapIn = range(5, 7.5) * g.diff.slow; return; } const res = g.beamHit(this.tip, this.aim); g.fx.bolt(this.tip, res.end, 0.011, 0.02 + Math.min(0.16, this.tip.distanceTo(res.end) * 0.03), 9, 1 - this.st * 1.6); g.fx.burst(res.end, res.what === 'shield' ? '#ffe9a0' : '#9fd0ff', 3, 3, 0.05, 0.3, 4);
      if (!this.did && res.what !== 'none') { this.did = true; if (res.what === 'player') g.hurt(9 * g.diff.dmg, this.tip, 'zap'); else g.blockedBeam(res.end); } return; }
    if (this.tired <= 0 && this.threatened(d)) { this.ward = 2.4; this.blows = 0; this.target = null; this.set('rest'); g.audio.play('bubble', this.pos, 1); return; }
    if (this.zapIn <= 0 && d < 10 && !this.lost.has('armR') && (S !== 'heal' || this.zapIn < -2.5) && g.phase === 'fight') { this.target = null; this.set('zap'); g.audio.play('zapup', this.pos, 1, 1 / g.diff.slow); return; }
    if (!this.target || !this.target.alive || this.target.hp >= this.target.maxHp || (this.pulse > 4 && this.state === 'heal')) { this.target = null; let best = 0.97; if (!this.lost.has('armL') && (this.state !== 'rest' || this.st > 2.2)) for (const e of g.enemies) if (e.alive && e !== this && e.counts && e.hp / e.maxHp < best && e.pos.distanceTo(this.pos) < 13) { best = e.hp / e.maxHp; this.target = e; } if (this.target) { this.pulse = 0; this.set('heal'); g.audio.play('mutter', this.pos, 0.8); } else if (this.state === 'heal') this.set('rest'); }
    if (this.target && this.state === 'heal') { this.face(this.target.pos, 5, dt); if (d < 2.6) this.away(p, 1.0, dt); if (this.st > 0.6) { this.pulse += dt; const v = 9 * dt * (this.target.maxHp < 20 ? 0.02 : 1) * g.diff.heal; this.target.heal(v); this.healed += v; this.stream(dt); } return; }
    this.face(p, 4, dt); if (d < 5) this.away(p, 1.35, dt); else if (d > 8.5) this.steer(p, 1.1, dt); else if (!this.walking(0.6, dt)) { const a = Math.atan2(this.pos.x - p.x, this.pos.z - p.z); if (!this.free(a + 1.57 * this.side)) { this.side *= -1; if (!this.free(a + 1.57 * this.side)) this.free(a + 2.4 * this.side); } this.commit(); this.steer(this.spotTo, 0.6, dt); }
  }
  private staff() { this.tip.set(0, 0.8, 0).applyMatrix4(this.rig.b.weapon.matrixWorld); }
  protected onLost(part: Part) { this.target = null; this.stagger = Math.max(this.stagger, 1.2); if (part === 'armR' && (this.state === 'zap' || this.state === 'bolt')) this.set('rest'); }
  /** Once it has picked a spot it keeps going there for a moment, so that it cannot dither in a tight corner. */
  private spotTo = v3(); private going = 0;
  private commit() { this.spotTo.copy(_b); this.going = 0.8; }
  private walking(s: number, dt: number) { this.going -= dt; if (this.going <= 0 || Math.hypot(this.spotTo.x - this.pos.x, this.spotTo.z - this.pos.z) < 0.4) return false; this.steer(this.spotTo, s, dt); return true; }
  /** Backs off from a point: straight back if there is room, otherwise at the smallest angle that is clear. */
  private away(p: Vector3, s: number, dt: number) {
    if (this.walking(s, dt)) return; const back = Math.atan2(this.pos.x - p.x, this.pos.z - p.z); for (const k of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) if (this.free(back + k * this.side)) break; this.commit(); this.steer(this.spotTo, s, dt);
  }
  /** Is there room to take two metres in this direction? Leaves the spot in _b. */
  private free(a: number) { _b.set(this.pos.x + Math.sin(a) * 2, 0, this.pos.z + Math.cos(a) * 2); return Math.hypot(_b.x, _b.z) < this.g.arena.R - 1.5 && this.g.arena.nav.straight(this.pos, _b, this.radius, NOBODY); }
  private stream(dt: number) { const e = this.target!; this.mush.set(-0.2, -0.13, 0).applyMatrix4(this.rig.b.foreL.matrixWorld); _a.copy(e.pos); _a.y += e.flying ? 0 : 1.0; const T = 0.7; if (Math.random() < dt * 60) { _b.subVectors(_a, this.mush).divideScalar(T); _b.x += range(-0.35, 0.35); _b.y += range(-0.3, 0.5); _b.z += range(-0.35, 0.35); this.g.fx.mote(this.mush, _b, rnd() < 0.7 ? '#4dff7a' : '#d8ffb0', range(0.07, 0.15), T); } this.g.fx.beam(this.mush, _a, 0.018 + 0.008 * Math.sin(this.t * 22), '#3cff78', 0.5); if ((this.st % 0.9) < dt) { this.g.audio.play('heal', this.pos, 0.7); this.g.fx.burst(_a, '#5dff86', 8, 1, 0.08, 0.8, -1); } }
  protected onHurt(h: Hit, part: Part) { this.stagger = part === 'head' ? 1.2 : 0.9; this.knock.set(h.dir.x * 2, 0, h.dir.z * 2); this.set('rest'); this.g.audio.play('mutter', this.pos, 0.9, 1.5); }
  protected deathSound() { this.g.audio.play('mutter', this.pos, 1, 0.7); this.g.fx.burst(this.pos.clone().setY(1.1), { healer: '#9b4fd6', hermit: '#e23b3b', toadstool: '#3fb6d8', stump: '#ff8a3c' }[this.style], 22, 2.5, 0.09, 1, 3); }
  animate(dt: number) { const b = this.b, h = this.state === 'heal' && this.target ? 1 : 0, z = this.state === 'zap' || this.state === 'bolt' ? 1 : 0; this.arm = damp(this.arm, z ? this.arm : 0, 8, dt); const Z = this.arm, B = this.grown, s = Math.hypot(this.vel.x, this.vel.z); this.raise = damp(this.raise, h, 7, dt); const u = this.raise; b.hips.position.y = this.rig.rest[0].y + Math.sin(this.t * (2 + s * 5)) * 0.02; b.hips.rotation.z = Math.sin(this.t * 5) * 0.05 * clamp(s); b.torso.rotation.x = lerp(-0.12, 0.08, u) + (this.stagger > 0 ? 0.35 : 0); b.armL.rotation.set(lerp(0.45, 1.75, u), 0, lerp(-0.35, -0.3, u)); b.foreL.rotation.x = lerp(0.9, 0.15, u) + 0.08 * Math.sin(this.t * 9) * u; b.armL.rotation.x = lerp(b.armL.rotation.x, 2.3, B); b.armR.rotation.set(lerp(lerp(lerp(0.7, 1.1, u), 1.9, Z), 2.2, B), 0, 0.2); b.foreR.rotation.x = lerp(lerp(lerp(0.8, 1.1, u), 0.25, Z), 0.3, B); b.weapon.rotation.x = -(b.armR.rotation.x + b.foreR.rotation.x) - b.torso.rotation.x + 0.05 - (this.state === 'bolt' ? 0.7 : 0.25 * Z); b.head.rotation.y = 0.15 * Math.sin(this.t * 1.7); this.rig.mat.glow.value = 1 + u * (1.4 + Math.sin(this.t * 12)) + Z * (2 + 1.5 * Math.sin(this.t * 60)) + B; }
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
  private cover: Cover | null = null; private side = rnd() < 0.5 ? -1 : 1; private uses = 0; private seen = true;
  /** False while something stands between it and the player. */
  get exposed() { return this.seen; }
  private angle(c: { x: number; z: number }) { const p = this.g.player.head; return Math.abs(wrapAngle(Math.atan2(c.x - p.x, c.z - p.z) - this.g.frontAngle(0))); }
  /** Claims a free piece of cover in front of the player, or picks a spot in the open if there is none. */
  private pick() {
    const p = this.g.player.head; let best: Cover | null = null, k = 1e9; for (const c of this.g.arena.covers) { if (c.by && (c.by as Enemy) !== this && c.by.alive && !c.by.gone) continue; const d = Math.hypot(c.x - p.x, c.z - p.z), a = this.angle(c); if (d < 4 || d > 17 || a > 1.25 || !this.canPeek(c)) continue; const s = Math.abs(d - 9) * 0.12 + a * 0.7 + rnd() * 1.8 + (c === this.cover ? 1.5 : 0); if (s < k) { k = s; best = c; } }
    if (this.cover?.by === this) this.cover.by = null; this.cover = best; this.uses = 0; if (best) { best.by = this; this.hover(0); } else this.choose();
  }
  /** Puts the goal behind the cover as seen by the player, or beside it when k is -1 or 1, or above it when k is 2. */
  private hover(k: number) {
    const c = this.cover!, p = this.g.player.head, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, mid = c.y1 - c.y0 > 1.6 ? c.y1 - 0.85 : (c.y0 + c.y1) / 2 - 0.1, back = k === 0 ? c.r + 0.75 : 0.25, off = Math.abs(k) === 1 ? k * (c.r + 0.85) : 0, y = k === 2 ? c.y1 + 0.8 : mid; this.goal.set(c.x + ux * back - uz * off, 0, c.z + uz * back + ux * off); const R = this.g.arena.R + 4.6, l = Math.hypot(this.goal.x, this.goal.z); if (l > R) this.goal.multiplyScalar(R / l);
    this.goal.y = clamp(p.y + ((y - p.y) * (d + back)) / d, Math.max(2.1, this.g.arena.tier(Math.min(l, R)) + (k ? 1.25 : 0.5)), 9.5);
  }
  /** Which side to peek out on: the last one, the other one, or over the top. */
  private peek(): boolean { for (const k of [this.side, -this.side, 2]) { this.hover(k); if (!this.g.arena.hides(this.g.player.head, this.goal)) { if (k !== 2) this.side = k; return true; } } return false; }
  /** Could it see the player from beside this piece of cover, or is there something else in between? */
  canPeek(c: Cover) { const was = this.cover, side = this.side; _p.copy(this.goal); this.cover = c; const ok = this.peek(); this.cover = was; this.side = side; this.goal.copy(_p); return ok; }
  private choose() { const a = this.g.frontAngle(range(-1, 1)), r = range(5.5, 8.5), p = this.g.player.head; this.goal.set(p.x + Math.sin(a) * r, range(3.1, 4.9), p.z + Math.cos(a) * r); const l = Math.hypot(this.goal.x, this.goal.z), R = this.g.arena.R - 1.2; if (l > R) { this.goal.x *= R / l; this.goal.z *= R / l; } for (const e of this.g.enemies) if (e !== this && e instanceof SkyBeast && e.alive && e.goal.distanceTo(this.goal) < 2) this.goal.y = this.goal.y > 4 ? this.goal.y - 1.4 : this.goal.y + 1.3; this.want = range(3, 6); }
  think(dt: number) {
    if (this.entering) return this.flyIn(dt); const g = this.g, p = g.player.head, S = this.state, A = g.arena; this.seen = !A.hides(p, this.pos); let fast = 3.6;
    if (this.cover) {
      const lost = this.angle(this.cover) > 1.7 || Math.hypot(this.cover.x - p.x, this.cover.z - p.z) < 3;
      if (S === 'hide') { this.hover(0); if (lost) { this.pick(); this.set('fly'); } else if (this.st > this.next && this.stagger <= 0) { if (this.peek()) this.set('peek'); else { this.pick(); this.set('fly'); } } }
      else if (S === 'peek') { if (this.seen && (this.pos.distanceTo(this.goal) < 0.45 || this.st > 1.6)) this.draw(); else if (this.st > 2.6) { this.side *= -1; this.pick(); this.set('fly'); } }
      else if (S !== 'aim') { if (lost) this.pick(); if (this.cover) this.hover(0); if (this.pos.distanceTo(this.goal) < 0.5) { this.set('hide'); this.next = range(0.8, 2) * g.diff.slow; } }
    } else { // nothing to hide behind: hover about in the open
      fast = 2.6; this.want -= dt; if (this.want < 0 && S !== 'aim') this.pick(); this.next -= dt; if (S !== 'aim' && this.next < 0 && this.pos.distanceTo(this.goal) < 3.5 && this.stagger <= 0) this.draw(); }
    const { to, last } = this.toward(A.airNav, this.goal, 0.45, NOBODY, dt), h = Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z); _a.subVectors(to, this.pos).setY(0); const l = _a.length(); _a.multiplyScalar(Math.min(fast, last ? l * 2.2 : 9) / Math.max(l, 0.01));
    const step = A.tier(Math.hypot(this.pos.x + _a.x * 0.35, this.pos.z + _a.z * 0.35)), y = h > 1.2 && step ? Math.max(this.goal.y, step + 1.35) : this.goal.y; _a.y = clamp((y - this.pos.y) * 2.4, -3, 3.4) + Math.sin(this.t * 2.1) * 0.2; if (this.stagger > 0) _a.multiplyScalar(-0.2);
    this.vel.x = damp(this.vel.x, _a.x, 3.4, dt); this.vel.y = damp(this.vel.y, _a.y, 3.4, dt); this.vel.z = damp(this.vel.z, _a.z, 3.4, dt); this.face(p, 3.5, dt); this.kick = damp(this.kick, 0, 9, dt);
    A.keepOut(this.pos, 0.42);
    if (this.state === 'aim' && this.cover && !this.seen) { this.set('fly'); this.side *= -1; } // the player has moved out of sight
    if (this.state === 'aim' && this.st > 0.7) { // short bursts of darts
      this.st = 0.7 - 0.24; this.shots--; _b.set(0, 0, -0.26).applyMatrix4(this.rig.b.nose.matrixWorld); _c.set(p.x, p.y - 0.25, p.z).addScaledVector(g.player.vel, 0.35); const sp = 0.05 + 0.13 * g.diff.slow; _c.x += range(-sp, sp) * 2; _c.y += range(-sp, sp) * 2; _c.z += range(-sp, sp) * 2; g.shots.dart(_b, _c.sub(_b).normalize(), 9.5 / g.diff.slow, 4 * g.diff.dmg); g.audio.play('dart', _b, 1); this.kick = 1; if (this.shots <= 0) { this.set('fly'); this.next = range(2.2, 4.2) * g.diff.slow; if (this.cover && ++this.uses >= 2 && rnd() < 0.6) this.pick(); } }
    this.loop.set(this.pos, 0.35, 0.9 + 0.12 * Math.sin(this.t * 3));
  }
  private draw() { this.set('aim'); this.shots = 2 + Math.floor(rnd() * 2); this.g.audio.play('draw', this.pos, 0.7, 1.6); }
  protected onHurt(h: Hit) { this.stagger = 0.5; if (this.cover) { this.set('fly'); this.pick(); } this.vel.addScaledVector(h.dir, 2.5); this.g.fx.burst(h.point, '#e3c48c', 12, 3, 0.05, 0.6, 9); }
  protected deathSound() { this.g.audio.play('crack', this.pos, 1.2); this.g.fx.puff(this.pos, '#d8b577', 10, 1.6, 0.4, 0.9); }
  protected cleanup() { this.loop.stop(); if (this.cover?.by === this) this.cover.by = null; }
  die(d: Vector3) { super.die(d); this.loop.stop(); }
  animate(dt: number) { const b = this.rig.b; this.spin += dt * (this.stagger > 0 ? 7 : 15); b.screw.rotation.y = -this.spin; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), vx = this.vel.x * c - this.vel.z * s, vz = this.vel.x * s + this.vel.z * c; b.body.rotation.x = damp(b.body.rotation.x, clamp(vz * 0.1, -0.3, 0.3) + this.kick * 0.22 + (this.state === 'aim' ? -0.22 : 0), 6, dt); b.body.rotation.z = damp(b.body.rotation.z, clamp(-vx * 0.12, -0.35, 0.35) + this.stagger * Math.sin(this.t * 26) * 0.5, 7, dt); b.finL.rotation.z = 0.3 * Math.sin(this.t * 7); b.finR.rotation.z = -0.3 * Math.sin(this.t * 7); b.tail.rotation.y = 0.35 * Math.sin(this.t * 3); b.jaw.rotation.x = this.state === 'aim' ? 0.35 : 0.06 * Math.sin(this.t * 5); b.nose.position.z = this.rig.rest[2].z + this.kick * 0.12; }
}

/* ---------------- Toilet: armoured porcelain; only the head can be hurt, and only while it is out ---------------- */
export class Toilet extends Enemy {
  kind: string; private up = 0; private lid = 0; private eye = 0; private aim = v3(); private from = v3(); private did = false; private squeak: LoopHandle; private goal = v3(); private wheel = 0; private rattle = 0; private burnt = 0; private king: boolean; private hold: number; opens = 0; private voice: number; private splash: string; private flee = 0; private sq = 0; private was = 0; private creak = 0;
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
    const g = this.g, p = g.player.head, fast = this.king ? lerp(0.75, 1, this.hp / this.maxHp) : 1; const roll = Math.hypot(this.vel.x, this.vel.z), turn = Math.abs(wrapAngle(this.yaw - this.was)) / Math.max(dt, 1e-3); this.was = this.yaw; this.creak = damp(this.creak, clamp(roll / 0.7) + clamp(turn / 3) * 0.6 + (this.state === 'stop' ? 0.7 : 0), 12, dt); this.squeak.set(this.pos, Math.min(1.3, this.creak) * 0.6, (this.king ? 0.72 : 1) * (0.86 + 0.2 * clamp(roll / 2) + 0.1 * Math.sin(this.t * 2.3))); this.rattle = damp(this.rattle, 0, 5, dt);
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
