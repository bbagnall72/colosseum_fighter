import { Euler, Quaternion, Vector3 } from 'three';
import { clamp, damp, lerp, lookQuat, smooth, UP, v3 } from './util';

/** One tracked hand. Positions are relative to the play space, not the arena. */
export class Hand {
  pos = v3(); quat = new Quaternion();          // grip pose
  aimPos = v3(); aimQuat = new Quaternion();    // pointing pose
  tracked = false;
  trigger = 0; squeeze = 0; x = 0; y = 0; a = false; b = false;
  aDown = false; bDown = false; trigDown = false; trigUp = false; gripDown = false;
  private pa = false; private pb = false; private pt = false; private pg = false;
  pulse: (strength: number, ms: number) => void = () => {};
  edges() {
    const t = this.trigger > 0.45, g = this.squeeze > 0.5;
    this.aDown = this.a && !this.pa; this.bDown = this.b && !this.pb; this.trigDown = t && !this.pt; this.trigUp = !t && this.pt; this.gripDown = g && !this.pg;
    this.pa = this.a; this.pb = this.b; this.pt = t; this.pg = g;
  }
  clear() { this.trigger = this.squeeze = this.x = this.y = 0; this.a = this.b = false; }
}

/** Rotation from the pointing pose to the grip pose on Touch controllers: the handle tilts up by 45 degrees. */
export const GRIP_TILT = new Quaternion().setFromAxisAngle(v3(1, 0, 0), Math.PI / 4);

export class Input {
  left = new Hand(); right = new Hand(); headPos = v3(0, 1.65, 0); headQuat = new Quaternion();
  mode: 'xr' | 'desktop' | 'bot' = 'desktop';
  desk: Desktop | null = null;
  bot: ((i: Input, dt: number) => void) | null = null;

  update(dt: number, frame: XRFrame | null, ref: XRReferenceSpace | null, ctx: { leftHanded: boolean; bow: boolean; menu: boolean }) {
    if (this.bot) { this.mode = 'bot'; this.bot(this, dt); }
    else if (frame && ref) { this.mode = 'xr'; this.readXR(frame, ref); }
    else { this.mode = 'desktop'; this.desk?.apply(this, dt, ctx); }
    this.left.edges(); this.right.edges();
  }

  private readXR(frame: XRFrame, ref: XRReferenceSpace) {
    const vp = frame.getViewerPose(ref);
    if (vp) { const t = vp.transform; this.headPos.set(t.position.x, t.position.y, t.position.z); this.headQuat.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); }
    this.left.tracked = this.right.tracked = false;
    for (const src of frame.session.inputSources) {
      if (src.handedness !== 'left' && src.handedness !== 'right') continue;
      const h = src.handedness === 'left' ? this.left : this.right, gp = src.gamepad;
      const g = src.gripSpace ? frame.getPose(src.gripSpace, ref) : null, a = frame.getPose(src.targetRaySpace, ref);
      if (a) { const p = a.transform.position, q = a.transform.orientation; h.aimPos.set(p.x, p.y, p.z); h.aimQuat.set(q.x, q.y, q.z, q.w); }
      if (g) { const p = g.transform.position, q = g.transform.orientation; h.pos.set(p.x, p.y, p.z); h.quat.set(q.x, q.y, q.z, q.w); h.tracked = true; }
      else if (a) { h.pos.copy(h.aimPos); h.quat.copy(h.aimQuat).multiply(GRIP_TILT); h.tracked = true; }
      if (!gp || src.hand) { h.clear(); continue; }
      const btn = (i: number) => gp.buttons[i]?.value ?? 0;
      h.trigger = btn(0); h.squeeze = btn(1); h.a = !!gp.buttons[4]?.pressed; h.b = !!gp.buttons[5]?.pressed;
      const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
      h.x = dz(gp.axes[2] ?? gp.axes[0] ?? 0); h.y = dz(gp.axes[3] ?? gp.axes[1] ?? 0);
      const act = (gp as any).hapticActuators?.[0] ?? (gp as any).vibrationActuator;
      h.pulse = (s, ms) => { try { const r = act?.pulse ? act.pulse(clamp(s), ms) : act?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s }); r?.catch?.(() => {}); } catch { /* no haptics */ } };
    }
  }
}

