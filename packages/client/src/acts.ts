// What people do while they wait on the landing. Each act is a few held poses with time between them, and a small show of
// light or smoke worked out from the time alone, so it can start, stop or be drawn twice without anything going missing.
import type { ClassId } from '@underlight/shared'
import { REST } from './rig.ts'
import type { Pose } from './rig.ts'
import type { Ctx } from './sprites.ts'

type Key = [number, Partial<Pose>]
/** Hands and head in stage pixels, and the ground they stand on. */
export interface Spots { l: [number, number]; r: [number, number]; h: [number, number]; x: number; y: number; /** 1, or -1 when the figure faces left. */ f: number }
export interface Act { long: number; keys: Key[]; /** Drawn over the figure. */ fx?: (c: Ctx, t: number, s: Spots) => void }

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, ease = (k: number) => k * k * (3 - 2 * k), clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
/** The pose part of the way through a list of poses. What a pose does not mention stays as it was. */
export function at(keys: Key[], t: number): Pose {
  const out: Pose = { ...REST }; let before = 0
  for (const [when, to] of keys) { const k = t >= when ? 1 : t <= before ? 0 : ease((t - before) / (when - before)); if (k > 0) for (const n in to) { const q = n as keyof Pose; out[q] += (to[q]! - out[q]) * k } if (t < when) break; before = when }
  return out
}
const put = (c: Ctx, x: number, y: number, n: number, col: string, a = 1) => { if (a <= 0) return; c.globalAlpha = a > 1 ? 1 : a; c.fillStyle = col; c.fillRect(Math.round(x - n / 2), Math.round(y - n / 2), n, n) }
const ringOf = (c: Ctx, x: number, y: number, r: number, flat: number, col: string, a: number, n = 1) => { const m = Math.max(8, Math.floor(r * 3)); for (let i = 0; i < m; i++) { const q = i / m * TAU; put(c, x + C(q) * r, y + S(q) * r * flat, n, col, a) } }
/** Dust thrown out along the ground, for a landing or a planted shield. */
export function dust(c: Ctx, x: number, y: number, k: number, much = 1) { if (k <= 0 || k >= 1) return; for (let i = 0; i < 26 * much; i++) { const a = i * 2.4, far = (10 + i % 7 * 5) * much * (1 - (1 - k) ** 3); put(c, x + C(a) * (14 + far), y + S(a) * (3 + far * .22) - k * (i % 5) * 3, k < .4 && i % 3 === 0 ? 3 : 2, i % 4 ? '#8b867e' : '#c2b7a6', (1 - k) * .8) } ringOf(c, x, y, 12 + 58 * much * ease(k), .24, '#c8f8e6', (1 - k) * .7); c.globalAlpha = 1 }

const HOME: Partial<Pose> = { ...REST }
export const COMMON: Record<'shift' | 'look' | 'gloves' | 'hair' | 'roll' | 'up', Act> = {
  shift: { long: 5.2, keys: [[.9, { px: 4.5, ln: -.03, rx: 1, ht: .35 }], [2.4, {}], [3.5, { px: -4, ln: .028, ht: -.3 }], [4.2, {}], [5.2, HOME]] },
  look: { long: 5, keys: [[.6, { ht: -1, hd: -.03 }], [1.7, {}], [2.5, { ht: 1, hd: .04, px: 2 }], [3.4, { hn: -1.4 }], [4.2, {}], [5, HOME]] },
  gloves: { long: 5.4, keys: [[.8, { lx: -25, ly: -24, rx: -23, ry: -20, hn: 2, ht: -.2 }], [1.3, { lx: -20, ly: -21 }], [1.6, { lx: -27, ly: -25 }], [2, { lx: -20, ly: -21 }], [2.3, { lx: -27, ly: -25 }], [3, {}], [3.7, { rx: 4, ry: -16, lx: 0, ly: 0, hn: 1, ht: .7 }], [4.5, {}], [5.4, HOME]] },
  hair: { long: 4.6, keys: [[.75, { lx: -13, ly: -58, over: -1, hd: .08, ht: .2 }], [1.05, { lx: -17, ly: -68, hd: .14 }], [1.6, { lx: -11, ly: -70, hd: .1 }], [2.1, { lx: -5, ly: -60, hd: -.06, ht: .5 }], [2.2, { over: 0 }], [3.1, { lx: 0, ly: 0, hd: -.04 }], [3.8, {}], [4.6, HOME]] },
  roll: { long: 4, keys: [[.7, { br: .8, hd: -.1, rx: 3, ry: -4, lx: 3, ly: -4 }], [1.3, { hd: .1, hn: .8 }], [2, { hd: .02, hn: -1.2, br: 1.2 }], [2.8, { br: 0, hn: 0 }], [4, HOME]] },
  up: { long: 4.8, keys: [[1, { hn: -2, ht: .3, ln: -.03 }], [3.2, { ht: -.3 }], [4, {}], [4.8, HOME]] },
}

