import type { Round } from '../arenas/nav';
import { Group, Object3D, PerspectiveCamera, Scene, Texture, Vector3, WebGLRenderer } from 'three';
import { Arena } from '../arenas/arena';
import { makeArena, makeHub } from '../arenas/build';
import { THEMES } from '../arenas/themes';
import { Audio3D } from '../core/audio';
import { Fx, Veil } from '../core/fx';
import { Input } from '../core/input';
import { charMaterial, geo, part, prop } from '../core/kit';
import { fresh, load, Save, store } from '../core/save';
import { clamp, damp, range, rnd, turnTo, v3 } from '../core/util';
import { Enemy } from '../enemies/base';
import { Dummy, EnemyType, SkyBeast, spawnEnemy, Toilet } from '../enemies/creatures';
import { WEAPON_SETS } from '../models/arsenal';
import { arrowGeometry } from '../models/weapons';
import { LOOKS } from '../arenas/looks';
import { LOOKS_IN_USE } from './looks';
import { Player } from '../player/player';
import { gearName, Rack, SETS } from './rack';
import { Guide, Pic, picture, Target } from './guide';
import { Pickups } from './pickups';
import { Shots } from './shots';
import { Banner, Board, Button, Hud, Panel } from './ui';
import { WAVES } from './waves';

export type Phase = 'hub' | 'ready' | 'fight' | 'rest' | 'reward' | 'cleared' | 'dead';
/**
 * Easy, normal and hard. `hearts` is the chance that a fallen enemy leaves one and `heart` what it gives back; `rest` is
 * the health given between waves, and `regen` how far health comes back by itself after a while without a hit.
 * Only easy has those two: on normal and hard, hearts are the only way to heal during an arena.
 */
const DIFFS = [{ dmg: 0.7, slow: 1.35, hp: 0.8, heal: 0.6, tokens: 1, hearts: 0.45, heart: 40, rest: 40, regen: 60 }, { dmg: 1.6, slow: 0.9, hp: 1, heal: 1, tokens: 2, hearts: 0.3, heart: 30, rest: 0, regen: 0 }, { dmg: 2.2, slow: 0.8, hp: 1.25, heal: 1.4, tokens: 2, hearts: 0.25, heart: 25, rest: 0, regen: 0 }];
/** The shield, the bow, or the letter of a weapon set. */
type Prize = 'shield' | 'bow' | 'b' | 'c' | 'd';
const _a = v3(), _b = v3(), _c = v3();

