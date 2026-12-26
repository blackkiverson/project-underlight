// The town's buildings, seen square on: you look down on the roof and straight at the front. Each design is laid on in
// order, wall then roof then trim, with every tile, stone and plank toned on its own.
import { BUILD } from '@underlight/shared'
import type { Prop } from '@underlight/shared'
import { ivy, tub } from './foliage.ts'
import { BLOOM, hash, hx, LEAVES, mix, noise, pick, Pix, ramp, STONE, TIMBER } from './paint.ts'
import type { Col } from './paint.ts'
import type { Solid } from './model.ts'
import { T } from './sprites.ts'

export type House = Solid & { /** Where the smoke comes out, from the middle of the footprint. */ smoke?: [number, number]; /** Panes with a light behind them, the same way. */ panes: [number, number][]; /** How far the tip of the roof stands above the middle of the footprint. */ tall: number }
export const TILES = [ramp('#3a2430', '#5e403a', '#84503f', '#a3654c', '#bd7f5f', '#d6a27c'), ramp('#272a38', '#37414f', '#4a5a66', '#637879', '#82989c', '#adc0bd'), ramp('#2f1f30', '#4b2f40', '#6d424e', '#8c5c5f', '#aa7d77', '#cba597'), ramp('#2b2d34', '#40444a', '#575d5b', '#74776c', '#949382', '#b8b4a0')]
const PLASTER = [ramp('#8f7d78', '#b3a08f', '#d0c0a8', '#e2d0b2', '#f0dab9'), ramp('#7c7d86', '#a0a09f', '#bfbcae', '#d6d0bd', '#e8e1cb'), ramp('#90756c', '#b69583', '#d2b196', '#e3c8a8', '#f1dcba'), ramp('#74808a', '#96a29f', '#b4bcae', '#ced2bd', '#e3e3cc')]
const LIT = ramp('#b0643f', '#dd9148', '#f4bd62', '#ffe08f', '#fff4c9'), GLASS = ramp('#1f2433', '#28303f', '#35434f', '#4b606b'), GOLD = ramp('#6e4a34', '#a87a3a', '#d9a945', '#f0c94f', '#fff0ae'), IRON = ramp('#23222d', '#34343f', '#4c4e5a', '#6e727c', '#9a9fa4')
const ROOFLINE = [hx('#331e2c'), hx('#20222f'), hx('#2a1c2c'), hx('#26282f')], WALLLINE = hx('#33293a')
const DOORS = [ramp('#2c2533', '#4a3a42', '#6d5149', '#8b6a57'), ramp('#1e2b38', '#2e4652', '#41666b', '#5f8a86'), ramp('#3c1b2a', '#6b2c39', '#9a4147', '#bf6459'), ramp('#20302f', '#344b40', '#4f6b4c', '#728c5c')]

