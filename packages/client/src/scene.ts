// What is on the stage, and who. One full-screen canvas holds the landing where people wait: the main menu, the class
// picker, the room before a shared game, and the drop into the shaft that hides every load. stage.ts is the page's end of it.
import type { ClassId } from '@underlight/shared'
import { at, COMMON, dust, FALL, FLOURISH, LAND, LEAP, walk } from './acts.ts'
import type { Act, Spots } from './acts.ts'
import type { Look } from './figures.ts'
import { cage, landing, links } from './landing.ts'
import type { Landing } from './landing.ts'
import { hash, noise } from './paint.ts'
import { REST, Rig, RIG } from './rig.ts'
import type { Pose } from './rig.ts'
import { CITY, HOME, MOODS, Shaft } from './shaft.ts'
import type { Mood } from './shaft.ts'
import { make } from './sprites.ts'
import type { Ctx, Sprite } from './sprites.ts'

/** What the page wants: the front menu, choosing a class, a page of text, or the room full of friends. */
export type View = 'menu' | 'pick' | 'page' | 'lobby'
export const SEATS = 6
/** Where everything goes. Both ends work it out for themselves, so names in the page sit under feet in the picture. */
export interface Plan { /** Screen pixels for each drawn one. */ S: number; W: number; H: number; x: number; y: number; /** Six places, yours first, measured in screen pixels. */ seats: { x: number; y: number; w: number }[]; upright: boolean; low: boolean }
export function plan(view: View, vw: number, vh: number, dpr = 1): Plan {
  dpr = Math.max(1, Math.min(4, Math.round(dpr * 4) / 4)); const upright = vw < 760 && vh > vw, low = !upright && vh <= 520, snap = (s: number) => Math.max(1, Math.floor(s * dpr + .3)) / dpr
  if (view !== 'lobby') {
    const S = snap(upright ? vh * .35 / 190 : low ? vh * .7 / 190 : Math.min(vh * .64, vw * .5) / 190), x = upright ? .5 : view === 'menu' ? low ? .72 : .68 : view === 'pick' ? low ? .37 : .45 : .885, y = upright ? view === 'menu' ? .5 : .43 : low ? .9 : .84
    return { S, W: Math.ceil(vw / S), H: Math.ceil(vh / S), x: vw * x, y: vh * y, seats: [{ x: vw * x, y: vh * y, w: 200 }], upright, low }
  }
  if (upright) { const S = snap(Math.min(vw / 3 / 100, (vh - 372) / 436)), y2 = vh - 236, y1 = Math.max(136 + 196 * S, y2 - 196 * S - 58), c = vw / 3; return { S, W: Math.ceil(vw / S), H: Math.ceil(vh / S), x: vw / 2, y: y2, upright, low, seats: [[1, 1], [0, 1], [2, 1], [1, 0], [0, 0], [2, 0]].map(([a, b]) => ({ x: c * (a! + .5), y: b ? y2 : y1, w: c - 8 })) } }
  const S = snap(Math.min(vw * .95 / 6 / 78, (vh - (low ? 138 : 284)) / 212)), c = Math.min(vw * .96 / 6, 150 * S), y = low ? vh - 92 : vh - 196, d = Math.max(50, 24 * S)
  return { S, W: Math.ceil(vw / S), H: Math.ceil(vh / S), x: vw / 2, y, upright, low, seats: [2, 3, 1, 4, 0, 5].map(i => ({ x: vw / 2 + (i - 2.5) * c, y: i % 2 ? y - d : y, w: Math.min(230, c * 1.25) })) }
}

export interface Guest { id: string; look: Look }
export type Order = { k: 'size'; view: View; vw: number; vh: number; dpr: number } | { k: 'view'; view: View } | { k: 'solo'; look: Look; show: boolean } | { k: 'party'; list: Guest[] } | { k: 'hover'; id: string } | { k: 'cheer'; id: string } | { k: 'dive'; n: number; from: number; to: number; first: boolean; look: Look } | { k: 'open' } | { k: 'show'; on: boolean } | { k: 'still'; on: boolean } | { k: 'act'; name: string } | { k: 'time' }
export type Reply = { k: 'drawn' } | { k: 'gone'; n: number } | { k: 'time'; frame: number; worst: number; bakes: number }

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, ease = (k: number) => k * k * (3 - 2 * k), lerp = (a: number, b: number, k: number) => a + (b - a) * k
const moodOf = (n: number): Mood => n < 0 ? HOME : n === 0 ? CITY : MOODS[(n - 1) % MOODS.length]!
const put = (c: Ctx, x: number, y: number, n: number, col: string, a = 1) => { if (a <= .02) return; c.globalAlpha = a > 1 ? 1 : a; c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), n, n) }
/** Soft light made of a few hard rings, the way the lamps in the town are done. */
const halo = (c: Ctx, x: number, y: number, r: number, col: string, a: number) => { c.fillStyle = col; for (const [q, k] of [[1, .15], [.8, .18], [.6, .22], [.42, .3], [.25, .4]] as const) { c.globalAlpha = a * k; c.beginPath(); c.arc(Math.round(x) + .5, Math.round(y) + .5, r * q, 0, TAU); c.fill() } c.globalAlpha = 1 }

