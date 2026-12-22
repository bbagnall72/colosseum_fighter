import { Vector3, Quaternion } from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach of a towards b. */
export const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
export const wrapAngle = (a: number) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const turnTo = (a: number, b: number, max: number) => a + clamp(wrapAngle(b - a), -max, max);

let seed = 1234567;
export const setSeed = (s: number) => { seed = s >>> 0 || 1; };
export const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const range = (a: number, b: number) => a + (b - a) * rnd();
export const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];

export const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const UP = new Vector3(0, 1, 0);
export const FWD = new Vector3(0, 0, -1);

const _d1 = v3(), _d2 = v3(), _r = v3();
/** Closest points between segments p1-q1 and p2-q2. Writes to c1 and c2, returns the distance. */
export function segSeg(p1: Vector3, q1: Vector3, p2: Vector3, q2: Vector3, c1: Vector3, c2: Vector3): number {
  _d1.subVectors(q1, p1); _d2.subVectors(q2, p2); _r.subVectors(p1, p2);
  const a = _d1.dot(_d1), e = _d2.dot(_d2), f = _d2.dot(_r);
  let s = 0, t = 0;
  if (a <= 1e-9 && e <= 1e-9) { /* two points */ }
  else if (a <= 1e-9) t = clamp(f / e);
  else {
    const c = _d1.dot(_r);
    if (e <= 1e-9) s = clamp(-c / a);
    else {
      const b = _d1.dot(_d2), den = a * e - b * b;
      s = den > 1e-9 ? clamp((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  c1.copy(p1).addScaledVector(_d1, s); c2.copy(p2).addScaledVector(_d2, t);
  return c1.distanceTo(c2);
}

const _z = v3(), _x = v3(), _y = v3();
/** Quaternion whose -Z axis points along dir and whose +Y is as close to up as it can be. */
export function lookQuat(dir: Vector3, up: Vector3, out: Quaternion): Quaternion {
  _z.copy(dir).normalize().negate();
  _x.crossVectors(up, _z);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0).cross(_z).cross(_z).negate();
  if (_x.lengthSq() < 1e-6) _x.set(0, 0, 1);
  _x.normalize(); _y.crossVectors(_z, _x);
  const m00 = _x.x, m01 = _y.x, m02 = _z.x, m10 = _x.y, m11 = _y.y, m12 = _z.y, m20 = _x.z, m21 = _y.z, m22 = _z.z;
  const tr = m00 + m11 + m22;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); return out.set((m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s); }
  if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); return out.set(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s); }
  if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); return out.set((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s); }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11); return out.set((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s);
}
