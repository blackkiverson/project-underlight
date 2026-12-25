// The town, built from solid shapes at an angle: you look down on the roofs and still see the walls.
import type { MatId, Prop } from '@underlight/shared'
import { Model, SZ } from './model.ts'
import type { Solid, V3 } from './model.ts'
import { hash, LEAF, mossTone, mossy, noise, ROOF, shingle, WALL, WOOD } from './scenery.ts'
import { T } from './sprites.ts'

const WALLH = 50
type Tex = (u: number, v: number) => string | null
/** Four textured sides and a lid. */
function crateOf(m: Model, f: number, s: number, z: number, lf: number, ls: number, h: number, side: Tex, top: string, bias = 0) {
  const a = lf / 2, b = ls / 2
  m.panel([f - a, s + b, z], [lf, 0, 0], [0, 0, h], side, true, bias); m.panel([f - a, s - b, z], [lf, 0, 0], [0, 0, h], side, false, bias)
  m.panel([f + a, s - b, z], [0, ls, 0], [0, 0, h], side, false, bias); m.panel([f - a, s - b, z], [0, ls, 0], [0, 0, h], side, true, bias); m.panel([f - a, s - b, z + h], [lf, 0, 0], [0, ls, 0], () => top, false, bias)
}
const brick: Tex = (u, v) => { const row = Math.floor(v / 4), x = u + (row % 2) * 3; return v % 4 < .9 || x % 6 < .9 ? '#4b3f4e' : ['#8f7f80', '#a59391', '#7d6d74', '#b7a49b'][Math.floor(hash(Math.floor(x / 6), row, 3) * 4)]! }

