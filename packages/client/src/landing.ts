// The ground the stage stands on: a broken stone landing part of the way down the shaft, and the things left on it.
import { BLOOM, GLYPHS, hash, hx, LEAVES, mix, noise, pick, Pix, ramp } from './paint.ts'
import type { Col } from './paint.ts'
import type { Solid } from './model.ts'

const WET = ramp('#191b2c', '#262a3e', '#3a4055', '#525a6c', '#6e7480', '#8f8f90', '#b8b0a2'), ROCK = ramp('#10111f', '#1a1c2e', '#282b40', '#3a3f55', '#525a6c'), BRASS = ramp('#3a2a1c', '#6b4a24', '#a8772e', '#e0b04e', '#fff0b0'), TEAL = ramp('#1c4a52', '#2f8f8c', '#7df0d2', '#e0fff2')
export interface Landing { art: Solid; cx: number; /** Where the middle is. */ cy: number; rx: number; ry: number; /** Flames, from the middle: x, y and size. */ fires: [number, number, number][]; /** Letters in the floor, to be lit. */ runes: [number, number, number][] }

const lampPost = (p: Pix, x: number, y: number, h: number) => {
  p.ink = hx('#1c1b2b'); p.rect(x - 5, y - 4, 11, 4, (u, v) => WET[v === 0 ? 5 : u > 7 ? 1 : 3]!); p.rect(x - 3, y - 8, 7, 4, (u, v) => WET[v === 0 ? 5 : u > 4 ? 1 : 3]!)
  p.rect(x - 1, y - h, 3, h - 8, (u, v) => v % 17 === 3 ? BRASS[u ? 1 : 3]! : ROCK[u === 0 ? 4 : u === 1 ? 3 : 1]!); p.rect(x - 5, y - h, 11, 2, u => BRASS[u < 3 ? 3 : u > 8 ? 1 : 2]!)
  p.ink = hx('#4a2f1a'); p.rect(x - 4, y - h - 13, 9, 13, (u, v) => u === 0 || u === 8 || u === 4 && v < 3 ? BRASS[1]! : hx(v > 3 && u > 2 && u < 6 ? '#fff6d0' : '#ffcf6a')); p.ink = hx('#1c1b2b')
  for (let k = 0; k < 5; k++) p.rect(x - 6 + k, y - h - 14 - k, 13 - k * 2, 1, u => ROCK[u < 4 ? 4 : 2]!); p.rect(x, y - h - 21, 1, 3, BRASS[3]!)
}
const monolith = (p: Pix, x: number, y: number, w: number, h: number, s: number, a: number[]) => {
  p.ink = hx('#1b1d2e'); const lean = (k: number) => Math.sin(k * 1.7 + s) * 3
  for (let j = 0; j < h; j++) { const k = j / h, half = (w / 2) * (1 - k * k * .3) * (k > .93 ? 1 - (k - .93) * 6 : 1); for (let i = -half; i < half; i++) { const e = i / half; p.set(x + i + lean(k), y - j, pick(WET, .56 - e * .3 + (noise((x + i) / 5, j / 6, s) - .5) * .34 + k * .12 - (Math.abs(e) > .86 ? .1 : 0) - (hash(i | 0, j, s) > .97 ? .2 : 0))) } }
  a.forEach((g, i) => { const up = h * .84 - i * 13; p.art(Math.round(x + lean(up / h)) - 3, Math.round(y - up), GLYPHS[g]!, { '#': TEAL[i === 1 ? 3 : 2]! }) })
  for (let i = 0; i < w * 1.4; i++) { const q = hash(i, 3, s) * 6.28, r = hash(i, 5, s); p.set(x + Math.cos(q) * w * .62 * r, y + 1 - Math.abs(Math.sin(q)) * 7 * r, LEAVES[2]![2 + Math.floor(hash(i, 7, s) * 3)]!) }
}
const tuft = (p: Pix, x: number, y: number, s: number, bloom = -1) => { p.ink = hx('#182b33'); for (let i = 0; i < 9; i++) { const lean = (hash(i, s, 3) - .5) * 9, h = 4 + hash(i, s, 4) * 7; for (let j = 0; j < h; j++) p.set(x + (i - 4) * .8 + lean * (j / h) ** 2, y - j, LEAVES[i % 2 ? 0 : 2]![Math.min(5, 2 + Math.floor(j / h * 4))]!) } if (bloom >= 0) for (let i = 0; i < 5; i++) { const fx = x - 5 + hash(i, s, 6) * 11, fy = y - 5 - hash(i, s, 8) * 6; p.set(fx, fy, BLOOM[bloom]![1]!); p.set(fx + 1, fy, BLOOM[bloom]![2]!); p.set(fx, fy + 1, BLOOM[bloom]![0]!) } }
const candle = (p: Pix, x: number, y: number, h: number) => { p.ink = hx('#4a3a34'); p.rect(x - 1, y - h, 3, h, (u, v) => hx(v < 1 ? '#fff6e2' : u === 0 ? '#f0e2c0' : u === 1 ? '#d9c79e' : '#a08a6c')); p.set(x - 2, y - h + 2, hx('#e4d8bc')); p.set(x - 2, y - h + 3, hx('#cdbb92')) }

