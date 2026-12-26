import { biomeIndex, veiled } from '@underlight/shared'
import { Theatre } from './theatre.ts'
import { fit, FOUNTAIN, CLASSES, DEBTORS, SHIELD, stamMax, ENEMIES, NPCS, RARITY_COLOUR, rnd, solidAt, WICK, MATS } from '@underlight/shared'
import { prefs } from './prefs.ts'
import type { ClassId, DebtorId, Element, Enemy, GameEvent, GameMap, Prop, World } from '@underlight/shared'
import { helper } from './thralls.ts'
import { creature, DIRS, facing, FOLK, GLOW, hero, HIDES, person, posesOf, towns } from './cast.ts'
import { lookOf, starterLook } from './figures.ts'
import type { Look } from './figures.ts'
import type { Solid } from './model.ts'
import { disc, make, prop, R, shade, T, tint } from './sprites.ts'
import { hash, letter, paintCity, ringAt } from './scenery.ts'
import { house } from './build.ts'
import type { House } from './build.ts'
import { bush, flower, hedge, reeds, tree } from './foliage.ts'
import { basin, drawFountain, floorLight } from './fountain.ts'
import { GLYPHS } from './paint.ts'
import { gate, runelight, runestone, thing } from './things.ts'
import { lode } from './village.ts'
import { LOOK, paintDungeon, pieceOf } from './dungeon.ts'
import { drawAir, drawUnder } from './air.ts'
import type { DungeonArt } from './dungeon.ts'
import type { Ctx, Sprite } from './sprites.ts'

export const EL_COLOUR: Record<Element, string> = { phys: '#f1ead8', fire: '#ff8b3d', frost: '#9fe3ff', storm: '#ffe45e', radiant: '#fff0b0', void: '#c58bff' }
export const bandOf = (depth: number) => LOOK[biomeIndex(depth)]!

const cache = new Map<string, Sprite>()
const get = (k: string, f: () => Sprite) => { let s = cache.get(k); if (!s) cache.set(k, (s = f())); return s }
const solid = (k: string, f: () => Solid) => get(k, f) as Solid
export const lookSprite = (l: Look, pose: string, dir = 1) => solid(`h${l.key}${pose}${dir}`, () => hero(l, pose, dir))
export const heroSprite = (cls: ClassId) => lookSprite(starterLook(cls), 'i0', 1)
export const debtorSprite = (id: DebtorId, dir = 1, pose = 'i0') => solid(`d${id}${pose}${dir}`, () => person(FOLK[id]!, {}, pose, dir))
/** A tongue of fire, different every frame. x and y are the bottom middle. */
function flame(c: Ctx, x: number, y: number, h: number, col: string, hot: string, t: number, seed: number) {
  const n = h * (.86 + Math.sin(t * 13 + seed) * .1 + Math.sin(t * 7.3 + seed * 2) * .1)
  for (let j = 0; j < n; j++) { const q = j / n, w = Math.sin(Math.min(1, q + .16) * 2.75) * h * .3 * (.88 + Math.sin(t * 17 + j * .9 + seed) * .16), off = Math.sin(t * 6 + seed + q * 3.4) * q * h * .2; R(c, x - w + off, y - j - 1, Math.max(1, w * 2), 1, col); if (q < .6 && w > 1) R(c, x - w * .45 + off, y - j - 1, Math.max(1, w * .9), 1, hot) }
  const u = (t * 1.3 + seed) % 1; R(c, x + Math.sin(seed * 5 + t * 3) * h * .3, y - n - u * h * .9, 1, 1, col)
}
interface Bird { x: number; y: number; hx: number; hy: number; /** Seconds in the air, or nothing while it is down. */ up: number; vx: number; vy: number; n: number }
/** The same picture with a thin warm line round it, brightest on the side the light comes from: how you find yourself in a crowd. */
const halo = (s: Solid): Solid => { const a = tint(s, '#fff3cf', 1), b = tint(s, '#c79a5e', 1); return Object.assign(make(s.width, s.height, c => { c.drawImage(b, 1, 0); c.drawImage(b, 0, 1); c.drawImage(a, -1, 0); c.drawImage(a, 0, -1); c.drawImage(s, 0, 0) }), { ay: s.ay, top: s.top }) }
interface Walker { x: number; y: number; tx: number; ty: number; wait: number; d: number; n: number }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** Radial light with a soft falloff, dithered between a few levels so it stays in the pixel style. */
const light = (col: string, r: number) => get(`l${col}${r}`, () => make(r * 2, r * 2, c => {
  const n = parseInt(col.slice(1), 16), img = c.createImageData(r * 2, r * 2)
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const d = Math.hypot(x - r + .5, (y - r + .5) * 1.22) / r; if (d >= 1) continue
    const v = Math.pow(1 - d, 1.5) * 1.05, q = Math.min(1, Math.floor(v * 14 + BAYER[(y & 3) * 4 + (x & 3)]! / 16) / 14), o = (y * r * 2 + x) * 4
    img.data[o] = n >> 16; img.data[o + 1] = (n >> 8) & 255; img.data[o + 2] = n & 255; img.data[o + 3] = q * 255
  }
  c.putImageData(img, 0, 0)
}))

interface Stain { x: number; y: number; r: number; t: number; seed: number }
interface Fx { style?: string; kind: string; x: number; y: number; ax: number; ay: number; r: number; arc: number; col: string; t: number; life: number }
interface Label { x: number; y: number; w: number; h: number; id: number }
interface Mote { x: number; y: number; vx: number; vy: number; t: number; life: number; col: string; g: number }
interface Text { x: number; y: number; s: string; col: string; t: number; big: boolean }

/** The vault, and whatever is still in it. */
function safe(c: Ctx, x: number, y: number, k: number) { R(c, x - 23 * k, y - 40, 46, 42, '#15121f'); R(c, x - 21, y - 38, 42, 38, '#4d4668'); R(c, x - 21, y - 38, 42, 3, '#8a80ad'); R(c, x - 21, y - 38, 3, 38, '#6f668f'); R(c, x + 16, y - 36, 5, 36, '#322c49'); for (const [a, b] of [[-17, -34], [12, -34], [-17, -6], [12, -6]] as const) R(c, x + a, y + b, 3, 3, '#e0b45a'); disc(c, x, y - 19, 11, 11, '#2a2440'); disc(c, x, y - 19, 9, 9, '#b98a35'); disc(c, x, y - 19, 6, 6, '#5a4a80'); for (let i = 0; i < 4; i++) R(c, x + Math.cos(i * 1.571 + .7) * 9 - 1, y - 20 + Math.sin(i * 1.571 + .7) * 9, 3, 3, '#ffe08a') }
/** A great open palm of light, pressing down. */
function hand(c: Ctx, x: number, y: number, a: number) { c.globalAlpha = a; for (const [g, col] of [[2, '#c9742a'], [0, '#ffc97a'], [-3, '#fff0cc']] as const) { disc(c, x, y, 24 + g, 17 + g, col); for (const [i, len] of [[-2, 20], [-1, 27], [0, 30], [1, 26]] as const) for (let k = 0; k < len; k += 3) disc(c, x + i * 11 + 3 + i * k * .1, y - 12 - k, 5 + g * .6, 5 + g * .6, col); for (let k = 0; k < 20; k += 3) disc(c, x + 22 + k * .7, y - 2 - k * .7, 5 + g * .6, 5 + g * .6, col) } c.globalAlpha = 1 }

