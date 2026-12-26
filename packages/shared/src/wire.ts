// What travels between the game server and a player's screen. Only changes are sent: the connection
// never loses or reorders messages, so both ends always agree on what the other already knows.
import type { Item, Profile } from './profile.ts'
import type { Bank } from './bank.ts'
import { newProfile } from './profile.ts'
import type { Fallen, Thrall, Drop, Enemy, GameEvent, Hazard, Input, Player, Shot, World, Zone, Burst, Hex } from './sim.ts'

export const TICK = 1000 / 60, SNAP = 3, NET_PORT = 5210
type Obj = Record<string, unknown>

// ---- inputs: six numbers each
export type Packed = [number, number, number, number, number, number]
const r2 = (v: number) => Math.round(v * 100) / 100
export const packInput = (i: Input): Packed => [r2(i.mx), r2(i.my), r2(i.ax), r2(i.ay), i.use.reduce((n, u, k) => n | (u ? 1 << k : 0), 0) | (i.dodge ? 16 : 0) | (i.block ? 32 : 0) | (i.interact ? 64 : 0) | (i.relics[0] ? 128 : 0) | (i.relics[1] ? 256 : 0) | (i.sip ? 512 : 0), i.take]
/** Read one input, trusting nothing about it. */
export function openInput(v: unknown): Input {
  const a = Array.isArray(v) ? v : [], n = (k: number, most: number) => (typeof a[k] === 'number' && Number.isFinite(a[k]) ? Math.max(-most, Math.min(most, a[k] as number)) : 0), b = n(4, 1023) | 0
  return { mx: n(0, 1), my: n(1, 1), ax: n(2, 60), ay: n(3, 60), use: [!!(b & 1), !!(b & 2), !!(b & 4), !!(b & 8)], relics: [!!(b & 128), !!(b & 256)], sip: !!(b & 512), dodge: !!(b & 16), block: !!(b & 32), interact: !!(b & 64), recall: false, take: Math.max(0, n(5, 1e9) | 0) }
}

// ---- things in the world: what never changes about one, and what does
export const THINGS = {
  enemies: { still: ['kind', 'level', 'overdue', 'maxHp', 'r', 'title', 'minion'], live: ['x', 'y', 'hp', 'state', 't', 'wind', 'atk', 'dx', 'dy', 'flash', 'stun', 'slow', 'moving', 'warned', 'hunting', 'reach', 'hexes'] },
  shots: { still: ['look', 'returns', 'r', 'element', 'mine', 'owner', 'overdue'], live: ['x', 'y', 'vx', 'vy', 'life'] },
  zones: { still: ['max', 'owner', 'element', 'style', 'follow', 'heal', 'slow'], live: ['x', 'y', 'life', 'r'] },
  bursts: { still: ['style', 'total', 'sx', 'sy', 'r', 'element', 'owner'], live: ['x', 'y', 't'] },
  hazards: { still: ['x', 'y', 'r', 'wait', 'once', 'element', 'overdue', 'from', 'shards', 'style'], live: ['delay', 'life'] },
  thralls: { still: ['look', 'owner', 'element', 'max'], live: ['x', 'y', 'dx', 'dy', 'life', 'act'] },
  drops: { still: ['gold', 'item'], live: ['x', 'y'] }
} as const
export type ThingKind = keyof typeof THINGS
export const KINDS = Object.keys(THINGS) as ThingKind[]
/** The fields of a thing the picture needs but the wire leaves out. */
const BLANK: { [K in ThingKind]: () => Obj } = {
  enemies: () => ({ dmg: 0, speed: 0, pulse: 0, loot: 0, cd: 0, hit: new Set() }), shots: () => ({ hits: new Set(), dmg: 0, power: 0, gamble: 1, level: 0 }), zones: () => ({ next: 0, rate: 1, power: 0 }),
  bursts: () => ({ power: 0 }), thralls: () => ({ next: 0, power: 0 }), hazards: () => ({ next: 0, dmg: 0, level: 0, name: '' }), drops: () => ({ t: 1 })
}
const value = (o: Obj, k: string): unknown => {
  const v = o[k]
  if (k === 'hexes') return (v as Hex[]).map(h => h.element)
  if (k === 't' && 'state' in o && o.state !== 'windup' && o.state !== 'hold') return 0
  if (k === 'stun' || k === 'slow') return (v as number) > 0 ? 1 : 0
  return tidy(v)
}
const tidy = (v: unknown): unknown => typeof v === 'number' ? r2(v) : typeof v === 'boolean' ? +v : Array.isArray(v) ? v.map(tidy) : v ?? null
const FLAGS = new Set(['overdue', 'minion', 'moving', 'warned', 'hunting', 'returns', 'mine', 'follow', 'slow', 'once'])
const open = (kind: ThingKind, k: string, v: unknown): unknown => k === 'hexes' ? (v as string[]).map(element => ({ t: 1, next: 1, power: 0, element, owner: '' })) : k === 'slow' && kind === 'enemies' ? v : FLAGS.has(k) ? !!v : v ?? undefined
export const openThing = (kind: ThingKind, id: number, still: unknown[]): Obj => ({ ...BLANK[kind](), id, ...Object.fromEntries(THINGS[kind].still.map((k, i) => [k, open(kind, k, still[i])])) })
export const openLive = (kind: ThingKind, live: unknown[]): Obj => Object.fromEntries(THINGS[kind].live.map((k, i) => [k, open(kind, k, live[i])]))

