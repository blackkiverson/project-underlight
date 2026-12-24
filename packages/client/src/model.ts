// Solid shapes, seen from above at a fixed angle and drawn as pixels.
// Models are built in their own space: f forward, s to the right hand, z up. They can face any way.
import { make } from './sprites.ts'
import type { Sprite } from './sprites.ts'

/** How ground depth and height land on screen. A camera about 48 degrees up. */
export const SY = .74, SZ = .67
export type V3 = [number, number, number]
export type Solid = Sprite & { ay: number }
type Tone = Uint8ClampedArray
const tones = new Map<string, Tone>()
const hex = (h: string): V3 => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
/** Eight steps from cool shadow to warm light. */
export function tones8(col: string): Tone {
  let t = tones.get(col); if (t) return t
  const b = hex(col), dark: V3 = [22, 14, 44], lit: V3 = [255, 244, 214]; t = new Uint8ClampedArray(24)
  ;[-.78, -.6, -.4, -.18, 0, .16, .34, .58].forEach((k, i) => { for (let c = 0; c < 3; c++) t![i * 3 + c] = k < 0 ? b[c]! * (1 + k) + dark[c]! * -k : b[c]! * (1 - k) + lit[c]! * k })
  tones.set(col, t); return t
}
const LX = -.5, LY = .06, LZ = .864
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const norm = (a: number, b: number, c: number): V3 => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l] }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

