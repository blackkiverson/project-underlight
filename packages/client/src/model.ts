// Solid shapes, seen from above at a fixed angle and drawn as pixels.
// Models are built in their own space: f forward, s to the right hand, z up. They can face any way.
import { make } from './sprites.ts'
import type { Sprite } from './sprites.ts'

/** How ground depth and height land on screen. A camera about 48 degrees up. */
export const SY = .74, SZ = .67
export type V3 = [number, number, number]
/** ay is the row the feet stand on; top is how many rows of picture there are above it. */
export type Solid = Sprite & { ay: number; top?: number }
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
/** Six cleaner steps for the figures: shadows stay coloured and slide to blue-violet, lights go to a pale cream. */
const fines = new Map<string, Tone>()
function tones6(col: string): Tone {
  let t = fines.get(col); if (t) return t
  const b = hex(col), dark: V3 = [30, 24, 74], lit: V3 = [255, 247, 226]; t = new Uint8ClampedArray(24)
  ;[-.7, -.5, -.25, 0, .22, .5].forEach((k, i) => { for (let c = 0; c < 3; c++) t![i * 3 + c] = k < 0 ? b[c]! * (1 + k) + dark[c]! * -k * .8 : b[c]! * (1 - k) + lit[c]! * k })
  fines.set(col, t); return t
}
/** Metal, glass and ice: they catch a hard highlight and fall away faster. */
const GLOSS = new Set<Tone>()
export const glossy = (...cols: string[]) => { for (const c of cols) GLOSS.add(tones6(c)) }
const LX = -.5, LY = .06, LZ = .864
// figures are lit from further round to the front, so faces and chests are not left in shade
const FX = -.52, FY = .34, FZ = .784
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const norm = (a: number, b: number, c: number): V3 => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l] }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** One colour, or a colour for each place on the surface (null leaves a hole). */
export type Paint = string | ((u: number, v: number) => string | null)

