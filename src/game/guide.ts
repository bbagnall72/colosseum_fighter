import { Group, LinearMipmapLinearFilter, Mesh } from 'three';
import leftUrl from '../assets/controller-left.webp?inline';
import rightUrl from '../assets/controller-right.webp?inline';
import sideLeftUrl from '../assets/controller-side-left.webp?inline';
import sideRightUrl from '../assets/controller-side-right.webp?inline';
import { geo, part, prop } from '../core/kit';
import { Board } from './ui';

/** Pictures of the Quest 3 controllers, and where their buttons are in each picture. */
const load = (src: string) => { const i = new Image(); i.src = src; return i; };
const PICS = { left: load(leftUrl), right: load(rightUrl), 'side-left': load(sideLeftUrl), 'side-right': load(sideRightUrl) };
const SPOTS: Record<keyof typeof PICS, Record<string, [number, number]>> = { left: { stick: [99, 50], x: [149, 118], y: [197, 81] }, right: { stick: [217, 50], a: [166, 118], b: [119, 81] }, 'side-left': { trigger: [415, 274] }, 'side-right': { trigger: [147, 274] } };
export const picturesReady = Promise.all(Object.values(PICS).map((i) => i.decode().catch(() => {})));
const GOLD = '#ffd23a', CREAM = '#fff6e0';