// ---- players
const MINE = ['x', 'y', 'fx', 'fy', 'hp', 'focus', 'cds', 'buffs', 'swing', 'swingSkill', 'swingMax', 'act', 'aim', 'barrier', 'barrierT', 'combo', 'comboT', 'channel', 'pulse', 'blood', 'drain', 'beam', 'wick', 'gutter', 'moving', 'dash', 'dvx', 'dvy', 'dashSkill', 'iframes', 'dodgeCd', 'hurt', 'dead', 'down', 'lift', 'purse', 'burden', 'spared', 'snared', 'stam', 'stamWait', 'guardDown', 'block', 'blockT', 'lowered', 'air', 'blitz', 'pack', 'sack', 'dig', 'fit', 'braced', 'sipCd', 'heat', 'team'] as const
const THEIRS = ['x', 'y', 'fx', 'fy', 'hp', 'buffs', 'swing', 'swingMax', 'act', 'barrier', 'channel', 'blood', 'drain', 'beam', 'wick', 'gutter', 'moving', 'dash', 'dvx', 'dvy', 'dashSkill', 'hurt', 'dead', 'down', 'lift', 'block', 'blockT', 'stam', 'guardDown', 'air', 'dig', 'heat', 'team'] as const
export type Person = Partial<Pick<Player, typeof MINE[number]>>
/** What others may know about you: how you look and how strong you are, not what you own. */
export const publicly = (p: Profile) => ({ name: p.name, cls: p.cls, level: p.level, gear: p.gear })
export const stranger = (v: ReturnType<typeof publicly>): Profile => ({ ...newProfile(v.cls, v.name), level: v.level, gear: v.gear })
const r3 = (v: number) => Math.round(v * 1000) / 1000

