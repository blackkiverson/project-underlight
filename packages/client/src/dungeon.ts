// Dungeon scenery. Four areas, each with its own stone, walls and light, shaded pixel by pixel like the city.
import { GROUND, solidAt } from '@underlight/shared'
import type { GameMap } from '@underlight/shared'
import { disc, INK, make, outline, R, T } from './sprites.ts'
import type { Ctx, Sprite } from './sprites.ts'
import { hash, noise, tone } from './scenery.ts'
import type { Turn } from './turn.ts'

export const WALL_H = 28, LOW = 7
const VOID = '#07060f'
export const CANDLES = [[5, 7], [10, 14], [15, 9], [19, 16], [24, 6]] as const
interface Look { floor: string[]; gap: string; growth: string[]; wall: string[]; cap: string[]; metal: string[]; glow: string; hot: string }
export const LOOK: Look[] = [
  { floor: ['#1b3440', '#25464e', '#31595b', '#416f69', '#5a8a7c'], gap: '#0f2029', growth: ['#1e4f3b', '#2f7049', '#52965a', '#8fc274'], wall: ['#18213c', '#263556', '#374b70', '#4d678a', '#6d8ba6', '#9bb8c4'], cap: ['#22304e', '#3b5273', '#5b7a96', '#8fb0bd'], metal: ['#3a3530', '#6b5a3c', '#a58a50', '#dcc07a'], glow: '#7df0d2', hot: '#d8fff2' },
  { floor: ['#2c2347', '#3b2f5b', '#4b3c6e', '#604e84', '#7d689e'], gap: '#1a142e', growth: ['#5b3a6e', '#7d4f8c', '#a76fae', '#d7a3d0'], wall: ['#23173a', '#372450', '#4f3567', '#6b4a7f', '#8d6a9b', '#b795bb'], cap: ['#36254e', '#583f70', '#7f6093', '#b192ba'], metal: ['#4a2f2c', '#8a5a34', '#c98f42', '#f4cf7c'], glow: '#ffb765', hot: '#fff0c4' },
  { floor: ['#301f2c', '#432a34', '#58373c', '#704945', '#8f6353'], gap: '#1c111c', growth: ['#2b1f29', '#3b2a31', '#4d373a', '#604648'], wall: ['#2a1524', '#46202c', '#673034', '#89453d', '#ab644b', '#d1916a'], cap: ['#3c2230', '#5f353c', '#8a5147', '#bf8262'], metal: ['#26232e', '#454150', '#6d6876', '#a5a0a6'], glow: '#ff9b52', hot: '#ffe6a0' },
  { floor: ['#2b2a33', '#38363e', '#484549', '#5b5655', '#777067'], gap: '#1a1922', growth: ['#8a5f72', '#c08a9c', '#f0b9c8', '#ffeef0'], wall: ['#25222c', '#4a454c', '#7d766f', '#aaa294', '#d2cab8', '#f4eedf'], cap: ['#4a4a42', '#7a8068', '#b59aa0', '#ffd9e2'], metal: ['#4a3a2c', '#8a6a3c', '#d0a046', '#ffe08a'], glow: '#ffd45e', hot: '#fff8d8' },
]
export const areaOf = (depth: number) => Math.floor((Math.max(1, depth) - 1) / 3) % LOOK.length
const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] as const }
type RGB = readonly [number, number, number]

