import { Vector3 } from 'three';
import cheer1Url from '../assets/cheer1.mp3?inline';
import cheer2Url from '../assets/cheer2.mp3?inline';
import cheer3Url from '../assets/cheer3.mp3?inline';
import crowdUrl from '../assets/crowd.mp3?inline';
import squeakUrl from '../assets/squeak.mp3?inline';
import { clamp, rnd, TAU } from './util';

/* Sound is synthesised at start-up into buffers, then played through 3D panners. The wheel squeak and the crowd are recordings; synthesised twins play if one cannot be used. */
/** The seamless part of each recording, in seconds. */
const LOOPS: Record<string, [number, number]> = { squeak: [0.15, 5.3375], crowd: [0.15, 14.15] };

const SR = 32000;
type Gen = (t: number, i: number) => number;
const env = (t: number, a: number, d: number) => (t < a ? t / a : Math.exp(-(t - a) / d));
const n = () => Math.random() * 2 - 1;
/** One-pole low-pass, returned as a closure so each sound owns its state. */
const lp = (k: number) => { let y = 0; return (x: number, kk = k) => (y += (x - y) * kk); };
const osc = () => { let p = 0; return (f: number) => { p += f / SR; return Math.sin(p * TAU); }; };
const saw = () => { let p = 0; return (f: number) => { p = (p + f / SR) % 1; return p * 2 - 1; }; };

/** Vowel-like voice: a buzzy source through three resonators. */
function voice(dur: number, f0: (t: number) => number, formants: (t: number) => number[], vol = 1): [number, () => Gen] {
  return [dur, () => {
    const s = saw(), st = [[0, 0], [0, 0], [0, 0]];
    return (t) => {
      const x = s(f0(t)) + n() * 0.12; let o = 0; const F = formants(t);
      for (let k = 0; k < 3; k++) { const w = TAU * F[k] / SR, r = 0.985 - k * 0.006, y = x * (1 - r) + 2 * r * Math.cos(w) * st[k][0] - r * r * st[k][1]; st[k][1] = st[k][0]; st[k][0] = y; o += y * [1, 0.7, 0.35][k]; }
      return o * vol * Math.min(1, t * 40) * Math.min(1, (dur - t) * 14);
    };
  }];
}
const metal = (dur: number, base: number, parts: number[], decay: number, noise = 0.4): [number, () => Gen] => [dur, () => {
  const os = parts.map(osc);
  return (t) => { let s = 0; for (let i = 0; i < parts.length; i++) s += os[i](base * parts[i]) * Math.exp(-t / (decay / (1 + i * 0.35))); return (s / parts.length) * 1.7 + n() * noise * Math.exp(-t / 0.012); };
}];