/** Mouse and keyboard stand-in for the headset: it moves two virtual hands. */
export class Desktop {
  keys = new Set<string>(); yaw = 0; pitch = 0; lmb = false; rmb = false; private swingT = 1; private dir = 1; private shield = 0; private draw = 0; private taps = new Set<string>(); private drag = false; private clicked = false;
  constructor(el: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.code === 'Tab') e.preventDefault(); if (!e.repeat) this.taps.add(e.code); this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.lmb = this.rmb = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement !== el) { try { const p = el.requestPointerLock() as any; p?.catch?.(() => { this.drag = true; }); } catch { this.drag = true; } }
      if (e.button === 0) this.lmb = this.clicked = true; if (e.button === 2) this.rmb = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.lmb = false; if (e.button === 2) this.rmb = false; });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== el && !(this.drag && e.buttons) ) return;
      if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return; // browsers report one false jump when the pointer locks
      this.yaw -= e.movementX * 0.0023; this.pitch = clamp(this.pitch - e.movementY * 0.0023, -1.4, 1.4);
    });
  }
  apply(i: Input, dt: number, ctx: { leftHanded: boolean; bow: boolean; menu: boolean }) {
    const k = this.keys, tap = (c: string) => this.taps.has(c), main = ctx.leftHanded ? i.left : i.right, off = ctx.leftHanded ? i.right : i.left, m = ctx.leftHanded ? -1 : 1;
    i.headPos.set(0, 1.65, 0); i.headQuat.setFromEuler(new Euler(this.pitch, this.yaw, 0, 'YXZ'));
    i.left.clear(); i.right.clear(); i.left.tracked = i.right.tracked = true;
    i.left.x = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0); i.left.y = (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0);
    main.a = tap('KeyQ') || tap('Digit1') || tap('Digit2'); main.b = tap('Tab') || tap('KeyP');
    const put = (h: Hand, x: number, y: number, z: number, dir: Vector3, up = UP) => {
      h.pos.set(x, y, z).applyQuaternion(i.headQuat).add(i.headPos);
      const d = dir.clone().applyQuaternion(i.headQuat), u = up.clone().applyQuaternion(i.headQuat);
      lookQuat(d, u, h.quat); h.aimPos.copy(i.headPos); h.aimQuat.copy(i.headQuat);
    };
    this.shield = damp(this.shield, this.rmb && !ctx.bow ? 1 : 0, 16, dt);
    const press = this.lmb || this.clicked; this.clicked = false;
    if (ctx.menu) main.trigger = press ? 1 : 0;
    if (ctx.bow && !ctx.menu) {
      if (this.lmb) this.draw = Math.min(1, this.draw + dt * 1.9); main.trigger = this.lmb ? 1 : 0;
      // Both hands sit on the line through the crosshair, so arrows go where the player looks.
      put(off, -0.02 * m, -0.09, -0.78, v3(0.12 * m, 1, 0).normalize(), v3(0, 0, 1));
      put(main, 0.01 * m, -0.075, -0.64 + this.draw * 0.43, v3(0, 0.7, -0.7).normalize());
      if (!this.lmb) this.draw = 0; // after posing, so the shot leaves at full draw
    } else {
      this.draw = 0;
      if (press && this.swingT >= 1 && !ctx.menu) { this.swingT = 0; this.dir = -this.dir; }
      this.swingT = Math.min(1, this.swingT + dt / 0.34);
      const s = this.dir * m, t = this.swingT, a = t < 0.3 ? -smooth(t / 0.3) * 0.5 : lerp(-0.5, 1, smooth((t - 0.3) / 0.45)), back = t > 0.75 ? smooth((t - 0.75) / 0.25) : 0;
      const ang = lerp(a * 1.25 * -s, 0, back), rest = t >= 1 ? 1 : back;
      const dir = v3(Math.sin(ang), -0.12, -Math.cos(ang)).lerp(v3(-0.25 * m, 0.85, -0.6), rest).normalize();
      put(main, lerp(0.05 + Math.sin(ang) * 0.42, 0.32 * m, rest), lerp(-0.22, -0.3, rest), lerp(-0.42, -0.5, rest), dir);
      const f = this.shield; put(off, lerp(-0.42, -0.1, f) * m, lerp(-0.45, -0.18, f), lerp(-0.42, -0.5, f), v3(0.2 * m * (1 - f), 1, -0.35 * (1 - f)).normalize(), v3(0, 0, 1));
    }
    this.taps.clear();
  }
}