export interface DungeonArt { base: Sprite; glow: Sprite; heat: Sprite; /** Slices of wall, back to front: where each is drawn and where it sorts. */ rows: { s: Sprite; x: number; y: number; z: number }[]; lights: [number, number, string, number][]; /** Live fire on the walls: x, base y in map pixels, height, and where it sorts. */ flames: [number, number, number, number][] }
export function paintDungeon(m: GameMap, depth: number, turn: Turn | null = null): DungeonArt {
  const area = areaOf(depth), L = LOOK[area]!, W = (turn ?? m).w * T, H = (turn ?? m).h * T, lights: DungeonArt['lights'] = [], flames: DungeonArt['flames'] = []
  const F = L.floor.map(rgb), G = L.growth.map(rgb), GAP = rgb(L.gap), MET = L.metal.map(rgb), HOT = rgb(L.glow), V = rgb(VOID)
  const rgbs = (p: string[]) => p.map(rgb), level = (p: RGB[], v: number) => p[Math.max(0, Math.min(p.length - 1, Math.floor(v * p.length)))]!
  const open = (x: number, y: number) => solidAt(m, x, y) !== 1
  const seals = [m.start, m.exit]
  const glow = make(W, H, () => {}), gc = glow.getContext('2d')!, gi = gc.createImageData(W, H), gd = gi.data
  const base = make(W, H, c => {
    const img = c.createImageData(W, H), d = img.data
    const put = (o: number, q: RGB, k = 1) => { d[o] = q[0] * k; d[o + 1] = q[1] * k; d[o + 2] = q[2] * k; d[o + 3] = 255 }
    const shine = (o: number, q: RGB, a: number) => { gd[o] = q[0]; gd[o + 1] = q[1]; gd[o + 2] = q[2]; gd[o + 3] = a * 255 }
    for (let sy = 0; sy < H; sy++) for (let sx = 0; sx < W; sx++) {
      let x = sx, y = sy; if (turn) { const q = turn.from((sx + .5) / T, (sy + .5) / T); x = Math.floor(q[0] * T); y = Math.floor(q[1] * T) }
      const tx = Math.floor(x / T), ty = Math.floor(y / T), o = (sy * W + sx) * 4
      if (!open(tx, ty)) { put(o, V); continue }
      const big = noise(x / 52, y / 44, depth), mid = noise(x / 12, y / 10, depth + 1), fine = hash(x >> 1, y >> 1, 3)
      let q: RGB, k = 1
      if (area === 1) {
        // square tiles set on the diagonal, with a bronze lattice every fourth line
        const u = x + y * 1.35, v = x - y * 1.35 + 4096, iu = Math.floor(u / 15), iv = Math.floor(v / 15), fu = u % 15, fv = v % 15, worn = hash(iu, iv, 9)
        if (fu < 1.4 || fv < 1.4) { const brass = (fu < 1.4 && iu % 4 === 0) || (fv < 1.4 && iv % 4 === 0); q = brass && mid > .32 ? level(MET, .25 + fine * .3 + big * .4) : GAP }
        else { q = level(F, .2 + ((iu + iv) % 2 ? .22 : 0) + worn * .22 + (big - .5) * .35 + (fine - .5) * .08); k = fu < 3 ? 1.16 : fu > 13 ? .86 : 1; if (worn > .93) { q = GAP; k = 1.25 } }
      } else if (area === 3) {
        // turned earth in long furrows, laced with roots and dusted with fallen blossom
        const wave = y + noise(x / 60, y / 40, 21) * 46, f = wave % 13, root = Math.abs(noise(x / 26, y / 20, 33) - .5), hair = Math.abs(noise(x / 11, y / 9, 34) - .5)
        q = level(F, .3 + (big - .5) * .5 + (mid - .5) * .3 + (fine - .5) * .16); k = f < 3 ? 1.18 : f > 10.5 ? .74 : 1
        if (root < .022) { q = level(rgbs(L.wall), .5 + (.022 - root) * 14 + (fine - .5) * .2); k = noise(x / 26, (y - 2) / 20, 33) > .5 ? 1.08 : .86 } else if (root < .034) { q = GAP; k = 1 } else if (hair < .01 && big > .45) { q = level(rgbs(L.wall), .42); k = 1 }
        const drift = noise(x / 30, y / 22, 51); if (hash(x >> 1, y >> 1, 52) > 1.22 - drift * .36) { q = level(G, .2 + fine * .45); k = 1 }
      } else {
        // irregular slabs; the kiln's are smaller and split by heat
        const sw = area ? 15 : 21, sh = area ? 11 : 15, gx = Math.floor(x / sw), gy = Math.floor(y / sh)
        let d1 = 99, d2 = 99, id = 0, ox = 0, oy = 0
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = gx + i, b = gy + j, px = (a + .3 + hash(a, b, 11) * .4 + (b & 1) * .5) * sw, py = (b + .32 + hash(a, b, 12) * .36) * sh, ax = Math.abs(x - px) * .74, ay = Math.abs(y - py), e = Math.max(ax, ay) + Math.min(ax, ay) * .4; if (e < d1) { d2 = d1; d1 = e; id = hash(a, b, 13); ox = x - px; oy = y - py } else if (e < d2) d2 = e }
        const edge = d2 - d1
        q = level(F, .24 + id * .36 + (big - .5) * .5 + (mid - .5) * .2 + (fine - .5) * .1)
        k = edge < 3 && -ox * .6 - oy > 0 ? 1.2 : edge < 3 ? .84 : 1
        if (edge < 1.3) { q = GAP; k = 1 }
        const crack = Math.abs(noise(x / 17, y / 15, 40) - .5)
        if (id > .6 && crack < .012) { q = GAP; k = 1 }
        if (area === 2) {
          const heat = noise(x / 40, y / 34, 77) - .56
          if (heat > 0 && (edge < 1.3 || crack < .012)) { q = heat > .12 ? rgb('#ffc35e') : HOT; k = .7 + heat * 2; shine(o, HOT, Math.min(.85, .3 + heat * 3)) } else if (heat > -.05 && edge < 3.2) q = [q[0] + 34, q[1] + 8, q[2]]
          if (heat < -.3) k *= .72
        }
      }
      // growth creeps in from the walls and wherever the map marks it
      const near = Math.min(open(tx - 1, ty) ? 99 : x % T, open(tx + 1, ty) ? 99 : T - x % T, open(tx, ty - 1) ? 99 : y % T, open(tx, ty + 1) ? 99 : T - y % T)
      const marked = m.ground[Math.floor((y + (mid - .5) * 16) / T) * m.w + Math.floor((x + (big - .5) * 24) / T)] === GROUND.moss
      const creep = mid * .62 + fine * .24 + (near < 12 ? (12 - near) / 34 : 0) + (marked ? .24 : 0)
      if (creep > (area === 0 ? .7 : area === 3 ? .76 : .83)) { q = level(G, (creep - .62) * 1.5 + fine * .3); k = 1 }
      if (area === 0) { // standing water in the low spots
        const pool = noise(x / 34, y / 24, 91) + (mid - .5) * .12
        if (pool > .68) { const rip = Math.sin(y * .9 + noise(x / 13, y / 5, 5) * 8); q = [q[0] * .42 + 8, q[1] * .55 + 30, q[2] * .6 + 40]; k = 1; if (pool < .695) q = rgb('#0f2430'); else if (rip > .93) { q = rgb('#77cfc6'); shine(o, HOT, .28) } }
      }
      // tally seals: rings of counted strokes around the arrival point and the stairs
      for (const s of seals) {
        const dx = x - s[0] * T, dy = (y - s[1] * T) * 1.25, r = Math.hypot(dx, dy); if (r > 47 || r < 24) continue
        const a = (Math.atan2(dy, dx) + Math.PI) / 6.2832 * 60, five = Math.floor(a) % 6, band = r > 31 && r < 40
        const on = Math.abs(r - 44) < 1 || Math.abs(r - 27) < .9 || (band && ((five < 4 && a % 1 < .32) || (five < 5 && Math.abs((a % 6) / 4.4 - (r - 31) / 9) < .09)))
        if (on && mid > .24) { q = level(MET, .35 + fine * .5); k = 1; if (s === m.exit) { q = HOT; k = .75; shine(o, HOT, .4) } }
      }
      const shadeN = open(tx, ty - 1) ? 0 : Math.max(0, 1 - (y % T) / 11), side = open(tx - 1, ty) ? 0 : Math.max(0, 1 - (x % T) / 7)
      put(o, q, k * (1 - shadeN * .55) * (1 - side * .3))
    }
    c.putImageData(img, 0, 0); gc.putImageData(gi, 0, 0)
    for (const p of m.props) if (p.kind !== 'stairs' && p.kind !== 'beam' && m.solid[Math.floor(p.y) * m.w + Math.floor(p.x)] === 2) { const [px, py] = turn ? turn.to(p.x, p.y) : [p.x, p.y]; c.globalAlpha = .45; disc(c, px * T + 3, py * T + 2, 11, 5, VOID); c.globalAlpha = 1 }
  })

  // One strip per map row, so a wall sorts against characters as a single image.
  const rows: DungeonArt['rows'] = turn ? standing(m, turn, area, L, lights, flames) : Array.from({ length: m.h }, (_, y) => ({ x: 0, y: y * T - WALL_H, z: y + 1, s: make(W, T + WALL_H, c => {
    for (let x = 0; x < m.w; x++) {
      if (open(x, y)) continue
      const n = open(x, y - 1), e = open(x + 1, y), s = open(x, y + 1), w = open(x - 1, y), ne = open(x + 1, y - 1), nw = open(x - 1, y - 1), se = open(x + 1, y + 1), sw = open(x - 1, y + 1)
      const h = s ? WALL_H : LOW, top = WALL_H - h, X = x * T
      R(c, X, top, T, T + h, VOID)
      if (n || e || s || w || ne || nw || se || sw) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
        const D = T - 1, q = Math.min(n ? j : 99, s ? D - j : 99, w ? i : 99, e ? D - i : 99, nw ? Math.max(i, j) : 99, ne ? Math.max(D - i, j) : 99, sw ? Math.max(i, D - j) : 99, se ? Math.max(D - i, D - j) : 99)
        const wx = X + i, wy = y * T + j, rough = hash(wx >> 2, wy >> 2, 5) * 2.4
        if (q > 5.5 + rough) { if (q < 10 && hash(wx >> 1, wy >> 1, 6) > .72) R(c, wx, top + j, 1, 1, L.wall[0]!); continue }
        const joint = (n || s ? wx : wy) % 11 < 1
        R(c, wx, top + j, 1, 1, joint ? L.wall[0]! : q < 1 ? L.cap[3]! : tone(L.cap, .52 - q * .07 + (hash(wx >> 1, wy >> 1, 7) - .5) * .3))
      }
      if (s) wallFace(c, area, L, X, WALL_H + T - h, h, x, y, lights, flames, open(x - 1, y) || !open(x - 1, y + 1), open(x + 1, y) || !open(x + 1, y + 1))
    }
  }) }))
  // A small blurred copy of the glow feeds the light map, so hot ground lights whoever stands on it.
  const heat = make(Math.ceil(W / 8), Math.ceil(H / 8), c => { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(glow, 0, 0, W / 8, H / 8) })
  return { base, glow, heat, rows, lights, flames }
}