export class Game {
  scene = new Scene(); cam = new PerspectiveCamera(75, 1, 0.05, 500); input = new Input(); audio = new Audio3D(); fx = new Fx(); veil: Veil; save: Save = load(); looks = LOOKS_IN_USE; player: Player; shots: Shots; arena!: Arena; enemies: Enemy[] = [];
  phase: Phase = 'hub'; level = -1; wave = 0; pt = 0; time = 0; paused = false; private queue: EnemyType[] = []; private spawnT = 0; private gateI = 0; private tokens = new Set<Enemy>(); private frontYaw = 0; private env: { texture: Texture; dispose(): void } | null = null;
  hud = new Hud(); banner = new Banner(); menu: Panel; private board: Panel; private rack = new Rack(); private prize: { root: Group; item: Object3D; kind: Prize; y: number } | null = null; private fade = 1; private fadeTo = 0; private then: (() => void) | null = null; stats = { swings: 0, arrows: 0, arrowHits: 0, blocks: 0, clangs: 0, kills: 0, hurt: 0, deaths: 0, severed: 0, wards: 0, fans: 0, hearts: 0, charges: 0, dazed: 0 };
  guide = new Guide(); target = new Target(); hearts: Pickups;
  /** Set when a session ends, so the page can show the start screen again. */
  onQuit: () => void = () => {};
  constructor(public renderer: WebGLRenderer) {
    this.veil = new Veil(this.cam); this.scene.add(this.fx.root); this.player = new Player(this, this.cam, prop([arrowGeometry()].map((g) => g), charMaterial())); this.player.equip(this.save.gear); this.shots = new Shots(this, this.scene); this.hearts = new Pickups(this);
    this.menu = new Panel(() => ({ title: 'Paused', buttons: [{ label: 'Keep fighting', wide: true, act: () => this.pause(false) }, ...(this.level >= 0 ? [{ label: 'Restart this arena', act: () => { this.pause(false); this.go(() => this.loadArena(this.level)); } }, { label: 'Back to the hall', act: () => { this.pause(false); this.go(() => this.loadHub()); } }, ...(this.save.won.length > 1 ? [{ label: 'Weapons: ' + gearName(this.save.gear), wide: true, act: () => { const w = this.save.won; this.wear(w[(w.indexOf(this.save.gear.sword) + 1) % w.length]); } }] : [])] : []), ...this.settings()] }));
    this.board = new Panel(() => ({ title: 'Settings', buttons: this.settings(true) })); this.menu.root.visible = false; this.rack.root.position.set(0, 0, 6.35); this.target.root.position.set(-2.0, 0, -6.3); this.target.root.rotation.y = Math.atan2(2.0, 9.7); this.scene.add(this.guide.root, this.target.root, this.rack.root, this.menu.root, this.menu.dot, this.menu.ray, this.board.root, this.board.dot, this.board.ray, this.hud.b.mesh, this.banner.b.mesh);
    this.audio.musicVol = this.save.settings.music; this.loadHub(true);
  }
  get diff() { return DIFFS[this.save.settings.difficulty]; }
  private settings(full = false): Button[] {
    const s = this.save.settings, up = () => { store(this.save); }; const b: Button[] = [
      { label: 'Difficulty: ' + ['Easy', 'Normal', 'Hard'][s.difficulty], act: () => { s.difficulty = ((s.difficulty + 1) % 3) as 0; up(); } }, { label: 'Aim help: ' + (s.aim ? 'On' : 'Off'), act: () => { s.aim = !s.aim; up(); } },
      { label: 'Turning: ' + (s.snap ? 'Snap' : 'Smooth'), act: () => { s.snap = !s.snap; up(); } }, { label: 'Comfort tunnel: ' + (s.vignette ? 'On' : 'Off'), act: () => { s.vignette = !s.vignette; up(); } },
      { label: 'Sword hand: ' + (s.left ? 'Left' : 'Right'), act: () => { s.left = !s.left; up(); } }, { label: 'Sword tilt: ' + ['Upright', 'Middle', 'Forward'][s.swordTilt], act: () => { s.swordTilt = (s.swordTilt + 1) % 3; up(); } },
      { label: 'Shield: ' + (s.shieldArm ? 'On forearm' : 'In fist'), act: () => { s.shieldArm = !s.shieldArm; up(); } }, { label: 'Playing: ' + (s.seated ? 'Seated' : 'Standing'), act: () => { s.seated = !s.seated; up(); } },
      { label: 'Music: ' + (s.music === 0 ? 'Off' : s.music < 0.7 ? 'Low' : 'High'), act: () => { s.music = s.music === 0 ? 0.5 : s.music < 0.7 ? 1 : 0; this.audio.musicVol = s.music; this.audio.volumes(); up(); } } ];
    if (full) b.push({ label: 'Start over', act: () => { const set = this.save.settings; this.save = fresh(); this.save.settings = set; this.player.equip(this.save.gear); this.player.mode = 'melee'; up(); this.rack.refresh(this.save); this.banner.show('Fresh start', 'You have only your sword.', this.player.head, this.player.yaw); } }); return b;
  }

