import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, ColorRepresentation, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, NormalBlending,
  Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { softDot } from './textures';
import { clamp, range, UP, v3 } from './util';

class Particles {
  points: Points; private n: number; private i = 0; private pos: Float32Array; private col: Float32Array; private siz: Float32Array;
  private vel: Float32Array; private life: Float32Array; private max: Float32Array; private s0: Float32Array; private grav: Float32Array; private live = 0; readonly u = { h: { value: 1000 }, map: { value: softDot() } };
  constructor(n: number, additive: boolean) {
    this.n = n; this.pos = new Float32Array(n * 3).fill(-999); this.col = new Float32Array(n * 4); this.siz = new Float32Array(n); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.s0 = new Float32Array(n); this.grav = new Float32Array(n);
    const g = new BufferGeometry(); for (const [k, a, s] of [['position', this.pos, 3], ['color', this.col, 4], ['size', this.siz, 1]] as const) g.setAttribute(k, new BufferAttribute(a, s).setUsage(DynamicDrawUsage));
    this.points = new Points(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: additive ? AdditiveBlending : NormalBlending,
      vertexShader: 'attribute float size; attribute vec4 color; varying vec4 c; uniform float h; void main(){ c=color; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(180.,size*h*projectionMatrix[1][1]*.5/max(.05,-v.z)); }',
      fragmentShader: 'uniform sampler2D map; varying vec4 c; void main(){ float a=texture2D(map,gl_PointCoord).a*c.a; if(a<.01) discard; gl_FragColor=vec4(c.rgb,a);\n#include <colorspace_fragment>\n}' }));
    this.points.frustumCulled = false; this.points.renderOrder = 60;
  }
  add(p: Vector3, vx: number, vy: number, vz: number, c: Color, a: number, size: number, life: number, grav: number) {
    const i = this.i; this.i = (i + 1) % this.n; this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 4] = c.r; this.col[i * 4 + 1] = c.g; this.col[i * 4 + 2] = c.b; this.col[i * 4 + 3] = a; this.s0[i] = size; this.life[i] = this.max[i] = life; this.grav[i] = grav; this.live = Math.max(this.live, life);
  }
  update(dt: number) {
    this.points.visible = this.live > 0; if (this.live <= 0) return; this.live -= dt;
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.siz[i] = 0; continue; } const l = (this.life[i] -= dt), k = clamp(l / this.max[i]), j = i * 3; this.vel[j + 1] -= this.grav[i] * dt; const dr = Math.exp(-1.2 * dt); this.vel[j] *= dr; this.vel[j + 2] *= dr; this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt; if (this.pos[j + 1] < 0.02 && this.grav[i] > 0) { this.pos[j + 1] = 0.02; this.vel[j + 1] *= -0.35; } this.siz[i] = this.s0[i] * (0.35 + 0.65 * k); this.col[i * 4 + 3] = Math.min(this.col[i * 4 + 3], k * 1.4); }
    for (const k of ['position', 'color', 'size']) this.points.geometry.attributes[k].needsUpdate = true;
  }
}