/** Draws a controller `h` high with its top left corner at x, y, and rings round some buttons. Returns where a button ended up. */
function controller(b: Board, k: keyof typeof PICS, x: number, y: number, h: number, rings: string[] = []) {
  const g = b.g, i = PICS[k], s = h / (i.naturalHeight || (k.startsWith('side') ? 311 : 534)); if (i.complete && i.naturalWidth) g.drawImage(i, x, y, i.naturalWidth * s, h); const at = (n: string): [number, number] => [x + SPOTS[k][n][0] * s, y + SPOTS[k][n][1] * s];
  for (const n of rings) { const [cx, cy] = at(n), r = (n === 'trigger' ? 44 : n === 'stick' ? 36 : 26) * s; g.save(); g.shadowColor = GOLD; g.shadowBlur = 26; g.strokeStyle = GOLD; g.lineWidth = Math.max(7, 8 * s); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.restore(); } return at;
}
/** A round key cap with a letter, as printed on the controller. */
function key(b: Board, t: string, x: number, y: number, r: number) { const g = b.g; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#2b2b30'; g.fill(); g.lineWidth = r * 0.14; g.strokeStyle = GOLD; g.stroke(); b.text(t, x, y + r * 0.06, r * 1.25, '#ffffff'); }
function line(b: Board, pts: [number, number][]) { const g = b.g; g.strokeStyle = GOLD; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
function sword(b: Board, x: number, y: number, s: number) { const g = b.g; g.save(); g.translate(x, y); g.rotate(0.6); g.scale(s, s); g.fillStyle = '#dfe8f0'; g.beginPath(); g.moveTo(-9, 28); g.lineTo(-9, -60); g.lineTo(0, -80); g.lineTo(9, -60); g.lineTo(9, 28); g.fill(); g.fillStyle = '#d9a93a'; g.fillRect(-30, 26, 60, 11); g.fillStyle = '#7a4a26'; g.fillRect(-6, 37, 12, 32); g.beginPath(); g.arc(0, 74, 9, 0, 7); g.fillStyle = '#d9a93a'; g.fill(); g.restore(); }
function bow(b: Board, x: number, y: number, s: number) { const g = b.g; g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.strokeStyle = '#b8743a'; g.lineWidth = 12; g.beginPath(); g.moveTo(-18, -78); g.quadraticCurveTo(62, 0, -18, 78); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-18, -78); g.lineTo(-40, 0); g.lineTo(-18, 78); g.stroke(); g.strokeStyle = '#e8d0a0'; g.lineWidth = 6; g.beginPath(); g.moveTo(-40, 0); g.lineTo(52, 0); g.stroke(); g.fillStyle = '#dfe8f0'; g.beginPath(); g.moveTo(52, -13); g.lineTo(78, 0); g.lineTo(52, 13); g.fill(); g.restore(); }
function heart(b: Board, x: number, y: number, s: number) { const g = b.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#ff4a5a'; g.beginPath(); g.moveTo(0, 38); g.bezierCurveTo(-62, -4, -34, -46, 0, -16); g.bezierCurveTo(34, -46, 62, -4, 0, 38); g.fill(); g.restore(); }
function arrows(b: Board, x: number, y: number, s: number) { for (const d of [-1, 1]) { const yy = y + d * 12 * s; line(b, [[x - 34 * s, yy], [x + 34 * s, yy]]); line(b, [[x + d * 18 * s, yy - 12 * s], [x + d * 34 * s, yy], [x + d * 18 * s, yy + 12 * s]]); } }

export type Pic = 'switch' | 'bow' | 'sticks';
/** The picture inside a pop-up. It has the middle of a 1024 x 620 board to itself, from y 130 to y 450. */
export function picture(b: Board, p: Pic, left: boolean) {
  if (p === 'switch') { controller(b, 'left', 120, 132, 330, ['x']); controller(b, 'right', 710, 132, 330, ['a']); key(b, 'X', 380, 200, 46); key(b, 'A', 644, 200, 46); b.text('or', 512, 200, 50, CREAM); sword(b, 402, 370, 0.85); arrows(b, 512, 370, 1); bow(b, 622, 370, 0.85); }
  else if (p === 'sticks') { controller(b, 'left', 190, 132, 330, ['stick']); controller(b, 'right', 640, 132, 330, ['stick']); b.text('Walk', 420, 180, 58, GOLD); b.text('Turn', 604, 180, 58, GOLD); }
  else { const s = left ? 'side-left' : 'side-right'; controller(b, s, left ? 90 : 540, 170, 225, ['trigger']); b.text('Trigger', left ? 270 : 800, 425, 50, GOLD); controller(b, left ? 'left' : 'right', left ? 760 : 90, 132, 330, [left ? 'x' : 'a']); key(b, left ? 'X' : 'A', left ? 700 : 330, 190, 44); bow(b, left ? 700 : 350, 345, 0.8); }
}

/** Two big boards in the hall: every control, and how to fight. */
export class Guide {
  root = new Group(); private boards: Board[] = []; private shown = '';
  constructor() {
    for (const [i, a] of [1.95, -1.95].entries()) {
      const b = new Board(1536, 1024, 3.2); b.tex.generateMipmaps = true; b.tex.minFilter = LinearMipmapLinearFilter; b.tex.anisotropy = 8; const w = 3.2, h = 3.2 * 1024 / 1536, G = new Group(), frame = prop([part(geo.box(w + 0.1, h + 0.1, 0.05, 0.02), '#5b3a1e', { p: [0, 0, -0.035] }), ...[-1, 1].flatMap((s) => [part(geo.box(0.07, h + 0.16, 0.09, 0.015), '#c99a3e', { p: [s * (w / 2 + 0.04), 0, -0.03], metal: 0.85, rough: 0.35 }), part(geo.box(w + 0.16, 0.07, 0.09, 0.015), '#c99a3e', { p: [0, s * (h / 2 + 0.04), -0.03], metal: 0.85, rough: 0.35 })])]) as Mesh;
      G.add(frame, b.mesh); (b.mesh.material as { transparent: boolean }).transparent = false; G.position.set(Math.sin(a) * 6.3, 1.9, -Math.cos(a) * 6.3); G.rotation.y = Math.atan2(-G.position.x, 3 - G.position.z); this.root.add(G); this.boards[i] = b;
    }
    void picturesReady.then(() => { this.shown = ''; });
  }
  draw(keys: boolean, left: boolean) {
    const id = `${keys}${left}`; if (id === this.shown) return; this.shown = id; const [c, f] = this.boards; for (const b of this.boards) b.round(0, 0, 1536, 1024, 10, '#241509');
    c.text('Controls', 768, 78, 96, '#ffd878');
    if (keys) [['W A S D', 'Walk'], ['Mouse', 'Look and aim'], ['Left click', 'Swing, or hold to draw the bow'], ['Right click', 'Raise the shield'], ['Q', 'Swap sword and bow'], ['Tab', 'Menu']].forEach(([k, t], i) => { c.text(k, 90, 220 + i * 128, 66, GOLD, 'left'); c.text(t, 560, 220 + i * 128, 66, CREAM, 'left', true, 920); });
    else {
      const L = controller(c, 'left', 400, 200, 500, ['stick', 'x', 'y']), R = controller(c, 'right', 840, 200, 500, ['stick', 'a', 'b']); const call = (from: [number, number], y: number, side: -1 | 1, a: string, t: string) => { const x = side < 0 ? 350 : 1186; line(c, [[from[0] + side * 26, from[1]], [x + side * -20, y], [x, y]]); c.text(a, side < 0 ? 40 : 1204, y - (t ? 24 : 0), 62, GOLD, 'left', true, 300); if (t) c.text(t, side < 0 ? 40 : 1204, y + 40, 48, CREAM, 'left', true, 306); };
      call(L('stick'), 220, -1, 'Left stick', 'Walk'); call(L('x'), 420, -1, 'X', 'Sword or bow'); call(R('stick'), 220, 1, 'Right stick', 'Turn'); call(R('a'), 420, 1, 'A', 'Sword or bow'); const ly = L('y'), rb = R('b'); line(c, [[ly[0] + 26, ly[1]], [768, 186]]); line(c, [[rb[0] - 26, rb[1]], [768, 186]]); c.text('Y or B: Menu', 768, 156, 54, GOLD);
      const s = left ? 'side-left' : 'side-right'; controller(c, s, 90, 748, 230, ['trigger']); c.text('Trigger (index finger)', 560, 800, 62, GOLD, 'left', true, 930); c.text('Hold to draw the bow, let go to shoot.', 560, 878, 50, CREAM, 'left', true, 930); c.text('Also presses buttons on boards.', 560, 942, 50, CREAM, 'left', true, 930);
    }
    f.text('How to fight', 768, 78, 96, '#ffd878'); const rows: [(x: number, y: number) => void, string, string][] = [
      [(x, y) => sword(f, x, y, 0.72), 'Sword', 'Swing fast. Arms, legs and heads can come off!'], [(x, y) => bow(f, x, y, 0.72), 'Bow', keys ? 'Hold left click, aim, let go' : 'Hand to the string, hold trigger, pull back, let go'], [(x, y) => { f.round(x - 42, y - 48, 84, 74, 12, '#a8422a', '#d9a93a', 7); const g = f.g; g.beginPath(); g.moveTo(x - 42, y + 18); g.lineTo(x, y + 58); g.lineTo(x + 42, y + 18); g.fillStyle = '#a8422a'; g.fill(); }, 'Shield', 'Hold it toward whoever attacks you'], [(x, y) => heart(f, x, y, 1.05), 'Hearts', 'Walk over them to get health back'], [(x, y) => { const g = f.g; g.strokeStyle = '#fff4dc'; g.lineWidth = 17; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 16, y + 24); g.quadraticCurveTo(x + s * 64, y + 18, x + s * 50, y - 42); g.stroke(); } f.round(x - 25, y, 50, 48, 18, '#8a4a35'); }, 'Horns down', 'It is about to charge. Step aside!']];
    rows.forEach(([d, t, s], i) => { const y = 226 + i * 158; d(120, y); f.text(t, 230, y - 32, 68, GOLD, 'left'); f.text(s, 230, y + 40, 54, CREAM, 'left', true, 1270); }); c.push(); f.push();
  }
}