type Mode = 'idle' | 'come' | 'drop' | 'leave'
class Actor {
  id: string; rig: Rig; look: Look; mode: Mode; t = 0; act: Act | null = null; a = 0; /** How far from the mark, and how far still to walk. */ off = 0; going = 0; from = 0; face = 1; turning = false; rest = 0; turn = 0; spr: Sprite | null = null; made = -9; stamp = ''; pose: Pose = REST; seed: number; /** Has not done their piece yet. */ fresh = true; rise = 0; seat = 0
  constructor(id: string, look: Look, mode: Mode) { this.id = id; this.look = look; this.rig = new Rig(look); this.mode = mode; this.seed = 1 + Math.abs([...id + look.cls].reduce((s, q) => s * 31 + q.charCodeAt(0) | 0, 7)) % 97; this.rest = mode === 'idle' ? 1.2 : .25 }
}
interface Dive { n: number; t: number; from: number; to: number; first: boolean; open: number; down: number; told: boolean; crew: { a: Actor; x: number; y: number; bx: number; by: number }[] }

export class Scene {
  private c: Ctx; private cv: HTMLCanvasElement; private post: (r: Reply) => void
  private vw = 1440; private vh = 870; private dpr = 1; private view: View = 'menu'; private p: Plan = plan('menu', 1440, 870); private built = ''; private wait: View | null = null
  private still = false; private on = false; private told = false; private t = 0; private last = 0; private dim = 1; private camX = 0; private camY = 0
  private solo: Actor[] = []; private party: Actor[] = []; private hover = ''; private shaft = new Shaft(); private wall!: Sprite; private lamps: number[][] = []; private land!: Landing; private back: Landing | null = null
  private dive: Dive | null = null; private spent: number[] = []; private bakes = 0; private moor: Sprite[] | null = null; private scratch = make(RIG.w, RIG.h, () => {})
  private swing: { x: number; y: number; z: number; s: Sprite; l: Sprite }[] = []
  constructor(cv: HTMLCanvasElement, post: (r: Reply) => void) { this.cv = cv; this.c = cv.getContext('2d')!; this.post = post }

  order(o: Order) {
    switch (o.k) {
      case 'size': this.vw = o.vw; this.vh = o.vh; this.dpr = o.dpr; if (!this.on) { this.view = o.view; this.wait = null } this.built = ''; break
      case 'still': this.still = o.on; break
      case 'show': if (o.on && !this.on) { this.dim = 1; this.last = 0; this.dive = null; this.told = false } this.on = o.on; if (!o.on) this.dive = null; break
      case 'view': {
        if (o.view === (this.wait ?? this.view)) break; const n = plan(o.view, this.vw, this.vh, this.dpr)
        if (this.dim < 1 && (n.S !== this.p.S || (o.view === 'lobby') !== (this.view === 'lobby'))) this.wait = o.view; else { this.view = o.view; this.wait = null; this.p = n; if (this.dim >= 1) this.built = '' } break
      }
      case 'solo': {
        const now = this.solo.find(a => a.mode !== 'leave')
        if (now?.look.key === o.look.key) { if (o.show && now.mode === 'idle' && !now.act && !now.going) this.play(now, FLOURISH[o.look.cls]); break }
        if (now) { now.mode = 'leave'; now.t = 0 } this.solo = this.solo.slice(-1); this.solo.push(new Actor('solo', o.look, now ? 'come' : 'idle')); break
      }
      case 'party': {
        for (const a of this.party) if (a.mode !== 'leave' && !o.list.some(g => g.id === a.id)) { a.mode = 'leave'; a.t = 0 }
        const old = this.party.filter(a => a.mode === 'leave')
        const now = o.list.slice(0, SEATS).map((g, i) => { let a = this.party.find(q => q.id === g.id && q.mode !== 'leave'); if (!a) a = new Actor(g.id, g.look, i ? 'drop' : 'idle'); else if (a.look.key !== g.look.key) { a.look = g.look; a.rig = new Rig(g.look); a.stamp = '' } a.seat = i; return a })
        this.party = [...now, ...old]; break
      }
      case 'cheer': case 'hover': { if (o.k === 'hover') this.hover = o.id; const a = this.party.find(q => q.id === o.id); if (a && a.mode === 'idle' && !a.act && !this.still) this.play(a, FLOURISH[a.look.cls]); break }
      case 'act': { const a = this.solo.at(-1); if (!a) break; a.off = a.going = a.from = a.t = 0; a.mode = 'idle'; a.face = 1; a.turning = a.fresh = false; a.act = null; if (o.name === 'walk') a.going = 63; else this.play(a, o.name === 'flourish' ? FLOURISH[a.look.cls] : COMMON[o.name as 'look']); break }
      case 'dive': this.leap(o); break
      case 'open': if (this.dive && !this.dive.open) this.dive.open = .0001; break
      case 'time': { const s = [...this.spent].sort((a, b) => a - b); this.post({ k: 'time', frame: s.reduce((a, b) => a + b, 0) / (s.length || 1), worst: s[Math.floor(s.length * .95)] ?? 0, bakes: this.bakes }); this.spent = []; this.bakes = 0 }
    }
  }
  private play(a: Actor, act: Act) { a.act = act; a.a = 0 }

