// The Great Fountain, which is also the way down. Dark water turns in a carved basin; four stone horns lean in over it;
// and in the air between them hangs a ball of bright yellow light. It has no surface, only a glow that turns and spreads outward for ever.
import { GLYPHS, hash, hx, noise, pick, Pix, ramp, STONE } from './paint.ts'
import type { Ctx } from './sprites.ts'
import { make } from './sprites.ts'
import type { Solid } from './model.ts'

const CX = 80, CY = 104, HIGH = 58, DEEP = ramp('#0b0d1e', '#101a30', '#123044', '#175058', '#24807c', '#4fc2ae', '#a8f5dd')
const once = <V>(f: () => V) => { let v: V | undefined; return () => (v ??= f()) }
/** Stone that has been touched by it for a very long time. */
const PALE = ramp('#2b2f40', '#414a5c', '#5f6b78', '#7f8b90', '#a2aba6', '#c8cbbb')
function horn(p: Pix, x0: number, y0: number, x1: number, y1: number, w: number, side: number) {
  p.ink = hx('#262a3c'); const n = 110
  for (let i = 0; i <= n; i++) {
    const u = i / n, b = Math.sin(u * 1.9) * 13 * side, x = x0 + (x1 - x0) * u * u + b, y = y0 + (y1 - y0) * u, q = Math.max(1, w * (1 - u * u * .82))
    for (let k = -q; k < q; k++) { const e = (k + .5) / q, vein = Math.abs(e - .1) < .16 && u > .12 && u < .93; p.set(x + k, y, vein ? hx(Math.floor(u * 20) % 3 ? '#4fc2ae' : '#c8f8e6') : pick(PALE, .62 - e * .42 + (hash(Math.floor(u * 26), 1, 7) - .5) * .16 - (Math.floor(u * 52) % 9 === 0 ? .22 : 0) - (u < .06 ? .15 : 0))) }
  }
}
/** Everything that does not move. */
export const basin = once((): Solid => {
  const p = new Pix(CX * 2, CY + 48), inside = (x: number, y: number, rx: number, ry: number) => (x / rx) ** 2 + (y / ry) ** 2 <= 1
  for (const k of [-1, 1]) horn(p, CX + k * 38, CY - 30, CX + k * 17, CY - 88, 4.4, k)
  // two shallow steps all round, then the wall, then the rim
  p.ink = hx('#2c2c3c')
  for (const [rx, ry, dy, h, lift] of [[66, 41, 3, 3, 0], [61.5, 38, 0, 3, .08]] as const) { p.oval(CX, CY + dy + h, rx, ry, () => STONE[1]!); p.oval(CX, CY + dy, rx, ry, (x, y) => { const a = Math.atan2(y / ry, x / rx) / 6.283 * 40 + 40; return a % 1 < .1 ? STONE[2]! : pick(STONE, .56 + lift - (x / rx) * .12 + (hash(Math.floor(a), rx, 3) - .5) * .16) }) }
  const top = CY - 12
  for (let x = -57; x <= 57; x++) { const e = Math.sqrt(1 - (x / 57.5) ** 2) * 35; for (let j = 0; j < 13; j++) { const a = Math.asin(x / 57.5) * 7 + 40, row = j > 6 ? 1 : 0, f = (a + row * .5) % 1; p.set(CX + x, top + e + j, j < 2 ? STONE[1]! : f < .09 || j === 7 ? STONE[1]! : pick(STONE, .56 - x / 57 * .26 + (hash(Math.floor(a + row * .5), row, 5) - .5) * .18 - j / 13 * .1)) } }
  p.oval(CX, top, 57.5, 35, (x, y) => { const a = Math.atan2(y / 35, x / 57.5) / 6.283 * 34 + 34, d = Math.hypot(x / 57.5, y / 35); return a % 1 < .08 ? STONE[2]! : d > .965 ? STONE[y + x * .4 < 8 ? 6 : 5]! : d < .83 ? STONE[y < 0 ? 3 : 6]! : pick(STONE, .78 - x / 57 * .12 + (hash(Math.floor(a), 2, 5) - .5) * .16) })
  // letters cut into the rim
  p.oval(CX, top, 45.5, 26, (x, y) => inside(x, y - 9, 45.5, 26) ? DEEP[1]! : pick([STONE[0]!, hx('#2a3a49'), hx('#2d5560')], (y + 26) / 16 - (Math.floor(Math.asin(Math.max(-1, Math.min(1, x / 45.5))) * 8 + 40.5) & 1) * .12))
  // the way in: the rim is cut at the front, and steps go down under the water
  for (let y = 0; y < 42; y++) for (let x = -14; x <= 14; x++) {
    const Y = CY + 41 - y, s = Math.floor(y / 5), j = y % 5; if (y > 22 && !inside(x, Y - top - 9, 45.5, 26)) { if (y > 27) continue } if (y > 31) continue
    p.set(CX + x, Y, j === 4 ? pick(DEEP, .1 + s * .03) : s === 0 ? pick(STONE, .72 - x / 60 + (hash(x >> 3, s, 4) - .5) * .1) : pick([STONE[5]!, STONE[4]!, hx('#5d7f80'), hx('#357a79'), hx('#1f5c62'), hx('#143c4a')], (s + (hash(x >> 2, s, 4) - .5) * .5) / 6))
  }
  for (const k of [-1, 1]) { const x = CX + k * 18; p.ink = hx('#2c2c3c'); p.rect(x - 5, CY + 2, 10, 35, (u, v) => STONE[v < 2 ? 6 : v > 31 ? 4 : v === 6 || v === 29 ? 2 : u < 3 ? 5 : u > 7 ? 2 : 4]!); p.rect(x - 6, CY + 34, 12, 4, (u, v) => STONE[v === 0 ? 6 : u > 8 ? 2 : 4]!); p.oval(x, CY - 1, 5, 4.6, (u, v) => pick(PALE, .7 - (u + v) / 12)); p.art(x - 2, CY + 13, GLYPHS[k < 0 ? 0 : 4]!, { '#': hx('#7df0d2') }) }
  for (const k of [-1, 1]) horn(p, CX + k * 53, CY + 6, CX + k * 24, CY - 66, 6.4, k)
  return p.done(CY)
})
const rim = once(() => make(CX * 2, CY + 48, c => { c.fillStyle = '#ffdf8a'; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + .12; if (Math.abs(a - 1.571) < .42) continue; const g = GLYPHS[i % 12]!.split('/'), X = Math.round(CX + Math.cos(a) * 51.5), Y = Math.round(CY - 12 + Math.sin(a) * 30.4); g.forEach((row, j) => { if (j % 2) return; for (let k = 0; k < 5; k++) if (row[k] === '#') c.fillRect(X + k - 2, Y + (j >> 1) - 2, 1, 1) }) } }))