/** `wide` and `deep` are half the landing; `seats` are the marks people stand on, from the middle. */
export function landing(wide: number, deep: number, seats: [number, number][], rich: boolean): Landing {
  const rx = Math.round(wide), ry = Math.round(deep), up = rich ? 104 : 40, down = 118, p = new Pix(rx * 2 + 40, up + ry * 2 + down), cx = rx + 20, cy = up + ry, fires: Landing['fires'] = [], runes: Landing['runes'] = []
  const edge = (a: number) => { const n = noise(a * 5.1 + 40, 2, 9); return 1 - (n > .66 ? (n - .66) * .34 : 0) - (noise(a * 19 + 90, 4, 9) - .5) * .018 }
  // the side of it: two courses of dressed stone, then rock, then nothing
  p.ink = hx('#0c0e1c')
  for (let x = -rx + 1; x < rx; x++) {
    const e = x / rx, a = Math.atan2(Math.sqrt(1 - e * e), e), q = edge(a), y0 = Math.floor(Math.sqrt(Math.max(0, q * q - e * e)) * ry); if (y0 < 1) continue
    const long = 34 + (noise(x / 23, 1, 5) * 66 + noise(x / 6, 2, 5) * 16) * Math.sqrt(1 - e * e * .92)
    for (let j = 0; j < long; j++) { const row = j < 12 ? 0 : 1, off = row * 11, bx = Math.floor((x + off + 900) / 23), seam = j === 11 || j === 25 || j < 26 && (x + off + 900) % 23 === 0, fade = j / long, v = j < 26 ? .62 - e * .16 + (hash(bx, row, 4) - .5) * .2 + (j === 0 || j === 12 ? .16 : 0) - (seam ? .34 : 0) : .58 + (noise(x / 5, j / 9, 6) - .5) * .9 - (noise(x / 13, j / 4, 8) > .62 ? .2 : 0); p.set(cx + x, cy + y0 + j, mix(pick(ROCK, v), hx('#0a0c1a'), Math.min(1, fade ** 1.4 * .95))) }
    if (hash(x, 2, 7) > .93) { const n = 18 + hash(x, 3, 7) * 46; let s = 0; for (let j = 0; j < n; j++) { s += Math.sin(j * .21 + x) * .28; p.set(cx + x + s, cy + y0 + 3 + j, LEAVES[3]![j % 7 === 3 ? 4 : 2]!); if (j % 6 === 2) { p.set(cx + x + s - 1, cy + y0 + 3 + j, LEAVES[3]![4]!); p.set(cx + x + s + 1, cy + y0 + 4 + j, LEAVES[3]![3]!) } } }
  }
  for (let i = 0; i < rx / 34; i++) { const x = Math.round((hash(i, 5, 31) - .5) * rx * 1.5), y0 = Math.sqrt(1 - (x / rx) ** 2) * ry; p.art(cx + x, cy + Math.floor(y0) + 15, GLYPHS[i % 12]!, { '#': TEAL[1]! }) }
  // the top, laid in rings like the square round the fountain
  p.ink = hx('#1b1d2e'); const rings = [0, .2, .33, .41, .63, .69, .9, 1.01], many = [1, 14, 40, 30, 60, 44, 76]
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    const u = x / rx, v = y / ry, d = Math.hypot(u, v), a = Math.atan2(v, u); if (d > edge(a)) continue
    const D = Math.max(0, d + (noise(x / 9, y / 4, 3) - .5) * .006), k = Math.min(6, rings.findIndex(r => D < r) - 1), band = D - rings[k]!, n = many[k]!, t = (a / 6.2832 + 1 + k * .013) * n, across = (t % 1) * 6.2832 * d * rx / n, joint = k > 0 && across < 1.1, gap = k > 0 && band < 1.4 / ry
    let c: Col = pick(WET, .55 - u * .1 - v * .02 + (hash(Math.floor(t), k, 5) - .5) * .2 + (noise(x / 6, y / 3, 4) - .5) * .16 + (k === 5 || k === 2 ? .16 : 0))
    if (gap || joint) c = noise(x / 14, y / 6, 12) > .58 ? LEAVES[2]![hash(x, y, 3) > .5 ? 2 : 1]! : WET[1]!; else if (k > 0 && (band < 2.8 / ry || across < 2.2)) c = mix(c, WET[6]!, .22)
    if (Math.abs(noise(x / 17, y / 7, 21) - .5) < .012 && noise(x / 40, y / 20, 5) > .5) c = WET[0]!
    p.set(cx + x, cy + y, c)
  }
  // a ring of letters round the middle, and a mark under everybody
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.2832 + .05, gx = Math.round(cx + Math.cos(a) * rx * .37), gy = Math.round(cy + Math.sin(a) * ry * .37), g = GLYPHS[i % 12]!.split('/'); g.forEach((row, j) => { if (j % 2) return; for (let q = 0; q < 5; q++) if (row[q] === '#') { p.set(gx + q - 2, gy + (j >> 1) - 2, TEAL[0]!); runes.push([gx + q - 2, gy + (j >> 1) - 2, i]) } }) }
  if (seats.length > 1) for (const [sx, sy] of seats) for (let i = 0; i < 120; i++) { const a = i / 120 * 6.2832; if (i % 10 < 8) p.set(cx + sx + Math.cos(a) * 36, cy + sy + Math.sin(a) * 9, WET[i > 60 ? 6 : 1]!); if (i % 2) p.set(cx + sx + Math.cos(a) * 32, cy + sy + Math.sin(a) * 7.6, WET[1]!) }
  const warm = (x: number, y: number, r: number, k: number) => { for (let j = -r * .4; j <= r * .4; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i / r, j / (r * .4)); if (d < 1) p.glaze(cx + x + i, cy + y + j, hx('#ffb866'), Math.floor((1 - d) * 5 + hash(i | 0, j | 0, 3) * .7) / 5 * k) } }
  if (rich) {
    for (const k of [-1, 1]) warm(Math.round(k * rx * .6), Math.round(-ry * .52) + 2, 92, .42)
    // posts and a hanging chain keep people from the back edge
    const posts: [number, number][] = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI + .34 + i / 8 * (Math.PI - .68); posts.push([Math.cos(a) * rx * .93, Math.sin(a) * ry * .93]) }
    posts.forEach(([x, y], i) => { const n = posts[i + 1]; if (n) for (let q = 0; q <= 40; q++) { const u = q / 40, X = x + (n[0] - x) * u, Y = y + (n[1] - y) * u - 13 + Math.sin(u * Math.PI) * 7; p.ink = hx('#14151f'); p.set(cx + X, cy + Y, q % 4 < 2 ? BRASS[2]! : BRASS[1]!); if (q % 4 === 0) p.set(cx + X, cy + Y + 1, BRASS[1]!) } p.ink = hx('#1b1d2e'); p.rect(Math.round(cx + x) - 3, Math.round(cy + y) - 17, 6, 19, (u, v) => WET[v < 2 ? 6 : v === 4 ? 1 : u < 2 ? 5 : u > 4 ? 2 : 4]!); p.rect(Math.round(cx + x) - 4, Math.round(cy + y) - 18, 8, 2, u => WET[u < 5 ? 6 : 4]!) })
    for (const k of [-1, 1]) { const x = Math.round(k * rx * .6), y = Math.round(-ry * .52); lampPost(p, cx + x, cy + y, 72); fires.push([x, y - 78, 3]) }
    monolith(p, cx - Math.round(rx * .8), cy - Math.round(ry * .3), 24, 82, 3, [0, 4, 7]); monolith(p, cx + Math.round(rx * .82), cy - Math.round(ry * .22), 20, 66, 8, [2, 9])
    for (const [k, y, list] of [[-.7, .44, [[-7, 0, 9], [0, 2, 14], [6, 0, 6], [11, 3, 10], [-2, 5, 5]]], [.7, .42, [[-6, 0, 12], [1, 3, 7], [7, 1, 10]]]] as const) { warm(Math.round(k * rx), Math.round(y * ry) + 3, 40, .5); for (const [a, b, h] of list) { const x = Math.round(k * rx + a), Y = Math.round(y * ry + b); candle(p, cx + x, cy + Y, h); fires.push([x, Y - h - 1, 1]) } }
    for (const [u, v, s, b] of [[-.9, .16, 1, 0], [-.5, -.72, 2, -1], [.46, -.78, 3, 3], [.93, .12, 4, -1], [.86, .34, 5, 1], [-.8, .52, 6, 2], [.2, -.92, 7, -1]] as const) tuft(p, cx + u * rx, cy + v * ry, s, b)
  }
  return { art: p.done(cy), cx, cy, rx, ry, fires, runes }
}

