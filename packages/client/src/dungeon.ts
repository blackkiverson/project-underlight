// Puts a dungeon floor together when it opens: ground, holes, walls that stand up, and everything fixed to them. What each floor is made of is in floors.ts and props.ts.
import { biomeIndex, GROUND } from '@underlight/shared'
import type { GameMap } from '@underlight/shared'
import { T } from './sprites.ts'
import type { Sprite } from './sprites.ts'
import { hash, noise } from './scenery.ts'
import { LOOK } from './looks.ts'
import { rgb } from './pad.ts'
import { O, surfaces } from './floors.ts'
import { cornerWeb, dungeonProp, sprout, wallPiece } from './props.ts'
import type { Piece } from './props.ts'
import { underOf } from './air.ts'
import type { Under } from './air.ts'

export { LOOK } from './looks.ts'
export { dungeonProp } from './props.ts'

/** How high walls stand, and the low edge left where a full wall would hide the room behind it. */
const TALL = 36, SHORT = 18, LOW = 7, /** Depth of the top of a full wall. */ TOP = 12, /** Rows of pixels that sort together. */ CUT = 8
/** A piece of picture to draw, and where it sorts against people. */
export interface Row { s: Sprite; sx: number; sy: number; w: number; h: number; x: number; y: number; z: number }
export interface DungeonArt {
  base: Sprite; /** Added over the lit scene. */ glow: Sprite; /** The same, small and blurred, for the light map. */ heat: Sprite; rows: Row[]; lights: [number, number, string, number][]
  /** Live fire on the walls: x, base y in map pixels, height, and where it sorts. */ flames: [number, number, number, number][]
  under: Under | null; /** Places in map pixels where small things happen. */ spots: [number, number][]
}
const canvas = (w: number, h: number, d?: Uint8ClampedArray<ArrayBuffer>): Sprite => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; if (d) cv.getContext('2d')!.putImageData(new ImageData(d, w, h), 0, 0); return cv }
/** Wall pictures, kept between floors. */
const kept = new Map<string, Piece | null>()
const keep = (k: string, f: () => Piece | null) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k)! }