export function house(p: Prop): Solid {
  const W = p.w * T, D = p.h * T, a = p.a ?? 0, seed = Math.round(p.x * 7 + p.y * 13), ramp = ROOF[p.v % 4]!, wall = WALL[p.v % 4]!, rise = D * .36, mood = p.mood ?? 'lit', C = Math.abs(Math.cos(a)), S = Math.abs(Math.sin(a))
  const m = new Model(Math.ceil((W + 26) * C + (D + 26) * S) + 12, Math.ceil((W + 26) * S + (D + 26) * C + (WALLH + rise + (p.hall ? 40 : 26)) * SZ) + 8, a); m.sy = 1; m.oy = Math.round(m.h - ((W + 26) * S + (D + 26) * C) / 2 - 3)
  const plaster = (u: number, v: number, k: number) => { const n = noise(u / 7 + k * 9, v / 6, seed); return v > WALLH - 7 ? wall[0]! : n > .7 ? wall[3]! : n > .3 ? wall[2]! : wall[1]! }
  const stone = (u: number, v: number) => { const row = Math.floor(v / 5), x = u + row * 4; return v % 5 < .9 || x % 9 < .9 ? '#3c3648' : ['#77707f', '#8c8590', '#a39b9f', '#68616f'][Math.floor(hash(Math.floor(x / 9), row, seed) * 4)]! }
  /** Plaster between timbers, on a stone foot. */
  const face = (len: number, k: number): Tex => (u, v) => {
    if (v < 9) return stone(u + k * 30, v)
    const bays = Math.round(len / 25), bay = len / bays, x = u % bay, i = Math.floor(u / bay)
    if (x < 2 || x > bay - 1.6 || v < 11.5 || v > WALLH - 3 || (v > 30 && v < 32.4)) return WOOD[(x < 1 || v > WALLH - 1.4) ? 3 : 2]!
    if ((i === 0 || i === bays - 1) && v < 26 && Math.abs((i ? bay - x : x) - (v - 10)) < 1.5) return WOOD[2]!
    if (noise(u / 5, v / 6, seed + k) + (WALLH - v) / WALLH * .3 - Math.min(u, len - u) / 30 > .72) return LEAF[0]![2 + Math.floor(hash(Math.floor(u / 2), Math.floor(v / 2), seed) * 3)]!
    return plaster(u, v, k)
  }
  // walls: long side to the street, then the ends with their gables, then the back for completeness
  const long = face(W, 0), end = face(D, 1), gable: Tex = (u, v) => { const half = D / 2 * (1 - v / rise); if (Math.abs(u - D / 2) > half) return null; return v < 2.4 || Math.abs(u - D / 2) < 1.4 || Math.abs(Math.abs(u - D / 2) - v * .9) < 1.4 ? WOOD[2]! : plaster(u, v + 12, 2) }
  m.panel([-W / 2, D / 2, 0], [W, 0, 0], [0, 0, WALLH], long, true, .06)
  for (const e of [-1, 1]) { m.panel([e * W / 2, -D / 2, 0], [0, D, 0], [0, 0, WALLH], end, e < 0, .04); m.panel([e * W / 2, -D / 2, WALLH], [0, D, 0], [0, 0, rise], gable, e < 0, .04) }
  // openings: `o` is a point on the wall, `u` along it, `n` straight out
  const pane = (o: V3, u: V3, n: V3, w: number, h: number) => {
    const at = (x: number, z: number, out: number): V3 => [o[0] + u[0] * x + n[0] * out, o[1] + u[1] * x + n[1] * out, o[2] + z], flip = u[1] * n[0] - u[0] * n[1] > 0
    m.panel(at(-w / 2 - 1.6, -1.6, .8), [u[0] * (w + 3.2), u[1] * (w + 3.2), 0], [0, 0, h + 3.2], () => WOOD[1]!, !flip); m.panel(at(-w / 2, 0, 1.5), [u[0] * w, u[1] * w, 0], [0, 0, h], (x, y) => Math.abs(x - w / 2) < .7 || Math.abs(y - h / 2) < .7 ? WOOD[1]! : mood === 'lit' ? (y > h * .55 ? '#ffe7a0' : '#f3b257') : '#23263a', !flip, 0, true)
    if (mood === 'shut') { m.slab(at(-w / 2 - 3, 1, 2.6), at(w / 2 + 3, h - 1, 2.6), [0, 0, 1], 1.6, 1.6, .7, WOOD[3]!); m.slab(at(-w / 2 - 3, h - 1, 3), at(w / 2 + 3, 1, 3), [0, 0, 1], 1.6, 1.6, .7, WOOD[4]!); return }
    for (const k of [-1, 1]) m.slab(at(k * (w / 2 + 3.4), -1, 1.6), at(k * (w / 2 + 3.4), h + 1, 1.6), u, 2.1, 2.1, .7, ['#3f7a74', '#8a4f58', '#4f6f9a', '#6f7f45'][p.v % 4]!)
    m.slab(at(-w / 2 - 2, -3, 3), at(w / 2 + 2, -3, 3), n, 2, 2, 1.3, WOOD[3]!); if (mood === 'lit') for (let i = 0; i <= w; i += 2.4) { m.ball(...at(i - w / 2, -.8, 3.4), 1.7, 1.7, 1.7, LEAF[1]![3]!); if (hash(Math.round(i), seed, 4) > .4) m.ball(...at(i - w / 2, .7, 3.9), 1.1, 1.1, 1.1, ['#f27f8f', '#ffd76a', '#ffe9f0', '#d79bf0'][seed % 4]!, .1) }
  }
  const door = p.v % 2 ? -W * .2 : W * .16
  m.panel([door - 8.4, D / 2 + .8, 0], [16.8, 0, 0], [0, 0, 25], () => '#5b5464', true); m.panel([door - 6.4, D / 2 + 1.6, 0], [12.8, 0, 0], [0, 0, 23], (x, y) => y > 21 || x % 4.2 < .8 ? WOOD[0]! : (y > 4 && y < 6) || (y > 16 && y < 18) ? '#3a3a4c' : WOOD[3]!, true); m.ball(door + 4, D / 2 + 2.6, 11, 1, 1, 1, '#f0c94f', .2); m.box(door, D / 2 + 5, 0, 20, 8, 2.4, '#a39b9f')
  if (mood === 'shut') { m.slab([door - 9, D / 2 + 3, 7], [door + 9, D / 2 + 3, 17], [0, 0, 1], 1.8, 1.8, .8, WOOD[4]!); m.slab([door - 9, D / 2 + 3.4, 17], [door + 9, D / 2 + 3.4, 7], [0, 0, 1], 1.8, 1.8, .8, WOOD[3]!) }
  for (const q of [-.36, -.02, .38]) if (Math.abs(q * W - door) > 19) pane([q * W, D / 2, 15], [1, 0, 0], [0, 1, 0], 11, 13)
  for (const e of [-1, 1]) { pane([e * W / 2, 0, 15], [0, 1, 0], [e, 0, 0], 12, 13); pane([e * W / 2, 0, WALLH + 4], [0, 1, 0], [e, 0, 0], 7, 8) }
  // roof: two tiled planes with real thickness, a sagging ridge, and moss where the shade falls
  const over = 5, eave = D / 2 + over, drop = rise / (D / 2) * over, L = W + 15, slope = Math.hypot(eave, rise + drop)
  for (const e of [-1, 1]) {
    m.panel([-L / 2, 0, WALLH + rise + 3], [L, 0, 0], [0, e * eave, -(rise + drop)], (u, v) => { if (v > slope - 1.2 - hash(Math.floor(u / 4), 1, seed) * 2.4) return null; return mossy(u + e * 60, v, seed, v / slope * .17) ? mossTone(Math.floor(u), Math.floor(v), seed) : shingle(Math.floor(v / 6), v % 6, u, v / slope, .02, seed, ramp) }, e < 0, .05)
    for (const g of [-1, 1]) m.limb([g * L / 2, 0, WALLH + rise + 1.6], [g * L / 2, e * eave, WALLH - drop + 1.6], 1.7, 1.7, WOOD[3]!); m.limb([-L / 2, e * (eave - 1), WALLH - drop + 1], [L / 2, e * (eave - 1), WALLH - drop + 1], 1.3, 1.3, WOOD[2]!)
  }
  for (let f = -L / 2; f < L / 2; f += 6) m.limb([f, 0, WALLH + rise + 3.4], [f + 5, 0, WALLH + rise + 3], 2.5, 2.1, ramp[4]!)
  // a little porch over the door, on two posts
  const pz = 29, pd = 13; m.panel([door - 14, D / 2, pz + 6], [28, 0, 0], [0, pd, -8], (u, v) => shingle(Math.floor(v / 6), v % 6, u, v / pd, .06, seed + 5, ramp), true, .05); for (const k of [-1, 1]) m.limb([door + k * 11.6, D / 2 + pd - 2, 0], [door + k * 11.6, D / 2 + pd - 2, pz - 2], 1.5, 1.5, WOOD[3]!)
  if (mood === 'lit') m.orb(door + 10, D / 2 + pd - 1, pz - 7, 2, '#ffdf8a')
  const [kf, ks] = stack(p); crateOf(m, kf, ks, WALLH + rise * .3, 13, 11, rise * .7 + 17, brick, '#2b2434'); m.box(kf, ks, WALLH + rise + 16, 15, 13, 3, '#8c8088'); m.lathe(kf, ks, WALLH + rise + 19, WALLH + rise + 23, () => 3.2, '#a8603f')
  if (p.hall) { // three guilds, three banners on poles, and the bank's coin over its own window
    const f = D / 2 + 9
    for (const [x, col, dark] of [[-W * .47, '#f2b84b', '#c98a2c'], [-W * .17, '#74b58a', '#4a8a66'], [W * .45, '#b98ad6', '#8a5fae']] as const) {
      m.limb([x, f, 0], [x, f, 64], 1.7, 1.4, WOOD[3]!); m.ball(x, f, 66, 2.6, 2.6, 2.6, '#ffe08a', .2); m.limb([x - 9, f + 1, 60], [x + 9, f + 1, 60], 1.2, 1.2, '#c9a04a')
      m.panel([x - 8, f + 2, 24], [16, 0, 0], [0, 0, 36], (u, v) => v < 6 - Math.abs(u - 8) * .75 ? null : u < 1.6 || u > 14.4 || v > 33.6 ? '#f1dfa8' : Math.hypot(u - 8, v - 21) < 4.2 ? '#f7ecc8' : u > 11 ? dark : col, true, .04)
    }
    const b = -W * .32; m.limb([b, f, 0], [b, f, 34], 1.5, 1.5, WOOD[3]!); m.panel([b - 11, f + 2, 24], [22, 0, 0], [0, 0, 16], (u, v) => u < 1.4 || u > 20.6 || v < 1.4 || v > 14.6 ? '#c9a04a' : Math.hypot(u - 11, v - 8) < 5.4 ? (Math.hypot(u - 11, v - 8) < 3.4 && Math.abs(u - 11) > 1 ? '#f0c94f' : '#ffe9a0') : '#3a2a35', true, .02)
    // a lantern room on the ridge
    const z = WALLH + rise; m.box(0, 0, z - 4, 24, 20, 22, '#b99c7c'); m.panel([-9, 10.6, z + 3], [18, 0, 0], [0, 0, 11], u => u % 6 < 1.2 ? WOOD[1]! : '#ffe7a0', true, 0, true)
    for (const e of [-1, 1]) m.panel([-15, 0, z + 34], [30, 0, 0], [0, e * 15, -17], (u, v) => shingle(Math.floor(v / 5), v % 5, u, v / 22, .04, seed + 9, ramp), e < 0, .05); m.ball(0, 0, z + 36, 2.4, 2.4, 2.4, '#ffe08a', .3)
  }
  return m.done('#171528', 5)
}
const stack = (p: Prop): [number, number] => [p.w * T * (p.v % 2 ? .26 : -.26), -p.h * T * .16]
/** Where the smoke comes out, in map pixels from the middle of the house. */
export const chimney = (p: Prop): [number, number] => { const [f, s] = stack(p), a = p.a ?? 0; return [f * Math.cos(a) - s * Math.sin(a), f * Math.sin(a) + s * Math.cos(a) - (WALLH + p.h * T * .36 + 24) * SZ] }

