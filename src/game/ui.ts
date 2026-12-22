import { CanvasTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { geo, part, prop } from '../core/kit';
import { clamp, turnTo, v3 } from '../core/util';

const FONT = 'Georgia, "Times New Roman", serif';
export class Board {
  mesh: Mesh; g: CanvasRenderingContext2D; tex: CanvasTexture;
  constructor(public w: number, public h: number, sx: number, over = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; this.g = c.getContext('2d')!; this.tex = new CanvasTexture(c); this.tex.colorSpace = SRGBColorSpace; this.tex.minFilter = LinearFilter; this.tex.generateMipmaps = false; this.mesh = new Mesh(new PlaneGeometry(sx, (sx * h) / w), new MeshBasicMaterial({ map: this.tex, transparent: true, fog: false, depthTest: !over, depthWrite: false, toneMapped: false })); this.mesh.renderOrder = over ? 200 : 80; }
  round(x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, lw = 4) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
  text(t: string, x: number, y: number, size: number, color = '#fff3d8', align: CanvasTextAlign = 'center', bold = true, max?: number) { const g = this.g; g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineWidth = size / 7; g.strokeStyle = 'rgba(20,8,2,.8)'; g.lineJoin = 'round'; g.strokeText(t, x, y, max); g.fillStyle = color; g.fillText(t, x, y, max); }
  push() { this.tex.needsUpdate = true; }
}

/** Status plate that floats low in front of the player, where a glance down finds it. */
export class Hud {
  b = new Board(768, 176, 0.62, true); private key = ''; private yaw = 0;
  constructor() { this.b.mesh.rotation.order = 'YXZ'; }
  update(dt: number, head: Vector3, yaw: number, s: { hp: number; wave: string; foes: number; mode: string; canSwitch: boolean; show: boolean; flat: boolean; pitch: number; btn: string }) {
    const m = this.b.mesh; m.visible = s.show; if (!s.show) return; this.yaw = s.flat ? yaw : turnTo(this.yaw, yaw, dt * 3.5 * Math.min(1.4, Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw))) * 2));
    if (s.flat) { const c = Math.cos(s.pitch), k = Math.sin(s.pitch), d = 1, dn = -0.5; m.position.set(head.x - Math.sin(yaw) * (d * c - dn * k), head.y + d * k + dn * c, head.z - Math.cos(yaw) * (d * c - dn * k)); m.rotation.set(s.pitch, yaw, 0); }
    else { m.position.set(head.x - Math.sin(this.yaw) * 0.72, head.y - 0.62, head.z - Math.cos(this.yaw) * 0.72); m.rotation.set(-0.72, this.yaw, 0); }
    const key = `${Math.ceil(s.hp)}|${s.wave}|${s.foes}|${s.mode}|${s.canSwitch}`; if (key === this.key) return; this.key = key; const b = this.b, g = b.g, k = clamp(s.hp / 100); g.clearRect(0, 0, 768, 176); b.round(6, 6, 756, 164, 28, 'rgba(28,16,10,.78)', '#c99a3e', 5);
    b.round(110, 34, 620, 44, 20, '#1a0c08', '#5a3a1a', 3); if (k > 0) { const c = k > 0.5 ? '#5fc24a' : k > 0.25 ? '#e8b23c' : '#e2412e'; b.round(114, 38, Math.max(34, 612 * k), 36, 17, c); b.round(120, 42, Math.max(20, 600 * k), 10, 5, 'rgba(255,255,255,.3)'); }
    g.fillStyle = '#e2412e'; g.beginPath(); g.moveTo(60, 80); g.bezierCurveTo(10, 46, 34, 20, 60, 42); g.bezierCurveTo(86, 20, 110, 46, 60, 80); g.fill(); b.text(s.wave, 34, 126, 34, '#ffe6ae', 'left'); b.text(s.foes > 0 ? `${s.foes} left` : '', 390, 126, 34, '#fff3d8', 'center'); b.text(s.mode, 734, 126, 32, '#ffe6ae', 'right', true, 230); b.push();
  }
}

/** Big announcement in the world, a few metres ahead. */
export class Banner {
  b = new Board(1024, 620, 2.7); private t = 0; private dur = 0; text = '';
  constructor() { this.b.mesh.visible = false; }
  /** `draw` adds a picture between the title and the text. */
  show(title: string, sub: string, head: Vector3, yaw: number, dur = 3.2, draw?: (b: Board) => void) { this.text = title + (sub ? ' | ' + sub : ''); const b = this.b; b.g.clearRect(0, 0, 1024, 620); const L = sub ? sub.split('\n') : [], o = draw ? 0 : 150; b.round(12, 12 + o, 1000, draw ? 596 : 296, 40, draw ? 'rgba(26,13,7,.82)' : 'rgba(26,13,7,.62)', 'rgba(224,176,74,.8)', 5); if (draw) { b.text(title, 512, 74, 82, '#ffd878', 'center', true, 960); draw(b); L.forEach((l, i) => b.text(l, 512, (L.length > 1 ? 500 : 530) + i * 62, 52, '#fff6e0', 'center', true, 970)); } else { b.text(title, 512, o + (sub ? 84 : 160), 100, '#ffd878', 'center', true, 980); L.forEach((l, i) => b.text(l, 512, o + (L.length > 1 ? 190 : 216) + i * 62, 48, '#fff6e0', 'center', true, 990)); } b.push(); this.t = 0; this.dur = dur; b.mesh.visible = true; b.mesh.position.set(head.x - Math.sin(yaw) * 3, head.y + (draw ? 0.4 : 0.55), head.z - Math.cos(yaw) * 3); b.mesh.rotation.y = yaw; }
  hide() { this.dur = Math.min(this.dur, this.t + 0.3); }
  update(dt: number) { const m = this.b.mesh; if (!m.visible) return; this.t += dt; const k = clamp(this.t / 0.25) * clamp((this.dur - this.t) / 0.4); (m.material as MeshBasicMaterial).opacity = k; m.scale.setScalar(0.85 + 0.15 * k); if (this.t > this.dur) m.visible = false; }
}

