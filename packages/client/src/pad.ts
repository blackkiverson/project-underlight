// A small lit drawing board for dungeon props. Everything is drawn from shapes that know which way they face, so every prop shares one light: upper left, cool shadow.
import { hash } from './scenery.ts'
import type { Sprite } from './sprites.ts'

export type RGB = readonly [number, number, number]
const known = new Map<string, RGB>()
export const rgb = (h: string): RGB => { let q = known.get(h); if (!q) { const n = parseInt(h.slice(1, 7), 16); known.set(h, q = [n >> 16, (n >> 8) & 255, n & 255]) } return q }
export const pickTone = (ramp: readonly string[], v: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))]!
export type Ramp = readonly string[]

export class Pad {
  w: number; h: number; d: Uint8ClampedArray
  constructor(w: number, h: number) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4) }
  px(x: number, y: number, col: string, k = 1, a = 255) {
    x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const q = rgb(col), o = (y * this.w + x) * 4; this.d[o] = q[0] * k; this.d[o + 1] = q[1] * k; this.d[o + 2] = q[2] * k; this.d[o + 3] = a
  }
  has(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3]! > 100 }
  rub(x: number, y: number) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y * this.w + x) * 4 + 3] = 0 }
  rect(x: number, y: number, w: number, h: number, col: string, k = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, col, k) }
  /** A flat run of tones, dark to light from right to left, with a little grain. */
  fill(x: number, y: number, w: number, h: number, ramp: Ramp, v: number, seed = 1, grain = .12) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, pickTone(ramp, v - (i / w - .5) * .16 + (hash((x + i) >> 1, (y + j) >> 1, seed) - .5) * grain)) }
  disc(cx: number, cy: number, rx: number, ry: number, col: string) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / (rx + .25)) ** 2 + ((y - cy) / (ry + .25)) ** 2 <= 1) this.px(x, y, col) }
  ring(cx: number, cy: number, rx: number, ry: number, thick: number, ramp: Ramp, v = .6) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const dx = (x - cx) / rx, dy = (y - cy) / ry, q = Math.hypot(dx, dy); if (q <= 1.02 && q >= 1 - thick / Math.min(rx, ry)) this.px(x, y, pickTone(ramp, v - dx * .2 - dy * .25)) } }
  /** A rounded mass. `wob` roughens the edge, `v` sets how light it is overall. */
  ball(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, v = .5, seed = 1, wob = 0) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry, q = nx * nx + ny * ny; if (q > 1.03 + (wob ? (hash(x >> 1, y >> 1, seed) - .5) * wob : 0)) continue
      this.px(x, y, pickTone(ramp, v - nx * .27 - ny * .34 - q * .08 + (hash(x >> 1, y >> 1, seed) - .5) * .12))
    }
  }
  /** Something turned on a wheel or hung in folds: half its width at each height, lit from the left. */
  form(cx: number, y0: number, y1: number, half: (y: number) => number, ramp: Ramp, seed = 1, fold = 0, v = .58) {
    for (let y = Math.round(y0); y < y1; y++) { const w = half(y); for (let x = -Math.round(w); x < Math.round(w); x++) { const u = (x + .5) / Math.max(1, w); this.px(cx + x, y, pickTone(ramp, v - u * .3 - u * u * .1 + (fold ? Math.sin(x * fold + y * .05) * .12 : 0) + (hash(Math.round(cx + x) >> 1, y >> 1, seed) - .5) * .13)) } }
  }
  /** A limb, root, horn or pipe from one point to another, tapering, with a sideways sag. */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, ramp: Ramp, seed = 1, sag = 0, v = .55) {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.ceil(l * 1.6), px = -(y1 - y0) / l, py = (x1 - x0) / l
    for (let i = 0; i <= n; i++) { const t = i / n, b = Math.sin(t * Math.PI) * sag, r = r0 + (r1 - r0) * t, x = x0 + (x1 - x0) * t + px * b, y = y0 + (y1 - y0) * t + py * b
      for (let j = -Math.ceil(r); j <= r; j++) for (let k = -Math.ceil(r); k <= r; k++) if (j * j + k * k <= r * r + .4) this.px(x + k, y + j, pickTone(ramp, v - (k * .5 + j * .62) / Math.max(1, r) * .3 + (hash(Math.round(x + k), Math.round(y + j) >> 1, seed) - .5) * .16)) }
  }
  /** A block of stone or wood: a lit top `d` deep over a front `h` high. */
  block(x: number, y: number, w: number, d: number, h: number, ramp: Ramp, seed = 1, v = .5) {
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, pickTone(ramp, v + .28 + (j === d - 1 ? .14 : 0) + (i === 0 ? .08 : 0) - i / w * .08 + (hash((x + i) >> 1, (y + j) >> 1, seed) - .5) * .12))
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + d + j, pickTone(ramp, v - .06 - j / h * .16 + (i === 0 ? .16 : i > w - 3 ? -.16 : 0) + (hash((x + i) >> 1, (y + d + j) >> 1, seed + 1) - .5) * .12))
  }
  /** A pointed crystal with three facets, standing on `y`. */
  gem(x: number, y: number, w: number, h: number, lean: number, ramp: Ramp, seed = 1) {
    const tip = Math.min(h * .4, w * .9)
    for (let j = 0; j < h; j++) { const q = Math.min(1, (j + 1) / tip), hw = w / 2 * q, off = lean * (1 - j / h); for (let i = -Math.round(hw); i < Math.max(1, Math.round(hw)); i++) { const u = (i + .5) / Math.max(1, hw), facet = u < -.35 ? .95 : u < .3 ? .66 : .3, split = j < tip ? .06 : 0; this.px(x + i + off, y - h + j, pickTone(ramp, facet + split - j / h * .22 + (hash(i, j >> 2, seed) - .5) * .1 + ((j + i) % 11 === 0 && u < 0 ? .2 : 0))) } }
  }
  line(x0: number, y0: number, x1: number, y1: number, col: string, a = 255) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) this.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, col, 1, a) }
  /** Snow, blossom or moss settled on whatever faces up. */
  settle(ramp: Ramp, deep: number, seed: number, much = .8) {
    for (let x = 0; x < this.w; x++) for (let y = 1; y < this.h; y++) if (this.has(x, y) && !this.has(x, y - 1) && hash(x >> 2, y >> 2, seed) < much) { const n = Math.round(deep * (.6 + hash(x >> 1, y >> 2, seed + 1) * .8)); for (let j = 0; j < n; j++) if (this.has(x, y + j)) this.px(x, y + j, pickTone(ramp, .95 - j / (deep + 1) * .6)) }
  }
  /** Finish: a one-pixel line in a dark tint of whatever it surrounds, lighter on the lit side. */
  done(line = true): Sprite {
    const { w, h, d } = this, cv = document.createElement('canvas'); cv.width = w; cv.height = h
    const out = new Uint8ClampedArray(d)
    if (line) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (this.has(x, y)) continue
      const lit = this.has(x + 1, y) || this.has(x, y + 1), n = this.has(x - 1, y) ? -1 : this.has(x, y - 1) ? -w : this.has(x + 1, y) ? 1 : this.has(x, y + 1) ? w : 0; if (!n) continue
      const o = (y * w + x) * 4, p = o + n * 4, k = lit && n > 0 ? .42 : .3; out[o] = d[p]! * k + 6; out[o + 1] = d[p + 1]! * k + 5; out[o + 2] = d[p + 2]! * k + 16; out[o + 3] = 255
    }
    cv.getContext('2d')!.putImageData(new ImageData(out, w, h), 0, 0); return cv
  }
}