// The two moving sheets are worked out a pixel at a time into small buffers. What each pixel needs to know about where it
// is never changes, so it is looked up; only the turn of the wheel is new each frame.
const SIN = Float32Array.from({ length: 1024 }, (_, i) => Math.sin(i / 1024 * Math.PI * 2)), B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const rgba = (c: number, a: number) => (a << 24 | (c & 255) << 16 | (c & 0xff00) | c >> 16) >>> 0
interface Sheet { w: number; h: number; cv: HTMLCanvasElement; c: Ctx; im: ImageData; out: Uint32Array; ph: Uint16Array; p2: Uint16Array; k: Float32Array }
function sheet(rx: number, ry: number, arms: number, wind: number, much: (r: number) => number): Sheet {
  const w = rx * 2, h = ry * 2, cv = make(w, h, () => {}), c = cv.getContext('2d')!, im = c.createImageData(w, h), s = { w, h, cv, c, im, out: new Uint32Array(im.data.buffer), ph: new Uint16Array(w * h), p2: new Uint16Array(w * h), k: new Float32Array(w * h) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (x + .5 - rx) / rx, b = (y + .5 - ry) / ry, r = Math.hypot(a, b), an = Math.atan2(b, a) / 6.2832, i = y * w + x, l = Math.log(Math.max(.04, r)); s.ph[i] = Math.floor((an * arms - l * wind + 40) * 1024) & 1023; s.p2[i] = Math.floor((an * (arms * 2 + 1) - l * wind * 2.1 + 40 + (noise(x / 9, y / 5, 3) - .5) * .5) * 1024) & 1023; s.k[i] = r >= 1 ? 0 : much(r) }
  return s
}
const disk = once(() => sheet(84, 34, 3, .95, r => r < .13 ? 0 : Math.pow(1 - r, .75) * Math.min(1, (r - .13) * 7) * 1.25)), pool = once(() => sheet(45, 26, 4, -.8, r => 1 - r * .55))
const ARMS = [[0xc99a2a, 0], [0xc99a2a, 55], [0xe8bd3c, 100], [0xffd94e, 155], [0xffeb86, 210], [0xfffbe0, 250]].map(([c, a]) => rgba(c!, a!)); ARMS[0] = 0
const WATER = DEEP.map(c => rgba(c, 255))
function turnDisk(t: number) { const s = disk(), { w, h, out, ph, p2, k } = s, a = Math.floor(t * 300) & 1023, b = Math.floor(t * 470) & 1023; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const m = k[i]!; if (!m) continue; const v = SIN[(ph[i]! - a) & 1023]!, q = SIN[(p2[i]! - b) & 1023]!; const l = m * (Math.max(0, v) ** 2 * .8 + Math.max(0, q) * .3 + .02) * 6 + B4[(y & 3) * 4 + (x & 3)]! / 20 - .5; out[i] = l < 1 ? 0 : ARMS[l > 5 ? 5 : l | 0]! } s.c.putImageData(s.im, 0, 0); return s }
function turnPool(t: number) { const s = pool(), { w, h, out, ph, p2, k } = s, a = Math.floor(t * 210) & 1023, b = Math.floor(t * 330) & 1023; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const m = k[i]!; if (!m) continue; const l = (m - .43) * 7.8 + SIN[(ph[i]! + a) & 1023]! * 1.1 + SIN[(p2[i]! + b) & 1023]! * .5 + B4[(y & 3) * 4 + (x & 3)]! / 24; out[i] = WATER[l < 0 ? 0 : l > 6 ? 6 : l | 0]! } s.c.putImageData(s.im, 0, 0); return s }
const BALL = 17, BALLS = [0xffd84a, 0xffe25e, 0xffec80, 0xfff4a8, 0xfffbd6, 0xffffff].map(c => rgba(c, 255)), ball = once(() => sheet(BALL, BALL, 1, 0, () => 1))
function turnBall(t: number) { const s = ball(), { out } = s; for (let y = 0, i = 0; y < BALL * 2; y++) for (let x = 0; x < BALL * 2; x++, i++) { const a = (x + .5 - BALL) / BALL, b = (y + .5 - BALL) / BALL, d = a * a + b * b; if (d > 1) { out[i] = 0; continue } const z = Math.sqrt(1 - d), lon = a * (1.7 - z * .7), f = SIN[Math.floor(lon * 430 + b * 520 + SIN[Math.floor(b * 300 + t * 160) & 1023]! * 120 - t * 420) & 1023]!;     // brightest in the middle, melting to yellow at the edge, with one soft band of light going round
    const l = z * 5.1 + f * .32 + B4[(y & 3) * 4 + (x & 3)]! / 24; out[i] = BALLS[l < 0 ? 0 : l > 5 ? 5 : l | 0]! } s.c.putImageData(s.im, 0, 0); return s }

