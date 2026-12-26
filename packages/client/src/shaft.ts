// The shaft itself, seen from inside. The wall is one long picture wrapped round a cylinder; for each point on the screen
// we work out once where on the wall it looks, and after that falling is only a matter of sliding the picture.
import { GLYPHS, hash, noise } from './paint.ts'

export const NT = 1024, NZ = 512
export interface Mood { /** Wall, from shadow to light. */ stone: [string, string, string]; /** What it fades into, and what waits at the bottom. */ dark: string; glow: string; lamp: string; /** Letters and small lights. */ rune: string; /** What drifts in the air. */ air: Air; /** Which wall. */ wall: 0 | 1 | 2 | 3 | 4 }
export type Air = 'mote' | 'drip' | 'thread' | 'snow' | 'paper' | 'bone' | 'ink' | 'ember' | 'glass' | 'petal' | 'leaf' | 'spore' | 'star' | 'sand' | 'feather'
/** Home, then every floor in order, then the Reach. */
export const HOME: Mood = { stone: ['#1d2036', '#4c5568', '#a59d91'], dark: '#0d1024', glow: '#2f8f8c', lamp: '#ffc774', rune: '#7df0d2', air: 'mote', wall: 0 }
export const MOODS: Mood[] = [
  { stone: ['#14282f', '#3f6468', '#8fb0a4'], dark: '#071a22', glow: '#2fb0a8', lamp: '#ffd08a', rune: '#7df0d2', air: 'drip', wall: 0 },
  { stone: ['#26261f', '#63614e', '#b9b08c'], dark: '#14150f', glow: '#b8c26a', lamp: '#ffd98a', rune: '#eef0c8', air: 'thread', wall: 0 },
  { stone: ['#1c2c48', '#56789c', '#c8e0f0'], dark: '#0c1830', glow: '#7cc4f4', lamp: '#cfeaff', rune: '#dff6ff', air: 'snow', wall: 0 },
  { stone: ['#24173a', '#5f4684', '#b49ad0'], dark: '#140c24', glow: '#a06ae0', lamp: '#ffcf6a', rune: '#e0c0ff', air: 'paper', wall: 1 },
  { stone: ['#1e2822', '#4e6052', '#a8b496'], dark: '#0e1612', glow: '#7ab07a', lamp: '#d8f0a0', rune: '#cfe8b0', air: 'bone', wall: 1 },
  { stone: ['#241020', '#5c2640', '#b06a80'], dark: '#14070f', glow: '#e03a64', lamp: '#ff8a8a', rune: '#ff7d95', air: 'ink', wall: 1 },
  { stone: ['#301a18', '#7a4434', '#d89a6a'], dark: '#1a0c0c', glow: '#ff7a2c', lamp: '#ffc060', rune: '#ffb36a', air: 'ember', wall: 2 },
  { stone: ['#12303a', '#3c7a80', '#a8e4d8'], dark: '#081c26', glow: '#54e0d0', lamp: '#ffe0a0', rune: '#c0fff0', air: 'glass', wall: 2 },
  { stone: ['#2c1010', '#74281c', '#e0703a'], dark: '#180606', glow: '#ff5420', lamp: '#ffd060', rune: '#ffc04a', air: 'ember', wall: 2 },
  { stone: ['#2e2830', '#7c6a70', '#dcc8b8'], dark: '#1a141e', glow: '#f0a8b4', lamp: '#ffe4b8', rune: '#ffd3d8', air: 'petal', wall: 3 },
  { stone: ['#241c14', '#5e4a30', '#b08a50'], dark: '#120d0a', glow: '#c86a2a', lamp: '#ffb04a', rune: '#f0a04a', air: 'leaf', wall: 3 },
  { stone: ['#20260e', '#586428', '#aab858'], dark: '#10140a', glow: '#b4d43a', lamp: '#e8ff9a', rune: '#dcf07a', air: 'spore', wall: 3 },
  { stone: ['#0e2240', '#2e6296', '#a8dcfa'], dark: '#061226', glow: '#3aa0ff', lamp: '#d0f0ff', rune: '#c0f0ff', air: 'snow', wall: 4 },
  { stone: ['#10122e', '#383e78', '#9aa0dc'], dark: '#060818', glow: '#6a6cf0', lamp: '#e0e0ff', rune: '#ffffff', air: 'star', wall: 4 },
  { stone: ['#2a2c3a', '#70768e', '#e8e8f4'], dark: '#141622', glow: '#dfe6ff', lamp: '#fff4d8', rune: '#ffffff', air: 'petal', wall: 4 },
  { stone: ['#122038', '#36587a', '#90c0c8'], dark: '#081020', glow: '#48e0d8', lamp: '#c8a0ff', rune: '#8ffff0', air: 'spore', wall: 3 },
  { stone: ['#3a2618', '#96703f', '#f0d08a'], dark: '#201408', glow: '#ffc85a', lamp: '#fff0b0', rune: '#7de8e0', air: 'sand', wall: 1 },
  { stone: ['#18221c', '#46583c', '#94a070'], dark: '#0b120e', glow: '#7aa05a', lamp: '#ffd27a', rune: '#c0e88a', air: 'drip', wall: 3 },
  { stone: ['#280a10', '#701c22', '#d05040'], dark: '#160407', glow: '#ff2c34', lamp: '#ffa050', rune: '#ff8a6a', air: 'ember', wall: 2 },
  { stone: ['#5a6890', '#a8b4d0', '#fffaf0'], dark: '#465682', glow: '#fff4d0', lamp: '#fff0b8', rune: '#ffe08a', air: 'feather', wall: 0 },
  { stone: ['#6a5a78', '#c8b098', '#fff6e0'], dark: '#54466a', glow: '#ffe28a', lamp: '#ffffff', rune: '#fff0b0', air: 'feather', wall: 4 },
]
export const CITY: Mood = { stone: ['#2a2236', '#75624e', '#e0c8a0'], dark: '#1a1424', glow: '#f2c14e', lamp: '#fff0b8', rune: '#ffe9a8', air: 'mote', wall: 0 }

