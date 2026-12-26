// The bar along the bottom. Two enchanted trees grow out of a slab of white stone. The one on the left has bent its
// boughs round a drop of your blood, the one on the right round a drop of your focus. The slab between them is cut with
// sockets for everything you can do, and a vine along its top edge puts out a leaf for every twentieth of a level.
import { paysInBlood } from '@underlight/shared'
import type { Player } from '@underlight/shared'
import { GLYPHS, hx, mix, noise, pick, Pix, ramp } from './paint.ts'
import type { Col } from './paint.ts'
import { disc, make, R } from './sprites.ts'
import type { Ctx } from './sprites.ts'

const { sin, cos, PI, abs, min, max, floor, hypot, atan2, sqrt, round } = Math, one = (v: number) => max(0, min(1, v))
export const ORB = { w: 112, h: 108 }
const CX = 56, CY = 53, RAD = 31
/** White stone: cool in the shade, warm where the light falls. */
export const MARBLE = ramp('#59647c', '#8391a6', '#aab6c6', '#cbd4de', '#e3e8ec', '#f4f5f3', '#ffffff')
interface Kind { bark: Col[]; stem: Col[]; leaf: Col[]; petal: Col[]; heart: string; glow: string; pulse: string; deep: string[] }
const ROSE: Kind = { bark: ramp('#1f1420', '#38222a', '#573633', '#7c503f', '#a87653', '#d3a677', '#f0d3a4'), stem: ramp('#1c1f2c', '#2f3a3a', '#48594a', '#6f8259', '#a7b978'), leaf: ramp('#12302f', '#1d4a40', '#2f6f52', '#55a068', '#9ad68a', '#d8f7b8'), petal: ramp('#4c0a20', '#8c1734', '#cf2d4c', '#ff6673', '#ffc2b8'), heart: '#ffe9a0', glow: '#ff5468', pulse: '#ffb0a8', deep: ['#1d0410', '#4a0719', '#820f29', '#bd1c37', '#ea3f4c', '#ff8a7c', '#ffd9c4'] }
const BELL: Kind = { bark: ramp('#171a30', '#29304c', '#434e6c', '#66758f', '#92a3b4', '#c0cfd6', '#eef6f4'), stem: ramp('#161c34', '#26365a', '#3c5c80', '#5f90a6', '#a6d2d2'), leaf: ramp('#10263f', '#174664', '#23718a', '#45a6ac', '#8fe0cc', '#dafff0'), petal: ramp('#1b2468', '#3149ae', '#4f83ec', '#8dc4ff', '#e6f7ff'), heart: '#fff6c0', glow: '#58a8ff', pulse: '#c4f0ff', deep: ['#060a26', '#0e1c55', '#17388f', '#2463cb', '#3f97f2', '#85d3ff', '#e6fbff'] }
const half = (u: number) => sin(PI * u ** .72) ** .85
/** A leaf from its stalk to its point, bending as it goes. The half towards the light is paler and there is a rib down the middle. */
function leaf(p: Pix, x: number, y: number, a: number, len: number, wide: number, c: Col[], bend = 0) {
  const n = len * 3; for (let i = 0; i <= n; i++) {
    const u = i / n, b = a + bend * u; x += cos(b) / 3; y += sin(b) / 3; const q = max(.6, wide * half(u)), nx = -sin(b), ny = cos(b), up = ny * -.8 + nx * -.5
    for (let k = -q; k <= q; k += .5) { const e = k / q, side = e * (up > 0 ? 1 : -1); p.set(x + nx * k, y + ny * k, abs(k) < .5 && u < .86 ? c[4]! : pick(c, (abs(e) > .84 ? .1 : .46) + side * .24 + (abs(e) < .8 && floor(i / 6 + abs(k)) % 3 === 0 ? -.09 : 0) + u * .1)) }
  }
}
/** An open flower seen from the front. */
function flower(p: Pix, x: number, y: number, r: number, c: Col[], heart: string, n = 5, turn = 0) {
  for (let j = floor(-r); j <= r; j++) for (let i = floor(-r); i <= r; i++) { const d = hypot(i, j), a = atan2(j, i) + turn, w = abs(cos(a * n / 2)), reach = r * (.55 + .5 * w ** .7); if (d > reach) continue; p.set(x + i, y + j, d < r * .24 ? hx(heart) : pick(c, .28 + (d / reach) * .55 - (w < .3 ? .25 : 0) - (i + j) / r * .12)) }
}
/** A stem along a path, thick at the root, twisted like cord. */
function stem(p: Pix, at: (u: number) => [number, number], w0: number, w1: number, c: Col[], thorns = false) {
  const n = 240; for (let i = 0; i <= n; i++) { const u = i / n, [x, y] = at(u), w = w0 + (w1 - w0) * u; for (let j = -w; j <= w; j += .5) for (let k = -w; k <= w; k += .5) { if (j * j + k * k > w * w) continue; p.set(x + k, y + j, pick(c, .52 - (k + j) / max(1, w) * .27 + (sin(u * 60 + k * 1.4) > .55 ? -.16 : 0))) } if (thorns && i % 26 === 13) { const s = i % 52 === 13 ? 1 : -1; for (let q = 0; q < 3; q++) p.set(x + s * (w + q), y - q * .6, c[q === 2 ? 4 : 3]!) } }
}
const around = (side: number, from: number, to: number, r: (u: number) => number) => (u: number): [number, number] => { const a = PI / 2 - side * (from + (to - from) * u); return [CX + cos(a) * r(u), CY + sin(a) * r(u)] }
/** A limb of old wood along a path: rounded, split into long ridges that follow the bend, with knots and pale worn edges. */
function limb(p: Pix, at: (u: number) => [number, number], w0: number, w1: number, c: Col[], seed: number, knots: number[] = []) {
  const n = 420; for (let i = 0; i <= n; i++) {
    const u = i / n, [x, y] = at(u), [x1, y1] = at(u + .004), d = hypot(x1 - x, y1 - y) || 1, nx = -(y1 - y) / d, ny = (x1 - x) / d, lump = (noise(u * 16, seed, 2) - .5) * 1.8, w = max(.6, w0 + (w1 - w0) * u ** .8 + lump * min(1, w0 / 4) * (1 - u))
    for (let k = -w; k <= w; k += .4) {
      const e = k / w, up = (nx * -.62 + ny * -.78) * e, twist = e * 2.6 + u * 5 + noise(u * 22, seed + 4, 3) * 1.1, ridge = abs((twist % 1 + 1) % 1 - .5) * 2, fine = noise(u * 70, k * 1.2 + seed, 6)
      let v = .43 + up * .36 + (ridge - .45) * (w > 2 ? .34 : .12) + (fine - .5) * .16 - (abs(e) > .86 ? .12 : 0)
      for (const q of knots) { const a = hypot((u - q) * 70, k * 1.15); if (a < 3.4) v = a < 1.3 ? .04 : a < 2.3 ? .66 : .2 }
      p.set(x + nx * k, y + ny * k, pick(c, v))
    }
  }
}
/** The two boughs bend out from the foot, close round the drop and cross above it. The light runs along the same line. */
const bough = (s: number) => around(s, .1, s < 0 ? 3.02 : 2.8, u => RAD + 7.2 + sin(u * 8 + (s < 0 ? 0 : 1.4)) * 1.7 - u * 3.4)
/** Where the blossom sits, so that it can be made to breathe. */
const BUDS: [number, number, number][] = [[9, 29, 5], [103, 34, 5], [30, 7, 4.6], [84, 9, 5]]
const bend = (a: [number, number], b: [number, number], c: [number, number]) => (u: number): [number, number] => { const v = 1 - u; return [a[0] * v * v + 2 * b[0] * u * v + c[0] * u * u, a[1] * v * v + 2 * b[1] * u * v + c[1] * u * u] }
function plant(k: Kind, flip: boolean) {
  const p = new Pix(ORB.w, ORB.h), B = k.bark; p.ink = hx('#10101f')
  // the foot is the same stone as the slab
  for (let y = 92; y < 107; y++) { const w = y < 95 ? 25 : y < 100 ? 21 : 27; for (let x = -w; x <= w; x++) { const vein = noise((x + 60) / 7, y / 3 + x / 9, 5); p.set(CX + x, y, pick(MARBLE, .72 - x / w * .22 + (y === 92 || y === 100 ? .25 : 0) - (y === 94 || y === 106 ? .34 : 0) - (vein > .68 ? .16 : 0))) } }
  // twigs behind, each ending in leaf or blossom
  for (const [a, b, c, w] of [[[25, 58], [12, 48], [10, 31], 2], [[88, 60], [101, 50], [102, 36], 2], [[37, 24], [30, 20], [30, 9], 1.7], [[74, 23], [84, 20], [84, 11], 1.7], [[22, 66], [8, 66], [4, 54], 1.5], [[91, 70], [106, 70], [108, 58], 1.5], [[28, 34], [18, 24], [17, 15], 1.2], [[86, 34], [96, 26], [97, 17], 1.2]] as [[number, number], [number, number], [number, number], number][]) limb(p, bend(a, b, c), w, .6, B, a[0])
  for (const [x, y, a, l] of [[10, 40, -2.7, 8], [102, 44, -.4, 8], [4, 55, -1.9, 8], [108, 59, -1.2, 7], [17, 16, -2, 8], [97, 18, -1.1, 8], [6, 62, 2.6, 6], [106, 66, .5, 5], [31, 14, -2.8, 7], [83, 16, -.3, 7]] as const) leaf(p, x, y, a, l, 2.5, k.leaf, .3)
  limb(p, bough(1), 6.4, 1.3, B, 21, [.24, .58]); limb(p, bough(-1), 6.8, 1.3, B, 7, [.4])
  // a younger limb winds over the older ones
  for (const s of [-1, 1]) limb(p, around(s, .5, 2.2, u => RAD + 6 + sin(u * 12 + s) * 5), 1.9, .7, B, 40 + s)
  // the ends curl over like horns
  limb(p, bend([51, 18], [66, 8], [72, 16]), 1.8, .7, B, 61); limb(p, bend([62, 18], [47, 9], [41, 17]), 1.8, .7, B, 62)
  // roots come up over the front and grip the drop, and go down over the stone
  for (const [a, b, c, w, q] of [[[42, 96], [25, 84], [33, 64], 3.8, 1], [[70, 96], [88, 84], [79, 63], 3.8, 2], [[50, 97], [42, 86], [47, 72], 3.1, 3], [[63, 97], [71, 86], [65, 74], 3.1, 4], [[56, 90], [38, 90], [30, 105], 3.4, 5], [[56, 90], [74, 91], [83, 105], 3.4, 6], [[54, 92], [51, 98], [47, 106], 2.6, 7], [[60, 92], [63, 98], [67, 106], 2.6, 8]] as [[number, number], [number, number], [number, number], number, number][]) limb(p, bend(a, b, c), w, .7, B, 70 + q)
  p.oval(56, 90, 9, 5.5, (x, y) => pick(B, .5 - (x + y) / 22 * .3 + (noise(x / 2, y * 1.5, 9) - .5) * .5))
  // moss in the joints
  const moss = k.leaf; for (const [x, y, w] of [[48, 87, 6], [31, 80, 4], [80, 78, 4], [21, 52, 3], [90, 46, 3]] as const) for (let i = 0; i < w * 5; i++) { const X = x + (noise(i * 1.7, x, 3) - .5) * w * 2.6, Y = y + (noise(i * 2.3, y, 4) - .5) * w * 1.3; if (p.has(X, Y)) p.set(X, Y, moss[2 + i % 3]!) }
  for (const [i, [x, y, r]] of BUDS.entries()) flower(p, x, y, r, k.petal, k.heart, i & 1 ? 6 : 5, i * .7)
  const cv = p.done(0); return flip ? make(ORB.w, ORB.h, c => { c.translate(ORB.w, 0); c.scale(-1, 1); c.drawImage(cv, 0, 0) }) : cv
}
const ink = (h: string) => (0xff000000 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** The two plants. Drawn a few times a second on two small canvases beside the slab. */
export class Lights {
  left: HTMLCanvasElement; right: HTMLCanvasElement; private rose = plant(ROSE, false); private bell = plant(BELL, true); private thorn: HTMLCanvasElement | null = null; private wait = 0; private life = 1; private lost = 1; private focus = 1; private shell = 0; private im = new ImageData(ORB.w, ORB.h)
  constructor(l: HTMLCanvasElement, r: HTMLCanvasElement) { this.left = l; this.right = r }
  draw(p: Player, t: number) {
    if (t - this.wait < 1 / 24 && t > this.wait) return; const dt = min(.1, t - this.wait), to = (a: number, b: number, k: number) => a + (b - a) * min(1, dt * k), blood = paysInBlood(p); this.wait = t
    this.life = to(this.life, one(p.hp / p.s.maxHp), 14); this.lost = max(this.life, to(this.lost, this.life, 2.6)); this.focus = to(this.focus, one(blood ? p.blood / 100 : p.focus / p.s.maxFocus), 12); this.shell = to(this.shell, one(p.barrier / p.s.maxHp), 9)
    const low = this.life < .3 && !p.dead, still = matchMedia('(prefers-reduced-motion:reduce)').matches ? 2 : t
    this.orb(this.left, this.rose, ROSE, this.life, this.lost, still, false, low, this.shell)
    this.orb(this.right, blood ? this.thorn ??= plant(ROSE, true) : this.bell, blood ? ROSE : BELL, this.focus, this.focus, still, true, false, 0)
  }
  private orb(cv: HTMLCanvasElement, frame: HTMLCanvasElement, k: Kind, full: number, was: number, t: number, flip: boolean, low: boolean, shell: number) {
    const c = cv.getContext('2d')!, d = new Uint32Array(this.im.data.buffer), W = ORB.w, C = k.deep.map(ink), sheen = ink('#ffffff'), pale = ink('#ffe6d6'), level = CY + RAD - full * RAD * 2, old = CY + RAD - was * RAD * 2, beat = low ? .5 + .5 * sin(t * 7) : 0, cx = flip ? W - CX : CX; d.fill(0)
    for (let y = -RAD; y <= RAD; y++) for (let x = -RAD; x <= RAD; x++) {
      const rr = (x * x + y * y) / (RAD * RAD); if (rr > 1) continue; const X = cx + x, Y = CY + y, z = sqrt(1 - rr), wave = sin(x * .2 + t * 2.1) * 1.3 + sin(x * .11 - t * 1.5) * 1.1, s = level + wave, dith = B4[(Y & 3) * 4 + (X & 3)]! / 16 - .5; let v: number
      if (Y >= s && full > .004) {
        // slow coils inside, wound tighter towards the middle, with the light coming up from underneath
        const a = atan2(y, x), r = sqrt(rr), coil = sin(a * 2 + r * 7 - t * 1.1 + noise(x / 9 + 9, y / 9 + t * .35, 3) * 5), fine = noise(x / 5 + t * .5, y / 5 - t * .7, 7), lit = 1.5 + z * 1.5 + coil * .85 * z + (fine - .5) * 1.6 + max(0, y / RAD) * z * 1.1 + beat * .8
        v = Y - s < 1.3 ? C[6]! : Y - s < 2.6 ? C[5]! : C[max(0, min(5, floor(lit + dith * .9)))]!
      } else if (Y >= old + wave) v = pale; else v = C[z < .42 ? 1 : noise(x / 8 + t * .2, y / 8, 4) + dith * .3 > .62 ? 1 : 0]!
      if (rr > .93 && Y < s) v = C[2]!
      d[Y * W + X] = v
    }
    // the shine on the skin of the drop
    for (let y = -RAD; y < 0; y++) for (let x = -RAD; x < 0; x++) { const a = hypot(x + 13, (y + 17) * 1.35); if (a < 4.6) d[(CY + y) * W + cx + x] = sheen; else if (a < 6.6 && (x + y & 1)) d[(CY + y) * W + cx + x] = C[6]! }
    for (let i = 0; i < 16; i++) { const a = .35 + i * .045; d[round(CY + sin(a) * (RAD - 4)) * W + round(cx + cos(a) * (RAD - 4))] = C[6]! }
    c.clearRect(0, 0, W, ORB.h); c.putImageData(this.im, 0, 0)
    for (let i = 0; i < 9; i++) { const u = (t * (.12 + i % 3 * .05) + i * .37) % 1, x = sin(i * 2.7 + t * .8) * RAD * .62, y = RAD * .85 - u * RAD * 1.75; if (CY + y < level + 3 || hypot(x, y) > RAD - 3) continue; c.globalAlpha = sin(u * PI); const q = i % 3 ? 1 : 2; R(c, cx + x, CY + y, q, q, k.pulse); if (flip && i % 3 === 0) { R(c, cx + x - 2, CY + y, 6, 1, '#ffffff'); R(c, cx + x, CY + y - 2, 1, 6, '#ffffff') } } c.globalAlpha = 1
    // a barrier is a skin of gold light, closing round the drop as it grows
    if (shell > .01) for (let i = 0; i < 200; i++) { const u = i / 200; if (u > max(.12, shell)) break; for (const s of [-1, 1]) { const a = PI / 2 + s * u * PI; R(c, cx + cos(a) * (RAD + 1) - 1, CY + sin(a) * (RAD + 1) - 1, 3, 3, (i + floor(t * 40)) % 40 < 6 ? '#ffffff' : '#ffe08a') } }
    c.drawImage(frame, 0, 0)
    // light runs through the wood and the blossom breathes with it
    c.globalCompositeOperation = 'lighter'
    for (const s of [-1, 1]) for (let n = 0; n < 2; n++) { const u = (t * .24 + n * .5 + (s > 0 ? .25 : 0)) % 1; for (let j = 0; j < 9; j++) { const q = u - j * .012; if (q < 0) break; const [x, y] = bough(s)(q); c.globalAlpha = (1 - j / 9) * .8 * min(1, (1 - u) * 5); R(c, (flip ? W - x : x) - 1, y - 1, 2, 2, k.pulse) } }
    for (const [i, [x, y, r]] of BUDS.entries()) { const X = flip ? W - x : x; c.globalAlpha = .13 + .09 * sin(t * 1.7 + i * 1.6) + beat * .2; disc(c, X, y, r + 4, r + 4, k.glow); disc(c, X, y, r, r, k.glow) }
    c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 10; i++) { const u = (t * (.09 + i % 4 * .02) + i * .291) % 1, b = BUDS[i % 4]!, x = (flip ? W - b[0] : b[0]) + sin(t * .9 + i * 2) * 4 + (i - 5) * .8, y = b[1] - u * 26; if (y < 1) continue; c.globalAlpha = sin(u * PI) * .9; R(c, x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, i % 2 ? k.heart : k.pulse) }
    c.globalAlpha = 1
  }
}