/** Walls for a dungeon standing at an angle: solid blocks with two sides showing, as tall as they can be without hiding a room behind. */
function standing(m: GameMap, turn: Turn, area: number, L: Look, lights: DungeonArt['lights'], flames: DungeonArt['flames']): DungeonArt['rows'] {
  const W = turn.w * T, H = turn.h * T, CUT = 4, TALL = 40, CAP = 11, up = new Uint8Array(W * H), gap = new Uint8Array(W * H), open = (x: number, y: number) => solidAt(m, x, y) !== 1
  const solid = new Uint8Array(W * H), px = new Float32Array(W * H), py = new Float32Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, [a, b] = turn.from((x + .5) / T, (y + .5) / T); px[i] = a; py[i] = b; solid[i] = open(a, b) ? 0 : 1 }
  // pixels to the nearest floor above and below, then the height of every bit of wall
  const above = new Uint8Array(W * H), below = new Uint8Array(W * H)
  for (let x = 0; x < W; x++) { let n = 99; for (let y = 0; y < H; y++) { const i = y * W + x; n = solid[i] ? Math.min(99, n + 1) : 0; above[i] = n } n = 99; for (let y = H - 1; y >= 0; y--) { const i = y * W + x; n = solid[i] ? Math.min(99, n + 1) : 0; below[i] = n } }
  for (let i = 0; i < W * H; i++) {
    if (!solid[i]) continue
    const a = px[i]!, b = py[i]!, X = Math.floor(a), Y = Math.floor(b), u = (a - X) * T, v = (b - Y) * T, D = T, n = open(X, Y - 1), s = open(X, Y + 1), w = open(X - 1, Y), e = open(X + 1, Y)
    const q = Math.min(n ? v : 99, s ? D - v : 99, w ? u : 99, e ? D - u : 99, open(X - 1, Y - 1) ? Math.max(u, v) : 99, open(X + 1, Y - 1) ? Math.max(D - u, v) : 99, open(X - 1, Y + 1) ? Math.max(u, D - v) : 99, open(X + 1, Y + 1) ? Math.max(D - u, D - v) : 99)
    gap[i] = Math.min(99, q); const room = above[i]! + below[i]!
    up[i] = below[i]! <= CAP ? (room > TALL + 6 ? TALL : room > 30 ? 24 : LOW) : q < 6 + hash(Math.floor(a * 4), Math.floor(b * 4), 5) * 2 ? LOW : 0
  }
  const faces = new Map<string, Uint8ClampedArray>()
  /** One tile of wall face, drawn flat with the same art as before and then stood up. */
  const face = (cx: number, cy: number, side: boolean, h: number) => {
    const key = `${cx},${cy},${side},${h}`; let d = faces.get(key); if (d) return d
    const u0 = side ? cy : cx, r0 = side ? cx + 200 : cy, gone = (k: number) => side ? open(cx, cy + k) || !open(cx + 1, cy + k) : open(cx + k, cy) || !open(cx + k, cy + 1), ls: DungeonArt['lights'] = [], fs: DungeonArt['flames'] = []
    const s = make(T, h, c => { c.translate(-u0 * T, 0); wallFace(c, area, L, u0 * T, 0, h, u0, r0, ls, fs, gone(-1), gone(1), h < TALL) }); d = s.getContext('2d')!.getImageData(0, 0, T, h).data; faces.set(key, d)
    const spot = (u: number, out: number) => side ? turn.to(cx + 1 + out, u) : turn.to(u, cy + 1 + out)
    for (const [x, y, n] of fs) { const [gx, gy] = spot(x / T, .06); flames.push([gx * T, gy * T - ((r0 + 1) * T - y), n, gy + .1]) }
    for (const [, , col, r] of ls) { const [gx, gy] = spot(u0 + .5, .3); lights.push([gx, gy - 1, col, r]) }
    return d
  }
  const rgbOf = (h: string) => rgb(h), ramp = (p: string[], v: number) => rgbOf(tone(p, v)), out: DungeonArt['rows'] = []
  for (let y0 = 0; y0 < H; y0 += CUT) {
    let lo = W, hi = -1; for (let y = y0; y < Math.min(H, y0 + CUT); y++) for (let x = 0; x < W; x++) if (up[y * W + x]) { if (x < lo) lo = x; if (x > hi) hi = x }
    if (hi < 0) continue
    const w = hi - lo + 1, h = TALL + CUT + 1
    out.push({ x: lo, y: y0 - TALL - 1, z: (y0 + CUT) / T, s: make(w, h, c => {
      const img = c.createImageData(w, h), d = img.data, put = (x: number, y: number, r: number, g: number, b: number, k = 1) => { const o = ((y - y0 + TALL + 1) * w + x - lo) * 4; if (o < 0 || o >= d.length) return; d[o] = r * k; d[o + 1] = g * k; d[o + 2] = b * k; d[o + 3] = 255 }
      for (let y = y0; y < Math.min(H, y0 + CUT); y++) for (let x = lo; x <= hi; x++) {
        const i = y * W + x, t = up[i]!; if (!t) continue
        const a = px[i]!, b = py[i]!, mx = Math.floor(a * T), my = Math.floor(b * T), q = gap[i]!, rough = (hash(mx >> 1, my >> 1, 7) - .5) * .3, joint = (Math.abs((a % 1) - .5) > Math.abs((b % 1) - .5) ? my : mx) % 11 < 1
        const top = t > LOW ? Math.min(below[i]!, 20) : q, cap = joint && top > 1 ? rgbOf(L.wall[0]!) : top <= 1 ? rgbOf(L.cap[3]!) : ramp(L.cap, .56 - top * .035 + rough); put(x, y - t, cap[0], cap[1], cap[2])
        const j = i + W, next = y + 1 < H ? up[j]! : 0; if (next >= t) continue
        if (y + 1 < H && !solid[j]) {
          const cx = Math.floor(a), cy = Math.floor(b), side = Math.floor(py[j]!) === cy, f = face(cx, cy, side, t), u = Math.min(T - 1, Math.floor((side ? b - cy : a - cx) * T)), lit = side ? .66 : 1.08
          for (let k = 0; k < t; k++) { const o = ((t - 1 - k) * T + u) * 4; put(x, y - k, f[o]!, f[o + 1]!, f[o + 2]!, lit) }
        } else for (let k = next; k < t; k++) { const s = ramp(L.wall, .24 - (t - k) * .004 + rough * .4); put(x, y - k, s[0], s[1], s[2]) }
      }
      c.putImageData(img, 0, 0)
    }) })
  }
  return out
}