export class Model {
  w: number; h: number; ox: number; oy: number; ca: number; sa: number
  px: Uint8ClampedArray; zb: Float32Array; glow: Uint8Array
  /** Shift applied to every later part: forward, right, up. `lean` tips the body forward with height. */
  df = 0; ds = 0; dz = 0; lean = 0; k = 1; sy = SY
  /** Figures remember what each pixel is and which way it faces, and are shaded in one go at the end. */
  fine: boolean; private nrm: Float32Array; private mat: Uint16Array; private bi: Float32Array; private pal: Tone[] = []
  constructor(w: number, h: number, angle: number, scale = 1, fine = false) {
    this.w = w; this.h = h; this.ox = w / 2; this.oy = Math.round(h * .76); this.ca = Math.cos(angle); this.sa = Math.sin(angle); this.k = scale; this.fine = fine; const n = fine ? w * h : 0
    this.px = new Uint8ClampedArray(w * h * 4); this.zb = new Float32Array(w * h).fill(-1e9); this.glow = new Uint8Array(w * h); this.nrm = new Float32Array(n * 3); this.mat = new Uint16Array(n); this.bi = new Float32Array(n)
  }
  private tone(col: string): Tone { return this.fine ? tones6(col) : tones8(col) }
  /** One pixel of a surface, if nothing nearer is there. The normal is in world space. */
  private plot(x: number, y: number, d: number, NX: number, NY: number, nz: number, t: Tone, bias: number, shine: boolean) {
    const i = y * this.w + x; if (d <= this.zb[i]!) return
    this.zb[i] = d; this.glow[i] = shine ? 1 : 0; const o = i * 4
    if (this.fine) { let q = this.pal.length - 1; while (q >= 0 && this.pal[q] !== t) q--; if (q < 0) { q = this.pal.length; this.pal.push(t) } this.mat[i] = q; this.nrm[i * 3] = NX; this.nrm[i * 3 + 1] = NY; this.nrm[i * 3 + 2] = nz; this.bi[i] = bias; this.px[o + 3] = 255; return }
    const v = shine ? .99 : .4 + .46 * (NX * LX + NY * LY + nz * LZ) + bias + (B4[(y & 3) * 4 + (x & 3)]! / 16 - .5) * .07, q = Math.max(0, Math.min(7, Math.floor(v * 8))) * 3
    this.px[o] = t[q]!; this.px[o + 1] = t[q + 1]!; this.px[o + 2] = t[q + 2]!; this.px[o + 3] = 255
  }
  /** One surface point. `shine` means it ignores light. */
  put(f: number, s: number, z: number, nf: number, ns: number, nz: number, t: Tone, bias = 0, shine = false) {
    const k = this.k; f = (f + this.df + z * this.lean) * k; s = (s + this.ds) * k; z = (z + this.dz) * k
    const X = f * this.ca - s * this.sa, Y = f * this.sa + s * this.ca, NX = nf * this.ca - ns * this.sa, NY = nf * this.sa + ns * this.ca
    if (NY * SZ + nz * SY < -.05) return
    const x = Math.floor(this.ox + X), y = Math.floor(this.oy + Y * this.sy - z * SZ); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    this.plot(x, y, Y * SZ + z * SY, NX, NY, nz, t, bias, shine)
  }
  /** Where a point lands on the picture. */
  private at(f: number, s: number, z: number): [number, number] { const k = this.k, F = (f + this.df + z * this.lean) * k, S = (s + this.ds) * k; return [this.ox + F * this.ca - S * this.sa, this.oy + (F * this.sa + S * this.ca) * this.sy - (z + this.dz) * k * SZ] }
  /** Runs `hit` for each pixel of a box on the picture with its line of sight in model space. hit sets the normal and returns the distance, or NaN for a miss. */
  private cast(x0: number, x1: number, y0: number, y1: number, t: Tone, bias: number, shine: boolean, hit: (of: number, os: number, oz: number, vf: number, vs: number, vz: number, n: V3) => number) {
    const { k, ca, sa, sy, lean } = this, q = sy * sy + SZ * SZ, a = sy / q, b = SZ / q, vz = sy / k, vf = SZ * sa / k - vz * lean, vs = SZ * ca / k, d0 = a * SZ - b * SY, d1 = SZ * SZ + sy * SY, n: V3 = [0, 0, 1]; let any = false
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(this.w - 1, Math.floor(x1)); y1 = Math.min(this.h - 1, Math.floor(y1))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + .5 - this.ox, V = y + .5 - this.oy, oz = -V * b / k - this.dz, e = hit((X * ca + V * a * sa) / k - this.df - oz * lean, (-X * sa + V * a * ca) / k - this.ds, oz, vf, vs, vz, n); if (e !== e) continue
      any = true; this.plot(x, y, V * d0 + e * d1, n[0] * ca - n[1] * sa, n[0] * sa + n[1] * ca, n[2], t, bias, shine)
    }
    return any
  }
  ball(f: number, s: number, z: number, rf: number, rs: number, rz: number, col: string, bias = 0, shine = false) {
    const { k, ca, sa, sy, lean } = this, t = this.tone(col), [X, Y] = this.at(f, s, z), ex = k * Math.hypot(rf * ca, rs * sa, rz * lean * ca) + .6, ey = k * Math.hypot(rf * sa * sy, rs * ca * sy, rz * (Math.abs(lean * sa) * sy + SZ)) + .6, i = 1 / (rf * rf), j = 1 / (rs * rs), l = 1 / (rz * rz)
    if (!this.cast(X - ex, X + ex, Y - ey, Y + ey, t, bias, shine, (of, os, oz, vf, vs, vz, n) => {
      of -= f; os -= s; oz -= z; const A = vf * vf * i + vs * vs * j + vz * vz * l, B = of * vf * i + os * vs * j + oz * vz * l, D = B * B - A * (of * of * i + os * os * j + oz * oz * l - 1); if (D < 0) return NaN
      const e = (Math.sqrt(D) - B) / A, a = (of + e * vf) * i, b = (os + e * vs) * j, c = (oz + e * vz) * l, m = Math.hypot(a, b, c) || 1; n[0] = a / m; n[1] = b / m; n[2] = c / m; return e
    })) this.put(f, s, z, 0, 0, 1, t, bias, shine)
  }
  orb(f: number, s: number, z: number, r: number, col: string) { this.ball(f, s, z, r, r, r, col, 0, true) }
  /** A rod or cone. `flat` cuts the ends square instead of rounding them. */
  limb(a: V3, b: V3, r0: number, r1: number, col: string, bias = 0, flat = false, shine = false) {
    const k = this.k, t = this.tone(col), D: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = D[0] * D[0] + D[1] * D[1] + D[2] * D[2] || 1e-4, l = Math.sqrt(L), least = .6 / k, q0 = Math.max(r0, least), dr = Math.max(r1, least) - q0, slope = dr / l, A = this.at(...a), B = this.at(...b), R = Math.max(q0, q0 + dr) * k + .8
    this.cast(Math.min(A[0], B[0]) - R, Math.max(A[0], B[0]) + R, Math.min(A[1], B[1]) - R, Math.max(A[1], B[1]) + R, t, bias, shine, (of, os, oz, vf, vs, vz, n) => {
      of -= a[0]; os -= a[1]; oz -= a[2]; const w = (of * D[0] + os * D[1] + oz * D[2]) / L, v = (vf * D[0] + vs * D[1] + vz * D[2]) / L, wf = of - D[0] * w, ws = os - D[1] * w, wz = oz - D[2] * w, uf = vf - D[0] * v, us = vs - D[1] * v, uz = vz - D[2] * v, r = q0 + dr * w, g = dr * v, P = uf * uf + us * us + uz * uz - g * g, Q = wf * uf + ws * us + wz * uz - r * g, S = Q * Q - P * (wf * wf + ws * ws + wz * wz - r * r)
      let best = NaN
      if (S >= 0 && Math.abs(P) > 1e-9) for (const g2 of [1, -1]) {
        const e = (Math.sign(P) * g2 * Math.sqrt(S) - Q) / P, h = w + v * e; if (h < 0 || h > 1) continue
        const x = wf + uf * e, y = ws + us * e, z = wz + uz * e, m = Math.hypot(x, y, z) || 1, nf = x / m - D[0] / l * slope, ns = y / m - D[1] / l * slope, nz = z / m - D[2] / l * slope, c = Math.hypot(nf, ns, nz); best = e; n[0] = nf / c; n[1] = ns / c; n[2] = nz / c; break
      }
      if (flat && Math.abs(v) > 1e-6) for (const h of [0, 1]) { const e = (h - w) / v, x = wf + uf * e, y = ws + us * e, z = wz + uz * e, g3 = q0 + dr * h; if (x * x + y * y + z * z <= g3 * g3 && !(e < best)) { best = e; const c = (h ? 1 : -1) / l; n[0] = D[0] * c; n[1] = D[1] * c; n[2] = D[2] * c } }
      return best
    })
    if (!flat) { if (r0 * k > .7) this.ball(...a, r0, r0, r0, col, bias, shine); if (r1 * k > .7) this.ball(...b, r1, r1, r1, col, bias, shine) }
  }
  /** Cloth, wings, leaves: a thin sheet given by where each point of it is (u and v run 0 to 1, lu and lv are about how long that is). Seen from both sides, the underside darker. */
  sheet(fn: (u: number, v: number) => V3, lu: number, lv: number, col: Paint, bias = 0, back = -.12) {
const nu = Math.max(2, Math.ceil(lu * this.k * 1.55)), nv = Math.max(2, Math.ceil(lv * this.k * 1.55)), one = typeof col === 'string' ? this.tone(col) : null, { ca, sa } = this, w = nu + 1, g = new Float32Array(w * (nv + 1) * 3)
    // every point once, then slopes from its neighbours
    for (let j = 0, q = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); g[q++] = p[0]; g[q++] = p[1]; g[q++] = p[2] }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      let t = one; if (!t) { const c = (col as (u: number, v: number) => string | null)(i / nu, j / nv); if (!c) continue; t = this.tone(c) }
      const i0 = (j * w + Math.max(0, i - 2)) * 3, i1 = (j * w + Math.min(nu, i + 2)) * 3, j0 = (Math.max(0, j - 2) * w + i) * 3, j1 = (Math.min(nv, j + 2) * w + i) * 3, q = (j * w + i) * 3
      const ux = g[i1]! - g[i0]!, uy = g[i1 + 1]! - g[i0 + 1]!, uz = g[i1 + 2]! - g[i0 + 2]!, vx = g[j1]! - g[j0]!, vy = g[j1 + 1]! - g[j0 + 1]!, vz = g[j1 + 2]! - g[j0 + 2]!
      let a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx; const m = Math.sqrt(a * a + b * b + c * c) || 1, away = (a * sa + b * ca) * SZ + c * SY < 0; if (away) { a = -a; b = -b; c = -c }
      this.put(g[q]!, g[q + 1]!, g[q + 2]!, a / m, b / m, c / m, t, away ? bias + back : bias)
    }
  }
  /** A round, draped or turned form. rf(t, angle) is the radius from the bottom (0) to the top (1). `wide` stretches it sideways. */
  lathe(f: number, s: number, z0: number, z1: number, rf: (t: number, a: number) => number, col: Paint, wide = 1, bias = 0, cap = true, shift: (t: number) => number = () => 0) {
    const one = typeof col === 'string' ? this.tone(col) : null, of = (e: number, a: number) => one ?? (q => q ? this.tone(q) : null)((col as (t: number, a: number) => string | null)(e, a)), h = z1 - z0; let big = 0, low = 1e9; for (let i = 0; i <= 6; i++) { const r = rf(i / 6, 0); big = Math.max(big, r); low = Math.min(low, r) } const n = Math.max(1, Math.ceil(this.fine ? Math.max(Math.abs(h) * 1.3, (big - low) * 1.6) * this.k : Math.abs(h) * this.k * 1.6)), c = Math.ceil(big * Math.max(1, wide) * this.k * (this.fine ? 7.6 : 9)) + 4, hidden = this.fine ? -.08 : -9
    for (let i = 0; i <= n; i++) { const e = i / n; for (let j = 0; j < c; j++) { const a = j / c * 6.2832, r = rf(e, a), slope = (rf(Math.min(1, e + .06), a) - rf(Math.max(0, e - .06), a)) / (h * .12 || 1); if ((Math.cos(a) * this.sa + Math.sin(a) * this.ca) * SZ - slope * SY < hidden * Math.sqrt(1 + slope * slope) * 3) continue; const t = of(e, a); if (!t) continue; const turn = (rf(e, a + .12) - rf(e, a - .12)) / (.24 * (r || 1)), x = Math.cos(a), y = Math.sin(a), q = norm(x + y * turn, (y - x * turn) / wide, -slope); this.put(f + x * r + shift(e), s + y * r * wide, z0 + h * e, ...q, t, bias - (1 - e) * .1) } }
    const top = cap && of(1, 0); if (top) { const r1 = rf(1, 0); for (let r = 0; r < r1; r += .5 / this.k) { const m = Math.ceil(r * wide * this.k * 9) + 1; for (let j = 0; j < m; j++) { const a = j / m * 6.2832; this.put(f + Math.cos(a) * r + shift(1), s + Math.sin(a) * r * wide, z1, 0, 0, 1, top, bias) } } }
  }
  /** Flat board from a to b. `side` is the direction of its width. */
  slab(a: V3, b: V3, side: V3, w0: number, w1: number, th: number, col: string, bias = 0) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || .01, u = norm(...d), v = norm(...side), n = norm(...cross(u, v)), st = .55 / this.k, t = this.tone(col)