/** One for each class, and nobody else does it. */
export const FLOURISH: Record<ClassId, Act> = {
  // plants the door, then rings the bell on it
  bulwark: { long: 5.6, keys: [[.7, { lx: 5, ly: -24, px: 3, ln: .05, ht: -.4 }], [.95, {}], [1.1, { lx: 0, ly: 0, py: 11, ln: -.05, ht: -.2 }], [1.6, {}], [2.2, { py: 2, ln: 0, px: 0 }], [2.75, { rx: -9, ry: -26, rw: -.35, ht: -.5 }], [2.95, { rx: -28, ry: -22, rw: -1 }], [3.2, { rx: -14, ry: -26, rw: -.4 }], [3.45, { rx: -28, ry: -22, rw: -1 }], [3.9, { rx: 4, ry: -20, rw: .1 }], [4.6, { hn: -1 }], [5.6, HOME]],
    fx: (c, t, s) => { dust(c, s.x - 30 * s.f, s.y, (t - 1.08) / .9); for (const w of [2.95, 3.45]) { const k = (t - w) / .9; if (k > 0 && k < 1) for (const q of [0, .22]) if (k > q) ringOf(c, s.l[0] + 8 * s.f, s.l[1] - 18, 8 + (k - q) * 74, 1, q ? '#e6b84c' : '#fff0b8', (1 - k) * .8) } } },
  // a salute, two turns of the wrist, and a cut
  duellist: { long: 5.4, keys: [[.8, { rx: -26, ry: -26, rw: -2.69, over: 1, hn: 1 }], [1.6, {}], [2, { rx: 12, ry: -26, rw: -3.1, px: 3, over: 0, hn: 0, ht: .7 }], [2.75, { rw: -11.2, rx: 15 }], [3.1, { rx: 13, ry: -50, rw: -8.9, px: -4, ln: -.05 }], [3.3, { rx: -8, ry: -4, rw: -5.2, px: 6, ln: .1, rfx: 9, py: 5 }], [4, {}], [4.7, { rx: 0, ry: 0, rw: -TAU, rfx: 0, py: 0 }], [5.4, { ...HOME, rw: -TAU }]],
    fx: (c, t, s) => { const k = (t - 3.12) / .42; if (k > 0 && k < 1) for (let i = 0; i < 90; i++) { const u = i / 90; if (u > k * 1.7) break; const a = -1.9 + u * 2.7; for (let n = 0; n < 5; n++) put(c, s.x + (26 + C(a) * (74 - n * 3)) * s.f, s.y - 96 + S(a) * (74 - n * 3), n < 2 ? 2 : 1, n < 2 ? '#ffffff' : '#ffb0a0', (1 - k) * (.3 + u)) } const g = (t - 1) / .5; if (g > 0 && g < 1) { const y = s.r[1] - 18 - g * 54; put(c, s.r[0], y, 3, '#ffffff', 1 - g * .5); put(c, s.r[0] - 4, y, 1, '#ffffff'); put(c, s.r[0] + 4, y, 1, '#ffffff'); put(c, s.r[0], y - 5, 1, '#ffffff'); put(c, s.r[0], y + 5, 1, '#ffffff') } } },
  // the axe goes up on the shoulder, and a fist to the chest
  ravager: { long: 6, keys: [[.6, { rx: 8, ry: -16, rw: -.25, py: 3 }], [1.05, { rx: -9, ry: -32, rw: .72, py: 0, ln: -.03 }], [1.25, { ry: -30, py: 3 }], [1.6, { py: 0, ht: -.6, hn: -1 }], [2.3, { lx: -31, ly: -24 }], [2.45, { lx: -26, ly: -24, py: 1.5 }], [2.65, { lx: -33, ly: -26, py: 0 }], [2.8, { lx: -26, ly: -24, py: 1.5 }], [3.5, { lx: 5, ly: -6, py: 0, ht: .5 }], [4.4, { lx: 0, ly: 0 }], [5, { rx: 4, ry: -14, rw: -.1 }], [6, HOME]],
    fx: (c, t, s) => { for (const w of [2.45, 2.8]) { const k = (t - w) / .5; if (k > 0 && k < 1) ringOf(c, s.x - 6 * s.f, s.y - 104, 6 + k * 34, .8, '#ffb057', (1 - k) * .6) } } },
  // flicks a coin, catches it, and tips the hat to whoever is watching
  coinwright: { long: 6.4, keys: [[.6, { lx: 4, ly: -20, hn: 1.5, ht: -.7 }], [.78, { ly: -13 }], [.9, { ly: -31 }], [1.3, { hn: -3, ht: -.5, ly: -26 }], [2.2, { hn: 1.4, ly: -24 }], [2.32, { ly: -14 }], [3, { ly: -22, hn: 1.6 }], [3.7, { lx: -14, ly: -76, over: -1, hd: .1, hn: 1, ht: .3 }], [4.3, { lx: -9, ly: -78, hd: .16, hn: 2 }], [4.9, { lx: -4, ly: -60, hd: 0, hn: 0 }], [5, { over: 0 }], [6.4, HOME]],
    fx: (c, t, s) => { const k = (t - .86) / 1.42; let X = s.l[0], Y = s.l[1] - 7; if (t < .5 || t > 3.3) return; if (k > 0 && k < 1) Y -= 96 * 4 * k * (1 - k) + 6 * k; const w = k > 0 && k < 1 ? Math.abs(C(k * 32)) : 1, r = 4; c.globalAlpha = 1; for (const [d, col] of [[1, '#6b4a16'], [0, '#e6b84c'], [-1.4, '#fff0ae']] as const) { const h = r + d; c.fillStyle = col; for (let j = -Math.ceil(h); j <= h; j++) { const q = Math.round(Math.sqrt(Math.max(0, h * h - j * j)) * Math.max(.2, w)); if (q) c.fillRect(Math.round(X) - q, Math.round(Y + j), q * 2, 1) } } if (k > .1 && k < .95) for (let i = 1; i < 6; i++) { const q = k - i * .03; if (q > 0) put(c, X + (i % 2 ? 2 : -2), s.l[1] - 7 - 384 * q * (1 - q) - 6 * q, 1, '#ffe9a8', .8 - i * .12) } if (t > 2.2 && t < 2.6) put(c, X, Y - 4, 3, '#ffffff', 1 - (t - 2.2) / .4) } },
  // opens a hand, and the sleeve is full of moths
  hedgewitch: { long: 6.2, keys: [[.9, { lx: 5, ly: -30, hn: 1.4, ht: -.6 }], [1.4, { ly: -34 }], [2.8, { hn: -2.6, ht: -.3, ly: -36 }], [4, { ht: .4, ly: -30 }], [4.9, { hn: 0 }], [6.2, HOME]],
    fx: (c, t, s) => { for (let i = 0; i < 15; i++) { const k = (t - 1.1 - i * .11) / (2.8 + i % 4 * .25); if (k <= 0 || k >= 1) continue; const a = i * 2.4 + t * (1.5 + i % 3 * .4), far = 8 + k * (40 + i % 5 * 11), x = s.l[0] + C(a) * far * (.7 + .3 * S(i)), y = s.l[1] - 8 - k * (74 + i % 4 * 18) + S(a * 1.7) * 9, wing = Math.floor(t * 14 + i) % 3, col = i % 4 === 0 ? '#ffe9a8' : i % 2 ? '#e0cbdd' : '#c3a8ff', q = Math.min(1, k * 8, (1 - k) * 4); put(c, x, y, 2, '#fff6e2', q); for (const m of [-1, 1]) { put(c, x + m * 2, y - (wing === 0 ? 2 : wing === 1 ? 0 : -1), 2, col, q); if (wing !== 2) put(c, x + m * 3.6, y - (wing === 0 ? 3 : 0), 2, col, q * .8) } } } },
  // calls the blood up out of the vials, holds it, and lets it go back
  haemancer: { long: 6.4, keys: [[1, { lx: 9, ly: -44, ht: -.6, hn: .8, ln: -.02 }], [2.6, { ly: -50, br: .6 }], [3.1, { lx: 5, ly: -46 }], [3.5, { lx: 12, ly: -52, hd: -.05 }], [4.4, {}], [5.2, { ly: -20 }], [6.4, HOME]],
    fx: (c, t, s) => { const X = s.l[0], Y = s.l[1] - 17, grow = clamp((t - 1) / 1.6), go = clamp((t - 3.5) / 1.6), r = 9 * ease(grow) * (1 - ease(clamp(go * 2))) + (t > 2.6 && t < 3.5 ? S(t * 9) * .8 : 0)
      for (let i = 0; i < 40; i++) { const k = clamp((t - .7 - (i % 20) * .075) / .9); if (k > 0 && k < 1) { const a = i * 1.7 + k * 5, q = 1 - ease(k), hx = s.x + (i % 3 - 1) * 9 * s.f, hy = s.y - 72; put(c, X + (hx - X) * q + C(a) * 20 * q * k * 2, Y + (hy - Y) * q + S(a) * 14 * q, i % 4 ? 2 : 3, i % 3 ? '#cf2646' : '#ff8095', 1) } }
      if (r > .5) { for (let j = -Math.ceil(r + 1); j <= r + 1; j++) { const o = Math.sqrt(Math.max(0, (r + 1) ** 2 - j * j)), n = Math.sqrt(Math.max(0, r * r - j * j)); c.globalAlpha = 1; c.fillStyle = '#4a0c1e'; c.fillRect(Math.round(X - o), Math.round(Y + j), Math.round(o * 2), 1); c.fillStyle = j < -r * .2 ? '#e0405c' : j < r * .4 ? '#b3243f' : '#7a1730'; if (n > 0) c.fillRect(Math.round(X - n), Math.round(Y + j), Math.round(n * 2), 1) } put(c, X - r * .35, Y - r * .4, Math.max(1, Math.round(r * .4)), '#ffc4cd'); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * 2.6; put(c, X + C(a) * (r + 6), Y + S(a) * (r + 6) * .36, 1 + (i % 5 === 0 ? 1 : 0), '#ff5c78', S(a) > -.2 ? .9 : .3) } }
      if (go > 0 && go < 1) for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, q = ease(go), hx = s.x + (i % 3 - 1) * 9 * s.f, hy = s.y - 72, out = S(q * Math.PI) * 34; put(c, X + (hx - X) * q + C(a + go * 3) * out, Y + (hy - Y) * q + S(a + go * 3) * out * .7, i % 3 ? 2 : 1, i % 3 ? '#cf2646' : '#ff8095', 1 - go * .4) } } },
  // lights three candles that were not there
  wickpriest: { long: 6.6, keys: [[1, { lx: 7, ly: -38, ht: -.5, hn: .6 }], [1.8, { lx: 11, ly: -44 }], [2.6, { lx: 4, ly: -52 }], [3.4, { lx: 9, ly: -40, hn: -1.6 }], [4.6, { ht: 0 }], [5.4, { hn: 0, ly: -16 }], [6.6, HOME]],
    fx: (c, t, s) => { for (let i = 0; i < 3; i++) { const w = 1.1 + i * .7, k = clamp((t - w + .5) / .5), off = clamp((t - 4.6 - i * .2) / 1.2); if (k <= 0 || off >= 1) continue; const x = s.x + (-54 + i * 17) * s.f, y = s.y - 122 - [0, 17, 5][i]! + S(t * 1.6 + i * 2) * 2 - ease(off) * 40, a = k * (1 - off); c.globalAlpha = a; c.fillStyle = '#6b5a48'; c.fillRect(Math.round(x) - 4, Math.round(y), 8, 14); c.fillStyle = '#e4d8bc'; c.fillRect(Math.round(x) - 3, Math.round(y) + 1, 6, 12); c.fillStyle = '#fff6e2'; c.fillRect(Math.round(x) - 3, Math.round(y) + 1, 2, 9); if (t > w) { const f = Math.round(S(t * 11 + i) * .7); for (const [r, q] of [[13, .07], [9, .1], [5, .16]] as const) { c.globalAlpha = a * q; c.fillStyle = '#ffcf6a'; c.beginPath(); c.arc(Math.round(x), Math.round(y) - 4, r, 0, 7); c.fill() } put(c, x, y - 2, 4, '#ffb347', a); put(c, x + f, y - 5, 3, '#ffcf6a', a); put(c, x + f, y - 8, 1, '#fff1b8', a); put(c, x, y - 2, 2, '#fff6e2', a); const g = (t - w) / .5; if (g < 1) ringOf(c, x, y - 4, 3 + g * 15, 1, '#fff1b8', (1 - g) * .8) } } } },
  // a slow form: gather, sink, push, and stillness
  stillhand: { long: 8.6, keys: [[1.4, { lx: 14, ly: -46, rx: 14, ry: -46, br: 1 }], [2.6, { lx: -23, ly: -40, rx: -23, ry: -40, py: 3 }], [3.6, { lx: -21, ly: -14, rx: -21, ry: -14, py: 9, lfx: -8, rfx: 8, br: 0 }], [4.6, { rx: 19, ry: -40, lx: -20, ly: -26, px: 9, ln: .05, ht: 1, py: 10 }], [5.2, {}], [6.2, { rx: -20, ry: -26, lx: 19, ly: -40, px: -9, ln: -.05, ht: -1 }], [6.8, {}], [7.6, { rx: 4, ry: -12, lx: 4, ly: -12, px: 0, ln: 0, ht: 0, py: 2, lfx: 0, rfx: 0 }], [8.6, HOME]],
    fx: (c, t, s) => { for (const [w, h] of [[4.4, s.r], [6, s.l]] as const) { const k = (t - w) / 1.1, d = h === s.r ? s.f : -s.f; if (k > 0 && k < 1) for (let n = 0; n < 3; n++) { const q = k - n * .12; if (q > 0) for (let i = -11; i <= 11; i++) { const a = i / 11 * 1.15, r = 12 + q * 48; put(c, h[0] + d * C(a) * r, h[1] + S(a) * r, n ? 1 : 2, n ? '#f0a35a' : '#fff0c8', (1 - k) * (1 - Math.abs(i) / 13)) } } } if (t > 1 && t < 4) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + t * 1.4; put(c, (s.l[0] + s.r[0]) / 2 + C(a) * 17, (s.l[1] + s.r[1]) / 2 + S(a) * 17, 1, '#ffe0a8', S((t - 1) / 3 * Math.PI) * .8) } } },
}