// ---- messages
export type Things = Partial<Record<ThingKind, unknown[][]>>
export type Up = LobbyAsk | /** Somebody is at the controls, even if the character is standing still. */ { k: 'here' } | { k: 'join'; code: string; depth: number; /** Open the Reach, not a floor. */ wild?: boolean; /** Walk into the Reach that everyone shares, alone. Needs a saved character. */ open?: boolean; p: unknown; token?: string; /** Play a saved character instead of a copy. */ session?: string; char?: string } | { k: 'acct'; do: 'create' | 'enter' | 'recover' | 'again' | 'leave' | 'born' | 'forget' | 'erase'; name?: string; pass?: string; recovery?: string; session?: string; cls?: string; char?: string } | { k: 'i'; f: number; n: number; i: Packed[]; /** The moment of the server's clock that was on the screen, in ticks. */ v?: number } | { k: 'act'; a: unknown } | { k: 'rise' } | { k: 'ping'; c: number } | { k: 'bye' }
/** Someone standing in the waiting room. */
export interface LobbyMember { id: string; ready: boolean; /** Away on a trip. */ out: boolean; lead: boolean; look: ReturnType<typeof publicly>; deepest: number }
export type LobbyNews = { k: 'lobby'; code: string; you: string; where: 'town' | 'floor' | 'reach'; depth: number; /** Deepest floor the leader may choose. */ top: number; members: LobbyMember[]; /** Who has just dropped in. */ drop?: string } | { k: 'emote'; id: string; n: number }
/** What the waiting room can be asked for. `open` with no code starts one; with a code joins one. `go` is the leader's; everyone then gets `w` and `f` as when joining a room. */
export type LobbyAsk = { k: 'lobby' } & ({ do: 'open'; code: string; session: string; char: string } | { do: 'ready'; on: boolean } | { do: 'pick'; where: 'town' | 'floor' | 'reach'; depth: number } | { do: 'emote'; n: number } | { do: 'go' } | { do: 'leave' })
export interface Snapshot { k: 's'; /** Server tick. */ n: number; /** Your last input it includes. */ a: number; left: number; debtor: World['debtor']; /** Digging sites that changed: which, and how much is left. */ lodes?: [number, number][]; /** The fight for the way down, when it changes. */ hold?: World['hold']; me?: Person; they?: Record<string, Person>; now?: Things; gone?: Partial<Record<ThingKind, number[]>>; ev?: GameEvent[] }
export type Down = Snapshot | LobbyNews | /** Nobody has touched the controls for a long time: seconds until you are taken out, or 0 once you are back. */ { k: 'afk'; left: number } | /** You have been taken out, and why. */ { k: 'out'; why: string } | { k: 'w'; you: string; token: string; code: string } | { k: 'f'; f: number; depth: number; seed: number; sum: number; wild: boolean; /** Strangers share it. */ open?: boolean } | { k: 'p'; id: string; p: Partial<Profile>; /** Yours: sent with the most life you can have. */ mine: boolean; maxHp: number } | { k: 'l'; id: string } | { k: 't'; /** Yours alone: the shop's shelf and your strongbox. */ shelf: Item[] | null; bank: Bank | null } | { k: 'pong'; c: number } | { k: 'e'; why: string } | { k: 'acct'; name: string; session?: string; /** Shown once. */ recovery?: string; chars: { id: string; p: Profile }[] }

/** A number both ends can compare, to be sure they built the same floor. */
export const floorSum = (w: World) => { let n = 7; for (const v of w.map.solid) n = (n * 31 + v) | 0; for (const p of w.map.props) n = (n * 31 + Math.round(p.x * 8) + Math.round(p.y * 8)) | 0; return n }

/** How far away something can be and still be sent. A little further before it is dropped, so nothing flickers at the edge. */
export const SEE = 21, LOSE = 24
const ids = new WeakMap<object, number>(); let nextId = 1
const idOf = (o: object): number => { if ('id' in o) return o.id as number; let n = ids.get(o); if (!n) ids.set(o, n = nextId++); return n }