const once = <V>(f: (k: number) => V) => { const m = new Map<number, V>(); return (k: number) => { let v = m.get(k); if (!v) m.set(k, v = f(k)); return v } }
/** A stretch of wall: how light the stone is, how much lamplight falls on it, how much of it glows by itself. Four sizes, for near and far. */
interface Wall { l: Uint8Array; w: Uint8Array; g: Uint8Array }
const wall = once((kind): Wall[] => {
  const n = NT * NZ, L = new Float32Array(n), W = new Float32Array(n), G = new Float32Array(n), put = (a: Float32Array, x: number, y: number, v: number) => { a[(y & NZ - 1) * NT + (x & NT - 1)] = v }, add = (a: Float32Array, x: number, y: number, v: number) => { const i = (y & NZ - 1) * NT + (x & NT - 1); a[i] = Math.min(1, a[i]! + v) }, mul = (x: number, y: number, v: number) => { L[(y & NZ - 1) * NT + (x & NT - 1)]! *= v }
  // courses of big stone, no two quite the same
  for (let y = 0; y < NZ; y++) { const row = y >> 4, off = Math.floor(hash(row, 1, 5) * 32); for (let x = 0; x < NT; x++) { const bx = (x + off & NT - 1) >> 5, u = (x + off) & 31, v = y & 15, seam = v === 15 || u === 31, lit = v === 0 || u === 0; L[y * NT + x] = .36 + (hash(bx, row, 7) - .5) * .17 + (noise(x / 7, y / 7, 3) - .5) * .16 + (lit ? .09 : 0) - (seam ? .2 : 0) } }
  const STOREY = 128, bays = 16, BW = NT / bays
  const lamp = (x: number, y: number, r = 46, k = 1) => { for (let j = -r; j <= r * 1.3; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j * (j > 0 ? .8 : 1.1)) / r; if (d < 1) add(W, x + i, y + j, (1 - d) ** 2 * .75 * k) } for (let j = -4; j < 5; j++) for (let i = -2; i < 3; i++) { put(W, x + i, y + j, Math.abs(j) === 4 || Math.abs(i) === 2 && Math.abs(j) > 2 ? .3 : 1); put(L, x + i, y + j, Math.abs(j) === 4 ? .1 : 1) } for (let j = -10; j < -4; j++) put(L, x, y + j, .08) }
  for (let s = 0; s < NZ / STOREY; s++) {
    const top = s * STOREY
    for (let b = 0; b < bays; b++) {
      const cx = b * BW + BW / 2, r = hash(b, s, 11 + kind), hw = kind === 1 ? 23 : kind === 4 ? 13 : 19, hi = kind === 1 ? 62 : kind === 4 ? 88 : 72, open = r > (kind === 3 ? .5 : .24)
      if (open) for (let j = 0; j < hi; j++) for (let i = -hw - 5; i <= hw + 5; i++) {
        const y = top + 118 - j, round = kind === 1 ? j < hi ? 1 : 0 : kind === 4 ? Math.max(0, 1 - Math.max(0, j - 40) / (hi - 40)) : j < hi - hw ? 1 : Math.sqrt(Math.max(0, 1 - ((j - hi + hw) / hw) ** 2)), q = hw * round, d = Math.abs(i)
        if (d <= q) { // the dark inside, a little lighter at the back, and lit if somebody is home
          const home = r > .66, near = Math.min(1, (q - d) / 5); put(L, cx + i, y, .05 + (i < -q + 4 ? .1 : 0) + (kind === 3 ? (noise(i / 3 + b * 9, j / 5, 4) > .56 ? .13 : 0) : 0)); if (home) add(W, cx + i, y, near * (.2 + .34 * (1 - j / hi)))
          if (kind === 1 && (j % 12 === 0 || (j % 12 < 8 && (i + 40) % 5 && hash(i + 40 >> 2, (j / 12 | 0) + b * 31, s) > .35))) put(L, cx + i, y, j % 12 === 0 ? .44 : .16 + hash(i + 40 >> 2, j / 12 | 0, b) * .3)
          if (kind === 2 && home) add(W, cx + i, y, (1 - j / hi) ** 2 * .9)
        } else if (d <= q + 4 && round > 0) put(L, cx + i, y, (i < 0 ? .62 : .42) - (j % 9 === 0 ? .2 : 0))
      }
      // letters cut between the arches, some of them awake
      const gx = b * BW, on = hash(b, s, 21) > .68; for (let k = 0; k < 4; k++) { const g = GLYPHS[Math.floor(hash(b, s * 4 + k, 23) * 12)]!.split('/'); for (let j = 0; j < 14; j++) for (let i = 0; i < 10; i++) if (g[j >> 1]![i >> 1] === '#') { put(L, gx - 5 + i, top + 34 + k * 19 + j, .1); if (on) put(G, gx - 5 + i, top + 34 + k * 19 + j, .82 - k * .15) } }
      if (kind === 3) for (let k = 0; k < 3; k++) { let x = gx + hash(b, k, 31) * BW; const n = 60 + hash(b, k, s) * 60; for (let j = 0; j < n; j++) { x += S1(j * .13 + b * 3 + k) * .9; for (let i = 0; i < 4 - (j / n) * 3; i++) { put(L, x + i, top + 6 + j, i ? .3 : .6) } if (j % 11 === 4) for (let i = -4; i < 1; i++) put(L, x + i, top + 6 + j, .5) } }
      if (kind === 4) for (let k = 0; k < 4; k++) { const x = gx + k * 16 + 4, n = 12 + hash(b, k, s + 40) * 34; for (let j = 0; j < n; j++) for (let i = -3; i <= 3; i++) if (Math.abs(i) < 3.4 * (1 - j / n)) put(L, x + i, top + 8 + j, i < 0 ? .95 : .62) }
      if (b % 2 === s % 2) lamp(gx + (kind === 1 ? 0 : 0), top + 100, kind === 2 ? 56 : 44)
    }
    // a gallery runs round under the arches: a pale lip, a rail, and its shadow on the wall below
    for (let x = 0; x < NT; x++) { for (let j = 0; j < 9; j++) put(L, x, top + 119 + j, j === 0 ? .92 : j < 3 ? .72 : j < 6 ? .5 - (x % 24 === 0 ? .2 : 0) : .24); for (let j = 0; j < 16; j++) mul(x, top + 128 + j, .35 + j / 25); if (x % 8 < 2) for (let j = 0; j < 10; j++) put(L, x, top + 109 + j, .5 - (x % 8) * .16); put(L, x, top + 108, .82); put(L, x, top + 109, .5) }
  }
  // one stair winds down through all of it, and comes back to where it began
  for (let x = 0; x < NT * 1; x++) { const z = Math.floor(x / 8) * 4; for (let j = -26; j < 13; j++) { const y = z + j; if (j < 0) { if (j === -26 || j === -25) put(L, x, y, .85); else if (x % 16 < 2) put(L, x, y, .5); else mul(x, y, .62) } else put(L, x, y, j === 0 ? 1 : j < 4 ? .66 - (x % 8 === 0 ? .3 : 0) : j < 9 ? .4 : .2); if (j > 7) G[(y & NZ - 1) * NT + (x & NT - 1)] = 0 } if (x % 128 === 64) lamp(x, z - 33, 40, .9) }
  // the same picture at half, quarter and an eighth, so far walls stay calm
  const out: Wall[] = []; let w = NT, h = NZ, a = L, b = W, c = G
  for (let k = 0; k < 4; k++) {
    out.push({ l: Uint8Array.from(a, v => Math.max(0, Math.min(255, v * 255))), w: Uint8Array.from(b, v => Math.min(255, v * 255)), g: Uint8Array.from(c, v => Math.min(255, v * 255)) })
    const half = (q: Float32Array) => { const o = new Float32Array(w * h / 4); for (let y = 0; y < h / 2; y++) for (let x = 0; x < w / 2; x++) { const i = y * 2 * w + x * 2; o[y * w / 2 + x] = (q[i]! + q[i + 1]! + q[i + w]! + q[i + w + 1]!) / 4 } return o }
    a = half(a); b = half(b); c = half(c); w /= 2; h /= 2
  }
  return out
})
const S1 = Math.sin

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] as const }
const blend = (a: readonly number[], b: readonly number[], k: number) => a.map((v, i) => v + (b[i]! - v) * k)
/** Every colour the wall can be: 16 of stone, 16 of lamplight, 16 of distance, and the same again for what glows. */
const LUT = (m: Mood, far: number): Uint32Array => {
  const o = new Uint32Array(8192), st = m.stone.map(rgb), lamp = rgb(m.lamp), dark = rgb(m.dark), glow = rgb(m.glow), rune = rgb(m.rune), pack = (c: number[]) => (0xff000000 | Math.max(0, Math.min(255, c[2]!)) << 16 | Math.max(0, Math.min(255, c[1]!)) << 8 | Math.max(0, Math.min(255, c[0]!))) >>> 0
  for (let w = 0; w < 16; w++) for (let l = 0; l < 16; l++) for (let d = 0; d < 16; d++) {
    const L = l / 15, D = d / 15, base = L < .5 ? blend(blend(dark, st[0]!, .35 + L), st[1]!, L * 1.5) : blend(st[1]!, st[2]!, (L - .5) * 1.7), W = w / 15, warm = base.map((v, i) => Math.min(255, v * (1 + W * [1.5, .85, .2][i]!) + lamp[i]! * W ** 2 * .75 * (.4 + L * .6)))
    // distance first goes dark, then takes up the light from below
    const air = D < .6 ? blend(dark, blend(dark, glow, .3), D / .6) : blend(blend(dark, glow, .3), glow, ((D - .6) / .4) ** 1.5 * far), k = Math.min(1, D ** .8 * 1.04) * (1 - W * .45)
    o[w << 8 | l << 4 | d] = pack(blend(warm, air, k).map(Math.round)); o[4096 | w << 8 | l << 4 | d] = pack(blend(blend(base, rune, W), air, k * .55).map(Math.round))
  }
  return o
}
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16)