export function paintDungeon(m: GameMap, depth: number): DungeonArt {
  const L = LOOK[biomeIndex(depth)]!, S = surfaces(L, 1 + depth * 7), mw = m.w, mh = m.h, W = mw * T, H = mh * T, D = W * H, HOT = rgb(L.glow), lights: DungeonArt['lights'] = [], flames: DungeonArt['flames'] = [], rows: Row[] = [], spots: [number, number][] = []
  const tile = (x: number, y: number) => x < 0 || y < 0 || x >= mw || y >= mh ? 1 : m.solid[y * mw + x]!, wall = (x: number, y: number) => tile(x, y) === 1
  // Tiles are square but nothing drawn from them has to be: blending between the middles of tiles rounds every corner.
  const field = (f: (x: number, y: number) => boolean) => { const a = new Uint8Array((mw + 2) * (mh + 2)); for (let y = -1; y <= mh; y++) for (let x = -1; x <= mw; x++) a[(y + 1) * (mw + 2) + x + 1] = f(x, y) ? 1 : 0; return a }
  const at = (a: Uint8Array, x: number, y: number) => { const X = x + 8, Y = y + 8, i = X >> 4, j = Y >> 4, o = j * (mw + 2) + i, p = a[o]!, q = a[o + 1]!, r = a[o + mw + 2]!, s = a[o + mw + 3]!; if (p === q && q === r && r === s) return p; const u = ((X & 15) + .5) / 16, v = ((Y & 15) + .5) / 16; return (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + s * u) * v }
  const ground = (g: number) => field((x, y) => x >= 0 && y >= 0 && x < mw && y < mh && m.ground[y * mw + x] === g), walls = field(wall), ways = ground(GROUND.path), mosses = ground(GROUND.moss), pits = ground(GROUND.pit)
  const solid = new Uint8Array(D)
  for (let j = 0; j <= mh; j++) for (let i = 0; i <= mw; i++) {
    const o = j * (mw + 2) + i, n = walls[o]! + walls[o + 1]! + walls[o + mw + 2]! + walls[o + mw + 3]!, x0 = Math.max(0, i * T - 8), x1 = Math.min(W, i * T + 8), y0 = Math.max(0, j * T - 8), y1 = Math.min(H, j * T + 8); if (!n) continue
    if (n === 4) { for (let y = y0; y < y1; y++) solid.fill(1, y * W + x0, y * W + x1); continue }
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) solid[y * W + x] = at(walls, x, y) > .5 + (S.rough ? (noise(x / 7, y / 7, 90) - .5) * S.rough : 0) ? 1 : 0
  }
  // How far every pixel is from the other side of the nearest edge, in thirds of a pixel.
  const far = new Uint8Array(D).fill(255)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, s = solid[i]!; if ((x + 1 < W && solid[i + 1] !== s) || (y + 1 < H && solid[i + W] !== s) || (x > 0 && solid[i - 1] !== s) || (y > 0 && solid[i - W] !== s)) far[i] = 2 }
  const relax = (i: number, n: number, k: number) => { const q = far[n]! + k; if (q < far[i]!) far[i] = q }
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; relax(i, i - 1, 3); relax(i, i - W, 3); relax(i, i - W - 1, 4); relax(i, i - W + 1, 4) }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; relax(i, i + 1, 3); relax(i, i + W, 3); relax(i, i + W + 1, 4); relax(i, i + W - 1, 4) }
  // Rock above and below every bit of rock, and from that how high it stands.
  const above = new Uint8Array(D), below = new Uint8Array(D), up = new Uint8Array(D)
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) above[i] = solid[i] ? y ? Math.min(250, above[i - W]! + 1) : 250 : 0
  for (let y = H - 1; y >= 0; y--) for (let x = 0, i = y * W; x < W; x++, i++) below[i] = solid[i] ? y < H - 1 ? Math.min(250, below[i + W]! + 1) : 250 : 0
  // only a wall that is a wall on the map stands up: a bump on the side of a cave does not
  const front = (i: number) => { const x = (i % W) >> 4, y = Math.floor(i / W) + below[i]!; return wall(x, (y - 8) >> 4) && !wall(x, (y + 8) >> 4) }
  for (let i = 0; i < D; i++) if (solid[i]) { const run = above[i]! + below[i]! - 1, d = far[i]! / 3; up[i] = below[i]! <= Math.min(TOP, run) && front(i) ? (run > 27 ? TALL : run > 11 ? SHORT : LOW) : d < S.rim + (S.rough ? (hash(i % W >> 2, Math.floor(i / W) >> 2, 5) - .5) * 5 : 0) ? LOW : 0 }
  // full walls turn the corner as a post, so their ends look built and not sliced
  for (let y = 0; y < H; y++) { let last = -99, h = 0; for (let x = 0; x < W; x++) { const i = y * W + x; if (up[i]! > LOW && below[i]! <= TOP) { last = x; h = up[i]! } else if (solid[i] && x - last < 10 && below[i]! > 24) up[i] = Math.max(up[i]!, h) } last = 1e6; for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (up[i]! > LOW && below[i]! <= TOP) { last = x; h = up[i]! } else if (solid[i] && last - x < 10 && below[i]! > 24) up[i] = Math.max(up[i]!, h) } }

  const marks = m.props.filter(p => p.kind === 'mark'), seals = [m.start, m.exit], SEAL = L.metal.map(rgb)
  const d = new Uint8ClampedArray(D * 4), gd = new Uint8ClampedArray(D * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = i * 4, q = far[i]! / 3; O.a = 255; O.gl = 0
    if (solid[i]) {
      S.mass(x, y, q); const k = q < 14 ? .8 : 1; d[o] = O.r * k; d[o + 1] = O.g * k; d[o + 2] = O.b * k; d[o + 3] = O.a; continue
    }
    let pit = at(pits, x, y); if (pit && S.rough) pit += (noise(x / 7, y / 7, 92) - .5) * .3 * (pit < 1 ? 1 : 0)
    let k = 1, way = 0; if (pit <= .5) way = S.rough ? at(ways, Math.round(x + (noise(x / 13, y / 13, 93) - .5) * 17), Math.round(y + (noise(x / 13, y / 13, 94) - .5) * 17)) : at(ways, x, y)
    if (pit > .5) S.pit(x, y, pit, at(pits, x, y - 7))
    else {
      let done = false; for (const p of marks) { const u = x + .5 - p.x * T, v = (y + .5 - p.y * T) * 1.25
        // in the boss's hall it is laid into the floor, two and a half times the size, and faint enough to fight on
        if (p.w > 5) { if (Math.abs(u) < 112 && Math.abs(v) < 112) { S.floor(x, y, q, way, at(mosses, x, y)); const { r, g, b, a, gl } = O; O.a = 255; O.gl = 0; done = true; if (S.mark(u / 2.5, v / 2.5, x, y, p.v)) { O.r = r + (O.r - r) * .5; O.g = g + (O.g - g) * .5; O.b = b + (O.b - b) * .5; O.a = Math.max(a, 200); O.gl *= .4 } else { O.a = a; O.gl = gl } break } continue }
        if (Math.abs(u) < 50 && Math.abs(v) < 50) { S.floor(x, y, q, way, at(mosses, x, y)); O.a = 255; O.gl = 0; done = true; S.mark(u, v, x, y, p.v); break } }
      if (!done) S.floor(x, y, q, way, at(mosses, x, y))
      // counted strokes in rings, where people arrive and where they leave
      for (const s of seals) {
        const u = x + .5 - s[0] * T, v = (y + .5 - s[1] * T) * 1.25, out = s === m.exit ? 14 : 0; if (Math.abs(u) > 64 || Math.abs(v) > 64) continue
        const a = (Math.atan2(v, u) + Math.PI) / 6.28318, c = Math.hypot(u, v), r = (S.ring === 'square' ? Math.max(Math.abs(u), Math.abs(v)) : S.ring === 'six' ? c * Math.cos((((a * 6) % 1) - .5) * 1.0472) * 1.06 : S.ring === 'star' ? c * (1 + Math.abs(((a * 8) % 1) - .5) * .22) * .92 : c) - out, n = a * 60, five = Math.floor(n) % 6
        if ((Math.abs(r - 44) < 1.2 || Math.abs(r - 27) < 1 || (r > 31 && r < 40 && ((five < 4 && n % 1 < .34) || (five < 5 && Math.abs((n % 6) / 4.4 - (r - 31) / 9) < .1)))) && hash(x >> 1, y >> 1, 8) > .1) { const w = s === m.exit ? HOT : SEAL[2 + (hash(x >> 1, y >> 1, 9) > .5 ? 1 : 0)]!; O.r += (w[0] - O.r) * .8; O.g += (w[1] - O.g) * .8; O.b += (w[2] - O.b) * .8; O.a = 255; O.gl = s === m.exit ? .4 : .06 }
      }
      // light comes from the upper left, so walls shade the ground to the right of them and below
      if (y > 12 && x > 9) { if (solid[i - 4 * W - 2]) k = .6; else if (solid[i - 9 * W - 6] || solid[i - 6]) k = .76; else if (q < 2.5) k = .84 }
    }
    d[o] = O.r * k; d[o + 1] = O.g * k * (k < 1 ? 1.03 : 1); d[o + 2] = O.b * k * (k < 1 ? 1.1 : 1); d[o + 3] = O.a
    if (O.gl) { gd[o] = HOT[0]; gd[o + 1] = HOT[1]; gd[o + 2] = HOT[2]; gd[o + 3] = Math.min(1, O.gl) * 255 }
  }
  // the ground remembers what stands on it
  for (const p of m.props) {
    if (p.kind === 'stairs' || p.kind === 'beam' || p.kind === 'mark' || m.solid[Math.floor(p.y) * mw + Math.floor(p.x)] !== 2) continue
    const s = pieceOf(p.kind, p.v, depth), r = (s?.foot ?? 10) + 2, cx = Math.round(p.x * T + r * .24), cy = Math.round(p.y * T + 3), ry = r * .42 + 1
    for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -r; x <= r + 4; x++) { const X = cx + x, Y = cy + y, i = Y * W + X, e = (x / r) ** 2 + (y / ry) ** 2; if (e > 1 || X < 0 || Y < 0 || X >= W || Y >= H || solid[i]) continue; const k = e > .7 ? .8 : .6; d[i * 4] = d[i * 4]! * k; d[i * 4 + 1] = d[i * 4 + 1]! * k; d[i * 4 + 2] = d[i * 4 + 2]! * (k + .07) }
  }

  // Walls, cut into bands a few pixels deep so people can stand between them, and packed into one picture.
  const RH = TALL + CUT + 1, runs: [number, number, number, number, number][] = []; let px = 0, py = 0
  for (let y0 = 0; y0 < H; y0 += CUT) { let from = -1, last = -1; const close = () => { if (from < 0) return; const w = last - from + 1; if (px + w > W) { px = 0; py += RH } runs.push([from, y0, w, px, py]); px += w; from = -1 }
    for (let x = 0; x < W; x++) { let any = 0; for (let y = y0; y < y0 + CUT; y++) any |= up[y * W + x]!; if (any) { if (from < 0) from = x; last = x } else if (from >= 0 && x - last > 20) close() } close() }
  const AH = py + RH, ad = new Uint8ClampedArray(W * AH * 4), atlas = document.createElement('canvas'), INK = L.wall.map(rgb)[0]!
  for (const [x0, y0, w, ax, ay] of runs) {
    for (let y = y0; y < y0 + CUT; y++) for (let x = x0; x < x0 + w; x++) {
      const i = y * W + x, t = up[i]!; if (!t) continue
      const put = (Y: number, k: number) => { const o = ((Y - y0 + TALL + 1 + ay) * W + x - x0 + ax) * 4; ad[o] = O.r * k; ad[o + 1] = O.g * k; ad[o + 2] = O.b * k; ad[o + 3] = 255 }
      const deep = t > LOW ? Math.min(below[i]!, far[i]! / 3 + 1) : far[i]! / 3, inner = t === LOW ? Math.max(0, 1 - Math.max(0, deep - S.rim + 3) * .12) : 1; S.cap(x, y, deep); put(y - t, inner)
      const next = y + 1 < H ? up[i + W]! : 0; if (next >= t) continue
      if (y + 1 < H && !solid[i + W]) {
        // which way this bit of wall faces: the edge falls away to one side on a curve
        const edge = (X: number) => { if (X < 0 || X >= W) return 0; const j = y * W + X; if (solid[j]) return Math.min(5, below[j]! - 1); for (let n = 1; n < 6; n++) if (solid[j - n * W]) return -n; return -5 }, lean = edge(x + 3) - edge(x - 3), lit = 1.04 + Math.max(-.3, Math.min(.16, lean * .035)), row = y >> 4
        for (let j = 0; j < t; j++) { O.gl = 0; S.face(x, t === TALL ? j : t === LOW ? j + TALL - LOW : j < 5 ? j : j + TALL - t, TALL, row); put(y - t + 1 + j, lit * (j > t - 3 ? .72 : 1)) }
      } else for (let j = 0; j < t - next; j++) { if (t > LOW) { S.face(x, j, TALL, y >> 4); put(y - t + 1 + j, .74 - j * .006) } else { O.r = INK[0]; O.g = INK[1]; O.b = INK[2]; put(y - t + 1 + j, 1 - j * .06) } }
    }
    rows.push({ s: atlas, sx: ax, sy: ay, w, h: RH, x: x0, y: y0 - TALL - 1, z: (y0 + CUT) / T })
  }
  atlas.width = W; atlas.height = AH; atlas.getContext('2d')!.putImageData(new ImageData(ad, W, AH), 0, 0)

  // Things on the walls, in the corners, and behind it all.
  const hang = (s: Piece, x: number, y: number, z: number, fire = true) => { rows.push({ s, sx: 0, sy: 0, w: s.width, h: s.height, x: Math.round(x - s.width / 2), y: Math.round(y - s.height), z }); for (const [a, b, n] of s.fires ?? []) if (fire) flames.push([x + a, y + b, n, z + .01]); if (s.shine?.[1]) lights.push([x / T, (y + s.shine[0]) / T, s.shine[2], s.shine[1]]) }
  const grand = m.props.filter(p => p.w === 3 && p.kind !== 'stairs'), busy = (x: number, y: number) => grand.some(p => Math.abs(p.x - x - .5) < 3.4 && Math.abs(p.y - y) < 3)
  for (let y = 1; y < mh - 1; y++) for (let x = 1; x < mw - 1; x++) {
    if (!wall(x, y)) { if (L.id === 'web' && wall(x, y - 1) && wall(x, y - 2) && !busy(x, y)) for (const k of [-1, 1]) if (wall(x + k, y) && wall(x + k, y - 1) && !wall(x - k, y)) { const s = keep(`corner${k}`, () => cornerWeb(k > 0))!; hang(s, (k < 0 ? x * T : x * T + T) - k * s.width / 2, y * T - TALL + s.height, y + .08) } continue }
    // flat, full height, and not two alike side by side
    if (!wall(x, y + 1) && wall(x - 1, y) && wall(x + 1, y) && !wall(x - 1, y + 1) && !wall(x + 1, y + 1) && wall(x, y - 1) && (m.hall && y >= m.hall.y - 1 && y < m.hall.y + 3 && x >= m.hall.x && x < m.hall.x + m.hall.w ? (x - m.hall.x) % 3 === 1 : x % 4 === (y * 3) % 4 && hash(x, y, 66) > .18) && !busy(x, y)) { const v = Math.floor(hash(x, y, 67) * 4), s = keep(`${L.id}w${v}`, () => wallPiece(L, v, TALL)); if (s) hang(s, x * T + 8, (y + 1) * T, y + 1.01) }
    if (S.rough || L.id === 'hoar' || L.id === 'starless' || L.id === 'pit' || L.id === 'choir') { const X = x * T + Math.floor(hash(x, y, 68) * 16), Y = y * T + 12, i = Y * W + X; const wood = L.id === 'wicked' || L.id === 'orchard', few = L.id === 'web' || L.id === 'gate' || L.id === 'choir' || L.id === 'dunes'; if ((wood ? hash(x, y, 69) > .4 : y % 2 === 0 && x % 3 === Math.floor(hash(Math.floor(x / 3), y, 71) * 3) && hash(x, y, 69) > (few ? .72 : .42)) && solid[i] && far[i]! > 40 && far[i]! < 200) { const v = Math.floor(hash(x, y, 70) * 4), s = keep(`${L.id}s${v}`, () => sprout(L, v)); if (s && [-.4, 0, .4].every(f => { const j = i + Math.round(s.width * f); return above[j]! > s.height + 6 && solid[j] })) hang(s, X, Y, Y / T, false) } }
  }
  for (let n = 0, i = 7; n < 9000; n++) { i = (i + 7919 * 13) % D; const eyes = L.id === 'wicked'; if (eyes ? solid[i] && !up[i] && far[i]! > 54 && far[i]! < 120 && n % 4 === 0 : d[i * 4 + 3]! < 200 && !solid[i]) spots.push([i % W, Math.floor(i / W)]) }

  const base = canvas(W, H, d), glow = canvas(W, H, gd), heat = canvas(Math.ceil(W / 8), Math.ceil(H / 8)), hc = heat.getContext('2d')!; hc.imageSmoothingEnabled = true; hc.imageSmoothingQuality = 'high'; hc.drawImage(glow, 0, 0, W / 8, H / 8)
  return { base, glow, heat, rows, lights, flames, under: underOf(L), spots }
}
/** Props are drawn once and shared by the ground, which wants their shadows, and the scene. */
export const pieceOf = (kind: string, v: number, depth: number): Piece | null => keep(`${biomeIndex(depth)}${kind}${v}`, () => dungeonProp(kind, v, depth))