export interface Button { label: string; act: () => void; on?: boolean; wide?: boolean; }
const _n = v3(), _o = v3(), _d = v3();
/** A board of buttons. Point at one and pull the trigger. */
export class Panel {
  root = new Group(); b = new Board(1024, 1024, 1.25); dot: Mesh; ray: Mesh; private rects: { x: number; y: number; w: number; h: number; b: Button }[] = []; private hover = -1; visible = true; get: () => { title: string; buttons: Button[] };
  constructor(get: () => { title: string; buttons: Button[] }) { this.get = get; const f = prop([part(geo.box(1.33, 1.33, 0.05, 0.02), '#5b3a1e', { p: [0, 0, -0.035] }), ...[-1, 1].flatMap((s) => [part(geo.box(0.05, 1.36, 0.08, 0.015), '#c99a3e', { p: [s * 0.655, 0, -0.03], metal: 0.85, rough: 0.35 }), part(geo.box(1.36, 0.05, 0.08, 0.015), '#c99a3e', { p: [0, s * 0.655, -0.03], metal: 0.85, rough: 0.35 })])]); this.root.add(f, this.b.mesh);
    this.dot = new Mesh(geo.sphere(0.012, 10, 8), new MeshBasicMaterial({ color: '#ffe27a', fog: false })); this.ray = new Mesh(geo.cyl(0.002, 0.003, 1, 6), new MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.6, fog: false })); this.dot.visible = this.ray.visible = false; this.redraw(); }
  redraw() {
    const b = this.b, { title, buttons } = this.get(); b.round(0, 0, 1024, 1024, 20, '#241509'); b.text(title, 512, 66, 62, '#ffd878'); this.rects = []; const rows: Button[][] = []; for (const q of buttons) { const l = rows[rows.length - 1]; if (q.wide || !l || l.length > 1 || l[0].wide) rows.push([q]); else l.push(q); }
    const h = Math.min(122, 880 / rows.length); rows.forEach((r, i) => r.forEach((q, j) => { const w = r.length === 1 ? 960 : 472, x = 32 + j * 488, y = 124 + i * h; this.rects.push({ x, y, w, h: h - 16, b: q }); }));
    this.rects.forEach((r, i) => { b.round(r.x, r.y, r.w, r.h, 18, i === this.hover ? '#a8422a' : r.b.on ? '#6b4a1e' : '#4a2c18', i === this.hover ? '#ffe27a' : '#a8803a', i === this.hover ? 6 : 3); b.text(r.b.label, r.x + r.w / 2, r.y + r.h / 2, r.w > 500 ? 42 : 36, '#fff3d8', 'center', true, r.w - 24); }); b.push();
  }
  /** Returns true when the pointer is on the board. */
  point(from: Vector3, dir: Vector3, press: boolean, start: Vector3): boolean {
    this.root.updateMatrixWorld(true); const m = this.root.matrixWorld; _n.setFromMatrixColumn(m, 2).normalize(); _o.setFromMatrixPosition(m); const den = dir.dot(_n), t = den < -0.05 ? _o.sub(from).dot(_n) / den : -1; let hit = -1, on = false;
    if (t > 0 && t < 5) { _d.copy(from).addScaledVector(dir, t); this.dot.position.copy(_d); this.ray.position.copy(start).add(_d).multiplyScalar(0.5); const l = start.distanceTo(_d); this.ray.scale.y = l; this.ray.quaternion.setFromUnitVectors(_n.set(0, 1, 0), _o.copy(_d).sub(start).normalize()); this.root.worldToLocal(_d); const x = (_d.x / 1.25 + 0.5) * 1024, y = (0.5 - _d.y / 1.25) * 1024; on = x > 0 && x < 1024 && y > 0 && y < 1024; hit = this.rects.findIndex((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h); }
    this.dot.visible = this.ray.visible = on && this.root.visible; if (hit !== this.hover) { this.hover = hit; this.redraw(); } if (press && hit >= 0) { this.rects[hit].b.act(); this.redraw(); } return on;
  }
  hidePointer() { this.dot.visible = this.ray.visible = false; }
}
