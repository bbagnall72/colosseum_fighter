import { Fans } from './fans';
import { Nav, Round } from './nav';
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, DoubleSide, Fog, FogExp2, Group, HemisphereLight, InstancedMesh, LinearFilter,
  Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PMREMGenerator, Quaternion, RingGeometry, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Texture, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { Batch, charMaterial, geo, merge, part, surfaceMat, Tint } from '../core/kit';
import { surface } from '../core/textures';
import { clamp, damp, pick, rnd, setSeed, smooth, TAU, v3 } from '../core/util';
import { Theme, THEMES } from './themes';

export type DoorKind = 'entrance' | 'exit' | 'gate' | 'portal';
export interface Door { a: number; kind: DoorKind; pos: Vector3; dir: Vector3; open: number; target: number; leaves: Object3D[]; portal: Mesh | null; theme: number; }
const DW = 2.7, DH = 3.0;
/** Angle 0 is straight ahead of the entrance (-Z) and grows to the right. */
export const polar = (a: number, r: number, y = 0) => v3(Math.sin(a) * r, y, -Math.cos(a) * r);

function ringWall(r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, seg: number, caps = true): BufferGeometry {
  const p: number[] = [], P = (r: number, y: number, a: number) => { const v = polar(a, r, y); return [v.x, v.y, v.z]; };
  const quad = (a: number[], b: number[], c: number[], d: number[]) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
  const rows = y1 - y0 > 1.5 ? 3 : 1;
  for (let i = 0; i < seg; i++) {
    const s = a0 + ((a1 - a0) * i) / seg, e = a0 + ((a1 - a0) * (i + 1)) / seg;
    for (let k = 0; k < rows; k++) { const u = y0 + ((y1 - y0) * k) / rows, w = y0 + ((y1 - y0) * (k + 1)) / rows; quad(P(r0, u, s), P(r0, u, e), P(r0, w, e), P(r0, w, s)); }
    quad(P(r0, y1, s), P(r0, y1, e), P(r1, y1, e), P(r1, y1, s));
  }
  if (caps) { quad(P(r1, y0, a0), P(r0, y0, a0), P(r0, y1, a0), P(r1, y1, a0)); quad(P(r0, y0, a1), P(r1, y0, a1), P(r1, y1, a1), P(r0, y1, a1)); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g;
}

export function textTexture(lines: { t: string; size: number; color?: string; bold?: boolean }[], w: number, h: number, bg?: string): Texture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; const tot = lines.reduce((s, l) => s + l.size * 1.25, 0); let y = (h - tot) / 2;
  for (const l of lines) { g.font = `${l.bold === false ? '' : 'bold '}${l.size}px Georgia, serif`; y += l.size * 0.625; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(l.t, w / 2 + 2, y + 3, w * 0.95); g.fillStyle = l.color ?? '#fff'; g.fillText(l.t, w / 2, y, w * 0.95); y += l.size * 0.625; }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.minFilter = LinearFilter; t.generateMipmaps = false; return t;
}