/** Remembers what one player has been told, and works out what is new to them. */
export class Teller {
  private told = new Map<string, string>(); private seen = new Map<string, Set<number>>()
  /** Forget it all: a new floor, or a new connection. */
  reset(): void { this.told.clear(); this.seen.clear() }
  private news(key: string, v: unknown): boolean { const s = JSON.stringify(v) ?? 'null'; if (this.told.get(key) === s) return false; this.told.set(key, s); return true }
  forget(part: string): void { for (const k of this.told.keys()) if (k.startsWith(part)) this.told.delete(k) }
  profile(p: object, who: string): Obj | null { const out: Obj = {}; let any = false; for (const [k, v] of Object.entries(p)) if (this.news(`p.${who}.${k}`, v)) { out[k] = v; any = true } return any ? out : null }
  private person(pl: Player, mine: boolean): Person | undefined {
    const out: Obj = {}, q = mine ? r3 : r2; let any = false
    for (const k of mine ? MINE : THEIRS) {
      const raw = pl[k as 'x'] as unknown, v = k === 'lowered' ? Math.min(9, r2(raw as number)) : k === 'blockT' ? Math.min(3, r2(raw as number)) : typeof raw === 'number' ? q(raw) : k === 'cds' ? (raw as number[]).map(r3) : k === 'down' ? raw && { ...(raw as Fallen), t: Math.round((raw as Fallen).t * 10) / 10, got: r2((raw as Fallen).got) } : k === 'dig' ? raw && { ...(raw as object), t: r2((raw as { t: number }).t) } : raw
      if (this.news(`w.${pl.id}.${k}`, v)) { out[k] = v; any = true }
    }
    return any ? out as Person : undefined
  }
  world(w: World, me: Player): Pick<Snapshot, 'me' | 'they' | 'now' | 'gone' | 'lodes' | 'hold'> {
    const out: Pick<Snapshot, 'me' | 'they' | 'now' | 'gone' | 'lodes' | 'hold'> = {}, mine = this.person(me, true); if (mine) out.me = mine
    for (const pl of Object.values(w.players)) if (pl !== me) { const q = this.person(pl, false); if (q) (out.they ??= {})[pl.id] = q }
    if (w.hold && this.news('hold', w.hold)) out.hold = w.hold
    for (const o of w.lodes) if (this.news(`o.${o.id}`, o.left)) (out.lodes ??= []).push([o.id, o.left])
    for (const kind of KINDS) {
      let known = this.seen.get(kind); if (!known) this.seen.set(kind, known = new Set())
      const here = new Set<number>(), { still, live } = THINGS[kind]
      for (const o of w[kind] as (Enemy | Shot | Thrall | Zone | Burst | Hazard | Drop)[]) {
        if (kind === 'drops' && (o as Drop).who && (o as Drop).who !== me.id) continue
        const id = idOf(o), had = known.has(id), always = kind === 'enemies' && ((o as Enemy).warned || !!(o as Enemy).title)
        if (!always && Math.hypot(o.x - me.x, o.y - me.y) > (had ? LOSE : SEE)) continue
        here.add(id); const v = live.map(k => value(o as unknown as Obj, k)); if (!this.news(`t.${kind}.${id}`, v) && had) continue
        ((out.now ??= {})[kind] ??= []).push([id, had ? 0 : still.map(k => value(o as unknown as Obj, k)), ...v])
      }
      for (const id of known) if (!here.has(id)) { ((out.gone ??= {})[kind] ??= []).push(id); this.told.delete(`t.${kind}.${id}`) }
      this.seen.set(kind, here)
    }
    return out
  }
}

/** Effects of your own actions, which your screen has already shown by the time the server hears of them. */
export const foreseen = (e: GameEvent) => e.t === 'swing' || e.t === 'slam' || e.t === 'gutter' || (e.t === 'fx' && (e.kind === 'cone' || e.kind === 'nova' || e.kind === 'dash') && e.style !== 'blitz')
/** Should this player hear about this event? */
export function concerns(e: GameEvent, me: Player): boolean {
  if ('who' in e) return e.who === me.id
  if (e.by === me.id) return !foreseen(e)
  if (e.t === 'pickup' || e.t === 'debtor' || e.t === 'swing' || e.t === 'impact' || e.t === 'descend') return false
  return !('x' in e) || Math.hypot(e.x - me.x, e.y - me.y) < SEE
}
export const tidyEvent = (e: GameEvent): GameEvent => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])) as GameEvent