export class Model {
  w: number; h: number; ox: number; oy: number; ca: number; sa: number
  px: Uint8ClampedArray; zb: Float32Array; glow: Uint8Array
  /** Shift applied to every later part: forward, right, up. `lean` tips the body forward with height. */
  df = 0; ds = 0; dz = 0; lean = 0; k = 1; sy = SY
  constructor(w: number, h: number, angle: number, scale = 1) {
    this.w = w; this.h = h; this.ox = w / 2; this.oy = Math.round(h * .76); this.ca = Math.cos(angle); this.sa = Math.sin(angle); this.k = scale
    this.px = new Uint8ClampedArray(w * h * 4); this.zb = new Float32Array(w * h).fill(-1e9); this.glow = new Uint8Array(w * h)
  }
  /** One surface point. Tone `t` null means it shines and ignores light. */
  put(f: number, s: number, z: number, nf: number, ns: number, nz: number, t: Tone, bias = 0, shine = false) {
    const k = this.k; f = (f + this.df + z * this.lean) * k; s = (s + this.ds) * k; z = (z + this.dz) * k
    const X = f * this.ca - s * this.sa, Y = f * this.sa + s * this.ca, NX = nf * this.ca - ns * this.sa, NY = nf * this.sa + ns * this.ca
    if (NY * SZ + nz * SY < -.05) return
    const x = Math.floor(this.ox + X), y = Math.floor(this.oy + Y * this.sy - z * SZ); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = y * this.w + x, d = Y * SZ + z * SY; if (d <= this.zb[i]!) return
    this.zb[i] = d
    const v = shine ? .99 : .4 + .46 * (NX * LX + NY * LY + nz * LZ) + bias + (B4[(y & 3) * 4 + (x & 3)]! / 16 - .5) * .07
    const q = Math.max(0, Math.min(7, Math.floor(v * 8))) * 3, o = i * 4
    this.px[o] = t[q]!; this.px[o + 1] = t[q + 1]!; this.px[o + 2] = t[q + 2]!; this.px[o + 3] = 255; this.glow[i] = shine ? 1 : 0
  }
  ball(f: number, s: number, z: number, rf: number, rs: number, rz: number, col: string, bias = 0, shine = false) {
    const t = tones8(col), m = Math.max(rf, rs, rz) * this.k, n = Math.max(3, Math.ceil(m * 4.4))
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, sa = Math.sin(a), ca = Math.cos(a), c = Math.max(1, Math.ceil(sa * m * 8.8)); for (let j = 0; j < c; j++) { const b = j / c * 6.2832, x = sa * Math.cos(b), y = sa * Math.sin(b), q = norm(x / rf, y / rs, ca / rz); this.put(f + x * rf, s + y * rs, z + ca * rz, q[0], q[1], q[2], t, bias, shine) } }
  }
  orb(f: number, s: number, z: number, r: number, col: string) { this.ball(f, s, z, r, r, r, col, 0, true) }
  limb(a: V3, b: V3, r0: number, r1: number, col: string, bias = 0) {
    const t = tones8(col), d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || .01, u = norm(...d), p = norm(...cross(u, Math.abs(u[2]) > .8 ? [1, 0, 0] : [0, 0, 1])), q = cross(u, p), n = Math.max(1, Math.ceil(l * this.k * 1.5)), c = Math.ceil(Math.max(r0, r1) * this.k * 9) + 3
    for (let i = 0; i <= n; i++) { const e = i / n, r = r0 + (r1 - r0) * e; for (let j = 0; j < c; j++) { const g = j / c * 6.2832, x = Math.cos(g), y = Math.sin(g), nn: V3 = [p[0] * x + q[0] * y, p[1] * x + q[1] * y, p[2] * x + q[2] * y]; this.put(a[0] + d[0] * e + nn[0] * r, a[1] + d[1] * e + nn[1] * r, a[2] + d[2] * e + nn[2] * r, ...nn, t, bias) } }
    if (r0 > .8) this.ball(...a, r0, r0, r0, col, bias); if (r1 > .8) this.ball(...b, r1, r1, r1, col, bias)
  }
  /** A round, draped or turned form. rf(t, angle) is the radius from the bottom (0) to the top (1). `wide` stretches it sideways. */
  lathe(f: number, s: number, z0: number, z1: number, rf: (t: number, a: number) => number, col: string, wide = 1, bias = 0, cap = true, shift: (t: number) => number = () => 0) {
    const t = tones8(col), h = z1 - z0, n = Math.max(1, Math.ceil(Math.abs(h) * this.k * 1.6)); let big = 0; for (let i = 0; i <= 6; i++) big = Math.max(big, rf(i / 6, 0)); const c = Math.ceil(big * Math.max(1, wide) * this.k * 9) + 4
    for (let i = 0; i <= n; i++) { const e = i / n; for (let j = 0; j < c; j++) { const a = j / c * 6.2832, r = rf(e, a), slope = (rf(Math.min(1, e + .06), a) - rf(Math.max(0, e - .06), a)) / (h * .12 || 1), turn = (rf(e, a + .12) - rf(e, a - .12)) / (.24 * (r || 1)), x = Math.cos(a), y = Math.sin(a), q = norm(x + y * turn, (y - x * turn) / wide, -slope); this.put(f + x * r + shift(e), s + y * r * wide, z0 + h * e, ...q, t, bias - (1 - e) * .1) } }
    if (cap) { const r1 = rf(1, 0); for (let r = 0; r < r1; r += .5 / this.k) { const m = Math.ceil(r * wide * this.k * 9) + 1; for (let j = 0; j < m; j++) { const a = j / m * 6.2832; this.put(f + Math.cos(a) * r + shift(1), s + Math.sin(a) * r * wide, z1, 0, 0, 1, t, bias) } } }
  }
  /** Flat board from a to b. `side` is the direction of its width. */
  slab(a: V3, b: V3, side: V3, w0: number, w1: number, th: number, col: string, bias = 0) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || .01, u = norm(...d), v = norm(...side), n = norm(...cross(u, v)), st = .55 / this.k, t = tones8(col)
    for (let e = 0; e <= l; e += st) { const w = w0 + (w1 - w0) * e / l; for (let g = -w; g <= w; g += st) for (const k of [-1, 1]) this.put(a[0] + u[0] * e + v[0] * g + n[0] * th * k, a[1] + u[1] * e + v[1] * g + n[1] * th * k, a[2] + u[2] * e + v[2] * g + n[2] * th * k, n[0] * k, n[1] * k, n[2] * k, t, bias)
      for (let h = -th; h <= th; h += st) for (const k of [-1, 1]) this.put(a[0] + u[0] * e + v[0] * w * k + n[0] * h, a[1] + u[1] * e + v[1] * w * k + n[1] * h, a[2] + u[2] * e + v[2] * w * k + n[2] * h, v[0] * k, v[1] * k, v[2] * k, t, bias + .08) }
    for (const [p, k, w] of [[a, -1, w0], [b, 1, w1]] as const) for (let g = -w; g <= w; g += st) for (let h = -th; h <= th; h += st) this.put(p[0] + v[0] * g + n[0] * h, p[1] + v[1] * g + n[1] * h, p[2] + v[2] * g + n[2] * h, u[0] * k, u[1] * k, u[2] * k, t, bias)
  }
  box(f: number, s: number, z: number, lf: number, ls: number, h: number, col: string, bias = 0) { this.slab([f, s, z], [f, s, z + h], [0, 1, 0], ls / 2, ls / 2, lf / 2, col, bias) }
  /** A flat panel with its own texture. fn(u, v) in pixels returns a colour, or null for a hole. */
  panel(o: V3, u: V3, v: V3, fn: (a: number, b: number) => string | null, flip = false, bias = 0, bare = false) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v), n = norm(...cross(u, v)), g = flip ? -1 : 1, st = .56 / this.k, c1 = new Map<string, Tone>()
    for (let a = 0; a <= lu; a += st) for (let b = 0; b <= lv; b += st) { const col = fn(a, b); if (!col) continue; let t = c1.get(col); if (!t) c1.set(col, (t = bare ? new Uint8ClampedArray(24).map((_, i) => hex(col)[i % 3]!) : tones8(col))); this.put(o[0] + u[0] * a / lu + v[0] * b / lv, o[1] + u[1] * a / lu + v[1] * b / lv, o[2] + u[2] * a / lu + v[2] * b / lv, n[0] * g, n[1] * g, n[2] * g, t, bias) }
  }
  /** Inks the silhouette and every edge where one part passes in front of another. */
  done(line = '#120c1e', crease = 3.2): Solid {
    const { w, h, px, zb } = this, L = hex(line), out = new Uint8ClampedArray(px)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4, on = px[o + 3]!
      const near = [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]
      if (!on) { if (near.some(n => n >= 0 && px[n * 4 + 3])) { out[o] = L[0]; out[o + 1] = L[1]; out[o + 2] = L[2]; out[o + 3] = 255 } continue }
      if (this.glow[i]) continue
      if (near.some(n => n >= 0 && px[n * 4 + 3] && zb[n]! - zb[i]! > crease)) { for (let c = 0; c < 3; c++) out[o + c] = px[o + c]! * .42 + L[c]! * .2 }
      else if (near[2]! >= 0 && !px[near[2]! * 4 + 3] || near[0]! >= 0 && !px[near[0]! * 4 + 3]) for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, px[o + c]! * 1.1 + 24)
    }
    const cv = make(w, h, c => { const im = c.createImageData(w, h); im.data.set(out); c.putImageData(im, 0, 0) })
    return Object.assign(cv, { ay: this.oy })
  }
}