  /* ---- Moving between places ---- */
  go(f: () => void) { if (this.then) return; this.fadeTo = 1; this.then = f; }
  get travelling() { return !!this.then; }
  /** The last arena is freed a few frames late: shaders it shares with the new one then stay compiled, which avoids a long freeze. */
  private old: { dispose(): void }[] = []; private oldFor = 0;
  private swap(a: Arena) {
    for (const e of this.enemies) e.remove(); this.enemies.length = 0; this.tokens.clear(); this.shots?.clear(); this.hearts?.clear(); this.queue.length = 0; if (this.prize) { this.prize.root.removeFromParent(); this.prize = null; }
    for (const o of this.old) o.dispose(); this.old = []; if (this.arena) { this.arena.root.removeFromParent(); this.old.push(this.arena); } if (this.env) this.old.push(this.env); this.oldFor = 4; this.arena = a; a.addTo(this.scene); this.env = a.makeEnv(this.renderer); this.scene.environment = this.env.texture; this.scene.environmentIntensity = a.T.env; this.audio.music(a.T.tune); this.fx.ambient = a.T.id === 'mushroom' ? '#8dffb8' : a.T.id === 'night' ? '#ff8a3a' : a.T.id === 'hub' ? '#ffc070' : a.T.id === 'bamboo' ? '#fff0c0' : null;
    this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.needsUpdate = true; this.banner.b.mesh.visible = false;
  }
  loadHub(first = false) {
    this.swap(makeHub()); this.level = -1; this.hasBow = true; this.player.mode = 'melee'; this.set('hub'); this.player.hp = 100; this.player.place(0, 3.4, 0); this.audio.intensity = 0; this.audio.crowd(0.03);
    const d = new Dummy(this); d.place(v3(-3.5, 0, 4.5), -Math.PI / 2); this.enemies.push(d); const b = this.board.root; b.visible = true; b.position.set(3.9, 1.45, 5.3); b.rotation.y = Math.atan2(-3.9, -2.6); this.board.redraw(); this.rack.root.visible = true; this.rack.refresh(this.save); for (const x of [-1.6, -0.55, 0.55, 1.6]) this.arena.obstacles.push({ x, z: 6.65, r: 0.55 }); this.arena.obstacles.push({ x: this.target.root.position.x - 0.07, z: this.target.root.position.z - 0.34, r: 0.5 }); /* behind the face, so arrows reach the straw first */ this.guide.root.visible = this.target.root.visible = true; if (!first) store(this.save);
    this.greet = this.save.beaten ? 'You are the champion!' : 'Walk into a doorway to choose an arena.\nSee all the controls on your right.'; if (this.save.won.length > 1) this.greet = 'Walk into a doorway to choose an arena.\nYour weapons are on the wall behind you.'; this.greeted = false;
  }
  private greet = ''; private greeted = false;
  /** The bow is picked up at the start of the second arena. The hall lends a practice one, and the first arena has none. */
  hasBow = true;
  loadArena(i: number, wave = 0) {
    this.hasBow = i > 1 || (i === 1 && (wave > 0 || (this.level === 1 && this.hasBow))); if (!this.hasBow) this.player.mode = 'melee';
    const ls = this.looks.arenas[i], id = THEMES[i].id; if (this.level !== i) this.save.visits[i]++; /* trying again keeps the same look */ const look = ls[(this.save.visits[i] - 1) % ls.length]; this.swap(makeArena(i, look === 'a' ? undefined : LOOKS[id][look.charCodeAt(0) - 98])); this.board.root.visible = this.rack.root.visible = this.guide.root.visible = this.target.root.visible = false; this.told = { bow: 0, sword: 0 }; this.board.hidePointer(); this.level = i; this.wave = wave; this.player.hp = 100; this.player.place(0, this.arena.R - 3, 0); this.frontYaw = 0;
    if (i > 0 && !this.save.shield) this.save.shield = true; 
    this.save.best = Math.max(this.save.best, i); store(this.save); this.audio.crowd(0.18); this.set('ready');
  }
  private set(p: Phase) { this.phase = p; this.pt = 0; }
  pause(on: boolean) {
    if (on === this.paused) return; this.paused = on; for (const e of this.enemies) e.rig.root.visible = !on; this.banner.b.mesh.visible = false; const r = this.menu.root; r.visible = on; if (on) { const p = this.player; if (this.input.mode === 'desktop' && this.input.desk) this.input.desk.pitch = 0; r.position.set(p.head.x - Math.sin(p.yaw) * 1.5, p.head.y - 0.1, p.head.z - Math.cos(p.yaw) * 1.5); r.rotation.y = p.yaw; this.menu.redraw(); } else { this.menu.hidePointer(); store(this.save); }
  }

