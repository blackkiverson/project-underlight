// A tiny sculpting surface for large, detailed pixel art. Parts are laid down back to front as shapes
// with surface normals and a material; one lighting pass then shades everything consistently.
import { make } from './sprites.ts'
import type { Sprite } from './sprites.ts'

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
const lerp = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i]! - v) * k) as [number, number, number]
export type Tex = (x: number, y: number) => number
export interface Mat { ramp: [number, number, number][]; gloss: number; tex?: Tex; glow: boolean }
const cache = new Map<string, [number, number, number][]>()
/** Eight tones: shadows drift to blue-violet, lights to warm white. */
const rampOf = (hex: string) => { let r = cache.get(hex); if (!r) { const m = rgb(hex), d = rgb('#14123a'), l = rgb('#fff3d6'); cache.set(hex, (r = [.86, .68, .47, .24].map(k => lerp(m, d, k)).concat([m], [.2, .42, .7].map(k => lerp(m, l, k))))) } return r }
export const mat = (hex: string, gloss = 0, tex?: Tex, glow = false): Mat => ({ ramp: rampOf(hex), gloss, tex, glow })

type Pt = readonly [number, number]
export interface Opt { dv?: number; flush?: boolean; fold?: readonly [number, number]; curve?: number; bevel?: number; soft?: boolean; ridge?: number; flat?: number }
const L = (() => { const v = [-.5, -.62, .6], n = Math.hypot(...v); return v.map(x => x / n) })(), H = (() => { const v = [L[0]!, L[1]!, L[2]! + 1], n = Math.hypot(...v); return v.map(x => x / n) })()
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