  // ------------------------------------------------------------ what stands still
  private build() {
    const v = this.view, p = this.p = plan(v, this.vw, this.vh, this.dpr), key = [p.W, p.H, v === 'lobby', p.S].join(); if (key === this.built) return
    this.built = key; if (this.cv.width !== p.W || this.cv.height !== p.H) { this.cv.width = p.W; this.cv.height = p.H } this.camX = p.x / p.S; this.camY = p.y / p.S; this.back = null
    const { W, H } = p, row = (n: number) => p.seats.filter((_, i) => !p.upright || (i < 3) === (n === 0)).map(s => [(s.x - p.x) / p.S, p.upright ? 0 : (s.y - p.y) / p.S] as [number, number])
    if (v === 'lobby') { this.land = landing(p.upright ? W * .62 : Math.min(W * .56, 470), p.upright ? 30 : 24 + (p.y - p.seats[1]!.y) / p.S, row(0), !p.upright); if (p.upright) this.back = landing(W * .58, 24, row(1), false) }
    else this.land = landing(Math.min(248, Math.max(150, W * .47)), Math.min(58, 30 + H * .08), [], true)
    // the far wall is painted a little wider than the screen, so it can drift
    const sh = this.shaft; sh.size(W + 24, H); sh.aim(.56, .74, H * (p.upright ? .62 : .86), (W + 24) * .5, H * .4, .35, 2); const im = sh.draw(HOME, 190, HOME, 0, 5.2, 1.06); this.wall = make(W + 24, H, c => c.putImageData(im, 0, 0)); this.lamps = sh.lamps() as number[][]
    if (!this.swing.length) { const near = cage(false), far = cage(true), L = links(false), B = links(true); this.swing = ([[-.42, .3, 0, .5], [-.3, .52, 1, .35], [.24, .2, 0, .55], [.36, .46, 1, .4], [-.12, .13, 1, .3], [.47, .27, 0, .6]] as const).map(([x, y, k, z]) => ({ x, y, z, s: k ? far : near, l: k ? L : B })) }
  }

