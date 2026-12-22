import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { Desktop } from './core/input';
import { buildModels, defOf } from './enemies/creatures';
import { VrStart } from './core/vr';
import { THEMES } from './arenas/themes';
import { surface } from './core/textures';
import { Game } from './game/game';

const $ = (id: string) => document.getElementById(id)!, start = $('start'), vr = $('vr') as HTMLButtonElement, flat = $('flat') as HTMLButtonElement, note = $('note');
const q = new URLSearchParams(location.search), TEST = q.has('test');

async function boot() {
  // The simulated headset is for automated tests only: ?emulate
  if (import.meta.env.DEV && q.has('emulate')) { const { XRDevice, metaQuest2, metaQuest3 } = await import('iwer'); const d = new XRDevice(q.get('emulate') === '2' ? metaQuest2 : metaQuest3); d.installRuntime({ forceInstall: true }); (window as any).xrDevice = d; if (q.has('quest')) { const m = '../tests/quest.js'; (await import(/* @vite-ignore */ m)).likeQuest(); } }
  await new Promise((r) => setTimeout(r, 30)); // let "Loading…" paint before the heavy work
  const r = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.xr.setFoveation(0.6); document.body.prepend(r.domElement);
  const g = new Game(r); g.input.desk = new Desktop(r.domElement); (window as any).game = g;
  const size = () => { if (r.xr.isPresenting) return; r.setSize(innerWidth, innerHeight); g.cam.aspect = innerWidth / innerHeight; g.cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  // Build and compile every creature now, so the first spawn of each does not stutter.
  buildModels(g.looks); for (const T of THEMES) for (const n of new Set([T.floor, T.wall, T.trim])) { const m = surface(n); r.initTexture(m.map); r.initTexture(m.normalMap); } const warm = defOf('club').instance(); g.scene.add(warm.root); g.update(0.001); r.compile(g.scene, g.cam); g.scene.remove(warm.root); (window as any).warm = warm;

  let playing = false, last = 0, slow = 0, tier = 0;
  const frame = (t: number, f?: XRFrame) => {
    const raw = (t - last) / 1000; last = t; const dt = Math.min(0.05, Math.max(0.001, raw)), pres = r.xr.isPresenting; if (!playing && !pres) { g.input.desk!.lmb = false; }
    if (!pres && vrs.starting) return; const work = () => { g.update(dt, pres ? f ?? null : null, pres ? r.xr.getReferenceSpace() : null); const layer: any = pres ? r.xr.getBaseLayer() : null; g.fx.setViewport(layer ? layer.framebufferHeight ?? layer.textureHeight ?? 1800 : r.domElement.height); r.render(g.scene, g.cam); };
    if (pres) vrs.frame(work, raw); else work();
    // Drop detail in steps if the headset cannot hold 60 frames a second.
    if (pres && raw < 0.2) { slow = raw > 1 / 58 ? slow + raw : Math.max(0, slow - raw * 0.5); if (slow > 3 && tier < 3) { slow = 0; tier++; g.fx.quality = 1 - tier * 0.25; r.xr.setFoveation(Math.min(1, 0.6 + tier * 0.2)); g.arena.thin(1 - tier * 0.25); } if (tier) g.arena.thin(1 - tier * 0.25); }
  };
  if (!TEST) r.setAnimationLoop(frame); (window as any).frame = frame;

  const begin = () => { playing = true; g.audio.start(); g.audio.pause(false); start.style.display = 'none'; };
  const stop = () => { playing = false; start.style.display = 'flex'; g.pause(true); g.audio.pause(true); $('dot').style.display = 'none'; };
  const log = $('log'), say = (title: string, body: string) => { note.textContent = title; log.textContent = body; log.style.display = body ? 'block' : 'none'; start.style.backgroundColor = body ? '#120d0a' : ''; };
  const vrs = new VrStart(r, {
    begun: () => { begin(); g.pause(false); placed = 0; }, hidden: (on) => { g.audio.pause(on); if (on) g.pause(true); },
    ended: (problem, info) => { stop(); vr.disabled = false; vr.textContent = problem ? 'Try VR again (simple mode)' : 'Enter VR'; if (problem) say(problem + ' Tap the red button to try again in simple mode. If that fails too, please send a photo of this page.', info); else say(info ? 'Last VR game: ' + info + '.' : '', ''); },
  });
  const old = VrStart.unfinished(); if (old) { vrs.simple = true; say('The last VR try did not finish, so the next one uses simple mode.', old); VrStart.forget(); }
  const xr = navigator.xr, ok = xr ? await xr.isSessionSupported('immersive-vr').catch(() => false) : false;
  vr.disabled = !ok; vr.textContent = ok ? (vrs.simple ? 'Enter VR (simple mode)' : 'Enter VR') : 'VR needs a headset'; flat.disabled = false; if (!ok) note.textContent = 'To play in VR, open this page in the browser on your Quest.';
  vr.onclick = () => { g.audio.start(); vr.textContent = 'Starting VR…'; void vrs.enter(); };
  // Once the first tracked frames arrive, stand the player at the right spot whatever their real position is.
  let placed = 9; const upd = g.update.bind(g); g.update = (dt, f, ref) => { upd(dt, f, ref); if (f && placed < 3 && ++placed === 3) { const p = g.player; g.level < 0 ? p.place(0, 3.4, 0) : p.place(p.head.x, p.head.z, 0); } };
  flat.onclick = () => { begin(); g.pause(false); $('dot').style.display = 'block'; try { (r.domElement.requestPointerLock() as any)?.catch?.(() => {}); } catch { /* dragging works too */ } };
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !r.xr.isPresenting && !vrs.starting) g.pause(true); });
}
boot().catch((e) => { note.textContent = 'The game could not start: ' + e.message; console.error(e); });