const plank: Tex = (u, v) => (v % 5 < .8 || u < 1.6 || u > 11.4 ? WOOD[1]! : v % 10 < 5 ? '#a8744a' : '#94633f')
/** Small things lying about, solid like everything else. */
export function clutter(kind: string, v: number): Solid | null {
  const m = new Model(64, 60, .35 + (v % 4) * .3); m.sy = .8
  const barrel = (f: number, s: number, z = 0) => { m.lathe(f, s, z, z + 17, t => 6 + Math.sin(t * 3.14) * 1.5, '#8f5d38'); for (const q of [3, 12.4]) m.lathe(f, s, z + q, z + q + 1.6, () => 7.4, '#565160', 1, 0, false); m.lathe(f, s, z + 16.4, z + 17.2, () => 5, '#b98352') }, crate = (f: number, s: number, z = 0, n = 13) => crateOf(m, f, s, z, n, n, n - 1, plank, '#c08a56')
  switch (kind) {
    case 'barrel': barrel(0, 0); if (v % 3 === 0) barrel(-13, 4); break
    case 'crate': crate(0, 0); break
    case 'crates': crate(-7, 0); crate(8, 2); crate(0, 1, 12, 12); break
    case 'rock': for (let i = 0; i < 3 + v % 3; i++) { const r = 4 + hash(i, v, 1) * 5; m.ball((hash(i, v, 2) - .5) * 20, (hash(i, v, 3) - .5) * 14, r * .4, r * 1.2, r, r * .9, ['#8c8590', '#a39b9f', '#77707f'][i % 3]!) } if (v % 2) m.ball(2, -1, 7, 5, 4, 2.4, '#5a9440'); break
    case 'logs': for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) { const s = (i - (3 - j) / 2) * 7, z = 3.4 + j * 6; m.limb([-11, s, z], [11, s, z], 3.3, 3.3, i % 2 ? '#7d5338' : '#6b4636'); for (const e of [-1, 1]) m.lathe(e * 11.2, s, z, z + .1, () => .1, '#c99a68'); m.ball(11.4, s, z, .8, 2.6, 2.6, '#d0a572', .1); m.ball(-11.4, s, z, .8, 2.6, 2.6, '#d0a572', .1) } break
    case 'anvil': m.lathe(0, 0, 0, 9, () => 5.4, '#7d5338'); m.box(0, 0, 9, 6, 5, 3, '#565f6e'); m.box(0, 0, 12, 17, 6, 4, '#8b97a5'); m.limb([8, 0, 14], [14, 0, 15], 2.4, .8, '#8b97a5'); break
    case 'fence': m.ca = 1; m.sa = 0; for (const f of [-5, 4]) m.limb([f, 0, 0], [f, 0, 17], 1.6, 1.3, '#8a5f43'); for (const z of [7, 13]) m.slab([-8, 1, z], [8, 1, z], [0, 0, 1], 1.4, 1.4, .8, '#a5744f'); break
    case 'table': m.slab([-13, 0, 12], [13, 0, 12], [0, 1, 0], 7, 7, 1, '#a8744a'); for (const f of [-10, 10]) for (const s of [-5, 5]) m.limb([f, s, 0], [f, s, 11], 1.2, 1.2, '#7d5338'); m.lathe(-5, 0, 13, 17, t => 3 + t * 1.6, '#c4795a'); m.ball(-5, 0, 17.4, 3.6, 3.6, .8, '#e8c98a', .1); m.lathe(5, 2, 13, 14, () => 3.4, '#efe4c8'); m.lathe(6, -3, 13, 14, () => 3.4, '#efe4c8'); break
    case 'lanterns': for (const f of [-12, 12]) m.limb([f, 0, 0], [f, 0, 30], 1.5, 1.3, '#7d5338'); m.limb([-13, 0, 30], [13, 0, 30], 1.3, 1.3, '#8a5f43'); for (let i = 0; i < 4; i++) { const f = -8 + i * 5.4, z = 21 - (i % 2) * 4; m.limb([f, 0, 29], [f, 0, z + 3], .4, .4, '#c8953e'); m.orb(f, 0, z, 2.4, ['#ffdf8a', '#ffb765', '#fff0b0', '#ffc86a'][i]!); m.lathe(f, 0, z + 2, z + 3.4, t => 2.8 - t * 1.4, '#c8953e') } break
    case 'forge': crateOf(m, 0, 0, 0, 25, 19, 15, brick, '#3a3242'); m.ball(0, 0, 15.4, 9, 6.4, 2.4, '#ff7a2e', .3); m.ball(1, 0, 16.6, 5, 4, 1.8, '#ffd070', .4); crateOf(m, -8, -5, 15, 9, 9, 26, brick, '#241d2d'); break
    case 'stall': { const col = v ? '#4f8fa8' : '#c8474a'; for (const f of [-15, 15]) for (const s of [-8, 9]) m.limb([f, s, 0], [f, s, s < 0 ? 38 : 32], 1.4, 1.2, '#7d5338'); crateOf(m, 0, 4, 0, 32, 11, 13, plank, '#b9824f'); m.panel([-18, -11, 40], [36, 0, 0], [0, 23, -8], u => Math.floor(u / 6) % 2 ? '#f3e6cc' : col, false, .06); for (let i = 0; i < 11; i++) m.ball(-13 + (i % 6) * 5.2, 2 + Math.floor(i / 6) * 5, 14.6, 2.3, 2.3, 2.1, ['#e08a46', '#a3d35c', '#e2607f', '#f0c94f'][i % 4]!, .06); break }
    case 'menhir': { const h = [36, 44, 30][v]!; m.slab([0, 0, 0], [v - 1, 0, h], [0, 1, 0], 7.4, 4.6, 4, '#7d7a92'); m.ball(0, 0, 1, 9, 9, 3, '#5a7a48'); m.ball(v - 1, 0, h, 3, 4.4, 1.6, '#6f9150'); for (let i = 0; i < 4; i++) m.slab([4.6, -3 + i * 2, h * .42], [4.6, -3 + i * 2, h * .66], [0, 1, 0], .5, .5, .4, '#7df0d2', .2); break }
    default: return null
  }
  return m.done('#171528', 3.4)
}