  // ------------------------------------------------------------ people
  private act(a: Actor, dt: number, alone: boolean): Pose {
    a.t += dt; const T = this.t + a.seed, beat = Math.floor(T / 3.6 % 1 * 14) / 14, live = { br: S(beat * TAU) * .5 + .5, wind: S(beat * TAU + 1) * .16, fl: beat * TAU * 2, blink: Math.floor(T * 7) % 31 === 0 ? 1 : 0 }
    if (this.still) { if (a.mode === 'come' || a.mode === 'drop') a.mode = 'idle'; a.act = null; a.off = a.going = a.rise = 0; return REST }
    if (a.mode === 'drop') { if (a.t < .62) return { ...FALL, fl: T * 7, wind: S(T * 9) * .3 }; if (a.t > 1.7) { a.mode = 'idle'; a.t = 0; a.rest = .1 } return { ...at(LAND, a.t - .62), fl: T * 7 } }
    if (a.mode === 'come') { const w = walk(21, a.t, .42); a.off = w.x - 21; a.rise = (1 - clamp(a.t / .7)) * -7; if (w.done) { a.mode = 'idle'; a.off = a.from = a.rise = a.t = 0; a.rest = .05 } return { ...w.p, fl: T * 7, br: live.br } }
    if (a.mode === 'leave') { const w = walk(21, a.t, .42); return { ...w.p, rfx: -w.p.rfx, lfx: -w.p.lfx, wind: .5, fl: T * 7 } }
    if (a.turning) { const k = a.t / .42; if (k < 1) { const v = C(k * Math.PI); return { ...REST, face: a.face * (Math.abs(v) < .2 ? (v < 0 ? -.2 : .2) : v), py: S(k * Math.PI) * 2, wind: -S(k * Math.PI) * .8, fl: T * 7, br: live.br } } a.face = -a.face; a.turning = false; a.t = 0; a.rest = Math.min(a.rest, .8) }
    if (a.going) { const w = walk(a.going, a.t); a.off = a.from + w.x * a.face; if (w.done) { a.from = a.off = a.from + a.going * a.face; a.going = a.t = 0; a.rest = 1.6 } return { ...w.p, face: a.face, fl: T * 7, br: live.br } }
    if (a.act) { a.a += dt; if (a.a < a.act.long) { const p = { ...at(a.act.keys, a.a), face: a.face }; p.br += live.br * .8; p.wind += live.wind; p.fl = T * 7; p.blink ||= live.blink; return p } a.act = null; a.rest = 2.2 + hash(a.turn, a.seed, 3) * 2.4 }
    // nothing to do: breathe, then think of something
    if ((a.rest -= dt) < 0) {
      const n = a.turn++, room = this.p.upright ? 21 : 42, go = (far: number) => { a.going = far; a.t = 0 }, turn = () => { a.turning = true; a.t = 0 }
      if (a.fresh) { a.fresh = false; this.play(a, FLOURISH[a.look.cls]) }
      else if (!alone) { if (this.party.filter(q => q.act).length < 2) this.play(a, [COMMON.shift, COMMON.look, COMMON.hair, COMMON.roll, COMMON.gloves, FLOURISH[a.look.cls]][(n * 5 + a.seed) % 6]!); else a.rest = 1.5 }
      else [() => this.play(a, COMMON.shift), () => go(room), () => this.play(a, COMMON.up), turn, () => go(room * 2), () => this.play(a, COMMON.hair), turn, () => go(room), () => this.play(a, n % 20 < 10 ? COMMON.gloves : COMMON.roll), () => this.play(a, FLOURISH[a.look.cls])][n % 10]!()
    }
    return { ...REST, ...live, face: a.face }
  }
  /** Works out the pose and, if it is time, the picture. True if a picture had to be made: only one is, each frame. */
  private move(a: Actor, dt: number, alone: boolean, may: boolean): boolean {
    const p = this.act(a, dt, alone), calm = !a.act && !a.going && !a.turning && a.mode === 'idle', stamp = calm ? [p.br.toFixed(2), p.fl.toFixed(1), p.blink, p.face].join() : ''
    if (a.spr && (!may || (calm ? stamp === a.stamp : this.t - a.made < 1 / (alone ? 20 : 12) - .004))) return false
    const n = a.rig.baked; a.stamp = stamp; a.pose = p; a.spr = a.rig.draw(p, calm); a.made = this.t; if (a.rig.baked === n) return false; this.bakes++; return true
  }
  private figure(a: Actor, X: number, Y: number) {
    const { c } = this; if (!a.spr) return; X = Math.round(X); Y = Math.round(Y); let dark = 0, alpha = 1
    if (a.mode === 'come') { dark = 1 - clamp(a.t / .8); alpha = clamp(a.t * 4) } else if (a.mode === 'leave') { dark = clamp(a.t / .5); alpha = 1 - clamp((a.t - .35) / .5); Y -= Math.round(a.t * 9) }
    if (a.mode !== 'drop' || a.t > .5) { c.fillStyle = '#080a18'; for (const w of [36, 26]) { c.globalAlpha = .3 * alpha; c.beginPath(); c.ellipse(X + 6, Y, w, w * .2, 0, 0, TAU); c.fill() } }
    let img: Sprite = a.spr
    if (dark > .03) { const s = this.scratch.getContext('2d')!; s.globalCompositeOperation = 'source-over'; s.globalAlpha = 1; s.clearRect(0, 0, RIG.w, RIG.h); s.drawImage(a.spr, 0, 0); s.globalCompositeOperation = 'source-atop'; s.globalAlpha = dark * .92; s.fillStyle = '#0d1024'; s.fillRect(0, 0, RIG.w, RIG.h); img = this.scratch }
    c.globalAlpha = alpha; c.drawImage(img, X - RIG.cx, Y - RIG.ground); c.globalAlpha = 1
    if (a.act?.fx) { const l = a.rig.hand(a.pose, -1), r = a.rig.hand(a.pose, 1), h = a.rig.head(a.pose), s: Spots = { x: X, y: Y, f: a.pose.face < 0 ? -1 : 1, l: [X + l[0], Y + l[1]], r: [X + r[0], Y + r[1]], h: [X + h[0], Y + h[1]] }; c.save(); a.act.fx(c, a.a, s); c.restore() }
  }