export class Clay {
  w: number; h: number; private nx: Float32Array; private ny: Float32Array; private v: Float32Array; private o: Int16Array; private m: (Mat | undefined)[]
  private n = 0; private k = 1; private c = 1; private s = 0; private tx = 0; private ty = 0
  constructor(w: number, h: number) { this.w = w; this.h = h; const q = w * h; this.nx = new Float32Array(q); this.ny = new Float32Array(q); this.v = new Float32Array(q); this.o = new Int16Array(q); this.m = new Array(q) }
  /** Move the origin; everything after is drawn from here. */
  at(x: number, y: number, scale = 1, angle = 0): this { this.tx = x; this.ty = y; this.k = scale; this.c = Math.cos(angle); this.s = Math.sin(angle); return this }
  /** Run `f` from an origin nested inside the current one. */
  sub(x: number, y: number, scale: number, angle: number, f: () => void) {
    const old = [this.tx, this.ty, this.k, this.c, this.s] as const, [X, Y] = this.p(x, y), a = Math.atan2(this.s, this.c) + angle
    this.at(X, Y, this.k * scale, a); f(); [this.tx, this.ty, this.k, this.c, this.s] = old
  }
  p(x: number, y: number): [number, number] { return [this.tx + (x * this.c - y * this.s) * this.k, this.ty + (x * this.s + y * this.c) * this.k] }
  private set(x: number, y: number, nx: number, ny: number, m: Mat, a: Opt) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = y * this.w + x; if (a.flush && !this.m[i]) return
    this.nx[i] = nx; this.ny[i] = ny; this.m[i] = m; this.v[i] = (a.dv ?? 0) + (m.tex ? m.tex(x, y) : 0); if (!a.flush) this.o[i] = this.n
  }
  tube(pts: readonly (readonly [number, number, number])[], m: Mat, a: Opt = {}) {
    this.n++; const q = pts.map(([x, y, r]) => [...this.p(x, y), Math.max(.55, r * this.k)] as const), f = a.flat ?? 1
    const M = Math.max(...q.map(z => z[2])) + 1, x0 = Math.floor(Math.min(...q.map(z => z[0])) - M), x1 = Math.max(...q.map(z => z[0])) + M, y0 = Math.floor(Math.min(...q.map(z => z[1])) - M), y1 = Math.max(...q.map(z => z[1])) + M
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let best = 1, bx = 0, by = 0, hit = false
      for (let i = 0; i < Math.max(1, q.length - 1); i++) {
        const A = q[i]!, B = q[i + 1] ?? A, dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((x + .5 - A[0]) * dx + (y + .5 - A[1]) * dy) / (dx * dx + dy * dy || 1))), r = A[2] + (B[2] - A[2]) * t, ex = (x + .5 - A[0] - dx * t) / r, ey = (y + .5 - A[1] - dy * t) / r, d = Math.hypot(ex, ey)
        if (d <= best) { best = d; bx = ex; by = ey; hit = true }
      }
      if (hit) this.set(x, y, bx * .95 * f, by * .95 * f, m, a)
    }
  }
  ell(cx: number, cy: number, rx: number, ry: number, m: Mat, a: Opt = {}, rot = 0) {
    this.n++; const [X, Y] = this.p(cx, cy), ang = Math.atan2(this.s, this.c) + rot, c = Math.cos(ang), s = Math.sin(ang), A = Math.max(.6, rx * this.k), B = Math.max(.6, ry * this.k), M = Math.max(A, B) + 1, f = a.flat ?? 1
    for (let y = Math.floor(Y - M); y <= Y + M; y++) for (let x = Math.floor(X - M); x <= X + M; x++) { const dx = x + .5 - X, dy = y + .5 - Y, u = (dx * c + dy * s) / A, v = (-dx * s + dy * c) / B; if (u * u + v * v <= 1) this.set(x, y, (u * c - v * s) * .95 * f, (u * s + v * c) * .95 * f, m, a) }
  }
  /** `curve` rounds it like a barrel, `bevel` chamfers the edge, `fold` pleats it, `ridge` creases it down the middle. */
  poly(pts: readonly Pt[], m: Mat, a: Opt = {}) {
    this.n++; let q = pts.map(([x, y]) => this.p(x, y))
    if (a.soft) for (let k = 0; k < 2; k++) q = q.flatMap((A, i) => { const B = q[(i + 1) % q.length]!; return [[A[0] * .75 + B[0] * .25, A[1] * .75 + B[1] * .25], [A[0] * .25 + B[0] * .75, A[1] * .25 + B[1] * .75]] as [number, number][] })
    const area = q.reduce((s, A, i) => { const B = q[(i + 1) % q.length]!; return s + A[0] * B[1] - B[0] * A[1] }, 0), sg = area > 0 ? 1 : -1, bev = (a.bevel ?? 1.6) * this.k
    for (let y = Math.floor(Math.min(...q.map(z => z[1]))); y <= Math.max(...q.map(z => z[1])); y++) {
      const X: number[] = []; for (let i = 0; i < q.length; i++) { const A = q[i]!, B = q[(i + 1) % q.length]!; if (A[1] <= y + .5 !== B[1] <= y + .5) X.push(A[0] + (y + .5 - A[1]) / (B[1] - A[1]) * (B[0] - A[0])) }
      X.sort((g, h) => g - h)
      for (let j = 0; j + 1 < X.length; j += 2) for (let x = Math.round(X[j]!); x < Math.round(X[j + 1]!); x++) {
        const u = (x + .5 - X[j]!) / (X[j + 1]! - X[j]! || 1) * 2 - 1; let nx = u * (a.curve ?? 0), ny = 0, near = bev, ex = 0, ey = 0
        for (let i = 0; i < q.length; i++) { const A = q[i]!, B = q[(i + 1) % q.length]!, dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((x + .5 - A[0]) * dx + (y + .5 - A[1]) * dy) / (l * l))), d = Math.hypot(x + .5 - A[0] - dx * t, y + .5 - A[1] - dy * t); if (d < near) { near = d; ex = dy / l * sg; ey = -dx / l * sg } }
        const e = bev ? 1 - near / bev : 0; nx += ex * e * .75; ny += ey * e * .75
        if (a.fold) { nx += Math.sin(u * a.fold[0] + y * .045 / this.k) * a.fold[1]; ny += .1 } if (a.ridge) nx += (u < 0 ? -1 : 1) * a.ridge
        this.set(x, y, nx, ny, m, a)
      }
    }
  }
  /** Shade it. `rim` is the light from below that everything in this world is owed to. */
  bake(rim = '#8fc4d8', rimK = .34): Sprite {
    const { w, h } = this, ord = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || !this.m[y * w + x] ? -1 : this.o[y * w + x]!, R = rgb(rim)
    return make(w, h, c => {
      const img = c.createImageData(w, h), D = img.data
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, m = this.m[i], q = i * 4
        if (!m) { if (ord(x - 1, y) >= 0 || ord(x + 1, y) >= 0 || ord(x, y - 1) >= 0 || ord(x, y + 1) >= 0) { // the line takes the colour of what it goes round, and lightens where the light falls
          const up = ord(x, y - 1) >= 0 ? i - w : ord(x - 1, y) >= 0 ? i - 1 : -1, t = this.m[up >= 0 ? up : ord(x + 1, y) >= 0 ? i + 1 : i + w]!.ramp[up >= 0 ? 0 : 1]!; D[q] = t[0] * .8; D[q + 1] = t[1] * .8; D[q + 2] = t[2] * .86; D[q + 3] = 255 } continue }
        let nx = this.nx[i]!, ny = this.ny[i]!; const len = Math.hypot(nx, ny); if (len > .97) { nx *= .97 / len; ny *= .97 / len }
        const nz = Math.sqrt(1 - nx * nx - ny * ny), o = this.o[i]!, d = Math.max(0, nx * L[0]! + ny * L[1]! + nz * L[2]!)
        let v = .1 + d * .62 + this.v[i]!
        if (m.gloss) v += Math.pow(Math.max(0, nx * H[0]! + ny * H[1]! + nz * H[2]!), 20) * m.gloss * .55 + Math.sin(ny * 5 - nx * 3 + 1.2) * .07 * m.gloss
        for (let k = 1; k < 6; k++) if (ord(Math.round(x - k * .6), y - k) > o) { v -= .24 * (1 - k / 7); break }
        if (ord(x + 1, y) > o || ord(x, y + 1) > o || ord(x - 1, y) > o || ord(x, y - 1) > o) v -= .1
        if (ord(x - 1, y) < 0 || ord(x, y - 1) < 0) v += .1
        if (m.glow) v = .72 + nz * .3 + this.v[i]!
        const f = v * 8 + (BAYER[(y & 3) * 4 + (x & 3)]! / 16 - .5) * .16; let col = m.ramp[Math.max(0, Math.min(7, Math.floor(f)))]!
        if (!m.glow) { const edge = ord(x + 1, y) < 0 ? 1 : ord(x + 2, y) < 0 ? .5 : ord(x, y + 1) < 0 ? .45 : 0, bounce = Math.max(0, nx * .75 + ny * .5) ** 2 * .3; const k = Math.min(.75, edge * rimK + bounce * rimK); if (k > .04) col = lerp(col, R, k) }
        D[q] = col[0]; D[q + 1] = col[1]; D[q + 2] = col[2]; D[q + 3] = 255
      }
      c.putImageData(img, 0, 0)
    })
  }
}