export class Shaft {
  w = 0; h = 0; im!: ImageData; private out!: Uint32Array; private th!: Uint16Array; private z!: Float32Array; private fog!: Float32Array; private lv!: Uint8Array; private luts = new Map<Mood, Uint32Array>(); private key = ''
  size(w: number, h: number) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; const n = w * h; this.im = new ImageData(w, h); this.out = new Uint32Array(this.im.data.buffer); this.th = new Uint16Array(n); this.z = new Float32Array(n); this.fog = new Float32Array(n); this.lv = new Uint8Array(n); this.key = '' }
  /** Stand at (x, y) inside a shaft one unit across, `tip` radians below level, and look. `cx, cy` is the middle of the view. */
  aim(tip: number, back: number, F: number, cx: number, cy: number, spin = 0, /** How many times the picture goes round: more is a wider shaft. */ vast = 1) {
    const key = [tip, back, F, cx, cy, spin, vast].map(v => v.toFixed(3)).join(); if (key === this.key) return; this.key = key
    const { w, h } = this, ct = Math.cos(tip), st = Math.sin(tip), TX = NT / (Math.PI * 2) * vast, turn = spin * TX + NT * 4
    for (let y = 0, i = 0; y < h; y++) { const v = (y + .5 - cy) / F, fy = ct - v * st, dz = st + v * ct; for (let x = 0; x < w; x++, i++) {
      // ray (u, fy, dz): across, into the far wall, and down
      const u = (x + .5 - cx) / F, a = u * u + fy * fy, b = -back * fy, disc = b * b - a * (back * back - 1), t = (-b + Math.sqrt(disc < 0 ? 0 : disc)) / a, px = u * t, py = -back + fy * t, far = t * Math.sqrt(1 + v * v + u * u)
      this.th[i] = (Math.atan2(px, py) * TX + turn) & NT - 1; this.z[i] = dz * t * TX; this.fog[i] = far; const q = far * TX / F * 1.05; this.lv[i] = q < 1.5 ? 0 : q < 3 ? 1 : q < 6 ? 2 : 3
    } }
  }
  /** `down` slides the wall past. `m2` and `mix` cross over from one mood to the next, a stone at a time. */
  draw(m: Mood, down: number, m2: Mood = m, mix = 0, depth = 6.5, bright = 1): ImageData {
    const lut = (q: Mood) => { let l = this.luts.get(q); if (!l) this.luts.set(q, l = LUT(q, 1)); return l }, A = lut(m), B = lut(m2), WA = wall(m.wall), WB = wall(m2.wall), { out, th, z, fog, lv, w, h } = this, n = down + NZ * 4096, lim = Math.floor(mix * 64)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const Z = Math.floor(z[i]! + n), T = th[i]!, alt = lim > 0 && ((T >> 5) * 37 + (Z >> 4) * 23 & 63) < lim, k = lv[i]!, W = (alt ? WB : WA)[k]!, j = ((Z & NZ - 1) >> k) * (NT >> k) + (T >> k), q = B4[(y & 3) << 2 | x & 3]!
      let D = fog[i]! / depth; D = D > 1 ? 1 : D; const d = D * 15 + q * .9 | 0, g = W.g[j]!; let l = W.l[j]! * bright * 15 / 255 + q * .8 | 0; if (l > 15) l = 15; const ww = (g > 60 ? g : W.w[j]!) * 15 / 255 + q * .7 | 0
      out[i] = (alt ? B : A)[(g > 60 ? 4096 : 0) | (ww > 15 ? 15 : ww) << 8 | l << 4 | (d > 15 ? 15 : d)]!
    }
    return this.im
  }
  /** Lamps in view, so the stage can make them flicker. */
  lamps(max = 40): [number, number, number][] { const { im, w, h } = this, o: [number, number, number][] = [], d = im.data; for (let y = 4; y < h - 4; y += 2) for (let x = 4; x < w - 4; x += 2) { const i = (y * w + x) * 4; if (d[i]! > 225 && d[i + 1]! > 165 && !o.some(q => Math.hypot(q[0] - x, q[1] - y) < 7)) { o.push([x, y, this.fog[y * w + x]!]); if (o.length >= max) return o } } return o }
}
