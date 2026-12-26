// Playing on a server. Your own character moves at once and is corrected when the server disagrees;
// everyone and everything else is shown a moment late, so it can move smoothly between updates.
import type { Hall } from './lobby.ts'
import { skillAt, arrive, CLASSES, ownTown, floorSum, foreseen, KINDS, makePlayer, makeWorld, NET_PORT, newProfile, openInput, sight, openLive, openThing, packInput, refresh, step, stranger, TICK } from '@underlight/shared'
import type { Act, Down, GameEvent, Input, LobbyAsk, Packed, Person, Player, Profile, Snapshot, ThingKind, Up, World } from '@underlight/shared'

/** A pretend distance to the server, there and back, in milliseconds. */
export interface Lag { name: string; rtt: number; jitter: number; /** Chance of a message being held up. */ stall: number }
export const LAGS: Lag[] = [{ name: 'None, as it is', rtt: 0, jitter: 0, stall: 0 }, { name: 'UK to London', rtt: 25, jitter: 5, stall: 0 }, { name: 'Nigeria to London', rtt: 120, jitter: 15, stall: .002 }, { name: 'Weak mobile signal', rtt: 200, jitter: 60, stall: .01 }, { name: 'Philippines to London', rtt: 300, jitter: 15, stall: .002 }]
const SERVER = import.meta.env.VITE_GAME_SERVER as string | undefined
/** Playing on the computer the game is being made on. */
export const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
/** The public game only offers this once it has been given a server. */
export const ONLINE = LOCAL || !!SERVER
/** Whether the server has somewhere to keep accounts. */
export const ACCOUNTS = LOCAL || !!import.meta.env.VITE_ACCOUNTS

type Live = Record<string, unknown> & { x?: number; y?: number }
interface Track { o: Record<string, unknown>; q: { t: number; v: Live }[]; end: number; /** Your own shots and throws: how far ahead of the server's news to show them, in seconds. */ lead?: number; from?: number }
/** Something of yours shown before the server has confirmed it. */
interface Early { kind: 'shots' | 'bursts'; o: Live & Record<string, unknown>; born: number; done: boolean }
const DT = 1 / 60, FALLING = new Set(['t', 'life', 'delay']), SERVERS = ['hp', 'barrier', 'blood', 'drain', 'sack', 'dig', 'lift'] as const
const lerp = (a: number, b: number, u: number) => a + (b - a) * u
/** One thing at one moment, between the two reports either side of it. */
function between(a: Live, b: Live, u: number): Live {
  const v = { ...a }
  if (Math.abs((a.x ?? 0) - (b.x ?? 0)) + Math.abs((a.y ?? 0) - (b.y ?? 0)) < 3) for (const k of ['x', 'y', 'dx', 'dy', 'fx', 'fy']) if (typeof a[k] === 'number' && typeof b[k] === 'number') v[k] = lerp(a[k] as number, b[k] as number, u)
  if (a.state === b.state) for (const k of FALLING) if (typeof a[k] === 'number' && (b[k] as number) < (a[k] as number)) v[k] = lerp(a[k] as number, b[k] as number, u)
  return v
}