/** A gate out of the light, or back into it: two posts, a beam and a lamp. Lit on the city's side of things. */
export function arch(): Solid {
  const m = new Model(112, 124, Math.PI / 2 - .12); m.sy = .8
  for (const s of [-1, 1]) { m.box(0, s * 21, 0, 13, 13, 9, '#8c8590'); m.box(0, s * 21, 9, 9.4, 9.4, 44, '#a39b9f'); for (const z of [20, 34]) m.box(0, s * 21, z, 10.4, 10.4, 1.6, '#6f6876'); m.box(0, s * 21, 53, 12, 12, 4, '#8c8590'); m.ball(2, s * 25, 6, 6, 5, 4, '#5a9440') }
  m.box(0, 0, 57, 8, 54, 7, '#7d5338'); m.box(0, 0, 64, 10, 60, 2.6, '#a8744a'); m.limb([0, 0, 57], [0, 0, 51], .7, .7, '#c8953e'); m.lathe(0, 0, 49, 51.4, t => 5 - t * 3, '#c8953e'); m.orb(0, 0, 45.6, 3.6, '#ffd978'); m.lathe(0, 0, 40.6, 42.2, () => 4.2, '#c8953e'); for (const s of [-1, 1]) m.limb([0, s * 4, 42], [0, s * 4, 49], .6, .6, '#c8953e')
  return m.done('#171528', 3.4)
}
/** Something worth digging, or what is left of it. */
export function lode(kind: MatId, spent: boolean): Solid {
  const m = new Model(64, 64, .5); m.sy = .8
  const rocks = (a: string, b: string, n = 5) => { for (let i = 0; i < n; i++) { const q = i * 2.4, r = i ? 9 : 0; m.ball(Math.cos(q) * r, Math.sin(q) * r * 1.1, 3 + (i ? 0 : 3), 7 - i * .5, 7 - i * .4, (spent ? 3 : 7) - i * .6 + (i ? 0 : 3), i % 2 ? a : b) } }
  const shard = (f: number, s: number, h: number, r: number, col: string, tf = 0, ts = 0) => { m.limb([f, s, 1], [f + tf, s + ts, h], r, r * .35, col, .06) }
  if (kind === 'iron') { rocks('#6f6470', '#857883'); if (!spent) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i / 9) * 9; m.ball(Math.cos(a) * r + 2, Math.sin(a) * r, 10 - r * .45, 2.6, 2.6, 2, i % 3 ? '#c4662e' : '#f0a868', .08) } }
  else if (kind === 'wood') { m.limb([-17, 0, 6], [spent ? -4 : 17, 3, 6], 7, 6, '#6b4c3a'); if (!spent) { m.lathe(17, 3, 5.8, 6.2, () => 1, '#d9b06a'); m.ball(18, 3, 6, 1.6, 5, 5, '#d9a860'); m.ball(19, 3, 6, 1, 2.6, 2.6, '#a6f08c', .2) } for (let i = 0; i < 5; i++) m.ball(-14 + i * 6 - (spent ? i * 3 : 0), 0, 12, 4, 4, 2, i % 2 ? '#5a9440' : '#7fb04a'); if (!spent) { m.limb([-4, 0, 10], [-9, -9, 22], 2, .8, '#6b4c3a'); for (const f of [-8, 2, 9]) m.orb(f, 5.8, 9, 1.2, '#b8ff9a') } }
  else if (kind === 'glass') { rocks('#5b6478', '#70798c', 4); if (!spent) { shard(0, 0, 28, 4, '#8fe3ff', 2); shard(-6, 4, 19, 3, '#5fc0ea', -4, 3); shard(5, -5, 21, 3.2, '#b9f0ff', 4, -4); shard(3, 7, 13, 2.4, '#5fc0ea', 3, 5); m.orb(1, 0, 14, 1.5, '#ffffff') } }
  else if (kind === 'dusk') { rocks('#4a4260', '#5c5276', 5); if (!spent) { m.slab([0, 0, 2], [2, 0, 21], [0, 1, 0], 7, 3, 4, '#7a55b8'); m.slab([-6, 6, 2], [-9, 8, 13], [0, 1, 0], 4, 2, 2.6, '#9a72d8'); m.slab([6, -7, 2], [9, -9, 14], [0, 1, 0], 4, 2, 2.6, '#5f4296'); m.orb(4.6, 0, 12, 1.5, '#e6c8ff') } }
  else { for (const [z, r, f] of [[3, 11, 0], [8, 9, 1], [12.6, 7, -1], [16.4, 5, .6]] as const) if (!spent || z < 9) m.ball(f, 0, z, r, r * .95, 3.4, z % 2 ? '#9a95a4' : '#807a8c'); if (!spent) { m.ball(0, 0, 20.6, 3, 3, 3, '#8c8590'); m.lathe(0, 0, 9.4, 11, () => 8.8, '#e0b45a', 1, 0, false); m.orb(7.4, 0, 14, 1.6, '#ffe08a') } else for (let i = 0; i < 5; i++) m.ball(Math.cos(i * 2) * 14, Math.sin(i * 2) * 12, 2, 4, 4, 2.4, '#807a8c') }
  return m.done('#171528', 3.4)
}