// of each pair of faces the camera only ever sees one
    const seen = (q: V3) => [-1, 1].filter(k => ((q[0] * this.sa + q[1] * this.ca) * SZ + q[2] * SY) * k >= -.05), N = seen(n), V = seen(v), U = seen(u)
    for (let e = 0; e <= l; e += st) { const w = w0 + (w1 - w0) * e / l; for (const k of N) for (let g = -w; g <= w; g += st) this.put(a[0] + u[0] * e + v[0] * g + n[0] * th * k, a[1] + u[1] * e + v[1] * g + n[1] * th * k, a[2] + u[2] * e + v[2] * g + n[2] * th * k, n[0] * k, n[1] * k, n[2] * k, t, bias)
      for (const k of V) for (let h = -th; h <= th; h += st) this.put(a[0] + u[0] * e + v[0] * w * k + n[0] * h, a[1] + u[1] * e + v[1] * w * k + n[1] * h, a[2] + u[2] * e + v[2] * w * k + n[2] * h, v[0] * k, v[1] * k, v[2] * k, t, bias + .08) }
    for (const [p, k, w] of [[a, -1, w0], [b, 1, w1]] as const) if (U.includes(k)) for (let g = -w; g <= w; g += st) for (let h = -th; h <= th; h += st) this.put(p[0] + v[0] * g + n[0] * h, p[1] + v[1] * g + n[1] * h, p[2] + v[2] * g + n[2] * h, u[0] * k, u[1] * k, u[2] * k, t, bias)
  }
  box(f: number, s: number, z: number, lf: number, ls: number, h: number, col: string, bias = 0) { this.slab([f, s, z], [f, s, z + h], [0, 1, 0], ls / 2, ls / 2, lf / 2, col, bias) }
  /** A flat panel with its own texture. fn(u, v) in pixels returns a colour, or null for a hole. */
  panel(o: V3, u: V3, v: V3, fn: (a: number, b: number) => string | null, flip = false, bias = 0, bare = false) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v), n = norm(...cross(u, v)), g = flip ? -1 : 1, st = .56 / this.k, c1 = new Map<string, Tone>()
    for (let a = 0; a <= lu; a += st) for (let b = 0; b <= lv; b += st) { const col = fn(a, b); if (!col) continue; let t = c1.get(col); if (!t) c1.set(col, (t = bare ? new Uint8ClampedArray(24).map((_, i) => hex(col)[i % 3]!) : this.tone(col))); this.put(o[0] + u[0] * a / lu + v[0] * b / lv, o[1] + u[1] * a / lu + v[1] * b / lv, o[2] + u[2] * a / lu + v[2] * b / lv, n[0] * g, n[1] * g, n[2] * g, t, bias) }
  }
  /** Inks the silhouette and every edge where one part passes in front of another. */
  done(line = '#120c1e', crease = 3.2, rim = '#cfe6ff', rimK = .3): Solid {
    if (this.fine) return this.bake(line, crease, rim, rimK)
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
  /** Figures: clean tones, parts that shade one another, a thin line in the colour of what it surrounds, and a cool light on the upper left edge. */
  private bake(line: string, crease: number, rim: string, rimK: number): Solid {
    const { w, h, px, zb, glow, pal, nrm: N, mat: M } = this, L = hex(line), Q = hex(rim), n = w * h, tone = new Int8Array(n).fill(-1), out = new Uint8ClampedArray(n * 4), shiny = pal.map(t => GLOSS.has(t)), near = 2.1 * this.k
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3]! > 0, ahead = (i: number, x: number, y: number, by: number) => on(x, y) && zb[y * w + x]! - zb[i]! > by
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!px[i * 4 + 3]) continue
      const a = N[i * 3]!, b = N[i * 3 + 1]!, c = N[i * 3 + 2]!
      if (glow[i]) { const e = b * SZ + c * SY; tone[i] = e > .86 ? 5 : e > .55 ? 4 : 3; continue }
      let v = a * FX + b * FY + c * FZ + this.bi[i]! * 2.1
      if (shiny[M[i]!]) v = v * 1.15 - .12 + (a * -.29 + b * .56 + c * .776 > .93 ? .5 : 0)
      // something up and to the left, and nearer, keeps the light off this
      if (ahead(i, x - 1, y - 1, near) || ahead(i, x - 1, y - 2, near) || ahead(i, x - 2, y - 3, near)) v -= .3
      tone[i] = v < -.24 ? 0 : v < .06 ? 1 : v < .34 ? 2 : v < .72 ? 3 : v < .95 ? 4 : 5
    }
    // a pixel that agrees with none of its neighbours is noise
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, t = tone[i]!; if (t < 0 || glow[i]) continue; let same = 0, sum = 0; for (const j of [i - 1, i + 1, i - w, i + w]) if (tone[j]! >= 0 && M[j] === M[i]) { if (tone[j] === t) { same = 9; break } same++; sum += tone[j]! } if (same > 2 && same < 9) tone[i] = Math.round(sum / same) }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4
      if (tone[i]! < 0) {
        const up = on(x, y - 1) ? i - w : on(x - 1, y) ? i - 1 : -1, j = up >= 0 ? up : on(x + 1, y) ? i + 1 : on(x, y + 1) ? i + w : -1; if (j < 0) continue
        const t = pal[M[j]!]!, lit = up < 0; for (let c = 0; c < 3; c++) out[o + c] = lit ? t[c]! * .8 + L[c]! * .1 : t[c]! * .5 + L[c]! * .35; out[o + 3] = 255; continue
      }
      const t = pal[M[i]!]!; let q = tone[i]!, r = 0
      if (!glow[i]) {
        if (ahead(i, x - 1, y, crease) || ahead(i, x + 1, y, crease) || ahead(i, x, y - 1, crease) || ahead(i, x, y + 1, crease)) q = Math.max(0, Math.min(1, q - 2))
        else if ((!on(x - 1, y) || !on(x, y - 1)) && on(x + 1, y) && on(x, y + 1)) { q = Math.min(5, q + 1); r = rimK }
      }
      for (let c = 0; c < 3; c++) out[o + c] = t[q * 3 + c]! * (1 - r) + Q[c]! * r; out[o + 3] = 255
    }
    const cv = make(w, h, c => { const im = c.createImageData(w, h); im.data.set(out); c.putImageData(im, 0, 0) })
    let first = 0; while (first < n && !out[first * 4 + 3]) first++
    return Object.assign(cv, { ay: this.oy, top: this.oy - Math.floor(first / w) })
  }
}