const portalMat = (a: string, b: string) => new ShaderMaterial({
  uniforms: { t: { value: 0 }, a: { value: new Color(a) }, b: { value: new Color(b) }, k: { value: 1 } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 v; uniform float t,k; uniform vec3 a,b; void main(){ vec2 p=(v-.5)*vec2(1.8,2.); float r=length(p), an=atan(p.y,p.x);
    float s=sin(an*3.+r*9.-t*2.2)*.5+.5, q=sin(an*5.-r*14.+t*1.4)*.5+.5; float e=smoothstep(1.05,.15,r); vec3 c=mix(b*.35,b,s); c=mix(c,a,q*e); c+=a*pow(e,4.)*.7; gl_FragColor=vec4(c*k,1.); 
    #include <colorspace_fragment>
  }`,
});

function skyMesh(T: Theme): Mesh {
  const s = v3(...T.sunDir).normalize();
  const m = new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { c0: { value: new Color(T.sky[0]) }, c1: { value: new Color(T.sky[1]) }, c2: { value: new Color(T.sky[2]) }, sun: { value: s }, sc: { value: new Color(T.sun) }, cc: { value: new Color(T.cloudColor) }, cl: { value: T.clouds }, st: { value: T.stars }, tex: { value: surface('cloud').map }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 c0,c1,c2,sun,sc,cc; uniform float cl,st,t; uniform sampler2D tex;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 c=mix(c2,c1,smoothstep(0.,.28,y)); c=mix(c,c0,smoothstep(.2,.85,y));
      float s=max(dot(n,sun),0.); c+=sc*(pow(s,900.)*4.+pow(s,24.)*.28+pow(s,5.)*.1);
      if(n.y>.02){ vec2 u=n.xz/(n.y+.18)*.16; float a=texture2D(tex,u*.8+t*.0012).r, b=texture2D(tex,u*1.9-t*.0018).g; float k=smoothstep(.3-cl*.16,.42,a*.72+b*.28); c=mix(c,cc*(.82+.3*b),k*smoothstep(.02,.2,n.y)*.85); }
      if(st>0.){ vec2 g=vec2(atan(n.x,n.z)*70.,n.y*90.); vec2 i=floor(g); float q=h(i); vec2 f=fract(g)-.5; c+=st*step(.965,q)*smoothstep(.22,.0,length(f))*(.5+.5*sin(t*2.+q*90.))*smoothstep(.1,.4,n.y); }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const g = new Mesh(new SphereGeometry(200, 24, 16), m); g.frustumCulled = false; g.renderOrder = 50; return g;
}

let pmrem: PMREMGenerator | null = null; // kept, because making a new one compiles its shaders again
const _m = new Matrix4(), _q = new Quaternion(), _s = v3(), _UP = v3(0, 1, 0);

export interface Cover extends Round { y0: number; y1: number; stand: boolean; by: { alive: boolean; gone: boolean } | null }
export class Arena {
  /** Height of the top of the building. */
  rim = 8;
  /** Things tall enough for a flier to hide behind, on the sand and up in the stands, and the routes round them. */
  covers: Cover[] = []; private tall: Round[] = []; airNav: Nav; fans: Fans | null = null;
  root = new Group(); obstacles: Round[] = []; nav: Nav; doors: Door[] = []; lamps: Vector3[] = []; sun: DirectionalLight; hemi: HemisphereLight; sky: Mesh; fog: FogExp2 | Fog; spinners: { o: Object3D; v: number; axis: 'x' | 'y' | 'z' }[] = [];
  cheer = 0.15; time = 0; private crowd: InstancedMesh | null = null; private crowdU = { t: { value: 0 }, c: { value: 0.2 } }; private ticks: ((dt: number) => void)[] = []; private own: { dispose(): void }[] = [];
  readonly wallH: number; private batch: Batch; private floorM: MeshStandardMaterial; private wallM: MeshStandardMaterial; private trimM: MeshStandardMaterial; private propM = charMaterial();
  constructor(public T: Theme, public R: number, doors: { a: number; kind: DoorKind; theme?: number }[], public hub = false) {
    setSeed(T.id.length * 977 + R * 31); this.wallH = hub ? 4.6 : 3.9; this.nav = new Nav(this.obstacles, R); this.airNav = new Nav(this.tall, R + 5.5);
    this.sun = new DirectionalLight(T.sun, T.sunPower); this.sun.position.set(...T.sunDir).normalize().multiplyScalar(45); this.hemi = new HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]);
    this.sun.castShadow = true; const c = this.sun.shadow.camera, e = R + 6; c.left = c.bottom = -e; c.right = c.top = e; c.near = 5; c.far = 90; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.fog = new FogExp2(T.fog[0], T.fog[1]); this.sky = skyMesh(T); this.root.add(this.sun, this.sun.target, this.hemi, this.sky); this.ticks.push(() => { (this.sky.material as ShaderMaterial).uniforms.t.value = this.time; });
    // Torch and glow positions must exist before the batch is filled, because their light is baked into vertex colours.
    if (T.lampColor) for (const a of hub ? [0.35, -0.35, 1.05, -1.05, 1.8, -1.8, 2.6, -2.6] : [0.45, -0.45, 1.6, -1.6, 2.3, -2.3, 2.85, -2.85]) this.lamps.push(polar(a, R - 0.55, 2.5));
    const lamp = new Color(T.lampColor ?? '#000'), lampK = T.id === 'hub' ? 2.6 : 5, tint: Tint = (p, n, col) => {
      const r = Math.hypot(p.x, p.z); let k = 1;
      if (p.y < 0.05 && n.y > 0.7) k *= 1 - 0.4 * smooth((r - (R - 1.6)) / 1.6); else if (r < R + 0.5) k *= 0.62 + 0.38 * smooth(p.y / 1.4);
      let l = 0; for (const q of this.lamps) { const d2 = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; l += lampK / (0.8 + d2); }
      col.r *= k + lamp.r * l; col.g *= k + lamp.g * l; col.b *= k + lamp.b * l;
    };
    this.batch = new Batch(tint);
    this.floorM = surfaceMat(surface(T.floor), { rough: T.floor === 'tiles' ? 0.16 : T.floor === 'marble' ? 0.3 : 0.95, bump: T.floor === 'tiles' ? 0.5 : 0.9, env: T.floor === 'tiles' ? 0.8 : 0.5 });
    this.wallM = surfaceMat(surface(T.wall), { rough: T.wall === 'marble' ? 0.35 : 0.88 }); this.trimM = T.trim === T.wall ? this.wallM : surfaceMat(surface(T.trim), { rough: T.trim === 'marble' ? 0.35 : 0.88 });
    if (T.floor === 'ash') { const pulse = { value: 1 }; this.floorM.onBeforeCompile = (s) => { s.uniforms.pulse = pulse; s.uniforms.crack = { value: T.cracks ? new Vector4(...T.cracks, 1) : new Vector4(1, 0.32, 0.06, 0) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float pulse; uniform vec4 crack;').replace('#include <emissivemap_fragment>', 'float ck = smoothstep(.12,.5,diffuseColor.r-diffuseColor.b); totalEmissiveRadiance += crack.rgb*ck*pulse; diffuseColor.rgb = mix(diffuseColor.rgb, crack.rgb*diffuseColor.r, crack.a*smoothstep(.0,.15,diffuseColor.r-diffuseColor.b));'); }; this.ticks.push(() => { pulse.value = 1.5 + 0.5 * Math.sin(this.time * 1.3); }); }
    for (const d of doors) this.addDoor(d.a, d.kind, d.theme ?? 0);
    this.shell(); if (!hub) { if (T.id !== 'sand') this.perches(); this.stands(); } this.props(); T.decor?.({ add: (g, o, c) => this.batch.add(this.propM, g, o, c), block: (x, z, r) => { this.obstacles.push({ x, z, r }); if (r < 0.5) this.tall.push({ x, z, r }); }, spot: polar, rnd, R, H: this.wallH });
    this.batch.build(this.root); this.own.push(this.floorM, this.wallM, this.trimM, this.propM);
  }

  private shell() {
    const { T, R, batch: b, wallH: H } = this, gap = (DW / 2 + 0.05) / R;
    const fl = new RingGeometry(0.01, R + 3.4, 72, 26); fl.rotateX(-Math.PI / 2); b.add(this.floorM, fl, {}, T.floorColor, T.floor === 'tiles' ? 0.16 : 0.22);
    const ds = [...this.doors].sort((x, y) => x.a - y.a);
    ds.forEach((d, i) => {
      const n = ds[(i + 1) % ds.length], a0 = d.a + gap, a1 = (i === ds.length - 1 ? n.a + TAU : n.a) - gap, seg = Math.max(2, Math.ceil((a1 - a0) * R / 0.9));
      b.add(this.wallM, ringWall(R, R + 0.6, 0, H, a0, a1, seg), { ring: R }, T.wallColor, 0.3);
      b.add(this.trimM, ringWall(R - 0.14, R + 0.1, 0, 0.45, a0, a1, seg), { ring: R }, T.trimColor, 0.3);
      b.add(this.wallM, ringWall(R, R + 0.6, DH, H, d.a - gap, d.a + gap, 3, false), { ring: R }, T.wallColor, 0.3);
    });
    b.add(this.trimM, ringWall(R - 0.2, R + 0.7, H, H + 0.28, 0, TAU, 96, false), { ring: R }, T.trimColor, 0.3); b.add(this.trimM, ringUnder(R - 0.2, R, H), {}, T.trimColor, 0.3);
    // half columns and banners between the doors
    const n = this.hub ? 20 : 26; for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU; if (this.doors.some((d) => Math.abs(Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a))) * R < DW / 2 + 0.75)) continue;
      const p = polar(a, R - 0.02);
      if (T.wall === 'bamboo') { b.add(this.propM, geo.cyl(0.11, 0.13, H + 0.5, 10), { p: [p.x, H / 2, p.z], rough: 0.6 }, '#c9a95a'); for (let k = 0; k < 5; k++) b.add(this.propM, geo.torus(0.125, 0.018, 12, 5), { p: [p.x, 0.5 + k * 0.8, p.z], r: [Math.PI / 2, 0, 0] }, '#7a5a2a'); }
      else { b.add(this.trimM, geo.cyl(0.2, 0.23, H - 0.75, 12), { p: [p.x, H / 2 + 0.05, p.z] }, T.trimColor, 0.3); b.add(this.trimM, geo.box(0.56, 0.3, 0.56, 0.05), { p: [p.x, H - 0.2, p.z], r: [0, -a, 0] }, T.trimColor, 0.3); b.add(this.trimM, geo.box(0.56, 0.24, 0.56, 0.05), { p: [p.x, 0.5, p.z], r: [0, -a, 0] }, T.trimColor, 0.3); }
      if (i % 2 === 0) { const a2 = ((i + 1) / n) * TAU; if (!this.doors.some((d) => Math.abs(Math.atan2(Math.sin(a2 - d.a), Math.cos(a2 - d.a))) * R < DW / 2 + 1)) this.banner(polar(a2, R - 0.07, H - 0.25), a2); }
    }
    for (const l of this.lamps) this.torch(l);
  }
  private banner(p: Vector3, a: number) {
    const T = this.T, sh = [[-0.42, 0], [0.42, 0], [0.42, -1.7], [0, -2.1], [-0.42, -1.7]], v: number[] = []; for (const [i, j, k] of [[0, 2, 1], [0, 3, 2], [0, 4, 3]]) for (const q of [i, k, j].reverse()) v.push(sh[q][0], sh[q][1], 0);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); if ((g.attributes.normal as BufferAttribute).getZ(0) < 0) g.scale(1, 1, -1), g.computeVertexNormals();
    this.batch.add(this.propM, g, { p: [p.x, p.y, p.z], r: [0, -a, 0], rough: 0.9 }, T.banner);
    const f = v3(0, 0, 0.012).applyAxisAngle(_UP, -a); this.batch.add(this.propM, geo.torus(0.2, 0.035, 20, 5), { p: [p.x + f.x, p.y - 0.85, p.z + f.z], r: [0, -a, 0], metal: 0.7, rough: 0.4 }, '#e8bf5a');
    this.batch.add(this.propM, geo.cone(0.09, 0.3, 4), { p: [p.x + f.x, p.y - 0.85, p.z + f.z], r: [0, -a, 0], s: [1, 1, 0.15], metal: 0.7, rough: 0.4 }, '#e8bf5a'); this.batch.add(this.propM, geo.cyl(0.025, 0.025, 1, 8), { p: [p.x, p.y, p.z], r: [Math.PI / 2, 0, -a + Math.PI / 2].map((x, i) => (i === 0 ? 0 : i === 1 ? -a : Math.PI / 2)) as any, metal: 0.8, rough: 0.4 }, '#c99a3e');
  }
  private flames: Mesh[] = [];
  private torch(l: Vector3) {
    const mush = this.T.id === 'mushroom'; if (mush) return this.giantShroom(l.x * 0.985, l.z * 0.985, 0.55 + rnd() * 0.5, pick(['#38d6b8', '#6a7dff', '#c05ae0']), 1.0);
    const b = this.batch; b.add(this.propM, geo.cone(0.17, 0.42, 12), { p: [l.x, l.y - 0.3, l.z], r: [Math.PI, 0, 0], metal: 0.8, rough: 0.45 }, '#5a4636'); b.add(this.propM, geo.torus(0.17, 0.025, 16, 6), { p: [l.x, l.y - 0.09, l.z], r: [Math.PI / 2, 0, 0], metal: 0.8, rough: 0.4 }, '#c99a3e');
    const f = new Mesh(flameGeo, flameMat); f.position.copy(l); f.position.y += 0.18; f.scale.setScalar(0.9 + rnd() * 0.3); f.userData.ph = rnd() * 9; this.root.add(f); this.flames.push(f);
  }
  private giantShroom(x: number, z: number, s: number, cap: string, glow: number, y = 0) {
    const b = this.batch, M = this.propM; b.add(M, geo.lathe([[0.42, 0], [0.26, 0.5], [0.19, 1.6], [0.2, 2.5], [0.3, 2.9]], 14), { p: [x, y, z], s, rough: 0.7 }, '#d9cdb8');
    b.add(M, geo.lathe([[0.3, 2.75], [1.0, 2.6], [1.35, 2.62], [1.4, 2.72], [1.22, 3.1], [0.8, 3.45], [0.35, 3.62], [0.001, 3.66]], 22), { p: [x, y, z], s, glow: glow * 0.55, rough: 0.35 }, cap);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.25 + (i % 4) * 0.27; b.add(M, geo.sphere(0.09 + (i % 3) * 0.03, 8, 6), { p: [x + Math.cos(a) * r * s, y + (3.66 - r * r * 0.44) * s, z + Math.sin(a) * r * s], s: [s, s * 0.6, s], glow: 1.2 }, '#eafff4'); }
  }

  private addDoor(a: number, kind: DoorKind, theme: number) {
    const { T, R, batch: b, wallH: H } = this, pos = polar(a, R), dir = polar(a, 1), rot = -a, g = new Group(); g.position.copy(pos); g.rotation.y = rot; this.root.add(g);
    const at = (x: number, y: number, z: number): [number, number, number] => { const v = v3(x, y, z).applyAxisAngle(_UP, rot).add(pos); return [v.x, v.y, v.z]; }, R3: [number, number, number] = [0, rot, 0];
    const tr = this.trimM; const W2 = DW / 2;
    for (const s of [-1, 1]) { b.add(tr, geo.box(0.6, DH + 0.1, 0.95, 0.05), { p: at(s * (W2 + 0.25), DH / 2, 0.1), r: R3 }, T.trimColor, 0.3); b.add(tr, geo.box(0.78, 0.35, 1.1, 0.05), { p: at(s * (W2 + 0.25), 0.17, 0.1), r: R3 }, T.trimColor, 0.3); }
    b.add(tr, geo.box(DW + 1.4, 0.5, 1.1, 0.06), { p: at(0, DH + 0.2, 0.1), r: R3 }, T.trimColor, 0.3);
    if (kind !== 'gate') { const y = DH + 0.45, ped = new BufferGeometry(), w = DW / 2 + 0.8, hh = Math.min(0.95, H + 0.75 - y), z = 0.6; const P = [[-w, 0, z], [w, 0, z], [0, hh, z], [-w, 0, -z], [w, 0, -z], [0, hh, -z]], f: number[] = []; for (const [i, j, k] of [[0, 1, 2], [4, 3, 5], [0, 2, 5], [0, 5, 3], [1, 4, 5], [1, 5, 2]]) f.push(...P[i], ...P[j], ...P[k]); ped.setAttribute('position', new BufferAttribute(new Float32Array(f), 3)); ped.computeVertexNormals(); b.add(tr, ped, { p: at(0, y, 0.05), r: R3 }, T.trimColor, 0.3); b.add(this.propM, geo.sphere(0.17, 16, 10), { p: at(0, y + 0.36, 0.64), r: R3, s: [1, 1, 0.4], metal: 0.9, rough: 0.3 }, '#e0b04a'); }
    // tunnel behind the wall
    const L = kind === 'gate' ? 3.4 : 2.6, zc = -0.6 - L / 2, dark = '#6a5f58'; b.add(this.wallM, geo.box(0.3, DH, L + 0.6, 0), { p: at(-W2 - 0.15, DH / 2, zc + 0.3), r: R3 }, dark, 0.3); b.add(this.wallM, geo.box(0.3, DH, L + 0.6, 0), { p: at(W2 + 0.15, DH / 2, zc + 0.3), r: R3 }, dark, 0.3); b.add(this.wallM, geo.box(DW, 0.3, L + 0.6, 0), { p: at(0, DH + 0.15, zc + 0.3), r: R3 }, dark, 0.3);
    const back = new Mesh(new PlaneGeometry(DW, DH), new MeshBasicMaterial({ color: '#050308', fog: false })); back.position.set(0, DH / 2, -L - 0.55); g.add(back); this.own.push(back.geometry, back.material as MeshBasicMaterial);
    const leaves: Object3D[] = []; let portal: Mesh | null = null;
    if (kind === 'gate') {
      const gs: BufferGeometry[] = [], ir = { metal: 0.85, rough: 0.5 }; for (let i = 0; i < 9; i++) gs.push(part(geo.cyl(0.035, 0.035, DH, 8), '#4a4a52', { p: [-W2 + (i + 0.5) * (DW / 9), DH / 2, 0], ...ir }), part(geo.cone(0.05, 0.16, 6), '#5a5a64', { p: [-W2 + (i + 0.5) * (DW / 9), 0.0, 0], r: [Math.PI, 0, 0], ...ir }));
      for (let i = 0; i < 5; i++) gs.push(part(geo.box(DW, 0.07, 0.05, 0.01), '#4a4a52', { p: [0, 0.35 + i * 0.6, 0], ...ir })); const m = new Mesh(merge(gs), this.propM); m.position.z = -0.35; m.castShadow = true; g.add(m); leaves.push(m);
    } else if (kind !== 'portal') for (const s of [-1, 1]) {
      const w = DW / 2, gs: BufferGeometry[] = []; for (let i = 0; i < 5; i++) gs.push(part(geo.box(w / 5 - 0.01, DH - 0.02, 0.12, 0.015), ['#6b4526', '#7a5230', '#5f3c20', '#734b2a', '#68431f'][i], { p: [-s * (i + 0.5) * (w / 5), DH / 2, 0], vary: 0.08 }));
      for (const y of [0.4, 1.5, 2.6]) { gs.push(part(geo.box(w - 0.04, 0.16, 0.16, 0.015), '#8f7440', { p: [(-s * w) / 2, y, 0], metal: 0.85, rough: 0.4 })); for (let i = 0; i < 5; i++) gs.push(part(geo.sphere(0.035, 8, 6), '#e0b04a', { p: [-s * (i + 0.5) * (w / 5), y, 0.085], metal: 0.9, rough: 0.3 })); }
      gs.push(part(geo.torus(0.13, 0.022, 20, 6), '#e0b04a', { p: [-s * (w - 0.22), 1.15, 0.13], metal: 0.9, rough: 0.3 })); const m = new Mesh(merge(gs), this.propM), h = new Group(); h.position.set(s * w, 0, -0.25); h.add(m); g.add(h); leaves.push(h); m.castShadow = false;
    }
    if (kind === 'exit' || kind === 'portal') {
      const N = THEMES[theme] ?? THEMES[0]; portal = new Mesh(new PlaneGeometry(DW, DH), portalMat(N.portal[0], N.portal[1])); portal.position.set(0, DH / 2, kind === 'portal' ? -0.75 : -1.9); g.add(portal); this.own.push(portal.geometry, portal.material as ShaderMaterial);
      if (kind === 'portal') { const tex = textTexture([{ t: `${theme + 1}. ${N.name}`, size: 54, color: '#ffe6ae' }, { t: N.blurb, size: 32, color: '#fff6e0', bold: false }], 640, 160, '#2a1a10'); const sg = new Mesh(new PlaneGeometry(2.5, 0.62), new MeshBasicMaterial({ map: tex, fog: false })); sg.position.set(0, DH + 0.2, 0.67); g.add(sg); this.own.push(tex, sg.geometry, sg.material as MeshBasicMaterial); b.add(this.propM, geo.box(2.66, 0.76, 0.08, 0.02), { p: at(0, DH + 0.2, 0.61), r: R3, metal: 0.8, rough: 0.35 }, '#c99a3e'); }
    }
    this.doors.push({ a, kind, pos, dir, open: kind === 'portal' ? 1 : 0, target: kind === 'portal' ? 1 : 0, leaves, portal, theme });
  }

  private stands() {
    const { T, R, batch: b, wallH: H } = this, tiers = 6, pts: [number, number, number][] = [];
    const seat = surfaceMat(surface(T.trim), { rough: 0.9 }); this.own.push(seat);
    for (let i = 0; i < tiers; i++) { const r = R + 0.7 + i * 0.95, y = H + 0.1 + i * 0.52; b.add(seat, ringWall(r, r + 1, y - 0.55, y, 0, TAU, 80, false), { ring: R }, T.seats, 0.3); const n = Math.floor((TAU * r) / 1.02); for (let k = 0; k < n; k++) if (rnd() < 0.8) pts.push([((k + rnd() * 0.5) / n) * TAU, r + 0.5, y]); }
    for (const c of this.covers) for (let i = pts.length - 1; i >= 0; i--) { const p = polar(pts[i][0], pts[i][1]), l = Math.hypot(c.x, c.z), f = (p.x * c.x + p.z * c.z) / l - l, s = Math.abs(p.x * c.z - p.z * c.x) / l; if (Math.hypot(f, s) < c.r + 0.3 || (s < 0.75 && f > 0 && f < 2.6)) pts.splice(i, 1); } // room for the big things and for whoever hides behind them

    const cg = merge([part(geo.cyl(0.13, 0.2, 0.5, 7), '#ffffff', { p: [0, 0.34, 0] }), part(geo.sphere(0.115, 7, 5), '#e6b48c', { p: [0, 0.72, 0] }), ...(T.crowdCaps ? [part(geo.dome(0.22, 0.5, 9, 4), '#ffffff', { p: [0, 0.76, 0], glow: 0.5 })] : [part(geo.dome(0.125, 0.5, 7, 2), '#4a2f1e', { p: [0, 0.74, 0.01] })]), part(geo.cyl(0.04, 0.05, 0.34, 4), '#ffffff', { p: [0.2, 0.52, -0.05], r: [0.5, 0, -0.7] }), part(geo.cyl(0.04, 0.05, 0.34, 4), '#ffffff', { p: [-0.2, 0.52, -0.05], r: [0.5, 0, 0.7] })]);
    const cm = new MeshLambertMaterial({ vertexColors: true }), U = this.crowdU; cm.onBeforeCompile = (s) => { s.uniforms.uT = U.t; s.uniforms.uC = U.c; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uC;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph=instanceMatrix[3].x*3.7+instanceMatrix[3].z*5.3; float hp=max(0.,sin(uT*(5.+fract(ph)*4.)+ph)); transformed.y+=hp*uC*.32; transformed.x+=sin(uT*1.6+ph)*.03*position.y; if(abs(position.x)>.13) transformed.y+=uC*.22*(position.y-.3)*(.6+.4*sin(uT*9.+ph));`); };
    const im = (this.crowd = new InstancedMesh(cg, cm, pts.length)), c = new Color(); pts.forEach(([a, r, y], i) => { const p = polar(a, r, y), s = 0.9 + rnd() * 0.25; _q.setFromAxisAngle(_UP, -a + Math.PI); im.setMatrixAt(i, _m.compose(p, _q, _s.set(s, s, s))); c.set(pick(T.crowd)).multiplyScalar(0.8 + rnd() * 0.35); im.setColorAt(i, c); }); im.frustumCulled = false; this.root.add(im); this.own.push(cg, cm); this.fans = new Fans(im, R, (d) => this.tier(d)); this.own.push(this.fans);
    // skyline above the seats
    const r = R + 0.7 + tiers * 0.95 + 0.2, y0 = H + tiers * 0.52, wallTop = T.id === 'bamboo' || T.id === 'mushroom'; this.rim = y0 + (wallTop ? 3.6 : 4.9);
    if (!wallTop) {
      const n = 32; b.add(this.wallM, ringWall(r + 0.9, r + 1.4, y0 - 0.5, y0 + 4.1, 0, TAU, 64, false), { ring: R }, '#9a8f8a', 0.3); b.add(this.trimM, ringWall(r - 0.3, r + 1.5, y0 + 3.3, y0 + 4.2, 0, TAU, 64, false), { ring: R }, T.trimColor, 0.3); b.add(this.trimM, ringUnder(r - 0.3, r + 1, y0 + 3.3), {}, '#a59a90', 0.3);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, p = polar(a, r + 0.05); b.add(this.trimM, geo.cyl(0.26, 0.31, 3.8, 10), { p: [p.x, y0 + 1.5, p.z] }, T.trimColor, 0.3); const q = polar(a, r + 0.3); b.add(this.trimM, geo.box(0.8, 0.8, 0.7, 0), { p: [q.x, y0 + 4.5, q.z], r: [0, -a, 0] }, T.trimColor, 0.3); if (i % 4 === 0) this.flag(q.x, y0 + 4.8, q.z, i); }
    } else if (T.id === 'bamboo') {
      for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, p = polar(a, r), h = 4 + (i % 4 === 0 ? 3.2 : rnd() * 1.4); b.add(this.propM, geo.cyl(0.09, 0.12, h + 4, 8), { p: [p.x, y0 + h / 2 - 2, p.z], rough: 0.6 }, i % 2 ? '#c9a95a' : '#b8954a'); if (i % 4 === 0) this.flag(p.x, y0 + h, p.z, i); }
      for (const y of [0.9, 2.1, 3.3]) b.add(this.propM, geo.torus(r, 0.07, 80, 6), { p: [0, y0 + y, 0], r: [Math.PI / 2, 0, 0], rough: 0.6 }, '#a8873f');
      for (let i = 0; i < 5; i++) { const a = [0.55, -0.75, 1.9, -2.0, 3.3][i], p = polar(a, r + 9 + (i % 2) * 5), h = 13 + (i % 3) * 3; for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(this.propM, geo.cyl(0.12, 0.2, h, 8), { p: [p.x + dx * 0.9, h / 2, p.z + dz * 0.9], r: [dz * 0.05, 0, -dx * 0.05] }, '#b8954a'); b.add(this.propM, geo.cone(2.2, 1.8, 4), { p: [p.x, h + 1.4, p.z], r: [0, Math.PI / 4, 0] }, '#8a4a30'); b.add(this.propM, geo.box(2, 1.4, 2, 0.05), { p: [p.x, h, p.z] }, '#d9b877');
        const gs: BufferGeometry[] = [part(geo.cyl(0.25, 0.25, 0.8, 10), '#7a5a2a', { r: [Math.PI / 2, 0, 0] })]; for (let k = 0; k < 6; k++) { const q = (k / 6) * TAU; gs.push(part(geo.cyl(0.05, 0.07, 4.2, 6), '#8a6a34', { p: [Math.sin(q) * 2.1, Math.cos(q) * 2.1, 0.3], r: [0, 0, -q] }), part(geo.box(1.0, 2.9, 0.03, 0), k % 2 ? '#fff3d8' : '#e0604a', { p: [Math.sin(q) * 2.6 + Math.cos(q) * 0.5, Math.cos(q) * 2.6 - Math.sin(q) * 0.5, 0.3], r: [0, 0.2, -q] })); }
        const w = new Mesh(merge(gs), this.propM), hold = new Group(); hold.position.set(p.x - Math.sin(a) * 1.5, h, p.z + Math.cos(a) * 1.5); hold.rotation.y = -a; hold.add(w); this.root.add(hold); this.spinners.push({ o: w, v: 0.5 + rnd() * 0.6, axis: 'z' }); }
      this.peaks('#7fa8a0', '#a8c8c0');
    } else {
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + rnd() * 0.1, p = polar(a, r + rnd() * 1.5), h = 1 + rnd() * 4; if (i % 3) b.add(this.wallM, geo.box(1.5 + rnd() * 1.6, h * 2, 0.9, 0.08), { p: [p.x, y0, p.z], r: [rnd() * 0.06, -a, rnd() * 0.08] }, '#c0ccc6', 0.3); else this.giantShroom(p.x * 1.12, p.z * 1.12, 2.4 + rnd() * 1.8, pick(['#e0473f', '#8a5ae0', '#e8923c', '#38b6c8']), 0.6); }
      this.peaks('#2f4f5c', '#3f6a70');
    }
  }
  private peaks(c1: string, c2: string) { const v: number[] = [], n = 60, col: number[] = [], A = new Color(c1), B = new Color(c2); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, h = 18 + 16 * Math.abs(Math.sin(i * 1.7 + k) * Math.cos(i * 0.6)), r = 110 - k * 25, p = polar(a0 - 0.08, r, -4), q = polar(a1 + 0.08, r, -4), t = polar((a0 + a1) / 2, r + 5, h * (1 - k * 0.45)); v.push(p.x, p.y, p.z, q.x, q.y, q.z, t.x, t.y, t.z); const c = k ? A : B; for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false })); this.root.add(m); this.own.push(g, m.material as MeshBasicMaterial); }
  private flagM: ShaderMaterial | null = null;
  private flag(x: number, y: number, z: number, i: number) {
    this.batch.add(this.propM, geo.cyl(0.035, 0.045, 2.4, 6), { p: [x, y + 1.2, z], rough: 0.5 }, '#8a6a34');
    if (!this.flagM) { this.flagM = new ShaderMaterial({ side: DoubleSide, uniforms: { t: { value: 0 }, c: { value: new Color(this.T.banner) } }, vertexShader: 'uniform float t; varying float s; void main(){ vec3 p=position; float w=sin(p.x*3.2-t*5.+modelMatrix[3].x)*.16*p.x; s=.8+w*2.2; p.z+=w; p.y+=sin(p.x*2.-t*3.)*.05*p.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 c; varying float s; void main(){ gl_FragColor=vec4(c*s,1.);\n#include <colorspace_fragment>\n}' }); this.own.push(this.flagM); this.ticks.push(() => { this.flagM!.uniforms.t.value = this.time; }); }
    const f = new Mesh(flagGeo, this.flagM); f.position.set(x, y + 1.9, z); f.rotation.y = 0.4 + (i % 3) * 0.1; this.root.add(f);
  }

  /** Height of the steps in the stands, at a distance from the middle; 0 on the sand. */
  tier(d: number) { return this.hub || d < this.R ? 0 : this.wallH + 0.1 + clamp(Math.floor((d - this.R - 0.7) / 0.95), 0, 5) * 0.52; }
  /** Is there cover between two points? */
  hides(a: Vector3, b: Vector3): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-9; return this.covers.some((c) => { const t = ((c.x - a.x) * dx + (c.z - a.z) * dz) / l2; if (t <= 0 || t >= 1) return false; const y = a.y + (b.y - a.y) * t; return y > c.y0 && y < c.y1 && Math.hypot(a.x + dx * t - c.x, a.z + dz * t - c.z) < c.r - 0.12; });
  }
  private cover(x: number, z: number, r: number, y0: number, y1: number, stand: boolean) { this.covers.push({ x, z, r, y0, y1, stand, by: null }); this.tall.push({ x, z, r }); }
  /** Big things in the stands, between the spectators. */
  private perches() {
    const { T, R, batch: b, propM: M } = this, y = this.tier(R + 2); [0.74, -0.74, 1.42, -1.42, 2.3, -2.3].forEach((a, i) => {
      const c = polar(a, R + 2.1), at = (lx: number, ly: number, lz: number): [number, number, number] => { const v = v3(lx, 0, lz).applyAxisAngle(_UP, -a); return [c.x + v.x, y + ly, c.z + v.z]; }, R3: [number, number, number] = [0, -a, 0];
      if (T.id === 'bamboo') { // a great drum
        b.add(M, geo.cyl(1.1, 1.1, 1.1, 26), { p: at(0, 1.45, 0), r: [Math.PI / 2, 0, a], rough: 0.5 }, i % 2 ? '#b3362a' : '#2f7a68'); for (const s of [-1, 1]) { b.add(M, geo.cyl(1.0, 1.0, 0.06, 26), { p: at(0, 1.45, s * 0.57), r: [Math.PI / 2, 0, a], rough: 0.8 }, '#f3e2c0'); b.add(M, geo.torus(1.08, 0.07, 28, 7), { p: at(0, 1.45, s * 0.52), r: R3, rough: 0.6 }, '#5a3a1a'); b.add(M, geo.box(0.16, 1.5, 1.2, 0.04), { p: at(s * 0.95, 0.4, 0), r: R3 }, '#6b4526'); }
        b.add(M, geo.torus(0.42, 0.09, 24, 6), { p: at(0, 1.45, 0.61), r: R3 }, '#c8382c'); this.cover(c.x, c.z, 1.02, y, y + 2.55, true);
      } else if (T.id === 'mushroom') { this.giantShroom(c.x, c.z, 0.98, ['#e0473f', '#8a5ae0', '#e8923c'][i % 3], 0.7, y - 0.3); this.cover(c.x, c.z, 1.3, y + 2.2, y + 3.25, true); }
      else if (T.id === 'bath') { // a rubber duck
        const D = '#ffd02a'; b.add(M, geo.sphere(1.12, 26, 18), { p: at(0, 0.8, -0.1), r: R3, s: [1, 0.8, 1.15], rough: 0.25 }, D); b.add(M, geo.cone(0.5, 0.9, 14), { p: at(0, 1.3, -1.15), r: R3, rough: 0.25 }, D); b.add(M, geo.sphere(0.86, 24, 18), { p: at(0, 2.05, 0.2), rough: 0.25 }, D); b.add(M, geo.sphere(0.36, 16, 10), { p: at(0, 1.92, 1.02), r: R3, s: [1.15, 0.42, 1.1], rough: 0.3 }, '#ff7a1a');
        for (const s of [-1, 1]) { b.add(M, geo.sphere(0.15, 12, 9), { p: at(s * 0.4, 2.28, 0.86), rough: 0.1 }, '#ffffff'); b.add(M, geo.sphere(0.085, 10, 8), { p: at(s * 0.4, 2.28, 0.97), rough: 0.1 }, '#1a1420'); b.add(M, geo.sphere(0.6, 16, 10), { p: at(s * 1.0, 0.95, -0.2), r: R3, s: [0.32, 0.6, 1.1], rough: 0.25 }, '#f5bd12'); } this.cover(c.x, c.z, 0.92, y, y + 2.8, true);
      } else { // a fire tower
        b.add(this.trimM, geo.cyl(0.92, 1.1, 2.3, 8), { p: at(0, 1.1, 0), r: R3 }, T.trimColor, 0.4); b.add(this.trimM, geo.cyl(1.2, 0.95, 0.4, 8), { p: at(0, 2.4, 0), r: R3 }, T.trimColor, 0.4); for (let k = 0; k < 9; k++) { const q = k * 2.4, e = 0.75 * Math.sqrt(k / 9); b.add(M, geo.cone(0.26 - e * 0.12, 1.3 - e, 7), { p: at(Math.cos(q) * e, 3.0 - e * 0.4, Math.sin(q) * e), glow: 1.7 }, T.cracks ? (k % 3 ? '#5fd0ff' : '#c8f4ff') : k % 3 ? '#ff7a1e' : '#ffd25a'); } this.cover(c.x, c.z, 1.0, y, y + 2.75, true); }
    });
  }
  /** Tall things on the sand, where there is room for them. */
  private towers() {
    const { T, batch: b, propM: M } = this; let n = 0; for (const a of [0.5, -0.5, 1.75, -1.75, 2.55, -2.55]) {
      const p = polar(a, 7.8), { x, z } = p; if (n >= 4 || this.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.7)) continue; const R3: [number, number, number] = [0, -a, 0], at = (lx: number, y: number, lz: number): [number, number, number] => { const v = v3(lx, 0, lz).applyAxisAngle(_UP, -a); return [x + v.x, y, z + v.z]; };
      if (T.id === 'bamboo') { // a lookout hut on stilts
        for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(M, geo.cyl(0.075, 0.09, 4.7, 9), { p: at(i * 0.68, 2.35, k * 0.68), rough: 0.5 }, '#b8954a'); for (let s = 0; s < 4; s++) { const w = (s / 4) * TAU, lx = Math.sin(w) * 0.68, lz = Math.cos(w) * 0.68; b.add(M, geo.box(1.34, 2.1, 0.07, 0.02), { p: at(lx, 3.45, lz), r: [0, -a + w, 0], rough: 0.8, vary: 0.12 }, s % 2 ? '#d9bd7a' : '#cfae66'); for (const y of [2.42, 3.45, 4.48]) b.add(M, geo.box(1.46, 0.09, 0.12, 0.02), { p: at(lx * 1.03, y, lz * 1.03), r: [0, -a + w, 0] }, '#7a5a2a'); }
        b.add(M, geo.torus(0.3, 0.05, 20, 6), { p: at(0, 3.6, 0.74), r: R3 }, T.banner); b.add(M, geo.cone(1.35, 0.85, 4), { p: [x, 5.0, z], r: [0, -a + Math.PI / 4, 0], vary: 0.1 }, '#8a4a30'); this.obstacles.push({ x, z, r: 0.85 }); this.cover(x, z, 0.85, 2.35, 5.0, false);
      } else if (T.id === 'mushroom') { this.giantShroom(x, z, 1.4, ['#38b6c8', '#e8923c', '#8a5ae0', '#e0473f'][n], 0.7); this.obstacles.push({ x, z, r: 0.6 }); this.cover(x, z, 1.8, 3.65, 5.05, false); }
      else if (T.id === 'bath') { // a bottle of shampoo
        const C = ['#ff8ab8', '#6ac8e8', '#a8d85a', '#b48af0'][n]; b.add(M, geo.lathe([[0.001, 0], [0.8, 0], [0.86, 0.12], [0.86, 3.1], [0.74, 3.5], [0.36, 3.75], [0.3, 3.8]], 28), { p: [x, 0, z], rough: 0.18 }, C); b.add(M, geo.cyl(0.38, 0.38, 0.34, 20), { p: [x, 3.95, z], rough: 0.3 }, '#ffffff'); b.add(M, geo.cyl(0.1, 0.1, 0.4, 10), { p: [x, 4.3, z], rough: 0.3 }, '#ffffff'); b.add(M, geo.box(0.34, 0.2, 0.95, 0.06), { p: at(0, 4.55, 0.24), r: R3, rough: 0.3 }, '#ffffff');
        b.add(M, geo.cyl(0.875, 0.875, 1.5, 28), { p: [x, 1.8, z], rough: 0.5 }, '#fff8ee'); for (let k = 0; k < 5; k++) b.add(M, geo.sphere(0.13 + (k % 3) * 0.05, 12, 8), { p: at((k - 2) * 0.25, 1.75 + 0.25 * Math.sin(k * 2.2), 0.8), rough: 0.1 }, C); this.obstacles.push({ x, z, r: 0.88 }); this.cover(x, z, 0.86, 0, 4.1, false);
      } else { for (let k = 0; k < 5; k++) b.add(this.trimM, geo.cyl(0.92 - k * 0.05, 0.97 - k * 0.05, 0.98, 6), { p: [x, 0.49 + k * 0.96, z], r: [0, k * 0.35, 0] }, T.trimColor, 0.4); b.add(M, geo.torus(0.84, 0.05, 6, 6), { p: [x, 3.35, z], r: [Math.PI / 2, 0, 0], glow: 1.4 }, T.cracks ? '#5fd0ff' : '#ff7a2a'); b.add(M, geo.cone(0.5, 0.9, 6), { p: [x, 5.2, z], glow: 1.1 }, T.cracks ? '#8ae0ff' : '#ff8a34'); this.obstacles.push({ x, z, r: 0.95 }); this.cover(x, z, 0.84, 0, 4.9, false); }
      n++;
    }
  }

  private pillar(x: number, z: number, h: number, broken: boolean) {
    const { batch: b, T } = this; b.add(this.trimM, geo.box(1.15, 0.3, 1.15, 0.05), { p: [x, 0.15, z] }, T.trimColor, 0.4); const n = Math.round(h / 0.7); for (let i = 0; i < n; i++) b.add(this.trimM, geo.cyl(0.4, 0.42, 0.68, 14), { p: [x + (broken ? (rnd() - 0.5) * 0.06 : 0), 0.3 + 0.35 + i * 0.7, z], r: [0, rnd(), broken && i === n - 1 ? 0.1 : 0] }, T.trimColor, 0.4);
    if (!broken) b.add(this.trimM, geo.box(1.1, 0.28, 1.1, 0.05), { p: [x, 0.44 + n * 0.7, z] }, T.trimColor, 0.4); this.obstacles.push({ x, z, r: 0.62 }); if (h > 2) this.tall.push({ x, z, r: 0.5 });
  }
  private props() {
    const { T, R, batch: b, propM: M } = this; if (this.hub) { for (let i = 0; i < 6; i++) { const a = 2.05 + i * 0.44, p = polar(a, R - 1.1); if (Math.abs(a - Math.PI) < 0.35) continue; b.add(M, geo.lathe([[0.001, 0], [0.2, 0], [0.32, 0.3], [0.27, 0.58], [0.14, 0.72], [0.19, 0.82]], 18), { p: [p.x, 0, p.z], rough: 0.6 }, ['#b8542f', '#c98a4a', '#8a3f2a'][i % 3]); this.obstacles.push({ x: p.x, z: p.z, r: 0.35 }); } return; }
    if (T.id === 'sand') { this.pillar(-6.2, -2.5, 2.8, true); this.pillar(6.2, -2.5, 3.5, false); this.pillar(-6.2, 4.5, 3.5, false); this.pillar(6.2, 4.5, 1.4, true); b.add(this.trimM, geo.cyl(0.38, 0.4, 1.5, 14), { p: [-4.6, 0.36, -3.6], r: [Math.PI / 2, 0, 0.7] }, T.trimColor, 0.4); this.obstacles.push({ x: -4.6, z: -3.6, r: 0.75 }); for (let i = 0; i < 26; i++) { const p = polar(rnd() * TAU, 3 + rnd() * (R - 4)), s = 0.05 + rnd() * 0.12; b.add(this.trimM, geo.rock(s), { p: [p.x, s * 0.4, p.z], r: [rnd() * 3, rnd() * 3, 0] }, T.trimColor, 1); } }
    if (T.id === 'bamboo') { for (const [x, z] of [[-6, 0.5], [6, 0.5]]) { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, r = i ? 0.2 : 0; b.add(M, geo.cyl(0.075, 0.085, 3.4 + rnd() * 1.2, 9), { p: [x + Math.cos(a) * r, 1.9, z + Math.sin(a) * r], rough: 0.5 }, pick(['#9fb052', '#b8c06a', '#c9b45a'])); } for (const y of [0.5, 1.6, 2.7]) b.add(M, geo.torus(0.3, 0.035, 18, 6), { p: [x, y, z], r: [Math.PI / 2, 0, 0] }, '#6b4a22'); this.obstacles.push({ x, z, r: 0.45 }); this.tall.push({ x, z, r: 0.4 }); }
      for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.375, p = polar(a, R - 1.3, 4.6 + Math.sin(i * 2) * 0.35), gs = [part(geo.sphere(0.26, 14, 10), pick(['#ff7a4a', '#ffd25a', '#7ad0a0']), { s: [1, 1.2, 1], glow: 0.7 }), part(geo.cyl(0.12, 0.12, 0.05, 12), '#5a3a1a', { p: [0, 0.3, 0] }), part(geo.cyl(0.12, 0.12, 0.05, 12), '#5a3a1a', { p: [0, -0.3, 0] })]; for (const g of gs) b.add(M, g, { p: [p.x, p.y, p.z], glow: 0.7 }, ['#ff7a4a', '#5a3a1a', '#5a3a1a'][gs.indexOf(g)]); }
      b.add(M, geo.torus(R - 1.3, 0.012, 60, 4, Math.PI), { p: [0, 5.1, 0], r: [-Math.PI / 2, 0, 0] }, '#4a3018'); }
    if (T.id === 'mushroom') { for (const [x, z, s] of [[-6.4, -1.5, 1.15], [6.2, -3, 0.9], [5.4, 5, 1.05], [-5.2, 5.4, 0.75]]) { this.giantShroom(x, z, s, pick(['#e0473f', '#8a5ae0', '#e8923c']), 0.7); this.obstacles.push({ x, z, r: 0.42 * s }); if (s > 0.8) this.cover(x, z, 1.3 * s, 2.55 * s, 3.6 * s, false); } for (let i = 0; i < 60; i++) { const p = polar(rnd() * TAU, 4 + rnd() * (R - 4.4)), s = 0.12 + rnd() * 0.22; b.add(M, geo.cyl(0.12, 0.18, 0.8, 7), { p: [p.x, 0.4 * s, p.z], s }, '#e6dcc8'); b.add(M, geo.dome(0.45, 0.5, 10, 4), { p: [p.x, 0.75 * s, p.z], s, glow: 0.8 }, pick(['#38d6b8', '#e0473f', '#c05ae0', '#e8b23c'])); } for (let i = 0; i < 12; i++) { const p = polar(rnd() * TAU, R - 1 - rnd() * 1.5), s = 0.3 + rnd() * 0.5; b.add(this.wallM, geo.box(1, 0.8, 0.8, 0.08), { p: [p.x, 0.3 * s, p.z], r: [rnd() * 0.4, rnd() * 3, rnd() * 0.4], s }, '#c8d4ce', 0.5); } }
    if (T.id === 'bath') { const wm = new MeshStandardMaterial({ color: T.water ?? '#2fa8c8', roughness: 0.04, metalness: 0.1, normalMap: surface('forest').normalMap, envMapIntensity: 1.4 }); wm.normalScale.setScalar(0.12); this.own.push(wm);
      for (const [x, z] of [[-5.8, -0.5], [5.8, -0.5]]) { b.add(this.trimM, geo.lathe([[1.75, 0], [1.75, 0.42], [1.7, 0.5], [1.42, 0.5], [1.38, 0.42], [1.38, 0.1]], 36), { p: [x, 0, z] }, T.trimColor, 0.4); const w = new Mesh(new CircleGeometry(1.4, 32), wm); w.rotation.x = -Math.PI / 2; w.position.set(x, 0.38, z); this.root.add(w); this.own.push(w.geometry); this.obstacles.push({ x, z, r: 1.8 });
        b.add(this.trimM, geo.cyl(0.14, 0.2, 1.3, 14), { p: [x, 0.8, z] }, T.trimColor, 0.4); b.add(M, geo.lathe([[0.001, 1.4], [0.4, 1.5], [0.6, 1.66], [0.56, 1.66], [0.001, 1.55]], 24), { p: [x, 0, z], metal: 0.9, rough: 0.25 }, '#e8bf5a'); for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; const dx = x + Math.cos(a) * 1.0, dz = z + Math.sin(a) * 1.0; b.add(M, geo.sphere(0.14, 14, 10), { p: [dx, 0.45, dz], s: [1, 0.75, 1.25], rough: 0.3 }, '#ffd02a'); b.add(M, geo.sphere(0.09, 12, 8), { p: [dx, 0.6, dz - 0.09], rough: 0.3 }, '#ffd02a'); b.add(M, geo.cone(0.035, 0.09, 8), { p: [dx, 0.59, dz - 0.2], r: [-Math.PI / 2, 0, 0], s: [1.4, 1, 0.6] }, '#ff7a1a'); } }
      this.ticks.push(() => { const o = wm.normalMap!.offset; void o; wm.normalScale.setScalar(0.1 + 0.05 * Math.sin(this.time * 2)); });
    }
    if (T.id === 'night') { for (const [x, z] of [[-5.6, -4], [5.6, -4], [-5.6, 4.2], [5.6, 4.2]]) { for (let k = 0; k < 4; k++) b.add(this.trimM, geo.cyl(0.62 - k * 0.12, 0.72 - k * 0.12, 1.1, 5), { p: [x, 0.55 + k * 1.05, z], r: [0, k * 0.5, 0] }, T.trimColor, 0.4); b.add(M, geo.cone(0.26, 0.9, 5), { p: [x, 4.75, z], glow: 1.2 }, T.cracks ? '#5fd0ff' : '#ff7a2a'); this.obstacles.push({ x, z, r: 0.8 }); this.tall.push({ x, z, r: 0.5 }); } for (let i = 0; i < 20; i++) { const p = polar(rnd() * TAU, R - 0.8 - rnd() * 1.4), s = 0.3 + rnd() * 0.6; b.add(this.trimM, geo.cone(0.35, 1.5, 5), { p: [p.x, 0.6 * s, p.z], r: [rnd() * 0.5 - 0.25, rnd() * 3, rnd() * 0.5 - 0.25], s }, T.trimColor, 0.6); } }
    if (T.id !== 'sand') this.towers();
  }

  update(dt: number) {
    this.time += dt; this.crowdU.t.value = this.time; this.crowdU.c.value = damp(this.crowdU.c.value, this.cheer, 3, dt); this.cheer = damp(this.cheer, 0.12, 0.5, dt);
    for (const t of this.ticks) t(dt); for (const s of this.spinners) s.o.rotation[s.axis] += s.v * dt;
    for (const f of this.flames) { const t = this.time * 9 + f.userData.ph; f.scale.set(0.9 + 0.12 * Math.sin(t), 1 + 0.2 * Math.sin(t * 1.37), 0.9 + 0.12 * Math.cos(t * 1.1)); f.rotation.y = t * 0.3; }
    for (const d of this.doors) { if (d.portal) (d.portal.material as ShaderMaterial).uniforms.t.value = this.time; if (d.open === d.target) continue; d.open = clamp(d.open + Math.sign(d.target - d.open) * dt / (d.kind === 'gate' ? 0.9 : 2.2)); const k = smooth(d.open); if (d.kind === 'gate') { d.leaves[0].position.y = k * (DH - 0.02); d.leaves[0].scale.y = 1 - k * 0.97; } else { d.leaves[0].rotation.y = -k * 1.45; d.leaves[1].rotation.y = k * 1.45; } }
  }
  /** Shows only part of the crowd, for slower headsets. */
  thin(k: number) { if (this.crowd) this.crowd.count = Math.floor(this.crowd.instanceMatrix.count * k); }
  exit() { return this.doors.find((d) => d.kind === 'exit') ?? null; }
  gates() { return this.doors.filter((d) => d.kind === 'gate'); }

  /** Keeps a circle of radius r inside the walls and outside props. Open doorways let the player through. */
  collide(p: Vector3, r: number, doors = false) {
    for (const o of this.obstacles) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-5) { p.x = o.x + (dx / d) * m; p.z = o.z + (dz / d) * m; } }
    const d = Math.hypot(p.x, p.z), lim = this.R - 0.15 - r;
    if (doors) for (const k of this.doors) if (k.open > 0.7 && k.kind !== 'gate') { // inside the doorway, in door space
      const f = p.x * k.dir.x + p.z * k.dir.z, s = p.x * -k.dir.z + p.z * k.dir.x, w = DW / 2 - r; if (f > lim - 0.6 && Math.abs(s) < DW / 2 + 0.1) { const s2 = clamp(s, -w, w), f2 = Math.min(f, this.R + 1.6); p.x = k.dir.x * f2 - k.dir.z * s2; p.z = k.dir.z * f2 + k.dir.x * s2; return; }
    }
    if (d > lim) { p.x *= lim / d; p.z *= lim / d; }
  }
  /** Keeps something in the air out of the tall things. */
  keepOut(p: Vector3, r: number) { for (const c of this.covers) { if (p.y < c.y0 - 0.3 || p.y > c.y1 + 0.3) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-5) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; } } }
  /** The portal door the point is standing in, if any. */
  inDoorway(p: Vector3): Door | null { for (const k of this.doors) if (k.portal && k.open > 0.7) { const f = p.x * k.dir.x + p.z * k.dir.z, s = p.x * -k.dir.z + p.z * k.dir.x; if (Math.abs(s) < DW / 2 && f > this.R + (k.kind === 'portal' ? 0.05 : 0.7)) return k; } return null; }
  /** Hits the ground, wall or a prop? Used for arrows and darts. */
  blocked(p: Vector3): boolean { if (p.y < 0.01) return true; const d = Math.hypot(p.x, p.z); if (d > this.R && p.y < this.wallH) return true; if (d > this.R + 7) return p.y < 12 || d > 60; if (d > this.R && p.y < this.tier(d)) return true; for (const c of this.covers) if (p.y > c.y0 && p.y < c.y1 && Math.hypot(p.x - c.x, p.z - c.z) < c.r) return true; for (const o of this.obstacles) if (p.y < 3 && Math.hypot(p.x - o.x, p.z - o.z) < o.r * 0.75) return this.T.id !== 'bath' || o.r < 1 || p.y < 0.5; return false; }
  /** Reflections and ambient light come from this arena's own sky plus a floor-coloured lower half. */
  /** Lighting taken from the sky. Dispose the whole target, not just its texture, or the memory is never freed. */
  makeEnv(r: WebGLRenderer) {
    const s = new Scene(), sky = this.sky.clone(), g = new Mesh(new SphereGeometry(150, 16, 8, 0, TAU, Math.PI * 0.52, Math.PI * 0.48), new MeshBasicMaterial({ color: new Color(this.T.hemi[1]).multiplyScalar(0.55), side: BackSide, fog: false })); s.add(sky, g);
    const p = (pmrem ??= new PMREMGenerator(r)), t = p.fromScene(s, 0.02, 0.1, 400); g.geometry.dispose(); (g.material as MeshBasicMaterial).dispose(); return t;
  }
  addTo(s: Scene) { s.add(this.root); s.fog = this.fog; }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.geometry !== flameGeo && m.geometry !== flagGeo) m.geometry.dispose(); }); this.crowd?.dispose(); this.sun.dispose(); (this.sky.material as ShaderMaterial).dispose(); for (const o of this.own) o.dispose(); }
}
function ringUnder(r0: number, r1: number, y: number) { const g = new RingGeometry(r0, r1, 80, 1); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return g; }
const flagGeo = (() => { const g = new PlaneGeometry(1.7, 0.8, 10, 1); g.translate(0.85, 0, 0); return g; })();
const flameGeo = geo.lathe([[0.001, -0.2], [0.11, -0.12], [0.13, 0], [0.08, 0.16], [0.03, 0.32], [0.001, 0.42]], 10);
const flameMat = new ShaderMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, vertexShader: 'varying float h; varying vec3 n; varying vec3 e; void main(){ h=(position.y+.2)/.62; n=normalize(normalMatrix*normal); vec4 v=modelViewMatrix*vec4(position,1.); e=normalize(-v.xyz); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying float h; varying vec3 n; varying vec3 e; void main(){ float f=pow(abs(dot(normalize(n),e)),1.5); vec3 c=mix(vec3(1.,.85,.4),vec3(1.,.25,.04),smoothstep(.1,.9,h)); gl_FragColor=vec4(c*f*(1.25-h),1.); }' });