/** A straw target in the hall that keeps score. */
export class Target {
  root = new Group(); private sign = new Board(640, 200, 1.25); private best = 0; score = 0; hits = 0; private shake = 0; private face = new Group(); static readonly Y = 1.55; static readonly R = 0.62;
  constructor() {
    const C = ['#f6f0e0', '#2a2a30', '#3f8fd0', '#d8382c', '#ffd23a'], discs = C.map((c, i) => part(geo.cyl(Target.R - i * 0.12, Target.R - i * 0.12, 0.05, 36), c, { p: [0, 0, 0.1 + i * 0.006], r: [Math.PI / 2, 0, 0], vary: 0.03, rough: 0.9 }));
    this.face.add(prop([part(geo.cyl(Target.R + 0.04, Target.R + 0.04, 0.22, 36), '#c9a050', { p: [0, 0, 0], r: [Math.PI / 2, 0, 0], vary: 0.2 }), ...discs])); this.face.position.y = Target.Y; const legs = prop([...[-1, 1].map((s) => part(geo.cyl(0.035, 0.04, 2.3, 8), '#7a5230', { p: [s * 0.42, 1.1, -0.12], r: [0, 0, s * 0.16] })), part(geo.cyl(0.035, 0.04, 2.3, 8), '#6b4526', { p: [0, 1.05, -0.5], r: [0.36, 0, 0] })]); this.sign.mesh.position.set(0, 2.5, 0.05); this.root.add(legs, this.face, this.sign.mesh); this.say('Try your bow!', 'Shoot the bullseye');
  }
  private say(a: string, b: string) { const s = this.sign; s.g.clearRect(0, 0, 640, 200); s.round(5, 5, 630, 190, 30, 'rgba(36,21,9,.92)', '#c99a3e', 6); s.text(a, 320, 68, 78, GOLD, 'center', true, 600); s.text(b, 320, 146, 52, CREAM, 'center', true, 600); s.push(); }
  /** Points from 2 to 10 for an arrow whose path crosses the face at this distance from the middle; 0 for a miss. */
  hit(d: number): number { if (d > Target.R) return 0; const n = 10 - 2 * Math.min(4, Math.floor(d / 0.12)); if (d > Target.R - 0.02) return 0; this.hits++; this.score = n; this.best = Math.max(this.best, n); this.shake = 1; this.say(n === 10 ? 'Bullseye! 10' : `${n} points`, `Best: ${this.best}`); return n; }
  update(dt: number, t: number) { this.shake *= Math.exp(-5 * dt); this.face.rotation.x = this.shake * 0.12 * Math.sin(t * 38); }
}
