// One shared floor and the people on it. Knows nothing about sockets, so tests can drive it directly.
import { arrive, bankHaul, cleanAct, cleanProfile, concerns, floorSum, makePlayer, makeWorld, noInput, openInput, perform, publicly, regrow, restock, retrain, revive, shelfRng, SNAP, step, temper, Teller, tidyEvent } from '@underlight/shared'
import type { Bank, Down, GameEvent, Input, Player, Snapshot, World } from '@underlight/shared'

export const SEATS = 4, WILD_SEATS = 8, AWAY = 20 * 60, BUFFER = 3, BACKLOG = 8, /** How long somebody who quits in a fight stays in it. */ LINGER = 10 * 60, /** How far back an attack may be judged, in ticks. */ REWIND = 27
interface Queued { n: number; i: Input; /** What the player was looking at. */ v: number }
/** Two inputs made into one, keeping every button press. */
const fold = (a: Queued, b: Queued): Queued => ({ n: b.n, v: b.v, i: { ...b.i, use: b.i.use.map((u, k) => u || a.i.use[k]!) as Input['use'], dodge: b.i.dodge || a.i.dodge, interact: b.i.interact || a.i.interact, take: b.i.take || a.i.take } })
export interface Seat {
  id: string; token: string; pl: Player; tell: Teller; send: ((m: Down) => void) | null
  /** Inputs waiting their turn, the last one used, and how long it has been repeated for. */ queue: Queued[]; last: Input; idle: number; /** Moments the server filled in by repeating your last input. */ owed: number; /** Shortest the queue has been lately, and for how long that was watched. */ low: number; watch: number; ready: boolean; ack: number
  /** What they were last told is on the shelf and in the bank. */ till: string; /** The saved character this is, if it is one that keeps what it wins. */ char?: string; /** Ticks since the connection dropped. */ away: number; /** How old the picture on their screen is, in ticks. */ behind: number
}
const say = (who: string, text: string, tone: 'plain' | 'good' | 'bad' = 'plain'): GameEvent => ({ t: 'say', who, text, tone })

export class Room {
  code: string; world: World; seats = new Map<string, Seat>(); tick = 0; floor = 0; private next = 1; private events: GameEvent[] = []; private rand: () => number; private idle = new Map<number, number>(); /** Most people it holds. */ most: number
  /** Only saved characters here, and what happens to them is kept. */ kept: boolean; /** Called when a saved character should be written down. `done` once they have left. */ keep: (s: Seat, done: boolean) => void = () => {}
  constructor(code: string, depth: number, rand: () => number = Math.random, wild = false, kept = false) { this.code = code; this.kept = kept; this.rand = rand; this.most = wild || (kept && !depth) ? WILD_SEATS : SEATS; this.world = makeWorld(Math.max(wild ? 4 : kept ? 0 : 1, Math.min(99, Math.floor(depth) || (kept ? 0 : 1))), this.seed(), [], wild); this.own() }
  /** Mark the world as this room's, judged by what each player saw. */ private own() { this.world.shared = true; this.world.past = (who, e) => this.past(who, e) }
  private seed() { return (this.rand() * 2 ** 31) | 0 }