export class Net {
  /** A saved character: what happens is kept. */ kept = false; id = ''; code = ''; me!: Player; world!: World; rtt = 0; delay = 100; people = 1; /** Bytes in the last second. */ rate = 0; /** Times your position had to be corrected by more than a step. */ fixes = 0; away = false
  onFloor: (w: World) => void = () => {}; onEnd: (why: string) => void = () => {}; onProfile: () => void = () => {}; /** Seconds until you are taken out for being away, or 0. */ onAway: (left: number) => void = () => {}; onOut: (why: string) => void = () => {}
  private ws: WebSocket | null = null; private token = ''; private lag: Lag; private url: string; private done = false; private left = 0; private floor = 0
  private ghost!: World; private seq = 0; private pending: { n: number; i: Input }[] = []; private out: Packed[] = []; private base: Person = {}
  private things = new Map<string, Track>(); private others = new Map<string, Track & { pl: Player; ox?: number; oy?: number }>(); private events: { t: number; e: GameEvent }[] = []
  private seen = 0; private newest = 0; private offsets: number[] = []; private slip = 0; private slack = 60; private ox = 0; private oy = 0; private bytes = 0; private timer = 0; private lastIn = 0; private lastOut = 0; private told = false; private early: Early[] = []; private shown = 0; /** When you were last seen to hit each creature. */ private felt = new Map<number, number>(); private spent = new Set<unknown>(); /** Your own throws still in the air: when and where they come down. */ private falls: { at: number; b: World['bursts'][number] }[] = []; /** Landings already shown, so the server's word of them is not shown twice. */ private fell: { t: number; kind: string; x: number; y: number }[] = []; private line = { lastIn: [] as (() => void)[], lastOut: [] as (() => void)[] }
  constructor(lag: Lag, url: string = SERVER ?? `ws://localhost:${NET_PORT}`) { this.lag = lag; this.url = url }

  /** Open a room, or join one. Resolves to an error in plain words, or null once you are in. */
  join(p: Profile, code: string, depth: number, wild = false, saved?: { session: string; char: string }, /** Into the Reach that everyone shares. */ open = false): Promise<string | null> {
    return new Promise(ok => {
      let settled = false; const end = (why: string | null) => { if (!settled) { settled = true; ok(why); if (why) this.close() } }
      this.connect(() => this.send({ k: 'join', code, depth, wild, p: saved ? null : p, ...(open && { open }), ...saved }), m => { if (m.k === 'e') end(m.why); if (m.k === 'f') end(null) }, () => end(SERVER ? 'The game server did not answer. It may be waking up, so try again in a moment.' : 'The game server is not running. Start it with "npm run online" in the project folder.'))
    })
  }
  /** The waiting room this connection stands in, before and between trips. */ hall: Hall | null = null; private seatOf = { session: '', char: '' }; private strayed = false
  /** Open a waiting room, or join one with its code. Trips start and end on this same connection. */
  lobby(code: string, saved: { session: string; char: string }): Promise<string | null> {
    this.seatOf = saved; const ask = (m: LobbyAsk) => this.send(m)
    const h: Hall = this.hall = { room: null, hear: () => {}, ready: on => ask({ k: 'lobby', do: 'ready', on }), pick: (where, depth) => ask({ k: 'lobby', do: 'pick', where, depth }), emote: n => ask({ k: 'lobby', do: 'emote', n }), go: () => ask({ k: 'lobby', do: 'go' }), leave: () => { ask({ k: 'lobby', do: 'leave' }); this.close() } }
    return new Promise(ok => {
      let settled = false; const end = (why: string | null) => { if (settled) return false; settled = true; ok(why); if (why) this.close(); return true }
      this.connect(() => ask({ k: 'lobby', do: 'open', code, ...saved }), m => { if (m.k === 'lobby') end(null); if (m.k === 'e' && !this.id && !end(m.why)) { if (h.room) h.hear({ why: m.why }); else { this.close(); h.hear({ over: m.why }) } } }, () => { if (!end('The game server did not answer. It may be waking up, so try again in a moment.')) { this.close(); h.hear({ over: 'The connection to the waiting room was lost.' }) } })
    })
  }
  /** Can a trip end back in the waiting room? */ get waits() { return !!this.hall && !this.done }
  /** Leave the trip, not the party. */
  back() {
    this.send({ k: 'bye' }); this.id = this.token = ''; this.told = this.away = false; this.left = 0; this.me = undefined as never; this.world = undefined as never; this.hall!.room = null
    // a line that dropped and came back is a stranger to the waiting room, so ask to be let in again
    if (this.strayed) { this.strayed = false; const code = this.party; setTimeout(() => this.send({ k: 'lobby', do: 'open', code, ...this.seatOf }), 900) }
  }
  private party = ''
  private connect(hello: () => void, watch: (m: Down) => void, fail: () => void) {
    const ws = this.ws = new WebSocket(this.url); this.lastIn = this.lastOut = 0
    ws.onopen = hello; ws.onerror = () => { /* close follows */ }
    ws.onmessage = e => { const s = e.data as string; this.bytes += s.length; this.later('lastIn', () => { if (this.ws !== ws || this.done) return; const m = JSON.parse(s) as Down; this.hear(m); watch(m) }) }
    ws.onclose = () => { if (this.ws !== ws || this.done) return; if (!this.id) { fail(); return } this.lost() }
    clearInterval(this.timer); this.timer = window.setInterval(() => { this.rate = this.bytes; this.bytes = 0; this.send({ k: 'ping', c: Math.round(performance.now()) }) }, 1000)
  }
  /** Hold a message back by the pretend delay, never letting one overtake another. */
  private later(way: 'lastIn' | 'lastOut', f: () => void) {
    const { rtt, jitter, stall } = this.lag; if (!rtt) { f(); return }
    const now = performance.now(), at = this[way] = Math.max(this[way], now + rtt / 2 + Math.random() * jitter + (Math.random() < stall ? rtt * 1.5 : 0)); this.line[way].push(f); setTimeout(() => this.line[way].shift()?.(), at - now) // whichever timer fires first, the oldest message goes first
  }
  private send(m: Up) { const ws = this.ws, s = JSON.stringify(m); this.later('lastOut', () => { if (ws?.readyState === WebSocket.OPEN) ws.send(s) }) }
  /** The connection dropped. Your character stays where it stood; keep trying to get back to it. */
  private lost() {
    this.away = true; this.left ||= performance.now(); if (performance.now() - this.left > 19_000) { this.close(); this.onEnd('The connection to the server was lost.'); return }
    this.strayed = !!this.hall; setTimeout(() => { if (!this.done) this.connect(() => this.send({ k: 'join', code: this.code, depth: 1, p: null, token: this.token }), m => { if (m.k === 'e') { this.close(); this.onEnd(m.why) } }, () => {}) }, 700)
  }
  /** Tell the server somebody is at the controls: at once if it is about to give up on you, otherwise now and then. */
  here() { const now = performance.now(); if (this.warned || now - this.toldHere > 60_000) { this.warned = false; this.toldHere = now; this.send({ k: 'here' }) } }
  private warned = false; private toldHere = 0
  close() { if (this.done) return; if (this.ws?.readyState === WebSocket.OPEN) this.ws.send('{"k":"bye"}'); this.done = true; clearInterval(this.timer); this.ws?.close() }
  /** For checks: cut the line without saying goodbye. */ cut() { this.ws?.close() }

