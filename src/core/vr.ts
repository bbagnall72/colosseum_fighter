import type { WebGLRenderer } from 'three';

/*
 * Starting VR, with a safety net. On a headset a failure looks like plain blackness, so every step is written down,
 * and if no picture arrives the session is closed and the page says what happened. The notes stay on this device.
 */
const KEY = 'colosseum-vr-log', SIMPLE = 'colosseum-vr-simple';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private window */ } };
const text = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 220);

export interface VrHooks { begun(): void; ended(problem: string | null, summary: string): void; hidden(on: boolean): void; }

export class VrStart {
  session: XRSession | null = null; starting = false; frames = 0; private t0 = 0; private log: string[] = []; private errs = 0; private run = 0; private seen = new Set<string>(); private slow = 0; private sum = 0; private worst = 0; private problem: string | null = null; private stage = '';
  /** Set after a failed try: the next one leaves out everything optional. */
  simple = get(SIMPLE) === '1';
  constructor(private r: WebGLRenderer, private hooks: VrHooks) {
    // Shader and driver errors only show up in the console, which nobody can see in a headset.
    const ce = console.error.bind(console); console.error = (...a: unknown[]) => { ce(...a); if (this.session || this.starting) this.fault('console', a.map(text).join(' ')); };
    addEventListener('error', (e) => { if (this.session) this.fault('page', e.error ?? e.message); }); addEventListener('unhandledrejection', (e) => { if (this.session) this.fault('promise', e.reason); });
    r.domElement.addEventListener('webglcontextlost', () => { if (this.session || this.starting) this.fail('The graphics system stopped.'); });
  }
  /** Notes left by a try that never finished, for example because the browser was closed while black. */
  static unfinished(): string | null { const l = get(KEY); return l && !l.includes('END') ? l : null; }
  static forget() { put(KEY, null); }

  private mark(s: string) { this.stage = s; this.log.push(`${((performance.now() - this.t0) / 1000).toFixed(1)}s ${s}`); if (this.log.length > 40) this.log.splice(20, 1); put(KEY, this.log.join('\n')); }
  private fault(where: string, e: unknown) { const k = text(e), s = `${where}: ${k}`; if (this.seen.has(k) || this.seen.size > 8) return; this.seen.add(k); this.mark('PROBLEM ' + s); }

  async enter() {
    if (this.starting || this.session) return; this.starting = true; this.t0 = performance.now(); this.log = []; this.seen.clear(); this.frames = this.errs = this.run = this.slow = this.sum = this.worst = 0; this.problem = null;
    try {
      this.mark(`asking for VR${this.simple ? ' (simple mode)' : ''}`);
      const s = await navigator.xr!.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: this.simple ? [] : ['bounded-floor', 'layers'] }); this.session = s; this.mark('VR allowed, ' + s.visibilityState);
      s.addEventListener('end', () => this.finish()); s.addEventListener('visibilitychange', () => { this.mark('headset says ' + s.visibilityState); if (this.frames > 30) this.hooks.hidden(s.visibilityState !== 'visible'); }); this.watch(s);
      // three.js picks its drawing path by looking for this method, so hiding it selects the older, simpler one.
      const B = (globalThis as any).XRWebGLBinding?.prototype; if (this.simple && B?.createProjectionLayer) { try { delete B.createProjectionLayer; } catch { /* keep the normal path */ } }
      await (this.r.getContext() as any).makeXRCompatible?.(); this.mark('graphics ready'); await this.r.xr.setSession(s); if (this.session !== s) return; this.mark('drawing started'); this.starting = false; this.hooks.begun();
      // Never wait for this: the Quest Browser only answers while frames are being drawn, so waiting for it before drawing hangs forever.
      if (!this.simple) try { const f = (s as any).supportedFrameRates as Float32Array | undefined; if (f && Array.from(f).includes(72)) (s as any).updateTargetFrameRate(72).catch(() => {}); } catch { /* keep the default rate */ }
    } catch (e) { this.fault(this.stage, e); if (this.session) this.fail(`It stopped at "${this.stage}".`); else { this.starting = false; this.problem = 'VR could not start. ' + text(e); this.report(); } }
  }

  /** Counts only time when the headset is showing the page, so a permission question or the room setup does not trip it. */
  private watch(s: XRSession) {
    let quiet = 0, last = 0; const id = setInterval(() => {
      if (this.session !== s) { clearInterval(id); return; } if (this.frames !== last) { last = this.frames; quiet = 0; return; } if (s.visibilityState !== 'visible') return;
      if (++quiet >= 16) { clearInterval(id); this.fail(this.frames ? 'The picture stopped.' : `No picture arrived. It stopped at "${this.stage}".`); } }, 500);
  }

  /** Runs one headset frame. An error in one frame must not end the drawing loop, which would leave the headset black. */
  frame(work: () => void, seconds: number) {
    try { work(); this.run = 0; } catch (e) { this.errs++; this.fault('frame ' + this.frames, e); if (++this.run > 60) { this.fail('The game hit an error.'); return; } }
    if (++this.frames === 1) this.mark('first frame'); if (this.frames > 60 && seconds < 0.5) { this.sum += seconds; this.worst = Math.max(this.worst, seconds); if (seconds > 1 / 58) this.slow++; } if (this.frames === 60 || this.frames === 240) this.peek();
    if (this.frames === 300 && !this.errs) put(SIMPLE, null);
  }
  private peek() {
    try { const g = this.r.getContext(), e = g.getError(), rt: any = this.r.getRenderTarget(), n = 8, b = new Uint8Array(n * n * 4); let max = 0; if (rt) for (const [x, y] of [[0.25, 0.5], [0.2, 0.35], [0.3, 0.65]]) { this.r.readRenderTargetPixels(rt, Math.floor(rt.width * x), Math.floor(rt.height * y), n, n, b); for (let i = 0; i < b.length; i++) if (i % 4 < 3) max = Math.max(max, b[i]); } this.mark(`frame ${this.frames}, picture brightness ${max}, ${rt?.width}x${rt?.height}, graphics code ${e}`); } catch (e) { this.fault('peek', e); }
  }

  private fail(why: string) { this.problem = why; this.mark('GAVE UP ' + why); this.starting = false; const s = this.session; if (!s) { this.report(); return; } s.end().catch(() => {}); setTimeout(() => { if (this.session === s) this.finish(); }, 1500); }
  private finish() { if (!this.session) return; this.session = null; this.starting = false; if (this.frames < 60 && !this.problem) this.problem = 'VR closed before a picture arrived.'; this.report(); }
  private report() {
    const n = this.frames - 60, sum = n > 60 && this.sum > 0 ? `${Math.round(n / this.sum)} frames a second, ${Math.round((100 * this.slow) / n)}% slow, longest pause ${Math.round(this.worst * 1000)} ms, ${this.errs} errors` : ''; this.mark(`END ${sum || 'no picture'}`);
    if (this.problem) { this.simple = true; put(SIMPLE, '1'); } this.hooks.ended(this.problem, this.problem ? this.log.join('\n') : sum);
  }
}
