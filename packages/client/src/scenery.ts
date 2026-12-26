// The ground of the town and of the Reach, painted once a pixel at a time, with every shadow already lying on it.
import { FOUNTAIN, GROUND, outAt } from '@underlight/shared'
import type { GameMap } from '@underlight/shared'
import { GLYPHS, hash, hx, noise, ramp } from './paint.ts'
import type { Col } from './paint.ts'
import { disc, make, R, T } from './sprites.ts'
import type { Ctx, Sprite } from './sprites.ts'

export { hash, noise } from './paint.ts'
export const tone = (ramp: string[], v: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))]!

const GRASS = ramp('#2c473e', '#375542', '#446546', '#547748', '#6b8c4c', '#86a354'), SETT = ramp('#57545d', '#66636a', '#737073', '#7f7b7a', '#8c8782', '#9b948c'), KERB = ramp('#8b857e', '#a59d91', '#bdb3a2', '#cfc4b0'), SOIL = ramp('#352c36', '#43373d', '#524346', '#645252')
const WATER = ramp('#1f3f52', '#28566a', '#336f7f', '#458b92', '#6cb0aa', '#a9d9c8'), TARN = ramp('#1f2f48', '#28405a', '#33556c', '#436f80', '#6b95a0', '#a3c0c0'), PALE = ramp('#5c6167', '#74777a', '#8b8c88', '#a29f96', '#b8b2a5')
/** The Reach changes as you leave the light: meadow, heath, bog, and then the ash round the stones. */
const ZONE = [ramp('#35544b', '#42654f', '#527653', '#69885b', '#879c69'), ramp('#40504f', '#505f56', '#65725d', '#7f8767', '#9d9d79'), ramp('#2d3c44', '#394b4e', '#485a55', '#5b695b', '#747d69'), ramp('#414259', '#52536b', '#67677d', '#7f7e8e', '#9b99a1')]
const HEATH = ramp('#454259', '#544f69', '#665d7a', '#7d7190', '#998ba6'), ROAD = ramp('#4c4854', '#5e5862', '#716a70', '#867d80', '#9d9490'), PEAT = ramp('#2a2c3a', '#343642', '#41424b', '#504f53')
const at = (r: Col[], v: number): Col => r[v <= 0 ? 0 : v >= 1 ? r.length - 1 : (v * r.length) | 0]!

/** Where the shadows fall: down and to the right, longer for taller things. */
function shadows(m: GameMap, W: number, H: number): Uint8ClampedArray {
  return make(W, H, c => {
    c.fillStyle = '#000'
    const sweep = (x0: number, y0: number, w: number, h: number, dx: number, dy: number) => { c.beginPath(); for (const [x, y] of [[x0, y0 + h], [x0, y0], [x0 + w, y0], [x0 + w + dx, y0 + dy], [x0 + w + dx, y0 + h + dy], [x0 + dx, y0 + h + dy]] as const) c.lineTo(x, y); c.fill() }
    for (const p of m.props) {
      const X = p.x * T, Y = p.y * T
      switch (p.kind) {
        case 'house': sweep(X - p.w * 8, Y - p.h * 8, p.w * T, p.h * T, 24, 8); break
        case 'tree': if (p.v === 6) { sweep(X - 4, Y - 3, 7, 3, 40, 20); sweep(X + 16, Y + 4, 3, 2, 22, -2) } else if (p.v === 3) { disc(c, X + 8, Y + 1, 13, 7, '#000'); disc(c, X + 20, Y + 8, 12, 7, '#000'); disc(c, X + 30, Y + 13, 7, 4, '#000') } else { disc(c, X + 13, Y + 2, 24, 11, '#000'); disc(c, X + 27, Y + 9, 20, 10, '#000'); disc(c, X + 10, Y - 3, 12, 6, '#000') } break
        case 'bush': disc(c, X + 5, Y - 1, 14, 6, '#000'); break
        case 'hedge': sweep(X - 8, Y - 8, 16, 7, 6, 4); break
        case 'shaft': disc(c, X + 16, Y + 11, 66, 42, '#000'); break
        case 'runestone': case 'menhir': sweep(X - 9, Y - 5, 19, 5, 30, 17); break
        case 'streetlamp': sweep(X - 1, Y - 2, 3, 1, 27, 15); disc(c, X + 30, Y + 15, 5, 3, '#000'); break
        case 'stall': case 'kiosk': case 'fountain': case 'boat': sweep(X - p.w * 8, Y - 10, p.w * T, 9, 14, 8); break
        case 'arch': for (const k of [-33, 33]) sweep(X + k - 11, Y - 8, 22, 8, 32, 18); break
        case 'npc': case 'flowers': case 'chalk': case 'reeds': break
        default: disc(c, X + 5, Y - 1, 6 + p.w * 5, 5, '#000')
      }
    }
  }).getContext('2d')!.getImageData(0, 0, W, H).data
}