class Site {
  p: Pix; seed: number; mood: string; c: number; panes: [number, number][] = []; smoke?: [number, number]; box = 0; /** Doors and windows, which ivy grows round. */ clear: [number, number, number, number][] = []
  constructor(p: Pix, q: Prop) { this.p = p; this.seed = Math.round(q.x * 7 + q.y * 13); this.mood = q.mood ?? 'lit'; this.c = q.c ?? 0; this.box = this.seed }
  plaster(x: number, y: number, w: number, h: number, pal = PLASTER[this.c]!) { const s = this.seed; this.p.ink = WALLLINE; this.p.rect(x, y, w, h, (u, v) => { const n = noise((x + u) / 8, (y + v) / 6, s); return pick(pal, .68 + (n - .5) * .42 - (v < 3 ? .42 : v < 6 ? .22 : 0) - u / w * .1 - (v > h - 4 && hash(u, v, s) > .5 ? .2 : 0)) }) }
  /** Dressed stone in courses. */
  ashlar(x: number, y: number, w: number, h: number, low = 0, tall = 5) { const s = this.seed; this.p.ink = STONE[0]!; this.p.rect(x, y, w, h, (u, v) => { const row = Math.floor(v / tall), j = v % tall, a = x + u + row * 5 + Math.floor(hash(row, 3, s) * 5), id = Math.floor(a / 9), i = a - id * 9; if (j === tall - 1 || i === 8) return STONE[2 - (low > .1 ? 1 : 0)]!; return pick(STONE, .67 - low + (hash(id, row, s) - .5) * .26 + (j === 0 ? .1 : 0) + (i === 0 ? .06 : 0) - (v < 3 ? .26 : 0) - u / w * .08) }) }
  post(x: number, y: number, h: number, w = 3) { this.p.rect(x, y, w, h, (u, v) => TIMBER[u === 0 ? 4 : u === w - 1 ? 2 : hash(x, v >> 2, 3) > .7 ? 4 : 3]!) }
  rail(x: number, y: number, w: number, h = 3) { this.p.rect(x, y, w, h, (u, v) => TIMBER[v === 0 ? 4 : v === h - 1 ? 1 : hash(u >> 2, y, 3) > .7 ? 4 : 3]!) }
  brace(x0: number, y0: number, x1: number, y1: number) { const n = Math.abs(y1 - y0); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; this.p.set(x, y, TIMBER[4]!); this.p.set(x + 1, y, TIMBER[3]!); this.p.set(x + 2, y, TIMBER[2]!) } }
  /** Timbers over a wall, one bay to a window. `style` picks the bracing. */
  frame(x: number, y: number, w: number, h: number, bays: number, style: number) {
    const b = (w - 3) / bays; for (let i = 0; i < bays; i++) { const l = Math.round(x + i * b), r = Math.round(x + (i + 1) * b); if (style === 0 && (i === 0 || i === bays - 1)) this.brace(i ? l + 3 : r - 2, y + 3, i ? r - 2 : l + 2, y + h - 4); else if (style === 1) { this.brace(l + 2, y + h * .62, l + b * .5, y + h - 3); this.brace(r, y + h * .62, l + b * .5 + 1, y + h - 3) } else if (style === 2 && i % 2 === 0) { this.brace(l + 2, y + 3, r - 1, y + h - 3); this.brace(r - 1, y + 3, l + 2, y + h - 3) } }
    for (let i = 0; i <= bays; i++) this.post(Math.round(x + i * b), y, h); this.rail(x, y, w); this.rail(x, y + h - 3, w)
  }
  pane(x: number, y: number, w: number, h: number, lit: boolean, arch = false) {
    const p = this.p, off = (u: number) => arch ? Math.round((w / 2) - Math.sqrt(Math.max(0, w * w / 4 - (u + .5 - w / 2) ** 2)) * .98) : 0
    p.rect(x, y, w, h, (u, v) => { const o = off(u); if (v < o) return -1; if (w > 5 && u === w >> 1 || v === Math.round(h * .45) && h > 7) return TIMBER[1]!; if (lit) return pick(LIT, .86 - v / h * .5 + (hash((x + u) >> 1, (y + v) >> 1, 3) - .5) * .3 - (v <= o ? .4 : 0)); return GLASS[(u + v * .8 + x) % 11 < 2.6 && v < h - 2 ? 3 : (u + v) % 7 < 2 ? 2 : v <= o ? 0 : 1]! })
    if (lit) this.panes.push([x + w / 2, y + h / 2]); this.clear.push([x - 3, y - 3, x + w + 3, y + h + 6])
  }
  /** A window with its frame, sill, shutters and flowers, or whatever has become of them. */
  win(x: number, y: number, w: number, h: number, o: { arch?: boolean; box?: boolean; shutters?: Col[]; stone?: boolean } = {}) {
    const p = this.p, F = o.stone ? [STONE[5]!, STONE[2]!] : [TIMBER[4]!, TIMBER[1]!], lit = this.mood === 'lit' && hash(x, y, this.seed) > .26; x = Math.round(x); y = Math.round(y)
    if (o.arch) p.oval(x + w / 2, y + w / 2, w / 2 + 2, w / 2 + 2, (u, v) => v < 1 ? (u < 0 ? F[0]! : F[1]!) : -1); p.rect(x - 1, y + (o.arch ? w / 2 : -1), w + 2, h + 1 - (o.arch ? w / 2 : -1), u => u === 0 ? F[0]! : F[1]!)
    this.pane(x, y, w, h, lit, o.arch); p.rect(x - 2, y + h, w + 4, 2, (_, v) => v ? F[1]! : F[0]!)
    if (o.shutters) for (const k of [-1, 1]) p.rect(k < 0 ? x - 6 : x + w + 2, y, 4, h, (u, v) => u === 0 ? o.shutters![3]! : v % 3 === 2 ? o.shutters![1]! : o.shutters![2]!)
    if (this.mood === 'shut') { this.plank(x - 3, y + 2, x + w + 2, y + h - 3); this.plank(x - 3, y + h - 3, x + w + 2, y + 1); return }
    if (o.box) this.flowerBox(x - 2, y + h + 1, w + 4, this.mood === 'lit')
  }
  plank(x0: number, y0: number, x1: number, y1: number) { const n = x1 - x0; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; this.p.set(x0 + i, y - 1, hx('#a8937c')); this.p.set(x0 + i, y, hx('#8d7664')); this.p.set(x0 + i, y + 1, hx('#5d4b48')) } this.p.set(x0 + 1, y0, IRON[0]!); this.p.set(x1 - 1, y1, IRON[0]!) }
  flowerBox(x: number, y: number, w: number, alive: boolean) {
    const p = this.p, B = BLOOM[[0, 1, 0, 2, 3][this.box++ % 5]!]!; p.rect(x, y, w, 3, (_, v) => TIMBER[v === 0 ? 4 : v === 2 ? 1 : 2]!)
    if (!alive) { for (let i = 1; i < w; i += 3) p.set(x + i, y - 1, hx('#6a5b52')); return }
    for (let i = -1; i <= w; i++) for (let j = -4; j < 3; j++) { const k = hash(x + i, y + j, 5); if (j < -1 - Math.sin((x + i) * .9) * 1.6 || j > 0 && k > .55) continue; p.set(x + i, y + j, pick(LEAVES[0]!, .72 - (j + 4) / 7 * .4 + (k - .5) * .3)) }
    for (let i = 0; i < w; i += 2) { const k = hash(x + i, y, 9); if (k > .78) continue; const b = y - 3 + Math.floor(k * 6); p.set(x + i, b, B[1]!); p.set(x + i + 1, b, B[1]!); if (k < .5) p.set(x + i, b - 1, B[2]!); else p.set(x + i, b + 1, B[0]!) }
  }
  /** A door standing on the line `foot`, `x` its middle. */
  door(x: number, foot: number, w = 14, h = 26, o: { stone?: boolean; hue?: number; lamp?: boolean } = {}) {
    const p = this.p, D = DOORS[o.hue ?? this.c]!, l = Math.round(x - w / 2), t = foot - h, r = w / 2; this.clear.push([l - 4, t - 4, l + w + 9, foot + 2])
    const inside = (u: number, v: number, g: number) => { const a = u + .5 - w / 2, b = r * .8 - v; return Math.abs(a) <= r + g && (b <= 0 || (a / (r + g)) ** 2 + (b / (r * .8 + g)) ** 2 <= 1) }
    p.rect(l - 3, t - 3, w + 6, h + 3, (u, v) => inside(u - 3, v - 3, 2.6) ? (o.stone === false ? TIMBER[u < 3 || v < 3 ? 4 : 2]! : pick(STONE, .72 - (u > w + 2 ? .2 : 0) + ((v % 5 === 4) ? -.3 : 0) + (hash(u >> 2, v / 5 | 0, 4) - .5) * .2)) : -1)
    p.rect(l, t, w, h, (u, v) => !inside(u, v, 0) ? -1 : v < 2 ? D[0]! : u % 4 === 3 ? D[0]! : (v === 7 || v === h - 7) && u < w - 3 ? IRON[2]! : D[u % 4 === 0 ? 3 : 2]!); p.set(l + w - 3, foot - 11, GOLD[3]!); p.set(l + w - 3, foot - 10, GOLD[1]!)
    p.rect(l - 4, foot - 2, w + 8, 3, (_, v) => STONE[v ? 3 : 6]!)
    if (this.mood === 'shut') { this.plank(l - 3, foot - 19, l + w + 2, foot - 8); this.plank(l - 3, foot - 7, l + w + 2, foot - 18) } else if (o.lamp !== false) this.lantern(l + w + 4, foot - 22, this.mood === 'lit')
  }
  lantern(x: number, y: number, lit: boolean) { this.p.art(x - 1, y - 3, '.i../iii./ggg./gwg./ggg./iii.', { i: IRON[1]!, g: lit ? LIT[3]! : GLASS[1]!, w: lit ? 0xfffbe8 : GLASS[2]! }); if (lit) this.panes.push([x, y]) }
  tone(course: number, id: number, i: number, j: number, wide: number, x: number, y: number, base: number, R: Col[]) { const s = this.seed; if (j === 3 && (i < 1 || i > wide - 2)) return R[0]!; if (j === 3) return pick(R, base - .26 + (hash(id, course, s) - .5) * .12); if (i === wide - 1) return pick(R, base - .24); const gone = this.mood === 'shut' && hash(id, course, s + 5) > .93; return gone ? hx('#2b2430') : pick(R, base + (hash(id, course, s) - .5) * .28 + (j === 0 ? .13 : 0) + (i === 0 ? .05 : 0) + (noise(x / 17, y / 9, s) - .5) * .34) }
  /** A roof plane facing you. `side(v)` says how far each end is drawn in at that height, for hips. */
  slope(x: number, y: number, w: number, h: number, side: (v: number) => number = () => 0, base = .56) {
    const p = this.p, R = TILES[this.c]!, s = this.seed; p.ink = ROOFLINE[this.c]!
    p.rect(x, y, w, h, (u, v) => { const e = side(v); if (u < e || u >= w - e) return -1; if (v === h - 1) return R[0]!; const c = Math.floor(v / 4), a = u + (c & 1) * 3 + 60, id = Math.floor(a / 6); if (noise((x + u) / 7, (y + v) / 5, s + 4) > .84 && hash(u >> 1, v >> 1, s) > .3) return pick(LEAVES[0]!, .25 + hash(u >> 1, v >> 1, s + 1) * .4); return this.tone(c, id, a - id * 6, v % 4, 6, x + u, y + v, base + .1 - v / h * .14 - (u - w / 2) / w * .08, R) })
    const t = side(0); for (let i = t - 1; i < w - t + 1; i++) { const k = (i + 60) % 7; p.set(x + i, y - 2, k === 6 ? R[1]! : R[5]!); p.set(x + i, y - 1, k === 6 ? R[1]! : R[4]!); p.set(x + i, y, k === 6 ? R[0]! : R[2]!) }
    // the eave throws a line of shade on whatever is below it
    for (let i = 0; i < w; i++) for (let j = 0; j < 3; j++) p.glaze(x + i, y + h + j, hx('#2b2740'), .42 - j * .12)
  }
  verge(x: number, y: number, h: number) { this.p.rect(x, y, 2, h, u => TIMBER[u ? 2 : 4]!) }
  /** A roof running away from you behind a gable. `ay` is the height of the ridge, `ey` of the eaves, `deep` how much of it shows. */
  ridge(cx: number, half: number, ay: number, ey: number, deep: number) {
    const p = this.p, R = TILES[this.c]!; p.ink = ROOFLINE[this.c]!
    for (let i = -half; i <= half; i++) { const q = Math.abs(i + .01), f = ay + (ey - ay) * q / half; for (let k = 0; k <= deep; k++) { const y = Math.floor(f) - k, c = Math.floor(q / 4), a = k + (c & 1) * 3, id = Math.floor(a / 6); p.set(cx + i, y, q < 2 ? R[(k + 1) % 7 === 0 ? 1 : i < 0 ? 5 : 4]! : this.tone(c, id + (i < 0 ? 0 : 50), a % 6, Math.floor(q) % 4, 6, cx + i, y, (i < 0 ? .64 : .42) - k / deep * .08, R)) } }
  }
  /** The board or stone edge of a gable. */
  barge(cx: number, half: number, ay: number, ey: number, C: Col[], w = 3) { for (let i = -half; i <= half; i++) { const y = Math.floor(ay + (ey - ay) * Math.abs(i) / half); for (let k = 0; k < w; k++) this.p.set(cx + i, y + k, C[k === 0 ? 2 : k === w - 1 ? 0 : 1]!) } for (let i = -half + 3; i <= half - 3; i++) { const y = Math.floor(ay + (ey - ay) * Math.abs(i) / half) + w; this.p.glaze(cx + i, y, hx('#2b2740'), .4); this.p.glaze(cx + i, y + 1, hx('#2b2740'), .2) } }
  /** The wall inside a gable. */
  gable(cx: number, half: number, ay: number, ey: number, f: (u: number, v: number) => Col) { for (let i = -half; i <= half; i++) for (let y = Math.floor(ay + (ey - ay) * Math.abs(i) / half); y < ey; y++) this.p.set(cx + i, y, f(i, y - ay)) }
  chimney(x: number, y: number, h: number, w = 9) { const p = this.p; p.ink = hx('#2f2836'); p.rect(x, y, w, h, (u, v) => (v % 3 === 2 || (u + (v / 3 & 1) * 2) % 4 === 3) ? hx(u > w - 4 ? '#4b3f49' : '#6b5b5c') : pick(ramp('#6d5a5e', '#8a7270', '#a68b80', '#bfa593'), .8 - u / w * .75 + (hash((u + (v / 3 & 1) * 2) >> 2, v / 3 | 0, x) - .5) * .4)); p.rect(x - 1, y - 2, w + 2, 3, (u, v) => STONE[v === 0 ? 6 : v === 1 ? 4 : 2]!); p.rect(x + 2, y - 5, w - 4, 3, u => hx(u < 2 ? '#bd7f5f' : '#84503f')); this.smoke = [x + w / 2, y - 6] }
  dormer(cx: number, y: number, w = 20) { const h = w / 2 | 0, foot = y + 20; this.ridge(cx, h + 2, y - 2, y + 8, 7); this.plaster(cx - h + 1, y + 7, w - 2, 13); this.gable(cx, h - 1, y + 1, y + 8, () => PLASTER[this.c]![2]!); this.barge(cx, h + 2, y - 1, y + 9, [TIMBER[1]!, TIMBER[3]!, TIMBER[5]!]); this.post(cx - h + 1, y + 9, 11, 2); this.post(cx + h - 3, y + 9, 11, 2); this.win(cx - 3, y + 8, 7, 9); this.p.rect(cx - h, foot - 1, w, 1, TIMBER[1]!) }
  awning(x: number, y: number, w: number, h: number, C: Col[]) {
    const p = this.p; p.ink = mix(C[0]!, hx('#2f2c3a'), .5)
    for (let j = 0; j < h; j++) { const o = Math.floor(j / 3); for (let i = -o; i < w + o; i++) { const s = Math.floor((i + 60) / 5) & 1, S = s ? ramp('#a89a94', '#d6cab6', '#f2e8d2') : C; if (j >= h - 2 && ((i + 60) % 5 === 0 || (i + 60) % 5 === 4) && j === h - 1) continue; p.set(x + i, y + j, S[j >= h - 3 ? 0 : j > h * .55 ? 1 : 2]!) } }
    for (let i = -2; i < w + 2; i++) for (let j = 0; j < 5; j++) p.glaze(x + i, y + h + j, hx('#2b2740'), .5 - j * .08)
  }
  vine(x: number, y: number, w: number, h: number, seed: number, bloom?: Col[]) { if (this.mood === 'shut') bloom = undefined; ivy(this.p, x, y, w, h, seed, bloom, (a, b) => this.clear.some(q => a >= q[0] && a <= q[2] && b >= q[1] && b <= q[3])) }
  sign(x: number, y: number, what: string, C: Col[] = GOLD) { const p = this.p; p.rect(x - 8, y - 2, 15, 1, IRON[1]!); p.set(x - 5, y - 1, IRON[1]!); p.set(x + 4, y - 1, IRON[1]!); p.rect(x - 7, y, 14, 11, (u, v) => u === 0 || v === 0 || u === 13 || v === 10 ? C[2]! : hx('#2c2a3a')); p.art(x - 5, y + 2, what, { a: C[3]!, b: C[4]!, c: C[1]!, r: hx('#d8505c'), t: hx('#7df0d2') }) }
}
const RED = ramp('#8d3b46', '#c2505a', '#dd7370'), TEAL = ramp('#2f5560', '#42757c', '#6ba09c'), OCHRE = ramp('#8a6038', '#bb8a48', '#dcb267')
const LAMPSIGN = '...bb.../..baab../..abba../..abba../..baab../...cc.../..cccc..', LOAF = '......../..aaaa../.abacba./.aaaaaa./.cccccc./......../........', SHUT = [ramp('#22313a', '#35525b', '#4c747a', '#6f9a98'), ramp('#2c2338', '#4b3a55', '#6c557a', '#917a9b'), ramp('#3a222c', '#66353f', '#8f5054', '#b57770'), ramp('#26352f', '#3f5742', '#5d7a52', '#86a067')]