const _c = new Color(), _m = new Matrix4(), _q = new Quaternion(), _s = v3(), _a = v3(), _b = v3(), FLAT = new Quaternion().setFromAxisAngle(v3(1, 0, 0), -Math.PI / 2);
export class Fx {
  root = new Group(); private glow = new Particles(700, true); private dust = new Particles(300, false); private shadows: InstancedMesh; private ns = 0; private barBg: InstancedMesh; private barFg: InstancedMesh; private nb = 0; private beams: Mesh[] = []; private nbm = 0; private trail: Mesh; private tp: Vector3[] = []; quality = 1; ambient: ColorRepresentation | null = null;
  constructor() {
    this.shadows = new InstancedMesh(new CircleGeometry(1, 20), new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.5, map: softDot(), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 40);
    this.shadows.frustumCulled = false; this.shadows.renderOrder = 5;
    const bar = (c: string, o: number) => { const m = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false }), 24); m.frustumCulled = false; m.renderOrder = o; return m; };
    this.barBg = bar('#1a0f0a', 70); this.barFg = bar('#ffffff', 71); for (let i = 0; i < 24; i++) this.barFg.setColorAt(i, _c.set('#fff'));
    const cg = new CylinderGeometry(1, 1, 1, 8, 1, true); cg.translate(0, 0.5, 0);
    for (let i = 0; i < 26; i++) { const m = new Mesh(cg, new MeshBasicMaterial({ color: '#ff3020', transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.frustumCulled = false; m.renderOrder = 62; this.beams.push(m); this.root.add(m); }
    const N = 10, g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(N * 6), 3).setUsage(DynamicDrawUsage)); g.setAttribute('al', new BufferAttribute(new Float32Array(N * 2), 1).setUsage(DynamicDrawUsage)); const ix: number[] = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.trail = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: 'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(.75,.88,1.)*a,1.); }' })); this.trail.frustumCulled = false; this.trail.renderOrder = 61;
    this.root.add(this.glow.points, this.dust.points, this.shadows, this.barBg, this.barFg, this.trail, this.bubbles);
  }
  /** Magic shields: see-through, bright at the edge, with ripples running over them when they are struck. */
  private bubbles = (() => {
    const g = new SphereGeometry(1, 30, 20); g.setAttribute('k', new InstancedBufferAttribute(new Float32Array(8), 2).setUsage(DynamicDrawUsage));
    const m = new InstancedMesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { t: { value: 0 } },
      vertexShader: 'attribute vec2 k; varying vec2 q; varying vec3 n,v,o; void main(){ q=k; o=position; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); n=normalize(position); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform float t; varying vec2 q; varying vec3 n,v,o; void main(){ float e=1.-abs(dot(normalize(n),normalize(v))); float w=.5+.5*sin(o.y*17.+t*3.+3.*sin(o.x*6.+t)+2.*sin(o.z*7.-t*1.4)); float a=q.x*(.1+.95*pow(e,2.2)+.14*pow(w,5.))+q.y*(.22+.5*w); vec3 c=mix(vec3(.25,.75,1.),vec3(.75,.5,1.),.5+.5*sin(o.y*3.+t*2.)); gl_FragColor=vec4(mix(c,vec3(1.),q.y*.6)*a,1.); }' }), 4); m.frustumCulled = false; m.renderOrder = 61; m.count = 0; return m;
  })(); private nbb = 0;
  /** `k` is how solid the shield is, `hit` how brightly it flashes; both 0 to 1. */
  bubble(p: Vector3, r: number, k: number, hit: number) { if (this.nbb > 3) return; const a = this.bubbles.geometry.attributes.k as InstancedBufferAttribute; a.setXY(this.nbb, k, hit); a.needsUpdate = true; this.bubbles.setMatrixAt(this.nbb++, _m.makeScale(r, r, r).setPosition(p)); this.bubbles.instanceMatrix.needsUpdate = true; }
  /** A crackling bolt between two points; it takes a new path every time it is drawn. */
  bolt(a: Vector3, b: Vector3, r: number, wild: number, n = 6, alpha = 1) { const p = v3().copy(a), q = v3(); for (let i = 1; i <= n; i++) { q.lerpVectors(a, b, i / n); if (i < n) q.add(_a.set(range(-1, 1), range(-1, 1), range(-1, 1)).multiplyScalar(wild)); this.beam(p, q, r * 2.6, '#4a7dff', 0.4 * alpha); this.beam(p, q, r, '#e4f2ff', alpha); p.copy(q); } }
  setViewport(h: number) { this.glow.u.h.value = this.dust.u.h.value = h; }
  /** Glowing burst: sparks, magic, embers. */
  burst(p: Vector3, color: ColorRepresentation, n = 14, speed = 3, size = 0.05, life = 0.5, grav = 6, dir?: Vector3) { _c.set(color); n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) { _a.set(range(-1, 1), range(-1, 1), range(-1, 1)).normalize(); if (dir) _a.addScaledVector(dir, 0.9); const s = speed * range(0.35, 1); this.glow.add(p, _a.x * s, _a.y * s, _a.z * s, _c, 1, size * range(0.6, 1.3), life * range(0.6, 1.2), grav); } }
  puff(p: Vector3, color: ColorRepresentation, n = 8, speed = 1, size = 0.35, life = 0.8) { _c.set(color); n = Math.ceil(n * this.quality); for (let i = 0; i < n; i++) this.dust.add(p, range(-1, 1) * speed, range(0.1, 0.8) * speed, range(-1, 1) * speed, _c, 0.45, size * range(0.6, 1.3), life * range(0.7, 1.2), 0); }
  mote(p: Vector3, v: Vector3, color: ColorRepresentation, size: number, life: number) { this.glow.add(p, v.x, v.y, v.z, _c.set(color), 0.9, size, life, 0); }

  begin() { this.ns = this.nb = this.nbm = this.nbb = 0; }
  shadow(x: number, z: number, r: number) { if (this.ns < 40 && r > 0.02) this.shadows.setMatrixAt(this.ns++, _m.compose(_a.set(x, 0.018 + this.ns * 0.0004, z), FLAT, _s.set(r * 1.5, r * 1.5, 1))); }
  bar(p: Vector3, k: number, cam: Quaternion, w = 0.5, color = '#e2412e') {
    if (this.nb >= 24) return; const i = this.nb++; this.barBg.setMatrixAt(i, _m.compose(p, cam, _s.set(w + 0.03, 0.075, 1)));
    _a.set(-(w * (1 - k)) / 2, 0, 0.004).applyQuaternion(cam).add(p); this.barFg.setMatrixAt(i, _m.compose(_a, cam, _s.set(Math.max(0.001, w * k), 0.045, 1))); this.barFg.setColorAt(i, _c.set(color));
  }
  beam(a: Vector3, b: Vector3, r: number, color: ColorRepresentation, alpha = 1) { const m = this.beams[this.nbm++]; if (!m) return; m.visible = true; m.position.copy(a); _b.subVectors(b, a); const l = _b.length(); m.quaternion.setFromUnitVectors(UP, _b.normalize()); m.scale.set(r, l, r); (m.material as MeshBasicMaterial).color.set(color).multiplyScalar(alpha); }
  sword(base: Vector3 | null, tip: Vector3 | null, speed: number) {
    if (!base || !tip) { this.tp.length = 0; this.trail.visible = false; return; }
    this.tp.unshift(base.clone().lerp(tip, 0.35), tip.clone()); if (this.tp.length > 20) this.tp.length = 20; const k = clamp((speed - 2) / 6); this.trail.visible = k > 0.01 && this.tp.length > 6; if (!this.trail.visible) return;
    const p = this.trail.geometry.attributes.position as BufferAttribute, al = this.trail.geometry.attributes.al as BufferAttribute; for (let i = 0; i < 20; i++) { const q = this.tp[Math.min(i, this.tp.length - 2 + (i % 2))]; p.setXYZ(i, q.x, q.y, q.z); al.setX(i, (1 - Math.floor(i / 2) / 9) * k * (i % 2 ? 0.4 : 0.04)); } p.needsUpdate = al.needsUpdate = true;
  }
  end(dt: number, near: Vector3) {
    this.shadows.count = this.ns; this.shadows.instanceMatrix.needsUpdate = true; this.barBg.count = this.barFg.count = this.nb; this.barBg.visible = this.barFg.visible = this.nb > 0; this.barBg.instanceMatrix.needsUpdate = this.barFg.instanceMatrix.needsUpdate = true; if (this.barFg.instanceColor) this.barFg.instanceColor.needsUpdate = true;
    this.bubbles.count = this.nbb; (this.bubbles.material as ShaderMaterial).uniforms.t.value += dt;
    for (let i = this.nbm; i < this.beams.length; i++) this.beams[i].visible = false;
    if (this.ambient && Math.random() < dt * 14 * this.quality) { _a.set(near.x + range(-7, 7), range(0.2, 4), near.z + range(-7, 7)); this.mote(_a, _b.set(range(-0.2, 0.2), range(0.02, 0.25), range(-0.2, 0.2)), this.ambient, range(0.02, 0.05), range(3, 6)); }
    this.glow.update(dt); this.dust.update(dt);
  }
}