export function paintCity(m: GameMap): Sprite {
  const W = m.w * T, H = m.h * T, wild = m.kind === 'wild', G = GROUND, mask = shadows(m, W, H), code = new Uint8Array(W * H)
  const tile = (x: number, y: number) => x < 0 || y < 0 || x >= m.w || y >= m.h ? 0 : m.ground[y * m.w + x]!, paved = (g: number) => g === G.dirt || g === G.cobble
  // soft things have edges that wander; anything a mason laid is straight
  const amp = wild ? 22 : 9
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const a = (noise(x / 13, y / 13, 1) - .5) * amp, b = (noise(x / 13, y / 13, 2) - .5) * amp, own = tile(x >> 4, y >> 4)
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { let g = own; if (wild || !paved(own)) { g = tile(Math.floor((x + i + a) / T), Math.floor((y + j + b) / T)); if (!wild && paved(g)) g = own } code[(y + j) * W + x + i] = g }
  }
  const [fx, fy] = FOUNTAIN, FX = fx * T, FY = fy * T, [hx0, hy0] = m.cell
  return make(W, H, c => {
    const im = c.createImageData(W, H), out = new Uint32Array(im.data.buffer)
    let big = 0, mid = 0, zone = 0
    const bigs = new Float32Array(W >> 1), mids = new Float32Array(W >> 1), zones = new Uint8Array(W >> 1)
    /** Small square setts, a few of them replaced by bigger slabs over the years. */
    const setts = (x: number, y: number, warm: number): Col => {
      let w = 6, h = 5, gx = Math.floor(x / 6), gy = Math.floor(y / 5); if (hash(gx >> 1, gy >> 1, 17) > .9) { w = 12; h = 10; gx = Math.floor(x / 12); gy = Math.floor(y / 10) }
      const u = x - gx * w, v = y - gy * h, id = hash(gx, gy, 13), wear = big * .6 + mid * .4
      if (u === w - 1 || v === h - 1) return wear > .7 && hash(x >> 1, y >> 1, 5) > .35 ? GRASS[2]! : at(SETT, .26 + warm + (big - .5) * .3 + (id - .5) * .1)
      return at(SETT, .5 + warm + (id - .5) * .26 + (big - .5) * .4 + (u === 0 || v === 0 ? .1 : 0) + (w > 6 ? .1 : 0))
    }
    const kerb = (along: number, across: number): Col => along % 9 === 8 ? KERB[0]! : at(KERB, .82 - across * .22 + (hash(Math.floor(along / 9), across > 9 ? 1 : 0, 7) - .5) * .3)
    for (let y = 0; y < H; y++) {
      if (!(y & 1)) for (let i = 0; i < W >> 1; i++) { const x = i * 2; bigs[i] = noise(x / 46, y / 38, 7); mids[i] = noise(x / 11, y / 9, 8); if (wild) zones[i] = Math.max(0, Math.min(3, Math.floor(outAt((x + (bigs[i]! - .5) * 90) / T) * 3.9 + (mids[i]! - .5) * .5))) }
      const ty = y >> 4, v = y & 15
      for (let x = 0; x < W; x++) {
        const o = y * W + x, k = code[o]!, i = x >> 1; big = bigs[i]!; mid = mids[i]!; let q: Col
        if (!wild && paved(k)) {
          const tx = x >> 4, u = x & 15, l = paved(tile(tx - 1, ty)), r = paved(tile(tx + 1, ty)), a = paved(tile(tx, ty - 1)), b = paved(tile(tx, ty + 1))
          const d = Math.min(l ? 99 : u, r ? 99 : 15 - u, a ? 99 : v, b ? 99 : 15 - v, a && l && !paved(tile(tx - 1, ty - 1)) ? Math.max(u, v) : 99, a && r && !paved(tile(tx + 1, ty - 1)) ? Math.max(15 - u, v) : 99, b && l && !paved(tile(tx - 1, ty + 1)) ? Math.max(u, 15 - v) : 99, b && r && !paved(tile(tx + 1, ty + 1)) ? Math.max(15 - u, 15 - v) : 99)
          if (d < 3) q = kerb((!a && v < 3) || (!b && v > 12) ? x : y, d); else if (d === 3) q = SETT[0]!
          else if (k === G.cobble) {
            const dx = x + .5 - FX, dy = (y + .5 - FY) / .7, rr = Math.sqrt(dx * dx + dy * dy)
            if (rr < 172) {
              // the round floor: kerb, letters, two bands of wedge stones, kerb
              const line = (rr > 80 && rr < 84) || (rr > 114 && rr < 117) || rr > 167, n = rr < 80 ? 7 : rr < 114 ? 11 : 8.5, ring = Math.floor(rr / n), f = rr / n - ring, an = Math.atan2(dy, dx) / 6.28319 + 1, parts = Math.max(12, Math.round((ring + .5) * n * 6.28319 / (rr > 84 && rr < 114 ? 17 : 10))), s = an * parts + (ring & 1) * .5, id = Math.floor(s), g = s - id
              if (line) q = (an * Math.round(rr * .7)) % 1 < .12 ? KERB[0]! : at(KERB, .66 + (hash(Math.floor(an * Math.round(rr * .7)), 3, 3) - .5) * .4)
              else q = g < 1.2 / ((rr * 6.28319) / parts) * 1 || f < 1.1 / n ? (big > .68 && mid > .4 ? GRASS[2]! : SETT[1]!) : at(rr > 84 && rr < 114 ? PALE : SETT, (rr > 84 && rr < 114 ? .48 : .6) + (hash(id, ring, 9) - .5) * .28 + (big - .5) * .3 + (f > 1 - 1.6 / n ? .1 : 0))
            } else q = setts(x, y, .05)
          } else {
            // a pale line where a street meets a square
            const e = (tile(tx - 1, ty) === G.cobble && u < 2) || (tile(tx + 1, ty) === G.cobble && u > 13) ? y : (tile(tx, ty - 1) === G.cobble && v < 2) || (tile(tx, ty + 1) === G.cobble && v > 13) ? x : -1
            q = e >= 0 ? (e % 7 > 5 ? SETT[1]! : at(KERB, .3 + hash(e / 7 | 0, 1, 4) * .5)) : setts(x, y, -.03)
          }
        } else if (k === G.water) {
          const P = wild ? TARN : WATER, up = (n: number) => y >= n && code[o - n * W] !== G.water, dn = (n: number) => y + n < H && code[o + n * W] !== G.water
          q = up(4) ? (wild ? PEAT[up(2) ? 2 : 1]! : up(1) ? STONEBANK : STONEDARK) : up(6) ? P[0]! : dn(2) ? P[4]! : at(P, .16 + mid * .34 + big * .16 + (Math.sin(y * .8 + noise(x / 15, y / 6, 5) * 9) > .9 ? .2 : 0) + (dn(6) ? .14 : 0))
        } else if (k === G.bed && !wild) { const e = code[o - W] !== k || code[o + W] !== k || code[o - 1] !== k || code[o + 1] !== k || code[o + 2 * W] !== k; q = e ? at(KERB, .1 + hash(x >> 2, y >> 2, 3) * .5) : at(SOIL, .3 + mid * .4 + (hash(x >> 1, y >> 1, 3) - .5) * .4 + (y % 6 < 2 ? .14 : 0)) }
        else if (!wild) { const fine = hash(x >> 1, y >> 1, 3); q = at(GRASS, .14 + big * .34 + mid * .32 + (fine - .5) * .16); if (y + 2 < H && code[o + 2 * W] !== k && code[o + 2 * W] !== G.bed) q = GRASS[0]! }
        else {
          const fine = hash(x >> 1, y >> 1, 3), z = zones[i]!
          if (k === G.cobble) { const gx = Math.floor(x / 13), gy = Math.floor((y + (gx & 1) * 5) / 11), u = x - gx * 13, w = y + (gx & 1) * 5 - gy * 11, id = hash(gx, gy, 6); q = u < 1 || w < 1 || id < .1 ? at(ZONE[3]!, .2 + fine * .4) : at(PALE, .4 + (id - .5) * .4 + (big - .5) * .3 + (u < 2 || w < 2 ? .14 : 0) - (u > 11 || w > 9 ? .12 : 0)) }
          else if (k === G.dirt) { const old = noise(x / 24, y / 20, 12) > .46, gx = Math.floor(x / 9), gy = Math.floor((y + (gx & 1) * 4) / 7), u = x - gx * 9, w = y + (gx & 1) * 4 - gy * 7; q = old && hash(gx, gy, 8) > .26 && u && w ? at(ROAD, .54 + (hash(gx, gy, 9) - .5) * .3 + (u === 1 || w === 1 ? .12 : 0) + (big - .5) * .2) : at(ROAD, .12 + mid * .34 + big * .2 + (fine - .5) * .16) }
          else {
            const h = noise(x / 30 + 9, y / 24, 15) * .7 + mid * .3, P = ZONE[z]!
            q = (z === 1 ? h > .56 : z === 0 ? h > .68 : z === 3 && h > .72) && fine > .22 ? at(HEATH, .1 + mid * .5 + fine * .28) : z === 2 && h > .6 ? (h > .7 && fine > .15 ? at(TARN, .1 + mid * .36 + (h > .71 ? .06 : .24)) : at(PEAT, .2 + mid * .8)) : z === 3 && h < .3 ? at(PALE, .1 + fine * .4) : at(P, .12 + big * .4 + mid * .32 + (fine - .5) * .16)
            if (y + 2 < H && code[o + 2 * W] !== k) q = P[0]!
          }
        }
        // shade is cool and blue; sun is left alone
        if (mask[o * 4 + 3]! > 90) out[o] = (0xff000000 | Math.min(255, ((q & 255) * .7 + 14) | 0) << 16 | ((q >> 8 & 255) * .57 | 0) << 8 | (q >> 16) * .55 | 0) >>> 0
        else out[o] = (0xff000000 | (q & 255) << 16 | (q & 0xff00) | q >> 16) >>> 0
      }
    }
    c.putImageData(im, 0, 0); blades(c, m, code, mask, W, H)
    if (wild) for (let g = 0; g < 12; g++) letter(c, GLYPHS[g]!, hx0 * T + Math.cos(g / 12 * 6.283) * 62, hy0 * T + Math.sin(g / 12 * 6.283) * 46, '#7a6a9c')
    else for (let g = 0; g < 12; g++) { const [x, y] = ringAt(g); letter(c, GLYPHS[g]!, x, y, '#4b5a68') }
  })
}
const STONEBANK = hx('#8b867e'), STONEDARK = hx('#4d525d')
/** Where each letter of the round floor lies, in pixels. */
export const ringAt = (g: number): [number, number] => { const a = (g + .5) / 12 * 6.28319; return [FOUNTAIN[0] * T + Math.cos(a) * 99, FOUNTAIN[1] * T + Math.sin(a) * 99 * .7] }
export function letter(c: Ctx, g: string, x: number, y: number, col: string) { g.split('/').forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') R(c, Math.round(x) - 2 + i, Math.round(y) - 3 + j, 1, 1, col) }) }

/** Tufts of grass, small flowers, loose stones, and fallen petals under the trees that drop them. */
function blades(c: Ctx, m: GameMap, code: Uint8Array, mask: Uint8ClampedArray, W: number, H: number) {
  const wild = m.kind === 'wild', n = W * H / (wild ? 90 : 60)
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, 1, 31) * W), y = Math.floor(hash(i, 2, 31) * H), o = y * W + x; if (code[o] !== 0 || y + 5 >= H || code[o + 5 * W] !== 0 || x < 2 || x > W - 4) continue
    const dark = mask[o * 4 + 3]! > 90, t = hash(i, 3, 31), z = wild ? Math.min(3, Math.floor(outAt(x / T) * 3.9)) : 0, tip = dark ? '#40605a' : wild ? ['#93ab74', '#b0ad82', '#8b957a', '#b5b2b8'][z]! : t < .5 ? '#9db95c' : '#7f9f50', low = dark ? '#273d42' : wild ? ['#42654f', '#505f56', '#2d3c44', '#52536b'][z]! : '#375542'
    R(c, x, y, 1, 3, tip); R(c, x + 1, y + 1, 1, 2, low); R(c, x - 1, y + 1, 1, 2, low); if (t > .5) R(c, x + 2, y, 1, 2, tip); if (t > .94 && !dark) R(c, x, y - 1, 2, 2, ['#f2e8d2', '#f09aa8', '#f0c94f', '#dccfff'][i % 4]!)
  }
  for (const p of m.props) if (p.kind === 'tree' && (p.v === 4 || p.v === 7)) for (let i = 0; i < 26; i++) { const a = hash(i, p.x, 5) * 6.283, d = Math.sqrt(hash(i, p.y, 6)) * 30, x = Math.round(p.x * T + Math.cos(a) * d), y = Math.round(p.y * T + 4 + Math.sin(a) * d * .55); if (code[y * W + x] !== GROUND.water) R(c, x, y, i % 3 ? 1 : 2, 1, p.v === 7 ? '#b9a4dc' : i & 1 ? '#e8848a' : '#f3b4b4') }
}