function wallFace(c: Ctx, area: number, L: Look, X: number, top: number, h: number, tx: number, ty: number, lights: DungeonArt['lights'], flames: DungeonArt['flames'], endL: boolean, endR: boolean, plain = false) {
  const lit = (i: number, j: number, v: number) => R(c, X + i, top + j, 1, 1, tone(L.wall, v))
  for (let j = 0; j < h; j++) for (let i = 0; i < T; i++) {
    const wx = X + i, wy = ty * 31 + j, n = noise(wx / 13, wy / 9, 60), f = hash(wx >> 1, wy >> 1, 61), fall = .1 - j / h * .26
    if (area === 1) {
      // drawers from floor to ceiling, one for every debt
      const px = wx % 8, py = j % 7, id = hash(Math.floor(wx / 8), Math.floor(j / 7) + ty * 5, 62)
      if (j < 3 || j > h - 4) { R(c, wx, top + j, 1, 1, tone(L.metal, .75 - (j % 4) * .2 + (f - .5) * .2)); continue }
      if (px === 0 || py === 3) lit(i, j, .04); else lit(i, j, .42 + fall + id * .16 + (px === 1 || py === 4 ? .15 : 0) + (f - .5) * .12)
      if ((px === 4 || px === 5) && py === 6) R(c, wx, top + j, 1, 1, L.metal[3]!)
      if (id > .9 && px > 0 && py !== 3) R(c, wx, top + j, 1, 1, py < 2 && px > 1 && px < 7 ? '#e6d8bd' : L.wall[0]!)
    } else if (area === 3) {
      // a living hedge of white trunks, grown so close they became a wall
      const u = wx + noise(wx / 9, wy / 16, 70) * 5, a = u % 8, id = hash(Math.floor(u / 8), ty, 71), mark = hash(Math.floor(u / 8), Math.floor((j + id * 9) / 6), 72) > .55 && (j + Math.floor(id * 9)) % 6 === 0 && a > 1 && a < 6
      if (a < 1.2) lit(i, j, .02); else if (mark) lit(i, j, .12); else lit(i, j, .92 - a * .1 + fall + id * .1 + (f - .5) * .12)
      const leaf = noise(wx / 6, ty * 5, 73) * 20 - 5; if (j < leaf && f > .2) R(c, wx, top + j, 1, 1, tone(L.growth, .95 - j / 26 + (f - .5) * .4)); else if (j > h - 6 && n + f * .4 > .72) R(c, wx, top + j, 1, 1, tone(L.growth, .3 + f * .5))
    } else {
      const bh = area ? 5 : 9, bw = area ? 10 : 17, row = Math.floor(j / bh), a = wx + (row % 2) * (bw >> 1), id = hash(Math.floor(a / bw), row + ty * 7, 63), px = a % bw, py = j % bh
      if (px === 0 || py === bh - 1) lit(i, j, .03); else lit(i, j, .36 + fall + id * .24 + (n - .5) * .26 + (py === 0 ? .2 : px === 1 ? .1 : px === bw - 1 ? -.1 : 0) + (f - .5) * .1)
      if (area === 0) { // water stains and moss hanging from the coping
        const drip = noise(wx / 5, ty * 3, 64) * 24 - 7; if (j < drip && f > .25) R(c, wx, top + j, 1, 1, tone(L.growth, .3 + f * .5 - j / 60)); else if (j > h - 5 && n + f * .3 > .7) R(c, wx, top + j, 1, 1, tone(L.growth, .2 + f * .5))
      } else if (n > .66 && (px === 0 || py === bh - 1)) R(c, wx, top + j, 1, 1, '#ff8a3c')
    }
  }
  for (const [end, i] of [[endL, 0], [endR, 12]] as const) if (end) for (let j = 0; j < h; j++) for (let k = 0; k < 4; k++) R(c, X + i + k, top + j, 1, 1, j % 9 === 8 ? L.wall[0]! : tone(L.cap, .75 - k * .16 - j / h * .3))
  if (endL || endR || plain) return
  const fire = (i: number, j: number, n: number) => flames.push([X + i, (ty + 1) * T - h + j, n, ty + 1.02])
  const roll = hash(tx, ty, 66), at = (r: number, col = L.glow, dy = -.6) => lights.push([tx + .5, ty + 1 + dy, col, r])
  if (tx % 3 !== ty % 3 || roll > .82) return
  if (area === 0) {
    if (roll < .5) { // an ossuary niche with someone in it and a candle for them
      for (let j = 5; j < 23; j++) for (let i = 2; i < 14; i++) { const arch = j < 10 ? 10 - Math.sqrt(Math.max(0, 36 - (i - 7.5) ** 2)) * .85 : 0; if (j - 1 >= arch) R(c, X + i, top + j, 1, 1, i === 2 || j < arch + 1 ? '#0b0f1f' : '#121a30') }
      R(c, X + 1, top + 23, 14, 2, L.cap[2]!); R(c, X + 1, top + 23, 14, 1, L.cap[3]!)
      disc(c, X + 6, top + 18, 3, 3, '#b9b49e'); R(c, X + 4, top + 20, 4, 2, '#8f8a7c'); R(c, X + 5, top + 18, 1, 2, INK); R(c, X + 7, top + 18, 1, 2, INK); R(c, X + 3, top + 16, 3, 1, '#e2dcc4')
      R(c, X + 11, top + 18, 2, 5, '#d8d2b8'); fire(12, 18, 5); at(46)
    } else for (let r = 0; r < 4; r++) for (let j = 0; j < 14 + hash(r, tx, 3) * 13; j++) { const i = 3 + r * 3 + Math.sin(j * .35 + r * 2) * 1.6; R(c, X + i, top + j, 2, 1, tone(['#2a2230', '#4a3838', '#6e5446'], .7 - j / 40)) }
  } else if (area === 1) {
    if (roll < .42) { // sconce
      R(c, X + 6, top + 13, 4, 7, L.metal[1]!); R(c, X + 4, top + 11, 8, 2, L.metal[3]!); fire(8, 12, 11); at(54, L.glow, -1.1)
    } else { // ledger banner, tallied in gold
      for (let j = 2; j < 26; j++) for (let i = 2; i < 14; i++) if (j < 22 || Math.abs(i - 7.5) > (j - 21) * 1.4) R(c, X + i, top + j, 1, 1, i < 3 || i > 12 ? L.metal[2]! : tone(['#5c1f3c', '#7d2b48', '#a2405a'], .75 - i / 22 + (hash(i >> 1, j >> 1, tx) - .5) * .3))
      R(c, X + 1, top + 1, 14, 2, L.metal[3]!); for (let k = 0; k < 4; k++) R(c, X + 5 + k * 2, top + 8, 1, 8, L.metal[3]!); for (let k = 0; k < 9; k++) R(c, X + 4 + k, top + 15 - Math.round(k * .8), 1, 1, L.metal[3]!)
    }
  } else if (area === 3) {
    if (roll < .46) { // ripe fruit, lit from inside
      for (const [i, y, r] of [[4, 11, 2.4], [8, 16, 3], [12, 10, 2.2]] as const) { for (let j = 3; j < y; j++) R(c, X + i, top + j, 1, 1, '#4a3a2c'); disc(c, X + i, top + y, r + 1, r + 1.4, '#a86a24'); disc(c, X + i, top + y, r, r + .4, '#ffc94e'); disc(c, X + i - 1, top + y - 1, 1, 1, '#fff8d8') } at(58)
    } else if (roll < .64) { // somebody who is nearly finished growing
      for (let j = 4; j < 26; j++) { const w = j < 11 ? Math.sqrt(Math.max(0, 1 - ((j - 8) / 4) ** 2)) * 3.4 : j < 14 ? 5.4 : 4.6 - (j - 14) * .12; for (let i = -Math.round(w); i < Math.round(w); i++) R(c, X + 8 + i, top + j, 1, 1, tone(L.wall, .78 - i / w * .2 - (j % 5 === 0 ? .2 : 0))) } R(c, X + 6, top + 8, 1, 1, INK); R(c, X + 9, top + 8, 1, 1, INK); R(c, X + 7, top + 10, 2, 1, INK); for (let k = 0; k < 6; k++) disc(c, X + 4 + hash(k, tx, 5) * 8, top + 3 + hash(k, tx, 6) * 2, 1.6, 1.4, tone(L.growth, .6 + hash(k, tx, 7) * .4))
    }
  } else if (roll < .46) { // furnace mouth
    R(c, X + 1, top + 8, 14, 17, L.metal[1]!); R(c, X + 1, top + 8, 14, 1, L.metal[3]!); for (let j = 10; j < 24; j++) for (let i = 3; i < 13; i++) R(c, X + i, top + j, 1, 1, tone(['#5a1a1c', '#b83a22', '#ff8a3c', '#ffd070'], (j - 9) / 16 + (hash(i, j >> 1, tx) - .5) * .5)); for (let i = 3; i < 13; i += 3) R(c, X + i, top + 10, 1, 14, L.metal[0]!); for (const i of [5, 8, 11]) fire(i, 23, 7 + i % 3 * 2); at(66, '#ff8a3c')
  } else { for (const i of [4, 9]) for (let k = 0; k < 4; k++) R(c, X + i + k, top, 1, h, tone(L.metal, .8 - k * .25)); R(c, X + 3, top + 8, 11, 3, L.metal[2]!); R(c, X + 3, top + 8, 11, 1, L.metal[3]!); R(c, X + 3, top + 20, 11, 2, L.metal[1]!) }
}