export class Renderer {
  c: Ctx; lc: Ctx; W = 0; H = 0; scale = 3; camX = 0; camY = 0; shake = 0
  private ground: Sprite | null = null; private art: DungeonArt | null = null; private map: GameMap | null = null; private painted = new WeakMap<GameMap, DungeonArt>()
  fx: Fx[] = []; stains: Stain[] = []; motes: Mote[] = []; texts: Text[] = []; reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  cv: HTMLCanvasElement
  /** Played with thumbs: bigger picture, hero held above the buttons. */ touch = false; /** Where a touch attack will land. */ mark: { x: number; y: number; r: number; line: boolean } | null = null
  /** Names on the ground, for clicking. */ labels: Label[] = []; /** An open way back down, drawn in the city. */ gate: [number, number] | null = null; mouse: [number, number] = [0, 0]
  private slow: (() => void)[] = []; private beat = 0
  private facingOf = new Map<number, { x: number; y: number; d: number }>(); private jobs: (() => void)[] = []; private walkers: Walker[] = []; private houses: Prop[] = []; /** Water tiles, so that only they ripple. */ private wet: [number, number][] = []; private birds: Bird[] = []
  constructor(cv: HTMLCanvasElement) {
    this.cv = cv; this.c = cv.getContext('2d')!; this.lc = document.createElement('canvas').getContext('2d')!
    addEventListener('resize', () => this.size()); this.size()
  }
  size() {
    const small = Math.min(innerWidth, innerHeight), d = devicePixelRatio || 1
    // A phone shows less of the world, larger, in whole screen pixels so the art stays crisp.
    this.scale = this.touch && small < 600 ? Math.max(1, Math.round(Math.min(innerHeight / 250, innerWidth / 235) * d) / d) : Math.max(1, Math.round(Math.max(innerHeight / 410, this.touch ? innerWidth / 700 : 0)))
    this.W = this.cv.width = this.lc.canvas.width = Math.ceil(innerWidth / this.scale); this.H = this.cv.height = this.lc.canvas.height = Math.ceil(innerHeight / this.scale)
    this.cv.style.width = this.W * this.scale + 'px'; this.cv.style.height = this.H * this.scale + 'px'
  }
  toWorld(mx: number, my: number): [number, number] { return [(mx / this.scale + this.camX) / T, (my / this.scale + this.camY) / T] }
  /** The dropped item whose name is under the pointer. */
  /** The item name at a point. `slack` lets a fingertip miss by that many screen pixels. */
  labelAt(mx: number, my: number, slack = 0): number {
    const x = mx / this.scale, y = my / this.scale, off = (l: Label) => Math.max(0, l.x - x, x - l.x - l.w) + Math.max(0, l.y - y, y - l.y - l.h), l = [...this.labels].sort((a, b) => off(a) - off(b))[0]
    return l && off(l) <= slack / this.scale ? l.id : 0
  }
  /** Sort position that keeps people on the right side of a house standing at an angle. */
  private depth(x: number, y: number): number {
    for (const p of this.houses) {
      const a = p.a ?? 0, C = Math.cos(a), S = Math.sin(a), u = p.w / 2, v = p.h / 2, dx = x - p.x; if (Math.abs(dx) > u * Math.abs(C) + v * Math.abs(S) + .6 || Math.abs(y - p.y) > 6) continue
      // the lower edge of the footprint straight below or above this x
      const pts = ([[-u, -v], [u, -v], [u, v], [-u, v]] as const).map(([f, d]) => [f * C - d * S, f * S + d * C] as const); let lo = -9, hi = 9
      pts.forEach((q, i) => { const w = pts[(i + 1) % 4]!; if ((q[0] <= dx) === (w[0] <= dx)) return; const at = q[1] + (w[1] - q[1]) * (dx - q[0]) / (w[0] - q[0]); lo = Math.max(lo, at); hi = Math.min(hi, at) })
      if (lo === -9) { lo = hi = dx * S / C }
      const mid = (lo + hi) / 2; return y - p.y > mid ? Math.max(y, p.y + .02) : Math.min(y, p.y - .02)
    }
    return y
  }
  private stroll(m: GameMap, dt: number, t: number) {
    for (const k of this.walkers) {
      if (k.wait > 0) { k.wait -= dt; continue }
      const dx = k.tx - k.x, dy = k.ty - k.y, l = Math.hypot(dx, dy)
      if (l < .1) { k.wait = 1 + hash(Math.floor(t * 10), k.n, 3) * 5; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, q = 2 + Math.random() * 5, x = k.x + Math.cos(a) * q, y = k.y + Math.sin(a) * q; let ok = [1, 2].includes(m.ground[Math.floor(y) * m.w + Math.floor(x)]!); for (let z = 0; z <= q && ok; z += .3) ok = !solidAt(m, k.x + Math.cos(a) * z, k.y + Math.sin(a) * z) && !solidAt(m, k.x + Math.cos(a) * z, k.y + Math.sin(a) * z - .4); if (ok) { k.tx = x; k.ty = y; break } } continue }
      const v = Math.min(l, 1.15 * dt); k.x += dx / l * v; k.y += dy / l * v; k.d = facing(dx, dy)
    }
  }
  /** Light running over the water, and in town the slow wheel of light the fountain lays on the paving. */
  private ripple(m: GameMap, ox: number, oy: number, time: number, town: boolean) {
    const c = this.c, t = this.reduced ? 2 : time
    for (const [x, y] of this.wet) {
      const X = x * T + ox, Y = y * T + oy; if (X < -T || Y < -T || X > this.W || Y > this.H) continue
      for (let i = 0; i < 2; i++) { const s = t * .33 + hash(x, y, i) * 7, n = Math.floor(s), u = s - n, a = hash(x + n, y, i + 3), q = Math.sin(u * 3.1416); if (a < .35) continue; c.globalAlpha = q * (town ? .5 : .34); const l = 3 + a * 7; R(c, X + a * 9 + u * 3, Y + hash(x, y + n, i + 5) * 14, l, 1, town ? '#c8eee0' : '#a9c6d8'); if (a > .7) R(c, X + a * 9 + u * 3 + 2, Y + hash(x, y + n, i + 5) * 14 + 1, l * .5, 1, '#1f3f52') }
    }
    c.globalAlpha = 1; if (!town) return
    const [fx, fy] = FOUNTAIN, X = fx * T + ox, Y = fy * T + oy; if (X < -220 || Y < -160 || X > this.W + 220 || Y > this.H + 160) return
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .62; c.translate(X, Y); c.scale(1, .7); c.rotate(t * .42); c.drawImage(floorLight(), -200, -200); c.restore()
    for (let g = 0; g < 12; g++) { const [x, y] = ringAt(g); c.globalAlpha = .25 + .75 * Math.max(0, Math.sin(t * 1.3 - g * 1.0472)) ** 3; letter(c, GLYPHS[g]!, x + ox, y + oy, g & 1 ? '#ffd860' : '#fff0a8') }
    c.globalAlpha = 1
  }
  /** Pigeons: down and pecking until somebody walks at them, then up and round and back. */
  private flock(m: GameMap, dt: number, px: number, py: number) {
    for (const b of this.birds) {
      if (!b.up) { if (Math.hypot(b.x - px, b.y - py) < 2.1) { const a = Math.atan2(b.y - py, b.x - px) + (b.n % 5 - 2) * .25; b.up = .01; b.vx = Math.cos(a) * 5; b.vy = Math.sin(a) * 4 } continue }
      b.up += dt; if (b.up > 2.6) { const d = Math.hypot(b.hx - b.x, b.hy - b.y); if (d < .3) { if (Math.hypot(b.hx - px, b.hy - py) > 3.4) { b.up = 0; b.x = b.hx; b.y = b.hy } else { b.up = 1.4 } } else { const v = Math.min(d, 5 * dt) / d; b.vx = b.hx - b.x; b.x += b.vx * v; b.y += (b.hy - b.y) * v; if (d < 2) b.up = Math.max(2.61, b.up - dt) } } else { b.x += b.vx * dt; b.y += b.vy * dt }
    }
  }
  theatre = new Theatre()
  event(e: GameEvent) {
    this.theatre.event(e)
    if (e.t === 'risen' || e.t === 'landed' || e.t === 'felled') this.shake = 10; if (e.t === 'legend' || e.t === 'sealed') this.shake = 5
    if (e.t === 'dmg') {
      if (prefs.numbers) this.texts.push({ x: e.x, y: e.y - .6, s: String(e.n) + (e.crit ? '!' : ''), col: !e.mine ? '#ff6b6b' : e.mark === 'weak' ? '#ffd45e' : e.mark === 'resist' ? '#9a97ad' : '#ffffff', t: 0, big: e.crit || e.mark === 'weak' })
      if (!e.mine) this.shake = Math.min(5, 2 + e.n / 20); else if (e.crit) this.shake = Math.max(this.shake, 1.5)
      this.burst(e.x, e.y + .5, 4, e.mine ? '#fff2c9' : '#ff6b6b')
    } else if (e.t === 'touch') { this.burst(e.x, e.y, 6, EL_COLOUR[e.element])
    } else if (e.t === 'boom') { this.fx.push({ kind: 'nova', style: e.style, x: e.x, y: e.y, ax: 0, ay: 0, r: e.r, arc: 0, col: EL_COLOUR[e.element], t: 0, life: e.style === 'spike' ? .6 : .35 } as Fx); this.burst(e.x, e.y, 8, EL_COLOUR[e.element], .5)
    } else if (e.t === 'rift' || e.t === 'boil' || e.t === 'slam') { this.fx.push({ kind: e.t, x: e.x, y: e.y, ax: 0, ay: 0, r: e.t === 'boil' ? .6 : e.r, arc: 0, col: e.t === 'rift' ? EL_COLOUR[e.element] : e.t === 'boil' ? '#9be06a' : '#ffe2b0', t: 0, life: e.t === 'boil' ? .75 : .55 } as Fx); this.shake = Math.max(this.shake, e.t === 'slam' ? 4 : 1.8)
    } else if (e.t === 'impact') { this.shake = Math.max(this.shake, e.big ? 9 : 3)
    } else if (e.t === 'block') { this.texts.push({ x: e.x, y: e.y - 1.6, s: e.perfect ? 'PERFECT' : 'BLOCK', col: e.perfect ? '#ffe08a' : '#cfe2ee', t: 0, big: e.perfect }); this.burst(e.x, e.y - .8, e.perfect ? 22 : 8, e.perfect ? '#ffe9a8' : '#dff0ff', .2); this.shake = Math.max(this.shake, e.perfect ? 3 : 1.5)
    } else if (e.t === 'broken') { this.texts.push({ x: e.x, y: e.y - 1.8, s: 'GUARD BROKEN', col: '#ff6b6b', t: -.3, big: true }); this.burst(e.x, e.y - .8, 20, '#cfe2ee', .3); this.shake = 6
    } else if (e.t === 'beam') { this.shake = Math.max(this.shake, 1.4)
    } else if (e.t === 'gutter') { this.burst(e.x, e.y - 1.6, 12, '#b9b0c4', .4)
    } else if (e.t === 'fx') {
      const col = EL_COLOUR[e.element]; this.fx.push({ ...e, col, t: 0, life: e.kind === 'comet' ? 1.1 : ['spear', 'bell', 'cuts', 'bloom', 'collapse', 'gout'].includes(e.kind) ? .7 : e.kind === 'vault' ? .95 : e.kind === 'palm' || e.kind === 'dawn' ? .8 : e.kind === 'coin' ? .5 : e.style === 'blitz' ? .28 : e.arc > 6 ? .34 : /0[abcd]$/.test(e.style ?? '') ? .24 : e.style === 'lash' ? .32 : e.kind === 'blood' || e.kind === 'tide' ? .45 : e.kind === 'nova' || e.kind === 'seed' ? .35 : .2 })
      if (e.kind === 'blood' || e.kind === 'tide') { this.stains.push({ x: e.x, y: e.y, r: e.r, t: 0, seed: Math.floor(Math.random() * 999) }); if (this.stains.length > 14) this.stains.shift(); this.shake = Math.max(this.shake, e.r); this.burst(e.x, e.y, Math.round(10 + e.r * 9), '#e0304e', e.r * .5) }
      if (e.style === 'bulwark0c') this.shake = Math.max(this.shake, 2.4)
      if (e.kind === 'seed') this.burst(e.x, e.y, 9, '#8fc26a', .5)
      if (e.kind === 'burst') this.burst(e.x, e.y, 18, col); if (e.kind === 'nova') this.burst(e.x, e.y, 14, col, e.r)
    } else if (e.t === 'heal') { if (e.n > 0) this.texts.push({ x: e.x, y: e.y - .6, s: `+${e.n}`, col: '#8ff08a', t: 0, big: false }) }
    else if (e.t === 'parry') { this.texts.push({ x: e.x, y: e.y - 1.5, s: 'PARRY', col: '#ffffff', t: 0, big: true }); this.burst(e.x, e.y, 12, '#ffffff') }
    else if (e.t === 'chip') this.burst(e.x, e.y - .3, 6, MATS[e.kind].colour, .4)
    else if (e.t === 'dug') { this.texts.push({ x: e.x, y: e.y - 1.4, s: `+${e.n} ${MATS[e.kind].name}`, col: MATS[e.kind].colour, t: -.5, big: false }); this.burst(e.x, e.y - .4, 14, MATS[e.kind].colour, .5) }
    else if (e.t === 'raised') this.burst(e.x, e.y, 34, '#ffe9a0')
    else if (e.t === 'nearmiss') { this.texts.push({ x: e.x, y: e.y - 1.5, s: 'NEAR MISS', col: '#f2d25c', t: -.4, big: true }); this.burst(e.x, e.y, 20, '#f2d25c') }
    else if (e.t === 'snared') { this.texts.push({ x: e.x, y: e.y - 1.5, s: 'HELD, DASH!', col: '#ffd9a0', t: -.3, big: true }); this.burst(e.x, e.y, 12, '#d4ccbd') }
    else if (e.t === 'level') this.shake = 2
  }
  burst(x: number, y: number, n: number, col: string, spread = .3) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 3; this.motes.push({ x: x + Math.cos(a) * spread * Math.random(), y: y + Math.sin(a) * spread * Math.random(), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, t: 0, life: .3 + Math.random() * .4, col, g: 5 }) } }

  draw(w: World, me: string, dt: number, near: string | null) {
    if (!prefs.shake) this.shake = 0
    const { c, lc } = this, m = w.map, pl = w.players[me]!, city = m.kind !== 'dungeon', town = m.kind === 'city', B = bandOf(Math.max(1, w.depth)), time = w.time
    if (this.map !== m) { this.map = m; this.size(); this.art = city ? null : this.painted.get(m) ?? paintDungeon(m, w.depth); if (this.art) this.painted.set(m, this.art); this.ground = this.art?.base ?? paintCity(m); this.fx = []; this.stains = []; this.motes = []; this.texts = []; this.labels = []; this.facingOf.clear(); this.jobs = []; this.slow = []; this.houses = m.props.filter(p => p.kind === 'house'); this.walkers = []; this.birds = []; this.wet = []
      if (city) for (let y = 1; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.ground[y * m.w + x] === 3 && m.ground[(y - 1) * m.w + x] === 3) this.wet.push([x, y])
      if (town) for (const [x, y, k] of [[27, 21.4, 4], [36.4, 29.6, 5], [31, 42.2, 4], [47, 25.5, 3], [16, 39, 3]] as const) for (let i = 0; i < k; i++) { const a = x + hash(i, x, 1) * 2.4, b = y + hash(i, y, 2) * 1.4; if (!solidAt(m, a, b)) this.birds.push({ x: a, y: b, hx: a, hy: b, up: 0, vx: 0, vy: 0, n: this.birds.length }) }
      if (town) { const f = Object.values(pl.p.folk), n = Math.max(6, 16 + f.filter(q => q === 'freed').length * 3 - f.filter(q => q === 'taken').length * 3), r0 = { s: 5 }; for (let i = 0, t = 0; i < n && t < 4000; t++) { const by = i % 2, x = by ? 21 + rnd(r0) * 22 : 4 + rnd(r0) * (m.w - 8), y = by ? 16 + rnd(r0) * 16 : 4 + rnd(r0) * (m.h - 8); if ([1, 2].includes(m.ground[Math.floor(y) * m.w + Math.floor(x)]!) && !solidAt(m, x, y)) this.walkers.push({ x, y, tx: x, ty: y, wait: rnd(r0) * 4, d: 2, n: i++ }) } }
      else for (const k of [...new Set(w.enemies.map(e => e.kind))].sort((a, b) => +!!ENEMIES[a].boss - +!!ENEMIES[b].boss)) for (let d = 0; d < DIRS; d++) for (const q of posesOf(k)) (ENEMIES[k].boss ? this.slow : this.jobs).push(() => { solid(`e${k}${q}.${d}`, () => creature(k, q, d)) })
      this.camX = pl.x * T - this.W / 2; this.camY = pl.y * T - this.H / 2 }
    // draw creatures nobody has seen yet a few at a time, so a waking crowd never causes a stutter
    // a boss is big enough to cost a frame, so its pictures are made a few a second, long before anyone reaches the hall
    if (!this.jobs.length && this.slow.length && ++this.beat % 5 === 0) this.slow.shift()!()
    for (const t0 = performance.now(); this.jobs.length && performance.now() - t0 < 3;) this.jobs.shift()!()
    if (town) this.stroll(m, dt, time)
    const look = pl.dead ? 0 : 18, k = Math.min(1, dt * 7)
    this.camX += (Math.max(0, Math.min(Math.max(0, m.w * T - this.W), pl.x * T + pl.fx * look - this.W / 2)) - this.camX) * k
    const lift = this.touch ? this.H * (this.H > this.W ? .13 : .05) : 0, spare = city ? 0 : lift * 2
    this.camY += (Math.max(0, Math.min(Math.max(0, m.h * T - this.H + spare), pl.y * T - 10 + pl.fy * look + lift - this.H / 2)) - this.camY) * k
    if (m.w * T < this.W) this.camX = (m.w * T - this.W) / 2
    if (m.h * T < this.H) this.camY = (m.h * T - this.H) / 2
    this.shake = Math.max(0, this.shake - dt * 14)
    const sh = this.reduced ? 0 : this.shake, ox = Math.round(-this.camX + (Math.random() - .5) * sh), oy = Math.round(-this.camY + (Math.random() - .5) * sh)
    c.imageSmoothingEnabled = false
    c.fillStyle = city ? '#24372f' : B.void; c.fillRect(0, 0, this.W, this.H)
    if (this.art?.under) drawUnder(c, this.art.under, this.W, this.H, ox, oy, this.reduced ? 0 : time)
    c.drawImage(this.ground!, ox, oy); if (city) this.ripple(m, ox, oy, time, town)
    const list: { y: number; f: () => void }[] = [], glow: [number, number, string, number][] = []
    const vis = (x: number, y: number, p = 80) => { const a = x * T + ox, b = y * T + oy; return a > -p && b > -30 && a < this.W + p && b < this.H + p + 60 }
    const stamp = (s: Sprite, x: number, y: number, dy = 0) => c.drawImage(s, Math.round(x * T + ox - s.width / 2), Math.round(y * T + oy - s.height + dy))
    const put = (s: Solid, x: number, y: number, z = 1) => c.drawImage(s, Math.round(x * T + ox - s.width * z / 2), Math.round(y * T + oy - s.ay * z), Math.round(s.width * z), Math.round(s.height * z))
    const shadow = (x: number, y: number, r: number) => { c.globalAlpha = .35; disc(c, x * T + ox, y * T + oy, r, r * .45, '#0b0a24'); c.globalAlpha = 1 }
    // figures stand in cool shade that falls to the lower right: a dark core at the feet and a softer, wider edge
    const shade2 = (x: number, y: number, r: number) => { const X = x * T + ox, Y = y * T + oy; c.globalAlpha = .17; disc(c, X + r * .32, Y + r * .16, r * 1.28, r * .6, '#17164a'); c.globalAlpha = .22; disc(c, X + r * .2, Y + r * .08, r * 1.02, r * .46, '#12103a'); c.globalAlpha = .3; disc(c, X, Y, r * .7, r * .3, '#0b0a24'); c.globalAlpha = 1 }

    this.theatre.room(c, w, dt, time, ox, oy, T, glow, list)
    for (const z of w.zones) {
      const X = z.x * T + ox, Y = z.y * T + oy, col = EL_COLOUR[z.element], fade = Math.min(1, z.life * 2)
      if (this.theatre.domain(c, z, time, X, Y, T, glow, list)) continue
      c.globalAlpha = .2 * fade; disc(c, X, Y, z.r * T, z.r * T, col); c.globalAlpha = .75 * fade; c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, z.r * T, 0, 7); c.stroke()
      if (z.style === 'thorns') { // brambles curl up, hold, then wither
        const grow = Math.min(1, (z.max - z.life) * 5) * fade
        for (let i = 0; i < 9; i++) { const a = i * 2.4 + z.x * 7, d = Math.sqrt((i + .4) / 9) * z.r * T, h = (7 + i % 3 * 3) * grow, bx = X + Math.cos(a) * d, by = Y + Math.sin(a) * d * .85; for (let k = 0; k < h; k++) { const sx = bx + Math.sin(k * .45 + i) * 2.5; R(c, sx, by - k, 2, 1, k > h - 3 ? '#c58bff' : i % 2 ? '#4f8a4a' : '#386a48'); if (k % 4 === 2) R(c, sx + (k % 8 === 2 ? 2 : -1), by - k, 1, 1, '#dff0b8') } }
        c.globalAlpha = 1; glow.push([z.x, z.y, '#a77be0', 36]); continue
      }
      if (z.style === 'crater') { disc(c, X, Y, z.r * T * .8, z.r * T * .65, '#241318'); for (let i = 0; i < 16; i++) { const a = i * 2.4 + z.x, d = Math.sqrt((i + .4) / 16) * z.r * T * .85, h = (6 + Math.sin(time * 13 + i * 3) * 4 + i % 3 * 2) * fade; for (let k = 0; k < h; k += 2) R(c, X + Math.cos(a) * d + Math.sin(time * 9 + k + i) - (1 - k / h) * 2, Y + Math.sin(a) * d * .85 - k, (1 - k / h) * 4 + 1, 2, k < h * .35 ? '#ffe08a' : k < h * .7 ? '#ff8b3d' : '#c2402e') } c.globalAlpha = 1; glow.push([z.x, z.y, '#ff8b3d', Math.round(z.r * T * 1.7)]); continue }
      if (z.style === 'vigil') for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, bx = X + Math.cos(a) * z.r * T * .94, by = Y + Math.sin(a) * z.r * T * .94; c.globalAlpha = fade; R(c, bx - 1, by - 5, 2, 5, '#efe4c8'); R(c, bx - 1, by - 8 + Math.round(Math.sin(time * 9 + i)), 2, 3, '#ffb84a') }
      for (let i = 0; i < 14; i++) { const q = (time * (z.follow ? 3 : .5) + i * .618) % 1, a = i * 2.4 + (z.follow ? time * 9 : 0), d = Math.sqrt((i + .5) / 14) * z.r * T; R(c, X + Math.cos(a) * d, Y + Math.sin(a) * d - (z.follow ? 8 : q * 9), z.follow ? 5 : 2, 2, z.follow && i % 2 ? '#ffffff' : col) }
      c.globalAlpha = 1; glow.push([z.x, z.y, col, Math.round(z.r * T * 1.5)])
    }

    for (const q of this.stains) { q.t += dt; c.globalAlpha = Math.max(0, .55 * (1 - q.t / 7)); for (let i = 0; i < 16; i++) { const a = i * 2.4 + q.seed, d = Math.sqrt((i + .3) / 16) * q.r * .85 * T, n = 2 + (i * 7 + q.seed) % 5; disc(c, q.x * T + ox + Math.cos(a) * d, q.y * T + oy + Math.sin(a) * d * .8, n, n * .6, i % 3 ? '#5e1026' : '#8d1a35') } c.globalAlpha = 1 }
    this.stains = this.stains.filter(q => q.t < 7)

    // telegraphs: where a blow will land, filling as it winds up
    for (const e of w.enemies) if (e.state === 'windup') {
      const d = ENEMIES[e.kind], a = d.attacks[e.atk % d.attacks.length]!, q = 1 - e.t / e.wind, X = e.x * T + ox, Y = e.y * T + oy, s = e.overdue ? 1.35 : 1
      c.fillStyle = c.strokeStyle = e.overdue ? '#ff3b5c' : '#ff6b55'; c.lineWidth = 1
      const an0 = Math.atan2(e.dy, e.dx), ray = (b: number, max: number) => { let l = .4; while (l < max && solidAt(m, e.x + Math.cos(b) * l, e.y + Math.sin(b) * l) !== 1) l += .2; return l }
      const lane = (b: number, l: number, h: number, fill: number) => { c.save(); c.translate(X, Y); c.rotate(b); c.globalAlpha = .14; c.fillRect(0, -h, l, h * 2); c.globalAlpha = .34; c.fillRect(0, -h, l * fill, h * 2); c.globalAlpha = .7; c.strokeRect(.5, -h + .5, l, h * 2 - 1); c.restore(); c.globalAlpha = 1 }
      if (a.kind === 'laser') { for (let k = 0; k < (a.count ?? 1); k++) { const b = an0 + k / (a.count ?? 1) * 6.283, l = ray(b, a.range) * T; c.globalAlpha = .35 + q * .55; for (let i = 8; i < l; i += 3) if ((i + time * 60) % 12 < 6 + q * 6) R(c, X + Math.cos(b) * i - .5, Y + Math.sin(b) * i - .5, 1 + q, 1 + q, '#ff5a5a') } c.globalAlpha = 1; continue }
      if (a.kind === 'volley') { const n = a.count ?? 1; for (let k = 0; k < n; k++) lane(an0 + (k - (n - 1) / 2) * (n > 3 ? .22 : .16), ray(an0 + (k - (n - 1) / 2) * (n > 3 ? .22 : .16), a.range) * T, 2, q); continue }
      if (a.kind === 'rift') { const n = a.count ?? 1; for (let k = 0; k < n; k++) lane(an0 + (k - (n - 1) / 2) * .5, ray(an0 + (k - (n - 1) / 2) * .5, a.range) * T, 9 * s, q); continue }
      if (a.kind === 'lash') { lane(an0, a.range * s * T, 7, q); continue }
      if (a.kind === 'breath') { c.beginPath(); c.moveTo(X, Y); c.arc(X, Y, a.range * s * T, an0 - .49, an0 + .49); c.closePath(); c.globalAlpha = .14 + q * .16; c.fill(); c.globalAlpha = .7; c.stroke(); c.globalAlpha = 1; continue }
      if (a.kind === 'pool' || a.kind === 'blink' || a.kind === 'summon' || a.kind === 'shatter' || a.kind === 'spiral' || a.kind === 'snare' || a.kind === 'mend' || a.kind === 'hive') { c.globalAlpha = .7; c.beginPath(); c.ellipse(X, Y, 8 + q * 10, 4 + q * 5, 0, 0, 7); c.stroke(); c.globalAlpha = 1; continue }
      const shape = (r: number) => { c.beginPath(); if (a.kind === 'nova') c.arc(X, Y, r * T, 0, 7); else { const an = Math.atan2(e.dy, e.dx), h = a.kind === 'melee' ? .9 : a.kind === 'fan' ? .62 : .09; if (a.kind === 'charge') { c.save(); c.translate(X, Y); c.rotate(an); c.rect(0, -e.r * T, r * T, e.r * 2 * T); c.restore() } else { c.moveTo(X, Y); c.arc(X, Y, r * T, an - h, an + h); c.closePath() } } }
      const r = a.kind === 'melee' ? a.range * s + e.r : a.range * s
      c.globalAlpha = .16; shape(r); c.fill(); c.globalAlpha = .65; c.stroke(); c.globalAlpha = .3; shape(r * q); c.fill(); c.globalAlpha = 1
    }

    for (const h of w.hazards) {
      const X = h.x * T + ox, Y = h.y * T + oy, R0 = h.r * T, cold = h.element === 'frost' && h.style !== 'blood', col = h.overdue ? '#ff3b5c' : cold ? '#7fd4f0' : '#ff8b3d'
      if (h.delay > 0) { const q = 1 - h.delay / h.wait; c.strokeStyle = c.fillStyle = h.overdue ? '#ff3b5c' : '#ff6b55'; c.lineWidth = 1; c.globalAlpha = .18; c.beginPath(); c.arc(X, Y, R0, 0, 7); c.fill(); c.globalAlpha = .75; c.stroke(); c.globalAlpha = .32; c.beginPath(); c.arc(X, Y, R0 * q, 0, 7); c.fill(); c.globalAlpha = 1
        if (h.from) { const x = h.from[0] + (h.x - h.from[0]) * q, y = h.from[1] + (h.y - h.from[1]) * q, px = x * T + ox, py = y * T + oy - 14 * (1 - q) - Math.sin(q * Math.PI) * 38, D = h.style === 'glass' ? ['#7fdcc8', '#ffc45e', '#fff6d8'] : cold ? ['#2f86a4', '#6fd0e8', '#dff8ff'] : ['#d8512a', '#ff9b3d', '#ffe6a0']; list.push({ y: y + 2, f: () => { shadow(x, y, 4); for (let i = 1; i < 5; i++) { c.globalAlpha = .5 - i * .1; disc(c, px - (h.x - h.from![0]) * i * .8, py + i * 1.5 - (h.y - h.from![1]) * i * .8, 4 - i * .7, 4 - i * .7, D[0]!) } c.globalAlpha = 1; disc(c, px, py, 5, 5, D[0]!); disc(c, px, py, 3.6, 3.6, D[1]!); disc(c, px - 1, py - 1, 1.6, 1.6, D[2]!) } }); glow.push([x, y - 1, D[1]!, 34]) }
        else if (h.style === 'root') for (let i = 0; i < 9; i++) { const a = i * .698 + h.x, n = q * R0; for (let k = 0; k < n; k += 2) R(c, X + Math.cos(a + k * .05) * (R0 - k), Y + Math.sin(a + k * .05) * (R0 - k), 2, 2, k % 4 ? '#d4ccbd' : '#8d8478') }
        else if (h.style === 'spike' && h.delay < .3) for (let i = 0; i < 4; i++) R(c, X + (hash(i, h.x * 9, 1) - .5) * R0 * 1.6, Y + (hash(i, h.y * 9, 2) - .5) * R0, 2, 1, '#dff8ff')
        continue }
      const fade = Math.min(1, h.life * 2), D = h.style === 'blood' ? ['#4a0a18', '#8d1a35', '#e0304e'] : cold ? ['#1f5a78', '#2f86a4', '#8fe0f2'] : ['#7a2418', '#d8512a', '#ffc45e']; c.globalAlpha = .8 * fade
      for (let i = 0; i < 26; i++) { const a = i * 2.4 + h.x, d = Math.sqrt((i + .4) / 26) * R0 * .92, n = 3 + (i * 7) % 3; disc(c, X + Math.cos(a) * d, Y + Math.sin(a) * d * .9, n, n * .7, D[i % 4 === 0 ? 1 : 0]!) }
      for (let i = 0; i < 12; i++) { const u = (time * .9 + i * .618) % 1, a = i * 2.4 + h.y, d = Math.sqrt((i + .5) / 12) * R0 * .85; c.globalAlpha = fade * (1 - u); R(c, X + Math.cos(a) * d, Y + Math.sin(a) * d * .9 - u * (cold ? 4 : 12), 2, 2, D[2]!) } c.globalAlpha = 1; glow.push([h.x, h.y, col, 40])
    }
    const beams: [number, number, number][] = []
    if (this.art) {
      const { rows, lights } = this.art
      for (const q of rows) if (q.y + oy < this.H && q.y + q.h + oy > 0 && q.x + ox < this.W && q.x + q.w + ox > 0) list.push({ y: q.z, f: () => c.drawImage(q.s, q.sx, q.sy, q.w, q.h, q.x + ox, q.y + oy, q.w, q.h) })
      glow.push(...lights); const L = B
      for (const [fx, fy, n, fz] of this.art.flames) { const X = fx + ox, Y = fy + oy; if (X < -20 || Y < -20 || X > this.W + 20 || Y > this.H + 40) continue; list.push({ y: fz, f: () => flame(c, X, Y, n, L.glow, L.hot, time, fx * .7 + fy) }) }
    }
    for (const p of m.props) {
      if (!vis(p.x, p.y, 130)) continue
      if (!city) { // everything below ground draws itself, and says where it burns and shines
        if (p.kind === 'mark') continue
        if (p.kind === 'beam') { beams.push([p.x, p.y, p.v]); glow.push([p.x, p.y, B.shaft, 100]); continue }
        const s = pieceOf(p.kind, p.v, w.depth); if (!s) continue
        const low = p.kind !== 'stairs' && !solidAt(m, p.x, p.y), X = p.x * T + ox, Y = p.y * T + oy + (low ? 6 : 4)
        if (p.kind === 'stairs') { c.drawImage(s, Math.round(X - s.width / 2), Math.round(p.y * T + oy - s.height / 2)); glow.push([p.x, p.y, B.lamp, 96]) } else if (low) stamp(s, p.x, p.y, 6)
        else list.push({ y: p.y, f: () => { if (s.height > 60 && pl.y < p.y && pl.y > p.y - s.height / T + .6 && Math.abs(pl.x - p.x) * T < s.width * .42) c.globalAlpha = .5; stamp(s, p.x, p.y, 4); c.globalAlpha = 1 } })
        if (s.shine) glow.push([p.x, (Y - oy + s.shine[0]) / T, s.shine[2], s.shine[1]])
        if (s.fires) list.push({ y: p.y + .01, f: () => { for (const [a, b, n] of s.fires!) flame(c, X + a, Y + b, n, B.glow, B.hot, this.reduced ? 0 : time, a * 2 + p.x * 3) } })
        continue
      }
      const at = (s: Sprite, y = city ? this.depth(p.x, p.y) : p.y, dy = 2) => list.push({ y, f: () => 'ay' in s ? put(s as Solid, p.x, p.y - .2) : stamp(s, p.x, p.y, dy) })
      switch (p.kind) {
        case 'house': {
          const s = solid(`house${p.x}.${p.y}${p.mood}`, () => house(p)) as House, top = p.y * T - s.tall
          list.push({ y: p.y, f: () => { if (pl.y < p.y && pl.y * T > top + 14 && Math.abs(pl.x - p.x) < p.w / 2 + .6) c.globalAlpha = .42; put(s, p.x, p.y); c.globalAlpha = 1 } })
          for (const [x, y] of s.panes) glow.push([p.x + x / T, p.y + y / T, '#ffb765', 20]); if (p.mood === 'lit') glow.push([p.x, p.y + p.h / 2 + .6, '#ffb765', 50])
          if (s.smoke) { const [sx, sy] = s.smoke; list.push({ y: p.y + 3, f: () => { for (let i = 0; i < 6; i++) { const u = (time * .16 + i / 6 + p.x * .37) % 1, X = p.x * T + ox + sx + Math.sin(u * 4 + p.y) * 3 + u * 16, Y = p.y * T + oy + sy - u * 42; c.globalAlpha = .3 * Math.sin(Math.min(1, u * 3) * 1.57) * (1 - u); disc(c, X, Y, 2 + u * 7, 2 + u * 5, '#d9dae6') } c.globalAlpha = 1 } }) }
          break }
        case 'arch': list.push({ y: p.y, f: () => put(solid('arch' + p.v, () => gate(!!p.v)), p.x, p.y) }); for (const q of [-2.05, 2.05]) glow.push([p.x + q, p.y - 5.2, '#ffdf8a', 54]); glow.push([p.x, p.y - 1, town ? '#7df0d2' : '#ffdf8a', 60]); break
        case 'menhir': list.push({ y: p.y, f: () => put(solid(`menhir${p.v}`, () => thing('menhir', p.v)!), p.x, p.y) }); glow.push([p.x, p.y - 1, '#a98be8', 50]); break
        case 'runestone': { // the letters breathe, each stone in its own time
          const q = this.reduced ? .6 : .5 + Math.sin(time * 1.1 + p.x * 1.7 + p.y) * .5; glow.push([p.x, p.y - 1.4, p.v & 1 ? '#a98be8' : '#7df0d2', 40])
          list.push({ y: p.y, f: () => { put(solid(`rune${p.v}`, () => runestone(p.v)), p.x, p.y); c.globalCompositeOperation = 'lighter'; c.globalAlpha = q; put(solid(`runeL${p.v}`, () => runelight(p.v)), p.x, p.y); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over' } }); break }
        case 'shaft': list.push({ y: p.y, f: () => { put(basin(), p.x, p.y); drawFountain(c, p.x * T + ox, p.y * T + oy, time, this.reduced) } })
          for (let i = 0; i < 4; i++) { const a = (this.reduced ? 0 : time * .5) + i * 1.571; glow.push([p.x + Math.cos(a) * 4.6, p.y + Math.sin(a) * 3.2, i & 1 ? '#ffd860' : '#ffe88a', 100]) } glow.push([p.x, p.y - 2.6, '#ffe2a0', 130]); break
        case 'npc': {
          const id = p.v < NPCS.length ? NPCS[p.v]!.id : DEBTORS[p.v - NPCS.length]!.id, d = near === String(p.v) ? facing(pl.x - p.x, pl.y - p.y) : [2, 1, 3, 1, 1, 2, 3][p.v % 7]!, q = Math.floor(time * 2.4 + p.v) % 4, s = solid(`npc${id}${q}${d}`, () => person(FOLK[id]!, {}, 'i' + q, d))
          list.push({ y: this.depth(p.x, p.y), f: () => { shade2(p.x, p.y, 9); put(s, p.x, p.y); if (near !== String(p.v)) { const b = Math.round(Math.sin(time * 3) * 1.4); R(c, p.x * T + ox - 1, p.y * T + oy - (s.top ?? 36) - 11 + b, 3, 5, '#ffe08a'); R(c, p.x * T + ox - 1, p.y * T + oy - (s.top ?? 36) - 5 + b, 3, 2, '#ffe08a') } } }); break }
        case 'chalk': { const X = Math.round(p.x * T + ox), Y = Math.round(p.y * T + oy); for (let i = 0; i < 3; i++) { for (let k = 0; k < 4; k++) R(c, X - 21 + i * 15 + k * 3, Y - 8 + (i + k) % 2, 1, 7, '#cfcabd'); if (i < 2) for (let k = 0; k < 6; k++) R(c, X - 23 + i * 15 + k * 2, Y - 3 - (k >> 1), 2, 1, '#cfcabd') } break } // days, counted in fives
        case 'tree': {
          const s = solid(`tree${p.v}`, () => tree(p.v)); list.push({ y: p.y, f: () => {
            if (pl.y < p.y && pl.y > p.y - 5.4 && Math.abs(pl.x - p.x) < 2.4) c.globalAlpha = .45
            // the crown leans with the wind in three bands; the trunk stays put
            const X = Math.round(p.x * T + ox - s.width / 2), Y = Math.round(p.y * T + oy - s.ay), g = time * .9 + p.x * .35 + p.y * .2, w = this.reduced ? 0 : town ? 1 : 1.6
            for (const [y, h, k] of [[0, 26, 1.5], [26, 22, 1], [48, 50, 0]] as const) c.drawImage(s, 0, y, s.width, h, X + (k ? Math.round((Math.sin(g) * k + Math.sin(g * 2.3) * .5) * w) : 0), Y + y, s.width, h)
            c.globalAlpha = 1 } }); break }
        case 'bush': case 'hedge': case 'reeds': { const s = solid(p.kind + p.v, () => p.kind === 'bush' ? bush(p.v) : p.kind === 'hedge' ? hedge(p.v) : reeds(p.v)); list.push({ y: p.y, f: () => put(s, p.x, p.y) }); break }
        case 'flowers': { const s = solid(`fl${p.v}${city}`, () => flower(city ? p.v : 4 + p.v % 4)); put(s, p.x + (this.reduced ? 0 : Math.round(Math.sin(time * 1.4 + p.x) * .7) / T), p.y); if (city ? !town && (p.v === 4 || p.v === 5) && (p.x + p.y * 3 | 0) % 3 === 0 : p.v < 2) glow.push([p.x, p.y, '#b8a6ff', 20]); break }
        default: list.push({ y: p.y, f: () => put(solid(`city${p.kind}${p.v}`, () => thing(p.kind, p.v)!), p.x, p.y) })
          if (p.kind === 'streetlamp' && !p.v) { glow.push([p.x, p.y - 2.9, '#ffd98a', 34], [p.x, p.y - .3, '#ffd98a', 60]) }
          if (p.kind === 'lanterns') glow.push([p.x, p.y - 1, '#ffcf7a', 70]); if (p.kind === 'forge') { glow.push([p.x, p.y - .5, '#ff8b3d', 52]); list.push({ y: p.y + .02, f: () => { for (let i = 0; i < 3; i++) flame(c, p.x * T + ox - 6 + i * 6, p.y * T + oy - 15, 8 + i % 2 * 4, '#ff8b3d', '#ffe6a0', time, i * 4) } }) }
      }
    }
    const swirl = (x: number, y: number, col: string) => { glow.push([x, y - 1, col, 84]); list.push({ y, f: () => { const X = x * T + ox, Y = y * T + oy - 20; shadow(x, y, 13); disc(c, X, Y, 14, 22, '#1b1a35'); disc(c, X, Y, 12, 20, '#0f3b48'); disc(c, X, Y, 8, 14, '#1f7f7c'); for (let i = 0; i < 60; i++) { const a = i * 2.4 + time * 2.2, q = Math.sqrt(i / 60); R(c, X + Math.cos(a) * q * 11, Y + Math.sin(a) * q * 18, 2, 2, i % 5 === 0 ? '#ffffff' : q > .8 ? col : shade(col, -.45 + q * .4)) } for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; R(c, X + Math.cos(a) * 12 - 1, Y + Math.sin(a) * 19.5 - 1, 2, 3, i % 2 ? '#fff6d8' : col) } } }) }
    if (town) {
      for (const k of this.walkers) { if (!vis(k.x, k.y)) continue; const pose = k.wait > 0 ? 'i' + Math.floor(time * 2 + k.n) % 4 : 'w' + Math.floor(time * 7 + k.n) % 6, s = solid(`t${k.n}${pose}${k.d}`, () => person(towns(k.n), {}, pose, k.d)); list.push({ y: this.depth(k.x, k.y), f: () => { shade2(k.x, k.y, 8); put(s, k.x, k.y) } }) }
      this.flock(m, dt, pl.x, pl.y); for (const b of this.birds) { if (!vis(b.x, b.y)) continue; const X = Math.round(b.x * T + ox), Y = Math.round(b.y * T + oy), h = Math.min(60, b.up * 44), lit = b.n % 3 ? '#8f949c' : '#d9d4c8', f = Math.floor(time * 14 + b.n) & 1, l = b.vx < 0 ? -1 : 1, peck = !b.up && Math.sin(time * 5 + b.n * 2.3) > .5 ? 1 : 0; list.push({ y: b.y, f: () => { c.globalAlpha = .3; R(c, X - 2, Y, 5, 1, '#1d1b38'); c.globalAlpha = 1; R(c, X - 2, Y - 3 - h, 4, 2, lit); R(c, X + l * 2, Y - 4 - h + peck * 2, 2, 2, b.n % 3 ? '#5d6a78' : lit); R(c, X - l * 3, Y - 3 - h, 2, 1, '#5c6167'); if (b.up) { R(c, X - 1, Y - (f ? 6 : 2) - h, 3, 3, '#b8bcc0') } else R(c, X, Y - 1, 1, 1, '#d8785c') } }) }
      if (this.gate) swirl(this.gate[0], this.gate[1], '#7df0d2')
    }
    if (pl.snared > 0) list.push({ y: pl.y + .1, f: () => { for (let i = 0; i < 8; i++) { const a = i * .785 + pl.x, h = 13 + i % 3 * 4; for (let k = 0; k < h; k++) R(c, pl.x * T + ox + Math.cos(a + k * .12) * (10 - k * .45), pl.y * T + oy + Math.sin(a + k * .12) * (6 - k * .25) - k, 2, 1, k % 4 ? '#d4ccbd' : '#8d8478') } } })
    if (w.debtor) {
      const [x, y] = m.cell, q = Math.floor(time * 1.4) % 4, s = debtorSprite(w.debtor, facing(pl.x - x, pl.y - y), 'i' + q); glow.push([x, y - 1, '#ffe2b0', 92])
      for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; R(c, x * T + ox + Math.cos(a) * 24 - 1, y * T + oy + Math.sin(a) * 18 - 1, i % 5 === 4 ? 3 : 1, 3, '#e9c27a') }
      list.push({ y, f: () => { shade2(x, y, 9); put(s, x, y); for (const k of [-1, 1]) for (let i = 0; i < 9; i++) R(c, x * T + ox + k * (5 + i * 2.2), y * T + oy - 9 + Math.sin(i / 8 * 3.14) * 5 + i * .9, 2, i % 2 ? 1 : 2, i % 2 ? '#6d6876' : '#b5b0bc'); const b = Math.round(Math.sin(time * 3) * 1.4); R(c, x * T + ox - 1, y * T + oy - (s.top ?? 36) - 12 + b, 3, 6, '#ffe08a'); R(c, x * T + ox - 1, y * T + oy - (s.top ?? 36) - 5 + b, 3, 2, '#ffe08a') } })
    }
    for (const o of w.lodes) {
      if (!vis(o.x, o.y)) continue
      const M = MATS[o.kind], spent = o.left <= 0, hit = pl.dig?.id === o.id ? Math.round(Math.sin(pl.dig.t * 18.5) * 1.2) / T : 0
      list.push({ y: o.y, f: () => { shadow(o.x, o.y, 13); put(solid(`lode${o.kind}${spent}`, () => lode(o.kind, spent)), o.x + hit, o.y) } }); if (!spent) glow.push([o.x, o.y - .5, M.colour, o.kind === 'iron' ? 34 : 58])
    }
    for (const d of w.drops) {
      const b = Math.round(Math.abs(Math.sin(d.t * 3)) * 3), col = d.item ? ['#c9c4b4', '#7ecb7a', '#6db4ea', '#e9b44c', '#e2607f'][d.item.rarity]! : '#f0c94f'
      list.push({ y: d.y, f: () => { shadow(d.x, d.y, 5); if (d.item) { stamp(get('chest', () => prop('chest', 0)), d.x, d.y, 3 - b); c.globalAlpha = fit(pl.p.cls, d.item) === 'no' ? 0 : .45; R(c, d.x * T + ox - 1, d.y * T + oy - 46, 2, 36, col); c.globalAlpha = 1 } else { disc(c, d.x * T + ox, d.y * T + oy - 3 - b, 3, 3, '#a87a24'); disc(c, d.x * T + ox, d.y * T + oy - 4 - b, 2.5, 2.5, col) } } })
      if (d.item) glow.push([d.x, d.y - .5, col, fit(pl.p.cls, d.item) === 'no' ? 16 : 40])
    }
    for (const h of w.thralls) {
      if (!vis(h.x, h.y)) continue
      const id = -1e6 - h.id, was = this.facingOf.get(id) ?? { x: h.x, y: h.y, d: facing(h.dx, h.dy) }, far = Math.hypot(h.x - was.x, h.y - was.y), going = far > .004; if (h.act > 0 || going) was.d = facing(h.dx, h.dy); was.x = h.x; was.y = h.y; this.facingOf.set(id, was)
      const f = h.act > .14 ? 7 : h.act > 0 ? 8 : going ? Math.floor(time * 9 + h.id) % 6 : 6, s = solid(`h${h.look}${f}.${was.d}`, () => helper(h.look, was.d, f)), fade = Math.min(1, h.life * 1.5, (h.max - h.life) * 4 + .15)
      list.push({ y: this.depth(h.x, h.y), f: () => { c.globalAlpha = fade; put(s, h.x, h.y); c.globalAlpha = 1 } }); glow.push([h.x, h.y - .4, '#bfe6ff', 26])
    }
    for (const e of w.enemies) {
      if (!vis(e.x, e.y) || veiled(w, e)) continue
      const rose = e.id === w.hold?.boss && w.hold.rise > 0 ? 1 - w.hold.rise : 1
      const d = ENEMIES[e.kind], was = this.facingOf.get(e.id) ?? { x: e.x, y: e.y, d: hash(e.id, 1, 1) * DIRS | 0 }, vx = e.x - was.x, vy = e.y - was.y, far = Math.hypot(vx, vy)
      if (e.stun <= 0) { if (e.state === 'windup' || e.state === 'charge' || e.state === 'hold') was.d = facing(e.dx, e.dy); else if (far > .12) was.d = facing(vx, vy); else if (e.state === 'chase' && !e.moving) was.d = facing(pl.x - e.x, pl.y - e.y) } if (far > .12) { was.x = e.x; was.y = e.y } this.facingOf.set(e.id, was)
      const out = HIDES.has(e.kind) && e.state !== 'idle', f = e.stun > 0 ? out ? 0 : 6 : e.state === 'windup' ? ENEMIES[e.kind].attacks[e.atk]?.kind === 'pattern' ? 14 : 10 + (e.t < e.wind * .45 ? 1 : 0) : e.state === 'hold' ? 12 : e.state === 'charge' || (e.state === 'recover' && e.t > .12) ? 12 : e.moving ? Math.floor(time * 3.6 * e.speed * (e.slow > 0 ? .5 : 1) + e.id) % 6 : out ? [0, 3][Math.floor(time * .8 + e.id) % 2]! : 6 + Math.floor(time * 3 + e.id) % 4, key = `e${e.kind}${f}.${was.d}`
      let s = solid(key, () => creature(e.kind, f, was.d)), kk = key
      const paint = (col: string, a: number) => { const from = s; s = solid(kk, () => Object.assign(tint(from, col, a), { ay: from.ay })) }
      if (e.overdue) { kk += 'o'; paint('#c4123f', .36) } if (e.flash > 0) { kk += 'w'; paint('#ffffff', .5) }
      const z = e.overdue ? 1.6 : e.minion && !d.swarm ? .7 : 1, tall = ((solid(`e${e.kind}0.2`, () => creature(e.kind, 0, 2)).top ?? 34) + 2) * z
      list.push({ y: e.y, f: () => {
        shade2(e.x, e.y, e.r * 18 + 3)
        const jx = e.state === 'windup' ? Math.round(Math.sin(time * 50)) : 0
        if (rose < 1) { const n = Math.max(1, Math.round(s.height * rose)); c.drawImage(s, 0, 0, s.width, n, Math.round(e.x * T + ox - s.width / 2), Math.round(e.y * T + oy - s.ay + s.height - n), s.width, n); this.burst(e.x, e.y, 2, '#ffffff', 1.4) } else put(s, e.x + jx / T, e.y, z)
        if (e.hexes.length) for (let i = 0; i < 3; i++) R(c, e.x * T + ox - 5 + i * 4, e.y * T + oy - tall + Math.round(Math.sin(time * 5 + i)), 2, 3, '#c58bff')
        if (e.slow > 0) disc(c, e.x * T + ox, e.y * T + oy + 1, e.r * 16, 2, '#9fe3ff')
        if (e.stun > 0) for (let i = 0; i < 3; i++) R(c, e.x * T + ox + Math.cos(time * 6 + i * 2.1) * 8, e.y * T + oy - tall + Math.sin(time * 6 + i * 2.1) * 3, 2, 2, '#ffe08a')
        if ((e.hp < e.maxHp || e.overdue) && !d.boss) { const bw = e.overdue ? 40 : 20, X = Math.round(e.x * T + ox - bw / 2), Y = Math.round(e.y * T + oy - tall - 5); R(c, X - 1, Y - 1, bw + 2, 4, '#1a1426'); R(c, X, Y, bw * Math.max(0, e.hp / e.maxHp), 2, e.overdue ? '#ff3b5c' : '#e2607f') }
      } })
      if (e.overdue) { glow.push([e.x, e.y - 1, '#ff3b5c', 90]); if (Math.random() < .3) this.motes.push({ x: e.x + (Math.random() - .5) * 1.6, y: e.y - Math.random() * 1.5, vx: 0, vy: -1.4, t: 0, life: .8, col: '#ff3b5c', g: -1 }) }
      const lit = GLOW[e.kind]; if (lit && !(HIDES.has(e.kind) && !out)) glow.push([e.x, e.y - lit[1], lit[0], lit[2]])
      if (d.guards && e.state !== 'windup' && e.state !== 'recover' && e.stun <= 0) list.push({ y: e.y + e.dy * .5 + .05, f: () => { const a = Math.atan2(e.dy, e.dx); for (let i = -4; i <= 4; i++) { const an = a + i * .2, px = e.x * T + ox + Math.cos(an) * 17, py = e.y * T + oy - 12 + Math.sin(an) * 11 + Math.sin(time * 3 + i) * 1.5; R(c, px - 2, py - 4, 4, 6, i % 2 ? '#efe2c2' : '#d5c19a'); R(c, px - 1, py - 2, 2, 1, '#8d3f4d') } } })
    }
    for (const e of w.enemies) if (e.state === 'hold') {
      const d = ENEMIES[e.kind], a = d.attacks[e.atk % d.attacks.length]!, X = e.x * T + ox, Y = e.y * T + oy, an = Math.atan2(e.dy, e.dx), eye = ((solid(`e${e.kind}0.2`, () => creature(e.kind, 0, 2)).top ?? 34) * .66 | 0), wide = e.overdue ? 1.35 : 1
      if (a.kind === 'laser') e.reach.forEach((l, k) => {
        const b = an + k / e.reach.length * 6.283, C = Math.cos(b), S = Math.sin(b), L = l * T; c.globalAlpha = .3; for (let i = 6; i < L; i += 2) R(c, X + C * i - 4 * wide, Y + S * i - 3 * wide, 8 * wide, 6 * wide, '#ff4a4a'); c.globalAlpha = 1
        list.push({ y: Math.max(e.y, e.y + S * l) + .3, f: () => {
          for (let i = 4; i < L; i++) { const up = i < 20 ? eye + (9 - eye) * i / 20 : 9, n = (3.4 + Math.sin(i * .35 - time * 34) * .9) * wide, x = X + C * i, y = Y + S * i - up; c.globalAlpha = .45; R(c, x - n, y - n, n * 2, n * 2, '#ff9b3d'); c.globalAlpha = 1; R(c, x - n * .45, y - n * .45, Math.max(1, n * .9), Math.max(1, n * .9), i % 9 < 5 ? '#ffffff' : '#fff0b0') }
          for (let i = 0; i < 10; i++) { const q = i * .628 + time * 9, n = 3 + ((time * 7 + i * .37) % 1) * 10; R(c, X + C * L + Math.cos(q) * n, Y + S * L - 8 + Math.sin(q) * n, 2, 2, i % 2 ? '#fff0b0' : '#ff8b3d') }
        } }); for (let q = 1; q < l; q += 1.6) glow.push([e.x + C * q, e.y + S * q - .4, '#ffcf6a', 38])
      })
      else if (a.kind === 'breath') {
        list.push({ y: e.y + Math.max(.2, e.dy * a.range * .6), f: () => { for (let i = 0; i < (d.boss ? 150 : 80); i++) { const u = (time * 2.1 + i * .618) % 1, b = an + ((i * .37) % 1 - .5) * .94, l = u * a.range * wide * T, n = 2 + u * (d.boss ? 9 : 6); c.globalAlpha = Math.min(1, (1 - u) * 1.6) * .85; disc(c, X + Math.cos(b) * l, Y + Math.sin(b) * l - 12 * (1 - u) - 3, n, n * .8, u < .25 ? '#fff0b0' : u < .55 ? '#ffb347' : u < .8 ? '#f0622c' : '#7a2a2a') } c.globalAlpha = 1 } })
        for (let q = .8; q < a.range; q += 1.3) glow.push([e.x + e.dx * q, e.y + e.dy * q, '#ff8b3d', 60])
      }
    }
    for (const p of Object.values(w.players)) {
      const look = lookOf(p.p), dir = (facing(p.fx, p.fy) + (p.act === 's' && p.swing > 0 ? Math.floor((1 - p.swing / p.swingMax) * DIRS) : 0)) % DIRS, pose = p.dead ? 'i0' : p.channel > 0 ? (p.beam ? 'b' : 'c') + Math.floor(time * 6) % 2 : p.air ? (p.air.t > p.air.total * .3 ? 'c0' : 'o1') : p.dash > 0 && p.dashSkill?.slam ? 'r0' : p.swing > 0 ? (p.act === 'c' ? 'c' + Math.floor(time * 9) % 2 : p.act + Math.min(3, Math.floor((1 - p.swing / p.swingMax) * 4))) : p.block ? 'g' + (p.moving ? Math.floor(time * 7) % 6 : 9) : p.dash > 0 ? 'w1' : p.moving ? 'w' + Math.floor(time * 11) % 6 : 'i' + Math.floor(time * 2.2) % 4
      if (p.air) glow.push([p.x, p.y - Math.sin((1 - p.air.t / p.air.total) * Math.PI) * 6 - .6, '#ffb057', 90])
      let s = lookSprite(look, pose, dir); if (p.hurt > .1) { const from = s; s = solid(`h${look.key}${pose}${dir}r`, () => Object.assign(tint(from, '#ff4040', .65), { ay: from.ay, top: from.top })) } else if (p === pl && !p.dead) { const from = s; s = solid(`h${look.key}${pose}${dir}m`, () => halo(from)) }
      const best = Math.max(0, ...Object.values(p.p.gear).map(i => i!.rarity)); if (best > 2) glow.push([p.x, p.y - .8, best > 3 ? '#e2607f' : '#e9b44c', 46])
      list.push({ y: city ? this.depth(p.x, p.y) : p.y, f: () => {
        shade2(p.x, p.y, 10)
        if (!town && !p.dead) { c.globalAlpha = p === pl ? .9 : .5; c.strokeStyle = CLASSES[p.p.cls].colour; c.lineWidth = 1; c.beginPath(); c.ellipse(p.x * T + ox, p.y * T + oy, 13, 6.5, 0, 0, 7); c.stroke(); if (p === pl) { c.strokeStyle = '#fff3cf'; c.beginPath(); c.ellipse(p.x * T + ox, p.y * T + oy, 13, 6.5, 0, 3.3, 4.6); c.stroke() } c.globalAlpha = 1 }
        if (p.dead) { c.save(); c.translate(Math.round(p.x * T + ox), Math.round(p.y * T + oy)); c.rotate(Math.PI / 2); c.drawImage(s, -s.width / 2, 18 - s.ay); c.restore(); return }
        if (p.dash > 0) for (let i = 1; i < 4; i++) { c.globalAlpha = .3 / i; put(s, p.x - p.dvx * .02 * i, p.y - p.dvy * .02 * i); c.globalAlpha = 1 }
        if (p.dash > 0 && p.dashSkill?.slam) { c.save(); c.translate(Math.round(p.x * T + ox), Math.round(p.y * T + oy - 13)); c.rotate((1 - p.dash / .38) * 6.283 * (p.dvx < 0 ? -1 : 1)); c.drawImage(s, -s.width / 2, -s.ay + 13); c.restore(); if (dt) this.burst(p.x, p.y + .1, 1, '#b9a68c', .4) }
        else put(s, p.x, p.y - (p.air ? Math.sin((1 - p.air.t / p.air.total) * Math.PI) * 6 : 0))
        const cap = stamMax(p.p); if (cap && !town && (p.block || p.stam < cap - .5 || p.guardDown > 0)) { const bx = Math.round(p.x * T + ox) - 11, by = Math.round(p.y * T + oy) + 8, down = p.guardDown > 0; R(c, bx - 1, by - 1, 24, 5, '#0d0b12'); R(c, bx, by, 22 * (down ? 1 - p.guardDown / SHIELD.broken : p.stam / cap), 3, down ? '#7b6f80' : p.stam < cap * .3 ? '#ff8b5a' : '#9fd6f2') }
        if (p.block) { const a = Math.atan2(p.fy, p.fx), hot = p.blockT < SHIELD.perfect; for (let i = -9; i <= 9; i++) { const an = a + i * .13; c.globalAlpha = (hot ? .95 : .5) * (1 - Math.abs(i) / 12); R(c, p.x * T + ox + Math.cos(an) * 17, p.y * T + oy - 12 + Math.sin(an) * 14, 2, 3, hot ? '#fff0b8' : '#9fd6f2') } c.globalAlpha = 1 }
        const ring = p.buffs.guard > 0 ? '#9fe3ff' : p.buffs.rage > 0 ? '#ff6b55' : p.buffs.lucky > 0 ? '#f2d25c' : p.buffs.parry > 0 ? '#ffffff' : ''
        if (ring) for (let i = 0; i < 8; i++) R(c, p.x * T + ox + Math.cos(time * 3 + i * .785) * 13, p.y * T + oy - 10 + Math.sin(time * 3 + i * .785) * 8, 2, 2, ring)
        if (p.barrier > 0) { c.globalAlpha = .3; c.fillStyle = c.strokeStyle = p.p.cls === 'haemancer' ? '#ff5c78' : '#ffe9a8'; c.lineWidth = 1; c.beginPath(); c.ellipse(p.x * T + ox, p.y * T + oy - 17, 17, 25, 0, 0, 7); c.fill(); c.globalAlpha = .85; c.stroke(); c.globalAlpha = 1 }
        if (p.dig) { const o = w.lodes.find(q => q.id === p.dig!.id), q = o ? Math.min(1, p.dig.t / MATS[o.kind].dig) : 0, bx = Math.round(p.x * T + ox) - 14, by = Math.round(p.y * T + oy) - (s.top ?? 40) - 9; R(c, bx - 1, by - 1, 30, 6, '#0d0b12'); R(c, bx, by, 28 * q, 4, o ? MATS[o.kind].colour : '#fff') }
        if (p.recall > 0) { const q = p.recall / 2.5; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + time * 2; if (i / 26 < q) R(c, p.x * T + ox + Math.cos(a) * 17, p.y * T + oy + Math.sin(a) * 9, 2, 2, '#7df0d2') } c.globalAlpha = .4; R(c, p.x * T + ox - 9, p.y * T + oy - 90 * p.recall / 2.5, 18, 90 * p.recall / 2.5, '#ffe9a8'); c.globalAlpha = 1 }
      } })
      glow.push([p.x, p.y - .6, '#ffe2b0', 112])
    }
    for (const b of w.bursts) {
      const q = 1 - b.t / b.total, X = b.x * T + ox, Y = b.y * T + oy
      if (b.style !== 'tide' && b.style !== 'blood' && b.style !== 'seed') { // something coming down from above
        const rr = b.r * T, u = Math.max(0, q), col = EL_COLOUR[b.element]; c.globalAlpha = .16 + u * .3; disc(c, X, Y, rr * (.25 + u * .75), rr * (.25 + u * .75), '#08060f'); c.globalAlpha = .9; c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, rr, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { const a = i * .5236 + time * 1.5; R(c, X + Math.cos(a) * rr * (1.35 - u * .35), Y + Math.sin(a) * rr * (1.35 - u * .35), 2, 2, col) } c.globalAlpha = 1
        glow.push([b.x, b.y, col, Math.round(4 + u * 8) * 10]); if (q < 0) continue
        const far = 1 - q; if (b.style === 'comet') for (const k of [0, .3, .6]) glow.push([b.x + (far * 190 + k * 110) / T, b.y - (far * 360 + 10 + k * 200) / T, k ? '#ff8b3d' : '#ffd27a', 110]); else if (b.style === 'dawn') for (let k = 0; k < 6; k++) glow.push([b.x, b.y - k * 4, '#ffe9a8', 90]); else glow.push([b.x, b.y - (b.style === 'coin' ? 12 + far * 230 : 20 + far * far * 270) / T, b.style === 'palm' ? '#ffd9a0' : '#f2c84a', b.style === 'coin' ? 40 : 90])
        list.push({ y: b.style === 'coin' ? b.y + .1 : b.y + 30, f: () => {
          const w0 = 1 - q
          if (this.theatre.fall(c, b, q, X, Y, rr, time)) return
          if (b.style === 'comet') {
            const dx = w0 * 190, dy = -w0 * 360, px = X + dx, py = Y - 10 + dy
            for (let i = 34; i > 0; i--) { const k = i / 34, wob = Math.sin(i * 1.7 + time * 26) * (2 + k * 5), n = 21 * (1 - k) + 2; c.globalAlpha = (1 - k) * .85; disc(c, px + k * 92 + wob, py - k * 172 + wob * .4, n, n, k < .22 ? '#fff0b8' : k < .45 ? '#ffb04a' : k < .72 ? '#e2542f' : '#5a2430') } c.globalAlpha = 1
            disc(c, px, py, 21, 21, '#ff9a3c'); disc(c, px, py, 18, 18, '#4a2a2e'); disc(c, px - 4, py - 4, 13, 13, '#6d4038'); disc(c, px + 6, py - 7, 4, 3, '#3a2026'); disc(c, px - 7, py - 2, 3, 3, '#3a2026'); for (let i = 0; i < 14; i++) { const a = i * 2.4 + time * 5, d = 3 + i % 3 * 4; R(c, px + Math.cos(a) * d - 1, py + Math.sin(a) * d - 1, 3, 2, i % 2 ? '#ffd27a' : '#2a171e') } disc(c, px - 6, py + 13, 9, 4, '#ffe9a8')
          } else if (b.style === 'coin') { const py = Y - 12 - w0 * 230, n = Math.abs(Math.cos(time * 13 + b.x)) * 10 + 2; c.globalAlpha = .3; R(c, X - 3, py - 44, 6, 40, '#f2c84a'); c.globalAlpha = 1; disc(c, X, py, n + 1.5, 13, '#5a3a12'); disc(c, X, py, n, 11.5, '#d99a2b'); disc(c, X - 1, py - 1, n * .8, 9, '#f2c84a'); if (n > 6) R(c, X - 2, py - 5, 3, 10, '#8a5a18') }
          else if (b.style === 'vault') safe(c, X, Y - w0 * w0 * 330, 1)
          else if (b.style === 'dawn') { const n = 3 + q * rr * .75, top = Y - 400; for (let k = 0; k < 5; k++) { c.globalAlpha = .1 + q * .1; R(c, X - n * (1 - k * .18), top, n * 2 * (1 - k * .18), 400, k > 2 ? '#fff8e0' : '#ffdf8a') } c.globalAlpha = .8; for (let i = 0; i < 16; i++) { const v = (time * 1.4 + i * .618) % 1; R(c, X + Math.sin(i * 5) * n, Y - 200 * (1 - v), 1, 6, '#fff8e0') } c.globalAlpha = 1 }
          else hand(c, X, Y - 8 - w0 * w0 * 220, .7 + q * .3)
        } }); continue
      }
      if (b.style === 'tide') list.push({ y: b.y + 5, f: () => { for (let i = 0; i < 70; i++) { const u = (q * 1.3 + i * .618) % 1, a = i * 2.4 + u * 3.2, d = (1 - u) * (b.r + 1) * T; R(c, X + Math.cos(a) * d, Y - 8 + Math.sin(a) * d * .8, 1 + u * 3, 1 + u * 2, i % 3 ? '#c42b48' : '#ff7a90') } disc(c, X, Y - 16, 3 + q * 9, 3 + q * 9, '#8d1a35'); disc(c, X - 1, Y - 18, 2 + q * 5, 2 + q * 5, '#e0405e') } })
      else {
        const x = b.sx + (b.x - b.sx) * q, y = b.sy + (b.y - b.sy) * q, lift = Math.sin(q * Math.PI) * (b.style === 'seed' ? 34 : 9) + 14 * (1 - q), px = x * T + ox, py = y * T + oy - lift
        c.globalAlpha = .5; c.strokeStyle = b.style === 'seed' ? '#c58bff' : '#ff5c78'; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, b.r * T * (.5 + q * .5), 0, 7); c.stroke(); c.globalAlpha = 1
        list.push({ y: y + 1, f: () => {
          if (b.style === 'seed') { shadow(x, y, 4); disc(c, px, py, 4, 4, '#3f5f3a'); disc(c, px - 1, py - 1, 2.4, 2.4, '#8fc26a'); for (let i = 0; i < 6; i++) { const a = time * 12 + i * 1.05; R(c, px + Math.cos(a) * 5, py + Math.sin(a) * 5, 1, 1, '#e4f2c0') } }
          else for (let i = 0; i < 12 + b.r * 7; i++) { const k = i / (12 + b.r * 7), lag = k * 9, a = i * 2.4 + time * 14; disc(c, px - (b.x - b.sx) * k * 5 + Math.cos(a) * (3 + b.r * 1.6) * (1 - k * .4), py + lag * .2 - (b.y - b.sy) * k * 5 + Math.sin(a) * (3 + b.r) * (1 - k * .4), 2.4 - k, 2.4 - k, i % 3 ? '#b8203f' : '#ff6b84') }
        } }); glow.push([x, y - .8, b.style === 'seed' ? '#a77be0' : '#ff4a68', 40])
      }
    }
    for (const p of Object.values(w.players)) {
      if (p.dead || !p.channel) continue
      const X = p.x * T + ox, Y = p.y * T + oy - 14
      if (p.beam > 0) {
        const warm = Math.min(1, p.channel / 2), L = p.beam * T, sx = X + p.fx * 13, sy = Y + p.fy * 9
        list.push({ y: Math.max(p.y, p.y + p.fy * p.beam) + .4, f: () => {
          for (let d = 0; d < L - 8; d += 1) { const wob = Math.sin(d * .16 - time * 22) * (1 + warm), bx = sx + p.fx * d, by = sy + p.fy * d, n = 3 + warm * 4 + Math.sin(d * .3 - time * 30) * .8; c.globalAlpha = .35; R(c, bx - p.fy * wob - n / 2, by + p.fx * wob - n / 2, n, n, '#ffcf6a'); c.globalAlpha = .8; R(c, bx - n / 4, by - n / 4, Math.max(1, n / 2), Math.max(1, n / 2), '#fff6d0') }
          c.globalAlpha = 1; for (let i = 0; i < 8; i++) { const a = i * .785 + time * 5, n = 4 + warm * 6 * ((time * 9 + i * .37) % 1); R(c, sx + p.fx * (L - 8) + Math.cos(a) * n, sy + p.fy * (L - 8) + Math.sin(a) * n, 2, 2, '#fff0b0') }
        } }); for (let d = 1; d < p.beam; d += 1.5) glow.push([p.x + p.fx * d, p.y + p.fy * d - .7, '#ffe9a8', 40 + Math.round(warm * 2) * 10])
      } else if (p.blood > 0) {
        for (const id of p.drain) { const e = w.enemies.find(z => z.id === id); if (!e) continue; const ex = e.x * T + ox, ey = e.y * T + oy - e.r * 26; list.push({ y: Math.max(p.y, e.y) + .3, f: () => { for (let i = 0; i < 16; i++) { const u = (time * 1.6 + i / 16) % 1, bend = Math.sin(u * 3.14) * (8 + id % 5 * 3) * (id % 2 ? 1 : -1); R(c, ex + (X - ex) * u - (Y - ey) * .012 * bend, ey + (Y - 6 - ey) * u - bend, u > .6 ? 3 : 2, 2, i % 3 ? '#c42b48' : '#ff8095') } } }) }
        list.push({ y: p.y + .2, f: () => { const n = Math.round(4 + p.blood * .3); for (let i = 0; i < n; i++) { const a = time * (3.4 + i % 3) + i * 2.4, d = 13 + (i % 4) * 2.5 + p.blood * .05; disc(c, X + Math.cos(a) * d, Y - 2 + Math.sin(a) * d * .55 - (i % 5) * 2, 1.2 + p.blood * .014, 1.2 + p.blood * .014, i % 3 ? '#b8203f' : '#ff6b84') } } }); glow.push([p.x, p.y - .8, '#ff4a68', 48 + Math.round(p.blood / 20) * 8])
      }
    }
    for (const p of Object.values(w.players)) if (!p.dead && p.p.cls === 'wickpriest' && (p.wick < 1 || p.gutter > 0)) list.push({ y: p.y + .6, f: () => { const X = Math.round(p.x * T + ox) - 9, Y = Math.round(p.y * T + oy) + 8, out = p.gutter > 0; R(c, X - 1, Y - 1, 20, 4, '#120e1c'); R(c, X, Y, out ? 18 * (1 - p.gutter / WICK.gutter) : 18 * p.wick, 2, out ? '#7b6f80' : p.wick < .3 ? '#ff6b55' : '#ffd978'); if (out) for (let i = 0; i < 4; i++) { const u = (time * .8 + i / 4) % 1; c.globalAlpha = .5 * (1 - u); disc(c, p.x * T + ox + Math.sin(u * 5 + i) * 3, p.y * T + oy - 42 - u * 14, 2 + u * 2, 2 + u * 2, '#b9b0c4'); c.globalAlpha = 1 } } })
    for (const s of w.shots) {
      const o = w.players[s.owner], coin = s.mine && o?.p.cls === 'coinwright'
      list.push({ y: s.y + .5, f: () => {
        const X = s.x * T + ox, Y = s.y * T + oy - 8, col = EL_COLOUR[s.element]
        if (coin) { for (let i = 1; i < 5; i++) { c.globalAlpha = .6 - i * .12; R(c, X - s.vx * .22 * i, Y - s.vy * .22 * i, 2, 2, col) } c.globalAlpha = 1; const flat = Math.abs(Math.cos(time * 20 + s.vy)) * 3.2 + .8; disc(c, X, Y, flat + 1, 4.4, '#7a5212'); disc(c, X, Y, flat, 3.6, '#f2c84a'); if (flat > 2) R(c, X - 1, Y - 2, 1, 4, '#fff3b4') }
        else if (s.returns) for (let i = 0; i < 9; i++) { const a = time * 26 + i * .3; disc(c, X + Math.cos(a) * 6, Y + Math.sin(a) * 6, .6 + Math.sin(i / 8 * 3.14) * 1.7, .6 + Math.sin(i / 8 * 3.14) * 1.7, i > 5 ? '#ffffff' : col) }
        else if (s.look === 'arrow' || s.look === 'quill') { const a = Math.atan2(s.vy, s.vx), C = Math.cos(a), S = Math.sin(a), n = s.look === 'arrow' ? 15 : 10; c.globalAlpha = .3; for (let i = 0; i < n; i += 2) R(c, X - C * i, Y - S * i + 9, 2, 1, '#0b0a24'); c.globalAlpha = .35; for (let i = n; i < n * 2.2; i += 2) R(c, X - C * i, Y - S * i, 1, 1, s.look === 'arrow' ? '#dff8ee' : '#d9b0ff'); c.globalAlpha = 1; for (let i = 0; i < n; i++) R(c, X - C * i, Y - S * i, s.look === 'arrow' ? 1 : 2, s.look === 'arrow' ? 1 : 2, s.look === 'arrow' ? s.element === 'frost' ? '#dff5fd' : '#e8c98a' : i % 3 ? '#f7f0ff' : '#c9a4f0'); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { R(c, X - C * i - S * i * .7 * k, Y - S * i + C * i * .7 * k, 1, 1, '#ffffff'); if (s.look === 'arrow') R(c, X - C * (n - i) - S * k * 1.6, Y - S * (n - i) + C * k * 1.6, 1, 1, s.element === 'frost' ? '#5fc8ff' : '#ff6b6b') } }
        else if (s.look === 'coin') { const n = Math.abs(Math.cos(time * 16 + s.x)) * 3.4 + .8; disc(c, X, Y, n + 1, 5, '#5a3a78'); disc(c, X, Y, n, 4, '#f0c94f'); if (n > 2) R(c, X - 1, Y - 2, 1, 4, '#7a4fb0') }
        else if (s.look === 'wasp') { for (let i = 0; i < 5; i++) { const a = time * 14 + i * 1.257, px = X + Math.cos(a) * 5 - s.vx * .3 * (i % 2), py = Y + Math.sin(a * 1.3) * 4 - s.vy * .3 * (i % 2); R(c, px - 1, py, 3, 2, i % 2 ? '#ffd24a' : '#f0a02e'); R(c, px, py, 1, 2, '#2a1a22'); R(c, px - 1, py - 1 - Math.floor(time * 30 + i) % 2, 2, 1, '#fff8e6') } }
        else if (s.look === 'glass') { const a = Math.atan2(s.vy, s.vx); for (let i = -4; i < 6; i++) { const n = i < 0 ? 4 + i : (6 - i) * .6; R(c, X + Math.cos(a) * i - n / 2, Y + Math.sin(a) * i - n / 2, Math.max(1, n), Math.max(1, n), i > 1 ? '#ffffff' : i % 2 ? '#7fdcc8' : '#ffc45e') } }
        else { disc(c, X - s.vx * .25, Y - s.vy * .25, 2, 2, shade(col, -.35)); disc(c, X, Y, s.r * T + .5, s.r * T + .5, col); disc(c, X, Y, 1.4, 1.4, '#ffffff') }
      } }); glow.push([s.x, s.y - .4, EL_COLOUR[s.element], 34])
    }
    list.sort((a, b) => a.y - b.y); for (const o of list) o.f()

    // hit effects
    for (const f of this.fx) {
      f.t += dt; const q = f.t / f.life, X = f.x * T + ox, Y = f.y * T + oy - 6; if (q >= 1) continue
      c.strokeStyle = c.fillStyle = f.col; c.globalAlpha = 1 - q
      if (f.kind === 'rift' || f.kind === 'boil') {
        const hot = f.kind === 'boil' ? ['#e4ffc0', '#5fae4a'] : f.col === EL_COLOUR.phys ? ['#e4d5b8', '#7a6654'] : ['#ffe9a8', shade(f.col, -.15)], tall = f.kind === 'boil' ? 44 : 13 + f.r * 13, up = Math.min(1, q * 8) * (q > .55 ? 1 - (q - .55) * 2.2 : 1); c.globalAlpha = Math.min(1, (1 - q) * 2)
        for (let i = 0; i < 5; i++) { const dx = (i - 2) * f.r * 6.5 + hash(i, f.x * 9, 3) * 4, h = tall * (.5 + hash(i, f.y * 9, 4) * .6) * up; for (let j = 0; j < h; j++) { const n = (f.kind === 'boil' ? 3 + Math.sin(j * .5 + time * 20 + i) : (1 - j / h) * 5 + .6); R(c, X + dx - n, Y + 8 - j + (i % 2) * 3, n, 1, hot[0]!); R(c, X + dx, Y + 8 - j + (i % 2) * 3, n, 1, hot[1]!) } }
        if (f.kind === 'boil') for (let i = 0; i < 7; i++) { const u = (q * 1.5 + i * .3) % 1; disc(c, X + Math.sin(i * 4) * 9, Y - u * 50, 3 - u * 2, 3 - u * 2, '#c8f59a') }
        c.globalAlpha = 1; glow.push([f.x, f.y, f.kind === 'boil' ? '#9be06a' : f.col === EL_COLOUR.phys ? '#ffe2b0' : f.col, 40]); continue
      }
      if (this.theatre.land(c, f.kind, X, Y, f.r * T, q)) { glow.push([f.x, f.y, f.col, 150]); continue }
      if (f.kind === 'slam' || f.kind === 'comet' || f.kind === 'coin' || f.kind === 'vault' || f.kind === 'palm' || f.kind === 'dawn') { // the landing: flash, ring, cracks, rubble and dust
        const rr = f.r * T, hot = f.kind === 'comet', gold = f.kind === 'coin' || f.kind === 'vault', out = Math.sqrt(q), seed = f.x * 13 + f.y * 7
        if (f.kind === 'comet' && q < .12 && !this.reduced) { c.globalAlpha = .75 * (1 - q / .12); R(c, 0, 0, this.W, this.H, '#fff0c8') }
        c.globalAlpha = Math.min(1, (1 - q) * 1.6); const n = Math.round(8 + f.r * 3); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + hash(i, seed, 1) * .4, L = rr * (.6 + hash(i, seed, 2) * .5) * Math.min(1, q * 7); for (let d = 5; d < L; d += 2) { const b = a + Math.sin(d * .32 + i * 2) * .13; R(c, X + Math.cos(b) * d, Y + 6 + Math.sin(b) * d, d < L * .45 ? 3 : 2, 2, hot ? (d < L * .6 ? '#ffd27a' : '#e2542f') : f.kind === 'palm' || f.kind === 'dawn' ? '#ffe9b8' : gold ? '#c78bff' : d % 6 < 2 ? '#fff2c8' : '#a07a4a') } }
        for (const [k, w0] of [[1.15, 5], [.8, 2]] as const) { c.globalAlpha = (1 - q) * .9; c.strokeStyle = hot ? '#ffb04a' : gold ? '#f2c84a' : f.kind === 'palm' ? '#ffd9a0' : f.col; c.lineWidth = w0 * (1 - q) + 1; c.beginPath(); c.arc(X, Y + 6, rr * out * k, 0, 7); c.stroke() }
        for (let i = 0; i < 10 + f.r * 7; i++) { const a = i * 2.4 + seed, d = rr * q * (.5 + hash(i, seed, 5)), z = Math.sin(Math.min(1, q * 1.3) * 3.14) * (14 + hash(i, seed, 6) * (hot ? 46 : 22)), k = 2 + i % 3; c.globalAlpha = Math.min(1, (1 - q) * 3); R(c, X + Math.cos(a) * d, Y + 6 + Math.sin(a) * d - z, k, k, gold ? (i % 2 ? '#f2c84a' : '#ffe9a8') : hot && i % 2 ? '#ff9a3c' : f.kind === 'dawn' ? '#fff4cf' : i % 3 ? '#8a7460' : '#c9b394') }
        for (let i = 0; i < 9; i++) { const a = i * .698 + seed, d = rr * (.35 + out * .75); c.globalAlpha = .34 * (1 - q); disc(c, X + Math.cos(a) * d, Y + 4 + Math.sin(a) * d * .8 - q * 14, 5 + q * 8, 4 + q * 7, hot ? '#6a4040' : gold ? '#7a5fa0' : f.kind === 'dawn' ? '#ffe9a8' : '#9c8a78') }
        c.globalAlpha = Math.min(1, (1 - q) * 2.5); if (f.kind === 'vault') safe(c, X, Y + 6, 1); if (f.kind === 'palm') hand(c, X, Y - 4, Math.min(1, 1.6 * (1 - q))); if (f.kind === 'dawn') { c.globalAlpha = .4 * (1 - q); R(c, X - rr * .7 * (1 - q), Y - 400, rr * 1.4 * (1 - q), 404, '#fff4cf') }
        c.globalAlpha = 1; glow.push([f.x, f.y, hot ? '#ffb04a' : f.kind === 'slam' ? '#ffe2b0' : f.col, Math.round((1 - q) * (8 + f.r * 4)) * 10]); continue
      }
      if (f.style === 'blitz') { const L = f.r * T; for (const [w0, col] of [[4, '#8a6bff'], [2, '#fff6b8']] as const) { let y0 = 0; for (let d = 0; d < L; d += 3) { y0 = Math.max(-7, Math.min(7, y0 + (hash(d, f.x * 31, w0) - .5) * 9)); R(c, X + f.ax * d - f.ay * y0 - w0 / 2, Y - 6 + f.ay * d + f.ax * y0 - w0 / 2, w0, w0 + 1, col) } } c.globalAlpha = 1; glow.push([f.x + f.ax * f.r / 2, f.y + f.ay * f.r / 2, '#f2e27a', 90]); continue }
      const blow = f.style && /^(bulwark|duellist|ravager|stillhand)0[abcd]$/.test(f.style) ? f.style.at(-1)! : ''
      if (blow && f.arc > 6) { // a full turn
        const a0 = Math.atan2(f.ay, f.ax), big = f.style!.startsWith('ravager'); for (let i = 0; i < 90; i++) { const u = i / 90, lag = q * 1.7 - u; if (lag < 0 || lag > .75) continue; const a = a0 + u * 6.9; for (const [d, col, n] of big ? [[.98, '#ffcf8a', 5], [.8, '#e2542f', 4], [.62, '#8d2a24', 3]] as const : [[.95, '#ffffff', 3], [.82, '#ffb0a0', 2]] as const) R(c, X + Math.cos(a) * f.r * T * d, Y + Math.sin(a) * f.r * T * d * .9, n * (1 - lag), n * (1 - lag), col) } c.globalAlpha = 1; glow.push([f.x, f.y, f.col, 80]); continue }
      if (f.style === 'bulwark0a' || f.style === 'bulwark0b') { // a slow, thick sweep with weight behind it
        const a = Math.atan2(f.ay, f.ax), way = f.style === 'bulwark0b' ? -1 : 1; for (let i = 0; i < 40; i++) { const u = i / 39, lag = q * 1.8 - u; if (lag < 0) break; const an = a + way * (u - .5) * f.arc, n = Math.max(1, 6 * (1 - lag) * Math.sin(u * 3.14) + 1); R(c, X + Math.cos(an) * f.r * T * .86 - n / 2, Y + Math.sin(an) * f.r * T * .86 - n / 2, n, n, '#cfe2ee'); R(c, X + Math.cos(an) * f.r * T * .66, Y + Math.sin(an) * f.r * T * .66, n * .6, n * .6, '#6fa8c9') } c.globalAlpha = 1; glow.push([f.x, f.y, f.col, 60]); continue }
      if (blow && f.style!.startsWith('stillhand') && f.r > 2.6) { // a staff: a long sweep with its element trailing off the tip
        const a = Math.atan2(f.ay, f.ax), way = blow === 'b' ? -1 : 1, thrust = blow === 'c'; for (let i = 0; i < 46; i++) { const u = i / 45, lag = q * 1.9 - u; if (lag < 0) break; const an = thrust ? a + Math.sin(i * 1.9) * .06 : a + way * (u - .5) * f.arc, d = f.r * T * (thrust ? .2 + u * .8 : .93), n = Math.max(1, (thrust ? 5 : 6) * (1 - lag * .8) * (thrust ? 1 : Math.sin(u * 3.14)) + 1), x = X + Math.cos(an) * d, y = Y + Math.sin(an) * d; R(c, x - n / 2, y - n / 2, n, n, i % 4 ? f.col : '#ffffff'); if (!thrust) R(c, X + Math.cos(an) * d * .72, Y + Math.sin(an) * d * .72, n * .5, n * .5, shade(f.col, -.25)); if (i % 5 === 0) R(c, x + Math.sin(i * 7 + q * 9) * 5, y - q * 9 + Math.cos(i * 3) * 4, 2, 2, '#ffffff') } c.globalAlpha = 1; glow.push([f.x + f.ax * f.r * .6, f.y + f.ay * f.r * .6, f.col, 80]); continue }
      if (f.style === 'duellist0c') { const L = f.r * T * Math.min(1, q * 4); for (let d = 6; d < L; d += 2) { const n = 4 * (1 - d / (f.r * T)) * (1 - q) + 1; R(c, X + f.ax * d - n / 2, Y + f.ay * d - n / 2, n, n, d > L - 8 ? '#ffffff' : '#ffc4b8') } c.globalAlpha = 1; glow.push([f.x, f.y, f.col, 70]); continue }
      if (f.style === 'spike') { // ice bursts up through the floor, then sinks
        c.globalAlpha = Math.min(1, (1 - q) * 2.4); for (const [dx, k] of [[-7, .7], [0, 1], [7, .62], [-3, .5], [4, .8]] as const) { const h = 25 * k * Math.min(1, q * 7) * (q > .7 ? 1 - (q - .7) * 2 : 1); for (let j = 0; j < h; j++) { const n = (1 - j / h) * 4.4 * k + .6; R(c, X + dx - n, Y + 8 - j, n, 1, '#e9fbff'); R(c, X + dx, Y + 8 - j, n, 1, '#62b4dc') } }
      } else if (f.style === 'lash') { // a chain flung out and dragged back
        const L = f.r * T * (q < .35 ? q / .35 : 1 - (q - .35) / .65), a = Math.atan2(f.ay, f.ax); c.globalAlpha = 1; for (let i = 6; i < L; i += 3) { const w = Math.sin(i * .13 - q * 14) * 5 * (1 - i / (f.r * T)); R(c, X + Math.cos(a) * i - Math.sin(a) * w - 1, Y - 6 + Math.sin(a) * i + Math.cos(a) * w - 1, i % 2 ? 3 : 2, 2, i % 2 ? '#e4d4ff' : '#8c74c8') } disc(c, X + Math.cos(a) * L, Y - 6 + Math.sin(a) * L, 3, 3, '#ffffff')
      } else if (f.style === 'bulwark0c') { // a slam: cracks run out from the blow
        for (let i = 0; i < 7; i++) { const a = Math.atan2(f.ay, f.ax) + (i / 6 - .5) * f.arc; for (let d = 9; d < f.r * T * Math.min(1, q * 2.2); d += 2) R(c, X + Math.cos(a + Math.sin(d * .5 + i) * .1) * d, Y + 6 + Math.sin(a + Math.sin(d * .5 + i) * .1) * d, d < 18 ? 3 : 2, 2, d % 6 < 2 ? '#fff2c8' : '#c98f3d') }
      } else if (f.style?.startsWith('duellist0')) { // one thin, very fast line
        const a = Math.atan2(f.ay, f.ax), tilt = f.style.endsWith('b') ? .6 : -.6; for (let k = -1; k <= 1; k += .06) { const bx = X + Math.cos(a) * f.r * T * .62 + Math.cos(a + 1.57 + tilt) * k * 20, by = Y + Math.sin(a) * f.r * T * .62 + Math.sin(a + 1.57 + tilt) * k * 20, n = (1 - Math.abs(k)) * 3 * (1 - q) + 1; R(c, bx - n / 2, by - n / 2, n, n, '#ffffff') }
      } else if (f.style?.startsWith('ravager0')) { // a wide double arc, ragged at the edge
        const a = Math.atan2(f.ay, f.ax); for (let i = 0; i < 46; i++) { const u = i / 45; if (u > q * 1.8) break; const an = a + (f.style.endsWith('b') ? -1 : 1) * (u - .5) * f.arc; for (const [d, col, n] of [[.95, '#ffb057', 4], [.76, '#e2542f', 3], [.6, '#8d2a24', 2]] as const) R(c, X + Math.cos(an) * f.r * T * d, Y + Math.sin(an) * f.r * T * d, n, n - (i % 3 === 0 ? 1 : 0), col) }
      } else if (f.style?.startsWith('stillhand0')) { // air pushed off the palm in rings
        for (const k of [.45, .75, 1.05]) { const d = f.r * T * k * (.5 + q * .6) * (f.style.endsWith('c') ? 1.5 : 1), a = Math.atan2(f.ay, f.ax); c.strokeStyle = k < .6 ? '#ffffff' : '#ffd9a0'; c.lineWidth = 2; c.beginPath(); c.ellipse(X + Math.cos(a) * d, Y + Math.sin(a) * d, 3, (5 + k * 5) * (f.style.endsWith('c') ? 1.8 : 1), a, 0, 7); c.stroke() }
      } else if (f.style === 'haemancer1') { // blood pulled in, not pushed out
        const a = Math.atan2(f.ay, f.ax); for (let i = 0; i < 44; i++) { const d = f.r * T * Math.max(0, 1 - q * 1.2) * (.3 + (i * .618) % 1 * .7), an = a + ((i * .37) % 1 - .5) * f.arc; R(c, X + Math.cos(an) * d, Y + Math.sin(an) * d, 3, 2, i % 3 ? '#c42b48' : '#ff8095') }
      } else if (f.style === 'hedgewitch2') { // words you can nearly read
        const a = Math.atan2(f.ay, f.ax); for (let i = 0; i < 12; i++) { const an = a + (i / 11 - .5) * f.arc, d = f.r * T * (.25 + q * .75) * (.75 + i % 3 * .12), bx = X + Math.cos(an) * d, by = Y + Math.sin(an) * d; R(c, bx, by - 3, 1, 7, '#d9b0ff'); R(c, bx - 2, by - 2 + i % 4, 5, 1, '#c58bff'); if (i % 2) R(c, bx + 2, by - 3, 1, 3, '#d9b0ff') }
      } else if (f.kind === 'blood' || f.kind === 'tide') {
        for (let i = 0; i < 30; i++) { const a = i * .2094 + f.x, reach = f.r * T * Math.sqrt(q) * (.7 + (i * .618) % 1 * .4); for (let k = 0; k < 6; k++) { const d = reach * (1 - k * .09), n = Math.max(1, (4 - k * .5) * (1 - q * .6)); R(c, X + Math.cos(a) * d - n / 2, Y + 6 + Math.sin(a) * d * .85 - n / 2 - Math.sin(q * 3.14) * 5, n, n, k ? (i % 2 ? '#c42b48' : '#8d1a35') : '#ff8095') } }
      } else if (f.kind === 'seed') { for (let i = 0; i < 12; i++) { const a = i * .5236, d = f.r * T * Math.sqrt(q); R(c, X + Math.cos(a) * d, Y + 6 + Math.sin(a) * d, 3, 3, i % 2 ? '#8fc26a' : '#c58bff') } }
      else if (f.kind === 'cone') { const a = Math.atan2(f.ay, f.ax), e = a - f.arc / 2 + f.arc * Math.min(1, q * 1.6); c.lineWidth = 5 * (1 - q) + 1; c.beginPath(); c.arc(X, Y, f.r * T * .82, a - f.arc / 2, e); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, f.r * T * .95, a - f.arc / 2, e); c.stroke() }
      else if (f.kind === 'nova') { c.lineWidth = 6 * (1 - q) + 1; c.beginPath(); c.arc(X, Y + 6, f.r * T * Math.sqrt(q), 0, 7); c.stroke(); c.globalAlpha *= .25; c.fill() }
      else if (f.kind === 'dash') { c.lineWidth = 7 * (1 - q); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + f.ax * f.r * T, Y + f.ay * f.r * T); c.stroke() }
      c.globalAlpha = 1; glow.push([f.x, f.y, f.col, f.style === 'spike' ? 18 : 70])
    }
    this.fx = this.fx.filter(f => f.t < f.life)
    // ambient: pollen in the city, drifting sparks below
    if (city && Math.random() < .35) this.motes.push({ x: (this.camX + Math.random() * this.W) / T, y: (this.camY + Math.random() * this.H) / T, vx: .3 + Math.random() * .3, vy: .15, t: 0, life: 3, col: town ? '#fff6cf' : '#c8ff9a', g: 0 })
    for (const p of this.motes) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > 2) c.globalAlpha = Math.sin(p.t / p.life * Math.PI) * .7; R(c, p.x * T + ox, p.y * T + oy, 1 + (p.g > 0 ? 1 : 0), 1 + (p.g > 0 ? 1 : 0), p.col); c.globalAlpha = 1 }
    this.motes = this.motes.filter(p => p.t < p.life)

    // light map
    lc.globalCompositeOperation = 'source-over'; lc.fillStyle = town ? '#e2e1ed' : city ? '#8f96c0' : B.amb; lc.fillRect(0, 0, this.W, this.H); lc.globalCompositeOperation = 'lighter'
    if (this.art) { lc.imageSmoothingEnabled = true; for (let i = 0; i < 2; i++) lc.drawImage(this.art.heat, ox, oy, this.art.heat.width * 8, this.art.heat.height * 8); lc.imageSmoothingEnabled = false }
    for (const [x, y, col, r] of glow.filter(g => g[3] >= 4)) { const X = x * T + ox, Y = y * T + oy; if (X < -r || Y < -r || X > this.W + r || Y > this.H + r) continue; lc.globalAlpha = town ? .3 + Math.sin(time * 7 + x * 3) * .03 : .82 + Math.sin(time * 9 + x * 3) * .05 + Math.sin(time * 5.3 + y * 5) * .06; lc.drawImage(light(col, r), Math.round(X - r), Math.round(Y - r)) }
    lc.globalAlpha = 1
    c.globalCompositeOperation = 'multiply'; c.drawImage(lc.canvas, 0, 0)
    if (this.art) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = .16 + Math.sin(time * 1.7) * .05; c.drawImage(this.art.glow, ox, oy)
      for (const [x, y, v] of beams) { const X = Math.round(x * T + ox), Y = Math.round(y * T + oy), col = B.shaft; const g = c.createLinearGradient(0, Y - 150, 0, Y + 10); g.addColorStop(0, col + '00'); g.addColorStop(.6, col + 'aa'); g.addColorStop(1, col); c.fillStyle = g; for (let i = 0; i < 4; i++) { c.globalAlpha = .06 + Math.sin(time * .6 + i + v) * .018; const a = i * 5; c.beginPath(); c.moveTo(X - 26 + a + 46, Y - 170); c.lineTo(X + 26 - a + 46, Y - 170); c.lineTo(X + 34 - a, Y + 10); c.lineTo(X - 34 + a, Y + 10); c.fill() } }
      c.globalAlpha = 1
    }
    if (!town) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .1; for (const [x, y, col, r] of glow.filter(g => g[3] >= 4)) if (col !== '#ffe2b0') c.drawImage(light(col, r), Math.round(x * T + ox - r), Math.round(y * T + oy - r)); c.globalAlpha = 1 }
    c.globalCompositeOperation = 'source-over'
    if (this.art && !this.reduced) drawAir(c, B, this.art.spots, this.W, this.H, ox, oy, time)
    const vg = c.createRadialGradient(this.W / 2, this.H / 2, this.H * .45, this.W / 2, this.H / 2, Math.max(this.W, this.H) * .62); vg.addColorStop(0, 'rgba(6,5,20,0)'); vg.addColorStop(1, town ? 'rgba(20,34,50,.35)' : city ? 'rgba(10,12,38,.66)' : `rgba(${B.edge})`); c.fillStyle = vg; c.fillRect(0, 0, this.W, this.H)

    this.theatre.sky(c, w, dt, time, ox, oy, T); this.theatre.mood(c, w, dt, this.W, this.H)
    if (this.mark && !town) {
      const X = this.mark.x * T + ox, Y = this.mark.y * T + oy, r = this.mark.r * T, x0 = pl.x * T + ox, y0 = pl.y * T + oy, n = Math.hypot(X - x0, Y - y0); c.fillStyle = this.mark.line ? '#fff4cf' : '#ffd97a'
      if (this.mark.line) for (let d = 14; d < n - r; d += 7) c.fillRect(Math.round(x0 + (X - x0) * d / n) - 1, Math.round(y0 + (Y - y0) * d / n) - 1, 2, 2)
      for (let i = 0, k = Math.max(10, Math.round(r * 1.6)); i < k; i++) { const a = i / k * 6.283 + time * .8; if (this.mark.line || i % 5 < 3) c.fillRect(Math.round(X + Math.cos(a) * r), Math.round(Y + Math.sin(a) * r * (this.mark.line ? 1 : .6)), 1, 1) }
    }
    c.textAlign = 'center'; this.labels = []
    c.font = '13px "Jersey 10"'
    for (const d of w.drops) {
      if (!d.item || d.item.rarity < pl.filter || !vis(d.x, d.y, 10)) continue
      const n = d.item.name + (d.item.forged ? ` +${d.item.forged}` : ''), good = fit(pl.p.cls, d.item), tab = 13, lw = Math.ceil(c.measureText(n).width) + 8 + tab, lx = Math.round(d.x * T + ox - lw / 2); let ly = Math.round(d.y * T + oy - 27)
      for (let t = 0; t < 14 && this.labels.some(l => lx < l.x + l.w && lx + lw > l.x && ly < l.y + l.h && ly + 13 > l.y); t++) ly -= 14
      const l = { x: lx, y: ly, w: lw, h: 13, id: d.id }, over = this.mouse[0] / this.scale >= lx && this.mouse[0] / this.scale < lx + lw && this.mouse[1] / this.scale >= ly && this.mouse[1] / this.scale < ly + 13, col = good === 'no' ? '#77718a' : RARITY_COLOUR[d.item.rarity]; this.labels.push(l)
      R(c, lx, ly, lw, 13, over ? '#3a3158' : '#120e20'); c.strokeStyle = col; c.lineWidth = 1; c.strokeRect(lx + .5, ly + .5, lw - 1, 12); c.fillStyle = over ? '#ffffff' : col; c.fillText(n, lx + tab + (lw - tab) / 2, ly + 10)
      // the tab says whether it is for you: a tick in your class colour, a half mark for armour you never trained in, a cross for what you cannot use
      const mark = CLASSES[pl.p.cls].colour, dot = (pts: readonly (readonly [number, number])[], q: string) => { for (const [x, y] of pts) R(c, lx + 3 + x, ly + 3 + y, 2, 2, q) }
      if (good === 'yes') { R(c, lx + 1, ly + 1, tab - 1, 11, mark); dot([[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]], '#120e20') }
      else if (good === 'half') { R(c, lx + 1, ly + 7, tab - 1, 5, mark); dot([[1, 1], [3, 1], [5, 1]], mark) }
      else dot([[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [5, 1], [4, 2], [2, 4], [1, 5]], '#a8475a')
    }
    for (const e of w.enemies) if (e.title && vis(e.x, e.y)) { const X = Math.round(e.x * T + ox), Y = Math.round(e.y * T + oy - 66); for (const [t, y, col] of [[e.title, 0, '#ff6b84'], ['wearing your things', 11, '#e9d8c8']] as const) { c.fillStyle = '#1a0510'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) c.fillText(t, X + a, Y + y + b); c.fillStyle = col; c.fillText(t, X, Y + y) } }
    for (const p of Object.values(w.players)) if (p.id !== me && vis(p.x, p.y)) {
      const X = Math.round(p.x * T + ox), Y = Math.round(p.y * T + oy - (p.dead ? 24 : 54)), t = p.dead ? p.down ? `${p.p.name}, ${Math.max(0, Math.ceil(p.down.t))}` : `${p.p.name}, fallen` : (p.heat > 0 ? '\u2020'.repeat(p.heat) + ' ' : '') + p.p.name, foe = !!w.open && p.team !== w.players[me]?.team; c.font = '13px "Jersey 10"'; c.fillStyle = '#120e20'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) c.fillText(t, X + a, Y + b); c.fillStyle = p.heat > 0 ? '#ff5a4a' : foe ? '#ffb199' : CLASSES[p.p.cls].colour; c.fillText(t, X, Y)
      if (!p.dead) { R(c, X - 13, Y + 3, 26, 4, '#120e20'); R(c, X - 12, Y + 4, 24 * Math.max(0, Math.min(1, p.hp / p.s.maxHp)), 2, '#d8485c') }
    }
    // friends on the ground: a ring that runs out, filling again as somebody gets them up, and a mark at the edge if they are out of sight
    for (const p of Object.values(w.players)) if (p.down && (p.id === me || !w.open || p.team === w.players[me]?.team)) {
      const d = p.down, X = p.x * T + ox, Y = p.y * T + oy, W = c.canvas.width, H = c.canvas.height, up = d.got > 0, col = up ? '#d8f06a' : d.t < 8 ? '#ff5a5a' : '#ffb0a8', arc = (x: number, y: number, r: number, k: number, wide: number) => { c.lineWidth = wide + 2; c.strokeStyle = '#120e20'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke() }
      if (X > 24 && Y > 20 && X < W - 24 && Y < H - 20) { c.save(); c.translate(X, Y); c.scale(1, .55); arc(0, 0, 21, up ? d.got : d.t / d.of, 3); c.restore() }
      else if (p.id !== me) { const x = Math.max(20, Math.min(W - 20, X)), y = Math.max(document.body.classList.contains('touch') && (X < W * .4 || X > W * .8) ? H * .56 : 26, Math.min(H - (document.body.classList.contains('touch') ? 24 : 76), Y)); R(c, x - 9, y - 9, 18, 18, '#1a0a14'); arc(x, y, 10, d.t / d.of, 3); c.font = '13px "Jersey 10"'; c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.fillText(String(Math.max(0, Math.ceil(d.t))), x, y + 4) }
    }
    for (const t of this.texts) { t.t += dt; if (t.t > .8) continue; c.font = `${t.big ? 17 : 13}px "Jersey 10"`; const X = Math.round(t.x * T + ox), Y = Math.round(t.y * T + oy - Math.max(0, t.t) * 22); c.fillStyle = '#1a1426'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) c.fillText(t.s, X + a, Y + b); c.fillStyle = t.col; c.fillText(t.s, X, Y) }
    this.texts = this.texts.filter(t => t.t < .8)
  }
}
export const classColour = (c: ClassId) => CLASSES[c].colour