  /** Take a seat with a copy of a character. Null if the room is full or the character makes no sense. */
  join(raw: unknown, token: string, send: Seat['send'], char?: string, bank: Bank | null = null): Seat | null {
    const p = cleanProfile(raw); if (!p || this.kept !== !!char || this.seats.size >= this.most) return null
    retrain(p); const pl = makePlayer(`p${this.next++}`, p), seat: Seat = { id: pl.id, token, pl, tell: new Teller(), send, queue: [], ...(char ? { char } : {}), last: noInput(), idle: 0, owed: 0, low: 99, watch: 0, ready: false, ack: 0, away: 0, behind: 0, till: '' }
    if (this.kept && !this.world.depth) { pl.bank = bank; pl.shelf = restock(p, shelfRng(p, Date.now())) }
    this.seats.set(seat.id, seat); arrive(this.world, pl, this.seats.size - 1); temper(this.world, this.folk(), this.seats.size === 1); this.greet(seat); this.all(this.world.depth ? `${p.name} is here. The dark has noticed.` : `${p.name} is here.`, seat.id); return seat
  }
  /** Pick up where a dropped connection left off. */
  resume(token: string, send: Seat['send']): Seat | null {
    const seat = [...this.seats.values()].find(s => s.token === token); if (!seat) return null
    seat.send = send; seat.away = 0; this.greet(seat); return seat
  }
  private greet(s: Seat) { s.tell.reset(); s.till = ''; s.queue = []; s.ready = false; s.send?.({ k: 'w', you: s.id, token: s.token, code: this.code }); this.show(s) }
  private show(s: Seat) { s.tell.reset(); s.queue = []; s.ready = false; s.last = noInput(); s.send?.({ k: 'f', f: this.floor, depth: this.world.depth, seed: this.world.seed, sum: floorSum(this.world), wild: !!this.world.wild }) }
  drop(s: Seat) { s.send = null; s.queue = []; s.last = noInput() }
  /** Something is after them, or they are on the ground. */
  private hunted(s: Seat) { return !s.pl.dead && this.world.enemies.some(e => e.state !== 'idle' && Math.hypot(e.x - s.pl.x, e.y - s.pl.y) < 10) }
  /** They chose to go. A saved character cannot vanish out of a fight: they stand there a little longer. */
  quit(s: Seat) { if (s.char && this.hunted(s)) { this.drop(s); s.away = Math.max(s.away, AWAY - LINGER) } else this.leave(s) }
  /** Everyone out, with what they are carrying. For when the server has to stop. */
  empty() { for (const s of [...this.seats.values()]) this.leave(s) }
  leave(s: Seat) { if (!this.seats.delete(s.id)) return; if (s.char) { if (!s.pl.dead) bankHaul(s.pl); this.keep(s, true) } delete this.world.players[s.id]; this.world.drops = this.world.drops.filter(d => d.who !== s.id); for (const o of this.seats.values()) o.send?.({ k: 'l', id: s.id }); this.all(`${s.pl.p.name} has left.`) }
  private folk() { return [...this.seats.values()].map(s => s.pl) }
  private all(text: string, but = '') { for (const s of this.seats.values()) if (s.id !== but) this.events.push(say(s.id, text)) }