/** A turned or draped upright form, lit from the left. */
function form(c: Ctx, cx: number, y0: number, y1: number, half: (y: number) => number, ramp: string[], s: number, fold = 0) {
  for (let y = y0; y < y1; y++) { const w = half(y); for (let x = -Math.round(w); x < Math.round(w); x++) { const u = x / Math.max(1, w); R(c, cx + x, y, 1, 1, tone(ramp, .56 - u * .34 - u * u * .12 + (fold ? Math.sin(x * fold + y * .06) * .11 : 0) + (hash((cx + x) >> 1, y >> 1, s) - .5) * .16)) } }
}
export function dungeonProp(kind: string, v: number, depth: number): Sprite | null {
  const area = areaOf(depth), L = LOOK[area]!, st = L.wall.slice(1), o = (w: number, h: number, f: (c: Ctx) => void) => outline(make(w, h, f), '#0a0814')
  if (area === 3) switch (kind) {
    case 'pillar': return o(58, 78, c => { // a fruit tree that was someone
      for (let k = 0; k < 7; k++) for (let i = 0; i < 9 + k % 3 * 3; i++) R(c, 29 + (k - 3) * (1 + i * .42), 68 + i * .5, 3, 2, tone(L.wall, .7 - i / 26)); form(c, 29, 36, 70, y => 5.4 + Math.pow((y - 36) / 34, 3) * 5 + Math.sin(y * .5 + v) * .7, L.wall.slice(1), 5); for (let i = 0; i < 6; i++) R(c, 25 + hash(i, v, 1) * 6, 42 + i * 4, 4, 1, L.wall[0]!)
      R(c, 27, 43, 1, 2, INK); R(c, 31, 43, 1, 2, INK); R(c, 28, 47, 3, 1, INK); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) R(c, 29 + s * (4 + i) - 1, 40 - i * 1.1, 3, 3, tone(L.wall, .8 - i / 40))
      for (let i = 0; i < 46; i++) { const a = i * 2.4, q = Math.sqrt(i / 46), x = 29 + Math.cos(a) * q * 23, y = 20 + Math.sin(a) * q * 14, r = 4.4 - q; disc(c, x, y + 1.4, r + .6, r, L.growth[0]!); disc(c, x, y, r, r * .85, tone(L.growth, .62 - Math.sin(a) * q * .34 + hash(i, v, 3) * .24)) } for (let i = 0; i < 6; i++) { const x = 12 + hash(i, v, 8) * 34, y = 24 + hash(i, v, 9) * 11; disc(c, x, y, 2.6, 3, '#a86a24'); disc(c, x, y, 2, 2.4, L.glow); R(c, x - 1, y - 1, 1, 1, L.hot) } })
    case 'crystal': return o(30, 36, c => { for (let k = 0; k < 6; k++) form(c, 15, 28 - k * 4, 33 - k * 4, () => 11 - Math.pow(k, 1.5) * .85, ['#6e4a24', '#a87634', '#d9a648', '#f4d27c'], k + v); disc(c, 15, 27, 3, 3, INK); disc(c, 15, 27, 1.6, 1.6, L.glow) })
    case 'urn': return o(24, 32, c => { form(c, 12, 9, 29, y => 5 + Math.sin((y - 8) / 22 * 2.7) * 4.6, ['#6b5a34', '#b98a34', '#f0bb48', '#fff0b0'], v + 12); form(c, 12, 4, 9, () => 4, L.metal, 13); R(c, 6, 15, 12, 8, '#efe6d2'); for (let i = 0; i < 3; i++) R(c, 7, 17 + i * 2, 5 + hash(i, v, 1) * 5, 1, '#6e5a54') })
    case 'petals': return make(28, 18, c => { for (let i = 0; i < 22; i++) R(c, hash(i, v, 1) * 26, hash(i, v, 2) * 16, 2, 1 + (i % 2), tone(L.growth, .45 + hash(i, v, 3) * .55)) })
  }
  switch (kind) {
    case 'lamp': return o(26, 50, c => {
      form(c, 13, 41, 47, y => 5 + (y - 41) * .6, st, 1); form(c, 13, 22, 41, y => 2.6 + Math.abs(y - 31) * .1, st, 2); form(c, 13, 16, 22, y => 8 - (y - 16) * .8, L.metal, 3); R(c, 5, 16, 16, 1, L.metal[3]!)
    })
    case 'pillar': return o(32, 66, c => {
      const t = v % 2 ? 4 : 24; form(c, 16, 54, 63, y => 11 + (y - 54) * .35, st, 4); form(c, 16, t + (v % 2 ? 7 : 0), 54, () => 8, st, 5, 1.5)
      if (v % 2) { form(c, 16, t, t + 7, y => 12 - (y - t) * .4, st, 6); R(c, 4, t, 24, 1, L.cap[3]!) } else for (let i = 0; i < 16; i++) R(c, 8 + i, t - 5 + hash(i >> 1, v, 1) * 7, 1, 8, tone(st, .7 - i / 26))
      R(c, 8, 38, 16, 2, L.metal[2]!); R(c, 8, 38, 16, 1, L.metal[3]!); for (let i = 0; i < 26; i++) { const y = 62 - i, x = 16 + Math.sin(i * .3 + v) * 8; R(c, x, y, 2, 2, tone(L.growth, .3 + hash(i, v, 2) * .5)) }
    })
    case 'statue': return o(38, 62, c => {
      // The Debtors: hooded, faceless, hands held out empty except for a little light
      form(c, 19, 50, 59, y => 14 + (y - 50) * .25, st, 7); R(c, 5, 50, 28, 1, L.cap[3]!); R(c, 15, 53, 8, 3, L.metal[2]!)
      form(c, 19, 22, 50, y => 7 + (y - 22) * .2, L.cap, 8, .9); form(c, 19, 20, 27, y => 9 + (y - 20) * .5, L.cap, 9)
      for (let y = 5; y < 22; y++) { const w = Math.sqrt(Math.max(0, 1 - ((y - 14) / 9.5) ** 2)) * 7; for (let x = -Math.round(w); x < Math.round(w); x++) { const face = Math.abs(x - .5) < w - 2.4 && y > 10; R(c, 19 + x, y, 1, 1, face ? '#0a0814' : tone(L.cap, .66 - x / 18)) } }
      form(c, 12, 31, 35, () => 4, L.cap, 10); form(c, 26, 31, 35, () => 4, L.cap, 11); R(c, 14, 33, 10, 3, L.cap[2]!); R(c, 14, 33, 10, 1, L.cap[3]!); disc(c, 19, 31, 2.4, 3, L.glow); R(c, 18, 30, 2, 2, L.hot)
      if (v > 1) for (let i = 0; i < 20; i++) R(c, 8 + Math.sin(i * .4) * 3, 52 - i, 2, 2, tone(L.growth, .3 + hash(i, v, 4) * .5))
    })
    case 'crystal': return o(34, 44, c => { for (const [x, h, w, k] of [[5, 15, 7, -3], [22, 20, 7, 4], [12, 34, 10, 0]] as const) for (let y = 0; y < h; y++) { const q = Math.min(1, y / 6), lean = k * (1 - y / h); for (let i = 0; i < w; i++) if (Math.abs(i - w / 2 + .5) < w / 2 * q + .2) R(c, x + i + lean, 41 - h + y, 1, 1, i < w * .35 ? L.hot : i < w * .6 ? L.glow : tone([L.wall[2]!, L.wall[4]!, L.glow], .5 - y / h * .3 + hash(i, y >> 2, v) * .3)) } })
    case 'urn': return o(24, 32, c => { form(c, 12, 10, 29, y => 4 + Math.sin((y - 9) / 21 * 2.9) * 5.5, ['#251c30', '#46344f', '#6d5270', '#9b7b93', '#cdb0b8'], v + 12); form(c, 12, 5, 10, y => 5 - (y - 5) * .3, L.metal, 13); R(c, 5, 17, 14, 2, L.metal[2]!); R(c, 5, 17, 5, 1, L.metal[3]!); if (v % 2) for (let i = 0; i < 7; i++) R(c, 12 + i % 3, 19 + i, 1, 1, INK) })
    case 'candles': return o(30, 26, c => { for (const [x, h] of CANDLES) { form(c, x, 23 - h, 23, () => 2, ['#8d7a6a', '#c4b194', '#eadfc2', '#fffbe8'], x); } for (let x = 2; x < 28; x++) R(c, x, 22 + hash(x >> 1, 1, v) * 2, 1, 2, '#c4b194') })
    case 'bones': return o(26, 18, c => { for (let i = 0; i < 4; i++) { const y = 10 + i * 1.5, x = 3 + hash(i, v, 1) * 6; R(c, x, y, 13, 2, ['#9d9682', '#c8c1a8'][i % 2]!); R(c, x - 1, y - 1, 2, 4, '#c8c1a8'); R(c, x + 12, y - 1, 2, 4, '#c8c1a8') } disc(c, 17, 9, 4, 4, '#d8d1b8'); disc(c, 16, 7, 2, 1.6, '#f1ebd4'); R(c, 15, 12, 5, 2, '#a59e8a'); R(c, 15, 9, 2, 2, INK); R(c, 18, 9, 2, 2, INK) })
    case 'rubble': return o(26, 17, c => { for (let i = 0; i < 6; i++) { const x = 2 + hash(i, v, 1) * 15, y = 5 + hash(i, v, 2) * 6, w = 4 + hash(i, v, 3) * 5; R(c, x, y, w, 5, L.wall[2]!); R(c, x, y, w, 2, L.wall[4]!); R(c, x + w - 1, y, 1, 5, L.wall[1]!) } })
    case 'papers': return make(26, 18, c => { for (let i = 0; i < 6; i++) { const x = hash(i, v, 1) * 17, y = hash(i, v, 2) * 11; R(c, x + 1, y + 1, 7, 6, L.gap); R(c, x, y, 7, 6, ['#d9cbb0', '#c2b195', '#ece2c8'][i % 3]!); for (let k = 1; k < 5; k += 2) R(c, x + 1, y + k, 3 + hash(i, k, 3) * 3, 1, '#7b6574') } })
    case 'shrooms': return o(26, 20, c => { for (let i = 0; i < 6; i++) { const x = 4 + hash(i, v, 1) * 18, y = 8 + hash(i, v, 2) * 8, r = 2 + hash(i, v, 3) * 2; R(c, x - 1, y, 2, 4, '#b9c7b6'); disc(c, x, y, r + .6, r, L.growth[2]!); disc(c, x - .5, y - .5, r * .5, r * .5, L.glow) } })
    case 'stairs': return make(72, 60, c => {
      for (let y = 0; y < 60; y++) for (let x = 0; x < 72; x++) { const r = Math.hypot((x - 36) / 35, (y - 30) / 27), a = Math.atan2(y - 30, x - 36); if (r > 1) continue; if (r > .8) { R(c, x, y, 1, 1, Math.floor((a + 4) * 5.1) !== Math.floor((a + 4.05) * 5.1) ? L.gap : tone(L.cap, .9 - (r - .8) * 2.2 - (y > 34 ? .2 : 0) + (hash(x >> 1, y >> 1, 1) - .5) * .25)); continue }
        const i = Math.floor((y - 8) / 6), wide = 27 - i * 2.4; if (Math.abs(x - 36) > wide || i > 6) { R(c, x, y, 1, 1, '#05040c'); continue } const j = (y - 8) % 6; R(c, x, y, 1, 1, j < 1 ? tone(L.cap, .98 - i * .13) : j < 4 ? tone(L.cap, .72 - i * .12 + (hash(x >> 2, i, 2) - .5) * .12) : tone(L.wall, .3 - i * .05)) }
    })
  }
  return null
}
