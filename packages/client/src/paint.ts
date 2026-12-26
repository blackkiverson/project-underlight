// A small pixel painter for things seen square on: houses, trees, stones. Every pixel remembers what colour of
// line it wants round it, so a roof gets a wine edge and a leaf a dark green one, and the sunlit side stays open.
import { make } from './sprites.ts'
import type { Solid } from './model.ts'

export type Col = number
export const hx = (s: string): Col => parseInt(s.slice(1), 16)
export const ramp = (...s: string[]): Col[] => s.map(hx)
export const mix = (a: Col, b: Col, k: number): Col => { const f = (n: number) => Math.round(((a >> n) & 255) + (((b >> n) & 255) - ((a >> n) & 255)) * k) << n; return f(16) | f(8) | f(0) }
export const pick = (r: Col[], v: number): Col => r[v < 0 ? 0 : Math.min(r.length - 1, Math.floor(v * r.length))]!
/** A number from 0 to 1 for a place, the same every time. */
export const hash = (x: number, y: number, s: number) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
export const noise = (x: number, y: number, s: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b
}
/** A colour for a place inside a shape, counted from its corner, or -1 to leave it alone. */
export type Fill = Col | ((u: number, v: number) => Col)
const SET = 0x1000000

export class Pix {
  w: number; h: number; px: Int32Array; ln: Int32Array; /** The line colour for what is painted next. */ ink = hx('#2f2c3a')
  constructor(w: number, h: number) { this.w = w; this.h = h; this.px = new Int32Array(w * h); this.ln = new Int32Array(w * h) }
  set(x: number, y: number, c: Col) { x = Math.floor(x); y = Math.floor(y); if (c < 0 || x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.px[i] = c | SET; this.ln[i] = this.ink }
  has(x: number, y: number) { x = Math.floor(x); y = Math.floor(y); return x >= 0 && y >= 0 && x < this.w && y < this.h && this.px[y * this.w + x] !== 0 }
  /** Shift what is already there towards a colour. */
  glaze(x: number, y: number, c: Col, k: number) { x = Math.floor(x); y = Math.floor(y); if (!this.has(x, y)) return; const i = y * this.w + x; this.px[i] = mix(this.px[i]! & 0xffffff, c, k) | SET }
  rect(x: number, y: number, w: number, h: number, f: Fill) { x = Math.floor(x); y = Math.floor(y); for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) this.set(x + u, y + v, typeof f === 'number' ? f : f(u, v)) }
  oval(cx: number, cy: number, rx: number, ry: number, f: Fill) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry; if (a * a + b * b <= 1) this.set(x, y, typeof f === 'number' ? f : f(x - cx, y - cy)) } }
  line(x0: number, y0: number, x1: number, y1: number, c: Col, w = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let k = 0; k < w; k++) this.set(Math.abs(x1 - x0) > Math.abs(y1 - y0) ? x : x + k, Math.abs(x1 - x0) > Math.abs(y1 - y0) ? y + k : y, c) } }
  /** Rows of a small picture. Each letter is looked up in `key`; a dot is nothing. */
  art(x: number, y: number, rows: string, key: Record<string, Col>) { rows.split('/').forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = key[row[i]!]; if (c !== undefined) this.set(x + i, y + j, c) } }) }
  /** Thin tinted line round the outside. On the upper left, where the sun is, it is half as strong. */
  done(ay: number, open = .45): Solid {
    const { w, h, px, ln } = this
    const cv = make(w, h, c => {
      const im = c.createImageData(w, h), o = new Uint32Array(im.data.buffer), rgba = (v: number) => (0xff000000 | (v & 255) << 16 | (v & 0xff00) | (v >> 16) & 255) >>> 0
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (px[i]) { o[i] = rgba(px[i]! & 0xffffff); continue }
        const l = x > 0 && px[i - 1] ? i - 1 : -1, u = y > 0 && px[i - w] ? i - w : -1; if (l >= 0 || u >= 0) { o[i] = rgba(ln[u >= 0 ? u : l]!); continue }
        const q = x < w - 1 && px[i + 1] ? i + 1 : y < h - 1 && px[i + w] ? i + w : -1; if (q >= 0) o[i] = rgba(mix(ln[q]!, px[q]! & 0xffffff, open))
      }
      c.putImageData(im, 0, 0)
    })
    return Object.assign(cv, { ay })
  }
}

// ---- shared colours, cool and a little muted
export const STONE = ramp('#34333f', '#474a55', '#5c6167', '#74746f', '#8b867e', '#a59d91', '#c2b7a6'), TIMBER = ramp('#2c2128', '#3f3035', '#57454c', '#735550', '#91695b', '#b08a72')
export const LEAVES = [
  ramp('#1a2f31', '#264039', '#355540', '#4f7446', '#719648', '#9dbb58', '#c8d97c'), // broad oak
  ramp('#22362f', '#334d3a', '#4c6a3e', '#6c8c45', '#92ad4e', '#b9cf6e', '#dde594'), // young lime
  ramp('#182b33', '#21403f', '#2d574a', '#417352', '#5e9159', '#86ad66', '#b3cb86'), // deep chestnut
  ramp('#172a33', '#203a40', '#2b4f4a', '#3b6852', '#54835a', '#769f66', '#a2bd80'), // cypress and pine
  ramp('#1d3132', '#2a463d', '#3b5f41', '#588047', '#7ba04c', '#a6c15f', '#cddc86'), // in blossom
  ramp('#232c3d', '#2f3f4e', '#415760', '#5a7470', '#77907c', '#9aac8e', '#bfc9a6'), // wind-bent, silver
  ramp('#2a2540', '#3e3558', '#584a74', '#776491', '#9a82ac', '#bfa5c5', '#e0cbdd'), // dusk birch
]
export const BLOOM = [ramp('#8f2f48', '#d8505c', '#f28a8a'), ramp('#a8587c', '#f09aa8', '#ffd3d8'), ramp('#a06a2c', '#f0c94f', '#fff0ae'), ramp('#6b5aa0', '#a994dc', '#dccfff'), ramp('#9a93a8', '#e6e0ea', '#ffffff')]

/** Letters nobody in the town can read. A stem, a hook, a ring and a dot, put together twelve ways. */
export const GLYPHS = ['.###./#...#/#.#.#/#...#/.###./..#../..#..', '#...#/.#.#./..#../..#../.###./#...#/#...#', '..#../..#../#.#.#/.###./..#../.#.../.####', '####./....#/.##.#/#..#./#.##./#..../.####', '..#../.#.#./#...#/..#../#...#/.#.#./..#..', '#.#.#/#.#.#/#.#.#/.###./..#../..#../.###.', '.##../#..#./#..#./.###./....#/#...#/.###.', '#..../#.##./##..#/#..#./#.#../##.../#..##', '..#../.###./#.#.#/..#../..#../#...#/.###.', '.###./#..../#.##./#..#./####./...#./.##..', '#...#/#...#/#.#.#/#.#.#/.#.#./..#../..#..', '..##./.#.../#.###/#.#.#/#.###/.#.../..##.']