  // ------------------------------------------------------------ the frame
  frame(now: number) {
    if (!this.on) return; const start = performance.now(), dt = Math.max(0, Math.min(.05, this.last ? (now - this.last) / 1000 : .016)); this.last = now; this.t += dt
    if (this.wait) { this.dim += dt * 6; if (this.dim >= 1) { this.dim = 1; this.view = this.wait; this.wait = null } } else this.dim = Math.max(0, this.dim - dt * 2.6)
    if (!this.dive || !this.built) this.build()
    if (this.dive) this.falling(dt); else this.home(dt)
    if (this.dim > 0 && this.on) { const { c } = this; c.globalAlpha = ease(clamp(this.dim)); c.fillStyle = '#0a0c1a'; c.fillRect(0, 0, this.p.W, this.p.H); c.globalAlpha = 1 }
    if (!this.told) { this.told = true; this.post({ k: 'drawn' }) }
    this.spent.push(performance.now() - start); if (this.spent.length > 400) this.spent.shift()
  }
  private home(dt: number, sink = 0, wall = true, crew = true) {
    const { c, p, t } = this, { W, H } = p, k = this.still ? 1 : 1 - Math.exp(-dt * 5); this.camX += (p.x / p.S - this.camX) * k; this.camY += (p.y / p.S - this.camY) * k
    const calm = this.still ? 0 : 1, drift = S(t * .13) * calm, lean = (this.camX - W / 2) / W, X = Math.round(this.camX + drift * 1.6), Y = Math.round(this.camY - sink)
    if (wall) { const dx = Math.round(-12 + lean * 11 + drift * 3); c.drawImage(this.wall, dx, 0); c.globalCompositeOperation = 'lighter'; this.lamps.forEach(([x, y, far], i) => { const f = .5 + .5 * S(t * (2.1 + i % 5 * .6) * calm + i * 2.3); halo(c, x! + dx, y!, Math.max(3, 13 - (far ?? 2) * 2.2), '#ff9d48', .1 + f * .1) }); c.globalCompositeOperation = 'source-over' }
    this.shine(X, Y, false)
    this.swing.forEach((s, i) => { const x = W * .5 + s.x * W * 1.02 + lean * 40 * s.z + drift * 5 * s.z, y = Math.round(H * s.y - sink * .6), n = s.l.height, sw = S(t * (.5 + s.z * .4) * calm + i * 1.9) * (2 + s.y * 6); if (y < -30) return; for (let q = y - n; q > -n; q -= n) c.drawImage(s.l, Math.round(x + sw * Math.max(0, q / y) - s.l.width / 2), q); c.drawImage(s.s, Math.round(x + sw - 8), y); c.globalCompositeOperation = 'lighter'; halo(c, x + sw, y + 15, 34 + S(t * 3.1 * calm + i) * 2, '#ff9d48', .22); c.globalCompositeOperation = 'source-over' })
    const crowd = this.view === 'lobby', cast = crowd ? this.party : this.solo; let may = true
    if (crew) { for (const a of [...cast].sort((q, r) => q.made - r.made)) if (this.move(a, dt, !crowd, may)) may = false; this.solo = this.solo.filter(a => a.mode !== 'leave' || a.t < .9); this.party = this.party.filter(a => a.mode !== 'leave' || a.t < .9) }
    if (crowd) {
      const seat = (i: number) => { const s = p.seats[i]!; return [X + (s.x - p.x) / p.S, Y + (s.y - p.y) / p.S] as const }, row = (front: boolean) => {
        for (let i = 0; i < SEATS; i++) { if (p.upright && i < 3 !== front) continue; const [x, y] = seat(i), who = cast.find(a => a.seat === i && a.mode !== 'leave'), hot = who && (who.id === this.hover || i === 0); if (!who || hot) for (let q = 0; q < 26; q++) { const g = q / 26 * TAU + t * .25 * calm; put(c, x + C(g) * 34, y + S(g) * 8.4, hot ? 2 : 1, hot ? '#ffe9a8' : '#7df0d2', hot ? .9 : .35 + .35 * S(t * 2 * calm + q * .5 + i)) } }
        c.globalAlpha = 1; if (crew) for (const a of cast.filter(q => !p.upright || q.seat < 3 === front).sort((q, r) => p.seats[q.seat]!.y - p.seats[r.seat]!.y)) { const [x, y] = seat(a.seat); let up = 0; if (a.mode === 'drop') { const u = clamp(a.t / .62); up = (1 - u * u) * (y + 40); this.beam(x, y, clamp(a.t * 5) * (1 - clamp((a.t - .5) / .7))) } this.figure(a, x + a.off, y - up); if (a.mode === 'drop') dust(c, x, y, (a.t - .62) / .8, 1.2) }
      }
      if (this.back) { this.ground(this.back, X, Y + (p.seats[3]!.y - p.y) / p.S); row(false) } this.ground(this.land, X, Y); row(true)
    } else { this.ground(this.land, X, Y); if (crew) for (const a of this.solo) this.figure(a, X + a.off, Y + a.rise) }
    this.shine(X, Y, true)
  }
  private ground(l: Landing, X: number, Y: number) {
    const { c, t } = this, calm = this.still ? 0 : 1, wave = t * 3 * calm, y = Math.round(Y - l.ry * .12); X = Math.round(X); if (y - l.cy > this.p.H || y + l.ry + 90 < 0) return; c.drawImage(l.art, X - l.cx, y - l.cy)
    c.globalCompositeOperation = 'lighter'; c.fillStyle = '#3fb8a4'; for (const n of [0, 1, 2]) { c.globalAlpha = .28 + n * .22; for (const [x, v, i] of l.runes) { const q = S(i / 34 * TAU * 2 - wave); if ((q < -.3 ? 0 : q < .5 ? 1 : 2) === n) c.fillRect(X - l.cx + x, y - l.cy + v, 1, 1) } }
    l.fires.forEach(([x, v, r], i) => { const f = S(t * (7 + i % 3) * calm + i * 2) * .5 + .5; halo(c, X + x, y + v, r > 2 ? 38 + f * 3 : 9 + f * 2, '#ff9d48', .3) }); c.globalCompositeOperation = 'source-over'
    l.fires.forEach(([x, v, r], i) => { if (r > 1) return; const f = Math.floor(t * 9 * calm + i * 1.7) % 3; put(c, X + x - 1, y + v - 2, 3, '#ffb347'); put(c, X + x + (f === 2 ? 1 : 0), y + v - 4, 1, '#ffcf6a'); put(c, X + x, y + v - 3, 1, '#fff6e2'); if (f) put(c, X + x, y + v - 5, 1, '#ffb347', .9) }); c.globalAlpha = 1
  }
  private beam(x: number, y: number, k: number) {
    if (k <= 0) return; const { c } = this; c.globalCompositeOperation = 'lighter'; for (const [w, a, col] of [[34, .1, '#4fc2ae'], [22, .14, '#7df0d2'], [10, .22, '#d8fff4']] as const) { c.globalAlpha = a * k; c.fillStyle = col; c.fillRect(Math.round(x - w), 0, w * 2, Math.round(y)); c.beginPath(); c.ellipse(Math.round(x), Math.round(y), w, w * .24, 0, 0, TAU); c.fill() }
    c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 16; i++) put(c, x - 28 + i * 23 % 56, (this.t * 1.7 + i * .37) % 1 * y, i % 3 ? 1 : 2, '#d8fff4', k * .8); c.globalAlpha = 1
  }
  /** Threads of light climbing out of the dark behind the landing, and what comes loose from them. */
  private shine(X: number, Y: number, near: boolean) {
    const { c, p } = this, t = this.still ? 4 : this.t, wide = Math.min(150, p.W * .36)
    for (let k = 0; k < 5; k++) for (let i = 0; i < 46; i++) { const u = i / 46, a = k * 1.2566 + t * .34 + u * 4.4, z = S(a); if (z > .35 !== near) continue; const q = S(Math.min(1, u * 1.12) * Math.PI) * (near ? .6 : .85); if (q < .03) continue; const r = wide * (.55 + u * .5) * (1 + .12 * S(t * .5 + k * 2 + u * 6)), f = ((u * 3 - t * .55 + k * .37) % 1 + 1) % 1, n = u < .5 && i % 2 === 0 ? 2 : 1; c.globalAlpha = q; c.fillStyle = f > .8 ? '#ffffff' : k % 3 === 2 ? '#c3a8ff' : k % 3 ? '#9ff7e2' : '#7fd4f0'; c.fillRect(Math.round(X + C(a) * r), Math.round(Y + 34 - u * p.H * .82 + z * r * .2), n, n + 1) }
    for (let i = near ? 0 : 1; i < 64; i += 2) { const u = (t * (.022 + i % 5 * .006) + i * .618) % 1, x = ((i * 97.3 + S(t * .4 + i) * 9) % (p.W + 20) + p.W + 20) % (p.W + 20) - 10; put(c, x, p.H * (1.02 - u * 1.05), i % 11 === 0 ? 2 : 1, i % 3 === 0 ? '#ffe9a8' : i % 3 === 1 ? '#9ff7e2' : '#c3a8ff', S(u * Math.PI) * (.5 + .4 * S(t * 2 + i))) }
    c.globalAlpha = 1
  }

  // ------------------------------------------------------------ the fall
  private leap(o: Extract<Order, { k: 'dive' }>) {
    if (!this.built) this.build(); const { p } = this, crowd = this.view === 'lobby' && this.party.length > 0, here = (crowd ? this.party : this.solo).filter(a => a.mode !== 'leave'), first = o.first && this.dim < .7 && !this.wait && here.length > 0, list = first ? here : [new Actor('fall', o.look, 'idle')], n = list.length
    this.dive = { n: o.n, t: 0, from: first ? -1 : o.from, to: o.to, first, open: 0, down: 190, told: false, crew: list.map((a, i) => { a.act = null; if (a.mode !== 'idle') a.mode = 'idle'; a.made = -9; const s = p.seats[Math.min(a.seat, p.seats.length - 1)]!, g = i * 2.4; return { a, bx: s.x / p.S + a.off, by: s.y / p.S, x: p.W / 2 + (n > 1 ? C(g) * Math.min(p.W * .3, 26 + i * 26) : 0), y: p.H * .5 + 66 + (n > 1 ? S(g) * Math.min(p.H * .22, 12 + i * 13) : 0) } }) }
    if (!first) this.dim = 0
  }
  private falling(dt: number) {
    const d = this.dive!, { c, p } = this, { W, H } = p; d.t += dt; if (d.open) d.open += dt; const out = clamp(d.open / .5), t = d.t, wild = d.to < -1
    if (out >= 1) { c.clearRect(0, 0, W, H); this.on = false; this.dive = null; this.built = ''; const n = d.n; this.solo = this.solo.filter(a => a.mode !== 'leave'); for (const a of this.solo) { a.off = a.from = a.going = 0; a.face = 1 } this.post({ k: 'gone', n }); return }
    const rise = d.to === 0 && !d.first, dir = rise ? -1 : 1, flip = d.first && !wild, k = !flip || this.still ? 1 : ease(clamp((t - .42) / .95)), fall = flip ? clamp((t - .5) / .8) : 1
    if (wild) this.road(t)
    else if (flip && t < .36) this.home(0, 0, true, false)
    else {
      const sh = this.shaft; sh.size(W + 24, H); sh.aim(lerp(.56, 1.5708, k), lerp(.74, 0, k), lerp(H * (p.upright ? .62 : .86), Math.min(W, H * 1.2) * .5, k), (W + 24) * .5, lerp(H * .4, H * .5, k), lerp(.35, .35 + (this.still ? 0 : t * .16), k), k < 1 ? 2 : 1)
      if (!this.still) d.down += dir * dt * lerp(60, 760, fall * fall) * (1 + out * 1.6)
      const im = sh.draw(moodOf(d.from), d.down, moodOf(d.to), flip ? clamp((t - .75) / .8) : clamp(t / .5), lerp(5.2, 7, k), 1.06); c.putImageData(im, -12, 0)
      if (flip && t < 1.15) { const s = Math.max(0, t - .4); this.home(0, s * s * 620, false, false) }
      this.air(moodOf(t > (flip ? 1.2 : .3) ? d.to : d.from), t, dir, fall)
    }
    let may = true
    d.crew.forEach(({ a, x, y, bx, by }, i) => {
      const u = t - (d.first ? i * .07 : 0); let ps: Pose
      if (wild) ps = walk(4200, t + 2.2 + i * .23, .4, 24).p; else if (flip && u < .95) ps = at(LEAP, u); else if (rise) ps = { ...REST, rx: 9, ry: -18, lx: 9, ly: -18, rfy: 9, lfy: 3, hn: -2, wind: S(t * 7) * .3 }; else ps = { ...FALL, rx: 13 + S(t * 6 + i) * 2.5, ry: -52 + C(t * 5 + i) * 4, lx: 14 + C(t * 5.4) * 2.5, ly: -56 + S(t * 6.3) * 4, wind: S(t * 11) * .5, ln: S(t * 2.2 + i) * .05 }
      ps = this.still ? REST : { ...ps, fl: t * 8 }; if (may && (!a.spr || t - a.made > (d.crew.length > 1 ? .1 : .045) || a.made > t)) { a.pose = ps; a.stamp = ''; a.spr = a.rig.draw(ps); a.made = t; may = false; this.bakes++ }
      if (!a.spr) return; const g = flip ? ease(clamp((u - .4) / .75)) : 1, hop = flip ? S(clamp((u - .36) / .5) * Math.PI) * 26 : 0, bob = this.still || wild ? 0 : S(t * 2.6 + i) * 4 * g, X = lerp(bx, wild ? W * (p.upright ? .5 : .27) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.min(74, W / (d.crew.length + 1)) : x, g) + (wild ? 0 : S(t * 1.7 + i * 2) * 4 * g), Y = lerp(by, wild ? H * .8 + 4 + i % 2 * 5 : y, g) - hop + bob
      c.globalAlpha = 1 - ease(clamp(out * 1.7 - .35)); if (out > 0 && !wild) { const z = 1 - ease(out) * .82, w = Math.round(RIG.w * z), h = Math.round(RIG.h * z); c.imageSmoothingEnabled = false; c.drawImage(a.spr, Math.round(lerp(X, W / 2, ease(out)) - w / 2), Math.round(lerp(Y - RIG.ground + RIG.h / 2, H / 2, ease(out)) - h / 2), w, h) } else c.drawImage(a.spr, Math.round(X - RIG.cx), Math.round(Y - RIG.ground)); c.globalAlpha = 1
    })
    if (out > 0) this.iris(ease(out), moodOf(wild ? -1 : d.to))
  }
  /** The floor opens: a ring of light, and the game through the middle of it. */
  private iris(k: number, m: Mood) {
    const { c, p } = this, R = Math.hypot(p.W, p.H) * .56 * k, X = Math.round(p.W / 2), Y = Math.round(p.H / 2), B = 4
    if (this.still) { c.globalCompositeOperation = 'destination-out'; c.globalAlpha = k; c.fillRect(0, 0, p.W, p.H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; return }
    for (const [r, col] of [[R + 12, m.glow], [R + 5, m.rune], [R, '']] as const) { if (!col) c.globalCompositeOperation = 'destination-out'; c.fillStyle = col || '#000'; for (let y = -Math.ceil(r / B) * B; y <= r; y += B) { const w = Math.round(Math.sqrt(Math.max(0, r * r - y * y)) / B) * B; if (w) c.fillRect(X - w, Y + y, w * 2, B) } } c.globalCompositeOperation = 'source-over'
  }
  /** Whatever is in the air of the place, rushing past. */
  private air(m: Mood, t: number, dir: number, fast: number) {
    if (this.still) return; const { c, p } = this, X = p.W / 2, Y = p.H / 2, far = Math.hypot(X, Y), streak = dir > 0 && fast > .3 && ['mote', 'drip', 'star', 'ember', 'glass', 'sand', 'spore'].includes(m.air)
    for (let i = 0; i < 110; i++) {
      const v = .5 + hash(i, 1, 3) * .7, u0 = (t * v * (.35 + fast * .9) + hash(i, 2, 3)) % 1, u = dir > 0 ? u0 : 1 - u0, a = hash(i, 4, 3) * TAU + S(t + i) * .06, z = u * u, r = far * (.08 + z * 1.05), x = X + C(a) * r, y = Y + S(a) * r, n = z > .55 ? 3 : z > .2 ? 2 : 1, q = Math.min(1, u * 3, (1 - u) * 6) * (.25 + fast * .75), w = Math.floor(t * 9 + i) % 4
      if (streak) { const len = 3 + z * 15 * fast; for (let j = 0; j < len; j += n) put(c, x - C(a) * j, y - S(a) * j, n, j < len * .3 ? '#ffffff' : m.rune, q * (1 - j / len)); continue }
      switch (m.air) {
        case 'paper': put(c, x, y, n * 2, '#e8dcc0', q); put(c, x + (w < 2 ? n : 0), y + n, n, '#a08a9c', q); break
        case 'snow': put(c, x, y, n, '#f4fbff', q); if (n > 1) put(c, x - 1, y + 1, 1, '#a8d4f0', q); break
        case 'petal': case 'leaf': put(c, x, y, n + w % 2, m.air === 'leaf' ? ['#e08a3a', '#b0552a', '#d8b04a'][i % 3]! : ['#ffd3d8', '#f09aa8', '#ffffff'][i % 3]!, q); put(c, x + (w < 2 ? n : -1), y + 1, n, m.air === 'leaf' ? '#7a3a1c' : '#d8788c', q * .8); break
        case 'feather': for (let j = 0; j < 5; j++) put(c, x + j * n * (w < 2 ? 1 : -1), y + Math.abs(j - 2) * .7, n, j === 4 ? '#e6cf9a' : '#fffdf2', q); break
        case 'bone': put(c, x, y, n, '#e4d8bc', q); put(c, x + n, y + (w < 2 ? n : 0), n, '#b0a488', q); break
        case 'ink': for (let j = 0; j < 4; j++) put(c, x + S(t * 5 + i + j) * 2 - C(a) * j * 3, y - S(a) * j * 3, Math.max(1, n + 1 - j), j ? '#4a0c24' : '#ff5c78', q); break
        case 'thread': for (let j = 0; j < 9; j++) put(c, x + S(j * .7 + t * 3 + i) * 2 + C(a) * j * 2, y + S(a) * j * 2, 1, '#eef0e0', q * .7); break
        default: put(c, x, y, n, i % 3 ? m.rune : m.lamp, q)
      }
    } c.globalAlpha = 1
  }
  /** Out of the East Gate: the road, the last few lamps, and then no more of them. */
  private road(t: number) {
    const { c, p } = this, { W, H } = p, g = Math.round(H * .8), run = this.still ? 0 : t * 74
    this.moor ??= [0, 1, 2, 3].map(k => make(1024, 200, q => { const top = ['#2a3050', '#222842', '#191e34', '#12162a'][k]!, rim = ['#4a5478', '#38426a', '#2a3352', '#33405a'][k]!; for (let x = 0; x < 1024; x++) { const a = x / 1024 * TAU, h = [70, 52, 34, 14][k]! + S(a * 3 + k) * [16, 12, 8, 2][k]! + S(a * 7 + k * 2) * [8, 7, 5, 1][k]! + (noise(x / 9, k, 3) - .5) * [5, 5, 6, 3][k]!; q.fillStyle = top; q.fillRect(x, Math.round(200 - h), 1, 200); q.fillStyle = rim; q.fillRect(x, Math.round(200 - h), 1, 1); if (k > 1 && hash(x, k, 5) > .72) { q.fillStyle = k === 3 ? '#2b3a48' : '#222b44'; q.fillRect(x, Math.round(200 - h - 2 - hash(x, 2, 5) * 6), 1, 8) } if (k === 1 && x % 170 === 60) { q.fillStyle = '#1b2038'; q.fillRect(x, Math.round(200 - h - 34), 9, 44); q.fillRect(x + 1, Math.round(200 - h - 38), 6, 5) } } }))
    const sky = ['#0c1024', '#121734', '#1c2246', '#2c2f58', '#46406a', '#6e5674', '#98706e']; for (let y = 0; y < H; y++) { c.fillStyle = sky[Math.max(0, Math.min(6, Math.floor(y / g * 6.6 + (y % 2 ? .25 : -.25))))]!; c.fillRect(0, y, W, 1) }
    for (let i = 0; i < 70; i++) put(c, hash(i, 1, 8) * W, hash(i, 2, 8) ** 1.6 * g * .75, 1, i % 5 ? '#cfd6ea' : '#fff0c8', .3 + .5 * Math.abs(S(t * 1.4 + i))); c.globalAlpha = 1
    this.moor.forEach((s, k) => { for (let q = -Math.floor(run * [.12, .28, .6, 1][k]! % 1024); q < W; q += 1024) c.drawImage(s, q, g - 200 + [6, 8, 12, 14][k]!) }); c.fillStyle = '#12162a'; c.fillRect(0, g + 13, W, H); c.fillStyle = '#3a3a4c'; c.fillRect(0, g - 3, W, 12); c.fillStyle = '#56525e'; c.fillRect(0, g - 3, W, 1)
    for (let i = 0; i < W / 11 + 2; i++) { const n = i + Math.floor(run / 11); put(c, i * 11 - Math.floor(run % 11), g + 1 + hash(n, 1, 4) * 6, 3, hash(n, 2, 4) > .5 ? '#4b4856' : '#2e2e40') }
    for (let i = 0; i < 4; i++) { const x = Math.round(W * .18 + i * i * 34 + i * 96 - run); if (x < -40 || x > W + 40) continue; c.fillStyle = '#171726'; c.fillRect(x, g - 74, 3, 74); c.fillRect(x - 4, g - 76, 11, 2); c.fillRect(x - 5, g - 91, 13, 2); c.fillStyle = i < 3 ? '#ffcf6a' : '#23263c'; c.fillRect(x - 3, g - 89, 9, 13); if (i < 3) { c.fillStyle = '#fff6d0'; c.fillRect(x - 1, g - 86, 5, 9); c.globalCompositeOperation = 'lighter'; halo(c, x + 1, g - 82, 46, '#ff9d48', .3); c.globalCompositeOperation = 'source-over' } }
  }
}
export type { ClassId }
