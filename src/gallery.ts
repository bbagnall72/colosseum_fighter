import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WEAPON_SETS } from './models/arsenal';
import { BRUTE_DESIGNS } from './models/brutes';
import { FIGHTER_DESIGNS } from './models/fighters';
import { HEALER_DESIGNS } from './models/healers';
import { SKY_DESIGNS } from './models/skybeasts';
import { TOILET_DESIGNS } from './models/toilets';
import { makeArena, makeHub } from './arenas/build';
import { LOOKS } from './arenas/looks';
import { THEMES } from './arenas/themes';
import { bruteDef, healerDef, raiderDef, skyDef, toiletDef } from './models/creatures';
import { Bow, makeGlove, makeShield, makeSword } from './models/weapons';

/* Development page: shows one model for a design review. gallery.html?m=toilet&a=0.6&d=3&open=1 */
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.setPixelRatio(devicePixelRatio); r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; document.body.append(r.domElement);
const s = new Scene(); s.background = new Color('#5b4a3c'); s.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.5;
const sun = new DirectionalLight('#fff0d0', 2.6); sun.position.set(2, 4, -3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); s.add(sun, new HemisphereLight('#cfe0ff', '#8a6a48', 0.6));
const floor = new Mesh(new PlaneGeometry(20, 20), new MeshStandardMaterial({ color: '#a98c66' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
if (q.has('arena')) {
  const id = q.get('arena')!, A = id === 'hub' ? makeHub() : makeArena(THEMES.findIndex((t) => t.id === id), q.has('look') ? LOOKS[id][num('look', 0)] : undefined); s.clear(); s.background = null; A.addTo(s); s.environment = A.makeEnv(r).texture; s.environmentIntensity = A.T.env; r.shadowMap.enabled = true; let tri = 0; A.root.traverse((o) => { const m = o as Mesh; if (m.isMesh && !(m as any).isInstancedMesh) tri += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); console.log(A.T.name, 'triangles', Math.round(tri));
  if (q.has('open')) for (const d of A.doors) d.target = 1; for (let i = 0; i < 30; i++) A.update(0.1);
  if (q.has('toilets')) 'abcd'.split('').forEach((k, i) => { const t = TOILET_DESIGNS[k]().instance(), op = i % 2 ? 0 : 1; t.root.position.set((i - 1.5) * 1.35, 0, 4.2); t.root.scale.setScalar(1.12); t.root.rotation.y = Math.PI + (i - 1.5) * -0.18; const o = q.has('all') ? 1 : op; t.b.lid.rotation.x = o * 1.75; t.b.neck.position.y = 0.06 + o * 0.56; t.b.head.scale.setScalar(0.35 + 0.65 * o); if (!o) t.b.neck.scale.setScalar(0.35); t.mesh.castShadow = true; A.root.add(t.root); });
  if (q.has('brutes')) 'abcd'.split('').forEach((k, i) => { const t = BRUTE_DESIGNS[k]().instance(), x = (1.5 - i) * 1.85; t.root.position.set(x, 0, 3.6); t.root.rotation.y = x * 0.2; t.b.armR.rotation.set(0.75, 0, 0.12); t.b.foreR.rotation.x = 1.15; t.b.armL.rotation.set(0.35, 0, -0.15); t.b.foreL.rotation.x = 0.8; t.b.legR.rotation.x = 0.2; t.b.legL.rotation.x = -0.15; A.root.add(t.root); });
  if (q.has('fighters')) 'abcd'.split('').forEach((k, i) => { const t = FIGHTER_DESIGNS[k]((['sword', 'club', 'axe', 'sword'] as const)[i]).instance(), x = (1.5 - i) * 1.3; t.root.position.set(x, 0, 2.6); t.root.rotation.y = x * 0.25; t.b.armR.rotation.set(0.9, 0, 0.15); t.b.foreR.rotation.x = 1.1; t.b.armL.rotation.set(0.35, 0, -0.2); t.b.foreL.rotation.x = 0.8; t.b.legR.rotation.x = 0.25; t.b.legL.rotation.x = -0.2; A.root.add(t.root); });
  if (q.has('healers')) 'abcd'.split('').forEach((k, i) => { const t = HEALER_DESIGNS[k]().instance(), x = (1.5 - i) * 1.25; t.root.position.set(x, 0, 2.4); t.root.rotation.y = x * 0.25; t.b.armL.rotation.set(0.6, 0, -0.55); t.b.foreL.rotation.x = 0.9; t.b.armR.rotation.x = 0.4; t.b.foreR.rotation.x = 0.7; t.b.weapon.rotation.x = -1.1; A.root.add(t.root); });
  if (q.has('skies')) 'abcd'.split('').forEach((k, i) => { const t = SKY_DESIGNS[k]().instance(); t.root.position.set((1.5 - i) * 1.75, 2.3 + [0.1, 0.45, 0, 0.35][i], 2.6); t.root.rotation.set(0, (1.5 - i) * 0.25, [0.06, -0.08, 0.05, -0.05][i]); t.b.screw.rotation.y = i; A.root.add(t.root); });
  const c = new PerspectiveCamera(num('fov', 75), innerWidth / innerHeight, 0.05, 500); c.position.set(num('x', 0), num('y', 1.65), num('z', A.R - 3)); c.rotation.order = 'YXZ'; c.rotation.y = num('a', 0); c.rotation.x = num('t', 0.12); r.render(s, c); console.log(id, 'draws', r.info.render.calls, 'tris', r.info.render.triangles); (window as any).ready = true; await new Promise(() => {});
}
const m = q.get('m') ?? 'club'; let o: Object3D, h = 0.9;
if (/^set-/.test(m)) { // a whole weapon set side by side, or one piece with &w=
  const S = WEAPON_SETS[m[4]], w = q.get('w'); o = new Object3D(); const add = (x: Object3D, p: [number, number, number], r: [number, number, number]) => { x.position.set(...p); x.rotation.set(...r); o.add(x); };
  if (!w || w === 'sword') add(S.sword(), w ? [0.17, -0.38, 0] : [0.62, -0.42, 0], [Math.PI / 2, 0.42, m[4] === 'b' ? Math.PI / 2 : 0]); if (!w || w === 'shield') add(S.shield(), [0, 0, 0], [0, 0, 0]); if (!w || w === 'bow') { const b = S.bow(); b.pull(num('pull', 0)); add(b.root, w ? [0, 0, 0] : [-0.62, 0, 0], [0, 1.0, 0]); } o.position.y = 1; }
else if (m === 'sword') { o = makeSword(); o.position.y = 1; } else if (m === 'shield') { o = makeShield(); o.position.y = 1; } else if (m === 'glove') { o = makeGlove(1); o.position.y = 1; }
else if (m === 'bow') { const b = new Bow(); b.pull(num('pull', 0)); o = b.root; o.position.y = 1; }
else {
  const def = m.startsWith('brute-') ? BRUTE_DESIGNS[m[6]]() : m.startsWith('fighter-') ? FIGHTER_DESIGNS[m[8]]((q.get('k') ?? 'sword') as 'club') : m.startsWith('healer-') ? HEALER_DESIGNS[m.slice(7)]() : m.startsWith('sky-') ? SKY_DESIGNS[m.slice(4)]() : m.startsWith('toilet-') ? TOILET_DESIGNS[m.slice(7)]() : m === 'brute' ? bruteDef() : m === 'healer' ? healerDef() : m === 'sky' ? skyDef() : m === 'toilet' ? toiletDef() : m === 'king' ? toiletDef(true) : raiderDef(m as 'club'), i = def.instance(), b = i.b; o = i.root;
  if (m.startsWith('sky')) { o.position.y = 1.1; h = 1.3; }
  if (b.armR) { b.armR.rotation.set(0.5, 0, 0.15); b.foreR.rotation.x = 1.0; b.armL.rotation.set(0.3, 0, -0.2); b.foreL.rotation.x = 0.7; }
  if (m.startsWith('healer')) { b.armL.rotation.set(0.5, 0, -0.5); b.foreL.rotation.x = 0.8; b.weapon.rotation.x = -1.5; }
  if (m.startsWith('toilet') || m === 'king') { const op = num('open', 0); b.lid.rotation.x = op * 1.75; b.neck.position.y = 0.2 + op * 0.42; b.head.scale.setScalar(0.4 + 0.6 * op); if (!op) b.neck.scale.setScalar(0.4); h = 0.7; }
  i.mesh.castShadow = true; console.log(m, 'triangles', i.mesh.geometry.attributes.position.count / 3);
}
if (['sword', 'shield', 'glove', 'bow'].includes(m) || m.startsWith('set-')) h = 1;
s.add(o); const c = new PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 50), a = num('a', 0.5), d = num('d', 3.6);
c.position.set(Math.sin(a) * d, h + num('y', 0.35), -Math.cos(a) * d); c.lookAt(0, h, 0); r.render(s, c); (window as any).ready = true;