export function house(q: Prop): House {
  const W = q.w * T, D = q.h * T, M = 14, F = 172, p = new Pix(W + M * 2, F + 6), b = new Site(p, q), X = M, cx = X + W / 2, S = SHUT[b.c]!, B = BUILD, top = F - Math.round(D / 2)
  const end = () => { if (b.mood !== 'lit') { const k = b.mood === 'shut' ? .26 : .17, c = hx('#3b3f58'); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.glaze(x, y, c, k) } return Object.assign(p.done(top), { tall: top - Math.floor(p.px.findIndex(v => v !== 0) / p.w), smoke: b.mood === 'lit' && b.smoke ? [b.smoke[0] - M - W / 2, b.smoke[1] - top] as [number, number] : undefined, panes: b.panes.map(([x, y]) => [x - M - W / 2, y - top] as [number, number]) }) }
  const pots = (...xs: number[]) => xs.forEach((x, i) => { tub(p, x, F - 6, 8, 7, TILES[0]!); for (let k = 0; k < 26; k++) { const a = hash(k, i, 3) * 9 - 4.5, y = hash(k, i, 4) * 7; p.set(x + a, F - 6 - y, pick(LEAVES[k & 1]!, .3 + y / 12 + hash(k, 1, 2) * .3)) } if (b.mood === 'lit') for (let k = 0; k < 4; k++) p.set(x - 3 + k * 2, F - 9 - (k * 3) % 5, BLOOM[(i + b.seed) % 4]![1]!) })
  switch (q.v) {
    case B.timber: {
      const gy = F - 34, uy = gy - 29, low = b.c % 2 === 1; if (low) b.ashlar(X + 2, gy, W - 4, 34); else { b.plaster(X + 2, gy, W - 4, 34); b.frame(X + 2, gy, W - 4, 34, Math.round(W / 26), 0) } b.ashlar(X + 1, F - 6, W - 2, 6, .1, 6)
      b.plaster(X, uy, W, 29); b.frame(X, uy, W, 29, Math.round(W / 16), b.c === 2 ? 2 : 1); b.rail(X - 1, gy - 2, W + 2, 4); for (let x = X + 3; x < X + W - 3; x += 7) p.rect(x, gy + 2, 3, 3, u => TIMBER[u ? 2 : 4]!)
      b.slope(X - 6, uy - 42, W + 12, 44, v => v < 14 ? Math.round((14 - v) * .7) : 0); b.chimney(b.seed % 2 ? X + 10 : X + W - 22, uy - 58, 30)
      if (W > 100) for (const k of [-.24, .22]) b.dormer(cx + W * k, uy - 30); else b.dormer(cx, uy - 30)
      const d = b.seed % 2 ? X + W * .3 : X + W * .66; b.door(d, F, 14, 26, { hue: b.c }); for (let x = X + 10; x < X + W - 14; x += 23) if (Math.abs(x + 5 - d) > 17) b.win(x, F - 25, 10, 12, { stone: low, box: true, ...(low ? {} : { shutters: S }) })
      const n = Math.round(W / 32); for (let i = 0; i < n; i++) b.win(X + (i + .5) * W / n - 5, uy + 7, 10, 12, { box: i % 2 === 0 }); b.vine(b.seed % 2 ? X + W - 26 : X, uy + 6, 26, F - uy - 7, b.seed, b.c === 2 ? BLOOM[1] : undefined); pots(d - 14); break }
    case B.gable: {
      const step = b.c % 2 === 1, ey = F - 52, ay = ey - Math.round(W * .52), E = step ? [STONE[2]!, STONE[4]!, STONE[6]!] : [TIMBER[1]!, TIMBER[3]!, TIMBER[5]!]; b.ridge(cx, W / 2 + 6, ay - 1, ey + 5, 34); b.chimney(cx + W * .2, ay - 18, 32, 8)
      const wall = PLASTER[b.c]!; b.plaster(X + 1, ey - 2, W - 2, 54 - 24, wall); b.gable(cx, W / 2 - 1, ay + 3, ey, (u, v) => pick(wall, .66 + (noise(u / 8 + 9, v / 6, b.seed) - .5) * .4 - u / W * .2)); b.ashlar(X + 1, F - 26, W - 2, 26)
      const bays = Math.round(W / 16); b.frame(X + 1, ey - 2, W - 2, 28, bays, 2); for (const [y, k] of [[ey - 16, .66], [ey - 31, .32]] as const) { const hw = Math.floor(W / 2 * k); b.rail(cx - hw, y, hw * 2) } for (let i = -2; i <= 2; i++) { const x = cx + i * W / 6, y = ay + Math.abs(i) * W / 6 * 1.04 + 6; b.post(Math.round(x) - 1, Math.round(y), Math.max(0, ey - Math.round(y)), 2) }
      b.barge(cx, W / 2 + 6, ay - 1, ey + 6, E, 4); if (step) { p.ink = STONE[0]!; for (const k of [-1, 1]) for (let i = 0; i < 5; i++) { const x = cx + k * (W / 2 + 3 - i * (W / 2 + 3) / 5), y = ey + 2 - (i + 1) * (ey - ay) / 5; p.rect(k < 0 ? x - 3 : x - 7, y, 10, 11, (u, v) => STONE[v === 0 ? 6 : v > 8 ? 2 : u === 0 ? 5 : 4]!) } p.rect(cx - 5, ay - 9, 11, 13, (u, v) => STONE[v === 0 ? 6 : u < 2 ? 5 : u > 8 ? 3 : 4]!) } p.rect(cx, ay - (step ? 16 : 9), 1, 8, IRON[1]!); p.rect(cx - 1, ay - (step ? 17 : 10), 3, 2, GOLD[3]!)
      b.win(cx - 5, ey - 27, 11, 14, { arch: true, box: true }); for (const k of W > 85 ? [-.33, 0, .33] : [-.26, .26]) b.win(cx + W * k - 5, ey + 5, 10, 13, { box: true })
      const d = b.seed % 2 ? cx - W * .2 : cx + W * .2; b.door(d, F, 14, 25, { hue: q.owner === 'ilse' ? 1 : b.c }); b.win(d > cx ? X + 10 : X + W - 28, F - 21, 18, 13, { stone: true }); b.vine(d > cx ? X + 1 : X + W - 20, ey - 4, 19, F - ey, b.seed, BLOOM[0]); break }
    case B.shop: {
      const gy = F - 36, uy = gy - 24, C = b.c ? TEAL : RED; b.ashlar(X + 1, gy, W - 2, 36, .06); b.plaster(X, uy, W, 24); b.frame(X, uy, W, 24, 7, 0); b.rail(X - 1, gy - 2, W + 2, 3); b.slope(X - 6, uy - 42, W + 12, 44, v => Math.round((44 - v) * .52)); b.chimney(X + W - 34, uy - 56, 24)
      for (let i = 0; i < 4; i++) b.win(X + (i + .5) * W / 4 - 5, uy + 5, 10, 12, { box: i === 1 || i === 2, shutters: S }); b.dormer(cx, uy - 31, 22)
      const d = X + W - 21; b.door(d, F, 14, 26, { hue: b.c, lamp: false }); b.win(X + 9, F - 25, 27, 17, { stone: true }); b.win(X + 44, F - 25, 27, 17, { stone: true }); b.awning(X + 3, gy - 1, W - 6, 13, C)
      if (b.mood !== 'shut') { p.ink = TIMBER[0]!; p.rect(X + 6, F - 8, 68, 8, (u, v) => TIMBER[v === 0 ? 5 : v === 1 ? 4 : u % 9 === 8 ? 1 : 2]!); for (let i = 0; i < 15; i++) { const g = b.c ? ['#ffe08f', '#7df0d2', '#d9a945'] : ['#dca35e', '#b86f48', '#e9c98a', '#d8505c'], c = hx(b.mood === 'dark' ? '#5b6474' : g[i % g.length]!); p.rect(X + 8 + i * 4.4, F - 11 + (i & 1), 3, 3, (u, v) => v === 0 && u < 2 ? mix(c, 0xffffff, .4) : c) } }
      b.sign(X + W - 4, gy + 6, b.c ? LAMPSIGN : LOAF, b.mood === 'lit' ? GOLD : IRON); break }
    case B.cottage: {
      const wy = F - 34; b.plaster(X + 1, wy, W - 2, 34); b.frame(X + 1, wy, W - 2, 34, Math.round(W / 24), 0); b.ashlar(X, F - 7, W, 7, .06, 7); b.slope(X - 7, wy - 50, W + 14, 54, v => v < 8 ? Math.round((8 - v) * .8) : 0); b.chimney(b.seed % 2 ? X + 6 : X + W - 18, wy - 62, 24, 10); b.dormer(X + W * .27, wy - 32, 22); b.dormer(X + W * .73, wy - 32, 22)
      const boat = q.owner === 'maren', d = cx; b.door(d, F, 14, 26, { hue: q.owner === 'wenna' ? 2 : b.c === 2 ? 3 : 1, stone: false }); b.win(X + 12, F - 25, 13, 13, { box: true, shutters: S }); b.win(X + W - 25, F - 25, 13, 13, { box: true, shutters: S })
      p.ink = ROOFLINE[b.c]!; for (let j = 0; j < 9; j++) for (let i = -12 - j / 3; i <= 12 + j / 3; i++) p.set(d + i, F - 38 + j, b.tone(j >> 2, Math.floor(i / 5), (i + 60) % 5 | 0, j % 4, 5, i, j, .6, TILES[b.c]!)); for (const k of [-13, 12]) b.post(d + k, F - 29, 29, 2)
      if (boat) { for (let i = 0; i < 3; i++) { p.line(X + W - 4 + i * 3, F, X + W - 8 + i * 2, F - 30, TIMBER[5]!); p.rect(X + W - 5 + i * 3, F - 3, 2, 4, TIMBER[4]!) } p.oval(X + 5, F - 17, 4.4, 4.4, (u, v) => Math.hypot(u, v) < 2 ? -1 : Math.floor(Math.atan2(v, u) * 1.3) & 1 ? hx('#d8505c') : hx('#e8e1cb')) } else b.vine(X + W - 30, wy + 3, 30, 30, b.seed, BLOOM[3]); pots(X + 6, X + W - 7); break }
    case B.stone: {
      const wy = F - 62; b.slope(X - 3, wy - 34, W + 6, 38); p.ink = STONE[0]!; for (let x = X; x < X + W; x += 11) p.rect(x, wy - 5, 7, 7, (u, v) => STONE[v === 0 ? 6 : u > 5 ? 3 : 5]!); b.ashlar(X, wy, W, 62); p.rect(X - 1, wy, W + 2, 3, (_, v) => STONE[v === 0 ? 6 : v === 1 ? 4 : 1]!); p.rect(X - 1, F - 34, W + 2, 2, (_, v) => STONE[v ? 2 : 6]!)
      for (const x of [X - 2, X + W - 7]) p.rect(x, wy + 12, 9, 50, (u, v) => v < 8 && u > v + 1 ? -1 : STONE[u === 0 ? 6 : u > 6 ? 2 : v % 7 === 6 ? 3 : 5]!)
      const d = cx, arch = (r: number, c: Col | ((u: number, v: number) => Col)) => { for (let i = -r; i <= r; i++) { const t = F - 14 - Math.round(Math.sqrt(Math.max(0, (r * 1.75) ** 2 - (Math.abs(i) + r * .75) ** 2)) * 1.12); for (let y = t; y < F; y++) p.set(d + i, y, typeof c === 'number' ? c : c(i, y - t)) } }; arch(17, (u, v) => STONE[v < 2 ? 6 : (v + Math.abs(u)) % 6 === 5 ? 2 : u < 0 ? 5 : 4]!); arch(12, (u, v) => v < 4 ? hx('#1b1a28') : u % 5 === 0 ? DOORS[0]![0]! : Math.abs(u) < 1 ? hx('#1b1a28') : (v % 14 === 8) ? IRON[3]! : DOORS[0]![u < 0 ? 3 : 2]!); p.set(d - 3, F - 12, GOLD[3]!); p.set(d + 3, F - 12, GOLD[3]!); p.rect(d - 19, F - 2, 38, 3, (_, v) => STONE[v ? 3 : 6]!)
      for (const k of [-1, 1]) { b.win(d + k * 32 - 4, F - 27, 8, 17, { arch: true, stone: true }); b.win(d + k * 32 - 4, wy + 9, 8, 14, { arch: true, stone: true }); b.win(d + k * 13 - 4, wy + 7, 8, 11, { arch: true, stone: true }) } if (b.mood !== 'shut') { b.lantern(d - 21, F - 22, b.mood === 'lit'); b.lantern(d + 21, F - 22, b.mood === 'lit') } b.chimney(X + W - 20, wy - 50, 24); b.vine(X, wy + 10, 28, 52, b.seed); break }
    case B.tower: {
      const r = 27, ty = F - 92, R = TILES[b.c]!; b.c = 0; b.ashlar(X + 40, F - 34, W - 40, 34, .05); b.slope(X + 38, F - 60, W - 34, 28); b.win(X + W - 20, F - 24, 10, 12, { stone: true, box: true }); b.c = q.c ?? 0
      const c = X + r + 2; p.ink = STONE[0]!; p.rect(c - r, ty, r * 2, 92, (u, v) => { const n = (u - r + .5) / r, a = Math.asin(n) * r, row = Math.floor(v / 5), k = a + row * 5, id = Math.floor(k / 9), bow = Math.sqrt(1 - n * n); if (v > 92 - 3 + bow * 4 - 1) return -1; if (v % 5 === 4 || k - id * 9 > 8) return STONE[n > .5 ? 1 : 2]!; return pick(STONE, .66 - n * .3 - (n < -.8 ? .12 : 0) + (hash(id, row, 7) - .5) * .22 + (v % 5 === 0 ? .08 : 0)) })
      for (const [y, h, g] of [[ty + 26, 3, 2], [ty + 2, 22, 4]] as const) p.rect(c - r - g, y, (r + g) * 2, h, (u, v) => { const n = (u - r - g + .5) / (r + g); return h < 5 ? pick(STONE, .9 - n * .4 - v * .16) : v < 2 || v > h - 3 ? TIMBER[n < -.2 ? 4 : 2]! : Math.floor(Math.asin(n) * 5.2 + 20.5) !== Math.floor(Math.asin(Math.min(1, n + .055)) * 5.2 + 20.5) ? TIMBER[n < 0 ? 4 : 2]! : pick(PLASTER[0]!, .72 - n * .34 - (v < 6 ? .2 : 0)) })
      for (const k of [-15, 0, 15]) b.win(c + k - 3, ty + 7, 7, 11, { arch: true }); p.ink = ROOFLINE[b.c]!; for (let j = 0; j < 58; j++) { const u = j / 58, half = 2 + Math.pow(u, 1.12) * (r + 7) + (u > .86 ? (u - .86) * 14 : 0), sag = 5; for (let i = -Math.floor(half); i <= half; i++) { const n = i / half, y = ty - 52 + j + Math.sqrt(1 - n * n) * sag * u, a = Math.asin(n) * 8 + (j >> 2 & 1) * .5 + 40, id = Math.floor(a); p.set(c + i, y, b.tone(j >> 2, id, Math.floor((a - id) * 6), j % 4, 6, i, j, .6 - n * .28, R)) } }
      p.rect(c, ty - 64, 1, 14, IRON[2]!); p.rect(c - 1, ty - 53, 3, 3, GOLD[3]!); for (let i = 0; i < 12; i++) for (let j = 0; j < 7 - Math.abs(i - 3) * .3 - (i > 8 ? 2 : 0); j++) p.set(c + 1 + i, ty - 64 + j + Math.round(Math.sin(i * .7)), hx(j < 2 ? '#8fcfc0' : '#4f9a92'))
      b.door(c, F + 1, 15, 27, { hue: 2 }); b.win(c - 4, ty + 38, 8, 14, { arch: true, stone: true, box: true }); b.vine(c - r, ty + 32, 26, 60, 5, BLOOM[1]); b.smoke = undefined; break }
    case B.smithy: {
      const wy = F - 36; b.chimney(X + 16, wy - 66, 60, 19); b.ashlar(X, wy, W, 36, .1); b.slope(X - 6, wy - 38, W + 12, 42); b.chimney(X + 14, wy - 68, 40, 19)
      // the open front: dark inside, with the fire at the back of it
      p.rect(X + 34, wy + 5, W - 44, 31, (u, v) => { const d = Math.hypot(u - 14, (v - 18) * 1.3); return d < 5 ? LIT[3]! : d < 8 ? LIT[1]! : d < 13 ? hx('#7a4038') : d < 21 && hash(u >> 1, v >> 1, 3) > .3 ? hx('#4d2f38') : hx(v < 3 ? '#1d1a28' : '#2a2433') }); b.panes.push([X + 48, F - 14]); p.rect(X + 38, F - 7, 22, 7, (u, v) => STONE[v === 0 ? 5 : u % 7 === 6 ? 1 : 2]!); for (let i = 0; i < 6; i++) { const x = X + 66 + i * 5, n = 6 + (i * 5) % 7; p.rect(x, wy + 9, 1, n, IRON[3]!); p.rect(x - 1, wy + 8 + n, 3, 2, IRON[4]!) } b.rail(X + 63, wy + 7, 32, 2)
      for (const x of [X + 31, X + 64, X + W - 11]) b.post(x, wy + 2, 34, 4); b.rail(X + 30, wy + 2, W - 38, 4); b.win(X + 9, F - 25, 12, 12, { stone: true, box: false }); b.sign(X + W - 2, wy + 8, '......../bbbbbbb./.aaaaa../...a..../..aaa.../.aaaaa../........', IRON); break }
    case B.vault: {
      const wy = F - 46; p.ink = hx('#203438'); const C = ramp('#26444a', '#38636a', '#4f8583', '#73a99d', '#a4cfba'); p.rect(cx - 34, wy - 16, 68, 18, (u, v) => STONE[v < 2 ? 6 : u % 11 === 10 ? 2 : u > 50 ? 3 : 4]!); for (let x = 0; x < 6; x++) b.pane(cx - 30 + x * 11, wy - 11, 6, 9, b.mood === 'lit')
      p.oval(cx, wy - 16, 35, 34, (u, v) => { if (v > 0) return -1; const n = u / 35 / Math.sqrt(Math.max(.02, 1 - (v / 34) ** 2)), rib = Math.asin(Math.max(-1, Math.min(1, n))) * 3.6 + .5; return Math.abs(rib - Math.round(rib)) < .1 ? C[4]! : pick(C, .6 - n * .34 - v / 34 * .18 + (noise(u / 6, v / 5, 3) - .5) * .3) }); p.rect(cx - 3, wy - 58, 7, 9, (u, v) => STONE[u < 2 ? 6 : u > 5 ? 2 : 4]!); p.oval(cx + .5, wy - 60, 4, 4, u => GOLD[u < 0 ? 4 : 2]!)
      b.ashlar(X, wy, W, 46, 0, 7); p.rect(X - 2, wy - 3, W + 4, 6, (u, v) => STONE[v === 0 ? 6 : v === 5 ? 1 : v > 3 ? 3 : (u >> 1) % 3 ? 5 : 4]!); p.rect(X - 2, F - 7, W + 4, 7, (u, v) => STONE[v === 0 ? 6 : v === 3 ? 2 : 4]!)
      for (const k of [-.43, -.27, .27, .43]) p.rect(cx + W * k - 4, wy + 3, 8, 37, (u, v) => v < 3 || v > 34 ? STONE[u < 4 ? 6 : 4]! : u === 0 || u === 7 ? -1 : STONE[u < 3 ? 6 : u < 5 ? 5 : 3]!)
      // the round door, thicker than it is tall
      const dy = F - 21; p.oval(cx, dy, 20, 20, (u, v) => STONE[Math.atan2(v, u) * 4 % 1 > .86 ? 1 : u + v < 0 ? 6 : 3]!); p.oval(cx, dy, 16, 16, IRON[1]!); p.oval(cx, dy, 15, 15, (u, v) => { const d = Math.hypot(u, v), a = (Math.atan2(v, u) / 6.283 * 12 + 24.5) % 1; return d > 12 ? (Math.abs(a - .5) < .16 ? GOLD[4]! : IRON[u + v < 0 ? 4 : 2]!) : d > 10.6 ? IRON[0]! : pick(IRON, .72 - (u + v) / 30) }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; p.line(cx, dy, cx + Math.cos(a) * 8, dy + Math.sin(a) * 8, GOLD[2]!, 2) } p.oval(cx + .5, dy + .5, 3.4, 3.4, (u, v) => GOLD[u + v < 0 ? 4 : 2]!); p.rect(cx - 14, F - 3, 28, 4, (_, v) => STONE[v === 0 ? 6 : 3]!)
      b.lantern(cx - 25, F - 24, true); b.lantern(cx + 25, F - 24, true); break }
    case B.chapel: {
      const ey = F - 46, ay = ey - 40, E = [STONE[2]!, STONE[5]!, STONE[6]!]; b.ridge(cx, W / 2 - 2, ay - 1, ey + 6, 36)
      b.ashlar(X + 8, ey, W - 16, 46); p.ink = STONE[0]!; b.gable(cx, W / 2 - 8, ay + 4, ey + 1, (u, v) => { const row = v / 5 | 0, a = u + 200 + row * 5, id = a / 9 | 0; return v % 5 === 4 || a % 9 === 8 ? STONE[2]! : pick(STONE, .68 + (hash(id, row, 5) - .5) * .24 - u / 200) }); b.barge(cx, W / 2 - 3, ay - 1, ey + 5, E, 4)
      for (const k of [-1, 1]) { const x = cx + k * (W / 2 - 6); p.rect(x - 6, ey - 8, 12, 54, (u, v) => STONE[v === 0 ? 6 : v % 6 === 5 ? 2 : u < 3 ? 6 : u > 9 ? 3 : 4]!); p.ink = ROOFLINE[1]!; for (let j = 0; j < 22; j++) for (let i = -Math.floor(j * .32); i <= j * .32; i++) p.set(x + i, ey - 30 + j, TILES[1]![i < 0 ? 4 : j % 4 === 3 ? 1 : 2]!); p.set(x, ey - 32, GOLD[3]!); p.set(x, ey - 31, GOLD[2]!); p.ink = STONE[0]!; b.win(x - 2, ey + 4, 5, 13, { arch: true, stone: true }) }
      p.oval(cx + .5, ey - 7, 11, 11, (u, v) => STONE[u + v < 0 ? 6 : 3]!); p.oval(cx + .5, ey - 7, 9, 9, (u, v) => { const d = Math.hypot(u, v), a = Math.floor((Math.atan2(v, u) / 6.283 + 1) * 8 + .5); if (Math.abs(((Math.atan2(v, u) / 6.283 + 1) * 8 + .5) % 1 - 0) < .14 && d > 3 || Math.abs(d - 4) < .6) return STONE[1]!; return d < 3.4 ? 0xfff4c9 : hx(['#7df0d2', '#a994dc', '#f0c94f', '#f09aa8'][a % 4]!) }); b.panes.push([cx, ey - 7])
      // the bell, over the ridge
      p.rect(cx - 7, ay - 18, 15, 20, (u, v) => u > 3 && u < 11 && v > 5 && v < 17 ? hx('#262436') : STONE[v === 0 ? 6 : u < 2 ? 6 : u > 12 ? 3 : 5]!); p.art(cx - 2, ay - 12, '..a../.aab./.aab./aaabc/..c..', { a: GOLD[3]!, b: GOLD[2]!, c: GOLD[1]! }); p.ink = ROOFLINE[1]!; for (let j = 0; j < 13; j++) for (let i = -Math.floor(j * .8); i <= j * .8; i++) p.set(cx + i, ay - 31 + j, TILES[1]![j % 4 === 3 ? 1 : i < 0 ? 4 : 3]!); p.rect(cx, ay - 37, 1, 7, GOLD[2]!)
      b.door(cx, F, 18, 28, { hue: 1, lamp: false }); b.lantern(cx - 15, F - 21, true); b.lantern(cx + 16, F - 21, true); b.vine(X + 14, ey + 8, 20, 38, 3); break }
    default: guildHall(b, X, W, F)
  }
  return end()
}
/** Three guilds under one roof: stone arches below, timber above, a great gable in the middle and a lantern tower on top. */
function guildHall(b: Site, X: number, W: number, F: number) {
  const p = b.p, cx = X + W / 2, gy = F - 40, uy = gy - 30, ry = uy - 36
  b.slope(X - 7, ry, W + 14, 38, v => v < 16 ? Math.round((16 - v) * .8) : 0); b.chimney(X + 14, ry - 14, 24, 11); b.chimney(X + W - 26, ry - 14, 24, 11)
  b.ashlar(X, gy, W, 40); b.plaster(X - 1, uy + 2, W + 2, 28, PLASTER[0]!); b.frame(X - 1, uy + 2, W + 2, 28, 12, 1); b.rail(X - 3, gy - 2, W + 6, 4); for (let x = X; x < X + W; x += 8) p.rect(x, gy + 2, 4, 4, (u, v) => TIMBER[u ? v > 2 ? 1 : 2 : 4]!)
  // the middle bay stands forward, all stone, with a tall gable
  const ay = uy - 38, half = 40; b.ridge(cx, half + 5, ay - 2, uy + 7, 26); b.ashlar(cx - half, uy, half * 2, 70); b.gable(cx, half, ay + 2, uy + 1, (u, v) => { const row = v / 5 | 0, a = u + 200 + row * 5, id = a / 9 | 0; return v % 5 === 4 || a % 9 === 8 ? STONE[2]! : pick(STONE, .7 + (hash(id, row, 5) - .5) * .24 - u / 260) }); b.barge(cx, half + 5, ay - 2, uy + 6, [STONE[2]!, STONE[5]!, STONE[6]!], 5)
  // a clock that has only one hand
  p.oval(cx + .5, uy - 9, 12, 12, (u, v) => GOLD[u + v < 0 ? 4 : 1]!); p.oval(cx + .5, uy - 9, 10, 10, (u, v) => { const d = Math.hypot(u, v), a = ((Math.atan2(v, u) / 6.283 + 1) * 12 + .5) % 1; return d > 7 && a < .3 ? hx('#574641') : hx(d > 9 ? '#d0c0a8' : '#f4e8cc') }); p.line(cx, uy - 9, cx + 4, uy - 15, IRON[0]!, 2); p.set(cx, uy - 9, GOLD[2]!)
  for (const k of [-24, -7, 10]) b.win(cx + k, uy + 11, 13, 16, { arch: true, stone: true, box: k === -7 }); for (const x of [X + 7, X + 31, X + W - 41, X + W - 17]) b.win(x, uy + 9, 11, 14, { box: true })
  // three great arches, the middle one open
  for (const [x, r, open] of [[cx, 14, 1], [cx - 27, 9, 0], [cx + 27, 9, 0]] as const) for (const [q, ring] of [[r + 4, 1], [r, 0]] as const) for (let i = -q; i <= q; i++) { const t = F - 13 - Math.round(Math.sqrt(q * q - i * i) * 1.15); for (let y = t; y < F; y++) p.set(x + i, y, ring ? STONE[y - t < 2 ? 6 : (y + Math.abs(i)) % 6 === 5 ? 2 : i < 0 ? 5 : 4]! : open ? (y - t < 2 || i === 0 ? DOORS[0]![0]! : y < F - 20 ? ((i + 60) % 6 === 0 || y === F - 21 ? TIMBER[1]! : pick(LIT, .8 - Math.abs(i) / 40)) : (i + 60) % 4 === 0 ? DOORS[0]![0]! : y === F - 7 || y === F - 15 ? IRON[3]! : DOORS[0]![i < 0 ? 3 : 2]!) : y > F - 4 ? STONE[4]! : (i % 4 === 0 || y % 5 === 0) ? IRON[1]! : pick(LIT, .62 - (F - y) / 50)) }
  p.rect(cx - 20, F - 2, 40, 3, (_, v) => STONE[v ? 4 : 6]!); p.set(cx - 3, F - 11, GOLD[3]!); p.set(cx + 3, F - 11, GOLD[3]!); b.panes.push([cx, F - 24], [cx - 27, F - 12], [cx + 27, F - 12])
  // the bank: a barred window under a coin, on the left
  p.rect(X + 14, F - 25, 24, 17, (u, v) => u < 2 || v < 2 || u > 21 || v > 14 ? GOLD[u < 2 || v < 2 ? 3 : 1]! : u % 4 === 1 ? GOLD[2]! : pick(LIT, .8 - v / 24)); p.rect(X + 11, F - 8, 30, 3, (_, v) => STONE[v ? 3 : 6]!); b.panes.push([X + 26, F - 17]); p.ink = GOLD[0]!; p.oval(X + 26.5, F - 34, 8, 8, (u, v) => GOLD[u + v < -3 ? 4 : u + v > 5 ? 1 : 3]!); p.art(X + 23, F - 38, '..c../.ccc./c.c../.ccc./..c.c/.ccc./..c..', { c: GOLD[0]! }); p.ink = STONE[0]!
  b.win(X + W - 38, F - 25, 11, 15, { stone: true, box: true }); b.win(X + W - 20, F - 25, 11, 15, { stone: true, box: true })
  // the three banners
  for (const [x, a, c, d, m] of [[X + 51, '#8a5f2c', '#d99a3c', '#f2c35c', '..a..:.aaa.:aaaaa:..a..:..a..'], [cx - .5, '#2f5f50', '#4f9376', '#86c79d', 'a...a:.a.a.:..a..:.a.a.:a...a'], [X + W - 51, '#543a78', '#8662ae', '#b794d8', '.aaa.:a...a:a.a.a:a...a:.aaa.']] as const) {
    const y0 = x > cx - 5 && x < cx + 5 ? uy + 29 : uy + 26, w = 13, n = x > cx - 5 && x < cx + 5 ? 13 : 32; if (n < 20) { continue } p.ink = hx(a); p.rect(x - 8, y0 - 2, 17, 2, (_, v) => GOLD[v ? 1 : 4]!); p.rect(x - 6, y0, w, n, (u, v) => v > n - 7 + Math.abs(u - 6) * -1 + 6 ? -1 : u === 0 || u === w - 1 ? GOLD[3]! : hx(u < 4 ? d : u > 9 ? a : c)); p.art(x - 2, y0 + 8, m.replaceAll(':', '/'), { a: hx('#fbeecb') })
  }
  // the green guild hangs from the gable, over the door
  p.ink = hx('#2f5f50'); p.rect(cx - 9, gy - 4, 19, 2, (_, v) => GOLD[v ? 1 : 4]!); p.rect(cx - 7, gy - 2, 15, 20, (u, v) => v > 13 + Math.abs(u - 7) ? -1 : u === 0 || u === 14 ? GOLD[3]! : hx(u < 5 ? '#86c79d' : u > 10 ? '#2f5f50' : '#4f9376')); p.art(cx - 2, gy + 2, 'a...a/.a.a./..a../.a.a./a...a', { a: hx('#fbeecb') })
  // the lantern tower on the ridge
  p.ink = STONE[0]!; const ty = ay - 30; p.rect(cx - 11, ty + 14, 23, 20, (u, v) => STONE[v === 0 ? 6 : v % 5 === 4 ? 2 : u < 4 ? 6 : u > 18 ? 3 : 4]!); for (const k of [-7, 2]) b.pane(cx + k, ty + 17, 5, 11, true, true); p.ink = ROOFLINE[1]!; for (let j = 0; j < 27; j++) { const h = Math.floor(1 + j * .42 + (j > 21 ? (j - 21) * .8 : 0)); for (let i = -h; i <= h; i++) p.set(cx + i, ty - 11 + j, b.tone(j >> 2, Math.floor((i + 60) / 5), (i + 60) % 5, j % 4, 5, i, j, i < 0 ? .66 : .42, TILES[1]!)) } p.rect(cx, ty - 20, 1, 10, GOLD[2]!); p.rect(cx - 1, ty - 14, 3, 2, GOLD[3]!); b.vine(X + W - 30, gy + 2, 30, 38, 8, BLOOM[0])
}