// ---------------------------------------------------------------- the slab
const url = (c: HTMLCanvasElement) => `url(${c.toDataURL()})`
/** Polished white stone with veins of grey and a few threads of gold, long enough that nobody sees it repeat. */
const marble = (w: number, h: number, seed: number) => make(w, h, c => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const wrap = min(1, (w - x) / 30), X = x * wrap + 0, a = noise(X / 26, y / 13, seed), b = noise(X / 9 + a * 3, y / 7 - a * 2, seed + 1), v = abs(noise((X + y * .8) / 24 + b * .7, (y - X * .16) / 15, seed + 2) - .5), g = abs(noise((X - y) / 34 + b * .5, (y + X * .2) / 22, seed + 3) - .5)
  R(c, x, y, 1, 1, g < .012 ? '#e2bf6a' : g < .022 ? '#efdba8' : '#' + (pick(MARBLE, .73 + (a - .5) * .22 + (b - .5) * .1 - (v < .018 ? .3 : v < .045 ? .14 : 0) - y / h * .1)).toString(16).padStart(6, '0'))
} })
/** A cut edge for the slab: bright on top, shaded below, with a thin gold inlay and the corners taken off. */
const edge = () => make(48, 48, c => { for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const ex = min(x, 47 - x), ey = min(y, 47 - y), e = min(ex, ey, (ex + ey - 5) * .72); if (e < 0 || e >= 12) continue; const lit = x + y < 47, put = (col: string) => R(c, x, y, 1, 1, col); if (e < 1) put('#10101f'); else if (e < 2) put(lit ? '#ffffff' : '#7e8ba2'); else if (e < 4) put(lit ? '#eef1f3' : '#9aa7ba'); else if (e < 5) put(lit ? '#8d99ae' : '#f4f5f3'); else if (e >= 6 && e < 7) put(lit ? '#d9b25a' : '#f1d68e') } })
/** The same stone, darkened in the middle, as a frame for every other panel. */
const surround = () => make(48, 48, c => { const m = marble(48, 48, 11); c.drawImage(m, 0, 0); c.clearRect(9, 9, 30, 30); for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const e = min(x, y, 47 - x, 47 - y), lit = x + y < 47; if (e > 8) continue; if (e === 0 || e === 8) R(c, x, y, 1, 1, '#10101f'); else if (e === 1) R(c, x, y, 1, 1, lit ? '#ffffff' : '#7e8ba2'); else if (e === 7) R(c, x, y, 1, 1, lit ? '#7e8ba2' : '#eef1f3'); else if (e === 5) R(c, x, y, 1, 1, '#d9b25a') }
  const p = new Pix(48, 48); p.ink = hx('#10101f'); for (const [x, y, sx, sy] of [[7, 7, 1, 1], [40, 7, -1, 1], [7, 40, 1, -1], [40, 40, -1, -1]] as const) { leaf(p, x, y, atan2(sy * .12, sx), 9, 2.2, ROSE.leaf); leaf(p, x, y, atan2(sy, sx * .12), 9, 2.2, ROSE.leaf); flower(p, x, y, 4.6, y < 20 ? BELL.petal : ROSE.petal, '#ffe9a0', 5, x) } c.drawImage(p.done(0), 0, 0) })