/** Shell around the camera: fades to black, comfort tunnel while moving, and a red edge when hurt. */
export class Veil {
  mesh: Mesh; private u = { fade: { value: 0 }, tunnel: { value: 0 }, hurt: { value: 0 }, low: { value: 0 } };
  constructor(cam: Object3D) {
    this.mesh = new Mesh(new SphereGeometry(0.4, 24, 16), new ShaderMaterial({ side: BackSide, transparent: true, depthTest: false, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; uniform float fade,tunnel,hurt,low; void main(){ float a=acos(clamp(-normalize(d).z,-1.,1.)); float t=tunnel*smoothstep(.52,.78,a); float h=max(hurt,low)*smoothstep(.28,.85,a)*.75; float o=max(max(fade,t),h); vec3 c=vec3(.55,.02,.01)*h*(1.-max(fade,t)); gl_FragColor=vec4(c/max(o,.001),o); }' }));
    this.mesh.renderOrder = 1000; this.mesh.frustumCulled = false; cam.add(this.mesh);
  }
  set(fade: number, tunnel: number, hurt: number, low: number) { this.u.fade.value = fade; this.u.tunnel.value = tunnel; this.u.hurt.value = hurt; this.u.low.value = low; this.mesh.visible = Math.max(fade, tunnel, hurt, low) > 0.01; }
}