  /** Where creatures have been lately, newest last. */ private trail: { n: number; at: Map<number, readonly [number, number]> }[] = []
  private remember() {
    this.trail.push({ n: this.tick, at: new Map(this.world.enemies.map(e => [e.id, [e.x, e.y] as const])) }); if (this.trail.length > REWIND / SNAP + 2) this.trail.shift()
  }
  private past(who: string, e: { id: number }): readonly [number, number] | null {
    const s = this.seats.get(who); if (!s || s.behind < 2) return null
    const t = this.tick - s.behind; let a, b; for (const q of this.trail) if (q.n <= t) a = q; else { b = q; break }
    const p = a?.at.get(e.id), q = b?.at.get(e.id); if (!p || !q) return p ?? q ?? null
    const u = (t - a!.n) / (b!.n - a!.n); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]
  }

  input(s: Seat, floor: unknown, n: unknown, list: unknown, view?: unknown) {
    if (floor !== this.floor || !Array.isArray(list) || typeof n !== 'number' || !Number.isSafeInteger(n)) return
    list.slice(0, 12).forEach((v, k) => { const at = n + k; if (at > (s.queue.at(-1)?.n ?? s.ack) && s.queue.length < 60) s.queue.push({ n: at, i: openInput(v), v: typeof view === 'number' && Number.isFinite(view) ? view - (list.length - 1 - k) : this.tick }) })
  }
  act(s: Seat, raw: unknown) { const a = cleanAct(raw); const rev = s.pl.bank?.rev; if (a && !s.pl.dead) perform(this.world, s.pl, a); s.till = ''; if (s.pl.bank?.rev !== rev) this.keep(s, false); s.tell.forget(`p.${s.id}`); s.tell.forget(`w.${s.id}.pack`) }
  rise(s: Seat) { if (!s.pl.dead) return; revive(s.pl); arrive(this.world, s.pl, [...this.seats.keys()].indexOf(s.id)) }

  /** The next input for this player. One a tick, whatever they send, so nobody can run faster than the game. */
  private pull(s: Seat): Input {
    if (!s.ready) { if (s.queue.length < BUFFER) return noInput(); s.ready = true }
    let q = s.queue.shift()
    if (!q) { if (++s.idle > 15) { s.ready = false; return s.last = noInput() } s.owed++; return { ...s.last, dodge: false, interact: false, take: 0 } }
    // a burst after a hiccup is folded together at once; a queue that never empties is worked off, so the delay does not stay
    // inputs that turn up late for moments already filled in are not acted on twice
    for (; s.owed > 0 && s.queue.length > BUFFER; s.owed--) q = fold(q, s.queue.shift()!)
    while (s.queue.length > BACKLOG) q = fold(q, s.queue.shift()!)
    s.low = Math.min(s.low, s.queue.length)
    if (++s.watch >= 45) { for (let k = s.low - BUFFER; k > 0; k--) q = fold(q, s.queue.shift()!); s.low = 99; s.watch = s.owed = 0 }
    s.idle = 0; s.behind = Math.max(0, Math.min(REWIND, this.tick - q.v)); s.ack = q.n; return s.last = q.i
  }
  /** One sixtieth of a second. */
  step(): void {
    this.tick++; const inputs: Record<string, Input> = {}
    for (const s of [...this.seats.values()]) { if (!s.send && ++s.away > AWAY) { this.leave(s); continue } inputs[s.id] = this.pull(s) }
    step(this.world, inputs, 1 / 60)
    if (this.kept && this.tick % 1800 === 0) for (const s of this.seats.values()) this.keep(s, false)
    if (this.tick % 60 === 0) { if (this.world.wild) regrow(this.world, this.idle); temper(this.world, this.folk()) }
    let down: GameEvent | undefined
    for (const e of this.world.events) {
      if (e.t === 'descend') down = e
      else { this.events.push(e); if (e.t === 'dead') { const s = this.seats.get(e.who); if (s?.char) this.keep(s, false) } if (e.t === 'dead') this.all(`${this.world.players[e.who]!.p.name} fell to ${e.by}.`, e.who) }
    }
    if (this.tick % SNAP === 0) this.remember()
    this.world.events = []; if (down) this.descend(down.by!)
    if (this.tick % SNAP === 0) this.tellAll()
  }
  /** The stairs take everyone, once everyone still standing is there. */
  private descend(by: string) {
    if (!this.world.depth) return // the town's shaft is a menu, not a staircase
    const [x, y] = this.world.map.exit, up = [...this.seats.values()].filter(s => !s.pl.dead && s.send), late = up.filter(s => Math.hypot(s.pl.x - x, s.pl.y - y) > 5)
    if (late.length) { this.events.push(say(by, `Waiting for ${late.map(s => s.pl.p.name).join(' and ')} at the stairs.`)); for (const s of late) this.events.push(say(s.id, `${this.world.players[by]!.p.name} is waiting for you at the stairs.`)); return }
    const all = [...this.seats.values()]; for (const s of all) { if (s.pl.dead) revive(s.pl); s.pl.p.deepest = Math.max(s.pl.p.deepest, this.world.depth + 1); s.pl.p.floor = this.world.depth + 1 }
    this.floor++; this.events = []; this.trail = []; this.world = makeWorld(this.world.depth + 1, this.seed(), all.map(s => s.pl)); this.own(); for (const s of all) { this.show(s); if (s.char) this.keep(s, false) }
  }
  private tellAll() {
    const evs = this.events; this.events = []
    for (const s of this.seats.values()) {
      if (!s.send) continue
      for (const o of this.seats.values()) { const mine = o === s, p = s.tell.profile(mine ? { ...o.pl.p, maxHp: o.pl.s.maxHp } : { ...publicly(o.pl.p), maxHp: o.pl.s.maxHp }, o.id); if (p) { const { maxHp, ...rest } = p; void maxHp; s.send({ k: 'p', id: o.id, mine, maxHp: o.pl.s.maxHp, p: rest }) } }
      const { bank, shelf } = s.pl, till = bank ? `${bank.rev}.${shelf?.length}` : ''; if (till !== s.till) { s.till = till; s.send({ k: 't', shelf, bank }) }
      const m: Snapshot = { k: 's', n: this.tick, a: s.ack, left: this.world.enemies.length, debtor: this.world.debtor, ...s.tell.world(this.world, s.pl) }, ev = evs.filter(e => concerns(e, s.pl)).map(tidyEvent)
      if (ev.length) m.ev = ev
      s.send(m)
    }
  }
}