const sprig = (k: Kind, flip: boolean) => { const p = new Pix(46, 34); p.ink = hx('#10101f'); stem(p, u => [2 + u * 36, 30 - sin(u * 2.4) * 9 + sin(u * 9) * 2], 1.7, .7, k.stem); for (const [x, y, a, l, b] of [[7, 26, -1.9, 10, .5], [13, 22, .5, 8, .4], [18, 21, -1.2, 10, .6], [25, 22, .7, 8, -.4], [30, 22, -.9, 9, .7], [38, 25, .2, 7, .5]] as const) leaf(p, x, y, a, l, 2.6, k.leaf, b); flower(p, 12, 13, 5, k.petal, k.heart); flower(p, 33, 12, 3.6, k.petal, k.heart, 5, 1); const s = p.done(0); return flip ? make(46, 34, c => { c.translate(46, 0); c.scale(-1, 1); c.drawImage(s, 0, 0) }) : s }
/** One leaf of the vine that counts experience: asleep, and alight. */
const bud = (on: boolean) => { const p = new Pix(9, 10); p.ink = hx('#10101f'); leaf(p, 2, 9, -.95, 9, 2.7, on ? ramp('#6b8f2c', '#a8d048', '#d8f06a', '#f4ff9c', '#ffffff') : ramp('#22323a', '#30474a', '#40605a', '#4d7265', '#5f8874')); return p.done(0) }
const twine = () => make(64, 5, c => { for (let x = 0; x < 64; x++) { const y = round(2 + sin(x / 64 * PI * 4)); R(c, x, y - 1, 1, 3, '#10101f'); R(c, x, y, 1, 1, '#7fa868') } })
const badge = () => { const p = new Pix(28, 28); p.ink = hx('#10101f'); for (let i = 0; i < 4; i++) leaf(p, 14 + cos(i * 1.571 + .785) * 8, 14 + sin(i * 1.571 + .785) * 8, i * 1.571 + .785, 7, 2.4, ROSE.leaf); flower(p, 14, 14, 12, ramp('#8391a6', '#cbd4de', '#eef1f3', '#ffffff', '#ffffff'), '#24303a', 8); p.oval(14, 14, 7.4, 7.4, (x, y) => hypot(x, y) > 6 ? hx('#d9b25a') : hx('#1d3a3a')); return p.done(0) }
/** A socket sunk into the slab, for a skill to sit in. */
const socket = () => make(30, 30, c => { for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) { const ex = min(x, 29 - x), ey = min(y, 29 - y), e = min(ex, ey, ex + ey - 2), lit = x + y < 29; if (e < 0 || e > 2) continue; R(c, x, y, 1, 1, e === 0 ? lit ? '#8391a6' : '#ffffff' : e === 1 ? '#c99f45' : '#10101f') } })
/** Letters cut along the foot of the slab, with light in them. */
const runes = () => make(200, 9, c => { for (let i = 0; i < 20; i++) GLYPHS[i * 7 % 12]!.split('/').forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] === '#') { R(c, i * 10 + x + 1, y + 1, 1, 1, '#ffffff'); R(c, i * 10 + x, y, 1, 1, '#127f9c') } }) })
export function dressGarden(): void {
  const s = document.documentElement.style, set = (k: string, c: HTMLCanvasElement) => s.setProperty(k, url(c))
  set('--slab', marble(340, 52, 3)); set('--edge', edge()); set('--frame', surround()); set('--sprig-l', sprig(ROSE, false)); set('--sprig-r', sprig(BELL, true)); set('--bud', bud(false)); set('--bud-on', bud(true)); set('--twine', twine()); set('--runes', runes()); set('--badge', badge()); set('--socket', socket()); set('--tile', marble(30, 30, 8))
}