/** A cage with a lamp in it, for hanging in the dark. */
export const cage = (far: boolean) => { const p = new Pix(17, 26); p.ink = hx('#14131f'); p.rect(7, 0, 3, 4, BRASS[1]!); for (let i = 0; i < 5; i++) p.rect(7 - i, 4 + i, 3 + i * 2, 1, u => BRASS[u < 2 + i ? 3 : 1]!); p.ink = hx('#4a2f1a'); p.rect(3, 9, 11, 12, (u, v) => u === 0 || u === 10 || u === 5 && v < 3 || v === 6 && (u < 3 || u > 7) ? BRASS[1]! : hx(u > 2 && u < 8 && v > 3 ? '#fff6d0' : far ? '#e08a3a' : '#ffcf6a')); p.ink = hx('#14131f'); p.rect(2, 21, 13, 2, u => BRASS[u < 5 ? 3 : 1]!); p.rect(6, 23, 5, 2, BRASS[1]!); return p.done(0) }
/** One stretch of a chain, made to be repeated. */
export const links = (big: boolean) => { const p = new Pix(big ? 9 : 5, big ? 18 : 10); p.ink = hx('#0e0f1c'); if (big) { p.oval(4.5, 4.5, 3.4, 4.6, (x, y) => Math.abs(x) < 1.6 && Math.abs(y) < 2.6 ? -1 : ROCK[x < 0 || y < -2 ? 4 : 2]!); p.rect(3, 9, 3, 9, u => ROCK[u ? 2 : 4]!) } else { p.rect(1, 0, 3, 5, (u, v) => u === 1 && v > 0 && v < 4 ? -1 : ROCK[u < 1 ? 4 : 2]!); p.rect(2, 5, 1, 5, ROCK[3]!) } return p.done(0) }