  /* ---- Services used by enemies ---- */
  /** Angle around the player for a slot in -1..1, spread over the side the player has been facing. */
  frontAngle(k: number) { return this.frontYaw + Math.PI + k * 1.1; }
  request(e: Enemy) { if (this.tokens.has(e)) return true; const max = this.diff.tokens + (this.level >= 1 ? 1 : 0) + (this.level >= 4 ? 1 : 0); if (this.tokens.size >= max || this.phase !== 'fight') return false; const d = e.pos.distanceTo(this.player.head); for (const o of this.enemies) if (o !== e && o.alive && !o.flying && !this.tokens.has(o) && o.kind !== 'healer' && !(o instanceof Toilet) && o.pos.distanceTo(this.player.head) < d - 1) return false; this.tokens.add(e); return true; }
  private stands: Round[] = []; private me: Round = { x: 0, z: 0, r: 0.45 };
  /** Everyone standing in the way of e on its walk to a spot. The player counts too, unless e is after them. */
  crowd(e: Enemy, to: Vector3): Round[] {
    const c = this.stands, p = this.player.head; c.length = 0; for (const o of this.enemies) if (o !== e && o.alive && !o.flying && !o.entering && Math.hypot(o.vel.x, o.vel.z) < 0.4) c.push(o.spot);
    if (Math.hypot(to.x - p.x, to.z - p.z) > 0.5) { this.me.x = p.x; this.me.z = p.z; c.push(this.me); } return c;
  }
  release(e: Enemy) { this.tokens.delete(e); }
  toiletTurn(t: Toilet) { let n = 0; for (const e of this.enemies) if (e instanceof Toilet && e !== t && e.alive && !['go', 'enter', 'shut'].includes(e.state)) n++; return n < (this.level >= 4 || this.wave >= 2 ? 2 : 1); }
  melee(e: Enemy, dmg: number, reach: number) {
    const p = this.player, d = Math.hypot(p.head.x - e.pos.x, p.head.z - e.pos.z); if (d > reach || this.phase !== 'fight') return; _a.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)); if (_a.x * (p.head.x - e.pos.x) + _a.z * (p.head.z - e.pos.z) < 0.3 * d) return;
    const b = p.blocks(_b.copy(e.pos).setY(p.head.y)); if (b) { const at = b === 'shield' ? p.shieldPos : _c.lerpVectors(p.blade0, p.blade1, 0.6); this.audio.play(b === 'shield' ? 'block' : 'parry', at, 1.2); this.fx.burst(at, '#ffe08a', 20, 3.6, 0.06, 0.4, 7); (b === 'shield' ? p.hands.off : p.hands.main).pulse(1, 130); this.stats.blocks++; e.blocked(); this.arena.cheer = Math.max(this.arena.cheer, 0.5); if (b === 'sword' && e.kind === 'brute') this.hurt(dmg * 0.4 * this.diff.dmg, e.pos, 'melee'); return; }
    this.hurt(dmg * this.diff.dmg, e.pos, 'melee');
  }
  hurt(v: number, _from: Vector3, kind: string) {
    const p = this.player; if (p.hp <= 0 || this.phase !== 'fight') return; p.hp -= v; p.lastHurt = p.time; p.hurtFlash = Math.max(p.hurtFlash, clamp(0.35 + v / 25)); this.stats.hurt += v; this.audio.play(kind === 'laser' ? 'sizzle' : kind === 'zap' ? 'zap' : 'hurt', null, kind === 'dart' ? 0.6 : 1.1); for (const h of [p.hands.main, p.hands.off]) h.pulse(clamp(0.3 + v / 30), kind === 'zap' ? 320 : 90);
    if (p.hp <= 0) { p.hp = 0; this.stats.deaths++; this.set('dead'); this.audio.play('lose', null, 1); this.banner.show('You have fallen', 'Get ready to try this wave again', p.head, p.yaw, 3); this.audio.intensity = 0; }
  }
  blockedBeam(at: Vector3) { this.audio.play('sizzle', at, 1); this.audio.play('block', at, 0.7, 1.5); this.player.hands.off.pulse(0.9, 200); this.stats.blocks++; }
  clang(at: Vector3, e?: Enemy) { if (e?.kind === 'healer') { this.audio.play('ward', at, 1.2); this.fx.burst(at, '#a8e6ff', 20, 3.5, 0.05, 0.4, 3); this.stats.wards++; return; } this.audio.play('clang', at, 1.3); this.fx.burst(at, '#fff2b0', 22, 4.5, 0.045, 0.35, 8); this.stats.clangs++; }
  beamHit(from: Vector3, dir: Vector3): { end: Vector3; what: 'shield' | 'player' | 'none' } {
    let L = 24; for (let s = 0.5; s < 24; s += 0.25) if (this.arena.blocked(_a.copy(from).addScaledVector(dir, s))) { L = s; break; } const end = v3().copy(from).addScaledVector(dir, L); const g = this.player.guard(from, end, _b, false); if (g) return { end: _b.clone(), what: 'shield' };
    if (this.player.bodyHit(from, end, 0.05)) { const d = from.distanceTo(this.player.head) - 0.25; return { end: end.copy(from).addScaledVector(dir, d), what: 'player' }; } return { end, what: 'none' };
  }
  /** Bends an arrow slightly toward a target close to its line. */
  assist(from: Vector3, dir: Vector3): Vector3 {
    if (!this.save.settings.aim) return dir; let best = 0.085, to: Vector3 | null = null; for (const e of this.enemies) { if (!e.alive || ((e instanceof Toilet || e instanceof SkyBeast) && !e.exposed)) continue; const v = e instanceof Toilet ? e.vols[0] : e.vols[0]; _a.addVectors(v.wa, v.wb).multiplyScalar(0.5); const d = _a.distanceTo(from); _a.addScaledVector(e.vel, d / 30); _a.y += (0.5 * 4.5 * d * d) / 900; _a.sub(from).normalize(); const a = Math.acos(clamp(_a.dot(dir), -1, 1)); if (a < best) { best = a; to = _a.clone(); } }
    return to ? dir.lerp(to, 0.75).normalize() : dir;
  }
  /** Does this step of an arrow hit the practice target? Puts the place in `out`. */
  practise(p: Vector3, q: Vector3, out: Vector3): boolean {
    const r = this.target.root; if (!r.visible) return false; _a.copy(p); _b.copy(q); r.updateMatrixWorld(true); r.worldToLocal(_a); r.worldToLocal(_b); const z = 0.12; if (_a.z < z || _b.z > z) return false; _c.lerpVectors(_a, _b, (_a.z - z) / (_a.z - _b.z)); const n = this.target.hit(Math.hypot(_c.x, _c.y - Target.Y)); if (!n) return false;
    out.copy(_c); r.localToWorld(out); this.audio.play('thunk', out, 1.3); this.fx.burst(out, n === 10 ? '#ffd84a' : '#e8c070', n === 10 ? 40 : 10, n === 10 ? 3.4 : 1.8, 0.06, 0.8, 5); if (n === 10) { this.audio.cheer(0.7, true); this.audio.play('pickup', out, 0.8); } return true;
  }
  /** An arrow went into the crowd. The rest of them think it is part of the show. */
  onFan() { this.stats.fans++; this.arena.cheer = 1; this.audio.cheer(0.6); }
  onKill(e: Enemy) { this.release(e); if (!e.counts) return; this.stats.kills++; this.hearts.fallen(e.pos, e.kind === 'king' || e.kind === 'brute'); this.arena.cheer = 1; this.audio.cheer(0.5); }
  onSever(e: Enemy, part: string) { this.stats.severed++; if (e.counts) { this.arena.cheer = 1; this.audio.cheer(part === 'head' ? 0.8 : 0.55); } }

  /* ---- Waves ---- */
  private startWave() { const w = WAVES[this.level][this.wave]; this.queue = [...w.foes]; this.spawnT = 1.2; this.set('fight'); for (const g of this.arena.gates()) g.target = 1; this.audio.play('horn', null, 0.8); this.audio.play('door', this.arena.gates()[0].pos, 0.6, 1.5); this.banner.show(`Wave ${this.wave + 1}`, w.hint ?? '', this.player.head, this.player.yaw, w.pic ? 7 : w.hint ? 5 : 2.6, w.pic && this.pic(w.pic)); this.audio.intensity = 1; }
  private spawn(t: EnemyType) { const e = spawnEnemy(this, t); if (e.flying) { const a = this.frontAngle(range(-0.8, 0.8)); const r = this.arena.R + 12; e.place(v3(Math.sin(a) * r, 5, Math.cos(a) * r), a); } else { const gs = this.arena.gates(), g = gs[this.gateI++ % gs.length]; e.place(v3(g.dir.x * (this.arena.R + 2.4), 0, g.dir.z * (this.arena.R + 2.4)), Math.atan2(g.dir.x, g.dir.z)); } this.enemies.push(e); if (t === 'king') { this.audio.play('horn', e.pos, 1.2, 0.7); } return e; }
  get foesLeft() { return this.queue.length + this.enemies.filter((e) => e.alive && e.counts).length; }
  /** Puts a whole weapon set in the player's hands. */
  private wear(set: string) { this.save.gear = { sword: set, shield: set, bow: set }; this.player.equip(this.save.gear); store(this.save); }
  private offer(kind: Prize) {
    const root = new Group(), p = this.player, item = kind === 'shield' ? WEAPON_SETS[this.save.gear.shield].shield() : kind === 'bow' ? WEAPON_SETS[this.save.gear.bow].bow().root : this.setPrize(kind), ped = prop([part(geo.cyl(0.24, 0.3, 0.12, 20), '#e8cfa6', { p: [0, 0.94, 0] }), part(geo.cyl(0.17, 0.2, 0.84, 16), '#d9bd90', { p: [0, 0.48, 0] }), part(geo.cyl(0.3, 0.34, 0.12, 20), '#e8cfa6', { p: [0, 0.06, 0] }), part(geo.torus(0.25, 0.02, 24, 6), '#e0b04a', { p: [0, 0.99, 0], r: [Math.PI / 2, 0, 0], metal: 0.9, rough: 0.3 })]);
    item.position.y = 1.4; root.add(ped, item); _a.set(p.head.x - Math.sin(p.yaw) * 1.7, 0, p.head.z - Math.cos(p.yaw) * 1.7); this.arena.collide(_a, 0.6); root.position.copy(_a).setY(-1.9); this.scene.add(root); this.prize = { root, item, kind, y: -1.9 }; this.set('reward'); this.audio.play('door', _a, 0.6, 1.4);
    this.banner.show(kind === 'shield' ? 'A shield!' : kind === 'bow' ? 'A bow!' : SETS.find((s) => s.id === kind)!.name + ' weapons!', 'Reach out and take it', p.head, p.yaw, 6);
  }
  private setPrize(set: string) { const g = new Group(), W = WEAPON_SETS[set], s = W.sword(), h = W.shield(); s.rotation.x = Math.PI / 2; s.position.set(0, -0.3, 0.09); h.position.z = -0.02; g.add(h, s); return g; }
  private takePrize() { const z = this.prize!, set = z.kind !== 'shield' && z.kind !== 'bow' ? SETS.find((s) => s.id === z.kind)! : null; if (z.kind === 'shield') this.save.shield = true; else if (z.kind === 'bow') { this.hasBow = true; if (this.player.mode === 'melee') this.player.toggle(); } else { this.save.won += z.kind; this.wear(z.kind); } store(this.save); this.audio.play('pickup', null, 1); this.fx.burst(z.root.position.clone().setY(1.4), '#ffe27a', 40, 3, 0.08, 0.9, 2); for (const h of [this.player.hands.main, this.player.hands.off]) h.pulse(0.8, 200); z.root.removeFromParent(); this.prize = null; const btn = this.input.mode === 'desktop' ? 'Press Q' : 'Press A or X';
    if (set) this.banner.show(set.name + ' weapons', 'Sword, shield and bow are yours.\nSwap weapons in the hall or the menu', this.player.head, this.player.yaw, 4.5); else this.banner.show(z.kind === 'shield' ? 'Shield ready' : 'The bow is yours!', z.kind === 'shield' ? 'Hold it toward an attacker to block' : `${btn} to switch\nbetween your sword and your bow`, this.player.head, this.player.yaw, z.kind === 'bow' ? 6 : 4.5, z.kind === 'bow' ? this.pic('switch') : undefined); if (z.kind === 'bow') { this.set('rest'); this.pt = -1.2; } else this.afterReward(); }
  /** The controller picture for a pop-up. With mouse and keyboard there is none; the text names the key. */
  private pic(p: Pic) { return this.input.mode === 'desktop' ? undefined : (b: Board) => picture(b, p, this.save.settings.left); }
  /** Reminds the player, once per arena, how to change weapons when the other one is needed. */
  private told = { bow: 0, sword: 0 };
  private remind(dt: number) {
    if (!this.hasBow || this.banner.b.mesh.visible) return; const p = this.player, T = this.told, foes = this.enemies.filter((e) => e.alive && !e.entering && e.counts); const key = this.input.mode === 'desktop' ? 'Press Q' : 'Press A or X';
    if (p.mode === 'melee' && foes.length && foes.every((e) => e.flying)) { if (T.bow >= 0 && (T.bow += dt) > 4) { T.bow = -1; this.banner.show('Use your bow!', `${key} to switch`, p.head, p.yaw, 5, this.pic('switch')); } }
    else if (p.mode === 'bow' && foes.some((e) => !e.flying && e.kind !== 'toilet' && Math.hypot(e.pos.x - p.head.x, e.pos.z - p.head.z) < 2.2)) { if (T.sword >= 0 && (T.sword += dt) > 3) { T.sword = -1; this.banner.show('Use your sword!', `${key} to switch`, p.head, p.yaw, 4, this.pic('switch')); } }
  }
  private afterReward() { if (this.wave >= 2) this.clear(4.5); else { this.wave++; this.set('rest'); } }
  /** `wait` keeps the message about a new weapon up before the next one. */
  private clearAt = 0;
  private clear(wait = 0) {
    this.set('cleared'); this.clearAt = wait; this.audio.intensity = 0; this.audio.play('victory', null, 0.9); this.arena.cheer = 1; const x = this.arena.exit()!; x.target = 1; this.audio.play('door', x.pos, 1); const last = this.level >= THEMES.length - 1; if (last) this.save.beaten = true; this.save.best = Math.max(this.save.best, Math.min(this.level + 1, THEMES.length - 1)); store(this.save); if (!wait) this.clearedSign();
  }
  private clearedSign() {
    const last = this.level >= THEMES.length - 1; this.banner.show(last ? 'Champion!' : 'Arena cleared!', last ? 'You beat every arena. Walk through\nthe doors to return to the hall.' : `Walk through the doors to the\n${THEMES[this.level + 1].name}`, this.player.head, this.player.yaw, 7);
  }
  private flow(dt: number) {
    this.pt += dt; const p = this.player;
    switch (this.phase) {
      case 'hub': if (!this.greeted && this.fade < 0.1) { this.greeted = true; this.banner.show('Colosseum Fighter', this.greet, p.head, p.yaw, 9, this.pic('sticks')); } this.guide.draw(this.input.mode === 'desktop', this.save.settings.left); this.target.update(dt, this.time); break;
      case 'ready': if (this.pt > 0.8 && this.pt - dt <= 0.8) this.banner.show(this.arena.T.name, this.arena.T.blurb, p.head, p.yaw, 2.6); if (this.pt > 3.8) { if (this.hasBow || this.level === 0) this.startWave(); else this.offer('bow'); } break;
      case 'fight': { this.remind(dt);
        const w = WAVES[this.level][this.wave], alive = this.enemies.filter((e) => e.alive && e.counts).length; this.spawnT -= dt; if (this.queue.length && alive < w.max && this.spawnT <= 0) { this.spawn(this.queue.shift()!); this.spawnT = alive < 1 ? 0.9 : range(1.4, 2.6); }
        if (!this.queue.length && !this.enemies.some((e) => e.entering && e.alive)) for (const g of this.arena.gates()) g.target = 0;
        if (this.foesLeft === 0) { p.hp = Math.min(100, p.hp + this.diff.rest); this.arena.cheer = 1; this.audio.cheer(0.9, true); this.audio.intensity = 0.2; for (const g of this.arena.gates()) g.target = 0; const r = w.reward; if (r && !this.save[r]) this.offer(r); else if (this.wave >= 2) { const s = SETS.find((x) => x.from === this.level); if (s && !this.save.won.includes(s.id)) this.offer(s.id as Prize); else this.clear(); } else { this.wave++; this.set('rest'); this.banner.show('Wave cleared!', this.wave === 2 ? 'One more wave' : 'Catch your breath', p.head, p.yaw, 2.6); } } break; }
      case 'rest': if (this.pt > 5) this.startWave(); break;
      case 'reward': { const z = this.prize!; z.y = damp(z.y, 0, 2.2, dt); z.root.position.y = z.y; z.item.rotation.y += dt * 1.4; z.item.position.y = 1.4 + Math.sin(this.time * 2) * 0.04; if (rnd() < dt * 12) this.fx.mote(_a.copy(z.root.position).add(_b.set(range(-0.3, 0.3), 1.1, range(-0.3, 0.3))), _c.set(0, 0.6, 0), '#ffe27a', 0.05, 1.2); if (z.y > -0.35) { _a.copy(z.root.position).setY(1.4 + z.y); if (Math.min(_a.distanceTo(p.main.pos), _a.distanceTo(p.off.pos)) < 0.38 || Math.hypot(p.head.x - _a.x, p.head.z - _a.z) < 0.75) this.takePrize(); } break; }
      case 'dead': if (this.pt > 2.6 && !this.then) this.go(() => this.loadArena(this.level, this.wave)); break;
      case 'cleared': if (this.clearAt && this.pt > this.clearAt) { this.clearAt = 0; this.clearedSign(); } break;
    }
    if ((this.phase === 'hub' || this.phase === 'cleared') && !this.then) { const d = this.arena.inDoorway(p.head); if (d) { this.audio.play('pickup', null, 0.5, 0.8); const n = d.kind === 'portal' ? d.theme : this.level + 1; this.go(() => (n < THEMES.length ? this.loadArena(n) : this.loadHub())); } }
  }

  /* ---- Frame ---- */
  update(dt: number, frame: XRFrame | null = null, ref: XRReferenceSpace | null = null) {
    if (this.old.length && --this.oldFor < 0) { for (const o of this.old) o.dispose(); this.old = []; }
    this.time += dt; const p = this.player, I = this.input; I.update(dt, frame, ref, { leftHanded: this.save.settings.left, bow: p.mode === 'bow', menu: this.paused || (this.phase === 'hub' && this.lookingAtBoard()) });
    this.fade = clamp(this.fade + clamp(this.fadeTo - this.fade, -dt * 2.4, dt * 2.4)); if (this.then && this.fade >= 1) { const f = this.then; f(); this.then = null; this.fadeTo = 0; }
    if (I.left.bDown || I.right.bDown) this.pause(!this.paused); if (!this.paused) p.move(dt); else p.toWorld(0); const live = !this.paused && !this.then; this.fx.begin();
    let ui = false; const aim = p.main.aimPos, st = I.mode === 'desktop' ? _c.copy(p.main.aimPos).setY(p.main.aimPos.y - 0.15) : aim; if (this.paused) ui = this.menu.point(aim, p.main.aimDir, p.hands.main.trigDown, st); else if (this.phase === 'hub') { ui = this.board.point(aim, p.main.aimDir, p.hands.main.trigDown, st); if (!ui) { const r = this.rack.point(aim, p.main.aimDir, p.hands.main.trigDown, dt); ui = r.on; if (r.pick) this.choose(r.pick.kind, r.pick.set, r.open); } }
    p.update(dt, live && !ui); if (this.paused) dt = 0;
    if (dt > 0) {
      this.frontYaw = turnTo(this.frontYaw, p.yaw, dt * 0.9); for (const e of this.enemies) e.update(dt); this.separate(); for (let i = this.enemies.length - 1; i >= 0; i--) if (this.enemies[i].gone) this.enemies.splice(i, 1); this.shots.update(dt); this.arena.fans?.update(dt, this); this.hearts.update(dt); if (!this.then) this.flow(dt);
    }
    this.arena.update(dt); this.banner.update(dt); this.overlays(dt); this.fx.end(dt, p.head); this.audio.crowd(this.level < 0 ? 0.05 : 0.14 + this.arena.cheer * 0.4); this.audio.tickMusic();
    _a.set(0, 0, -1).applyQuaternion(p.headQuat); _b.set(0, 1, 0).applyQuaternion(p.headQuat); this.audio.listener(p.head, _a, _b); this.arena.sky.position.set(p.head.x, 0, p.head.z);
    this.veil.set(this.fade, p.tunnel, p.hurtFlash * 0.8, this.phase === 'dead' ? 1 : p.hp < 30 && this.level >= 0 ? 0.35 + 0.15 * Math.sin(this.time * 5) : 0);
  }
  private choose(kind: 'sword' | 'shield' | 'bow', set: string, open: boolean) {
    if (!open) { this.audio.play('clang', null, 0.4, 0.7); return; }
    this.save.gear[kind] = set; this.player.equip(this.save.gear); this.player.mode = kind === 'bow' ? 'bow' : 'melee'; store(this.save); this.rack.refresh(this.save); this.audio.play('pickup', null, 0.8); this.player.hands.main.pulse(0.6, 80);
  }
  private lookingAtBoard() { return this.board.dot.visible; }
  private separate() { const E = this.enemies; for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const a = E[i], b = E[j]; if (!a.alive || !b.alive || a.flying !== b.flying || a.entering !== b.entering) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, dy = a.flying ? b.pos.y - a.pos.y : 0, d = Math.hypot(dx, dy, dz) || 0.01, m = a.flying ? 1.7 : a.radius + b.radius + 0.25; if (d < m) { const k = ((m - d) / d) * 0.12; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; } } }
  private overlays(dt: number) {
    const p = this.player; this.fx.shadow(p.head.x, p.head.z, 0.28);
    for (const e of this.enemies) { if (!e.alive) continue; const h = e.flying ? clamp(1 - e.pos.y / 9, 0.3, 1) : 1; this.fx.shadow(e.pos.x, e.pos.z, e.shadow * h); e.shown -= dt; if (e.shown > 0 || e.kind === 'king' || (e instanceof Toilet && e.hp < e.maxHp)) this.fx.bar(_a.set(e.pos.x, e.pos.y + e.barY, e.pos.z), clamp(e.hp / e.maxHp), p.headQuat, e.kind === 'king' ? 1.4 : e.kind === 'brute' ? 0.8 : 0.5, e.kind === 'king' ? '#ffb020' : '#e2412e'); }
    _a.set(0, 0, -1).applyQuaternion(p.headQuat); const flat = this.input.mode === 'desktop'; this.hud.update(dt, p.head, p.yaw, { hp: p.hp, wave: this.phase === 'cleared' ? 'Cleared' : `Wave ${this.wave + 1} of 3`, foes: this.phase === 'fight' ? this.foesLeft : 0, mode: p.mode === 'bow' ? 'Bow' : this.save.shield ? 'Sword and shield' : 'Sword', canSwitch: this.hasBow, show: this.level >= 0 && !this.paused, flat, pitch: Math.asin(clamp(_a.y, -1, 1)), btn: '' });
  }
}