const DEFS: Record<string, [number, () => Gen]> = {
  // bright and airy: the high part of a sound is what tells the ears where it is
  swing: [0.36, () => { const f = lp(0.3), h = lp(0.12); return (t) => { const u = t / 0.36, k = Math.sin(u * Math.PI), x = n(), y = f(x, 0.18 + 0.6 * k * k); return (y - 0.75 * h(y, 0.05 + 0.1 * k)) * k ** 2.2 * 1.5; }; }],
  hit: [0.3, () => { const o = osc(), f = lp(0.25); return (t) => o(150 * Math.exp(-t * 14) + 45) * env(t, 0.002, 0.07) + f(n()) * env(t, 0.001, 0.035) * 1.3; }],
  bone: [0.35, () => { const o = osc(), q = osc(); return (t) => { const k = t % 0.07; return (o(820) + q(1310)) * 0.35 * Math.exp(-k / 0.012) * Math.exp(-t / 0.12) + n() * Math.exp(-t / 0.02) * 0.5; }; }],
  clang: metal(1.3, 640, [1, 1.52, 2.31, 2.87, 4.1, 5.43], 0.5, 0.7),
  block: metal(0.5, 310, [1, 1.7, 2.6, 3.9], 0.12, 0.9),
  parry: metal(0.9, 980, [1, 1.41, 2.09, 3.3], 0.3, 0.5),
  wood: [0.22, () => { const o = osc(), q = osc(); return (t) => (o(420) * 0.6 + q(690) * 0.4) * Math.exp(-t / 0.03) + n() * Math.exp(-t / 0.008) * 0.6; }],
  crack: [0.6, () => { const f = lp(0.4); return (t) => f(n()) * (Math.exp(-t / 0.03) + 0.6 * Math.exp(-Math.abs(t - 0.09) / 0.02) + 0.5 * Math.exp(-Math.abs(t - 0.2) / 0.03)) * 1.2; }],
  shatter: [1.1, () => { const os = Array.from({ length: 9 }, osc), fs = os.map((_, i) => 1400 + i * 530 + Math.random() * 300), st = os.map(() => Math.random() * 0.3); return (t) => { let s = 0; os.forEach((o, i) => { const v = o(fs[i]); if (t > st[i]) s += v * Math.exp(-(t - st[i]) / 0.07); }); return s * 0.22 + n() * Math.exp(-t / 0.06) * 0.8; }; }],
  bow: [0.4, () => { const o = osc(), f = lp(0.3); return (t) => o(190 + 60 * Math.exp(-t * 30)) * Math.exp(-t / 0.08) * 0.8 + f(n()) * Math.exp(-t / 0.05) * 0.7; }],
  draw: [0.5, () => { const s = saw(), f = lp(0.12); return (t) => f(s(26 + t * 34) * 0.7 + n() * 0.2) * Math.sin(clamp(t / 0.5) * Math.PI) * 0.8; }],
  thunk: [0.25, () => { const o = osc(); return (t) => o(230 * Math.exp(-t * 20) + 70) * Math.exp(-t / 0.05) + n() * Math.exp(-t / 0.01) * 0.5; }],
  dart: [0.22, () => { const f = lp(0.3); return (t) => f(n()) * env(t, 0.006, 0.05) * 1.2; }],
  squeak: [1.24, () => { // one turn of a dry wheel: a rising squeal, a shorter falling one, and hard wheels grinding over stone
    const src = saw(), f = lp(0.09), g = lp(0.35), R = [[1180, 0.965, 0.9], [2350, 0.97, 1], [3620, 0.96, 0.7], [5200, 0.94, 0.35]].map(([fr, r, a]) => ({ c: 2 * r * Math.cos((TAU * fr) / SR), r: r * r, a: a * (1 - r), y: 0, z: 0 })); let jit = 0;
    const cry = (t: number, at: number, d: number, f0: number, f1: number): [number, number] => { const u = (t - at) / d; return u < 0 || u > 1 ? [0, 0] : [f0 + (f1 - f0) * (u * u * (3 - 2 * u)) + 55 * Math.sin(u * 19), Math.min(1, u * 9) * Math.min(1, (1 - u) * 5) * (0.72 + 0.28 * Math.sin(t * TAU * 31))]; };
    return (t) => {
      jit += (n() - jit) * 0.02; const a = cry(t, 0.04, 0.42, 820, 1290), b = cry(t, 0.62, 0.27, 1160, 760), hz = a[0] || b[0], v = a[1] + b[1] * 0.8, x = hz ? src(hz * (1 + jit * 0.09)) * v : 0; let o = x * 0.1;
      for (const q of R) { const y = x * q.a * 3 + q.c * q.y - q.r * q.z; q.z = q.y; q.y = y; o += y; }
      const k = t % 0.31, w = Math.min(1, t * 30, (1.24 - t) * 30); return o * 0.8 + (f(n()) * 0.5 + g(n()) * Math.exp(-k / 0.012) * 0.45) * w;
    };
  }],
  lid: [0.45, () => { const s = saw(), f = lp(0.2), c = osc(); return (t) => f(s(70 + t * 260)) * 0.7 * Math.min(1, t * 20) * Math.exp(-t / 0.2) + c(560) * Math.exp(-Math.abs(t - 0.02) / 0.02) * 0.6; }],
  slam: metal(0.5, 420, [1, 1.6, 2.4, 3.1], 0.09, 1),
  charge: [0.9, () => { const o = saw(), q = osc(), f = lp(0.15); return (t) => (f(o(160 + 900 * t * t)) * 0.6 + q(320 + 1800 * t * t) * 0.35) * clamp(t * 1.6) * Math.min(1, (0.9 - t) * 20); }],
  laser: [0.55, () => { const o = saw(), q = saw(), f = lp(0.35); return (t) => f(o(880 - 700 * t) + q(887 - 690 * t)) * 0.55 * env(t, 0.004, 0.3); }],
  sizzle: [0.4, () => { const f = lp(0.6); return (t) => f(n()) * (0.5 + 0.5 * Math.random()) * Math.exp(-t / 0.13) * 0.8; }],
  drop: [0.7, () => { const o = osc(), q = osc(); return (t) => (o(660 + 500 * t) + 0.5 * q(990 + 750 * t)) * env(t, 0.01, 0.2) * 0.6; }],
  dizzy: [2.2, () => { const o = osc(); return (t) => { const k = (t * 3.2) % 1; return o(2100 + 900 * Math.sin(k * 9) + 250 * Math.sin(t * 5)) * Math.max(0, Math.sin(Math.min(1, k * 1.7) * Math.PI)) * 0.5 * Math.min(1, (2.2 - t) * 2); }; }], // birds round a sore head
  bellow: voice(1.9, (t) => 62 + 46 * Math.sin(Math.min(1, t / 1.5) * Math.PI) + 5 * Math.sin(t * 47) + n() * 9, (t) => [420 + 380 * Math.sin(Math.min(1, t / 1.5) * Math.PI), 1000, 2300], 7.5),
  yelp: [1.0, () => { const s = saw(), q = saw(), f = lp(0.16), h = lp(0.03); return (t) => { const p = 330 + 420 * Math.exp(-(((t - 0.12) / 0.1) ** 2)) - 230 * t + 26 * Math.sin(t * 44), x = f(s(p) + 0.5 * q(p * 2.02)); return (x - h(x)) * 1.5 * Math.min(1, t * 40) * Math.min(1, (1 - t) * 3); }; }],
  boing: [0.6, () => { const o = osc(), q = osc(); return (t) => (o(150 + 90 * t + 70 * Math.sin(t * 62) * Math.exp(-t * 4)) + 0.4 * q(330 + 120 * Math.sin(t * 62) * Math.exp(-t * 4))) * Math.exp(-t / 0.17); }],
  whirl: [1.8, () => { const o = osc(); return (t) => o((300 + 620 * (t / 1.8) ** 1.5) * (1 + 0.06 * Math.sin(t * t * 40))) * 0.5 * Math.min(1, t * 20) * Math.min(1, (1.8 - t) * 6); }],
  angel: [1.6, () => { const fs = [784, 988, 1175, 1568], os = fs.map(osc); return (t) => os.reduce((s, o, i) => { const u = t - i * 0.11, v = o(fs[i]); return s + (u > 0 ? v * Math.exp(-u / 0.4) * Math.min(1, u * 200) * 0.32 : 0); }, 0); }],
  bubble: [0.8, () => { const os = [osc(), osc(), osc()]; return (t) => os.reduce((s, o, i) => s + o((190 + 420 * (t / 0.8) ** 0.6) * [1, 1.5, 2.02][i] * (1 + 0.012 * Math.sin(t * 40 + i))) * [0.6, 0.4, 0.3][i], 0) * Math.min(1, t * 12) * Math.exp(-t / 0.35); }],
  ward: [0.9, () => { const fs = [620, 933, 1411, 2093, 3170], os = fs.map(osc); return (t) => os.reduce((s, o, i) => s + o(fs[i] * (1 + 0.02 * Math.exp(-t * 9) + 0.004 * Math.sin(t * 50 + i))) * Math.exp(-t / (0.32 / (1 + i * 0.4))) * 0.3, 0) + n() * Math.exp(-t / 0.01) * 0.3; }],
  zapup: [1.2, () => { const s = saw(), h = lp(0.5); let g = 0; return (t) => { const u = t / 1.2; if (Math.random() < 0.004 + 0.012 * u) g = 1; g *= 0.985; const x = n(); return ((x - h(x)) * g * (0.4 + u) + s(58 + 50 * u) * 0.16 * u * (0.6 + 0.4 * Math.sin(t * 260))) * Math.min(1, (1.2 - t) * 30); }; }],
  zap: [0.7, () => { const s = saw(), q = saw(), h = lp(0.35); let g = 1; return (t) => { if (Math.random() < 0.02) g = 0.5 + Math.random() * 0.5; g *= 0.996; const x = n(); return ((x - h(x) * 0.8) * g * 1.1 + (s(97 + 30 * Math.sin(t * 70)) + q(151)) * 0.32) * (t < 0.36 ? 1 : Math.exp(-(t - 0.36) / 0.07)) * Math.min(1, t * 400); }; }],
  heal: [0.9, () => { const os = [osc(), osc(), osc(), osc()], fs = [523, 659, 784, 1046]; return (t) => os.reduce((s, o, i) => { const v = o(fs[i] * (1 + 0.004 * Math.sin(t * 34))), u = t - i * 0.11; return s + (u > 0 ? v * env(u, 0.03, 0.24) : 0); }, 0) * 0.4; }],
  pickup: [1.4, () => { const os = [osc(), osc(), osc(), osc(), osc()], fs = [392, 523, 659, 784, 1046]; return (t) => os.reduce((s, o, i) => { const v = o(fs[i]), u = t - i * 0.1; return s + (u > 0 ? v * env(u, 0.01, 0.4) : 0); }, 0) * 0.4; }],
  click: [0.08, () => { const o = osc(); return (t) => o(900) * Math.exp(-t / 0.015); }],
  hurt: [0.35, () => { const o = osc(), f = lp(0.18); return (t) => o(95 - t * 90) * Math.exp(-t / 0.1) + f(n()) * Math.exp(-t / 0.05); }],
  step: [0.16, () => { const f = lp(0.12), o = osc(); return (t) => f(n()) * Math.exp(-t / 0.035) * 1.3 + o(75) * Math.exp(-t / 0.03) * 0.5; }],
  stomp: [0.6, () => { const f = lp(0.07), o = osc(); return (t) => o(62 * Math.exp(-t * 4) + 24) * Math.exp(-t / 0.16) * 1.3 + f(n()) * Math.exp(-t / 0.09); }],
  whirr: [1, () => { const f = lp(0.22), s = osc(); return (t) => { const w = 0.5 + 0.5 * Math.sin(t * TAU * 9); return f(n()) * (0.25 + w * w) * 0.8 + s(72) * 0.18 * w; }; }],
  door: [2.6, () => { const f = lp(0.05), s = saw(), g = lp(0.03); return (t) => (f(n()) * 2.2 + g(s(34 + 5 * Math.sin(t * 9))) * 0.8) * Math.min(1, t * 5) * Math.min(1, (2.6 - t) * 3) * (0.75 + 0.25 * Math.sin(t * 40)); }],
  horn: [1.9, () => { const a = saw(), b = saw(), c = saw(), f = lp(0.12); return (t) => { const g = t < 0.35 ? 196 : t < 0.7 ? 261.6 : 392, v = g * (1 + 0.004 * Math.sin(t * 32)); return f(a(v) + b(v * 1.003) + c(v * 0.5) * 0.6, 0.09 + 0.1 * Math.min(1, t * 3)) * 0.5 * Math.min(1, t * 25) * Math.min(1, (1.9 - t) * 3) * (Math.abs(t - 0.35) < 0.02 || Math.abs(t - 0.7) < 0.02 ? 0.3 : 1); }; }],
  victory: [3.2, () => { const os = Array.from({ length: 6 }, saw), f = lp(0.13), seq = [[0, 261.6], [0.25, 261.6], [0.5, 261.6], [0.75, 349.2], [1.25, 440], [1.6, 523.2]]; return (t) => { let g = seq[0][1], u = 0; for (const [a, b] of seq) if (t >= a) { g = b; u = t - a; } const v = g * (1 + 0.003 * Math.sin(t * 34)); return f(os[0](v) + os[1](v * 1.002) + os[2](v * 0.75) * 0.6 + os[3](v * 1.26) * 0.5, 0.16) * 0.38 * Math.min(1, u * 40) * Math.min(1, (3.2 - t) * 1.6); }; }],
  lose: [1.8, () => { const o = saw(), f = lp(0.07); return (t) => { const g = t < 0.4 ? 220 : t < 0.8 ? 207 : 155; return f(o(g)) * 0.9 * Math.min(1, (1.8 - t) * 2); }; }],
  cheer: [2.6, () => { const fs = [lp(0.18), lp(0.09), lp(0.3)]; const w = Array.from({ length: 5 }, () => [Math.random() * 9, 700 + Math.random() * 900]); const os = w.map(osc); return (t) => { const e = Math.sin(clamp(t / 2.6) * Math.PI) ** 0.7; let s = (fs[0](n()) - fs[1](n())) * 1.5; w.forEach(([p, f], i) => { s += os[i](f + 300 * Math.sin(t * 5 + p)) * 0.05 * (0.5 + 0.5 * Math.sin(t * 7 + p)); }); return s * e; }; }],
  crowd: [4, () => { const a = lp(0.07), b = lp(0.02), c = lp(0.15); return (t) => (a(n()) - b(n()) + c(n()) * 0.15) * (0.75 + 0.25 * Math.sin(t * TAU * 0.5) * Math.sin(t * TAU * 1.25)); }],
  ow: voice(0.5, (t) => 290 - 170 * t, (t) => (t < 0.2 ? [800, 1250, 2600] : [450, 850, 2500]), 5),
  peek: voice(0.32, (t) => 210 + 260 * t, () => [330, 1900, 2700], 4),
  grunt: voice(0.4, (t) => 105 - 45 * t, (t) => [560 - 300 * t, 950, 2300], 5),
  roar: voice(1.1, (t) => 74 + 22 * Math.sin(t * 5) + n() * 7, (t) => [480 + 220 * Math.sin(t * 2.9), 900, 2100], 6.5),
  mutter: voice(0.8, (t) => 175 + 45 * Math.sin(t * 21), (t) => [430 + 220 * Math.sin(t * 26), 1300 + 400 * Math.sin(t * 17), 2500], 4),
};
export type Sfx = keyof typeof DEFS | string;

