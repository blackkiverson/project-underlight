// City scenery, shaded pixel by pixel from one top-left sun so roofs, leaves and stone agree with each other.
import { GROUND, rnd } from '@underlight/shared'
import type { GameMap, Rng } from '@underlight/shared'
import { disc, make, outline, R, T } from './sprites.ts'
import type { Ctx, Sprite } from './sprites.ts'

const DARK = '#171528'
export const hash = (x: number, y: number, s: number) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
export const noise = (x: number, y: number, s: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b
}
export const tone = (ramp: string[], v: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))]!

export const LEAF = [
  ['#10292f', '#17433a', '#23623c', '#3d8440', '#6ba644', '#a9cb58'],
  ['#14302d', '#1f4f35', '#35733a', '#5a9440', '#8fb84c', '#cfdd72'],
  ['#3a1d2e', '#66292f', '#973f32', '#c4643a', '#e49550', '#f8cb7c'],
  ['#0f2733', '#163f42', '#1f5c4c', '#327c58', '#59a068', '#93c987'],
  ['#2a2148', '#44336b', '#6a4c8e', '#9670ae', '#c49bcb', '#ecc9e4'],
]
/** A mass of leaf clusters. Each cluster is a lit ball; leaf-sized noise breaks up the tones. */
export function foliage(c: Ctx, seed: number, cx: number, cy: number, rx: number, ry: number, n: number, size: number, ramp: string[]) {
  const r: Rng = { s: seed }
  const balls = Array.from({ length: n }, (_, i) => { const a = i / n * 6.28 * 2.4 + rnd(r), q = Math.sqrt((i + .5) / n); return { x: cx + Math.cos(a) * rx * q, y: cy + Math.sin(a) * ry * q, r: size * (.8 + rnd(r) * .5) } }).sort((a, b) => a.y - b.y)
  for (let y = Math.floor(cy - ry - size * 1.4); y <= cy + ry + size * 1.4; y++) for (let x = Math.floor(cx - rx - size * 1.4); x <= cx + rx + size * 1.4; x++) {
    let best = -1, nx = 0, ny = 0
    const wob = (hash(x >> 1, y >> 1, seed) - .5) * 2.6
    for (const b of balls) { const dx = x - b.x, dy = (y - b.y) * 1.12, d = b.r * b.r - dx * dx - dy * dy + wob * b.r; if (d <= 0) continue; const z = Math.sqrt(d) + b.y * .55; if (z > best) { best = z; nx = dx / b.r; ny = dy / b.r } }
    if (best < 0) continue
    const whole = -((x - cx) / rx * .13 + (y - cy) / ry * .24), leaf = (hash((x + (y >> 1)) >> 1, y >> 1, seed + 9) - .5) * .3
    R(c, x, y, 1, 1, tone(ramp, .43 - nx * .24 - ny * .36 + whole + leaf))
  }
}
export function richTree(v: number): Sprite {
  return outline(make(76, 88, c => {
    for (let y = 48; y < 85; y++) { const w = 4 + Math.max(0, y - 77) * .9 + Math.max(0, 54 - y) * .5; for (let x = -w; x <= w; x++) R(c, 38 + x, y, 1, 1, tone(['#231a26', '#3a2830', '#573a35', '#7b5540', '#a17a55'], .55 - x / w * .4 + (hash(Math.round(x), y >> 2, v) - .5) * .35)) }
    if (v === 3) for (let y = 3; y < 74; y++) { const tier = (y - 3) % 14, w = 2 + (y - 3) * .24 + tier * .85; for (let x = -w; x <= w; x++) { const hang = hash(Math.round(x) >> 1, Math.floor((y - 3) / 14), 5) * 4; if (tier > 10 + hang) continue; R(c, 38 + x, y, 1, 1, tone(LEAF[3]!, .72 - tier / 14 * .5 - x / w * .22 + (hash(Math.round(x) >> 1, y >> 1, 3) - .5) * .3)) } }
    else foliage(c, v * 71 + 13, 38, 33, 25, 21, 17, 10, LEAF[v]!)
  }), DARK)
}
export function richBush(v: number): Sprite {
  return outline(make(34, 28, c => {
    foliage(c, v * 37 + 5, 17, 17, 9, 5, 6, 6, LEAF[v === 2 ? 1 : v]!)
    if (v !== 3) for (let i = 0; i < 9; i++) { const x = 7 + hash(i, v, 1) * 20, y = 11 + hash(i, v, 2) * 11, k = ['#ffe9f0', '#ffd76a', '#f27f8f', '', '#fff6d8'][v]!; R(c, x, y, 2, 2, k); R(c, x + 1, y + 1, 1, 1, '#b8506a') }
  }), DARK)
}