  private hear(m: Down) {
    if (m.k === 'lobby') { const h = this.hall; if (!h) return; this.party = m.code; h.room = { code: m.code, where: m.where, depth: m.depth, top: m.top, came: m.drop, mates: m.members.map(q => ({ id: q.id, ...q.look, ready: q.ready, out: q.out, lead: q.lead, you: q.id === m.you, deepest: q.deepest })) }; if (!this.id) h.hear({ room: h.room }); return }
    if (m.k === 'emote') { if (!this.id) this.hall?.hear({ say: [m.id, m.n] }); return }
    if (this.hall && !this.id && m.k !== 'w' && m.k !== 'pong') return // the tail of a trip already left
    if (m.k === 'w') { this.away = false; this.left = 0; this.id = m.you; this.token = m.token; this.code = m.code; if (!this.me) this.me = makePlayer(m.you, newProfile('bulwark', '')) }
    else if (m.k === 'f') {
      this.floor = m.f; this.things.clear(); this.others.clear(); this.early = []; this.falls = []; this.fell = []; this.felt.clear(); this.pending = []; this.out = []; this.offsets = []; this.newest = 0; this.ox = this.oy = 0; this.base = {}; this.told = false
      const same = this.world && this.world.seed === m.seed && this.world.depth === m.depth && !!this.world.wild === m.wild
      if (!same) { this.world = makeWorld(m.depth, m.seed, [], m.wild); this.world.shared = true; if (m.open) this.world.open = true; if (floorSum(this.world) !== m.sum) { this.close(); this.onEnd('This game is a different version from the server. Refresh the page.'); return } }
      this.world.enemies = []; this.world.players = {}; delete this.world.sky; this.ghost = { ...this.world, players: {}, enemies: [], shots: [], zones: [], bursts: [], waves: [], thralls: [], hazards: [], drops: [], events: [], debtor: null, lodes: [], camps: [] }
      arrive(this.ghost, this.me)
    } else if (m.k === 'p') {
      if (m.mine) { Object.assign(this.me.p, m.p); refresh(this.me); this.me.s.maxHp = m.maxHp; if (!this.told) { this.told = true; if (!this.world.depth) ownTown(this.world.map, this.me.p.folk); this.onFloor(this.world) } this.onProfile() }
      else { const o = this.others.get(m.id); if (o) { Object.assign(o.pl.p, m.p); refresh(o.pl); o.pl.s.maxHp = m.maxHp } else { const pl = makePlayer(m.id, stranger(m.p as Parameters<typeof stranger>[0])); pl.s.maxHp = m.maxHp; this.others.set(m.id, { o: {}, q: [], end: Infinity, pl }) } }
    } else if (m.k === 't') { this.me.shelf = m.shelf; this.me.bank = m.bank; if (this.told) this.onProfile() } else if (m.k === 'l') this.others.delete(m.id)
    else if (m.k === 'afk') { this.warned = m.left > 0; this.onAway(m.left) } else if (m.k === 'out') { this.close(); this.onEnd(''); this.onOut(m.why) }
    else if (m.k === 'pong') this.rtt = this.rtt ? lerp(this.rtt, performance.now() - m.c, .3) : performance.now() - m.c
    else if (m.k === 's') this.snapshot(m)
  }
  private snapshot(m: Snapshot) {
    const t = m.n * TICK, before = this.newest, off = performance.now() - t
    // how late updates tend to arrive decides how far behind to show the world
    this.offsets.push(off); if (this.offsets.length > 80) this.offsets.shift(); this.slip = Math.min(...this.offsets)
    const late = [...this.offsets].sort((a, b) => a - b)[Math.floor(this.offsets.length * .97)]! - this.slip; this.slack = lerp(this.slack, Math.min(250, 58 + late), .1); this.newest = t
    const note = (k: Track, v: Live) => { const z = k.q.at(-1); if (z && z.t < before) k.q.push({ t: before, v: z.v }); k.q.push({ t, v }) }
    for (const kind of KINDS) {
      for (const row of m.now?.[kind] ?? []) { const key = kind + row[0], v = openLive(kind, row.slice(2)) as Live; let k = this.things.get(key); if (Array.isArray(row[1])) { this.things.set(key, k = { o: openThing(kind, row[0] as number, row[1]), q: [], end: Infinity }); if ((kind === 'shots' || kind === 'bursts') && k.o.owner === this.id) this.meet(k, kind) } if (k) note(k, v) }
      for (const id of m.gone?.[kind] ?? []) { const k = this.things.get(kind + id); if (k) k.end = t }
    }
    for (const [id, v] of Object.entries(m.they ?? {})) { const k = this.others.get(id); if (k) note(k, { ...k.q.at(-1)?.v, ...v } as Live) }
    this.world.left = m.left; this.world.debtor = m.debtor; if (m.hold) this.world.hold = this.ghost.hold = m.hold; for (const [id, left] of m.lodes ?? []) { const o = this.world.lodes.find(q => q.id === id); if (o) o.left = left } this.people = this.others.size + 1
    for (const e of m.ev ?? []) this.events.push({ t: (e.t === 'boom' || e.t === 'fx' || e.t === 'beam' || e.t === 'rift') && e.by !== this.id ? t : 0, e })
    this.correct(m)
  }
  /** The server's copy of something already on screen: carry on from where yours had got to. */
  private meet(k: Track, kind: Early['kind']) {
    const i = this.early.findIndex(e => e.kind === kind && (kind === 'shots' || e.o.style === k.o.style)); if (i < 0) return
    const [e] = this.early.splice(i, 1), now = performance.now(); k.lead = Math.min(.6, (now - e!.born) / 1000); k.from = now; if (e!.done) this.spent.add(k.o)
  }
  /** Show a blow of yours landing now. The server will say how hard. */
  private feel(e: { id: number; x: number; y: number; r: number }, element: unknown, gap = 90) {
    const now = performance.now(); if (now - (this.felt.get(e.id) ?? -1e9) < gap) return
    this.felt.set(e.id, now); this.events.push({ t: 0, e: { t: 'touch', x: e.x, y: e.y - e.r, element: element as never } })
  }
  /** Which creatures on this screen a swing of yours reaches. */
  private reach(e: Extract<GameEvent, { t: 'fx' }>) {
    const i = Number(/\d/.exec(e.style ?? '')?.[0] ?? -1), sk = i < 0 ? undefined : skillAt(this.me.p, i); if (!sk || sk.power <= 0) return
    for (const q of this.world.enemies) {
      const dx = q.x - e.x, dy = q.y - e.y, d = Math.hypot(dx, dy); if (q.hp <= 0 || d > e.r + q.r || (sk.onlyHexed && !q.hexes.length)) continue
      if (e.kind === 'cone' && d > .6 && Math.acos(Math.min(1, Math.max(-1, (dx * e.ax + dy * e.ay) / d))) > e.arc / 2 + q.r / d) continue
      if (sight(this.world.map, e.x, e.y, q.x, q.y)) this.feel(q, e.element)
    }
  }
  /** Everything within a circle feels it. */
  private round(x: number, y: number, r: number, element: unknown) { for (const q of this.world.enemies) if (q.hp > 0 && Math.hypot(q.x - x, q.y - y) <= r + q.r && sight(this.world.map, x, y, q.x, q.y)) this.feel(q, element) }
  /** Blows that go on for a while: dashes through a crowd, the beam, the gathering of blood, and throws coming down. */
  private press(clock: number) {
    const me = this.me, sk = CLASSES[me.p.cls].skills[0], near = this.world.enemies.filter(q => q.hp > 0)
    if (me.dash > 0 && me.dashSkill && !me.dashSkill.slam) for (const q of near) if (Math.hypot(q.x - me.x, q.y - me.y) < q.r + .9) this.feel(q, me.dashSkill.element, 400)
    if (me.channel > 0 && sk.kind === 'beam' && me.beam > 0) for (const q of near) { const dx = q.x - me.x, dy = q.y - me.y, along = dx * me.fx + dy * me.fy; if (along > -.2 && along < me.beam + q.r && Math.abs(dx * me.fy - dy * me.fx) < q.r + .3) this.feel(q, sk.element, 150) }
    if (me.channel > 0 && sk.kind === 'gather' && me.blood < 100) for (const q of near.filter(q => Math.hypot(q.x - me.x, q.y - me.y) < 5.5 && sight(this.world.map, me.x, me.y, q.x, q.y)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)).slice(0, 5)) this.feel(q, 'phys', 250)
    for (const f of this.falls) if (clock >= f.at) {
      const b = f.b, [x, y] = b.style === 'tide' ? [me.x, me.y] : [b.x, b.y]
      this.events.push({ t: 0, e: { t: 'fx', kind: b.style, x, y, ax: 0, ay: 0, r: b.r, arc: 0, element: b.element } as GameEvent }); this.fell.push({ t: clock, kind: b.style, x, y }); this.round(x, y, b.r, b.element)
    }
    this.falls = this.falls.filter(f => clock < f.at); this.fell = this.fell.filter(f => clock - f.t < this.rtt + 500)
  }
  /** Start from where the server says you were, and replay everything it has not heard yet. */
  private correct(m: Snapshot) {
    const me = this.me, x = me.x + this.ox, y = me.y + this.oy, first = !Object.keys(this.base).length; Object.assign(this.base, m.me)
    const { pack, ...rest } = this.base; Object.assign(me, structuredClone(rest)); if (m.me?.pack) me.pack = pack!
    this.pending = this.pending.filter(p => p.n > m.a); if (!me.dead && !me.blitz) for (const p of this.pending) this.imagine(p.i)
    this.ox = x - me.x; this.oy = y - me.y; const d = Math.hypot(this.ox, this.oy); if (d > .12 && !first) this.fixes++; if (d > 2.5 || first) this.ox = this.oy = 0
  }
  /** One step of your own character alone in an empty copy of the floor. What only the server can know is left alone. */
  private imagine(i: Input, first = false): GameEvent[] {
    const g = this.ghost, me = this.me, keep = SERVERS.map(k => me[k]); g.players = { [this.id]: me }; step(g, { [this.id]: { ...i, interact: false } }, DT)
    SERVERS.forEach((k, n) => { (me as unknown as Record<string, unknown>)[k] = keep[n] }); me.dead = false
    if (first) for (const kind of ['shots', 'bursts'] as const) for (const o of g[kind]) this.early.push({ kind, o: { id: -(++this.seen), ...o } as unknown as Early['o'], born: performance.now(), done: false })
    if (first) for (const b of g.bursts) this.falls.push({ at: performance.now() + b.t * 1000, b: { ...b } })
    const ev = g.events; g.events = []; g.shots = []; g.zones = []; g.bursts = []; g.thralls = []; g.waves = []; return ev
  }
  /** Send this moment's input, and act on it without waiting. */
  tick(i: Input) {
    if (this.away || !this.told) return
    const p = packInput(i), n = ++this.seq; this.out.push(p); if (this.out.length > 1) { this.send({ k: 'i', f: this.floor, n: n - this.out.length + 1, i: this.out, v: Math.round(this.shown / TICK) }); this.out = [] }
    if (this.me.dead) return
    const mine = openInput(p); this.pending.push({ n, i: mine }); if (this.pending.length > 120) this.pending.shift()
    if (!this.me.blitz) for (const e of this.imagine(mine, true)) if (foreseen(e)) { this.events.push({ t: 0, e }); if (e.t === 'fx' && (e.kind === 'cone' || e.kind === 'nova')) this.reach(e); else if (e.t === 'slam') this.round(e.x, e.y, e.r, 'phys') }
  }
  act(a: Act) { this.send({ k: 'act', a }) }
  rise() { this.send({ k: 'rise' }) }

  /** Lay the world out for this frame, and hand over whatever has just happened. */
  frame(dt: number): GameEvent[] {
    const now = performance.now() - this.slip; this.delay = lerp(this.delay, this.slack, Math.min(1, dt * 2)); const at = now - this.delay, w = this.world, me = this.me, clock = performance.now(); this.shown = at
    w.time += dt; const fade = Math.exp(-dt * 13); this.ox *= fade; this.oy *= fade
    const show = (k: Track, own: boolean): Live | null => {
      const last = k.q.at(-1); if (!last) return null
      if (own) { // yours is shown as it is, carried forward to this moment
        if (k.end < Infinity) return null
        let lead = k.lead ?? 0; if (k.o.returns) lead = Math.max(0, lead - (clock - k.from!) / 1000)
        const s = Math.min(.15, Math.max(0, (now - last.t) / 1000)) + lead, v = { ...last.v }; if (typeof v.vx === 'number') { v.x! += v.vx * s; v.y! += (v.vy as number) * s } for (const f of FALLING) if (typeof v[f] === 'number') v[f] = (v[f] as number) - s; return v
      }
      if (at >= k.end) return null
      while (k.q.length > 1 && k.q[1]!.t <= at) k.q.shift()
      const a = k.q[0]!, b = k.q[1]; if (a.t > at) return null
      return b ? between(a.v, b.v, (at - a.t) / (b.t - a.t)) : { ...a.v }
    }
    const lists = Object.fromEntries(KINDS.map(k => [k, [] as unknown[]])) as Record<ThingKind, unknown[]>
    for (const [key, k] of this.things) {
      const kind = KINDS.find(z => key.startsWith(z))!, own = kind !== 'thralls' && k.o.owner === this.id, v = show(k, own)
      if (!v) { if (at >= k.end || own && k.end < Infinity) this.things.delete(key); continue }
      if (own && this.spent.has(k.o)) continue
      if (own && kind === 'shots' && (v.life as number) <= 0) continue
      if (kind === 'enemies') { const z = k.q.at(-1)!.v, f = clock - (this.felt.get(k.o.id as number) ?? -1e9); v.hp = z.hp; v.flash = f < 110 ? .1 : f < this.rtt + 250 ? 0 : z.flash } // your hits land the moment you hear of them
      if (own && k.o.follow) { v.x = me.x; v.y = me.y }
      lists[kind].push(Object.assign(k.o, v))
    }
    // your own shots and throws, from the moment you let go
    this.early = this.early.filter(e => clock - e.born < Math.max(900, this.rtt * 2 + 300))
    for (const e of this.early) { const s = (clock - e.born) / 1000, o = e.o, left = e.kind === 'shots' ? (o.life as number) - s : (o.t as number) - s; if (e.done || left <= 0) continue; const x = o.x! + (e.kind === 'shots' ? (o.vx as number) * s : 0), y = o.y! + (e.kind === 'shots' ? (o.vy as number) * s : 0); if (e.kind === 'shots' && !sight(w.map, o.x!, o.y!, x, y)) continue; lists[e.kind].push({ ...o, x, y, ...(e.kind === 'shots' ? { life: left } : { t: left }), early: e }) }
    for (const kind of KINDS) (w as unknown as Record<string, unknown[]>)[kind] = lists[kind]
    // where they meet something on this screen, show it at once
    for (const sh of [...w.shots] as (World['shots'][number] & { early?: Early })[]) if (sh.owner === this.id) for (const q of w.enemies) if (q.hp > 0 && Math.hypot(q.x - sh.x, q.y - .3 - sh.y) < q.r + sh.r + .15) {
      this.feel(q, sh.element); if (sh.returns || sh.bounce || sh.look === undefined && this.me.p.cls === 'coinwright') continue
      if (sh.early) sh.early.done = true; else this.spent.add(this.things.get(`shots${(sh as unknown as { id: number }).id}`)?.o); w.shots.splice(w.shots.indexOf(sh), 1); break
    }
    if (!me.dead) this.press(clock)
    w.players = { [this.id]: Math.abs(this.ox) + Math.abs(this.oy) > .002 ? { ...me, x: me.x + this.ox, y: me.y + this.oy } : me }
    for (const [id, k] of this.others) { const v = show(k, false) ?? k.q[0]?.v; if (!v) continue
      const seen = w.time > 0 && k.ox !== undefined, x = k.pl.x, y = k.pl.y; Object.assign(k.pl, v)
      // after a held-up update they glide to where they are, rather than jump
      let ox = (k.ox ?? 0) * fade, oy = (k.oy ?? 0) * fade; const gap = Math.hypot(x - k.pl.x - ox, y - k.pl.y - oy); if (seen && gap > .4 && gap < 6) { ox = x - k.pl.x; oy = y - k.pl.y }
      k.ox = ox; k.oy = oy; k.pl.x += ox; k.pl.y += oy; w.players[id] = k.pl
    }
    if (this.fell.length) this.events = this.events.filter(({ t, e }) => { if (!t || e.t !== 'fx') return true; const i = this.fell.findIndex(f => f.kind === e.kind && Math.hypot(f.x - e.x, f.y - e.y) < 1.5); if (i < 0) return true; this.fell.splice(i, 1); return false })
    const due = this.events.filter(e => e.t <= at || !e.t); this.events = this.events.filter(e => e.t > at && e.t); return due.map(({ e }) => { if (e.t === 'dmg' && e.mine) for (const [id, t] of this.felt) if (clock - t < this.rtt + 250) { const q = w.enemies.find(z => z.id === id); if (!q || Math.hypot(q.x - e.x, q.y - q.r * 2 - e.y) < 1.6) return { ...e, told: true } } else this.felt.delete(id); return e })
  }
}