/** Steps along the ground. Feet stay where they are put down; the body goes where the feet take it. */
export function walk(far: number, t: number, step = .5, stride = 21): { x: number; p: Pose; done: boolean } {
  const n = Math.max(1, Math.round(Math.abs(far) / stride)), one = Math.abs(far) / n, feet = [0, 0], up = [0, 0]; let i = 0
  for (; i <= n; i++) { const a = i & 1, to = i === n ? n * one : (i + 1) * one, k = clamp(t / step - i); if (k <= 0) break; const was = i === 0 ? 0 : i === 1 ? 0 : (i - 1) * one; feet[a] = was + (to - was) * ease(k); up[a] = S(k * Math.PI) * 6.5 }
  const x = (feet[0]! + feet[1]!) / 2, u = t / step, live = Math.min(1, u, n + 1 - u), sw = S(u * Math.PI) * clamp(live)
  return { x, done: u >= n + 1, p: { ...REST, rfx: feet[0]! - x, lfx: feet[1]! - x, rfy: up[0]!, lfy: up[1]!, py: -1.2 + Math.abs(C(u * Math.PI)) * 2.2 * clamp(live) + 1.2 * (1 - clamp(live)), ln: .035 * clamp(live), ht: .7 * clamp(live), rx: -sw * 5, ry: -Math.abs(sw) * 2, lx: -sw * 6, ly: -Math.abs(sw) * 3, wind: -.65 * clamp(live) } }
}
/** Off the edge: a crouch, and up. */
export const LEAP: Key[] = [[.16, { ht: .3, hn: 1.4 }], [.36, { py: 15, ln: .05, lx: 7, ly: -8, rx: 7, ry: -8 }], [.52, { py: -5, ln: 0, lx: 12, ly: -58, rx: 12, ry: -56, rfy: 12, hn: -1, cape: .1 }], [.95, { py: 2, rfy: 18, lfy: 7, cape: .62 }]]
export const FALL: Pose = { ...REST, rx: 13, ry: -52, lx: 14, ly: -56, rfy: 17, lfy: 6, lfx: -4, cape: .66, py: 2, hn: 1.6 }
export const LAND: Key[] = [[.001, { ...FALL }], [.1, { ...HOME, py: 17, ln: .06, lx: 8, ly: -12, rx: 8, ry: -10, hn: 2 }], [.32, {}], [.95, HOME]]