export const ROOF = [
  ['#321b2b', '#572a32', '#833f38', '#aa5b41', '#cb8053', '#e9b07a'],
  ['#1b2238', '#2c3a52', '#435872', '#61798e', '#87a0aa', '#b6c9c6'],
  ['#2c2030', '#4c3335', '#71503c', '#977048', '#bb965a', '#dfc284'],
  ['#2d1a36', '#4c284a', '#723d5c', '#97576d', '#bd7f86', '#e2b2a8'],
]
export const WALL = [['#8c7466', '#b99c7c', '#d8bf96', '#eedcb4'], ['#7b7a7b', '#a5a597', '#c8c8b2', '#e4e3cc'], ['#8a6a58', '#b78f6d', '#d9b388', '#f0d3a4'], ['#7d6f78', '#a99a9a', '#cbbdb4', '#e6dcce']]
export const WOOD = ['#2a1b25', '#432b2e', '#633f36', '#875b43', '#ac7d58']

/** One tile's tone. `course` counts rows down the slope, `along` runs across it. */
export function shingle(course: number, inCourse: number, along: number, depth: number, side: number, seed: number, ramp: string[]): string {
  const a = along + (course % 2) * 4 + hash(course, 0, seed) * 2, id = Math.floor(a / 7), u = a - id * 7
  if (u < 1 || inCourse > 5 - (u < 2 || u > 5.6 ? 1 : 0)) return ramp[hash(id, course, seed) < .3 ? 1 : 0]!
  const wear = noise(along / 22, course / 3.5, seed)
  return tone(ramp, .55 + side + (hash(id, course, seed + 1) - .5) * .3 + (inCourse < 1.5 ? .17 : 0) - inCourse * .025 - depth * .17 + (wear - .5) * .3)
}
export const mossy = (x: number, y: number, s: number, bias: number) => noise(x / 9, y / 7, s) + bias > .8 && hash(x >> 1, y >> 1, s) > .24
export const mossTone = (x: number, y: number, s: number) => tone(LEAF[1]!, .3 + hash(x >> 1, y >> 1, s + 2) * .5)