const R = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h) }
/** Light on the paving: three wide arms, meant to be drawn turning and added on. */
export const floorLight = once(() => make(400, 400, c => { const im = c.createImageData(400, 400), o = new Uint32Array(im.data.buffer); for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) { const a = (x - 200) / 200, b = (y - 200) / 200, r = Math.hypot(a, b); if (r > 1 || r < .2) continue; const v = Math.sin(Math.atan2(b, a) * 3 - Math.log(r) * 5.4), l = Math.pow(1 - r, 1.1) * (.35 + Math.max(0, v) ** 1.5 * 1.1) * 5 + B4[(y & 3) * 4 + (x & 3)]! / 16 - .5; if (l >= 1) o[y * 400 + x] = rgba(r < .5 ? 0xffe47a : 0xf2cf62, Math.min(5, Math.floor(l)) * 34) } c.putImageData(im, 0, 0) }))

/** The moving parts, over the basin. (X, Y) is the middle of the water on screen. `still` holds the wheel for people who asked for less motion. */
export function drawFountain(c: Ctx, X: number, Y: number, time: number, still: boolean) {
  X = Math.round(X); Y = Math.round(Y); const t = still ? 3.1 : time, bob = still ? 0 : Math.sin(t * 1.1) * 2.4, OY = Y - HIGH + Math.round(bob), S = Math.sin, C = Math.cos
  // water, seen only inside the basin and behind the steps
  const w = turnPool(t); c.save(); c.beginPath(); c.ellipse(X, Y - 12, 45, 25.6, 0, 0, 7); c.clip(); c.beginPath(); c.rect(X - 46, Y - 40, 92, 52); c.clip(); c.drawImage(w.cv, X - 45, Y - 29); c.restore()
  c.globalAlpha = still ? .7 : .55 + S(t * 1.7) * .3; c.drawImage(rim(), X - CX, Y - CY); c.globalAlpha = 1
  // the sun on the water
  c.save(); c.beginPath(); c.ellipse(X, Y - 12, 44, 25, 0, 0, 7); c.clip(); c.beginPath(); c.rect(X - 46, Y - 40, 92, 51); c.clip(); c.globalCompositeOperation = 'lighter'; for (let j = -16; j < 14; j++) { const n = (1 - Math.abs(j) / 18) * 15 + S(j * 1.9 + t * 2.6) * 4; if (n < 2 || (j & 1)) continue; c.globalAlpha = .5; R(c, X - n + S(j + t * 1.8) * 2, Y - 12 + j, n * 2, 1, '#ffe05a') } c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  // threads of light climbing out of the water
  for (let k = 0; k < 5; k++) for (let i = 0; i < 60; i++) { const u = (i / 60 + (still ? 0 : t * .22)) % 1, a = k * 1.2566 + u * 5.2 + t * 1.3, r = 25 * Math.pow(1 - u, 1.6) + 4, x = X + C(a) * r, y = Y - 6 - u * (HIGH - 12) + S(a) * r * .42; if (S(a) > .2 && u > .8) continue; c.globalAlpha = S(a) < 0 ? .5 : .95; R(c, x, y, u < .3 ? 2 : 1, 2, u > .7 ? '#fff6d0' : u < .22 ? '#8fe6cf' : i % 3 ? '#ffe05a' : '#fff0a0') }
  c.globalAlpha = 1
  const d = turnDisk(t), b = turnBall(t), front = OY - 34 + 34
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = .9; c.drawImage(d.cv, 0, 0, 168, 34, X - 84, OY - 34, 168, 34); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  strands(c, X, OY, t, false)
  c.globalCompositeOperation = 'lighter'; rays(c, X, OY, t); const br = S(t * 1.5) * 1.2; c.fillStyle = '#ffe254'; for (const [r0, q] of [[56, .05], [46, .06], [37, .08], [30, .11], [25, .16], [21, .26], [19, .4]] as const) { c.globalAlpha = q; c.beginPath(); c.arc(X, OY, r0 + br, 0, 7); c.fill() } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  c.drawImage(b.cv, X - BALL, OY - BALL)
  c.globalCompositeOperation = 'lighter'; c.drawImage(d.cv, 0, 34, 168, 34, X - 84, front, 168, 34); c.globalCompositeOperation = 'source-over'
  strands(c, X, OY, t, true)
}
/** Long soft sunbeams, turning slowly. */
function rays(c: Ctx, X: number, Y: number, t: number) {
  for (let k = 0; k < 12; k++) {
    const a = k * .5236 + t * .12, long = k & 1 ? 46 : 68, r = long + Math.sin(t * 1.3 + k * 2.1) * 7, w = k & 1 ? .07 : .1
    c.fillStyle = k & 1 ? '#ffe070' : '#fff0a0'; for (const [q, al] of [[1, .1], [.72, .13]] as const) { c.globalAlpha = al; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a - w) * r * q, Y + Math.sin(a - w) * r * q); c.lineTo(X + Math.cos(a + w) * r * q, Y + Math.sin(a + w) * r * q); c.fill() }
  }
}
/** Ribbons that leave the light, wind outward and sink to the paving, and the motes that come loose from them. */
function strands(c: Ctx, X: number, Y: number, t: number, near: boolean) {
  const S = Math.sin, C = Math.cos
  for (let k = 0; k < 6; k++) for (let i = 0; i < 34; i++) {
    const u = i / 34, a = k * 1.0472 + t * .9 - u * 3.9, s = S(a); if ((s > 0) !== near) continue
    const r = 14 + Math.pow(u, 1.25) * 88, x = X + C(a) * r, y = Y + s * r * .42 + S(u * 5 + t * 1.6 + k * 2) * 7 * u - S(u * 3.1) * 15 * (k & 1 ? 1 : -.5) + u * u * 24, f = (u * 3 - t * 1.4 + k * .37) % 1, n = u < .35 ? 3 : u < .7 ? 2 : 1
    c.globalAlpha = (1 - u) * (near ? .95 : .6); R(c, x, y, n, n, (f < 0 ? f + 1 : f) > .72 ? '#fffbe6' : k % 3 === 2 ? '#ffd23e' : k % 3 ? '#ffee90' : '#ffe15a')
  }
  for (let i = 0; i < 46; i++) {
    const u = (t * (.11 + (i % 5) * .014) + i * .618) % 1, a = i * 2.4 + t * .5 - u * 2.4, s = S(a); if ((s > 0) !== near) continue
    const r = 16 + u * (84 + (i % 4) * 16), x = X + C(a) * r, y = Y + s * r * .5 + u * u * (HIGH - 6) - S(u * 3.14) * (8 + i % 3 * 7); c.globalAlpha = Math.min(1, (1 - u) * 2.2, u * 8) * (near ? 1 : .6)
    const n = i % 7 === 0 ? 2 : 1; R(c, x, y, n, n, i % 7 === 0 ? '#fffbe6' : i % 3 === 0 ? '#ffe9a8' : i % 3 === 1 ? '#ffe05a' : '#ffd23e'); if (i % 9 === 0) { R(c, x - 2, y, 5, 1, '#fff0b8'); R(c, x, y - 2, 1, 5, '#fff0b8') }
  }
  c.globalAlpha = 1
}