interface Loop { src: AudioBufferSourceNode; gain: GainNode; pan: PannerNode | null; }
export class LoopHandle {
  constructor(private a: Audio3D, private l: Loop | null) {}
  set(pos: Vector3, vol: number, rate = 1) { const l = this.l; if (!l) return; const t = this.a.ctx!.currentTime; l.gain.gain.setTargetAtTime(vol, t, 0.05); l.src.playbackRate.setTargetAtTime(rate, t, 0.05); if (l.pan) setPos(l.pan, pos); }
  stop() { if (this.l) { this.l.src.stop(); this.l.gain.disconnect(); this.l = null; } }
}
const setPos = (p: PannerNode, v: Vector3) => { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); };

export class Audio3D {
  ctx: AudioContext | null = null; private buf = new Map<string, AudioBuffer>(); private master!: GainNode; private sfx!: GainNode; private mus!: GainNode;
  private crowdGain: GainNode | null = null; private voices = 0; private last = new Map<string, number>();
  musicVol = 0.5; sfxVol = 1; log: string[] = [];
  /** Must be called from a click, because browsers block sound until then. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      this.ctx = new AudioContext(); const c = this.ctx;
      const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
      this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(comp);
      this.sfx = c.createGain(); this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.connect(this.master); this.volumes();
      for (const k of Object.keys(DEFS)) this.buf.set(k, this.render(DEFS[k]));
      void this.recording('squeak', squeakUrl).then(() => this.level('squeak'));
      for (const [k, u] of [['cheer1', cheer1Url], ['cheer2', cheer2Url], ['cheer3', cheer3Url]]) void this.recording(k, u);
      void this.recording('crowd', crowdUrl).then(() => { this.crowdGain = this.loopRaw('crowd', null, 0.05)?.gain ?? null; });
    } catch (e) { console.warn('No sound available', e); this.ctx = null; }
  }
  readonly recorded = new Set<string>();
  private async recording(name: string, url: string) { try { const b = atob(url.slice(url.indexOf(',') + 1)), d = Uint8Array.from(b, (c) => c.charCodeAt(0)); this.buf.set(name, await this.ctx!.decodeAudioData(d.buffer)); this.recorded.add(name); } catch (e) { console.warn('Recording not used', name, e); } }
  /** Evens out a recording, so its faint squeaks come out nearly as loud as its strongest one. */
  private level(name: string) {
    const b = this.buf.get(name); if (!b || !this.recorded.has(name)) return; const r = b.sampleRate, fall = Math.exp(-1 / (r * 0.09)), ahead = Math.floor(r * 0.012);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), x = d.slice(); let e = 0; for (let i = 0; i < d.length; i++) { e = Math.max(Math.abs(x[Math.min(d.length - 1, i + ahead)]), e * fall); d[i] = Math.max(-0.95, Math.min(0.95, x[i] * 0.8 / Math.max(e, 0.05))); } }
  }
  volumes() { if (!this.ctx) return; this.sfx.gain.value = this.sfxVol; this.mus.gain.value = this.musicVol * 0.5; }
  private render([dur, mk]: [number, () => Gen]) {
    const len = Math.floor(dur * SR), b = this.ctx!.createBuffer(1, len, SR), d = b.getChannelData(0), g = mk(); let peak = 0.001;
    for (let i = 0; i < len; i++) { d[i] = g(i / SR, i); peak = Math.max(peak, Math.abs(d[i])); }
    const k = 0.9 / peak; for (let i = 0; i < len; i++) d[i] *= k * Math.min(1, (len - i) / 200); return b;
  }
  private panner(pos: Vector3) { const p = this.ctx!.createPanner(); p.panningModel = this.voices < 10 ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 0.9; setPos(p, pos); return p; }
  play(name: Sfx, pos: Vector3 | null = null, vol = 1, rate = 1, gap = 0.03) {
    this.log.push(name); if (this.log.length > 400) this.log.splice(0, 200);
    const c = this.ctx, b = this.buf.get(name); if (!c || !b || this.voices > 28) return;
    if (c.currentTime - (this.last.get(name) ?? -1) < gap) return; this.last.set(name, c.currentTime);
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate * (0.95 + rnd() * 0.1); g.gain.value = vol * 0.6; s.connect(g);
    let p: PannerNode | null = null; if (pos) { p = this.panner(pos); g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    this.voices++; s.onended = () => { this.voices--; g.disconnect(); p?.disconnect(); }; s.start();
  }
  /** A short sound that travels: call the returned function with the new place on every frame. */
  playMoving(name: Sfx, pos: Vector3, vol = 1, rate = 1): ((p: Vector3) => void) | null {
    this.log.push(name); const c = this.ctx, b = this.buf.get(name); if (!c || !b || this.voices > 28) return null;
    const s = c.createBufferSource(), g = c.createGain(), p = this.panner(pos); p.panningModel = 'HRTF'; s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol * 0.6; s.connect(g); g.connect(p); p.connect(this.sfx);
    let on = true; this.voices++; s.onended = () => { on = false; this.voices--; g.disconnect(); p.disconnect(); }; s.start(); return (q) => { if (on) setPos(p, q); };
  }
  private loopRaw(name: string, pos: Vector3 | null, vol: number): Loop | null {
    const c = this.ctx, b = this.buf.get(name); if (!c || !b) return null;
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.loop = true; const part = this.recorded.has(name) ? LOOPS[name] : null; if (part) [src.loopStart, src.loopEnd] = part; gain.gain.value = vol; src.connect(gain);
    const pan = pos ? this.panner(pos) : null; if (pan) { gain.connect(pan); pan.connect(this.sfx); } else gain.connect(this.sfx); src.start(0, Math.random() * b.duration); return { src, gain, pan };
  }
  loop(name: Sfx, pos: Vector3, vol = 0): LoopHandle { return new LoopHandle(this, this.loopRaw(name, pos, vol)); }
  private cheered = -9; private turn = 0;
  /** The stands cheer. Small cheers wait until the last one has died down a little. */
  cheer(vol: number, big = false) {
    const c = this.ctx, t = c?.currentTime ?? 0; this.log.push('cheer'); if (!c || (!big && t - this.cheered < 2.2)) return; this.cheered = t; const k = big ? 'cheer3' : 'cheer' + (1 + (this.turn++ % 2)); this.play((this.buf.has(k) ? k : 'cheer') as Sfx, null, vol, 1);
  }
  crowd(level: number) { if (this.crowdGain) this.crowdGain.gain.setTargetAtTime(level, this.ctx!.currentTime, 0.6); }
  listener(pos: Vector3, fwd: Vector3, up: Vector3) {
    const l = this.ctx?.listener; if (!l) return;
    if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z; l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z; }
    else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  }
  pause(p: boolean) { if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()); }

  /* ---- Music: a small step sequencer with a tune per arena and drums that thicken in combat ---- */
  private tune = 0; private step = 0; private next = 0; intensity = 0;
  music(tune: number) { this.tune = tune; }
  tickMusic() {
    const c = this.ctx; if (!c || this.musicVol <= 0) return; if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    const T = TUNES[this.tune % TUNES.length], spb = 60 / T.bpm / 4;
    while (this.next < c.currentTime + 0.15) {
      const s = this.step++ % 64, k = s % 16, t = this.next; this.next += spb; const hot = this.intensity > 0.5;
      if (T.kick[k] === 'x' || (hot && T.hot[k] === 'x')) this.drum(t, 62, 0.22, 0.9);
      if (hot && T.tom[k] === 'x') this.drum(t, 118, 0.14, 0.5);
      if (hot && k % 2 === 0) this.shaker(t, k % 4 === 2 ? 0.16 : 0.07);
      const m = T.lead[s]; if (m !== undefined && m !== null) this.pluck(t, 440 * 2 ** ((T.root + m - 69) / 12), spb * 5, hot ? 0.2 : 0.14, T.wave);
      if (s % 16 === 0) this.pluck(t, 440 * 2 ** ((T.root - 24 + T.bass[(s / 16) | 0] - 69) / 12), spb * 15, 0.3, 'triangle');
    }
  }
  private drum(t: number, f: number, d: number, v: number) { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + d); }
  private shaker(t: number, v: number) { const c = this.ctx!, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.buf.get('sizzle')!; f.type = 'highpass'; f.frequency.value = 5000; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06); s.connect(f); f.connect(g); g.connect(this.mus); s.start(t); s.stop(t + 0.07); }
  private pluck(t: number, f: number, d: number, v: number, w: OscillatorType) { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = w; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(f * 7, t); l.frequency.exponentialRampToValueAtTime(f * 1.5, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(l); l.connect(g); g.connect(this.mus); o.start(t); o.stop(t + d + 0.02); }
}
type Tune = { bpm: number; root: number; wave: OscillatorType; kick: string; hot: string; tom: string; bass: number[]; lead: (number | null)[] };
const L = (s: string) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : Number(x)));
const TUNES: Tune[] = [
  { bpm: 92, root: 57, wave: 'triangle', kick: 'x.......x.......', hot: '..x...x....x..x.', tom: '....x.......x.x.', bass: [0, 0, -2, 3], lead: L('0 . . . 7 . . . 8 . 7 . 5 . 3 . 0 . . . . . . . . . 3 . 2 . . . -2 . . . 5 . . . 7 . 5 . 3 . 2 . 3 . . . 2 . . . 0 . . . . . . .') },
  { bpm: 112, root: 57, wave: 'sawtooth', kick: 'x.....x.x.......', hot: 'x..x..x.x..x..x.', tom: '....x..x....x.xx', bass: [0, 0, 1, -2], lead: L('0 . 1 . 4 . 5 . 7 . . . 5 . 4 . 1 . . . 4 . 1 . 0 . . . . . . . 5 . 7 . 8 . 7 . 5 . 4 . 1 . . . 4 . . . 1 . -2 . 0 . . . . . . .') },
  { bpm: 104, root: 62, wave: 'triangle', kick: 'x.........x.....', hot: '...x..x...x..x..', tom: '....x.......x...', bass: [0, 5, -3, 0], lead: L('0 . 2 . 4 . 7 . 9 . 7 . 4 . . . 7 . 9 . 12 . . . 9 . 7 . 4 . 2 . 4 . . . 2 . 0 . -3 . . . 0 . 2 . 4 . 2 . 0 . . . . . . . . . . .') },
  { bpm: 96, root: 56, wave: 'sine', kick: 'x...............', hot: 'x..x....x..x....', tom: '......x.......x.', bass: [0, -4, 3, -2], lead: L('0 . . 3 . . 7 . . . 10 . . . 7 . 8 . . . 7 . . . 3 . . . . . . . 2 . . 3 . . 7 . . . 12 . . . 10 . 7 . . . 3 . . . 0 . . . . . . .') },
  { bpm: 120, root: 60, wave: 'square', kick: 'x...x...x...x...', hot: '..x...x...x...x.', tom: '....x.......x..x', bass: [0, 5, 7, 0], lead: L('0 . . 0 4 . 7 . 12 . . . 7 . . . 9 . . 9 7 . 5 . 4 . . . . . . . 2 . . 2 4 . 5 . 7 . . . 11 . . . 12 . 7 . 4 . 2 . 0 . . . . . . .') },
  { bpm: 126, root: 53, wave: 'sawtooth', kick: 'x..x..x.x..x..x.', hot: 'x..x..x.x..x.xx.', tom: '..x.x....x..x.xx', bass: [0, 1, -2, 0], lead: L('0 . 0 . 7 . 6 . 7 . 8 . 7 . . . 0 . 0 . 7 . 6 . 3 . 1 . 0 . . . 12 . 11 . 8 . 7 . 6 . 7 . 3 . . . 1 . 3 . 1 . 0 . -1 . 0 . . . . .') },
];