const beam = (c: Ctx, x: number, y: number, w: number, h: number) => { R(c, x, y, w, h, WOOD[2]!); if (w > h) { R(c, x, y, w, 1, WOOD[3]!); R(c, x, y + h - 1, w, 1, WOOD[1]!) } else { R(c, x, y, 1, h, WOOD[3]!); R(c, x + w - 1, y, 1, h, WOOD[1]!) } }
export function cityProp(kind: string, v: number): Sprite | null {
  switch (kind) {
    case 'pot': return outline(make(18, 24, c => { for (let y = 0; y < 8; y++) for (let x = -5 + (y >> 2); x < 5 - (y >> 2); x++) R(c, 9 + x, 14 + y, 1, 1, tone(['#6a3035', '#9a4f40', '#c47853', '#e4a878'], .75 - (x + 5) / 10 * .6)); foliage(c, v + 40, 9, 10, 4, 3, 4, 4, LEAF[1]!); for (let i = 0; i < 6; i++) R(c, 3 + hash(i, v, 1) * 11, 4 + hash(i, v, 2) * 8, 2, 2, ['#f27f8f', '#ffd76a', '#ffe9f0', '#d79bf0'][v % 4]!) }), DARK)
    case 'bench': return outline(make(30, 17, c => { beam(c, 2, 5, 26, 3); beam(c, 2, 9, 26, 3); beam(c, 4, 10, 3, 6); beam(c, 23, 10, 3, 6) }), DARK)
    case 'cart': return outline(make(46, 36, c => { for (let i = 0; i < 5; i++) beam(c, 6, 12 + i * 3, 32, 3); beam(c, 36, 20, 9, 2); foliage(c, 77, 21, 10, 11, 3, 6, 5, LEAF[v ? 2 : 1]!); for (let i = 0; i < 10; i++) disc(c, 10 + hash(i, v, 1) * 22, 7 + hash(i, v, 2) * 5, 1.6, 2, ['#f0953f', '#e8604c', '#f6d265'][i % 3]!); for (const x of [13, 31]) { disc(c, x, 27, 6, 7, WOOD[1]!); disc(c, x, 27, 4, 5, '#2b2437'); R(c, x - 5, 27, 10, 1, WOOD[4]!); R(c, x, 21, 1, 13, WOOD[4]!) } }), DARK)
  }
  return null
}

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] as const }
export function paintCity(m: GameMap): Sprite {
  const W = m.w * T, H = m.h * T
  const wild = m.kind === 'wild', GRASS = (wild ? ['#2c4a48', '#3a5b4c', '#4f6d4c', '#6d7f50', '#96955a'] : ['#28573a', '#35693c', '#477d3f', '#5d9143', '#78a54a']).map(rgb), DIRT = (wild ? ['#6a5850', '#7f6b5c', '#94806a', '#a8957b', '#bfae93'] : ['#8f7152', '#a98a60', '#bfa06d', '#d0b57f', '#e2cc98']).map(rgb)
  const STONE = ['#77706f', '#8b8179', '#a09382', '#b4a68e', '#c6b99c', '#8d8f88'].map(rgb), WATER = ['#1f5670', '#2a7086', '#3a8c99', '#5bacab', '#a5dcc9'].map(rgb)
  const GAP = rgb('#453f48'), MOSS = rgb('#4f7a40'), LIP = rgb('#214a35'), BANK = rgb('#6a5c50')
  const at = (px: number, py: number) => { const x = Math.floor((px + (noise(px / 13, py / 13, 1) - .5) * 20) / T), y = Math.floor((py + (noise(px / 13, py / 13, 2) - .5) * 20) / T); return x < 0 || y < 0 || x >= m.w || y >= m.h ? 0 : m.ground[y * m.w + x]! }
  const level = (p: readonly (readonly [number, number, number])[], v: number) => p[Math.max(0, Math.min(p.length - 1, Math.floor(v * p.length)))]!
  const mask = make(W, H, c => {
    c.fillStyle = '#000'
    for (const p of m.props) {
      const X = p.x * T, Y = p.y * T
      if (p.kind === 'house') { const q = p.a ?? 0, u = p.w * 8, v = p.h * 8, C = Math.cos(q), S = Math.sin(q); for (let k = 0; k <= 38; k += 2) { c.beginPath(); for (const [f, d] of [[-u, -v], [u, -v], [u, v], [-u, v]] as const) c.lineTo(X + f * C - d * S + k, Y + f * S + d * C + k * .62); c.fill() } }
      else if (p.kind === 'tree') { disc(c, X + 15, Y + 1, 27, 11, '#000'); disc(c, X + 27, Y + 7, 17, 8, '#000') } else if (p.kind === 'bush') disc(c, X + 5, Y, 13, 5, '#000')
      else if (p.kind === 'shaft') disc(c, X + 14, Y + 4, 64, 30, '#000')
      else if (p.kind === 'streetlamp') { disc(c, X + 3, Y, 6, 3, '#000'); c.beginPath(); c.moveTo(X, Y - 2); c.lineTo(X + 26, Y + 12); c.lineTo(X + 24, Y + 14); c.lineTo(X - 1, Y); c.fill() }
      else if (p.kind !== 'npc' && p.kind !== 'flowers') disc(c, X + 5, Y, 9 + (p.kind === 'cart' || p.kind === 'stall' ? 10 : 0), 5, '#000')
    }
  }).getContext('2d')!.getImageData(0, 0, W, H).data
  return make(W, H, c => {
    const img = c.createImageData(W, H), d = img.data
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = at(x, y), big = noise(x / 46, y / 38, 7), mid = noise(x / 11, y / 9, 8), fine = hash(x >> 1, y >> 1, 3)
      let q: readonly [number, number, number]
      if (k === GROUND.cobble) {
        const gx = Math.floor(x / 9), gy = Math.floor(y / 7); let d1 = 99, d2 = 99, id = 0, ox = 0, oy = 0
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = gx + i, b = gy + j, px = (a + .25 + hash(a, b, 11) * .5 + (b & 1) * .4) * 9, py = (b + .25 + hash(a, b, 12) * .5) * 7, e = Math.hypot((x - px) * .82, y - py); if (e < d1) { d2 = d1; d1 = e; id = hash(a, b, 13); ox = x - px; oy = y - py } else if (e < d2) d2 = e }
        const green = big * .6 + mid * .4
        if (d2 - d1 < 1.15) q = green > .55 ? MOSS : GAP
        else if (green > .69 && fine > .3) q = level(GRASS, .25 + fine * .5)
        else { q = STONE[Math.floor(id * 6)]!; const l = (-ox * .5 - oy > 2 ? 20 : ox * .5 + oy > 2.4 ? -18 : 0) + (big - .5) * 34 + (fine - .5) * 9; q = [q[0] + l, q[1] + l, q[2] + l * .8] }
      } else if (k === GROUND.dirt) { q = level(DIRT, .22 + big * .3 + mid * .34 + (fine - .5) * .14); if (hash(x >> 2, y >> 1, 21) > .965) q = STONE[3]! }
      else if (k === GROUND.water) { const ripple = Math.sin(y * .75 + noise(x / 15, y / 6, 5) * 9); q = at(x, y - 5) !== k ? WATER[0]! : level(WATER, .3 + mid * .3 + (ripple > .88 ? .4 : 0)) }
      else { q = level(GRASS, .1 + big * .46 + mid * .34 + (fine - .5) * .2); const below = at(x, y + 2); if (below !== k) q = below === GROUND.water ? BANK : LIP }
      const o = (y * W + x) * 4, sh = mask[o + 3]! > 90
      d[o] = q[0] * (sh ? .47 : 1.04); d[o + 1] = q[1] * (sh ? .53 : 1.01); d[o + 2] = q[2] * (sh ? .76 : .93); d[o + 3] = 255
    }
    c.putImageData(img, 0, 0)
    // blades and tiny flowers over the grass
    for (let i = 0; i < W * H / 95; i++) { const x = Math.floor(hash(i, 1, 31) * W), y = Math.floor(hash(i, 2, 31) * H); if (at(x, y) !== 0 || at(x, y + 5) !== 0) continue; const dark = mask[(y * W + x) * 4 + 3]! > 90, t = hash(i, 3, 31); R(c, x, y, 1, 3, dark ? '#1f4a40' : t < .5 ? '#8fbb55' : '#2f6a3c'); R(c, x + 1, y + 1, 1, 2, dark ? '#18393a' : '#4a8742'); if (t > .93 && !dark) { R(c, x, y - 1, 2, 2, ['#fff2c9', '#f27f8f', '#ffd76a'][i % 3]!) } }
  })
}
